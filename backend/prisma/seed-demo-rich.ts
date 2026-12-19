import {
  EntryMode,
  ImportStatus,
  ImportType,
  OrderStatus,
  PrismaClient,
  PurchaseRecordType,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as Minio from 'minio';
import * as path from 'path';
import * as zlib from 'zlib';

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(10, 30, 0, 0);
  return d;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(18, 0, 0, 0);
  return d;
}

/** Generate a valid clean PNG buffer (warm cream paper slip with blue ruled lines) for live photo previews. */
function makeSampleSlipPng(
  width = 360,
  height = 240,
  bg: [number, number, number] = [255, 251, 235],
  stripe: [number, number, number] = [37, 99, 235],
): Buffer {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      const isBorder = x < 8 || x >= width - 8 || y < 8 || y >= height - 8;
      const isHeader = y >= 18 && y <= 46 && x >= 18 && x <= width - 18;
      const isLine = y > 68 && y < height - 24 && y % 28 === 0 && x >= 24 && x <= width - 24;
      const isStamp = x >= 240 && x <= 325 && y >= 165 && y <= 210 && (x === 240 || x === 325 || y === 165 || y === 210);
      if (isHeader) {
        raw[px] = stripe[0];
        raw[px + 1] = stripe[1];
        raw[px + 2] = stripe[2];
        raw[px + 3] = 255;
      } else if (isBorder) {
        raw[px] = 226;
        raw[px + 1] = 232;
        raw[px + 2] = 240;
        raw[px + 3] = 255;
      } else if (isStamp) {
        raw[px] = 16;
        raw[px + 1] = 185;
        raw[px + 2] = 129;
        raw[px + 3] = 255;
      } else if (isLine) {
        raw[px] = 203;
        raw[px + 1] = 213;
        raw[px + 2] = 225;
        raw[px + 3] = 255;
      } else {
        raw[px] = bg[0];
        raw[px + 1] = bg[1];
        raw[px + 2] = bg[2];
        raw[px + 3] = 255;
      }
    }
  }

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw);

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@vendortrack.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';
  const adminHash = await bcrypt.hash(adminPassword, 10);
  const staffHash = await bcrypt.hash('Staff123!', 10);

  // 1. Rich 8-person team (6-8 Android phones + Admin)
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      fullName: 'Puneet Admin',
      phone: '9811001101',
      employeeCode: 'EMP-001',
      designation: 'Owner & Billing Lead',
      department: 'Management',
      deviceName: 'OnePlus 12 · Owner Desk',
      isActive: true,
      isAdmin: true,
      canView: true,
      canCreatePurchase: true,
      canEditPurchase: true,
      canDeletePurchase: true,
      canCreateOrder: true,
      canReceiveOrder: true,
      canManageCatalog: true,
      canExport: true,
      canBulkImport: true,
    },
    create: {
      email: adminEmail,
      fullName: 'Puneet Admin',
      phone: '9811001101',
      employeeCode: 'EMP-001',
      designation: 'Owner & Billing Lead',
      department: 'Management',
      deviceName: 'OnePlus 12 · Owner Desk',
      joinedAt: new Date('2025-04-01T00:00:00Z'),
      passwordHash: adminHash,
      isActive: true,
      isAdmin: true,
      canView: true,
      canCreatePurchase: true,
      canEditPurchase: true,
      canDeletePurchase: true,
      canCreateOrder: true,
      canReceiveOrder: true,
      canManageCatalog: true,
      canExport: true,
      canBulkImport: true,
    },
  });

  const staffSpecs = [
    {
      email: 'staff@vendortrack.local',
      fullName: 'Billing Counter Staff',
      phone: '9811001102',
      employeeCode: 'EMP-002',
      designation: 'Senior Billing Executive',
      department: 'Main Counter',
      deviceName: 'Samsung Galaxy A54 · Counter 1',
      isActive: true,
      canCreatePurchase: true,
      canEditPurchase: true,
      canDeletePurchase: false,
      canCreateOrder: true,
      canReceiveOrder: true,
      canManageCatalog: true,
      canExport: true,
      canBulkImport: false,
    },
    {
      email: 'rahul@vendortrack.local',
      fullName: 'Rahul Sharma',
      phone: '9811001103',
      employeeCode: 'EMP-003',
      designation: 'Godown & Receiving Supervisor',
      department: 'Warehouse & Dispatch',
      deviceName: 'Redmi Note 13 Pro · Godown',
      isActive: true,
      canCreatePurchase: false,
      canEditPurchase: false,
      canDeletePurchase: false,
      canCreateOrder: true,
      canReceiveOrder: true,
      canManageCatalog: false,
      canExport: false,
      canBulkImport: false,
    },
    {
      email: 'deepak@vendortrack.local',
      fullName: 'Deepak Gupta',
      phone: '9811001104',
      employeeCode: 'EMP-004',
      designation: 'Mandi Purchase Coordinator',
      department: 'Procurement',
      deviceName: 'Vivo V29 · Mandi Buyer 1',
      isActive: true,
      canCreatePurchase: true,
      canEditPurchase: true,
      canDeletePurchase: false,
      canCreateOrder: true,
      canReceiveOrder: false,
      canManageCatalog: true,
      canExport: true,
      canBulkImport: false,
    },
    {
      email: 'neha@vendortrack.local',
      fullName: 'Neha Kapoor',
      phone: '9811001105',
      employeeCode: 'EMP-005',
      designation: 'Back-Office Excel & Reports',
      department: 'Accounts & Catalog',
      deviceName: 'Desktop Chrome + Moto Edge 40',
      isActive: true,
      canCreatePurchase: true,
      canEditPurchase: true,
      canDeletePurchase: false,
      canCreateOrder: true,
      canReceiveOrder: false,
      canManageCatalog: true,
      canExport: true,
      canBulkImport: true,
    },
    {
      email: 'vikas@vendortrack.local',
      fullName: 'Vikas Joshi',
      phone: '9811001106',
      employeeCode: 'EMP-006',
      designation: 'Field Slip Collector',
      department: 'Procurement',
      deviceName: 'Realme Narzo 70 · Buyer 2',
      isActive: true,
      canCreatePurchase: true,
      canEditPurchase: false,
      canDeletePurchase: false,
      canCreateOrder: true,
      canReceiveOrder: true,
      canManageCatalog: false,
      canExport: false,
      canBulkImport: false,
    },
    {
      email: 'aman@vendortrack.local',
      fullName: 'Aman Verma',
      phone: '9811001107',
      employeeCode: 'EMP-007',
      designation: 'Counter Price Lookup (View Only)',
      department: 'Sales Counter 2',
      deviceName: 'Samsung Galaxy M34 · Counter 2',
      isActive: true,
      canCreatePurchase: false,
      canEditPurchase: false,
      canDeletePurchase: false,
      canCreateOrder: false,
      canReceiveOrder: false,
      canManageCatalog: false,
      canExport: false,
      canBulkImport: false,
    },
    {
      email: 'rohan.inactive@vendortrack.local',
      fullName: 'Rohan Mehta (Relieved)',
      phone: '9811001108',
      employeeCode: 'EMP-008',
      designation: 'Former Counter Helper',
      department: 'Main Counter',
      deviceName: 'Revoked Device',
      isActive: false,
      canCreatePurchase: false,
      canEditPurchase: false,
      canDeletePurchase: false,
      canCreateOrder: false,
      canReceiveOrder: false,
      canManageCatalog: false,
      canExport: false,
      canBulkImport: false,
    },
  ];

  const userMap = new Map<string, string>();
  userMap.set(adminEmail, admin.id);

  for (let i = 0; i < staffSpecs.length; i++) {
    const s = staffSpecs[i];
    const u = await prisma.user.upsert({
      where: { email: s.email },
      update: {
        fullName: s.fullName,
        phone: s.phone,
        employeeCode: s.employeeCode,
        designation: s.designation,
        department: s.department,
        deviceName: s.deviceName,
        isActive: s.isActive,
        canView: true,
        canCreatePurchase: s.canCreatePurchase,
        canEditPurchase: s.canEditPurchase,
        canDeletePurchase: s.canDeletePurchase,
        canCreateOrder: s.canCreateOrder,
        canReceiveOrder: s.canReceiveOrder,
        canManageCatalog: s.canManageCatalog,
        canExport: s.canExport,
        canBulkImport: s.canBulkImport,
      },
      create: {
        email: s.email,
        fullName: s.fullName,
        phone: s.phone,
        employeeCode: s.employeeCode,
        designation: s.designation,
        department: s.department,
        deviceName: s.deviceName,
        joinedAt: daysAgo(120 - i * 10),
        passwordHash: staffHash,
        isActive: s.isActive,
        isAdmin: false,
        canView: true,
        canCreatePurchase: s.canCreatePurchase,
        canEditPurchase: s.canEditPurchase,
        canDeletePurchase: s.canDeletePurchase,
        canCreateOrder: s.canCreateOrder,
        canReceiveOrder: s.canReceiveOrder,
        canManageCatalog: s.canManageCatalog,
        canExport: s.canExport,
        canBulkImport: s.canBulkImport,
      },
    });
    userMap.set(s.email, u.id);
  }

  // Add registered device sessions so Staff Detail shows real active devices
  for (const [idx, s] of staffSpecs.slice(0, 4).entries()) {
    const uid = userMap.get(s.email)!;
    const tokenHash = `demo-device-session-${idx + 1}`;
    await prisma.refreshToken.upsert({
      where: { tokenHash },
      update: { deviceId: s.deviceName, revokedAt: null },
      create: {
        userId: uid,
        tokenHash,
        deviceId: s.deviceName,
        expiresAt: daysFromNow(30),
      },
    });
  }

  // 2. 16 A-Z Vendors from Puneet's Karyana & Maneari market + 1 trashed vendor
  const vendorDefs = [
    { name: 'Agarwal Gurwali Gaddi', phone: '9815022101', address: 'Naya Bazar, Amritsar', gstNumber: '03AABCA1201K1Z5', notes: 'Bura Khand, Sugar & Gur specialist' },
    { name: 'Amritsar Masala House', phone: '9815022102', address: 'Majeetha Mandi', gstNumber: '03AABCA4512L1Z2', notes: 'Whole spices & packed kirana' },
    { name: 'Bharat Dry Fruits & Traders', phone: '9876501234', address: 'Katra Ahluwalia', gstNumber: '03AAACB8890P1Z9', notes: 'Bulk cashews, almonds & festive packs' },
    { name: 'Chandni Chowk Kirana Co.', phone: '9811234560', address: 'Khari Baoli, Delhi', gstNumber: '07AAACC9012M1Z4', notes: 'Delhi mandi rates · dispatch 2 days' },
    { name: 'Delhi Spice & Herbs', phone: '9811876543', address: 'Gadodia Market, Delhi', notes: 'Premium saffron, cardamom & herbs' },
    { name: 'Garhwal Kirana Supply', phone: '9837011223', address: 'Clock Tower Market', notes: 'Regional pulses & condiments' },
    { name: 'Hindustan Packaging Co.', phone: '9815544332', address: 'Focal Point Phase 2', gstNumber: '03AAACH3321D1Z8', notes: 'Printed boxes, pouches & cartons' },
    { name: 'Jain Karyana Mart', phone: '9815299881', address: 'Hall Bazar Gate', notes: 'Daily karyana fill-ins' },
    { name: 'Kanhaiya Wholesale', phone: '9815300911', address: 'Sabzi Mandi Link Rd', notes: 'Fast afternoon delivery' },
    { name: 'M R Tandon & Sons', phone: '9815400112', address: 'Bazar Bansanwala', notes: 'Kesar & silver work · +2% CD terms' },
    { name: 'Manish Kirana Mart', phone: '9815511223', address: 'Majeetha Mandi Lane 4', notes: 'Phool Makhana, Anardana & Mustard' },
    { name: 'Manu Sareen Distributors', phone: '9815622334', address: 'Shastri Market', notes: 'Ajanta food colours & essence line' },
    { name: 'Punjab Sugar & Grains', phone: '9815733445', address: 'Grain Market Yard', notes: '25kg & 50kg bulk sacks' },
    { name: 'Rama Traders', phone: '9815844556', address: 'Putlighar Chowk', notes: 'Methre, Popcorn Makki & pulses' },
    { name: 'Shree Ram Enterprises', phone: '9815955667', address: 'Majeetha Mandi Main', gstNumber: '03AAACS7711E1Z1', notes: 'Primary dry fruits, kirana & masala supplier' },
    { name: 'Sonu Dry Fruits & Spices', phone: '9815966778', address: 'Katra Sher Singh', gstNumber: '03AAACS9912F1Z6', notes: 'Competitive Badam, Akhrot, Jeera & Javitari rates' },
  ];

  const vendorMap = new Map<string, string>();
  for (const v of vendorDefs) {
    let existing = await prisma.vendor.findFirst({ where: { name: v.name } });
    if (!existing) {
      existing = await prisma.vendor.create({ data: v });
    } else {
      existing = await prisma.vendor.update({ where: { id: existing.id }, data: { ...v, deletedAt: null } });
    }
    vendorMap.set(v.name, existing.id);
  }

  // Ensure 1 soft-deleted vendor exists in Trash
  const trashedVendorName = 'Legacy Closed Wholesaler';
  const existingTrashedVendor = await prisma.vendor.findFirst({ where: { name: trashedVendorName } });
  if (!existingTrashedVendor) {
    await prisma.vendor.create({
      data: {
        name: trashedVendorName,
        phone: '9800000999',
        address: 'Old Market',
        deletedAt: daysAgo(2),
      },
    });
  }

  // 3. Brands
  const brandNames = ['Ajanta', 'Aladin', 'Chille', 'Crete', 'Gurj', 'Kohinoor', 'Pine', 'Tohfa', 'UltraTech', 'Vishal'];
  const brandMap = new Map<string, string>();
  for (const bn of brandNames) {
    const b = await prisma.brand.upsert({
      where: { name: bn },
      update: { deletedAt: null },
      create: { name: bn },
    });
    brandMap.set(bn, b.id);
  }

  // 4. 26 Authentic Products from Puneet's KARYANA / MANEARI spreadsheet + Needs Rate item
  const productDefs = [
    { name: 'Ajanta Colour 10 Gms', sku: 'MAN-001', unit: 'box', brand: 'Ajanta', notes: 'MANEARI sheet' },
    { name: 'Ajanta Colour 100 Gms', sku: 'MAN-002', unit: 'kg', brand: 'Ajanta', notes: 'MANEARI sheet' },
    { name: 'Ajwain', sku: 'KAR-003', unit: 'kg', brand: null },
    { name: 'Akhrot Giri', sku: 'KAR-004', unit: 'kg', brand: 'Chille' },
    { name: 'Aloo Bhukhara', sku: 'KAR-005', unit: 'kg', brand: null },
    { name: 'Amchoor', sku: 'KAR-006', unit: 'kg', brand: null },
    { name: 'Anardana Pissa', sku: 'KAR-007', unit: 'kg', brand: null },
    { name: 'Badam Giri Moti', sku: 'KAR-008', unit: 'kg', brand: 'Kohinoor' },
    { name: 'Badam Giri Pashori (Chotti)', sku: 'KAR-009', unit: 'kg', brand: 'Tohfa' },
    { name: 'Badam Kagaji', sku: 'KAR-010', unit: 'kg', brand: null },
    { name: 'Bhim Seni Kapoor', sku: 'KAR-011', unit: 'kg', brand: 'Pine' },
    { name: 'Bura Khand', sku: 'KAR-012', unit: 'kg', brand: null },
    { name: 'Cement 50kg Bag', sku: 'GEN-013', unit: 'bag', brand: 'UltraTech' },
    { name: 'Dalchinni Cigar', sku: 'KAR-014', unit: 'kg', brand: null },
    { name: 'Elachi Chotti', sku: 'KAR-015', unit: 'kg', brand: 'Aladin' },
    { name: 'Elachi Moti', sku: 'KAR-016', unit: 'kg', brand: null },
    { name: 'Giri Bura 25kg', sku: 'KAR-017', unit: 'kg', brand: null },
    { name: 'Haldi Pissi', sku: 'KAR-018', unit: 'kg', brand: null },
    { name: 'Imli 1kg', sku: 'KAR-019', unit: 'kg', brand: 'Vishal' },
    { name: 'Javitari', sku: 'KAR-020', unit: 'kg', brand: null },
    { name: 'Jeera', sku: 'KAR-021', unit: 'kg', brand: null },
    { name: 'Kaju 4 Piece', sku: 'KAR-022', unit: 'kg', brand: null },
    { name: 'Kesar (Pure)', sku: 'KAR-023', unit: 'gm', brand: null, notes: '165/- 1gm +2% CD terms' },
    { name: 'Lal Mirch Pissi', sku: 'KAR-024', unit: 'kg', brand: null },
    { name: 'Phool Makhana', sku: 'KAR-025', unit: 'kg', brand: null },
    { name: 'Pista Pashori', sku: 'KAR-026', unit: 'kg', brand: null },
    { name: 'Festive Gift Tin Box 1kg', sku: 'PKG-027', unit: 'pcs', brand: null, notes: 'Awaiting first vendor quotation' },
  ];

  const productMap = new Map<string, string>();
  for (const p of productDefs) {
    let existing = await prisma.product.findFirst({ where: { name: p.name } });
    const data = {
      name: p.name,
      sku: p.sku,
      unit: p.unit,
      brandId: p.brand ? brandMap.get(p.brand) ?? null : null,
      notes: p.notes ?? null,
      isActive: true,
      deletedAt: null,
    };
    if (!existing) {
      existing = await prisma.product.create({ data });
    } else {
      existing = await prisma.product.update({ where: { id: existing.id }, data });
    }
    productMap.set(p.name, existing.id);
  }

  // 1 soft-deleted product for Recycle Bin
  const trashedProdName = 'Sample Trial Pouch 50g';
  if (!(await prisma.product.findFirst({ where: { name: trashedProdName } }))) {
    await prisma.product.create({
      data: {
        name: trashedProdName,
        sku: 'OLD-999',
        unit: 'pcs',
        deletedAt: daysAgo(1),
      },
    });
  }

  // 5. Upload sample slip PNGs to MinIO or local uploads directory
  const storageDriver = (process.env.STORAGE_DRIVER || 'minio').toLowerCase();
  const localDir = path.resolve(process.env.LOCAL_STORAGE_DIR || './uploads');
  const bucket = storageDriver === 'local' ? 'local' : (process.env.MINIO_BUCKET || 'vendortrack-attachments');
  const minio =
    storageDriver === 'local'
      ? null
      : new Minio.Client({
          endPoint: process.env.MINIO_ENDPOINT || 'localhost',
          port: Number(process.env.MINIO_PORT || '9000'),
          useSSL: process.env.MINIO_USE_SSL === 'true',
          accessKey: process.env.MINIO_ACCESS_KEY || 'vendortrack_minio',
          secretKey: process.env.MINIO_SECRET_KEY || 'vendortrack_minio_secret',
        });
  if (minio) {
    try {
      if (!(await minio.bucketExists(bucket))) await minio.makeBucket(bucket);
    } catch {
      // ignore if already initialized
    }
  } else {
    await fs.promises.mkdir(localDir, { recursive: true });
  }

  const uploadSamplePng = async (objectKey: string, bg: [number, number, number], stripe: [number, number, number]) => {
    const buf = makeSampleSlipPng(360, 240, bg, stripe);
    if (minio) {
      await minio.putObject(bucket, objectKey, buf, buf.length, { 'Content-Type': 'image/png' });
    } else {
      const target = path.resolve(localDir, objectKey);
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      await fs.promises.writeFile(target, buf);
    }
    return buf.length;
  };

  // 6. 26 Rich Purchases & Rate Enquiries (idempotent via clientMutationId)
  const purEntries: Array<{
    mutId: string;
    entryMode: EntryMode;
    recordType: PurchaseRecordType;
    billNumber?: string;
    batchId?: string;
    vendor: string | null;
    product: string | null;
    qty?: number;
    unit?: string;
    unitPrice?: number;
    gstPercent?: number;
    rawRateText?: string;
    discountNote?: string;
    daysBack: number;
    notes: string;
    userEmail: string;
    hasPhoto?: boolean;
    deleted?: boolean;
  }> = [
    { mutId: 'rich-pur-01', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-101', batchId: 'batch-101', vendor: 'Manu Sareen Distributors', product: 'Ajanta Colour 10 Gms', qty: 20, unit: 'box', unitPrice: 100, gstPercent: 5, rawRateText: '100/- per box', daysBack: 2, notes: 'MANEARI restock · Box pack', userEmail: 'deepak@vendortrack.local', hasPhoto: true },
    { mutId: 'rich-pur-02', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-101', batchId: 'batch-101', vendor: 'Manu Sareen Distributors', product: 'Ajanta Colour 100 Gms', qty: 10, unit: 'kg', unitPrice: 240, gstPercent: 5, rawRateText: '240/- kg', daysBack: 2, notes: 'Part of Bill #INV-2026-101', userEmail: 'deepak@vendortrack.local' },
    { mutId: 'rich-pur-03', entryMode: 'ITEM_WISE', recordType: 'ENQUIRY', vendor: 'Shree Ram Enterprises', product: 'Badam Giri Pashori (Chotti)', qty: 25, unit: 'kg', unitPrice: 1010, rawRateText: '1010/- KG', daysBack: 18, notes: 'Mandi enquiry quote', userEmail: 'admin@vendortrack.local' },
    { mutId: 'rich-pur-04', entryMode: 'ITEM_WISE', recordType: 'ENQUIRY', vendor: 'Delhi Spice & Herbs', product: 'Badam Giri Pashori (Chotti)', qty: 15, unit: 'kg', unitPrice: 1050, rawRateText: '1050/- KG', daysBack: 12, notes: 'Delhi quote comparison', userEmail: 'deepak@vendortrack.local' },
    { mutId: 'rich-pur-05', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-102', vendor: 'Sonu Dry Fruits & Spices', product: 'Badam Giri Pashori (Chotti)', qty: 30, unit: 'kg', unitPrice: 1035, gstPercent: 5, rawRateText: '1035/- KG', daysBack: 1, notes: 'Confirmed counter purchase @ best mandi quality', userEmail: 'staff@vendortrack.local', hasPhoto: true },
    { mutId: 'rich-pur-06', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-103', vendor: 'Sonu Dry Fruits & Spices', product: 'Ajwain', qty: 40, unit: 'kg', unitPrice: 210, rawRateText: '210/- KG', daysBack: 4, notes: 'Clean grade sifted', userEmail: 'staff@vendortrack.local' },
    { mutId: 'rich-pur-07', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-104', vendor: 'Sonu Dry Fruits & Spices', product: 'Akhrot Giri', qty: 15, unit: 'kg', unitPrice: 1380, gstPercent: 5, rawRateText: '1380/- KG', daysBack: 3, notes: 'Chille light walnut kernels', userEmail: 'admin@vendortrack.local' },
    { mutId: 'rich-pur-08', entryMode: 'ITEM_WISE', recordType: 'ENQUIRY', vendor: 'Sonu Dry Fruits & Spices', product: 'Aloo Bhukhara', qty: 20, unit: 'kg', unitPrice: 675, rawRateText: '675/- KG', daysBack: 5, notes: 'Fresh lot enquiry', userEmail: 'deepak@vendortrack.local' },
    { mutId: 'rich-pur-09', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-105', vendor: 'Shree Ram Enterprises', product: 'Amchoor', qty: 25, unit: 'kg', unitPrice: 180, rawRateText: '180/- Kg', daysBack: 6, notes: 'Standard counter stock', userEmail: 'staff@vendortrack.local' },
    { mutId: 'rich-pur-10', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-106', vendor: 'Manish Kirana Mart', product: 'Anardana Pissa', qty: 12, unit: 'kg', unitPrice: 390, rawRateText: '390/- Kg', daysBack: 7, notes: 'Packed 1kg bags', userEmail: 'vikas@vendortrack.local' },
    { mutId: 'rich-pur-11', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-107', vendor: 'Sonu Dry Fruits & Spices', product: 'Badam Giri Moti', qty: 20, unit: 'kg', unitPrice: 865, rawRateText: '865/- KG', daysBack: 3, notes: 'Kohinoor grade', userEmail: 'admin@vendortrack.local' },
    { mutId: 'rich-pur-12', entryMode: 'ITEM_WISE', recordType: 'ENQUIRY', vendor: 'Sonu Dry Fruits & Spices', product: 'Badam Kagaji', qty: 10, unit: 'kg', unitPrice: 1350, rawRateText: '1350/- Kg', daysBack: 8, notes: 'Mamra comparison quote', userEmail: 'deepak@vendortrack.local' },
    { mutId: 'rich-pur-13', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-108', vendor: 'Sonu Dry Fruits & Spices', product: 'Bhim Seni Kapoor', qty: 8, unit: 'kg', unitPrice: 1390, gstPercent: 18, rawRateText: '1390/- KG', daysBack: 9, notes: 'Pine brand', userEmail: 'neha@vendortrack.local' },
    { mutId: 'rich-pur-14', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-109', vendor: 'Agarwal Gurwali Gaddi', product: 'Bura Khand', qty: 150, unit: 'kg', unitPrice: 43.5, rawRateText: '43.50', daysBack: 2, notes: '3 bags x 50kg', userEmail: 'staff@vendortrack.local' },
    { mutId: 'rich-pur-15', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-110', vendor: 'Shree Ram Enterprises', product: 'Dalchinni Cigar', qty: 15, unit: 'kg', unitPrice: 390, rawRateText: '390/- KG', daysBack: 10, notes: 'Whole stick bundle', userEmail: 'deepak@vendortrack.local' },
    { mutId: 'rich-pur-16', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-111', vendor: 'Shree Ram Enterprises', product: 'Elachi Chotti', qty: 5, unit: 'kg', unitPrice: 3750, gstPercent: 5, rawRateText: '3750/- KG', daysBack: 1, notes: 'Aladin bold green 8mm', userEmail: 'admin@vendortrack.local' },
    { mutId: 'rich-pur-17', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', vendor: 'Shree Ram Enterprises', product: 'Elachi Moti', qty: 10, unit: 'kg', unitPrice: 1920, rawRateText: '1920/- KG', daysBack: 6, notes: 'Black cardamom', userEmail: 'deepak@vendortrack.local' },
    { mutId: 'rich-pur-18', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-112', vendor: 'Sonu Dry Fruits & Spices', product: 'Giri Bura 25kg', qty: 50, unit: 'kg', unitPrice: 214, rawRateText: '214/-//kg', daysBack: 4, notes: '2 bags · 5350/- (25KG)', userEmail: 'staff@vendortrack.local' },
    { mutId: 'rich-pur-19', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', vendor: 'Shree Ram Enterprises', product: 'Haldi Pissi', qty: 50, unit: 'kg', unitPrice: 190, rawRateText: '190/- KG', daysBack: 7, notes: 'Fresh grind', userEmail: 'vikas@vendortrack.local' },
    { mutId: 'rich-pur-20', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', vendor: 'Shree Ram Enterprises', product: 'Imli 1kg', qty: 30, unit: 'kg', unitPrice: 62, rawRateText: '62/- KG', daysBack: 5, notes: 'Vishal pack', userEmail: 'staff@vendortrack.local' },
    { mutId: 'rich-pur-21', entryMode: 'ITEM_WISE', recordType: 'ENQUIRY', vendor: 'Sonu Dry Fruits & Spices', product: 'Javitari', qty: 5, unit: 'kg', unitPrice: 2350, rawRateText: '2300-2400/kg', daysBack: 3, notes: 'Quoted 2300-2400/kg range depending on grade', userEmail: 'admin@vendortrack.local' },
    { mutId: 'rich-pur-22', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-113', vendor: 'Sonu Dry Fruits & Spices', product: 'Jeera', qty: 40, unit: 'kg', unitPrice: 255, rawRateText: '255/- KG', daysBack: 2, notes: 'Unjha bold jeera', userEmail: 'deepak@vendortrack.local' },
    { mutId: 'rich-pur-23', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-114', vendor: 'Shree Ram Enterprises', product: 'Kaju 4 Piece', qty: 20, unit: 'kg', unitPrice: 750, gstPercent: 5, rawRateText: '750/- KG', daysBack: 5, notes: 'Clean 4-piece broken', userEmail: 'staff@vendortrack.local' },
    { mutId: 'rich-pur-24', entryMode: 'ITEM_WISE', recordType: 'ENQUIRY', vendor: 'M R Tandon & Sons', product: 'Kesar (Pure)', qty: 25, unit: 'gm', unitPrice: 165, rawRateText: '165/- 1gm +2% CD', discountNote: '+2% CD', daysBack: 1, notes: 'Kashmiri saffron +2% cash discount', userEmail: 'admin@vendortrack.local' },
    { mutId: 'rich-pur-25', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', vendor: 'Shree Ram Enterprises', product: 'Lal Mirch Pissi', qty: 30, unit: 'kg', unitPrice: 260, rawRateText: '260/- KG', daysBack: 8, notes: 'Teja chilli powder', userEmail: 'vikas@vendortrack.local' },
    { mutId: 'rich-pur-26', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'INV-2026-115', vendor: 'Manish Kirana Mart', product: 'Phool Makhana', qty: 15, unit: 'kg', unitPrice: 870, rawRateText: '870/- KG', daysBack: 2, notes: '6 Suta bold pops', userEmail: 'staff@vendortrack.local' },
    { mutId: 'rich-pur-27', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', vendor: 'Shree Ram Enterprises', product: 'Pista Pashori', qty: 6, unit: 'kg', unitPrice: 3250, rawRateText: '3250/- KG', daysBack: 4, notes: 'Green peeled kernels', userEmail: 'admin@vendortrack.local' },
    // Unprocessed Photo / Note Slips (productId = null) -> populates Notification Bell, Overview Follow-up, and Unprocessed Slips filter
    { mutId: 'rich-slip-01', entryMode: 'IMAGE_NOTE', recordType: 'PURCHASE', billNumber: 'SLIP-412', vendor: 'Manish Kirana Mart', product: null, daysBack: 0, notes: 'Urgent morning mandi parchi: Phool Makhana 10kg + Jeera 15kg (enter item breakup later)', userEmail: 'vikas@vendortrack.local', hasPhoto: true },
    { mutId: 'rich-slip-02', entryMode: 'IMAGE_NOTE', recordType: 'PURCHASE', billNumber: 'SLIP-413', vendor: 'Shree Ram Enterprises', product: null, daysBack: 1, notes: 'Counter hand-bill photo #18: Haldi, Dhania, Kalongi mixed items ₹14,250 total', userEmail: 'staff@vendortrack.local', hasPhoto: true },
    { mutId: 'rich-slip-03', entryMode: 'IMAGE_NOTE', recordType: 'ENQUIRY', vendor: 'Chandni Chowk Kirana Co.', product: null, daysBack: 2, notes: 'WhatsApp rate slip from Delhi mandi broker for Dry Fruits week rate', userEmail: 'deepak@vendortrack.local', hasPhoto: true },
    // Soft-deleted purchase for Recycle Bin
    { mutId: 'rich-pur-deleted', entryMode: 'ITEM_WISE', recordType: 'PURCHASE', billNumber: 'TEST-000', vendor: 'Rama Traders', product: 'Jeera', qty: 2, unit: 'kg', unitPrice: 250, daysBack: 10, notes: 'Mistaken duplicate bill deleted to Recycle Bin', userEmail: 'admin@vendortrack.local', deleted: true },
  ];

  for (const e of purEntries) {
    const existing = await prisma.purchase.findUnique({ where: { clientMutationId: e.mutId } });
    const vId = e.vendor ? vendorMap.get(e.vendor) ?? null : null;
    const pId = e.product ? productMap.get(e.product) ?? null : null;
    const uId = userMap.get(e.userEmail) ?? admin.id;
    const gstFactor = 1 + ((e.gstPercent ?? 0) / 100);
    const total = e.qty && e.unitPrice ? Number((e.qty * e.unitPrice * gstFactor).toFixed(2)) : null;
    const pDate = daysAgo(e.daysBack);

    const record = existing
      ? await prisma.purchase.update({
          where: { id: existing.id },
          data: { deletedAt: e.deleted ? daysAgo(1) : null },
        })
      : await prisma.purchase.create({
          data: {
            entryMode: e.entryMode,
            recordType: e.recordType,
            billNumber: e.billNumber ?? null,
            batchId: e.batchId ?? null,
            vendorId: vId,
            productId: pId,
            quantity: e.qty ?? null,
            unit: e.unit ?? null,
            unitPrice: e.unitPrice ?? null,
            totalPrice: total,
            rawRateText: e.rawRateText ?? null,
            discountNote: e.discountNote ?? null,
            gstPercent: e.gstPercent ?? null,
            purchaseDate: pDate,
            notes: e.notes,
            clientMutationId: e.mutId,
            createdById: uId,
            deletedAt: e.deleted ? daysAgo(1) : null,
          },
        });

    if (e.hasPhoto && (await prisma.attachment.count({ where: { purchaseId: record.id } })) === 0) {
      const objKey = `demo-slips/${e.mutId}.png`;
      const sizeBytes = await uploadSamplePng(objKey, [255, 251, 235], [37, 99, 235]);
      await prisma.attachment.create({
        data: {
          bucket,
          objectKey: objKey,
          originalName: `${e.billNumber || e.mutId}.png`,
          mimeType: 'image/png',
          sizeBytes,
          purchaseId: record.id,
          uploadedById: uId,
        },
      });
    }

    if (pId && e.unitPrice && !e.deleted) {
      await prisma.product.update({
        where: { id: pId },
        data: {
          latestPrice: e.unitPrice,
          latestUnit: e.unit || 'kg',
          latestPurchaseDate: pDate,
          latestVendorId: vId,
        },
      });
    }
  }

  // 7. Orders covering ALL statuses: Overdue, Ordered, Partially Received, Paper Slip, Received, Cancelled, Deleted
  const orderSpecs: Array<{
    orderNumber: string;
    mutId: string;
    entryMode: EntryMode;
    vendor: string;
    status: OrderStatus;
    orderDaysBack: number;
    expectedDeltaDays: number;
    notes: string;
    userEmail: string;
    hasPhoto?: boolean;
    deleted?: boolean;
    items: Array<{ product: string; ordered: number; received: number; unit: string; price: number }>;
  }> = [
    {
      orderNumber: 'ORD-20261214-011',
      mutId: 'rich-ord-11',
      entryMode: 'ITEM_WISE',
      vendor: 'Sonu Dry Fruits & Spices',
      status: 'ORDERED',
      orderDaysBack: 6,
      expectedDeltaDays: -3, // OVERDUE!
      notes: 'Urgent festival counter lot — follow up with Sonu today',
      userEmail: 'admin@vendortrack.local',
      items: [
        { product: 'Badam Giri Pashori (Chotti)', ordered: 50, received: 0, unit: 'kg', price: 1035 },
        { product: 'Akhrot Giri', ordered: 25, received: 0, unit: 'kg', price: 1380 },
      ],
    },
    {
      orderNumber: 'ORD-20261215-012',
      mutId: 'rich-ord-12',
      entryMode: 'ITEM_WISE',
      vendor: 'Shree Ram Enterprises',
      status: 'PARTIALLY_RECEIVED',
      orderDaysBack: 5,
      expectedDeltaDays: -1, // OVERDUE & PARTIAL!
      notes: 'Batch 1 arrived at godown; waiting for Elachi Chotti balance',
      userEmail: 'rahul@vendortrack.local',
      items: [
        { product: 'Kaju 4 Piece', ordered: 40, received: 25, unit: 'kg', price: 750 },
        { product: 'Elachi Chotti', ordered: 10, received: 4, unit: 'kg', price: 3750 },
      ],
    },
    {
      orderNumber: 'ORD-20261217-013',
      mutId: 'rich-ord-13',
      entryMode: 'ITEM_WISE',
      vendor: 'Agarwal Gurwali Gaddi',
      status: 'PARTIALLY_RECEIVED',
      orderDaysBack: 2,
      expectedDeltaDays: 2,
      notes: '200 kg Bura Khand ordered, 120 kg unloaded',
      userEmail: 'staff@vendortrack.local',
      items: [{ product: 'Bura Khand', ordered: 200, received: 120, unit: 'kg', price: 43.5 }],
    },
    {
      orderNumber: 'ORD-20261218-014',
      mutId: 'rich-ord-14',
      entryMode: 'IMAGE_NOTE',
      vendor: 'Manish Kirana Mart',
      status: 'ORDERED',
      orderDaysBack: 1,
      expectedDeltaDays: 1,
      notes: 'Handwritten counter pad order #27: Phool Makhana 20kg, Anardana 10kg, Sabudana 50kg',
      userEmail: 'vikas@vendortrack.local',
      hasPhoto: true,
      items: [],
    },
    {
      orderNumber: 'ORD-20261219-015',
      mutId: 'rich-ord-15',
      entryMode: 'IMAGE_NOTE',
      vendor: 'Chandni Chowk Kirana Co.',
      status: 'ORDERED',
      orderDaysBack: 0,
      expectedDeltaDays: 3,
      notes: 'Delhi mandi parchi #88 attached — Pista + Dry figs parcel via transport',
      userEmail: 'deepak@vendortrack.local',
      hasPhoto: true,
      items: [],
    },
    {
      orderNumber: 'ORD-20261218-016',
      mutId: 'rich-ord-16',
      entryMode: 'ITEM_WISE',
      vendor: 'Manu Sareen Distributors',
      status: 'ORDERED',
      orderDaysBack: 1,
      expectedDeltaDays: 2,
      notes: 'Weekly Ajanta colour carton replenishment',
      userEmail: 'staff@vendortrack.local',
      items: [
        { product: 'Ajanta Colour 10 Gms', ordered: 30, received: 0, unit: 'box', price: 100 },
        { product: 'Ajanta Colour 100 Gms', ordered: 15, received: 0, unit: 'kg', price: 240 },
      ],
    },
    {
      orderNumber: 'ORD-20261210-017',
      mutId: 'rich-ord-17',
      entryMode: 'ITEM_WISE',
      vendor: 'Shree Ram Enterprises',
      status: 'RECEIVED',
      orderDaysBack: 9,
      expectedDeltaDays: -6,
      notes: 'Full consignment received and verified at godown',
      userEmail: 'rahul@vendortrack.local',
      items: [
        { product: 'Haldi Pissi', ordered: 50, received: 50, unit: 'kg', price: 190 },
        { product: 'Lal Mirch Pissi', ordered: 30, received: 30, unit: 'kg', price: 260 },
      ],
    },
    {
      orderNumber: 'ORD-20261212-018',
      mutId: 'rich-ord-18',
      entryMode: 'ITEM_WISE',
      vendor: 'M R Tandon & Sons',
      status: 'RECEIVED',
      orderDaysBack: 7,
      expectedDeltaDays: -4,
      notes: 'Saffron sealed pack received (+2% CD settled)',
      userEmail: 'admin@vendortrack.local',
      items: [{ product: 'Kesar (Pure)', ordered: 25, received: 25, unit: 'gm', price: 165 }],
    },
    {
      orderNumber: 'ORD-20261211-019',
      mutId: 'rich-ord-19',
      entryMode: 'ITEM_WISE',
      vendor: 'Rama Traders',
      status: 'CANCELLED',
      orderDaysBack: 8,
      expectedDeltaDays: -5,
      notes: 'Cancelled — procured faster from Sonu',
      userEmail: 'admin@vendortrack.local',
      items: [{ product: 'Jeera', ordered: 30, received: 0, unit: 'kg', price: 265 }],
    },
    {
      orderNumber: 'ORD-20261209-020',
      mutId: 'rich-ord-20',
      entryMode: 'ITEM_WISE',
      vendor: 'Kanhaiya Wholesale',
      status: 'ORDERED',
      orderDaysBack: 10,
      expectedDeltaDays: -2,
      notes: 'Old test order moved to Recycle Bin',
      userEmail: 'admin@vendortrack.local',
      deleted: true,
      items: [{ product: 'Ajwain', ordered: 10, received: 0, unit: 'kg', price: 215 }],
    },
  ];

  for (const spec of orderSpecs) {
    const existing = await prisma.order.findUnique({ where: { clientMutationId: spec.mutId } });
    const vId = vendorMap.get(spec.vendor)!;
    const uId = userMap.get(spec.userEmail) ?? admin.id;
    let ord = existing;
    if (!ord) {
      ord = await prisma.order.create({
        data: {
          orderNumber: spec.orderNumber,
          entryMode: spec.entryMode,
          vendorId: vId,
          orderDate: daysAgo(spec.orderDaysBack),
          expectedDate: daysFromNow(spec.expectedDeltaDays),
          status: spec.status,
          notes: spec.notes,
          clientMutationId: spec.mutId,
          createdById: uId,
          deletedAt: spec.deleted ? daysAgo(1) : null,
          items: {
            create: spec.items.map((it) => ({
              productId: productMap.get(it.product)!,
              orderedQty: it.ordered,
              receivedQty: it.received,
              unit: it.unit,
              expectedPrice: it.price,
            })),
          },
        },
      });
    } else {
      await prisma.order.update({
        where: { id: ord.id },
        data: { deletedAt: spec.deleted ? daysAgo(1) : null },
      });
    }

    if (spec.hasPhoto && (await prisma.attachment.count({ where: { orderId: ord.id } })) === 0) {
      const objKey = `demo-orders/${spec.mutId}.png`;
      const sizeBytes = await uploadSamplePng(objKey, [240, 249, 255], [79, 70, 229]);
      await prisma.attachment.create({
        data: {
          bucket,
          objectKey: objKey,
          originalName: `${spec.orderNumber}-slip.png`,
          mimeType: 'image/png',
          sizeBytes,
          orderId: ord.id,
          uploadedById: uId,
        },
      });
    }

    // Create OrderReceipt batches for partially/fully received orders
    const receivedItems = await prisma.orderItem.findMany({ where: { orderId: ord.id, receivedQty: { gt: 0 } } });
    if (receivedItems.length > 0 && (await prisma.orderReceipt.count({ where: { orderId: ord.id } })) === 0) {
      await prisma.orderReceipt.create({
        data: {
          orderId: ord.id,
          receivedDate: daysAgo(Math.max(0, spec.orderDaysBack - 1)),
          notes: spec.status === 'RECEIVED' ? 'Complete delivery verified' : 'Partial batch logged at godown',
          markComplete: spec.status === 'RECEIVED',
          receivedById: userMap.get('rahul@vendortrack.local') ?? admin.id,
          items: {
            create: receivedItems.map((ri) => ({
              orderItemId: ri.id,
              quantityReceived: ri.receivedQty,
              unitPrice: ri.expectedPrice,
            })),
          },
        },
      });
    }
  }

  // 8. Realistic Import Jobs & Audit Logs for Activity & Imports views
  if ((await prisma.importJob.count({ where: { fileName: 'KARYANA_MANEARI_2026.xlsx' } })) === 0) {
    await prisma.importJob.create({
      data: {
        type: ImportType.PURCHASES,
        status: ImportStatus.COMPLETED,
        fileName: 'KARYANA_MANEARI_2026.xlsx',
        totalRows: 64,
        successRows: 62,
        failedRows: 2,
        errorsJson: [{ row: 18, reason: 'Blank unit column defaulted to kg' }],
        createdById: userMap.get('neha@vendortrack.local') ?? admin.id,
        completedAt: daysAgo(2),
      },
    });
  }

  const auditMarker = 'Seeded rich Karyana & Maneari master dataset';
  if ((await prisma.auditLog.count({ where: { summary: auditMarker } })) === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          action: 'IMPORT_COMMITTED',
          entityType: 'IMPORT',
          entityId: 'KARYANA_MANEARI_2026.xlsx',
          summary: auditMarker,
          actorId: admin.id,
          createdAt: daysAgo(2),
        },
        {
          action: 'ORDER_PARTIAL_RECEIVED',
          entityType: 'ORDER',
          entityId: 'ORD-20261215-012',
          summary: 'Rahul Sharma received 25 kg Kaju 4 Piece & 4 kg Elachi Chotti from Shree Ram Enterprises',
          actorId: userMap.get('rahul@vendortrack.local') ?? admin.id,
          createdAt: daysAgo(1),
        },
        {
          action: 'USER_DEACTIVATED',
          entityType: 'USER',
          entityId: 'EMP-008',
          summary: 'Deactivated relieved staff account Rohan Mehta and revoked sessions',
          actorId: admin.id,
          createdAt: daysAgo(1),
        },
      ],
    });
  }

  const counts = {
    users: await prisma.user.count(),
    vendors: await prisma.vendor.count({ where: { deletedAt: null } }),
    products: await prisma.product.count({ where: { deletedAt: null } }),
    purchases: await prisma.purchase.count({ where: { deletedAt: null } }),
    orders: await prisma.order.count({ where: { deletedAt: null } }),
    attachments: await prisma.attachment.count(),
    audits: await prisma.auditLog.count(),
  };
  console.log('Rich VendorTrack dashboard mock dataset ready:', counts);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
