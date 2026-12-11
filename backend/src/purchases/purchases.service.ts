import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntryMode, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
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
  ) {}

  findAll(filters: PurchaseFilterQuery) {
    const where: Prisma.PurchaseWhereInput = {
      deletedAt: null,
      ...(filters.vendorId ? { vendorId: filters.vendorId } : {}),
      ...(filters.productId ? { productId: filters.productId } : {}),
      ...(filters.entryMode ? { entryMode: filters.entryMode } : {}),
      ...(filters.fromDate || filters.toDate
        ? {
            purchaseDate: {
              ...(filters.fromDate ? { gte: new Date(filters.fromDate) } : {}),
              ...(filters.toDate ? { lte: new Date(filters.toDate) } : {}),
            },
          }
        : {}),
      ...(filters.search?.trim()
        ? {
            OR: [
              { notes: { contains: filters.search.trim(), mode: 'insensitive' } },
              {
                vendor: {
                  name: { contains: filters.search.trim(), mode: 'insensitive' },
                },
              },
              {
                product: {
                  name: { contains: filters.search.trim(), mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    return this.prisma.purchase.findMany({
      where,
      include: PURCHASE_INCLUDE,
      orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
    });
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

    const computedTotal =
      dto.totalPrice ??
      (dto.quantity !== undefined && dto.unitPrice !== undefined
        ? Number((dto.quantity * dto.unitPrice).toFixed(2))
        : undefined);

    const created = await this.prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.create({
        data: {
          entryMode: mode,
          vendorId: dto.vendorId || null,
          productId: dto.productId || null,
          quantity: dto.quantity ?? null,
          unit: dto.unit?.trim() || null,
          unitPrice: dto.unitPrice ?? null,
          totalPrice: computedTotal ?? null,
          purchaseDate: dto.purchaseDate ? new Date(dto.purchaseDate) : new Date(),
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

    await this.realtime.publishCompanyEvent('purchase.created', {
      purchaseId: created.id,
      productId: created.productId,
    });

    return created;
  }

  async update(id: string, dto: UpdatePurchaseDto, userId: string) {
    const existing = await this.findOne(id);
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
    const nextTotal =
      dto.totalPrice !== undefined
        ? dto.totalPrice
        : nextQty !== undefined && nextUnitPrice !== undefined
          ? Number((nextQty * nextUnitPrice).toFixed(2))
          : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.update({
        where: { id },
        data: {
          ...(dto.entryMode !== undefined ? { entryMode: dto.entryMode } : {}),
          ...(dto.vendorId !== undefined
            ? { vendorId: dto.vendorId || null }
            : {}),
          ...(dto.productId !== undefined
            ? { productId: dto.productId || null }
            : {}),
          ...(dto.quantity !== undefined ? { quantity: dto.quantity } : {}),
          ...(dto.unit !== undefined ? { unit: dto.unit?.trim() || null } : {}),
          ...(dto.unitPrice !== undefined ? { unitPrice: dto.unitPrice } : {}),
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

    await this.realtime.publishCompanyEvent('purchase.deleted', {
      purchaseId: id,
      productId: existing.productId,
    });

    return { deleted: true, id };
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
