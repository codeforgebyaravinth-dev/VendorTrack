import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import JSZip from 'jszip';
import { AttachmentsService } from '../attachments/attachments.service';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

export interface BackupCounts {
  users: number;
  vendors: number;
  brands: number;
  products: number;
  purchases: number;
  orders: number;
  orderItems: number;
  orderReceipts: number;
  attachments: number;
  importJobs: number;
}

export interface BackupManifest {
  format: 'vendortrack-archive';
  version: number;
  createdAt: string;
  createdByEmail: string;
  counts: BackupCounts;
  filesIncluded: number;
  missingFilesCount: number;
  dataSha256: string;
}

interface DatabaseSnapshot {
  users: Array<Record<string, unknown>>;
  brands: Array<Record<string, unknown>>;
  vendors: Array<Record<string, unknown>>;
  products: Array<Record<string, unknown>>;
  purchases: Array<Record<string, unknown>>;
  orders: Array<Record<string, unknown>>;
  orderItems: Array<Record<string, unknown>>;
  orderReceipts: Array<Record<string, unknown>>;
  orderReceiptItems: Array<Record<string, unknown>>;
  attachments: Array<Record<string, unknown>>;
  importJobs: Array<Record<string, unknown>>;
}

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly attachmentsService: AttachmentsService,
    private readonly authService: AuthService,
    private readonly realtime: RealtimeService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  async getSummary() {
    const [
      users,
      vendors,
      brands,
      products,
      purchases,
      orders,
      orderItems,
      orderReceipts,
      attachments,
      importJobs,
      storage,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.vendor.count({ where: { deletedAt: null } }),
      this.prisma.brand.count({ where: { deletedAt: null } }),
      this.prisma.product.count({ where: { deletedAt: null } }),
      this.prisma.purchase.count({ where: { deletedAt: null } }),
      this.prisma.order.count({ where: { deletedAt: null } }),
      this.prisma.orderItem.count(),
      this.prisma.orderReceipt.count(),
      this.prisma.attachment.count({ where: { deletedAt: null } }),
      this.prisma.importJob.count(),
      this.attachmentsService.getStorageStats(),
    ]);

    return {
      counts: {
        users,
        vendors,
        brands,
        products,
        purchases,
        orders,
        orderItems,
        orderReceipts,
        attachments,
        importJobs,
      },
      storageMegabytes: storage.totalMegabytes,
      storageBytes: storage.totalBytes,
    };
  }

  async createBackupArchive(createdByEmail: string): Promise<{
    buffer: Buffer;
    filename: string;
    manifest: BackupManifest;
  }> {
    const [
      users,
      brands,
      vendors,
      products,
      purchases,
      orders,
      orderItems,
      orderReceipts,
      orderReceiptItems,
      attachments,
      importJobs,
    ] = await Promise.all([
      this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.brand.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.vendor.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.product.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.purchase.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.order.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.orderItem.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.orderReceipt.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.orderReceiptItem.findMany(),
      this.prisma.attachment.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.importJob.findMany({ orderBy: { createdAt: 'asc' } }),
    ]);

    const snapshot: DatabaseSnapshot = {
      users,
      brands,
      vendors,
      products,
      purchases,
      orders,
      orderItems,
      orderReceipts,
      orderReceiptItems,
      attachments,
      importJobs,
    };

    const dataJson = JSON.stringify(snapshot, null, 2);
    const dataSha256 = createHash('sha256').update(dataJson).digest('hex');

    const zip = new JSZip();
    zip.file('data/database.json', dataJson);

    // Collect every object stored in MinIO (attachments + staff profile photos)
    const objectKeys = new Set<string>();
    for (const att of attachments) {
      if (att.objectKey && !att.deletedAt) {
        objectKeys.add(att.objectKey);
      }
    }
    for (const u of users) {
      if (u.avatarObjectKey) {
        objectKeys.add(u.avatarObjectKey);
      }
    }

    let filesIncluded = 0;
    let missingFilesCount = 0;

    for (const objectKey of objectKeys) {
      try {
        const stream = await this.attachmentsService.getRawObjectStream(objectKey);
        const buf = await this.streamToBuffer(stream);
        zip.file(`files/${objectKey}`, buf);
        filesIncluded += 1;
      } catch (err) {
        missingFilesCount += 1;
        this.logger.warn(
          `Skipped missing MinIO object "${objectKey}" during backup: ${(err as Error).message}`,
        );
      }
    }

    const counts: BackupCounts = {
      users: users.length,
      vendors: vendors.filter((v) => !v.deletedAt).length,
      brands: brands.filter((b) => !b.deletedAt).length,
      products: products.filter((p) => !p.deletedAt).length,
      purchases: purchases.filter((p) => !p.deletedAt).length,
      orders: orders.filter((o) => !o.deletedAt).length,
      orderItems: orderItems.length,
      orderReceipts: orderReceipts.length,
      attachments: attachments.filter((a) => !a.deletedAt).length,
      importJobs: importJobs.length,
    };

    const now = new Date();
    const manifest: BackupManifest = {
      format: 'vendortrack-archive',
      version: 1,
      createdAt: now.toISOString(),
      createdByEmail,
      counts,
      filesIncluded,
      missingFilesCount,
      dataSha256,
    };

    zip.file('manifest.json', JSON.stringify(manifest, null, 2));
    zip.file(
      'README_RESTORE.txt',
      [
        'VendorTrack Complete Backup Archive',
        '===================================',
        `Created: ${manifest.createdAt}`,
        `Created By: ${createdByEmail}`,
        '',
        'How to Restore on Any New Server or Computer:',
        '1. Keep this .zip file untouched (do NOT edit or rename files inside).',
        '2. Open the VendorTrack Desktop Dashboard as an Admin user.',
        '3. Click "Backup & Restore" in the left sidebar.',
        '4. Upload this .zip file and click "Confirm & Restore Everything".',
        '',
        'All vendors, items, prices, purchases, orders, staff logins/permissions,',
        'and uploaded bill/order/staff photos will be restored automatically.',
      ].join('\n'),
    );

    const buffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });

    const stamp = now
      .toISOString()
      .replace(/[-:]/g, '')
      .replace('T', '-')
      .slice(0, 15);
    const filename = `vendortrack-backup-${stamp}.zip`;

    return { buffer, filename, manifest };
  }

  async inspectArchive(fileBuffer: Buffer) {
    const parsed = await this.parseAndVerifyArchive(fileBuffer);
    return {
      valid: true,
      manifest: parsed.manifest,
      filesInArchive: parsed.fileEntries.size,
      warnings: parsed.warnings,
    };
  }

  async restoreArchive(
    fileBuffer: Buffer,
    actingUser: { id: string; email: string },
  ) {
    const parsed = await this.parseAndVerifyArchive(fileBuffer);
    const { snapshot, manifest, fileEntries } = parsed;

    if (!snapshot.users.length) {
      throw new BadRequestException(
        'Backup contains no user accounts and cannot be restored',
      );
    }

    const hasActiveAdmin = snapshot.users.some(
      (u) => Boolean(u.isAdmin) && u.isActive !== false,
    );
    if (!hasActiveAdmin) {
      throw new BadRequestException(
        'Backup must contain at least one active Admin account',
      );
    }

    // Build mime-type map from attachment metadata & staff avatars before uploading files
    const mimeMap = new Map<string, string>();
    for (const att of snapshot.attachments) {
      if (typeof att.objectKey === 'string' && typeof att.mimeType === 'string') {
        mimeMap.set(att.objectKey, att.mimeType);
      }
    }
    for (const u of snapshot.users) {
      if (
        typeof u.avatarObjectKey === 'string' &&
        typeof u.avatarMimeType === 'string'
      ) {
        mimeMap.set(u.avatarObjectKey, u.avatarMimeType);
      }
    }

    // Upload referenced binary objects back to MinIO before mutating PostgreSQL
    await this.attachmentsService.ensureBucketExists();
    let filesRestored = 0;
    for (const [objectKey, buf] of fileEntries.entries()) {
      const mimeType = mimeMap.get(objectKey);
      if (!mimeType) continue;
      await this.attachmentsService.uploadRawBuffer(objectKey, buf, mimeType);
      filesRestored += 1;
    }

    // Atomically replace database contents in foreign-key order
    await this.prisma.$transaction(
      async (tx) => {
        await tx.orderReceiptItem.deleteMany();
        await tx.orderReceipt.deleteMany();
        await tx.orderItem.deleteMany();
        await tx.attachment.deleteMany();
        await tx.purchase.deleteMany();
        await tx.order.deleteMany();
        await tx.product.deleteMany();
        await tx.brand.deleteMany();
        await tx.vendor.deleteMany();
        await tx.importJob.deleteMany();
        await tx.refreshToken.deleteMany();
        await tx.user.deleteMany();

        if (snapshot.users.length) {
          await tx.user.createMany({
            data: snapshot.users.map((u) => ({
              id: String(u.id),
              email: String(u.email),
              fullName: String(u.fullName),
              phone: this.optStr(u.phone),
              employeeCode: this.optStr(u.employeeCode),
              designation: this.optStr(u.designation),
              department: this.optStr(u.department),
              deviceName: this.optStr(u.deviceName),
              address: this.optStr(u.address),
              emergencyContact: this.optStr(u.emergencyContact),
              joinedAt: this.optDate(u.joinedAt),
              notes: this.optStr(u.notes),
              avatarObjectKey: this.optStr(u.avatarObjectKey),
              avatarMimeType: this.optStr(u.avatarMimeType),
              passwordHash: String(u.passwordHash),
              isActive: u.isActive !== false,
              isAdmin: Boolean(u.isAdmin),
              canView: u.canView !== false,
              canCreatePurchase: Boolean(u.canCreatePurchase),
              canEditPurchase: Boolean(u.canEditPurchase),
              canDeletePurchase: Boolean(u.canDeletePurchase),
              canCreateOrder: Boolean(u.canCreateOrder),
              canReceiveOrder: Boolean(u.canReceiveOrder),
              canManageCatalog: Boolean(u.canManageCatalog),
              canExport: Boolean(u.canExport),
              canBulkImport: Boolean(u.canBulkImport),
              createdAt: this.reqDate(u.createdAt),
              updatedAt: this.reqDate(u.updatedAt),
            })),
          });
        }

        if (snapshot.brands.length) {
          await tx.brand.createMany({
            data: snapshot.brands.map((b) => ({
              id: String(b.id),
              name: String(b.name),
              deletedAt: this.optDate(b.deletedAt),
              createdAt: this.reqDate(b.createdAt),
              updatedAt: this.reqDate(b.updatedAt),
            })),
          });
        }

        if (snapshot.vendors.length) {
          await tx.vendor.createMany({
            data: snapshot.vendors.map((v) => ({
              id: String(v.id),
              name: String(v.name),
              phone: this.optStr(v.phone),
              email: this.optStr(v.email),
              address: this.optStr(v.address),
              gstNumber: this.optStr(v.gstNumber),
              notes: this.optStr(v.notes),
              isActive: v.isActive !== false,
              deletedAt: this.optDate(v.deletedAt),
              createdAt: this.reqDate(v.createdAt),
              updatedAt: this.reqDate(v.updatedAt),
            })),
          });
        }

        if (snapshot.products.length) {
          await tx.product.createMany({
            data: snapshot.products.map((p) => ({
              id: String(p.id),
              name: String(p.name),
              sku: this.optStr(p.sku),
              unit: String(p.unit || 'pcs'),
              brandId: this.optStr(p.brandId),
              notes: this.optStr(p.notes),
              isActive: p.isActive !== false,
              latestPrice: this.optDecimal(p.latestPrice),
              latestUnit: this.optStr(p.latestUnit),
              latestPurchaseDate: this.optDate(p.latestPurchaseDate),
              latestVendorId: this.optStr(p.latestVendorId),
              deletedAt: this.optDate(p.deletedAt),
              createdAt: this.reqDate(p.createdAt),
              updatedAt: this.reqDate(p.updatedAt),
            })),
          });
        }

        if (snapshot.purchases.length) {
          await tx.purchase.createMany({
            data: snapshot.purchases.map((p) => ({
              id: String(p.id),
              entryMode: (p.entryMode as 'ITEM_WISE' | 'IMAGE_NOTE') || 'ITEM_WISE',
              recordType: (p.recordType as 'PURCHASE' | 'ENQUIRY') || 'PURCHASE',
              billNumber: this.optStr(p.billNumber),
              batchId: this.optStr(p.batchId),
              vendorId: this.optStr(p.vendorId),
              productId: this.optStr(p.productId),
              quantity: this.optDecimal(p.quantity),
              unit: this.optStr(p.unit),
              unitPrice: this.optDecimal(p.unitPrice),
              totalPrice: this.optDecimal(p.totalPrice),
              purchaseDate: this.reqDate(p.purchaseDate),
              notes: this.optStr(p.notes),
              clientMutationId: this.optStr(p.clientMutationId),
              createdById: String(p.createdById),
              updatedById: this.optStr(p.updatedById),
              deletedAt: this.optDate(p.deletedAt),
              createdAt: this.reqDate(p.createdAt),
              updatedAt: this.reqDate(p.updatedAt),
            })),
          });
        }

        if (snapshot.orders.length) {
          await tx.order.createMany({
            data: snapshot.orders.map((o) => ({
              id: String(o.id),
              orderNumber: String(o.orderNumber),
              entryMode: (o.entryMode as 'ITEM_WISE' | 'IMAGE_NOTE') || 'ITEM_WISE',
              vendorId: String(o.vendorId),
              orderDate: this.reqDate(o.orderDate),
              expectedDate: this.optDate(o.expectedDate),
              status:
                (o.status as
                  | 'ORDERED'
                  | 'PARTIALLY_RECEIVED'
                  | 'RECEIVED'
                  | 'CANCELLED') || 'ORDERED',
              notes: this.optStr(o.notes),
              clientMutationId: this.optStr(o.clientMutationId),
              createdById: String(o.createdById),
              deletedAt: this.optDate(o.deletedAt),
              createdAt: this.reqDate(o.createdAt),
              updatedAt: this.reqDate(o.updatedAt),
            })),
          });
        }

        if (snapshot.orderItems.length) {
          await tx.orderItem.createMany({
            data: snapshot.orderItems.map((oi) => ({
              id: String(oi.id),
              orderId: String(oi.orderId),
              productId: String(oi.productId),
              orderedQty: this.reqDecimal(oi.orderedQty),
              receivedQty: this.optDecimal(oi.receivedQty) ?? new Prisma.Decimal(0),
              unit: String(oi.unit || 'pcs'),
              expectedPrice: this.optDecimal(oi.expectedPrice),
              notes: this.optStr(oi.notes),
              createdAt: this.reqDate(oi.createdAt),
              updatedAt: this.reqDate(oi.updatedAt),
            })),
          });
        }

        if (snapshot.orderReceipts.length) {
          await tx.orderReceipt.createMany({
            data: snapshot.orderReceipts.map((r) => ({
              id: String(r.id),
              orderId: String(r.orderId),
              receivedDate: this.reqDate(r.receivedDate),
              notes: this.optStr(r.notes),
              markComplete: Boolean(r.markComplete),
              clientMutationId: this.optStr(r.clientMutationId),
              receivedById: String(r.receivedById),
              createdAt: this.reqDate(r.createdAt),
            })),
          });
        }

        if (snapshot.orderReceiptItems.length) {
          await tx.orderReceiptItem.createMany({
            data: snapshot.orderReceiptItems.map((ri) => ({
              id: String(ri.id),
              receiptId: String(ri.receiptId),
              orderItemId: String(ri.orderItemId),
              quantityReceived: this.reqDecimal(ri.quantityReceived),
              unitPrice: this.optDecimal(ri.unitPrice),
            })),
          });
        }

        if (snapshot.attachments.length) {
          await tx.attachment.createMany({
            data: snapshot.attachments.map((a) => ({
              id: String(a.id),
              bucket: String(a.bucket || 'vendortrack-attachments'),
              objectKey: String(a.objectKey),
              originalName: String(a.originalName || 'attachment'),
              mimeType: String(a.mimeType || 'application/octet-stream'),
              sizeBytes: Number(a.sizeBytes || 0),
              purchaseId: this.optStr(a.purchaseId),
              orderId: this.optStr(a.orderId),
              receiptId: this.optStr(a.receiptId),
              uploadedById: String(a.uploadedById),
              deletedAt: this.optDate(a.deletedAt),
              createdAt: this.reqDate(a.createdAt),
            })),
          });
        }

        if (snapshot.importJobs.length) {
          await tx.importJob.createMany({
            data: snapshot.importJobs.map((j) => ({
              id: String(j.id),
              type: (j.type as 'PRODUCTS' | 'VENDORS' | 'PURCHASES') || 'PRODUCTS',
              status:
                (j.status as
                  | 'PENDING'
                  | 'PROCESSING'
                  | 'COMPLETED'
                  | 'FAILED') || 'COMPLETED',
              fileName: String(j.fileName || 'import.xlsx'),
              totalRows: Number(j.totalRows || 0),
              successRows: Number(j.successRows || 0),
              failedRows: Number(j.failedRows || 0),
              errorsJson: (j.errorsJson as Prisma.InputJsonValue) ?? undefined,
              createdById: String(j.createdById),
              createdAt: this.reqDate(j.createdAt),
              completedAt: this.optDate(j.completedAt),
            })),
          });
        }
      },
      { timeout: 60000 },
    );

    // Keep the admin logged in seamlessly even when restoring onto a fresh server
    const allRestoredUsers = await this.prisma.user.findMany();
    const sessionUser =
      allRestoredUsers.find((u) => u.id === actingUser.id && u.isActive) ??
      allRestoredUsers.find(
        (u) =>
          u.email.toLowerCase() === actingUser.email.toLowerCase() && u.isActive,
      ) ??
      allRestoredUsers.find((u) => u.isAdmin && u.isActive) ??
      allRestoredUsers[0];

    const session = await this.authService.issueSessionForUser(
      sessionUser,
      'web-dashboard',
    );

    await this.auditService?.record({
      action: 'BACKUP_RESTORE',
      entityType: 'BACKUP',
      entityId: actingUser.id,
      summary: `Restored complete backup archive (${manifest.counts.purchases} purchases, ${manifest.counts.orders} orders, ${filesRestored} files)`,
      actorId: actingUser.id,
    });

    await this.realtime.publishCompanyEvent('backup.restored', {
      restoredAt: new Date().toISOString(),
    });

    return {
      restored: true,
      manifest,
      filesRestored,
      session,
    };
  }

  private async parseAndVerifyArchive(fileBuffer: Buffer) {
    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(fileBuffer);
    } catch {
      throw new BadRequestException(
        'Invalid file. Please upload a valid VendorTrack .zip backup archive.',
      );
    }

    const manifestFile = zip.file('manifest.json');
    const dataFile = zip.file('data/database.json');
    if (!manifestFile || !dataFile) {
      throw new BadRequestException(
        'This zip file is not a VendorTrack backup archive (missing manifest.json or data/database.json).',
      );
    }

    let manifest: BackupManifest;
    let snapshot: DatabaseSnapshot;
    let dataRaw: string;

    try {
      manifest = JSON.parse(await manifestFile.async('string')) as BackupManifest;
      dataRaw = await dataFile.async('string');
      snapshot = JSON.parse(dataRaw) as DatabaseSnapshot;
    } catch {
      throw new BadRequestException(
        'Backup metadata is corrupted or unreadable.',
      );
    }

    if (manifest.format !== 'vendortrack-archive' || manifest.version !== 1) {
      throw new BadRequestException(
        'Unsupported backup archive format or version.',
      );
    }

    const actualSha = createHash('sha256').update(dataRaw).digest('hex');
    if (actualSha !== manifest.dataSha256) {
      throw new BadRequestException(
        'Backup integrity check failed (checksum mismatch). The file may be corrupted or modified.',
      );
    }

    const fileEntries = new Map<string, Buffer>();
    const warnings: string[] = [];
    const zipEntries = Object.values(zip.files);
    for (const entry of zipEntries) {
      if (!entry.dir && entry.name.startsWith('files/')) {
        const objectKey = entry.name.slice('files/'.length);
        if (objectKey) {
          fileEntries.set(objectKey, await entry.async('nodebuffer'));
        }
      }
    }

    for (const att of snapshot.attachments ?? []) {
      if (
        typeof att.objectKey === 'string' &&
        !att.deletedAt &&
        !fileEntries.has(att.objectKey)
      ) {
        warnings.push(`Missing bill/order photo: ${att.originalName ?? att.objectKey}`);
      }
    }

    return { manifest, snapshot, fileEntries, warnings };
  }

  private async streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  private optStr(val: unknown): string | null {
    return val === null || val === undefined ? null : String(val);
  }

  private optDate(val: unknown): Date | null {
    if (val === null || val === undefined || val === '') return null;
    return new Date(String(val));
  }

  private reqDate(val: unknown): Date {
    return val ? new Date(String(val)) : new Date();
  }

  private optDecimal(val: unknown): Prisma.Decimal | null {
    if (val === null || val === undefined || val === '') return null;
    return new Prisma.Decimal(String(val));
  }

  private reqDecimal(val: unknown): Prisma.Decimal {
    return new Prisma.Decimal(String(val ?? 0));
  }
}
