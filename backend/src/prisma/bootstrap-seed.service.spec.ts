import * as bcrypt from 'bcryptjs';
import { BootstrapSeedService } from './bootstrap-seed.service';

describe('BootstrapSeedService', () => {
  it('creates initial admin account when database has 0 users', async () => {
    const prisma = {
      user: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'admin-1' }),
      },
    };
    const svc = new BootstrapSeedService(prisma as never);
    await svc.onModuleInit();

    expect(prisma.user.create).toHaveBeenCalledTimes(1);
    const data = prisma.user.create.mock.calls[0][0].data;
    expect(data.email).toBe('admin@vendortrack.local');
    expect(data.isAdmin).toBe(true);
    expect(bcrypt.compareSync('ChangeMe123!', data.passwordHash)).toBe(true);
  });

  it('does nothing when database already has users', async () => {
    const prisma = {
      user: {
        count: jest.fn().mockResolvedValue(2),
        create: jest.fn(),
      },
    };
    const svc = new BootstrapSeedService(prisma as never);
    await svc.onModuleInit();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });
});
