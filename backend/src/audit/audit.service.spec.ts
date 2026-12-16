import { AuditService } from './audit.service';

describe('AuditService', () => {
  let service: AuditService;
  let prisma: {
    auditLog: { create: jest.Mock; findMany: jest.Mock; count: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'a1' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'a1', summary: 'Updated item' }]),
        count: jest.fn().mockResolvedValue(1),
      },
    };
    service = new AuditService(prisma as never);
  });

  it('records audit entries safely without throwing on failure', async () => {
    await service.record({
      action: 'CREATE',
      entityType: 'PURCHASE',
      entityId: 'p1',
      summary: 'Recorded purchase #INV-1',
      actorId: 'u1',
    });
    expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);

    prisma.auditLog.create.mockRejectedValueOnce(new Error('DB transient'));
    await expect(
      service.record({
        action: 'DELETE',
        entityType: 'ORDER',
        entityId: 'o1',
        summary: 'Removed order',
      }),
    ).resolves.toBeUndefined();
  });

  it('returns paginated audit logs when paginated=true', async () => {
    const res = await service.findAll({
      entityType: 'PURCHASE',
      page: 1,
      limit: 20,
      paginated: true,
    });
    expect(res).toEqual({
      items: [{ id: 'a1', summary: 'Updated item' }],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });
});
