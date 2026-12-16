import { ImportType } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import {
  normalizeHeader,
  parseFlexibleDate,
  parseFlexiblePrice,
  parseSpreadsheetBuffer,
  pickField,
  validateNormalizedRow,
} from './imports.parser';

describe('imports.parser', () => {
  describe('normalizeHeader & pickField', () => {
    it('strips spaces and punctuation case-insensitively', () => {
      expect(normalizeHeader('  DATE OF ENQUIRY  ')).toBe('dateofenquiry');
      expect(normalizeHeader('GST # / GSTIN')).toBe('gstgstin');
      expect(normalizeHeader('Item-Name (Hindi/Eng)')).toBe('itemnamehindieng');
    });

    it('picks first matching non-empty alias', () => {
      const row = { itemname: '', item: 'Jeera 1Kg', name: 'Ignored' };
      expect(pickField(row, ['itemname', 'item', 'name'])).toBe('Jeera 1Kg');
      expect(pickField(row, ['missing', 'nope'])).toBe('');
    });
  });

  describe('parseFlexibleDate', () => {
    it('parses DD.MM.YYYY, DD/MM/YYYY, and DD-MM-YYYY formats', () => {
      expect(parseFlexibleDate('5.12.2024').toISOString().slice(0, 10)).toBe('2024-12-05');
      expect(parseFlexibleDate('15/05/2026').toISOString().slice(0, 10)).toBe('2026-05-15');
      expect(parseFlexibleDate('08-01-25').toISOString().slice(0, 10)).toBe('2025-01-08');
    });

    it('parses ISO dates and rejects invalid calendar dates', () => {
      expect(parseFlexibleDate('2026-07-18').toISOString().slice(0, 10)).toBe('2026-07-18');
      expect(() => parseFlexibleDate('31/02/2026')).toThrow(/Invalid DD\/MM\/YYYY date/);
      expect(() => parseFlexibleDate('not-a-date')).toThrow(/Invalid date/);
    });
  });

  describe('parseFlexiblePrice', () => {
    it('parses clean numeric and comma prices', () => {
      expect(parseFlexiblePrice('')).toEqual({
        unitPrice: null,
        extractedUnit: null,
        extraNote: null,
      });
      expect(parseFlexiblePrice('1,450.50')).toEqual({
        unitPrice: 1450.5,
        extractedUnit: null,
        extraNote: null,
      });
    });

    it('parses messy Puneet spreadsheet price strings', () => {
      expect(parseFlexiblePrice('100/- per box')).toEqual({
        unitPrice: 100,
        extractedUnit: 'box',
        extraNote: null,
      });
      expect(parseFlexiblePrice('214/-//kg')).toEqual({
        unitPrice: 214,
        extractedUnit: 'kg',
        extraNote: null,
      });
      expect(parseFlexiblePrice('2300-2400/kg')).toEqual({
        unitPrice: 2400,
        extractedUnit: 'kg',
        extraNote: 'Price: 2300-2400/kg',
      });
      expect(parseFlexiblePrice('165/- 1gm +2% CD')).toEqual({
        unitPrice: 165,
        extractedUnit: 'gm',
        extraNote: 'Price note: 165/- 1gm +2% CD',
      });
    });

    it('throws when string has no numeric rate', () => {
      expect(() => parseFlexiblePrice('ask owner')).toThrow(/Invalid unitPrice/);
    });
  });

  describe('validateNormalizedRow', () => {
    it('validates VENDORS rows and rejects missing vendor name', () => {
      const valid = validateNormalizedRow(ImportType.VENDORS, {
        vendorname: 'Shree Ram Traders',
        mobile: '9876543210',
        gstin: '07AAAAA0000A1Z5',
      });
      expect(valid).toEqual({
        name: 'Shree Ram Traders',
        phone: '9876543210',
        email: '',
        gstNumber: '07AAAAA0000A1Z5',
      });
      expect(() => validateNormalizedRow(ImportType.VENDORS, { phone: '123' })).toThrow(
        'Missing vendor name',
      );
    });

    it('validates PRODUCTS rows with default unit', () => {
      const valid = validateNormalizedRow(ImportType.PRODUCTS, {
        itemname: 'Badam Giri',
        make: 'Tohfa',
      });
      expect(valid).toEqual({
        name: 'Badam Giri',
        sku: '',
        unit: 'pcs',
        brandName: 'Tohfa',
      });
    });

    it('validates PURCHASES rows with Puneet Excel aliases & rejects negative qty', () => {
      const valid = validateNormalizedRow(ImportType.PURCHASES, {
        __sheet: 'KARYANA',
        itemname: 'Giri Bura',
        vendor: 'Sonu',
        purchaseprice: '214/-//kg',
        dateofenquiry: '18.07.2026',
        qty: '25',
      });
      expect(valid).toEqual({
        sheet: 'KARYANA',
        date: '2026-07-18',
        vendor: 'Sonu',
        item: 'Giri Bura',
        brand: '-',
        unit: 'kg',
        unitPrice: 214,
      });

      expect(() =>
        validateNormalizedRow(ImportType.PURCHASES, {
          itemname: 'Sugar',
          qty: '-5',
        }),
      ).toThrow(/Invalid quantity/);
    });
  });

  describe('parseSpreadsheetBuffer', () => {
    it('parses multi-sheet XLSX workbooks, skips blank sheets, and supports targetSheet filtering', async () => {
      const wb = new ExcelJS.Workbook();
      const s1 = wb.addWorksheet('KARYANA');
      s1.addRow(['ITEM NAME', 'PURCHASE PRICE', 'VENDOR', 'DATE OF ENQUIRY']);
      s1.addRow(['Kaju 4 Piece', '750/- KG', 'Shree Ram', '20.06.2026']);
      wb.addWorksheet('Sheet9');
      const s2 = wb.addWorksheet('MANEARI');
      s2.addRow(['ITEM NAME', 'PURCHASE PRICE']);
      s2.addRow(['Silver Work', '760']);

      const buf = Buffer.from(await wb.xlsx.writeBuffer());
      const all = await parseSpreadsheetBuffer(buf, 'rates.xlsx');
      expect(all.sheetNames).toEqual(['KARYANA', 'MANEARI']);
      expect(all.rows).toHaveLength(2);
      expect(all.rows[0].__sheet).toBe('KARYANA');

      const filtered = await parseSpreadsheetBuffer(buf, 'rates.xlsx', 'maneari');
      expect(filtered.sheetNames).toEqual(['MANEARI']);
      expect(filtered.rows).toHaveLength(1);
      expect(filtered.rows[0].itemname).toBe('Silver Work');
    });

    it('parses CSV buffers', async () => {
      const csv = Buffer.from('Name,Phone\nApex Traders,9999988888\n');
      const res = await parseSpreadsheetBuffer(csv, 'vendors.csv');
      expect(res.rows).toHaveLength(1);
      expect(res.rows[0].name).toBe('Apex Traders');
      expect(res.rows[0].phone).toBe('9999988888');
    });
  });
});
