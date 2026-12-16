import { SearchService } from './search.service';

describe('SearchService', () => {
  it('returns empty buckets when query is blank and normalizes # search across all entities', async () => {
    const prisma = {
      product: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'p1', name: 'Badam Giri', unit: 'kg', latestPrice: '1035.00', latestUnit: 'kg', brand: null },
        ]),
      },
      vendor: { findMany: jest.fn().mockResolvedValue([]) },
      purchase: { findMany: jest.fn().mockResolvedValue([]) },
      order: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const service = new SearchService(prisma as never);
    expect(await service.globalSearch('  ')).toEqual({
      products: [],
      vendors: [],
      purchases: [],
      orders: [],
    });

    const hashRes = await service.globalSearch('#');
    expect(hashRes.products[0].latestPrice).toBe(1035);
    expect(prisma.vendor.findMany).toHaveBeenCalled();
    expect(prisma.purchase.findMany).toHaveBeenCalled();
    expect(prisma.order.findMany).toHaveBeenCalled();
  });
});
