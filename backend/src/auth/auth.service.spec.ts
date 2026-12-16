import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: { findUnique: jest.Mock; update: jest.Mock };
    refreshToken: { create: jest.Mock; findUnique: jest.Mock; update: jest.Mock; updateMany: jest.Mock };
  };
  let jwtService: { sign: jest.Mock };
  let config: { get: jest.Mock };
  let realtime: { createConnectionToken: jest.Mock };

  const makeUser = (overrides: Record<string, unknown> = {}) => ({
    id: 'user-1',
    email: 'admin@vendortrack.local',
    fullName: 'Puneet Admin',
    passwordHash: bcrypt.hashSync('ChangeMe123!', 4),
    isActive: true,
    isAdmin: true,
    avatarObjectKey: 'users/user-1/avatar.jpg',
    avatarMimeType: 'image/jpeg',
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn(), update: jest.fn() },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    jwtService = { sign: jest.fn().mockReturnValue('signed-access-jwt') };
    config = { get: jest.fn((_k: string, def: string) => def) };
    realtime = { createConnectionToken: jest.fn().mockReturnValue('centrifugo-jwt') };

    service = new AuthService(
      prisma as never,
      jwtService as unknown as JwtService,
      config as unknown as ConfigService,
      realtime as never,
    );
  });

  describe('login', () => {
    it('authenticates case-insensitively and hides sensitive fields', async () => {
      const user = makeUser();
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });

      const result = await service.login({
        email: '  ADMIN@VendorTrack.local ',
        password: 'ChangeMe123!',
        deviceId: 'pixel-7',
      });

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'admin@vendortrack.local' },
      });
      expect(result.accessToken).toBe('signed-access-jwt');
      expect(result.centrifugoToken).toBe('centrifugo-jwt');
      expect(result.refreshToken).toHaveLength(96);
      expect(result.user.hasPhoto).toBe(true);
      expect((result.user as Record<string, unknown>).passwordHash).toBeUndefined();
      expect((result.user as Record<string, unknown>).avatarObjectKey).toBeUndefined();

      const createdTokenHash = prisma.refreshToken.create.mock.calls[0][0].data.tokenHash;
      expect(createdTokenHash).toBe(
        createHash('sha256').update(result.refreshToken).digest('hex'),
      );
    });

    it('rejects missing user, inactive account, and bad password', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(
        service.login({ email: 'x@test.com', password: '123' }),
      ).rejects.toThrow(UnauthorizedException);

      prisma.user.findUnique.mockResolvedValue(makeUser({ isActive: false }));
      await expect(
        service.login({ email: 'admin@vendortrack.local', password: 'ChangeMe123!' }),
      ).rejects.toThrow(UnauthorizedException);

      prisma.user.findUnique.mockResolvedValue(makeUser());
      await expect(
        service.login({ email: 'admin@vendortrack.local', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh & logout', () => {
    it('rotates valid refresh token and revokes the previous one', async () => {
      const rawToken = 'abc123def';
      const user = makeUser();
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-old',
        deviceId: 'phone-1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        user,
      });
      prisma.refreshToken.update.mockResolvedValue({});
      prisma.refreshToken.create.mockResolvedValue({ id: 'rt-new' });

      const res = await service.refresh({ refreshToken: rawToken });
      expect(prisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'rt-old' },
        data: { revokedAt: expect.any(Date) },
      });
      expect(prisma.refreshToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ deviceId: 'phone-1', userId: 'user-1' }),
      });
      expect(res.accessToken).toBe('signed-access-jwt');
    });

    it('rejects expired or revoked refresh tokens', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-revoked',
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
        user: makeUser(),
      });
      await expect(service.refresh({ refreshToken: 'tok' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('revokes token hash on logout', async () => {
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      const res = await service.logout('raw-refresh');
      expect(res).toEqual({ loggedOut: true });
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          tokenHash: createHash('sha256').update('raw-refresh').digest('hex'),
          revokedAt: null,
        },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('changePassword & me', () => {
    it('changes password only after verifying current password', async () => {
      prisma.user.findUnique.mockResolvedValue(makeUser());
      await expect(service.changePassword('user-1', 'bad', 'NewPass123!')).rejects.toThrow(
        UnauthorizedException,
      );

      prisma.user.update.mockResolvedValue({});
      const res = await service.changePassword('user-1', 'ChangeMe123!', 'NewPass123!');
      expect(res).toEqual({ updated: true });
      const updatedHash = prisma.user.update.mock.calls[0][0].data.passwordHash;
      expect(bcrypt.compareSync('NewPass123!', updatedHash)).toBe(true);
    });

    it('returns user info and fresh centrifugo token from me()', () => {
      const safeUser = { id: 'user-1', email: 'a@b.com' } as never;
      expect(service.me(safeUser)).toEqual({
        user: safeUser,
        centrifugoToken: 'centrifugo-jwt',
      });
    });
  });
});
