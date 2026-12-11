import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { EntryMode, ImportStatus, ImportType } from '@prisma/client';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { PurchasesService } from '../purchases/purchases.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  BRAND_ALIASES,
  DATE_ALIASES,
  ImportRowError,
  NOTES_ALIASES,
  PRICE_ALIASES,
  PRODUCT_NAME_ALIASES,
  QTY_ALIASES,
  UNIT_ALIASES,
  VENDOR_NAME_ALIASES,
  parseFlexibleDate,
  parseFlexiblePrice,
  parseSpreadsheetBuffer,
  pickField,
} from './imports.parser';

export interface BulkImportJobPayload {
  importJobId: string;
  type: ImportType;
  fileName: string;
  fileBase64: string;
  userId: string;
  sheetName?: string;
}

@Processor('bulk-import')
export class ImportsProcessor extends WorkerHost {
  private readonly logger = new Logger(ImportsProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly purchasesService: PurchasesService,
    private readonly realtime: RealtimeService,
  ) {
    super();
  }

  async process(job: Job<BulkImportJobPayload>): Promise<void> {
    const { importJobId, type, fileName, fileBase64, userId, sheetName } =
      job.data;
    await this.prisma.importJob.update({
      where: { id: importJobId },
      data: { status: ImportStatus.PROCESSING },
    });

    const errors: ImportRowError[] = [];
    let successRows = 0;
    let totalRows = 0;

    try {
      const { rows } = await parseSpreadsheetBuffer(
        Buffer.from(fileBase64, 'base64'),
        fileName,
        sheetName,
      );
      totalRows = rows.length;

      const affectedProducts = new Set<string>();

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowNum = Number(row.__row || i + 2);
        const sheet = row.__sheet;
        try {
          if (type === ImportType.VENDORS) {
            await this.importVendorRow(row);
          } else if (type === ImportType.PRODUCTS) {
            await this.importProductRow(row);
          } else if (type === ImportType.PURCHASES) {
            const productId = await this.importPurchaseRow(row, userId);
            if (productId) affectedProducts.add(productId);
          }
          successRows++;
        } catch (err) {
          errors.push({ row: rowNum, sheet, error: (err as Error).message });
        }
      }

      if (affectedProducts.size > 0) {
        await this.prisma.$transaction(async (tx) => {
          for (const productId of affectedProducts) {
            await this.purchasesService.refreshProductLatestPrice(tx, productId);
          }
        });
      }

      await this.prisma.importJob.update({
        where: { id: importJobId },
        data: {
          status: ImportStatus.COMPLETED,
          totalRows,
          successRows,
          failedRows: errors.length,
          errorsJson: errors as unknown as object,
          completedAt: new Date(),
        },
      });

      await this.realtime.publishCompanyEvent('import.completed', {
        importJobId,
        type,
        successRows,
        failedRows: errors.length,
      });
    } catch (err) {
      this.logger.error(
        `Bulk import ${importJobId} failed: ${(err as Error).message}`,
      );
      await this.prisma.importJob.update({
        where: { id: importJobId },
        data: {
          status: ImportStatus.FAILED,
          totalRows,
          successRows,
          failedRows: errors.length + 1,
          errorsJson: [
            ...errors,
            { row: 0, error: (err as Error).message },
          ] as unknown as object,
          completedAt: new Date(),
        },
      });
    }
  }

  private async importVendorRow(row: Record<string, string>) {
    const name = pickField(row, VENDOR_NAME_ALIASES);
    if (!name) throw new Error('Missing vendor name');

    const phone = pickField(row, ['phone', 'mobile', 'contact']);
    const email = pickField(row, ['email', 'mail']);
    const address = pickField(row, ['address', 'location']);
    const gstNumber = pickField(row, ['gstnumber', 'gst', 'gstin']);
    const notes = pickField(row, NOTES_ALIASES);

    const existing = await this.prisma.vendor.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, deletedAt: null },
    });

    if (existing) {
      await this.prisma.vendor.update({
        where: { id: existing.id },
        data: {
          phone: phone || existing.phone,
          email: email || existing.email,
          address: address || existing.address,
          gstNumber: gstNumber || existing.gstNumber,
          notes: notes || existing.notes,
        },
      });
    } else {
      await this.prisma.vendor.create({
        data: {
          name,
          phone: phone || null,
          email: email || null,
          address: address || null,
          gstNumber: gstNumber || null,
          notes: notes || null,
        },
      });
    }
  }

  private async resolveBrandId(brandName: string): Promise<string | null> {
    if (!brandName) return null;
    const existing = await this.prisma.brand.findFirst({
      where: { name: { equals: brandName, mode: 'insensitive' } },
    });
    if (existing) return existing.id;
    const created = await this.prisma.brand.create({ data: { name: brandName } });
    return created.id;
  }

  private async importProductRow(row: Record<string, string>) {
    const name = pickField(row, PRODUCT_NAME_ALIASES);
    if (!name) throw new Error('Missing product name');

    const brandName = pickField(row, BRAND_ALIASES);
    const sku = pickField(row, ['sku', 'code', 'itemcode']);
    const unit = pickField(row, UNIT_ALIASES);
    const notes = pickField(row, NOTES_ALIASES);
    const brandId = await this.resolveBrandId(brandName);

    const existing = await this.prisma.product.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, deletedAt: null },
    });

    if (existing) {
      await this.prisma.product.update({
        where: { id: existing.id },
        data: {
          sku: sku || existing.sku,
          unit: unit || existing.unit,
          brandId: brandId ?? existing.brandId,
          notes: notes || existing.notes,
        },
      });
    } else {
      await this.prisma.product.create({
        data: {
          name,
          sku: sku || null,
          unit: unit || 'pcs',
          brandId,
          notes: notes || null,
        },
      });
    }
  }

  private async importPurchaseRow(
    row: Record<string, string>,
    userId: string,
  ): Promise<string | null> {
    const vendorName = pickField(row, [
      'vendorname',
      'vendor',
      'suppliername',
      'supplier',
      'partyname',
      'party',
    ]);
    const productName = pickField(row, [
      'productname',
      'product',
      'itemname',
      'item',
      'material',
    ]);
    if (!productName) throw new Error('Missing item / product name');

    const brandName = pickField(row, BRAND_ALIASES);
    const explicitUnit = pickField(row, UNIT_ALIASES);
    const qtyRaw = pickField(row, QTY_ALIASES);
    const priceRaw = pickField(row, PRICE_ALIASES);
    const dateRaw = pickField(row, DATE_ALIASES);
    const rawNote = pickField(row, NOTES_ALIASES);

    const { unitPrice, extractedUnit, extraNote } =
      parseFlexiblePrice(priceRaw);
    const resolvedUnit = explicitUnit || extractedUnit || null;

    let vendorId: string | null = null;
    if (vendorName) {
      const vendor = await this.prisma.vendor.findFirst({
        where: {
          name: { equals: vendorName, mode: 'insensitive' },
          deletedAt: null,
        },
      });
      if (vendor) {
        vendorId = vendor.id;
      } else {
        const createdVendor = await this.prisma.vendor.create({
          data: { name: vendorName },
        });
        vendorId = createdVendor.id;
      }
    }

    let product = await this.prisma.product.findFirst({
      where: {
        name: { equals: productName, mode: 'insensitive' },
        deletedAt: null,
      },
    });
    const brandId = await this.resolveBrandId(brandName);

    if (!product) {
      product = await this.prisma.product.create({
        data: {
          name: productName,
          unit: resolvedUnit || 'pcs',
          brandId,
        },
      });
    } else if (brandId && !product.brandId) {
      await this.prisma.product.update({
        where: { id: product.id },
        data: { brandId },
      });
    }

    const quantity = qtyRaw ? Number(qtyRaw) : null;
    if (quantity !== null && (Number.isNaN(quantity) || quantity < 0)) {
      throw new Error(`Invalid quantity: "${qtyRaw}"`);
    }

    const totalPrice =
      quantity !== null && unitPrice !== null
        ? Number((quantity * unitPrice).toFixed(2))
        : null;
    const purchaseDate = parseFlexibleDate(dateRaw);

    const noteParts = [
      row.__sheet && !row.__sheet.toLowerCase().startsWith('sheet')
        ? `[${row.__sheet}]`
        : null,
      rawNote || null,
      extraNote || null,
    ].filter(Boolean);

    await this.prisma.purchase.create({
      data: {
        entryMode: EntryMode.ITEM_WISE,
        vendorId,
        productId: product.id,
        quantity,
        unit: resolvedUnit || product.unit,
        unitPrice,
        totalPrice,
        purchaseDate,
        notes: noteParts.length > 0 ? noteParts.join(' · ') : null,
        createdById: userId,
      },
    });

    return product.id;
  }
}
