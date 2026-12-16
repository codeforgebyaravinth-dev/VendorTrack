import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  buildPaginatedResult,
  normalizePagination,
} from '../common/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { CreateVendorDto, UpdateVendorDto } from './dto/vendor.dto';

@Injectable()
export class VendorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  /**
   * Always returns vendors sorted alphabetically (case-insensitive) per client requirement.
   */
  async findAll(search?: string, activeOnly = false) {
    const cleanSearch = (search || '').trim().replace(/^#+/, '').trim();
    const vendors = await this.prisma.vendor.findMany({
      where: {
        deletedAt: null,
        ...(activeOnly ? { isActive: true } : {}),
        ...(cleanSearch
          ? {
              OR: [
                { name: { contains: cleanSearch, mode: 'insensitive' as const } },
                { phone: { contains: cleanSearch, mode: 'insensitive' as const } },
                { address: { contains: cleanSearch, mode: 'insensitive' as const } },
                { gstNumber: { contains: cleanSearch, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      include: {
        _count: {
          select: {
            purchases: { where: { deletedAt: null } },
            orders: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return vendors.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    );
  }

  async findAllPaginated(
    search?: string,
    activeOnly = false,
    pageRaw?: number,
    limitRaw?: number,
  ) {
    const sorted = await this.findAll(search, activeOnly);
    const { page, limit, skip } = normalizePagination(pageRaw, limitRaw);
    return buildPaginatedResult(
      sorted.slice(skip, skip + limit),
      sorted.length,
      page,
      limit,
    );
  }

  async findOne(id: string) {
    const vendor = await this.prisma.vendor.findFirst({
      where: { id, deletedAt: null },
    });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }
    return vendor;
  }

  async findOneDetail(id: string) {
    const vendor = await this.prisma.vendor.findFirst({
      where: { id, deletedAt: null },
      include: {
        _count: {
          select: {
            purchases: { where: { deletedAt: null } },
            orders: { where: { deletedAt: null } },
          },
        },
        purchases: {
          where: { deletedAt: null },
          orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
          take: 50,
          include: {
            product: {
              select: {
                id: true,
                name: true,
                unit: true,
                brand: { select: { name: true } },
              },
            },
          },
        },
        orders: {
          where: { deletedAt: null },
          orderBy: [{ orderDate: 'desc' }, { createdAt: 'desc' }],
          take: 25,
          include: {
            items: {
              include: {
                product: { select: { id: true, name: true, unit: true } },
              },
            },
          },
        },
      },
    });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    const itemStatsMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        unit: string;
        latestPrice: number;
        lowestPrice: number;
        lastDate: Date;
        purchaseCount: number;
      }
    >();

    for (const p of vendor.purchases) {
      if (!p.product || p.unitPrice === null) continue;
      const price = Number(p.unitPrice);
      const existing = itemStatsMap.get(p.product.id);
      if (!existing) {
        itemStatsMap.set(p.product.id, {
          productId: p.product.id,
          productName: p.product.name,
          unit: p.unit || p.product.unit,
          latestPrice: price,
          lowestPrice: price,
          lastDate: p.purchaseDate,
          purchaseCount: 1,
        });
      } else {
        existing.purchaseCount += 1;
        if (price < existing.lowestPrice) existing.lowestPrice = price;
      }
    }

    const suppliedItems = Array.from(itemStatsMap.values()).sort((a, b) =>
      a.productName.localeCompare(b.productName, undefined, {
        sensitivity: 'base',
      }),
    );

    return {
      ...vendor,
      suppliedItems,
    };
  }

  async create(dto: CreateVendorDto, actorId?: string) {
    const trimmedName = dto.name.trim();
    const existing = await this.prisma.vendor.findFirst({
      where: {
        deletedAt: null,
        name: { equals: trimmedName, mode: 'insensitive' },
      },
    });
    if (existing) {
      throw new BadRequestException(
        `Vendor "${existing.name}" already exists`,
      );
    }

    const vendor = await this.prisma.vendor.create({
      data: {
        name: trimmedName,
        phone: dto.phone?.trim() || null,
        email: dto.email?.trim() || null,
        address: dto.address?.trim() || null,
        gstNumber: dto.gstNumber?.trim() || null,
        notes: dto.notes?.trim() || null,
      },
    });
    await this.auditService?.record({
      action: 'CREATE',
      entityType: 'VENDOR',
      entityId: vendor.id,
      summary: `Added vendor "${vendor.name}"`,
      actorId,
    });
    await this.realtime.publishCompanyEvent('catalog.updated', {
      entity: 'vendor',
      id: vendor.id,
    });
    return vendor;
  }

  async update(id: string, dto: UpdateVendorDto, actorId?: string) {
    await this.findOne(id);
    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      const dup = await this.prisma.vendor.findFirst({
        where: {
          id: { not: id },
          deletedAt: null,
          name: { equals: trimmedName, mode: 'insensitive' },
        },
      });
      if (dup) {
        throw new BadRequestException(
          `Another vendor named "${dup.name}" already exists`,
        );
      }
    }

    const updated = await this.prisma.vendor.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
        ...(dto.email !== undefined ? { email: dto.email?.trim() || null } : {}),
        ...(dto.address !== undefined
          ? { address: dto.address?.trim() || null }
          : {}),
        ...(dto.gstNumber !== undefined
          ? { gstNumber: dto.gstNumber?.trim() || null }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    await this.auditService?.record({
      action: 'UPDATE',
      entityType: 'VENDOR',
      entityId: id,
      summary: `Updated vendor "${updated.name}"`,
      actorId,
    });
    await this.realtime.publishCompanyEvent('catalog.updated', {
      entity: 'vendor',
      id,
    });
    return updated;
  }

  async remove(id: string, actorId?: string) {
    const existing = await this.findOne(id);
    await this.prisma.vendor.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    await this.auditService?.record({
      action: 'DELETE',
      entityType: 'VENDOR',
      entityId: id,
      summary: `Moved vendor "${existing.name}" to trash`,
      actorId,
    });
    await this.realtime.publishCompanyEvent('catalog.updated', {
      entity: 'vendor',
      id,
      deleted: true,
    });
    return { deleted: true, id };
  }
}
