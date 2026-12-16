import { ForbiddenException } from '@nestjs/common';
import { EntryMode } from '@prisma/client';
import { SyncService } from './sync.service';

describe('SyncService', () => {
  let service: SyncService;
  let prisma: {
    vendor: { findMany: jest.Mock };
    brand: { findMany: jest.Mock };
    product: { findMany: jest.Mock };
    purchase: { findMany: jest.Mock };
    order: { findMany: jest.Mock };
  };
  let vendorsService: { create: jest.Mock };
  let productsService: { create: jest.Mock };
  let purchasesService: { create: jest.Mock };
  let ordersService: { create: jest.Mock; receive: jest.Mock };

  beforeEach(() => {
    prisma = {
      vendor: { findMany: jest.fn().mockResolvedValue([]) },
      brand: { findMany: jest.fn().mockResolvedValue([]) },
      product: { findMany: jest.fn().mockResolvedValue([]) },
      purchase: { findMany: jest.fn().mockResolvedValue([]) },
      order: { findMany: jest.fn().mockResolvedValue([]) },
    };
    vendorsService = { create: jest.fn().mockResolvedValue({ id: 'v1' }) };
    productsService = { create: jest.fn().mockResolvedValue({ id: 'p1' }) };
    purchasesService = { create: jest.fn().mockResolvedValue({ id: 'pu1' }) };
    ordersService = {
      create: jest.fn().mockResolvedValue({ id: 'o1' }),
      receive: jest.fn().mockResolvedValue({ id: 'o1', status: 'RECEIVED' }),
    };

    service = new SyncService(
      prisma as never,
      vendorsService as never,
      productsService as never,
      purchasesService as never,
      ordersService as never,
    );
  });

  it('pull filters by updatedAt > since and returns sorted vendors', async () => {
    prisma.vendor.findMany.mockResolvedValue([
      { id: '2', name: 'sonu' },
      { id: '1', name: 'A1' },
    ]);

    const res = await service.pull('2026-12-01T00:00:00.000Z');
    expect(prisma.vendor.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { updatedAt: { gt: new Date('2026-12-01T00:00:00.000Z') } },
      }),
    );
    expect(res.vendors.map((v) => v.name)).toEqual(['A1', 'sonu']);
    expect(res.serverTime).toBeTruthy();
  });

  it('enforces granular permissions during offline sync push', async () => {
    const restrictedUser = {
      id: 'staff-1',
      isAdmin: false,
      canManageCatalog: false,
      canCreatePurchase: false,
      canCreateOrder: false,
      canReceiveOrder: false,
    } as never;

    await expect(
      service.push({ vendors: [{ name: 'Blocked Vendor' }] }, restrictedUser),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.push(
        { purchases: [{ entryMode: EntryMode.IMAGE_NOTE, notes: 'test' }] },
        restrictedUser,
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.push(
        { orders: [{ vendorId: 'v1', entryMode: EntryMode.IMAGE_NOTE }] },
        restrictedUser,
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.push({ orderReceipts: [{ orderId: 'o1' }] }, restrictedUser),
    ).rejects.toThrow(ForbiddenException);
  });

  it('delegates authorized push payloads across catalog, purchases, orders, and receipts', async () => {
    const adminUser = { id: 'admin-1', isAdmin: true } as never;
    const res = await service.push(
      {
        vendors: [{ name: 'V' }],
        products: [{ name: 'P', unit: 'kg' }],
        purchases: [{ entryMode: EntryMode.IMAGE_NOTE }],
        orders: [{ vendorId: 'v1', entryMode: EntryMode.IMAGE_NOTE }],
        orderReceipts: [{ orderId: 'o1', markComplete: true }],
      },
      adminUser,
    );

    expect(res.results.vendors).toHaveLength(1);
    expect(res.results.products).toHaveLength(1);
    expect(res.results.purchases).toHaveLength(1);
    expect(res.results.orders).toHaveLength(1);
    expect(res.results.orderReceipts).toHaveLength(1);
  });
});
