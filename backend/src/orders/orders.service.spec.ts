import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntryMode, OrderStatus } from '@prisma/client';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let service: OrdersService;
  let txMock: {
    orderReceipt: { create: jest.Mock };
    orderReceiptItem: { create: jest.Mock };
    orderItem: { update: jest.Mock; findMany: jest.Mock };
    purchase: { create: jest.Mock };
    order: { update: jest.Mock };
  };
  let prisma: {
    order: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    orderReceipt: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };
  let purchasesService: { refreshProductLatestPrice: jest.Mock };
  let realtime: { publishCompanyEvent: jest.Mock };

  beforeEach(() => {
    txMock = {
      orderReceipt: { create: jest.fn().mockResolvedValue({ id: 'rec-1' }) },
      orderReceiptItem: { create: jest.fn() },
      orderItem: { update: jest.fn(), findMany: jest.fn() },
      purchase: { create: jest.fn() },
      order: { update: jest.fn() },
    };
    prisma = {
      order: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      orderReceipt: { findUnique: jest.fn() },
      $transaction: jest.fn((cb: (tx: typeof txMock) => unknown) => cb(txMock)),
    };
    purchasesService = { refreshProductLatestPrice: jest.fn().mockResolvedValue(undefined) };
    realtime = { publishCompanyEvent: jest.fn().mockResolvedValue(undefined) };

    service = new OrdersService(
      prisma as never,
      purchasesService as never,
      realtime as never,
    );
  });

  it('normalizes # searches cleanly in findAll', async () => {
    await service.findAll({ search: '#ORD-20261214' });
    const where = prisma.order.findMany.mock.calls[0][0].where;
    expect(where.OR).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          orderNumber: { contains: 'ORD-20261214', mode: 'insensitive' },
        }),
      ]),
    );
  });

  it('validates ITEM_WISE orders require at least one item and allows IMAGE_NOTE orders', async () => {
    await expect(
      service.create({ vendorId: 'v1', entryMode: EntryMode.ITEM_WISE, items: [] }, 'u1'),
    ).rejects.toThrow(BadRequestException);

    prisma.order.create.mockResolvedValue({
      id: 'ord-1',
      orderNumber: 'ORD-20261214-ABCD',
      entryMode: EntryMode.IMAGE_NOTE,
    });
    const res = await service.create(
      {
        vendorId: 'v1',
        entryMode: EntryMode.IMAGE_NOTE,
        expectedDate: '2026-12-20',
        notes: 'Handwritten slip',
      },
      'u1',
    );
    expect(res.id).toBe('ord-1');
    expect(prisma.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: OrderStatus.ORDERED,
          expectedDate: new Date('2026-12-20'),
        }),
      }),
    );
  });

  it('transitions PARTIALLY_RECEIVED -> RECEIVED and creates Purchases with price refresh', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'ord-1',
      orderNumber: 'ORD-1',
      vendorId: 'v1',
      status: OrderStatus.ORDERED,
      items: [
        { id: 'oi-1', productId: 'p1', orderedQty: 100, receivedQty: 0, unit: 'pcs', expectedPrice: 50 },
      ],
    });
    txMock.orderItem.findMany.mockResolvedValue([
      { id: 'oi-1', orderedQty: 100, receivedQty: 40 },
    ]);
    txMock.order.update.mockResolvedValue({ id: 'ord-1', status: OrderStatus.PARTIALLY_RECEIVED });

    const partial = await service.receive(
      'ord-1',
      { items: [{ orderItemId: 'oi-1', quantityReceived: 40, unitPrice: 52 }] },
      'u1',
    );

    expect(partial.status).toBe(OrderStatus.PARTIALLY_RECEIVED);
    expect(txMock.purchase.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          productId: 'p1',
          quantity: 40,
          unitPrice: 52,
          totalPrice: 2080,
        }),
      }),
    );
    expect(purchasesService.refreshProductLatestPrice).toHaveBeenCalledWith(txMock, 'p1');
    expect(realtime.publishCompanyEvent).toHaveBeenCalledWith('order.received', {
      orderId: 'ord-1',
      status: OrderStatus.PARTIALLY_RECEIVED,
    });
  });

  it('blocks receiving cancelled orders and rejects unknown order items', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'ord-c',
      status: OrderStatus.CANCELLED,
      items: [],
    });
    await expect(service.receive('ord-c', {}, 'u1')).rejects.toThrow(BadRequestException);

    prisma.order.findFirst.mockResolvedValue({
      id: 'ord-1',
      status: OrderStatus.ORDERED,
      items: [{ id: 'oi-1' }],
    });
    await expect(
      service.receive('ord-1', { items: [{ orderItemId: 'foreign', quantityReceived: 1 }] }, 'u1'),
    ).rejects.toThrow(/does not belong/);
  });

  it('converts IMAGE_NOTE orders cleanly via addItems and blocks finished orders', async () => {
    prisma.order.findFirst.mockResolvedValue(null);
    await expect(service.findOne('none')).rejects.toThrow(NotFoundException);

    prisma.order.findFirst.mockResolvedValue({ id: 'ord-1', status: OrderStatus.RECEIVED });
    await expect(
      service.addItems('ord-1', { items: [{ productId: 'p1', orderedQty: 5 }] }),
    ).rejects.toThrow(BadRequestException);

    prisma.order.findFirst.mockResolvedValue({ id: 'ord-1', status: OrderStatus.ORDERED });
    prisma.order.update.mockResolvedValue({ id: 'ord-1', entryMode: EntryMode.ITEM_WISE });
    const updated = await service.addItems('ord-1', {
      items: [{ productId: 'p1', orderedQty: 5, unit: 'kg', expectedPrice: 200 }],
    });
    expect(updated.entryMode).toBe(EntryMode.ITEM_WISE);
  });

  it('returns action queue summary counts and paginated orders cleanly', async () => {
    const prismaFull = {
      ...prisma,
      order: {
        ...prisma.order,
        count: jest
          .fn()
          .mockResolvedValueOnce(4)
          .mockResolvedValueOnce(2)
          .mockResolvedValueOnce(1)
          .mockResolvedValueOnce(1),
        findMany: jest.fn().mockResolvedValue([{ id: 'ord-1' }]),
      },
      orderReceipt: { findUnique: jest.fn(), count: jest.fn().mockResolvedValue(3) },
      purchase: { count: jest.fn().mockResolvedValue(5) },
    };
    const svc = new OrdersService(
      prismaFull as never,
      purchasesService as never,
      realtime as never,
    );

    const summary = await svc.getSummary();
    expect(summary).toEqual({
      openCount: 4,
      overdueCount: 2,
      partialCount: 1,
      receivedTodayCount: 3,
      untaggedSlipsCount: 5,
    });

    const paged = await svc.findAllPaginated({ overdueOnly: true, page: 1, limit: 5 });
    expect(paged).toEqual({ items: [{ id: 'ord-1' }], total: 1, page: 1, limit: 5, totalPages: 1 });
  });
});
