import { BadRequestException } from '@nestjs/common';
import JSZip from 'jszip';
import { Readable } from 'stream';
import { BackupService } from './backup.service';

describe('BackupService', () => {
  let service: BackupService;
  let prisma: Record<string, any>;
  let attachmentsService: Record<string, jest.Mock>;
  let authService: Record<string, jest.Mock>;
  let realtime: Record<string, jest.Mock>;

  const sampleUser = {
    id: 'u-admin',
    email: 'admin@vendortrack.local',
    fullName: 'Puneet Admin',
    passwordHash: 'hash',
    isAdmin: true,
    isActive: true,
    avatarObjectKey: null,
    avatarMimeType: null,
    createdAt: new Date('2026-12-01T00:00:00Z'),
  };

  beforeEach(() => {
    prisma = {
      user: { count: jest.fn().mockResolvedValue(1), findMany: jest.fn().mockResolvedValue([sampleUser]) },
      vendor: { count: jest.fn().mockResolvedValue(1), findMany: jest.fn().mockResolvedValue([{ id: 'v1', name: 'Shree Ram', deletedAt: null }]) },
      brand: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      product: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      purchase: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      order: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      orderItem: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      orderReceipt: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      orderReceiptItem: { findMany: jest.fn().mockResolvedValue([]) },
      attachment: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'att-1',
            objectKey: 'purchases/p1/bill.jpg',
            originalName: 'bill.jpg',
            mimeType: 'image/jpeg',
            sizeBytes: 5,
            deletedAt: null,
          },
        ]),
      },
      importJob: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(),
    };

    attachmentsService = {
      getStorageStats: jest.fn().mockResolvedValue({ totalBytes: 1024, totalMegabytes: 0.01 }),
      getRawObjectStream: jest.fn().mockResolvedValue(Readable.from(Buffer.from('PHOTO'))),
      ensureBucketExists: jest.fn().mockResolvedValue(undefined),
      uploadRawBuffer: jest.fn().mockResolvedValue(undefined),
    };
    authService = { issueSessionForUser: jest.fn().mockResolvedValue({ accessToken: 'tok' }) };
    realtime = { publishCompanyEvent: jest.fn().mockResolvedValue(undefined) };

    service = new BackupService(
      prisma as never,
      attachmentsService as never,
      authService as never,
      realtime as never,
    );
  });

  it('creates portable ZIP backup with SHA-256 manifest, readme, data, and binary files', async () => {
    const archive = await service.createBackupArchive('admin@vendortrack.local');
    expect(archive.filename).toMatch(/^vendortrack-backup-\d{8}-\d{6}\.zip$/);
    expect(archive.manifest.format).toBe('vendortrack-archive');
    expect(archive.manifest.filesIncluded).toBe(1);
    expect(archive.manifest.counts.vendors).toBe(1);

    const inspected = await service.inspectArchive(archive.buffer);
    expect(inspected.valid).toBe(true);
    expect(inspected.filesInArchive).toBe(1);
    expect(inspected.warnings).toEqual([]);
  });

  it('rejects tampered ZIP archives when SHA-256 checksum mismatches', async () => {
    const archive = await service.createBackupArchive('admin@vendortrack.local');
    const zip = await JSZip.loadAsync(archive.buffer);
    zip.file('data/database.json', '{"users":[]}');
    const tampered = await zip.generateAsync({ type: 'nodebuffer' });

    await expect(service.inspectArchive(tampered)).rejects.toThrow(
      /integrity check failed/i,
    );
    await expect(
      service.restoreArchive(Buffer.from('not-a-zip'), {
        id: 'u-admin',
        email: 'admin@vendortrack.local',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks restore when backup contains no active admin account', async () => {
    const nonAdmin = { ...sampleUser, isAdmin: false };
    prisma.user.findMany.mockResolvedValue([nonAdmin]);
    prisma.attachment.findMany.mockResolvedValue([]);

    const archive = await service.createBackupArchive('staff@vendortrack.local');
    await expect(
      service.restoreArchive(archive.buffer, {
        id: 'u-admin',
        email: 'admin@vendortrack.local',
      }),
    ).rejects.toThrow(/at least one active Admin account/i);
  });
});
