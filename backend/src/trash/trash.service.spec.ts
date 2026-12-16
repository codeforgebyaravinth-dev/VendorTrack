import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TrashService } from './trash.service';

describe('TrashService', () => {
  let service: TrashService;
  let txMock: { purchase: { update: jest.Mock } };
  let prisma: Record<string, any>;
  let purchasesService: { refreshProductLatestPrice: jest.Mock };
  let realtime: { publishCompanyEvent: jest.Mock };
  let auditService: { record: jest.Mock };

  beforeEach(() => {
    txMock = { purchase: { update: jest.fn().mockResolvedValue({}) } };
    prisma = {
      purchase: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn() },
      order: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), update: jest.fn() },
      vendor: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), update: jest.fn() },
      product: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), update: jest.fn() },
      $transaction: jest.fn((cb: (tx: typeof txMock) => unknown) => cb(txMock)),
    };
    purchasesService = { refreshProductLatestPrice: jest.fn().mockResolvedValue(undefined) };
    realtime = { publishCompanyEvent: jest.fn().mockResolvedValue(undefined) };
    auditService = { record: jest.fn().mockResolvedValue(undefined) };

    service = new TrashService(
      prisma as never,
      purchasesService as never,
      realtime as never,
      auditService as never,
    );
  });

  it('restores soft-deleted purchases and refreshes product latest price', async () => {
    prisma.purchase.findUnique.mockResolvedValue({
      id: 'p1',
      productId: 'prod-1',
      billNumber: 'INV-12',
      deletedAt: new Date(),
    });

    const res = await service.restore('purchase', 'p1', 'admin-1');
    expect(res).toEqual({ restored: true, entityType: 'PURCHASE', id: 'p1' });
    expect(purchasesService.refreshProductLatestPrice).toHaveBeenCalledWith(txMock, 'prod-1');
    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RESTORE', entityType: 'PURCHASE', entityId: 'p1' }),
    );
    expect(realtime.publishCompanyEvent).toHaveBeenCalledWith('purchase.updated', {
      purchaseId: 'p1',
      restored: true,
    });
  });

  it('throws NotFoundException if item is not deleted and BadRequestException for invalid entity type', async () => {
    prisma.vendor.findUnique.mockResolvedValue({ id: 'v1', deletedAt: null });
    await expect(service.restore('VENDOR', 'v1', 'u1')).rejects.toThrow(NotFoundException);
    await expect(service.restore('INVALID', '1', 'u1')).rejects.toThrow(BadRequestException);
  });
});
