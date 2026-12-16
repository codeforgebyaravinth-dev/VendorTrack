import { BadRequestException, Injectable } from '@nestjs/common';
import { EntryMode, OrderStatus } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { OrdersService } from '../orders/orders.service';
import { ProductsService } from '../products/products.service';
import { PurchasesService } from '../purchases/purchases.service';
import { VendorsService } from '../vendors/vendors.service';

interface PdfColumn {
  header: string;
  weight: number;
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly purchasesService: PurchasesService,
    private readonly ordersService: OrdersService,
    private readonly vendorsService: VendorsService,
    private readonly productsService: ProductsService,
  ) {}

  async exportPurchasesExcel(filters: {
    search?: string;
    vendorId?: string;
    productId?: string;
    entryMode?: EntryMode;
    fromDate?: string;
    toDate?: string;
  }): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    await this.addPurchasesSheet(workbook, filters);
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async exportPurchasesPdf(filters: {
    search?: string;
    vendorId?: string;
    productId?: string;
    entryMode?: EntryMode;
    fromDate?: string;
    toDate?: string;
  }): Promise<Buffer> {
    const rows = await this.purchasesService.findAll(filters);
    return this.renderTablePdf(
      'VendorTrack — Purchase Report',
      [
        { header: 'Date', weight: 1.0 },
        { header: 'Vendor', weight: 1.8 },
        { header: 'Product', weight: 2.0 },
        { header: 'Qty', weight: 0.9 },
        { header: 'Unit Price', weight: 1.1 },
        { header: 'Total', weight: 1.2 },
        { header: 'Notes', weight: 2.0 },
      ],
      rows.map((p) => [
        p.purchaseDate.toISOString().slice(0, 10),
        p.vendor?.name ?? '-',
        p.product?.name ?? (p.entryMode === 'IMAGE_NOTE' ? '[Image/Note]' : '-'),
        p.quantity !== null
          ? `${Number(p.quantity)} ${p.unit ?? p.product?.unit ?? ''}`.trim()
          : '-',
        p.unitPrice !== null ? `INR ${Number(p.unitPrice).toFixed(2)}` : '-',
        p.totalPrice !== null ? `INR ${Number(p.totalPrice).toFixed(2)}` : '-',
        p.notes ?? '',
      ]),
    );
  }

  async exportOrdersExcel(filters: {
    status?: OrderStatus;
    vendorId?: string;
    entryMode?: EntryMode;
    search?: string;
  }): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    await this.addOrdersSheet(workbook, filters);
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async exportOrdersPdf(filters: {
    status?: OrderStatus;
    vendorId?: string;
    entryMode?: EntryMode;
    search?: string;
  }): Promise<Buffer> {
    const orders = await this.ordersService.findAll(filters);
    return this.renderTablePdf(
      'VendorTrack — Orders Report',
      [
        { header: 'Order #', weight: 1.3 },
        { header: 'Date', weight: 0.9 },
        { header: 'Vendor', weight: 1.7 },
        { header: 'Status', weight: 1.2 },
        { header: 'Items / Note', weight: 2.9 },
      ],
      orders.map((o) => [
        o.orderNumber,
        o.orderDate.toISOString().slice(0, 10),
        o.vendor.name,
        o.status.replace('_', ' '),
        o.items.length > 0
          ? o.items
              .map(
                (i) =>
                  `${i.product.name} (${Number(i.receivedQty)}/${Number(i.orderedQty)} ${i.unit})`,
              )
              .join(', ')
          : o.notes || '[Photo / Note]',
      ]),
    );
  }

  async exportVendorsExcel(search?: string): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    await this.addVendorsSheet(workbook, search);
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async exportVendorsPdf(search?: string): Promise<Buffer> {
    const vendors = await this.vendorsService.findAll(search);
    return this.renderTablePdf(
      'VendorTrack — Vendors Directory (A-Z)',
      [
        { header: 'Vendor Name', weight: 2.2 },
        { header: 'Phone', weight: 1.2 },
        { header: 'Email', weight: 1.8 },
        { header: 'GST #', weight: 1.3 },
        { header: 'Address', weight: 2.2 },
      ],
      vendors.map((v) => [
        v.name,
        v.phone ?? '-',
        v.email ?? '-',
        v.gstNumber ?? '-',
        v.address ?? '-',
      ]),
    );
  }

  async exportProductsExcel(search?: string): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    await this.addProductsSheet(workbook, search);
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async exportProductsPdf(search?: string): Promise<Buffer> {
    const products = await this.productsService.findAll(search);
    return this.renderTablePdf(
      'VendorTrack — Products & Latest Price List',
      [
        { header: 'Product Name', weight: 2.2 },
        { header: 'Brand', weight: 1.3 },
        { header: 'Unit', weight: 0.7 },
        { header: 'Latest Price', weight: 1.2 },
        { header: 'Last Vendor', weight: 1.8 },
        { header: 'Last Date', weight: 1.0 },
      ],
      products.map((p) => [
        p.name,
        p.brand?.name ?? '-',
        p.latestUnit ?? p.unit,
        p.latestPrice !== null ? `INR ${Number(p.latestPrice).toFixed(2)}` : '-',
        p.latestVendor?.name ?? '-',
        p.latestPurchaseDate
          ? p.latestPurchaseDate.toISOString().slice(0, 10)
          : '-',
      ]),
    );
  }

  async exportAllMasterExcel(): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    await this.addProductsSheet(workbook);
    await this.addVendorsSheet(workbook);
    await this.addPurchasesSheet(workbook, {});
    await this.addOrdersSheet(workbook, {});
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async getImportTemplate(type: string): Promise<Buffer> {
    const normalized = type.toUpperCase();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(normalized);

    if (normalized === 'VENDORS') {
      sheet.columns = [
        { header: 'name', key: 'name', width: 30 },
        { header: 'phone', key: 'phone', width: 18 },
        { header: 'email', key: 'email', width: 25 },
        { header: 'address', key: 'address', width: 35 },
        { header: 'gstNumber', key: 'gstNumber', width: 20 },
        { header: 'notes', key: 'notes', width: 30 },
      ];
      sheet.addRow({
        name: 'Shree Ganesh Traders',
        phone: '9876543210',
        email: 'sales@ganeshtraders.in',
        address: 'Market Yard',
        gstNumber: '29ABCDE1234F1Z5',
        notes: 'Primary supplier',
      });
    } else if (normalized === 'PRODUCTS') {
      sheet.columns = [
        { header: 'name', key: 'name', width: 30 },
        { header: 'sku', key: 'sku', width: 16 },
        { header: 'unit', key: 'unit', width: 12 },
        { header: 'brandName', key: 'brandName', width: 20 },
        { header: 'notes', key: 'notes', width: 30 },
      ];
      sheet.addRow({
        name: 'PPC Cement 50kg',
        sku: 'CEM-PPC-50',
        unit: 'bag',
        brandName: 'UltraTech',
        notes: 'Standard bag',
      });
    } else if (normalized === 'PURCHASES') {
      sheet.columns = [
        { header: 'purchaseDate', key: 'purchaseDate', width: 16 },
        { header: 'vendorName', key: 'vendorName', width: 28 },
        { header: 'productName', key: 'productName', width: 28 },
        { header: 'brandName', key: 'brandName', width: 20 },
        { header: 'quantity', key: 'quantity', width: 12 },
        { header: 'unit', key: 'unit', width: 10 },
        { header: 'unitPrice', key: 'unitPrice', width: 14 },
        { header: 'notes', key: 'notes', width: 30 },
      ];
      sheet.addRow({
        purchaseDate: '10/12/2026',
        vendorName: 'Bharat Cement & Hardware',
        productName: 'Cement 50kg Bag',
        brandName: 'UltraTech',
        quantity: 25,
        unit: 'bag',
        unitPrice: 385,
        notes: 'Supports DD/MM/YYYY or YYYY-MM-DD',
      });
    } else {
      throw new BadRequestException(
        'Template type must be VENDORS, PRODUCTS, or PURCHASES',
      );
    }

    this.styleHeaderRow(sheet);
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  private async addPurchasesSheet(
    workbook: ExcelJS.Workbook,
    filters: {
      search?: string;
      vendorId?: string;
      productId?: string;
      entryMode?: EntryMode;
      fromDate?: string;
      toDate?: string;
    },
  ) {
    const rows = await this.purchasesService.findAll(filters);
    const sheet = workbook.addWorksheet('Purchases');
    sheet.columns = [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Type', key: 'recordType', width: 12 },
      { header: 'Bill #', key: 'billNumber', width: 16 },
      { header: 'Mode', key: 'mode', width: 14 },
      { header: 'Vendor', key: 'vendor', width: 28 },
      { header: 'Product', key: 'product', width: 28 },
      { header: 'Brand', key: 'brand', width: 18 },
      { header: 'Quantity', key: 'quantity', width: 12 },
      { header: 'Unit', key: 'unit', width: 10 },
      { header: 'Unit Price', key: 'unitPrice', width: 14 },
      { header: 'Total Price', key: 'totalPrice', width: 15 },
      { header: 'Notes', key: 'notes', width: 32 },
      { header: 'Recorded By', key: 'recordedBy', width: 20 },
    ];
    this.styleHeaderRow(sheet);

    for (const p of rows) {
      sheet.addRow({
        date: p.purchaseDate.toISOString().slice(0, 10),
        recordType: p.recordType,
        billNumber: p.billNumber ?? '-',
        mode: p.entryMode,
        vendor: p.vendor?.name ?? '-',
        product: p.product?.name ?? '-',
        brand: p.product?.brand?.name ?? '-',
        quantity: p.quantity !== null ? Number(p.quantity) : '',
        unit: p.unit ?? p.product?.unit ?? '',
        unitPrice: p.unitPrice !== null ? Number(p.unitPrice) : '',
        totalPrice: p.totalPrice !== null ? Number(p.totalPrice) : '',
        notes: p.notes ?? '',
        recordedBy: p.createdBy?.fullName ?? '',
      });
    }
  }

  private async addOrdersSheet(
    workbook: ExcelJS.Workbook,
    filters: {
      status?: OrderStatus;
      vendorId?: string;
      entryMode?: EntryMode;
      search?: string;
    },
  ) {
    const orders = await this.ordersService.findAll(filters);
    const sheet = workbook.addWorksheet('Orders');
    sheet.columns = [
      { header: 'Order #', key: 'orderNumber', width: 20 },
      { header: 'Order Date', key: 'orderDate', width: 14 },
      { header: 'Expected Date', key: 'expectedDate', width: 14 },
      { header: 'Vendor', key: 'vendor', width: 28 },
      { header: 'Mode', key: 'mode', width: 14 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Items Summary', key: 'items', width: 42 },
      { header: 'Notes', key: 'notes', width: 32 },
    ];
    this.styleHeaderRow(sheet);

    for (const o of orders) {
      const summary =
        o.items.length > 0
          ? o.items
              .map(
                (i) =>
                  `${i.product.name}: ${Number(i.receivedQty)}/${Number(i.orderedQty)} ${i.unit}`,
              )
              .join('; ')
          : '[Photo / Handwritten Note]';

      sheet.addRow({
        orderNumber: o.orderNumber,
        orderDate: o.orderDate.toISOString().slice(0, 10),
        expectedDate: o.expectedDate ? o.expectedDate.toISOString().slice(0, 10) : '-',
        vendor: o.vendor.name,
        mode: o.entryMode,
        status: o.status,
        items: summary,
        notes: o.notes ?? '',
      });
    }
  }

  private async addVendorsSheet(workbook: ExcelJS.Workbook, search?: string) {
    const vendors = await this.vendorsService.findAll(search);
    const sheet = workbook.addWorksheet('Vendors');
    sheet.columns = [
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Phone', key: 'phone', width: 18 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'GST Number', key: 'gstNumber', width: 20 },
      { header: 'Address', key: 'address', width: 34 },
      { header: 'Notes', key: 'notes', width: 28 },
    ];
    this.styleHeaderRow(sheet);

    for (const v of vendors) {
      sheet.addRow({
        name: v.name,
        phone: v.phone ?? '',
        email: v.email ?? '',
        gstNumber: v.gstNumber ?? '',
        address: v.address ?? '',
        notes: v.notes ?? '',
      });
    }
  }

  private async addProductsSheet(workbook: ExcelJS.Workbook, search?: string) {
    const products = await this.productsService.findAll(search);
    const sheet = workbook.addWorksheet('Products & Prices');
    sheet.columns = [
      { header: 'Product Name', key: 'name', width: 30 },
      { header: 'SKU', key: 'sku', width: 16 },
      { header: 'Brand', key: 'brand', width: 20 },
      { header: 'Unit', key: 'unit', width: 10 },
      { header: 'Latest Price', key: 'latestPrice', width: 14 },
      { header: 'Last Vendor', key: 'latestVendor', width: 28 },
      { header: 'Last Purchase Date', key: 'latestPurchaseDate', width: 18 },
    ];
    this.styleHeaderRow(sheet);

    for (const p of products) {
      sheet.addRow({
        name: p.name,
        sku: p.sku ?? '',
        brand: p.brand?.name ?? '',
        unit: p.latestUnit ?? p.unit,
        latestPrice: p.latestPrice !== null ? Number(p.latestPrice) : '',
        latestVendor: p.latestVendor?.name ?? '',
        latestPurchaseDate: p.latestPurchaseDate
          ? p.latestPurchaseDate.toISOString().slice(0, 10)
          : '',
      });
    }
  }

  private styleHeaderRow(sheet: ExcelJS.Worksheet) {
    const row = sheet.getRow(1);
    row.font = { bold: true, color: { argb: 'FF0F172A' } };
    row.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2E8F0' },
    };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
  }

  private renderTablePdf(
    title: string,
    columns: PdfColumn[],
    rows: string[][],
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        margin: 36,
        size: 'A4',
        layout: 'landscape',
      });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(16).font('Helvetica-Bold').text(title);
      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#555555')
        .text(
          `Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · Total Records: ${rows.length}`,
        );
      doc.moveDown(0.8);

      const pageWidth = doc.page.width - 72;
      const totalWeight = columns.reduce((acc, c) => acc + c.weight, 0);
      const colWidths = columns.map((c) => (pageWidth * c.weight) / totalWeight);

      const drawRow = (cols: string[], isHeader = false) => {
        if (doc.y > doc.page.height - 60) {
          doc.addPage();
        }
        const startY = doc.y;
        doc
          .font(isHeader ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(isHeader ? 9 : 8)
          .fillColor(isHeader ? '#0F172A' : '#1E293B');

        let maxHeight = 16;
        let xCursor = 36;
        cols.forEach((cell, idx) => {
          const w = colWidths[idx];
          const text = String(cell ?? '').slice(0, 120);
          const h = doc.heightOfString(text, { width: w - 6 });
          if (h + 6 > maxHeight) maxHeight = h + 6;
          doc.text(text, xCursor + 3, startY + 3, { width: w - 6 });
          xCursor += w;
        });

        doc
          .moveTo(36, startY + maxHeight)
          .lineTo(36 + pageWidth, startY + maxHeight)
          .strokeColor(isHeader ? '#94A3B8' : '#E2E8F0')
          .lineWidth(isHeader ? 1 : 0.5)
          .stroke();

        doc.y = startY + maxHeight + 2;
      };

      drawRow(
        columns.map((c) => c.header),
        true,
      );
      for (const row of rows) {
        drawRow(row, false);
      }

      if (rows.length === 0) {
        doc
          .moveDown(1)
          .fontSize(10)
          .text('No records found for selected filters.');
      }

      doc.end();
    });
  }
}
