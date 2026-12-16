import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: {
    brand: { findMany: jest.Mock; findFirst: jest.Mock; create: jest.Mock; update: jest.Mock };
    product: { findMany: jest.Mock; findFirst: jest.Mock; create: jest.Mock; update: jest.Mock };
    purchase: { findMany: jest.Mock };
  };
  let realtime: { publishCompanyEvent: jest.Mock };

  beforeEach(() => {
    prisma = {
      brand: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      product: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      purchase: { findMany: jest.fn().mockResolvedValue([]) },
    };
    realtime = { publishCompanyEvent: jest.fn().mockResolvedValue(undefined) };
    service = new ProductsService(prisma as never, realtime as never);
  });

  it('overviewSearch returns empty for blank query, supports # shortcut, and exposes only id/name/latestPrice/unit', async () => {
    expect(await service.overviewSearch('   ')).toEqual([]);
    expect(prisma.product.findMany).not.toHaveBeenCalled();

    prisma.product.findMany.mockResolvedValue([
      {
        id: 'p1',
        name: 'Badam Giri',
        unit: 'kg',
        latestPrice: '1035.00',
        latestUnit: 'kg',
      },
    ]);

    const hashBrowse = await service.overviewSearch('#');
    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deletedAt: null, isActive: true },
        take: 25,
      }),
    );
    expect(hashBrowse).toEqual([
      { id: 'p1', name: 'Badam Giri', latestPrice: 1035, unit: 'kg' },
    ]);
    expect(Object.keys(hashBrowse[0]).sort()).toEqual([
      'id',
      'latestPrice',
      'name',
      'unit',
    ]);
  });

  it('restores soft-deleted brand on createBrand instead of duplicating', async () => {
    prisma.brand.findFirst.mockResolvedValue({
      id: 'b1',
      name: 'tohfa',
      deletedAt: new Date(),
    });
    prisma.brand.update.mockResolvedValue({ id: 'b1', name: 'Tohfa', deletedAt: null });

    const brand = await service.createBrand({ name: '  Tohfa ' });
    expect(prisma.brand.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { deletedAt: null, name: 'Tohfa' },
    });
    expect(brand.name).toBe('Tohfa');
  });

  it('sorts vendor price comparison by cheapest latestPrice first and tracks lowest ever', async () => {
    prisma.product.findFirst.mockResolvedValue({ id: 'p1', name: 'Jeera', unit: 'kg' });
    prisma.purchase.findMany.mockResolvedValue([
      {
        unitPrice: 270,
        unit: 'kg',
        purchaseDate: new Date('2026-07-01'),
        vendor: { id: 'v2', name: 'Vendor Expensive' },
      },
      {
        unitPrice: 255,
        unit: 'kg',
        purchaseDate: new Date('2026-06-20'),
        vendor: { id: 'v1', name: 'Sonu' },
      },
      {
        unitPrice: 240,
        unit: 'kg',
        purchaseDate: new Date('2026-05-01'),
        vendor: { id: 'v1', name: 'Sonu' },
      },
    ]);

    const comp = await service.getVendorPriceComparison('p1');
    expect(comp).toHaveLength(2);
    expect(comp[0]).toEqual(
      expect.objectContaining({
        vendorId: 'v1',
        latestPrice: 255,
        lowestPrice: 240,
        purchaseCount: 2,
      }),
    );
    expect(comp[1].vendorId).toBe('v2');
  });

  it('prevents duplicate product creation and throws NotFoundException on missing findOne', async () => {
    prisma.product.findFirst.mockResolvedValue({ id: 'p1', name: 'Cement' });
    await expect(service.create({ name: 'cement', unit: 'bag' })).rejects.toThrow(
      BadRequestException,
    );

    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('checkRate flags price hikes and recommends cheaper vendor', async () => {
    prisma.product.findFirst.mockResolvedValue({
      id: 'p1',
      name: 'Badam Giri',
      unit: 'kg',
      latestPrice: 1000,
    });
    prisma.purchase.findMany.mockResolvedValue([
      { unitPrice: 950, unit: 'kg', purchaseDate: new Date(), vendor: { id: 'v1', name: 'Sonu' } },
      { unitPrice: 1000, unit: 'kg', purchaseDate: new Date(), vendor: { id: 'v2', name: 'Rama' } },
    ]);

    const res = await service.checkRate('p1', 1100);
    expect(res.isHike).toBe(true);
    expect(res.deltaAmount).toBe(100);
    expect(res.deltaPercent).toBe(10);
    expect(res.cheapestVendorName).toBe('Sonu');
    expect(res.alertMessage).toContain('+10%');
  });
});
