import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PurchasesService } from '../purchases/purchases.service';
import { RealtimeService } from '../realtime/realtime.service';

export type TrashEntityType = 'PURCHASE' | 'ORDER' | 'VENDOR' | 'PRODUCT';

@Injectable()
export class TrashService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly purchasesService: PurchasesService,
    private readonly realtime: RealtimeService,
    private readonly auditService: AuditService,
  ) {}

  async listTrash() {
    const [purchases, orders, vendors, products] = await Promise.all([
      this.prisma.purchase.findMany({
        where: { deletedAt: { not: null } },
        orderBy: { deletedAt: 'desc' },
        take: 40,
        select: {
          id: true,
          entryMode: true,
          recordType: true,
          billNumber: true,
          unitPrice: true,
          unit: true,
          purchaseDate: true,
          deletedAt: true,
          notes: true,
          vendor: { select: { id: true, name: true } },
          product: { select: { id: true, name: true } },
        },
      }),
      this.prisma.order.findMany({
        where: { deletedAt: { not: null } },
        orderBy: { deletedAt: 'desc' },
        take: 40,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          orderDate: true,
          deletedAt: true,
          notes: true,
          vendor: { select: { id: true, name: true } },
        },
      }),
      this.prisma.vendor.findMany({
        where: { deletedAt: { not: null } },
        orderBy: { deletedAt: 'desc' },
        take: 40,
        select: {
          id: true,
          name: true,
          phone: true,
          deletedAt: true,
        },
      }),
      this.prisma.product.findMany({
        where: { deletedAt: { not: null } },
        orderBy: { deletedAt: 'desc' },
        take: 40,
        select: {
          id: true,
          name: true,
          unit: true,
          latestPrice: true,
          deletedAt: true,
        },
      }),
    ]);

    return { purchases, orders, vendors, products };
  }

  async restore(entityTypeRaw: string, id: string, actorId: string) {
    const entityType = entityTypeRaw.trim().toUpperCase() as TrashEntityType;

    switch (entityType) {
      case 'PURCHASE': {
        const existing = await this.prisma.purchase.findUnique({ where: { id } });
        if (!existing || !existing.deletedAt) {
          throw new NotFoundException('Deleted purchase not found');
        }
        await this.prisma.$transaction(async (tx) => {
          await tx.purchase.update({
            where: { id },
            data: { deletedAt: null, updatedById: actorId },
          });
          if (existing.productId) {
            await this.purchasesService.refreshProductLatestPrice(
              tx,
              existing.productId,
            );
          }
        });
        await this.auditService.record({
          action: 'RESTORE',
          entityType: 'PURCHASE',
          entityId: id,
          summary: `Restored purchase ${existing.billNumber ? `#${existing.billNumber}` : id}`,
          actorId,
        });
        await this.realtime.publishCompanyEvent('purchase.updated', {
          purchaseId: id,
          restored: true,
        });
        return { restored: true, entityType, id };
      }

      case 'ORDER': {
        const existing = await this.prisma.order.findUnique({ where: { id } });
        if (!existing || !existing.deletedAt) {
          throw new NotFoundException('Deleted order not found');
        }
        await this.prisma.order.update({
          where: { id },
          data: { deletedAt: null },
        });
        await this.auditService.record({
          action: 'RESTORE',
          entityType: 'ORDER',
          entityId: id,
          summary: `Restored order ${existing.orderNumber}`,
          actorId,
        });
        await this.realtime.publishCompanyEvent('order.updated', {
          orderId: id,
          restored: true,
        });
        return { restored: true, entityType, id };
      }

      case 'VENDOR': {
        const existing = await this.prisma.vendor.findUnique({ where: { id } });
        if (!existing || !existing.deletedAt) {
          throw new NotFoundException('Deleted vendor not found');
        }
        await this.prisma.vendor.update({
          where: { id },
          data: { deletedAt: null, isActive: true },
        });
        await this.auditService.record({
          action: 'RESTORE',
          entityType: 'VENDOR',
          entityId: id,
          summary: `Restored vendor "${existing.name}"`,
          actorId,
        });
        await this.realtime.publishCompanyEvent('catalog.updated', {
          entity: 'vendor',
          id,
          restored: true,
        });
        return { restored: true, entityType, id };
      }

      case 'PRODUCT': {
        const existing = await this.prisma.product.findUnique({ where: { id } });
        if (!existing || !existing.deletedAt) {
          throw new NotFoundException('Deleted item not found');
        }
        await this.prisma.product.update({
          where: { id },
          data: { deletedAt: null, isActive: true },
        });
        await this.auditService.record({
          action: 'RESTORE',
          entityType: 'PRODUCT',
          entityId: id,
          summary: `Restored item "${existing.name}"`,
          actorId,
        });
        await this.realtime.publishCompanyEvent('catalog.updated', {
          entity: 'product',
          id,
          restored: true,
        });
        return { restored: true, entityType, id };
      }

      default:
        throw new BadRequestException(
          'entityType must be PURCHASE, ORDER, VENDOR, or PRODUCT',
        );
    }
  }
}
