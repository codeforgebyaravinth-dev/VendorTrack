import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as Minio from 'minio';
import { randomUUID } from 'crypto';
import * as path from 'path';
import { Readable } from 'stream';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

export interface UploadAttachmentInput {
  file: Express.Multer.File;
  uploadedById: string;
  purchaseId?: string;
  orderId?: string;
  receiptId?: string;
}

@Injectable()
export class AttachmentsService implements OnModuleInit {
  private readonly logger = new Logger(AttachmentsService.name);
  private readonly driver: 'minio' | 'local';
  private readonly localDir: string;
  private readonly client?: Minio.Client;
  private readonly bucket: string;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {
    const rawDriver = this.config
      .get<string>('STORAGE_DRIVER', 'minio')
      .toLowerCase();
    this.driver = rawDriver === 'local' ? 'local' : 'minio';
    this.localDir = path.resolve(
      this.config.get<string>('LOCAL_STORAGE_DIR', './uploads'),
    );
    this.bucket = this.config.get<string>(
      'MINIO_BUCKET',
      'vendortrack-attachments',
    );
    if (this.driver === 'minio') {
      this.client = new Minio.Client({
        endPoint: this.config.get<string>('MINIO_ENDPOINT', 'localhost'),
        port: Number(this.config.get<string>('MINIO_PORT', '9000')),
        useSSL: this.config.get<string>('MINIO_USE_SSL', 'false') === 'true',
        accessKey: this.config.get<string>(
          'MINIO_ACCESS_KEY',
          'vendortrack_minio',
        ),
        secretKey: this.config.get<string>(
          'MINIO_SECRET_KEY',
          'vendortrack_minio_secret',
        ),
      });
    }
  }

  async onModuleInit() {
    if (this.driver === 'local') {
      await fs.promises.mkdir(this.localDir, { recursive: true });
      this.logger.log(`Using local disk attachment storage: ${this.localDir}`);
      return;
    }
    try {
      await this.ensureBucketExists();
    } catch (err) {
      this.logger.warn(
        `Could not verify MinIO bucket on startup: ${(err as Error).message}`,
      );
    }
  }

  private resolveLocalPath(objectKey: string): string {
    const clean = objectKey.replace(/^[/\\]+/, '');
    const target = path.resolve(this.localDir, clean);
    if (
      target !== this.localDir &&
      !target.startsWith(this.localDir + path.sep)
    ) {
      throw new BadRequestException('Invalid attachment storage path');
    }
    return target;
  }

  async upload(input: UploadAttachmentInput) {
    const { file, uploadedById, purchaseId, orderId, receiptId } = input;
    if (!file) {
      throw new BadRequestException('File is required');
    }
    const mime = (file.mimetype || '').toLowerCase();
    const safeExt = /\.(jpe?g|png|webp|gif|heic|pdf)$/i.test(
      file.originalname || '',
    );
    const isAllowed =
      mime.startsWith('image/') ||
      mime === 'application/pdf' ||
      (mime === 'application/octet-stream' && safeExt);
    if (!isAllowed) {
      throw new BadRequestException(
        'Only image files (JPG, PNG, WEBP) and PDFs are allowed',
      );
    }
    if (!purchaseId && !orderId && !receiptId) {
      throw new BadRequestException(
        'Provide at least one of purchaseId, orderId, or receiptId',
      );
    }

    const ext = path.extname(file.originalname || '').slice(0, 12);
    const folder = purchaseId
      ? `purchases/${purchaseId}`
      : orderId
        ? `orders/${orderId}`
        : `receipts/${receiptId}`;
    const objectKey = `${folder}/${randomUUID()}${ext}`;

    await this.uploadRawBuffer(
      objectKey,
      file.buffer,
      file.mimetype || 'application/octet-stream',
    );

    const attachment = await this.prisma.attachment.create({
      data: {
        bucket: this.driver === 'local' ? 'local' : this.bucket,
        objectKey,
        originalName: file.originalname || 'attachment',
        mimeType: file.mimetype || 'application/octet-stream',
        sizeBytes: file.size,
        purchaseId: purchaseId || null,
        orderId: orderId || null,
        receiptId: receiptId || null,
        uploadedById,
      },
    });

    await this.realtime.publishCompanyEvent('attachment.created', {
      attachmentId: attachment.id,
      purchaseId,
      orderId,
      receiptId,
    });

    return attachment;
  }

  async getSignedUrl(id: string) {
    const attachment = await this.findOrThrow(id);
    if (this.driver === 'local') {
      return {
        id: attachment.id,
        url: `/api/v1/attachments/${attachment.id}/file`,
        expiresInSeconds: 3600,
      };
    }
    const url = await this.client!.presignedGetObject(
      attachment.bucket,
      attachment.objectKey,
      3600,
    );
    return { id: attachment.id, url, expiresInSeconds: 3600 };
  }

  async getFileStream(id: string): Promise<{
    stream: Readable;
    mimeType: string;
    originalName: string;
    sizeBytes: number;
  }> {
    const attachment = await this.findOrThrow(id);
    const stream = await this.getRawObjectStream(attachment.objectKey);
    return {
      stream,
      mimeType: attachment.mimeType,
      originalName: attachment.originalName,
      sizeBytes: attachment.sizeBytes,
    };
  }

  async remove(id: string) {
    const attachment = await this.findOrThrow(id);
    await this.removeRawObject(attachment.objectKey);
    await this.prisma.attachment.delete({ where: { id } });
    return { deleted: true, id };
  }

  async ensureBucketExists(): Promise<void> {
    if (this.driver === 'local') {
      await fs.promises.mkdir(this.localDir, { recursive: true });
      return;
    }
    const exists = await this.client!.bucketExists(this.bucket);
    if (!exists) {
      await this.client!.makeBucket(this.bucket);
      this.logger.log(`Created MinIO bucket: ${this.bucket}`);
    }
  }

  async uploadRawBuffer(
    objectKey: string,
    buffer: Buffer,
    mimeType = 'application/octet-stream',
  ): Promise<void> {
    if (this.driver === 'local') {
      const target = this.resolveLocalPath(objectKey);
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      await fs.promises.writeFile(target, buffer);
      return;
    }
    await this.client!.putObject(this.bucket, objectKey, buffer, buffer.length, {
      'Content-Type': mimeType,
    });
  }

  async uploadRawObject(
    objectKey: string,
    file: Express.Multer.File,
  ): Promise<void> {
    await this.uploadRawBuffer(
      objectKey,
      file.buffer,
      file.mimetype || 'application/octet-stream',
    );
  }

  async getRawObjectStream(objectKey: string): Promise<Readable> {
    if (this.driver === 'local') {
      const target = this.resolveLocalPath(objectKey);
      if (!fs.existsSync(target)) {
        throw new NotFoundException('Attachment file missing from local disk');
      }
      return fs.createReadStream(target);
    }
    return this.client!.getObject(this.bucket, objectKey);
  }

  async removeRawObject(objectKey: string): Promise<void> {
    if (this.driver === 'local') {
      try {
        const target = this.resolveLocalPath(objectKey);
        await fs.promises.unlink(target);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
          this.logger.warn(
            `Failed to delete local file ${objectKey}: ${(err as Error).message}`,
          );
        }
      }
      return;
    }
    try {
      await this.client!.removeObject(this.bucket, objectKey);
    } catch (err) {
      this.logger.warn(
        `Failed to delete MinIO object ${objectKey}: ${(err as Error).message}`,
      );
    }
  }

  async getStorageStats() {
    const agg = await this.prisma.attachment.aggregate({
      where: { deletedAt: null },
      _sum: { sizeBytes: true },
      _count: { id: true },
    });
    const totalBytes = agg._sum.sizeBytes ?? 0;
    return {
      attachmentCount: agg._count.id,
      totalBytes,
      totalMegabytes: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    };
  }

  private async findOrThrow(id: string) {
    const attachment = await this.prisma.attachment.findFirst({
      where: { id, deletedAt: null },
    });
    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }
    return attachment;
  }
}
