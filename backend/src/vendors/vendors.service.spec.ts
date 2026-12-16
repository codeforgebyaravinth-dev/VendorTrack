import { BadRequestException, NotFoundException } from '@nestjs/common';
import { VendorsService } from './vendors.service';

describe('VendorsService', () => {
  let service: VendorsService;
  let prisma: {
    vendor: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };
  let realtime: { publishCompanyEvent: jest.Mock };

  beforeEach(() => {
    prisma = {
      vendor: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    realtime = { publishCompanyEvent: jest.fn().mockResolvedValue(undefined) };
    service = new VendorsService(prisma as never, realtime as never);
  });

  it('sorts vendors case-insensitively A-Z and strips # from search', async () => {
    prisma.vendor.findMany.mockResolvedValue([
      { id: '2', name: 'sonu Traders' },
      { id: '1', name: 'A1 Agencies' },
      { id: '3', name: 'Manish Bros' },
    ]);

    const res = await service.findAll('#SONU', true);
    expect(prisma.vendor.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isActive: true,
          OR: expect.arrayContaining([
            { name: { contains: 'SONU', mode: 'insensitive' } },
          ]),
        }),
      }),
    );
    expect(res.map((v) => v.name)).toEqual(['A1 Agencies', 'Manish Bros', 'sonu Traders']);
  });

  it('throws NotFoundException when vendor does not exist', async () => {
    prisma.vendor.findFirst.mockResolvedValue(null);
    await expect(service.findOne('v-none')).rejects.toThrow(NotFoundException);
    await expect(service.findOneDetail('v-none')).rejects.toThrow(NotFoundException);
  });

  it('computes A-Z suppliedItems summary with latest & lowest price in findOneDetail', async () => {
    prisma.vendor.findFirst.mockResolvedValue({
      id: 'v-1',
      name: 'Shree Ram',
      _count: { purchases: 3, orders: 1 },
      purchases: [
        {
          id: 'pu1',
          unitPrice: 1050,
          unit: 'kg',
          purchaseDate: new Date('2026-07-01'),
          product: { id: 'p2', name: 'Jeera', unit: 'kg', brand: null },
        },
        {
          id: 'pu2',
          unitPrice: 980,
          unit: 'kg',
          purchaseDate: new Date('2026-05-01'),
          product: { id: 'p2', name: 'Jeera', unit: 'kg', brand: null },
        },
        {
          id: 'pu3',
          unitPrice: 1010,
          unit: 'kg',
          purchaseDate: new Date('2026-06-01'),
          product: { id: 'p1', name: 'Badam Giri', unit: 'kg', brand: { name: 'Tohfa' } },
        },
      ],
      orders: [],
    });

    const detail = await service.findOneDetail('v-1');
    expect(detail.suppliedItems).toHaveLength(2);
    expect(detail.suppliedItems[0].productName).toBe('Badam Giri');
    expect(detail.suppliedItems[1]).toEqual(
      expect.objectContaining({
        productName: 'Jeera',
        latestPrice: 1050,
        lowestPrice: 980,
        purchaseCount: 2,
      }),
    );
  });

  it('prevents duplicate vendor names case-insensitively and emits catalog.updated on create', async () => {
    prisma.vendor.findFirst.mockResolvedValue({ id: 'v-dup', name: 'Sonu' });
    await expect(service.create({ name: 'sonu' })).rejects.toThrow(BadRequestException);

    prisma.vendor.findFirst.mockResolvedValue(null);
    prisma.vendor.create.mockResolvedValue({ id: 'v-new', name: 'Keshav Oils' });
    const created = await service.create({ name: '  Keshav Oils  ' });
    expect(created.name).toBe('Keshav Oils');
    expect(realtime.publishCompanyEvent).toHaveBeenCalledWith('catalog.updated', {
      entity: 'vendor',
      id: 'v-new',
    });
  });
});
