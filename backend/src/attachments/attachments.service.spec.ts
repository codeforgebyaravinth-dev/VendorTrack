import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Readable } from 'stream';
import { AttachmentsService } from './attachments.service';

describe('AttachmentsService', () => {
  let service: AttachmentsService;
  let prisma: {
    attachment: { create: jest.Mock; findFirst: jest.Mock; delete: jest.Mock; aggregate: jest.Mock };
  };
  let realtime: { publishCompanyEvent: jest.Mock };
  let clientMock: {
    putObject: jest.Mock;
    presignedGetObject: jest.Mock;
    getObject: jest.Mock;
    removeObject: jest.Mock;
  };

  beforeEach(() => {
    const config = {
      get: jest.fn((_k: string, def: string) => def),
    } as unknown as ConfigService;

    prisma = {
      attachment: {
        create: jest.fn(),
        findFirst: jest.fn(),
        delete: jest.fn(),
        aggregate: jest.fn().mockResolvedValue({ _count: { id: 2 }, _sum: { sizeBytes: 2048 } }),
      },
    };
    realtime = { publishCompanyEvent: jest.fn().mockResolvedValue(undefined) };

    service = new AttachmentsService(config, prisma as never, realtime as never);
    clientMock = {
      putObject: jest.fn().mockResolvedValue({}),
      presignedGetObject: jest.fn().mockResolvedValue('https://minio.local/signed'),
      getObject: jest.fn().mockResolvedValue(Readable.from(Buffer.from('IMG'))),
      removeObject: jest.fn().mockResolvedValue(undefined),
    };
    (service as unknown as { client: typeof clientMock }).client = clientMock;
  });

  it('rejects missing file, missing parent IDs, and unsafe file extensions', async () => {
    await expect(
      service.upload({ file: undefined as never, uploadedById: 'u1', purchaseId: 'p1' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.upload({
        file: { originalname: 'bill.jpg', mimetype: 'image/jpeg', size: 10, buffer: Buffer.from('a') } as Express.Multer.File,
        uploadedById: 'u1',
      }),
    ).rejects.toThrow(/purchaseId, orderId, or receiptId/);

    await expect(
      service.upload({
        file: { originalname: 'malware.exe', mimetype: 'application/x-msdownload', size: 10, buffer: Buffer.from('a') } as Express.Multer.File,
        uploadedById: 'u1',
        purchaseId: 'p1',
      }),
    ).rejects.toThrow(/Only image files/);
  });

  it('uploads valid image/PDF to MinIO, saves DB row, and publishes realtime event', async () => {
    prisma.attachment.create.mockResolvedValue({ id: 'att-1', objectKey: 'purchases/p1/abc.jpg' });

    const res = await service.upload({
      file: { originalname: 'slip.jpg', mimetype: 'image/jpeg', size: 4, buffer: Buffer.from('1234') } as Express.Multer.File,
      uploadedById: 'u1',
      purchaseId: 'p1',
    });

    expect(res.id).toBe('att-1');
    expect(clientMock.putObject).toHaveBeenCalledTimes(1);
    expect(realtime.publishCompanyEvent).toHaveBeenCalledWith('attachment.created', {
      attachmentId: 'att-1',
      purchaseId: 'p1',
      orderId: undefined,
      receiptId: undefined,
    });
  });

  it('streams, signs, and deletes existing attachments or throws NotFoundException', async () => {
    prisma.attachment.findFirst.mockResolvedValue(null);
    await expect(service.getSignedUrl('missing')).rejects.toThrow(NotFoundException);

    prisma.attachment.findFirst.mockResolvedValue({
      id: 'att-1',
      bucket: 'vendortrack-attachments',
      objectKey: 'purchases/p1/bill.pdf',
      originalName: 'bill.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 100,
    });

    const signed = await service.getSignedUrl('att-1');
    expect(signed.url).toBe('https://minio.local/signed');

    const fileStream = await service.getFileStream('att-1');
    expect(fileStream.mimeType).toBe('application/pdf');

    prisma.attachment.delete.mockResolvedValue({});
    const removed = await service.remove('att-1');
    expect(clientMock.removeObject).toHaveBeenCalled();
    expect(removed).toEqual({ deleted: true, id: 'att-1' });
  });

  it('stores, streams, and deletes attachments cleanly on local disk when STORAGE_DRIVER=local', async () => {
    const os = await import('os');
    const path = await import('path');
    const fs = await import('fs');
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'vt-local-'));

    try {
      const localConfig = {
        get: jest.fn((key: string, def: string) => {
          if (key === 'STORAGE_DRIVER') return 'local';
          if (key === 'LOCAL_STORAGE_DIR') return tmpDir;
          return def;
        }),
      } as unknown as ConfigService;

      const localService = new AttachmentsService(localConfig, prisma as never, realtime as never);
      await localService.onModuleInit();

      prisma.attachment.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'att-local-1',
        ...data,
      }));

      const uploaded = await localService.upload({
        file: {
          originalname: 'paper-bill.png',
          mimetype: 'image/png',
          size: 5,
          buffer: Buffer.from('HELLO'),
        } as Express.Multer.File,
        uploadedById: 'u1',
        purchaseId: 'p1',
      });

      expect(uploaded.bucket).toBe('local');
      prisma.attachment.findFirst.mockResolvedValue(uploaded);

      const signed = await localService.getSignedUrl('att-local-1');
      expect(signed.url).toBe('/api/v1/attachments/att-local-1/file');

      const { stream } = await localService.getFileStream('att-local-1');
      const chunks: Buffer[] = [];
      for await (const ch of stream) chunks.push(Buffer.from(ch));
      expect(Buffer.concat(chunks).toString('utf8')).toBe('HELLO');

      prisma.attachment.delete.mockResolvedValue({});
      await localService.remove('att-local-1');
      await expect(localService.getRawObjectStream(uploaded.objectKey)).rejects.toThrow(NotFoundException);
    } finally {
      await fs.promises.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
