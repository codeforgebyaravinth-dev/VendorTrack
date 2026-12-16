import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CreateBrandDto,
  CreateProductDto,
  UpdateProductDto,
} from './dto/product.dto';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  findAllBrands() {
    return this.prisma.brand.findMany({
      where: { deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  async createBrand(dto: CreateBrandDto) {
    const name = dto.name.trim();
    const existing = await this.prisma.brand.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      if (existing.deletedAt) {
        return this.prisma.brand.update({
          where: { id: existing.id },
          data: { deletedAt: null, name },
        });
      }
      return existing;
    }
    return this.prisma.brand.create({ data: { name } });
  }

  async findAll(search?: string, activeOnly = false) {
    const cleanSearch = (search || '').trim().replace(/^#+/, '').trim();
    return this.prisma.product.findMany({
      where: {
        deletedAt: null,
        ...(activeOnly ? { isActive: true } : {}),
        ...(cleanSearch
          ? {
              OR: [
                { name: { contains: cleanSearch, mode: 'insensitive' } },
                { sku: { contains: cleanSearch, mode: 'insensitive' } },
                {
                  brand: {
                    name: { contains: cleanSearch, mode: 'insensitive' },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        brand: true,
        latestVendor: { select: { id: true, name: true } },
        _count: { select: { purchases: { where: { deletedAt: null } } } },
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Minimalist overview search per client requirement:
   * returns ONLY product id, name, and latest purchase price (+ unit).
   */
  async overviewSearch(query: string) {
    const trimmed = (query || '').trim();
    if (!trimmed) {
      return [];
    }

    const normalized = trimmed.replace(/^#+/, '').trim();

    const products = await this.prisma.product.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        ...(normalized
          ? {
              OR: [
                { name: { contains: normalized, mode: 'insensitive' } },
                { sku: { contains: normalized, mode: 'insensitive' } },
                { brand: { name: { contains: normalized, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        unit: true,
        latestPrice: true,
        latestUnit: true,
      },
      orderBy: { name: 'asc' },
      take: 25,
    });

    return products.map((p) => ({
      id: p.id,
      name: p.name,
      latestPrice: p.latestPrice !== null ? Number(p.latestPrice) : null,
      unit: p.latestUnit ?? p.unit,
    }));
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: {
        brand: true,
        latestVendor: { select: { id: true, name: true } },
      },
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  async getPriceHistory(id: string) {
    await this.findOne(id);
    const history = await this.prisma.purchase.findMany({
      where: { productId: id, deletedAt: null, unitPrice: { not: null } },
      select: {
        id: true,
        purchaseDate: true,
        recordType: true,
        billNumber: true,
        unitPrice: true,
        quantity: true,
        unit: true,
        notes: true,
        vendor: { select: { id: true, name: true } },
      },
      orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    });

    return history;
  }

  async getVendorPriceComparison(id: string) {
    await this.findOne(id);
    const purchases = await this.prisma.purchase.findMany({
      where: {
        productId: id,
        deletedAt: null,
        vendorId: { not: null },
        unitPrice: { not: null },
      },
      select: {
        unitPrice: true,
        unit: true,
        purchaseDate: true,
        vendor: { select: { id: true, name: true } },
      },
      orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
    });

    const byVendor = new Map<
      string,
      {
        vendorId: string;
        vendorName: string;
        latestPrice: number;
        lowestPrice: number;
        unit: string | null;
        lastDate: Date;
        purchaseCount: number;
      }
    >();

    for (const p of purchases) {
      if (!p.vendor || p.unitPrice === null) continue;
      const price = Number(p.unitPrice);
      const existing = byVendor.get(p.vendor.id);
      if (!existing) {
        byVendor.set(p.vendor.id, {
          vendorId: p.vendor.id,
          vendorName: p.vendor.name,
          latestPrice: price,
          lowestPrice: price,
          unit: p.unit,
          lastDate: p.purchaseDate,
          purchaseCount: 1,
        });
      } else {
        existing.purchaseCount += 1;
        if (price < existing.lowestPrice) existing.lowestPrice = price;
      }
    }

    return Array.from(byVendor.values()).sort(
      (a, b) => a.latestPrice - b.latestPrice,
    );
  }

  async create(dto: CreateProductDto) {
    const trimmedName = dto.name.trim();
    const existing = await this.prisma.product.findFirst({
      where: {
        deletedAt: null,
        name: { equals: trimmedName, mode: 'insensitive' },
      },
    });
    if (existing) {
      throw new BadRequestException(`Item "${existing.name}" already exists`);
    }

    const brandId = await this.resolveBrandId(dto.brandId, dto.brandName);
    const product = await this.prisma.product.create({
      data: {
        name: trimmedName,
        sku: dto.sku?.trim() || null,
        unit: dto.unit?.trim() || 'pcs',
        brandId,
        notes: dto.notes?.trim() || null,
      },
      include: { brand: true },
    });
    await this.realtime.publishCompanyEvent('catalog.updated', {
      entity: 'product',
      id: product.id,
    });
    return product;
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findOne(id);
    const brandId =
      dto.brandId !== undefined || dto.brandName !== undefined
        ? await this.resolveBrandId(dto.brandId, dto.brandName)
        : undefined;

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.sku !== undefined ? { sku: dto.sku?.trim() || null } : {}),
        ...(dto.unit !== undefined ? { unit: dto.unit?.trim() || 'pcs' } : {}),
        ...(brandId !== undefined ? { brandId } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { brand: true },
    });
    await this.realtime.publishCompanyEvent('catalog.updated', {
      entity: 'product',
      id,
    });
    return updated;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.product.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    await this.realtime.publishCompanyEvent('catalog.updated', {
      entity: 'product',
      id,
      deleted: true,
    });
    return { deleted: true, id };
  }

  private async resolveBrandId(
    brandId?: string,
    brandName?: string,
  ): Promise<string | null> {
    if (brandId) {
      return brandId;
    }
    if (brandName?.trim()) {
      const brand = await this.createBrand({ name: brandName.trim() });
      return brand.id;
    }
    return null;
  }
}
