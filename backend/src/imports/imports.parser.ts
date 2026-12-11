import { ImportType } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import { Readable } from 'stream';

export interface ParsedSpreadsheet {
  sheetNames: string[];
  detectedColumns: string[];
  rows: Array<Record<string, string>>;
}

export interface ImportRowError {
  row: number;
  sheet?: string;
  error: string;
}

export interface ParsedPriceValue {
  unitPrice: number | null;
  extractedUnit: string | null;
  extraNote: string | null;
}

export function normalizeHeader(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function pickField(
  row: Record<string, string>,
  aliases: string[],
): string {
  for (const key of aliases) {
    const val = row[key];
    if (val !== undefined && val !== '') {
      return val;
    }
  }
  return '';
}

/**
 * Supports Excel Date values, DD.MM.YYYY, DD/MM/YYYY, DD-MM-YYYY, and ISO YYYY-MM-DD.
 */
export function parseFlexibleDate(raw: string): Date {
  const trimmed = raw.trim();
  if (!trimmed) return new Date();

  const dmyMatch = trimmed.match(
    /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/,
  );
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    ) {
      return parsed;
    }
    throw new Error(`Invalid DD/MM/YYYY date: "${trimmed}"`);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date: "${trimmed}"`);
  }
  return parsed;
}

/**
 * Parses messy real-world Indian price strings like:
 * - "100/- per box" -> price 100, unit "box"
 * - "240 /- kg" -> price 240, unit "kg"
 * - "214/-//kg" -> price 214, unit "kg"
 * - "2300-2400/kg" -> price 2400, unit "kg", extraNote "Price range: 2300-2400/kg"
 * - "165/- 1gm +2% CD" -> price 165, unit "gm", extraNote "165/- 1gm +2% CD"
 * - "148" / "43.50" / "95/-" -> price 148 / 43.5 / 95
 */
export function parseFlexiblePrice(raw: string): ParsedPriceValue {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { unitPrice: null, extractedUnit: null, extraNote: null };
  }

  const pureNumber = Number(trimmed.replace(/,/g, ''));
  if (!Number.isNaN(pureNumber) && pureNumber >= 0) {
    return { unitPrice: pureNumber, extractedUnit: null, extraNote: null };
  }

  // Handle price range like "2300-2400/kg" (note "/-" is NOT a range!)
  const rangeMatch = trimmed.match(
    /^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)(.*)$/,
  );
  let unitPrice: number | null = null;
  let remainder = trimmed;
  let extraNote: string | null = null;

  if (rangeMatch && !trimmed.match(/^\d+(?:\.\d+)?\s*\/-/)) {
    unitPrice = Number(rangeMatch[2]);
    remainder = rangeMatch[3] || '';
    extraNote = `Price: ${trimmed}`;
  } else {
    const numMatch = trimmed.match(/(\d+(?:,\d+)*(?:\.\d+)?)/);
    if (!numMatch) {
      throw new Error(`Invalid unitPrice: "${trimmed}"`);
    }
    unitPrice = Number(numMatch[1].replace(/,/g, ''));
    remainder = trimmed.slice((numMatch.index ?? 0) + numMatch[1].length);
  }

  // Extract unit from remainder (e.g. "/- per box", "/- KG", "/-//kg", "1gm +2% CD")
  const unitMatch = remainder.match(
    /(?:per\s+|\/+\s*|1\s*)?(kg|kgs|gm|gms|g|box|boxes|bag|bags|pcs|pc|pkt|pkts|ltr|ltrs|l|ton|tons|tin|tins|bottle|bottles|dozen|dz|jar|pack)\b/i,
  );
  let extractedUnit: string | null = null;
  if (unitMatch) {
    const u = unitMatch[1].toLowerCase();
    extractedUnit =
      u === 'kgs'
        ? 'kg'
        : u === 'gms'
          ? 'gm'
          : u === 'boxes'
            ? 'box'
            : u === 'bags'
              ? 'bag'
              : u === 'pc'
                ? 'pcs'
                : u === 'pkts'
                  ? 'pkt'
                  : u === 'ltrs'
                    ? 'ltr'
                    : u === 'tons'
                      ? 'ton'
                      : u === 'tins'
                        ? 'tin'
                        : u;
  }

  // Preserve extra modifiers like "+2% CD" or "(25KG)" in notes
  if (!extraNote && /\+|cd|gst|tax|extra|disc/i.test(trimmed)) {
    extraNote = `Price note: ${trimmed}`;
  }

  return { unitPrice, extractedUnit, extraNote };
}

export async function parseSpreadsheetBuffer(
  buffer: Buffer,
  fileName: string,
  targetSheetName?: string,
): Promise<ParsedSpreadsheet> {
  const workbook = new ExcelJS.Workbook();
  const isCsv = fileName.toLowerCase().endsWith('.csv');

  if (isCsv) {
    await workbook.csv.read(Readable.from(buffer));
  } else {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  }

  if (workbook.worksheets.length === 0) {
    throw new Error('Spreadsheet has no worksheets');
  }

  const sheetNames: string[] = [];
  const columnSet = new Set<string>();
  const rows: Array<Record<string, string>> = [];

  for (const sheet of workbook.worksheets) {
    if (
      targetSheetName &&
      sheet.name.toLowerCase() !== targetSheetName.trim().toLowerCase()
    ) {
      continue;
    }

    const headerRow = sheet.getRow(1);
    const normalizedHeaders: string[] = [];
    let headerCount = 0;

    headerRow.eachCell((cell, colNumber) => {
      const raw = String(cell.value ?? '').trim();
      if (raw) {
        columnSet.add(raw);
        normalizedHeaders[colNumber] = normalizeHeader(raw);
        headerCount++;
      }
    });

    if (headerCount === 0) {
      continue; // Skip blank sheets like Sheet9
    }

    let sheetHasData = false;
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const obj: Record<string, string> = {};
      let hasValue = false;
      normalizedHeaders.forEach((key, colNumber) => {
        if (!key) return;
        const val = row.getCell(colNumber).value;
        const str =
          val === null || val === undefined
            ? ''
            : typeof val === 'object' && 'text' in val
              ? String((val as { text: string }).text)
              : typeof val === 'object' && 'result' in val
                ? String((val as { result: unknown }).result ?? '')
                : val instanceof Date
                  ? val.toISOString()
                  : String(val);
        if (str.trim()) hasValue = true;
        obj[key] = str.trim();
      });
      if (hasValue) {
        sheetHasData = true;
        obj.__sheet = sheet.name;
        obj.__row = String(rowNumber);
        rows.push(obj);
      }
    });

    if (sheetHasData) {
      sheetNames.push(sheet.name);
    }
  }

  return {
    sheetNames,
    detectedColumns: Array.from(columnSet),
    rows,
  };
}

export const VENDOR_NAME_ALIASES = [
  'name',
  'vendor',
  'vendorname',
  'supplier',
  'suppliername',
  'party',
  'partyname',
];

export const PRODUCT_NAME_ALIASES = [
  'productname',
  'product',
  'itemname',
  'item',
  'material',
  'name',
];

export const BRAND_ALIASES = ['brandname', 'brand', 'make', 'company'];
export const UNIT_ALIASES = ['unit', 'uom'];
export const QTY_ALIASES = ['quantity', 'qty'];
export const PRICE_ALIASES = [
  'unitprice',
  'purchaseprice',
  'price',
  'rate',
  'cost',
];
export const DATE_ALIASES = [
  'purchasedate',
  'dateofenquiry',
  'enquirydate',
  'date',
  'billdate',
  'invoicedate',
];
export const NOTES_ALIASES = ['notes', 'note', 'remarks', 'remark'];

export function validateNormalizedRow(
  type: ImportType,
  row: Record<string, string>,
): Record<string, unknown> {
  if (type === ImportType.VENDORS) {
    const name = pickField(row, VENDOR_NAME_ALIASES);
    if (!name) throw new Error('Missing vendor name');
    return {
      name,
      phone: pickField(row, ['phone', 'mobile', 'contact']),
      email: pickField(row, ['email', 'mail']),
      gstNumber: pickField(row, ['gstnumber', 'gst', 'gstin']),
    };
  }

  if (type === ImportType.PRODUCTS) {
    const name = pickField(row, PRODUCT_NAME_ALIASES);
    if (!name) throw new Error('Missing product name');
    return {
      name,
      sku: pickField(row, ['sku', 'code', 'itemcode']),
      unit: pickField(row, UNIT_ALIASES) || 'pcs',
      brandName: pickField(row, BRAND_ALIASES),
    };
  }

  const productName = pickField(row, [
    'productname',
    'product',
    'itemname',
    'item',
    'material',
  ]);
  if (!productName) throw new Error('Missing item / product name');

  const vendorName = pickField(row, [
    'vendorname',
    'vendor',
    'suppliername',
    'supplier',
    'partyname',
    'party',
  ]);
  const qtyRaw = pickField(row, QTY_ALIASES);
  const priceRaw = pickField(row, PRICE_ALIASES);
  const dateRaw = pickField(row, DATE_ALIASES);

  const quantity = qtyRaw ? Number(qtyRaw) : null;
  if (quantity !== null && (Number.isNaN(quantity) || quantity < 0)) {
    throw new Error(`Invalid quantity: "${qtyRaw}"`);
  }

  const { unitPrice, extractedUnit } = parseFlexiblePrice(priceRaw);
  const explicitUnit = pickField(row, UNIT_ALIASES);
  const purchaseDate = parseFlexibleDate(dateRaw);

  return {
    sheet: row.__sheet || '-',
    date: purchaseDate.toISOString().slice(0, 10),
    vendor: vendorName || '-',
    item: productName,
    brand: pickField(row, BRAND_ALIASES) || '-',
    unit: explicitUnit || extractedUnit || 'pcs',
    unitPrice,
  };
}
