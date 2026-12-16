import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';

describe('PermissionsGuard', () => {
  let reflector: jest.Mocked<Reflector>;
  let guard: PermissionsGuard;

  const makeContext = (user: Record<string, unknown> | undefined): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as jest.Mocked<Reflector>;
    guard = new PermissionsGuard(reflector);
  });

  it('throws ForbiddenException when user is missing or inactive', () => {
    reflector.getAllAndOverride.mockReturnValue(['canView']);
    expect(() => guard.canActivate(makeContext(undefined))).toThrow(ForbiddenException);
    expect(() =>
      guard.canActivate(makeContext({ id: 'u1', isActive: false, isAdmin: true })),
    ).toThrow(ForbiddenException);
  });

  it('allows active users when route requires no specific permission', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(makeContext({ id: 'u1', isActive: true, isAdmin: false }))).toBe(true);
  });

  it('allows admins regardless of individual permission flags', () => {
    reflector.getAllAndOverride.mockReturnValue(['canBulkImport', 'canDeletePurchase']);
    expect(
      guard.canActivate(
        makeContext({
          id: 'admin-1',
          isActive: true,
          isAdmin: true,
          canBulkImport: false,
          canDeletePurchase: false,
        }),
      ),
    ).toBe(true);
  });

  it('allows staff who hold all required permissions and rejects missing ones', () => {
    reflector.getAllAndOverride.mockReturnValue(['canCreateOrder', 'canReceiveOrder']);

    expect(
      guard.canActivate(
        makeContext({
          id: 'staff-1',
          isActive: true,
          isAdmin: false,
          canCreateOrder: true,
          canReceiveOrder: true,
        }),
      ),
    ).toBe(true);

    expect(() =>
      guard.canActivate(
        makeContext({
          id: 'staff-1',
          isActive: true,
          isAdmin: false,
          canCreateOrder: true,
          canReceiveOrder: false,
        }),
      ),
    ).toThrow(/canReceiveOrder/);
  });
});
