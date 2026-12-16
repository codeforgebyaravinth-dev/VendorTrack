import { EntryMode, OrderStatus } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  let service: ReportsService;
  let purchasesService: { findAll: jest.Mock };
  let ordersService: { findAll: jest.Mock };
  let vendorsService: { findAll: jest.Mock };
  let productsService: { findAll: jest.Mock };

  beforeEach(() => {
    const now = new Date('2026-12-10T10:00:00Z');
    purchasesService = {
      findAll: jest.fn().mockResolvedValue([
        {
          purchaseDate: now,
          vendor: { name: 'Shree Ram' },
          product: { name: 'Badam Giri', unit: 'kg', brand: { name: 'Tohfa' } },
          entryMode: EntryMode.ITEM_WISE,
          recordType: 'PURCHASE',
          billNumber: 'INV-10',
          quantity: 10,
          unit: 'kg',
          unitPrice: 1010,
          totalPrice: 10100,
          notes: 'Paid',
        },
      ]),
    };
    ordersService = {
      findAll: jest.fn().mockResolvedValue([
        {
          orderNumber: 'ORD-20261210-1234',
          orderDate: now,
          vendor: { name: 'Sonu' },
          status: OrderStatus.PARTIALLY_RECEIVED,
          entryMode: EntryMode.ITEM_WISE,
          items: [
            { product: { name: 'Jeera' }, orderedQty: 100, receivedQty: 40, unit: 'kg' },
          ],
          notes: 'Urgent',
        },
      ]),
    };
    vendorsService = {
      findAll: jest.fn().mockResolvedValue([
        { name: 'Shree Ram', phone: '9876543210', email: null, gstNumber: null, address: 'Delhi', isActive: true },
      ]),
    };
    productsService = {
      findAll: jest.fn().mockResolvedValue([
        {
          name: 'Badam Giri',
          brand: { name: 'Tohfa' },
          unit: 'kg',
          latestPrice: 1010,
          latestVendor: { name: 'Shree Ram' },
          latestPurchaseDate: now,
          sku: 'BGM-1',
        },
      ]),
    };

    service = new ReportsService(
      purchasesService as never,
      ordersService as never,
      vendorsService as never,
      productsService as never,
    );
  });

  it('generates valid XLSX buffers for purchases, orders, vendors, and products', async () => {
    for (const buf of [
      await service.exportPurchasesExcel({}),
      await service.exportOrdersExcel({}),
      await service.exportVendorsExcel(),
      await service.exportProductsExcel(),
    ]) {
      expect(Buffer.isBuffer(buf)).toBe(true);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buf as unknown as ArrayBuffer);
      expect(wb.worksheets.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('generates valid PDF documents (%PDF-) for purchases, orders, vendors, and products', async () => {
    for (const buf of [
      await service.exportPurchasesPdf({}),
      await service.exportOrdersPdf({}),
      await service.exportVendorsPdf(),
      await service.exportProductsPdf(),
    ]) {
      expect(Buffer.isBuffer(buf)).toBe(true);
      expect(buf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
      expect(buf.length).toBeGreaterThan(500);
    }
  });
});
