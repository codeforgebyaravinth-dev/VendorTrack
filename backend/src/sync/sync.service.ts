import { ForbiddenException, Injectable } from '@nestjs/common';
import { User } from '@prisma/client';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from '../products/products.service';
import { PurchasesService } from '../purchases/purchases.service';
import { VendorsService } from '../vendors/vendors.service';
import { SyncPushDto } from './dto/sync.dto';

@Injectable()
export class SyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vendorsService: VendorsService,
    private readonly productsService: ProductsService,
    private readonly purchasesService: PurchasesService,
    private readonly ordersService: OrdersService,
  ) {}

  async pull(since?: string) {
    const serverTime = new Date();
    const sinceDate = since ? new Date(since) : new Date(0);
    const updatedFilter = { updatedAt: { gt: sinceDate } };

    const [vendors, brands, products, purchases, orders] = await Promise.all([
      this.prisma.vendor.findMany({
        where: updatedFilter,
        orderBy: { name: 'asc' },
      }),
      this.prisma.brand.findMany({
        where: updatedFilter,
        orderBy: { name: 'asc' },
      }),
      this.prisma.product.findMany({
        where: updatedFilter,
        include: { brand: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.purchase.findMany({
        where: updatedFilter,
        include: { attachments: true },
        orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.order.findMany({
        where: updatedFilter,
        include: {
          items: true,
          receipts: { include: { items: true, attachments: true } },
          attachments: true,
        },
        orderBy: [{ orderDate: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    return {
      serverTime: serverTime.toISOString(),
      vendors: vendors.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      ),
      brands,
      products,
      purchases,
      orders,
    };
  }

  async push(dto: SyncPushDto, user: User) {
    const results = {
      vendors: [] as unknown[],
      products: [] as unknown[],
      purchases: [] as unknown[],
      orders: [] as unknown[],
      orderReceipts: [] as unknown[],
    };

    if (dto.vendors?.length) {
      this.assertPerm(user, 'canManageCatalog');
      for (const v of dto.vendors) {
        results.vendors.push(await this.vendorsService.create(v));
      }
    }

    if (dto.products?.length) {
      this.assertPerm(user, 'canManageCatalog');
      for (const p of dto.products) {
        results.products.push(await this.productsService.create(p));
      }
    }

    if (dto.purchases?.length) {
      this.assertPerm(user, 'canCreatePurchase');
      for (const p of dto.purchases) {
        results.purchases.push(await this.purchasesService.create(p, user.id));
      }
    }

    if (dto.orders?.length) {
      this.assertPerm(user, 'canCreateOrder');
      for (const o of dto.orders) {
        results.orders.push(await this.ordersService.create(o, user.id));
      }
    }

    if (dto.orderReceipts?.length) {
      this.assertPerm(user, 'canReceiveOrder');
      for (const r of dto.orderReceipts) {
        const { orderId, ...receiptDto } = r;
        results.orderReceipts.push(
          await this.ordersService.receive(orderId, receiptDto, user.id),
        );
      }
    }

    return {
      syncedAt: new Date().toISOString(),
      results,
    };
  }

  private assertPerm(user: User, perm: keyof User) {
    if (!user.isAdmin && !user[perm]) {
      throw new ForbiddenException(`Missing permission: ${String(perm)}`);
    }
  }
}
