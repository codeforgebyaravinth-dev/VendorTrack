import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    refreshToken: { updateMany: jest.Mock };
  };
  let attachmentsService: { uploadRawObject: jest.Mock; removeRawObject: jest.Mock; getRawObjectStream: jest.Mock };
  let realtime: { publishCompanyEvent: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      refreshToken: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
    };
    attachmentsService = {
      uploadRawObject: jest.fn(),
      removeRawObject: jest.fn(),
      getRawObjectStream: jest.fn(),
    };
    realtime = { publishCompanyEvent: jest.fn().mockResolvedValue(undefined) };
    service = new UsersService(
      prisma as never,
      attachmentsService as never,
      realtime as never,
    );
  });

  it('creates staff member with hashed password and granular permission flags', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(({ data }: { data: Record<string, unknown> }) => ({
      id: 'u-staff',
      ...data,
      avatarObjectKey: null,
      avatarMimeType: null,
    }));

    const created = await service.create({
      email: ' Counter1@Shop.local ',
      fullName: 'Ramesh Billing',
      password: 'Password123!',
      canCreatePurchase: true,
      canReceiveOrder: true,
      canDeletePurchase: false,
    });

    expect(created.email).toBe('counter1@shop.local');
    expect(created.hasPhoto).toBe(false);
    const savedHash = prisma.user.create.mock.calls[0][0].data.passwordHash;
    expect(bcrypt.compareSync('Password123!', savedHash)).toBe(true);
    expect(realtime.publishCompanyEvent).toHaveBeenCalledWith('user.updated', {
      userId: 'u-staff',
    });
  });

  it('rejects duplicate emails with ConflictException', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'dup@shop.local' });
    await expect(
      service.create({ email: 'dup@shop.local', fullName: 'Dup', password: 'Password123!' }),
    ).rejects.toThrow(ConflictException);
  });

  it('revokes all active refresh tokens immediately when staff member is deactivated', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u2', email: 'staff@shop.local' });
    prisma.user.update.mockResolvedValue({
      id: 'u2',
      email: 'staff@shop.local',
      isActive: false,
      avatarObjectKey: null,
      avatarMimeType: null,
    });

    await service.update('u2', { isActive: false });
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u2', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(realtime.publishCompanyEvent).toHaveBeenCalledWith('user.updated', {
      userId: 'u2',
    });
  });

  it('prevents non-image staff photo uploads and prevents self-deletion', async () => {
    await expect(
      service.uploadPhoto('u1', {
        originalname: 'doc.pdf',
        mimetype: 'application/pdf',
        buffer: Buffer.from('pdf'),
      } as Express.Multer.File),
    ).rejects.toThrow(BadRequestException);

    await expect(service.remove('u1', 'u1')).rejects.toThrow(BadRequestException);
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.findOneDetail('missing')).rejects.toThrow(NotFoundException);
  });
});
