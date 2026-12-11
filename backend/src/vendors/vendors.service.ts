import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { CreateVendorDto, UpdateVendorDto } from './dto/vendor.dto';

@Injectable()
export class VendorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /**
   * Always returns vendors sorted alphabetically (case-insensitive) per client requirement.
   */
  async findAll(search?: string, activeOnly = false) {
    const vendors = await this.prisma.vendor.findMany({
      where: {
        deletedAt: null,
        ...(activeOnly ? { isActive: true } : {}),
        ...(search?.trim()
          ? {
              OR: [
                { name: { contains: search.trim(), mode: 'insensitive' } },
                { phone: { contains: search.trim(), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
    });

    return vendors.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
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
          take: 30,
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
          take: 20,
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
    return vendor;
  }

  async create(dto: CreateVendorDto) {
    const vendor = await this.prisma.vendor.create({
      data: {
        name: dto.name.trim(),
        phone: dto.phone?.trim() || null,
        email: dto.email?.trim() || null,
        address: dto.address?.trim() || null,
        gstNumber: dto.gstNumber?.trim() || null,
        notes: dto.notes?.trim() || null,
      },
    });
    await this.realtime.publishCompanyEvent('catalog.updated', {
      entity: 'vendor',
      id: vendor.id,
    });
    return vendor;
  }

  async update(id: string, dto: UpdateVendorDto) {
    await this.findOne(id);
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
    await this.realtime.publishCompanyEvent('catalog.updated', {
      entity: 'vendor',
      id,
    });
    return updated;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.vendor.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    await this.realtime.publishCompanyEvent('catalog.updated', {
      entity: 'vendor',
      id,
      deleted: true,
    });
    return { deleted: true, id };
  }
}
