import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntryMode, PurchaseRecordType } from '@prisma/client';
import { PurchasesService } from './purchases.service';

describe('PurchasesService', () => {
  let service: PurchasesService;
  let txMock: {
    purchase: { create: jest.Mock; update: jest.Mock; findFirst: jest.Mock };
    product: { update: jest.Mock };
  };
  let prisma: {
    purchase: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let realtime: { publishCompanyEvent: jest.Mock };

  beforeEach(() => {
    txMock = {
      purchase: {
        create: jest.fn(),
        update: jest.fn(),
        findFirst: jest.fn(),
      },
      product: { update: jest.fn() },
    };
    prisma = {
      purchase: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
      },
      $transaction: jest.fn((cb: (tx: typeof txMock) => unknown) => cb(txMock)),
    };
    realtime = { publishCompanyEvent: jest.fn().mockResolvedValue(undefined) };
    service = new PurchasesService(prisma as never, realtime as never);
  });

  it('strips # prefix cleanly when searching purchases and applies filters', async () => {
    await service.findAll({
      search: '#INV-401',
      recordType: PurchaseRecordType.ENQUIRY,
      needsDetails: true,
    });

    const where = prisma.purchase.findMany.mock.calls[0][0].where;
    expect(where.recordType).toBe(PurchaseRecordType.ENQUIRY);
    expect(where.entryMode).toBe(EntryMode.IMAGE_NOTE);
    expect(where.productId).toBeNull();
    expect(where.OR).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          billNumber: { contains: 'INV-401', mode: 'insensitive' },
        }),
      ]),
    );
  });

  it('returns existing record for duplicate clientMutationId (offline sync idempotency)', async () => {
    const existing = { id: 'pur-existing', unitPrice: 500 };
    prisma.purchase.findUnique.mockResolvedValue(existing);

    const res = await service.create(
      { entryMode: EntryMode.ITEM_WISE, productId: 'prod-1', clientMutationId: 'mut-1' },
      'user-1',
    );
    expect(res).toBe(existing);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires productId for ITEM_WISE purchases', async () => {
    await expect(
      service.create({ entryMode: EntryMode.ITEM_WISE }, 'user-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('computes totalPrice, supports ENQUIRY + billNumber, refreshes latestPrice, and emits realtime event', async () => {
    const purchaseDate = new Date('2026-07-18T00:00:00Z');
    txMock.purchase.create.mockResolvedValue({
      id: 'pur-1',
      productId: 'prod-1',
      vendorId: 'ven-1',
      unitPrice: 1035,
      unit: 'kg',
      purchaseDate,
    });
    txMock.purchase.findFirst.mockResolvedValue({
      unitPrice: 1035,
      unit: 'kg',
      purchaseDate,
      vendorId: 'ven-1',
    });

    const created = await service.create(
      {
        entryMode: EntryMode.ITEM_WISE,
        recordType: PurchaseRecordType.ENQUIRY,
        billNumber: 'QTN-77',
        vendorId: 'ven-1',
        productId: 'prod-1',
        quantity: 2,
        unit: 'kg',
        unitPrice: 1035,
        purchaseDate: '2026-07-18',
      },
      'user-1',
    );

    expect(created.id).toBe('pur-1');
    expect(txMock.purchase.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          recordType: PurchaseRecordType.ENQUIRY,
          billNumber: 'QTN-77',
          totalPrice: 2070,
        }),
      }),
    );
    expect(txMock.product.update).toHaveBeenCalledWith({
      where: { id: 'prod-1' },
      data: expect.objectContaining({ latestPrice: 1035, latestVendorId: 'ven-1' }),
    });
    expect(realtime.publishCompanyEvent).toHaveBeenCalledWith('purchase.created', {
      purchaseId: 'pur-1',
      productId: 'prod-1',
    });
  });

  it('createBulkBill creates multi-item bill in one batch and refreshes each unique product once', async () => {
    await expect(
      service.createBulkBill({ items: [] }, 'user-1'),
    ).rejects.toThrow(BadRequestException);

    let seq = 0;
    txMock.purchase.create.mockImplementation(({ data }: { data: Record<string, unknown> }) => ({
      id: `p-${++seq}`,
      ...data,
    }));
    txMock.purchase.findFirst.mockResolvedValue(null);

    const bill = await service.createBulkBill(
      {
        vendorId: 'ven-1',
        billNumber: 'B-99',
        items: [
          { productId: 'prod-1', quantity: 2, unitPrice: 100 },
          { productId: 'prod-1', quantity: 3, unitPrice: 110 },
          { productId: 'prod-2', quantity: 1, unitPrice: 50 },
        ],
      },
      'user-1',
    );

    expect(bill.count).toBe(3);
    expect(bill.batchId).toMatch(/^BILL-\d{8}-/);
    expect(txMock.product.update).toHaveBeenCalledTimes(2);
  });

  it('soft-deletes purchases cleanly and throws NotFoundException when missing', async () => {
    prisma.purchase.findFirst.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);

    prisma.purchase.findFirst.mockResolvedValue({ id: 'pur-1', productId: 'prod-1' });
    txMock.purchase.findFirst.mockResolvedValue(null);
    const res = await service.remove('pur-1', 'user-1');

    expect(res).toEqual({ deleted: true, id: 'pur-1' });
    expect(txMock.product.update).toHaveBeenCalledWith({
      where: { id: 'prod-1' },
      data: {
        latestPrice: null,
        latestUnit: null,
        latestPurchaseDate: null,
        latestVendorId: null,
      },
    });
  });

  it('applies gstPercent cleanly to totalPrice and rejects deleted/missing vendor references', async () => {
    const prismaWithRefs = {
      ...prisma,
      vendor: { findFirst: jest.fn().mockResolvedValue(null) },
      product: { findMany: jest.fn().mockResolvedValue([{ id: 'prod-1' }]) },
      purchase: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn(), findUnique: jest.fn(), count: jest.fn().mockResolvedValue(1) },
    };
    const svc = new PurchasesService(prismaWithRefs as never, realtime as never);

    await expect(
      svc.create(
        { entryMode: EntryMode.ITEM_WISE, vendorId: 'bad-v', productId: 'prod-1' },
        'u1',
      ),
    ).rejects.toThrow(/Selected vendor does not exist/);

    prismaWithRefs.vendor.findFirst.mockResolvedValue({ id: 'ven-1' });
    txMock.purchase.create.mockResolvedValue({ id: 'p-gst', productId: 'prod-1', recordType: 'PURCHASE', billNumber: 'G-1', unitPrice: 100 });
    txMock.purchase.findFirst.mockResolvedValue(null);

    await svc.create(
      {
        entryMode: EntryMode.ITEM_WISE,
        vendorId: 'ven-1',
        productId: 'prod-1',
        quantity: 10,
        unitPrice: 100,
        gstPercent: 5,
        discountNote: '2% CD',
      },
      'u1',
    );
    expect(txMock.purchase.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          totalPrice: 1050,
          gstPercent: 5,
          discountNote: '2% CD',
        }),
      }),
    );

    prismaWithRefs.purchase.findMany.mockResolvedValue([{ id: 'p-gst' }]);
    const paged = await svc.findAllPaginated({ page: 1, limit: 10 });
    expect(paged).toEqual({ items: [{ id: 'p-gst' }], total: 1, page: 1, limit: 10, totalPages: 1 });
  });
});
