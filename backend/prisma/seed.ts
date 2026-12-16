import { PrismaClient, EntryMode, OrderStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@vendortrack.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';
  const adminName = process.env.SEED_ADMIN_NAME || 'Puneet Admin';

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      fullName: adminName,
      employeeCode: 'EMP-001',
      designation: 'Owner / Administrator',
      department: 'Management',
      deviceName: 'Owner Phone + Desktop',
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
      fullName: adminName,
      phone: '9800000001',
      employeeCode: 'EMP-001',
      designation: 'Owner / Administrator',
      department: 'Management',
      deviceName: 'Owner Phone + Desktop',
      joinedAt: new Date('2026-01-01T00:00:00Z'),
      passwordHash,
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

  // Seed a sample staff user so permission controls are ready to test
  const staffHash = await bcrypt.hash('Staff123!', 10);
  await prisma.user.upsert({
    where: { email: 'staff@vendortrack.local' },
    update: {
      employeeCode: 'EMP-002',
      designation: 'Billing Counter Executive',
      department: 'Billing & Receiving',
      deviceName: 'Counter Phone 1',
      passwordHash: staffHash,
      isActive: true,
    },
    create: {
      email: 'staff@vendortrack.local',
      fullName: 'Billing Counter Staff',
      phone: '9800000002',
      employeeCode: 'EMP-002',
      designation: 'Billing Counter Executive',
      department: 'Billing & Receiving',
      deviceName: 'Counter Phone 1',
      joinedAt: new Date('2026-02-01T00:00:00Z'),
      passwordHash: staffHash,
      isActive: true,
      isAdmin: false,
      canView: true,
      canCreatePurchase: true,
      canEditPurchase: false,
      canDeletePurchase: false,
      canCreateOrder: true,
      canReceiveOrder: true,
      canManageCatalog: false,
      canExport: true,
      canBulkImport: false,
    },
  });

  const existingVendors = await prisma.vendor.count();
  if (existingVendors === 0) {
    const [alphaVendor, bharatVendor, metroVendor] = await Promise.all([
      prisma.vendor.create({
        data: {
          name: 'Alpha Building Supplies',
          phone: '9876543210',
          address: 'Main Market Road',
        },
      }),
      prisma.vendor.create({
        data: {
          name: 'Bharat Cement & Hardware',
          phone: '9876501234',
          address: 'Industrial Area Phase 1',
        },
      }),
      prisma.vendor.create({
        data: {
          name: 'Metro Wholesale Traders',
          phone: '9811122233',
          address: 'Station Road',
        },
      }),
    ]);

    const brandUltra = await prisma.brand.create({ data: { name: 'UltraTech' } });
    const brandTata = await prisma.brand.create({ data: { name: 'Tata Tiscon' } });

    const now = new Date();
    const cement = await prisma.product.create({
      data: {
        name: 'Cement 50kg Bag',
        sku: 'CEM-50',
        unit: 'bag',
        brandId: brandUltra.id,
        latestPrice: 385.0,
        latestUnit: 'bag',
        latestPurchaseDate: now,
        latestVendorId: bharatVendor.id,
      },
    });

    const steel = await prisma.product.create({
      data: {
        name: 'TMT Steel Bar 12mm',
        sku: 'TMT-12',
        unit: 'pcs',
        brandId: brandTata.id,
        latestPrice: 640.0,
        latestUnit: 'pcs',
        latestPurchaseDate: now,
        latestVendorId: alphaVendor.id,
      },
    });

    await prisma.purchase.createMany({
      data: [
        {
          entryMode: EntryMode.ITEM_WISE,
          vendorId: bharatVendor.id,
          productId: cement.id,
          quantity: 50,
          unit: 'bag',
          unitPrice: 385.0,
          totalPrice: 19250.0,
          purchaseDate: now,
          notes: 'Initial stock entry',
          createdById: admin.id,
        },
        {
          entryMode: EntryMode.ITEM_WISE,
          vendorId: alphaVendor.id,
          productId: steel.id,
          quantity: 100,
          unit: 'pcs',
          unitPrice: 640.0,
          totalPrice: 64000.0,
          purchaseDate: now,
          notes: 'Site batch',
          createdById: admin.id,
        },
      ],
    });

    await prisma.order.create({
      data: {
        orderNumber: 'ORD-20261210-001',
        entryMode: EntryMode.ITEM_WISE,
        vendorId: metroVendor.id,
        status: OrderStatus.ORDERED,
        notes: 'Deliver by morning',
        createdById: admin.id,
        items: {
          create: [
            {
              productId: cement.id,
              orderedQty: 100,
              receivedQty: 0,
              unit: 'bag',
              expectedPrice: 385.0,
            },
          ],
        },
      },
    });
  }

  console.log('VendorTrack seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
