import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EntryMode, Prisma, PurchaseRecordType } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import {
  buildPaginatedResult,
  normalizePagination,
} from '../common/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CreatePurchaseBillDto,
  CreatePurchaseDto,
  PurchaseFilterQuery,
  UpdatePurchaseDto,
} from './dto/purchase.dto';

const PURCHASE_INCLUDE = {
  vendor: { select: { id: true, name: true } },
  product: {
    select: {
      id: true,
      name: true,
      unit: true,
      brand: { select: { id: true, name: true } },
    },
  },
  attachments: { where: { deletedAt: null } },
  createdBy: { select: { id: true, fullName: true } },
};

@Injectable()
export class PurchasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  private buildWhere(filters: PurchaseFilterQuery): Prisma.PurchaseWhereInput {
    const rawSearch = filters.search?.trim() || '';
    const cleanSearch = rawSearch.replace(/^#+/, '').trim();
    return {
      deletedAt: null,
      ...(filters.vendorId ? { vendorId: filters.vendorId } : {}),
      ...(filters.productId ? { productId: filters.productId } : {}),
      ...(filters.entryMode ? { entryMode: filters.entryMode } : {}),
      ...(filters.recordType ? { recordType: filters.recordType } : {}),
      ...(filters.createdById ? { createdById: filters.createdById } : {}),
      ...(filters.needsDetails
        ? { entryMode: EntryMode.IMAGE_NOTE, productId: null }
        : {}),
      ...(filters.fromDate || filters.toDate
        ? {
            purchaseDate: {
              ...(filters.fromDate ? { gte: new Date(filters.fromDate) } : {}),
              ...(filters.toDate ? { lte: new Date(filters.toDate) } : {}),
            },
          }
        : {}),
      ...(cleanSearch
        ? {
            OR: [
              { notes: { contains: rawSearch, mode: 'insensitive' } },
              {
                discountNote: {
                  contains: cleanSearch,
                  mode: 'insensitive',
                },
              },
              {
                billNumber: {
                  contains: cleanSearch,
                  mode: 'insensitive',
                },
              },
              {
                batchId: {
                  contains: cleanSearch,
                  mode: 'insensitive',
                },
              },
              {
                vendor: {
                  name: { contains: cleanSearch, mode: 'insensitive' },
                },
              },
              {
                product: {
                  name: { contains: cleanSearch, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };
  }

  findAll(filters: PurchaseFilterQuery) {
    return this.prisma.purchase.findMany({
      where: this.buildWhere(filters),
      include: PURCHASE_INCLUDE,
      orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findAllPaginated(filters: PurchaseFilterQuery) {
    const where = this.buildWhere(filters);
    const { page, limit, skip } = normalizePagination(
      filters.page,
      filters.limit,
    );
    const [items, total] = await Promise.all([
      this.prisma.purchase.findMany({
        where,
        include: PURCHASE_INCLUDE,
        orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.purchase.count({ where }),
    ]);
    return buildPaginatedResult(items, total, page, limit);
  }

  async findOne(id: string) {
    const purchase = await this.prisma.purchase.findFirst({
      where: { id, deletedAt: null },
      include: PURCHASE_INCLUDE,
    });
    if (!purchase) {
      throw new NotFoundException('Purchase not found');
    }
    return purchase;
  }

  async create(dto: CreatePurchaseDto, userId: string) {
    if (dto.clientMutationId) {
      const existing = await this.prisma.purchase.findUnique({
        where: { clientMutationId: dto.clientMutationId },
        include: PURCHASE_INCLUDE,
      });
      if (existing) {
        return existing;
      }
    }

    const mode = dto.entryMode ?? EntryMode.ITEM_WISE;
    if (mode === EntryMode.ITEM_WISE && !dto.productId) {
      throw new BadRequestException(
        'productId is required for ITEM_WISE purchases',
      );
    }

    await this.assertValidReferences(dto.vendorId, dto.productId ? [dto.productId] : []);

    const gstFactor = 1 + (dto.gstPercent ?? 0) / 100;
    const computedTotal =
      dto.totalPrice ??
      (dto.quantity !== undefined && dto.unitPrice !== undefined
        ? Number((dto.quantity * dto.unitPrice * gstFactor).toFixed(2))
        : undefined);

    const created = await this.prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.create({
        data: {
          entryMode: mode,
          recordType: dto.recordType ?? PurchaseRecordType.PURCHASE,
          billNumber: dto.billNumber?.trim() || null,
          batchId: dto.batchId?.trim() || null,
          vendorId: dto.vendorId || null,
          productId: dto.productId || null,
          quantity: dto.quantity ?? null,
          unit: dto.unit?.trim() || null,
          unitPrice: dto.unitPrice ?? null,
          totalPrice: computedTotal ?? null,
          rawRateText: dto.rawRateText?.trim() || null,
          discountNote: dto.discountNote?.trim() || null,
          gstPercent: dto.gstPercent ?? null,
          purchaseDate: dto.purchaseDate
            ? new Date(dto.purchaseDate)
            : new Date(),
          notes: dto.notes?.trim() || null,
          clientMutationId: dto.clientMutationId || null,
          createdById: userId,
        },
        include: PURCHASE_INCLUDE,
      });

      if (purchase.productId) {
        await this.refreshProductLatestPrice(tx, purchase.productId);
      }
      return purchase;
    });

    await this.auditService?.record({
      action: 'CREATE',
      entityType: 'PURCHASE',
      entityId: created.id,
      summary: `${created.recordType === 'ENQUIRY' ? 'Logged rate enquiry' : 'Recorded purchase'}${created.billNumber ? ` #${created.billNumber}` : ''}${created.unitPrice ? ` @ ₹${created.unitPrice}` : ''}`,
      actorId: userId,
    });

    await this.realtime.publishCompanyEvent('purchase.created', {
      purchaseId: created.id,
      productId: created.productId,
    });

    return created;
  }

  async createBulkBill(dto: CreatePurchaseBillDto, userId: string) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one bill item is required');
    }

    await this.assertValidReferences(
      dto.vendorId,
      dto.items.map((i) => i.productId),
    );

    const purchaseDate = dto.purchaseDate
      ? new Date(dto.purchaseDate)
      : new Date();
    const ymd = purchaseDate.toISOString().slice(0, 10).replace(/-/g, '');
    const batchId = `BILL-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const recordType = dto.recordType ?? PurchaseRecordType.PURCHASE;

    const purchases = await this.prisma.$transaction(async (tx) => {
      const createdRows: Array<
        Prisma.PurchaseGetPayload<{ include: typeof PURCHASE_INCLUDE }>
      > = [];
      const affectedProductIds = new Set<string>();

      for (const item of dto.items) {
        const gstFactor = 1 + (item.gstPercent ?? 0) / 100;
        const computedTotal =
          item.totalPrice ??
          (item.quantity !== undefined && item.unitPrice !== undefined
            ? Number((item.quantity * item.unitPrice * gstFactor).toFixed(2))
            : undefined);

        const row = await tx.purchase.create({
          data: {
            entryMode: EntryMode.ITEM_WISE,
            recordType,
            billNumber: dto.billNumber?.trim() || null,
            batchId,
            vendorId: dto.vendorId || null,
            productId: item.productId,
            quantity: item.quantity ?? null,
            unit: item.unit?.trim() || null,
            unitPrice: item.unitPrice ?? null,
            totalPrice: computedTotal ?? null,
            rawRateText: item.rawRateText?.trim() || null,
            discountNote: item.discountNote?.trim() || null,
            gstPercent: item.gstPercent ?? null,
            purchaseDate,
            notes: item.notes?.trim() || dto.notes?.trim() || null,
            createdById: userId,
          },
          include: PURCHASE_INCLUDE,
        });
        createdRows.push(row);
        affectedProductIds.add(item.productId);
      }

      for (const pid of affectedProductIds) {
        await this.refreshProductLatestPrice(tx, pid);
      }

      return createdRows;
    });

    await this.auditService?.record({
      action: 'CREATE',
      entityType: 'PURCHASE',
      entityId: purchases[0]?.id ?? batchId,
      summary: `Created bulk bill ${dto.billNumber ? `#${dto.billNumber} ` : ''}(${purchases.length} items)`,
      actorId: userId,
    });

    await this.realtime.publishCompanyEvent('purchase.created', {
      batchId,
      count: purchases.length,
    });

    return {
      batchId,
      count: purchases.length,
      primaryPurchaseId: purchases[0]?.id ?? null,
      purchases,
    };
  }

  async update(id: string, dto: UpdatePurchaseDto, userId: string) {
    const existing = await this.findOne(id);
    await this.assertValidReferences(
      dto.vendorId,
      dto.productId ? [dto.productId] : [],
    );
    const nextQty =
      dto.quantity !== undefined
        ? dto.quantity
        : existing.quantity !== null
          ? Number(existing.quantity)
          : undefined;
    const nextUnitPrice =
      dto.unitPrice !== undefined
        ? dto.unitPrice
        : existing.unitPrice !== null
          ? Number(existing.unitPrice)
          : undefined;
    const nextGst =
      dto.gstPercent !== undefined
        ? dto.gstPercent
        : existing.gstPercent !== null
          ? Number(existing.gstPercent)
          : 0;
    const nextTotal =
      dto.totalPrice !== undefined
        ? dto.totalPrice
        : nextQty !== undefined && nextUnitPrice !== undefined
          ? Number((nextQty * nextUnitPrice * (1 + nextGst / 100)).toFixed(2))
          : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.update({
        where: { id },
        data: {
          ...(dto.entryMode !== undefined ? { entryMode: dto.entryMode } : {}),
          ...(dto.recordType !== undefined
            ? { recordType: dto.recordType }
            : {}),
          ...(dto.billNumber !== undefined
            ? { billNumber: dto.billNumber?.trim() || null }
            : {}),
          ...(dto.vendorId !== undefined
            ? { vendorId: dto.vendorId || null }
            : {}),
          ...(dto.productId !== undefined
            ? { productId: dto.productId || null }
            : {}),
          ...(dto.quantity !== undefined ? { quantity: dto.quantity } : {}),
          ...(dto.unit !== undefined
            ? { unit: dto.unit?.trim() || null }
            : {}),
          ...(dto.unitPrice !== undefined ? { unitPrice: dto.unitPrice } : {}),
          ...(dto.rawRateText !== undefined
            ? { rawRateText: dto.rawRateText?.trim() || null }
            : {}),
          ...(dto.discountNote !== undefined
            ? { discountNote: dto.discountNote?.trim() || null }
            : {}),
          ...(dto.gstPercent !== undefined
            ? { gstPercent: dto.gstPercent }
            : {}),
          ...(nextTotal !== undefined ? { totalPrice: nextTotal } : {}),
          ...(dto.purchaseDate !== undefined
            ? { purchaseDate: new Date(dto.purchaseDate) }
            : {}),
          ...(dto.notes !== undefined
            ? { notes: dto.notes?.trim() || null }
            : {}),
          updatedById: userId,
        },
        include: PURCHASE_INCLUDE,
      });

      if (existing.productId) {
        await this.refreshProductLatestPrice(tx, existing.productId);
      }
      if (purchase.productId && purchase.productId !== existing.productId) {
        await this.refreshProductLatestPrice(tx, purchase.productId);
      }
      return purchase;
    });

    await this.auditService?.record({
      action: 'UPDATE',
      entityType: 'PURCHASE',
      entityId: id,
      summary: `Updated purchase ${updated.billNumber ? `#${updated.billNumber}` : id}`,
      actorId: userId,
    });

    await this.realtime.publishCompanyEvent('purchase.updated', {
      purchaseId: id,
      productId: updated.productId,
    });

    return updated;
  }

  async remove(id: string, userId: string) {
    const existing = await this.findOne(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.purchase.update({
        where: { id },
        data: { deletedAt: new Date(), updatedById: userId },
      });
      if (existing.productId) {
        await this.refreshProductLatestPrice(tx, existing.productId);
      }
    });

    await this.auditService?.record({
      action: 'DELETE',
      entityType: 'PURCHASE',
      entityId: id,
      summary: `Moved purchase ${existing.billNumber ? `#${existing.billNumber}` : existing.product?.name ?? id} to trash`,
      actorId: userId,
    });

    await this.realtime.publishCompanyEvent('purchase.deleted', {
      purchaseId: id,
      productId: existing.productId,
    });

    return { deleted: true, id };
  }

  private async assertValidReferences(
    vendorId: string | undefined,
    productIds: string[],
  ) {
    if (vendorId && this.prisma.vendor?.findFirst) {
      const vendor = await this.prisma.vendor.findFirst({
        where: { id: vendorId, deletedAt: null },
        select: { id: true },
      });
      if (!vendor) {
        throw new BadRequestException('Selected vendor does not exist');
      }
    }
    const uniquePids = Array.from(new Set(productIds.filter(Boolean)));
    if (uniquePids.length > 0 && this.prisma.product?.findMany) {
      const found = await this.prisma.product.findMany({
        where: { id: { in: uniquePids }, deletedAt: null },
        select: { id: true },
      });
      if (found.length !== uniquePids.length) {
        throw new BadRequestException('One or more selected items do not exist');
      }
    }
  }

  /**
   * Recomputes the denormalized latest price snapshot on Product inside a transaction.
   */
  async refreshProductLatestPrice(
    tx: Prisma.TransactionClient,
    productId: string,
  ) {
    const latest = await tx.purchase.findFirst({
      where: {
        productId,
        deletedAt: null,
        unitPrice: { not: null },
      },
      orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
    });

    await tx.product.update({
      where: { id: productId },
      data: latest
        ? {
            latestPrice: latest.unitPrice,
            latestUnit: latest.unit,
            latestPurchaseDate: latest.purchaseDate,
            latestVendorId: latest.vendorId,
          }
        : {
            latestPrice: null,
            latestUnit: null,
            latestPurchaseDate: null,
            latestVendorId: null,
          },
    });
  }
}
