import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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
  private readonly client: Minio.Client;
  private readonly bucket: string;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {
    this.bucket = this.config.get<string>(
      'MINIO_BUCKET',
      'vendortrack-attachments',
    );
    this.client = new Minio.Client({
      endPoint: this.config.get<string>('MINIO_ENDPOINT', 'localhost'),
      port: Number(this.config.get<string>('MINIO_PORT', '9000')),
      useSSL: this.config.get<string>('MINIO_USE_SSL', 'false') === 'true',
      accessKey: this.config.get<string>('MINIO_ACCESS_KEY', 'vendortrack_minio'),
      secretKey: this.config.get<string>(
        'MINIO_SECRET_KEY',
        'vendortrack_minio_secret',
      ),
    });
  }

  async onModuleInit() {
    try {
      const exists = await this.client.bucketExists(this.bucket);
      if (!exists) {
        await this.client.makeBucket(this.bucket);
        this.logger.log(`Created MinIO bucket: ${this.bucket}`);
      }
    } catch (err) {
      this.logger.warn(
        `Could not verify MinIO bucket on startup: ${(err as Error).message}`,
      );
    }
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

    await this.client.putObject(this.bucket, objectKey, file.buffer, file.size, {
      'Content-Type': file.mimetype || 'application/octet-stream',
    });

    const attachment = await this.prisma.attachment.create({
      data: {
        bucket: this.bucket,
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
    const url = await this.client.presignedGetObject(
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
    const stream = await this.client.getObject(
      attachment.bucket,
      attachment.objectKey,
    );
    return {
      stream,
      mimeType: attachment.mimeType,
      originalName: attachment.originalName,
      sizeBytes: attachment.sizeBytes,
    };
  }

  async remove(id: string) {
    const attachment = await this.findOrThrow(id);
    try {
      await this.client.removeObject(attachment.bucket, attachment.objectKey);
    } catch (err) {
      this.logger.warn(
        `Failed to delete MinIO object ${attachment.objectKey}: ${(err as Error).message}`,
      );
    }
    await this.prisma.attachment.delete({ where: { id } });
    return { deleted: true, id };
  }

  async ensureBucketExists(): Promise<void> {
    const exists = await this.client.bucketExists(this.bucket);
    if (!exists) {
      await this.client.makeBucket(this.bucket);
      this.logger.log(`Created MinIO bucket: ${this.bucket}`);
    }
  }

  async uploadRawBuffer(
    objectKey: string,
    buffer: Buffer,
    mimeType = 'application/octet-stream',
  ): Promise<void> {
    await this.client.putObject(this.bucket, objectKey, buffer, buffer.length, {
      'Content-Type': mimeType,
    });
  }

  async uploadRawObject(
    objectKey: string,
    file: Express.Multer.File,
  ): Promise<void> {
    await this.client.putObject(this.bucket, objectKey, file.buffer, file.size, {
      'Content-Type': file.mimetype || 'application/octet-stream',
    });
  }

  async getRawObjectStream(objectKey: string): Promise<Readable> {
    return this.client.getObject(this.bucket, objectKey);
  }

  async removeRawObject(objectKey: string): Promise<void> {
    try {
      await this.client.removeObject(this.bucket, objectKey);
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
