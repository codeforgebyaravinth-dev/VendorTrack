import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async globalSearch(rawQuery: string) {
    const trimmed = (rawQuery || '').trim();
    if (!trimmed) {
      return { products: [], vendors: [], purchases: [], orders: [] };
    }
    const q = trimmed.replace(/^#+/, '').trim();
    const browseAll = trimmed === '#';

    const [products, vendors, purchases, orders] = await Promise.all([
      this.prisma.product.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          ...(!browseAll && q
            ? {
                OR: [
                  { name: { contains: q, mode: 'insensitive' } },
                  { sku: { contains: q, mode: 'insensitive' } },
                  { brand: { name: { contains: q, mode: 'insensitive' } } },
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
          brand: { select: { name: true } },
        },
        orderBy: { name: 'asc' },
        take: 8,
      }),
      this.prisma.vendor.findMany({
        where: {
          deletedAt: null,
          ...(!browseAll && q
            ? {
                OR: [
                  { name: { contains: q, mode: 'insensitive' } },
                  { phone: { contains: q, mode: 'insensitive' } },
                  { gstNumber: { contains: q, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        select: { id: true, name: true, phone: true },
        orderBy: { name: 'asc' },
        take: 8,
      }),
      this.prisma.purchase.findMany({
        where: {
          deletedAt: null,
          ...(!browseAll && q
            ? {
                OR: [
                  { billNumber: { contains: q, mode: 'insensitive' } },
                  { notes: { contains: trimmed, mode: 'insensitive' } },
                  { product: { name: { contains: q, mode: 'insensitive' } } },
                  { vendor: { name: { contains: q, mode: 'insensitive' } } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          recordType: true,
          billNumber: true,
          unitPrice: true,
          unit: true,
          purchaseDate: true,
          product: { select: { id: true, name: true } },
          vendor: { select: { id: true, name: true } },
        },
        orderBy: { purchaseDate: 'desc' },
        take: 8,
      }),
      this.prisma.order.findMany({
        where: {
          deletedAt: null,
          ...(!browseAll && q
            ? {
                OR: [
                  { orderNumber: { contains: q, mode: 'insensitive' } },
                  { notes: { contains: trimmed, mode: 'insensitive' } },
                  { vendor: { name: { contains: q, mode: 'insensitive' } } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          orderDate: true,
          expectedDate: true,
          vendor: { select: { id: true, name: true } },
        },
        orderBy: { orderDate: 'desc' },
        take: 8,
      }),
    ]);

    return {
      products: products.map((p) => ({
        ...p,
        latestPrice: p.latestPrice !== null ? Number(p.latestPrice) : null,
      })),
      vendors,
      purchases,
      orders,
    };
  }
}
