import { buildPaginatedResult, normalizePagination } from './pagination.util';

describe('pagination.util', () => {
  it('clamps page >= 1 and limit between 1 and 200', () => {
    expect(normalizePagination(undefined, undefined)).toEqual({
      page: 1,
      limit: 50,
      skip: 0,
    });
    expect(normalizePagination(-2, 999)).toEqual({
      page: 1,
      limit: 200,
      skip: 0,
    });
    expect(normalizePagination('3', '25')).toEqual({
      page: 3,
      limit: 25,
      skip: 50,
    });
  });

  it('builds PaginatedResult metadata cleanly', () => {
    expect(buildPaginatedResult(['a', 'b'], 11, 1, 5)).toEqual({
      items: ['a', 'b'],
      total: 11,
      page: 1,
      limit: 5,
      totalPages: 3,
    });
    expect(buildPaginatedResult([], 0, 1, 50).totalPages).toBe(1);
  });
});
