import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import * as ExcelJS from 'exceljs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('VendorTrack API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let staffToken: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: false,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);

    const adminRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@vendortrack.local', password: 'ChangeMe123!' })
      .expect(201);
    adminToken = adminRes.body.accessToken;
    expect(adminRes.body.centrifugoToken).toBeTruthy();

    const staffRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'staff@vendortrack.local', password: 'Staff123!' })
      .expect(201);
    staffToken = staffRes.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('enforces admin & granular permissions', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('returns vendors sorted alphabetically', async () => {
    const zName = `Zebra Test ${Date.now()}`;
    const aName = `A1 Test ${Date.now()}`;

    const zRes = await request(app.getHttpServer())
      .post('/api/v1/vendors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: zName })
      .expect(201);

    const aRes = await request(app.getHttpServer())
      .post('/api/v1/vendors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: aName })
      .expect(201);

    const listRes = await request(app.getHttpServer())
      .get('/api/v1/vendors')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const names: string[] = listRes.body.map((v: { name: string }) => v.name);
    expect(names.indexOf(aName)).toBeLessThan(names.indexOf(zName));

    await prisma.vendor.deleteMany({
      where: { id: { in: [zRes.body.id, aRes.body.id] } },
    });
  });

  it('overview search returns only latest price and updates on purchase', async () => {
    const productRes = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `E2E Cement ${Date.now()}`, unit: 'bag' })
      .expect(201);
    const productId = productRes.body.id;

    const mutationId = randomUUID();
    const p1 = await request(app.getHttpServer())
      .post('/api/v1/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        entryMode: 'ITEM_WISE',
        productId,
        quantity: 10,
        unit: 'bag',
        unitPrice: 410,
        clientMutationId: mutationId,
      })
      .expect(201);

    // Retry with same clientMutationId must be idempotent
    const p1Dup = await request(app.getHttpServer())
      .post('/api/v1/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        entryMode: 'ITEM_WISE',
        productId,
        quantity: 10,
        unit: 'bag',
        unitPrice: 410,
        clientMutationId: mutationId,
      })
      .expect(201);
    expect(p1Dup.body.id).toBe(p1.body.id);

    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/products/overview-search')
      .query({ q: productRes.body.name })
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);

    expect(searchRes.body).toHaveLength(1);
    expect(Object.keys(searchRes.body[0]).sort()).toEqual([
      'id',
      'latestPrice',
      'name',
      'unit',
    ]);
    expect(searchRes.body[0].latestPrice).toBe(410);

    await prisma.purchase.deleteMany({ where: { productId } });
    await prisma.product.delete({ where: { id: productId } });
  });

  it('supports partial and complete order receiving and image/note orders', async () => {
    const vendorsRes = await request(app.getHttpServer())
      .get('/api/v1/vendors')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const vendorId = vendorsRes.body[0].id;

    const productsRes = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const productId = productsRes.body[0].id;

    const orderRes = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        entryMode: 'ITEM_WISE',
        vendorId,
        notes: 'Test partial receive',
        items: [{ productId, orderedQty: 100, unit: 'bag', expectedPrice: 380 }],
      })
      .expect(201);

    const orderId = orderRes.body.id;
    const orderItemId = orderRes.body.items[0].id;

    // Partial receive 40/100
    const partialRes = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/receive`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        createPurchases: false,
        items: [{ orderItemId, quantityReceived: 40 }],
      })
      .expect(201);
    expect(partialRes.body.status).toBe('PARTIALLY_RECEIVED');

    // Remaining receive 60/100
    const fullRes = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/receive`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        createPurchases: false,
        items: [{ orderItemId, quantityReceived: 60 }],
      })
      .expect(201);
    expect(fullRes.body.status).toBe('RECEIVED');

    // IMAGE_NOTE order
    const noteOrderRes = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        entryMode: 'IMAGE_NOTE',
        vendorId,
        notes: 'Handwritten paper order #12',
      })
      .expect(201);
    expect(noteOrderRes.body.status).toBe('ORDERED');

    const noteReceiveRes = await request(app.getHttpServer())
      .post(`/api/v1/orders/${noteOrderRes.body.id}/receive`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ markComplete: true, notes: 'Received all from slip' })
      .expect(201);
    expect(noteReceiveRes.body.status).toBe('RECEIVED');

    await prisma.order.deleteMany({
      where: { id: { in: [orderId, noteOrderRes.body.id] } },
    });
  });

  it('exports purchases as Excel and PDF and serves delta sync', async () => {
    const excelRes = await request(app.getHttpServer())
      .get('/api/v1/reports/purchases/excel')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(excelRes.headers['content-type']).toContain('spreadsheetml.sheet');

    const pdfRes = await request(app.getHttpServer())
      .get('/api/v1/reports/purchases/pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    const syncRes = await request(app.getHttpServer())
      .get('/api/v1/sync/pull')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);
    expect(syncRes.body.serverTime).toBeTruthy();
    expect(Array.isArray(syncRes.body.vendors)).toBe(true);
  });

  it('supports staff management details, photo upload, and detail view', async () => {
    const staffRes = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: `staff.e2e.${Date.now()}@vendortrack.local`,
        fullName: 'Ramesh Kumar',
        password: 'Password123!',
        phone: '9876500099',
        employeeCode: 'EMP-999',
        designation: 'Store Supervisor',
        department: 'Warehouse',
        deviceName: 'Redmi Note 13',
      })
      .expect(201);

    const staffId = staffRes.body.id;
    expect(staffRes.body.employeeCode).toBe('EMP-999');
    expect(staffRes.body.hasPhoto).toBe(false);

    // 1x1 PNG buffer
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    );
    const photoRes = await request(app.getHttpServer())
      .post(`/api/v1/users/${staffId}/photo`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', pngBytes, {
        filename: 'avatar.png',
        contentType: 'image/png',
      })
      .expect(201);
    expect(photoRes.body.hasPhoto).toBe(true);

    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/users/${staffId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(detailRes.body.hasPhoto).toBe(true);
    expect(detailRes.body.designation).toBe('Store Supervisor');
    expect(Array.isArray(detailRes.body.purchasesCreated)).toBe(true);

    const streamRes = await request(app.getHttpServer())
      .get(`/api/v1/users/${staffId}/photo`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(streamRes.headers['content-type']).toContain('image/png');

    // Remove photo
    const removedPhotoRes = await request(app.getHttpServer())
      .delete(`/api/v1/users/${staffId}/photo`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(removedPhotoRes.body.hasPhoto).toBe(false);

    // Edit staff email & self-service profile + password change
    const updatedEmail = `ramesh.updated.${Date.now()}@vendortrack.local`;
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${staffId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: updatedEmail })
      .expect(200);

    const newStaffLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: updatedEmail, password: 'Password123!' })
      .expect(201);

    await request(app.getHttpServer())
      .patch('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${newStaffLogin.body.accessToken}`)
      .send({ phone: '9876599999', address: 'Market Road' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${newStaffLogin.body.accessToken}`)
      .send({ currentPassword: 'Password123!', newPassword: 'NewPassword456!' })
      .expect(201);

    // Delete unused staff cleanly
    await request(app.getHttpServer())
      .delete(`/api/v1/users/${staffId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('supports bulk exports (all, vendors, products, orders) and CSV/Excel import preview + execution', async () => {
    // 1. All-in-one master workbook & vendor/product/order exports
    const allRes = await request(app.getHttpServer())
      .get('/api/v1/reports/all/excel')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(allRes.headers['content-type']).toContain('spreadsheetml.sheet');

    await request(app.getHttpServer())
      .get('/api/v1/reports/vendors/excel')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/reports/vendors/pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/reports/products/excel')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/reports/products/pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/reports/orders/excel')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/reports/orders/pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // 2. CSV preview with flexible column names + DD/MM/YYYY date + 1 invalid row
    const prodName = `Import Sand ${Date.now()}`;
    const vendName = `Import Supplier ${Date.now()}`;
    const csvContent = [
      'Purchase Date,Vendor Name,Product Name,Qty,Unit,Rate,Notes',
      `10/12/2026,${vendName},${prodName},12,ton,1450,Valid DD/MM/YYYY row`,
      `10/12/2026,${vendName},,5,ton,900,Missing product row`,
    ].join('\n');

    const previewRes = await request(app.getHttpServer())
      .post('/api/v1/imports/PURCHASES/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(csvContent, 'utf-8'), {
        filename: 'purchases.csv',
        contentType: 'text/csv',
      })
      .expect(201);

    expect(previewRes.body.totalRows).toBe(2);
    expect(previewRes.body.validRows).toBe(1);
    expect(previewRes.body.errorRows).toBe(1);

    // 3. Execute BullMQ bulk import
    const enqueueRes = await request(app.getHttpServer())
      .post('/api/v1/imports/PURCHASES')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(csvContent, 'utf-8'), {
        filename: 'purchases.csv',
        contentType: 'text/csv',
      })
      .expect(201);

    const jobId = enqueueRes.body.id;
    let jobStatus = enqueueRes.body.status;
    let jobDetail = enqueueRes.body;
    for (let i = 0; i < 20; i++) {
      if (jobStatus === 'COMPLETED' || jobStatus === 'FAILED') break;
      await new Promise((r) => setTimeout(r, 250));
      const check = await request(app.getHttpServer())
        .get(`/api/v1/imports/${jobId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      jobStatus = check.body.status;
      jobDetail = check.body;
    }

    expect(jobStatus).toBe('COMPLETED');
    expect(jobDetail.successRows).toBe(1);
    expect(jobDetail.failedRows).toBe(1);

    // 4. Download error report Excel
    const errExcelRes = await request(app.getHttpServer())
      .get(`/api/v1/imports/${jobId}/errors`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(errExcelRes.headers['content-type']).toContain('spreadsheetml.sheet');

    // 5. Verify imported product has latestPrice = 1450
    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/products/overview-search')
      .query({ q: prodName })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(searchRes.body[0].latestPrice).toBe(1450);

    // Cleanup
    await prisma.purchase.deleteMany({ where: { product: { name: prodName } } });
    await prisma.product.deleteMany({ where: { name: prodName } });
    await prisma.vendor.deleteMany({ where: { name: vendName } });
    await prisma.importJob.delete({ where: { id: jobId } });
  });

  it('imports multi-sheet Puneet Excel format with unit prices and DD.MM.YYYY dates', async () => {
    const uniqueSuffix = Date.now();
    const itemA = `AJANTA COLOUR 10 GMS ${uniqueSuffix}`;
    const itemB = `BADAM GIRI PASHORI ${uniqueSuffix}`;
    const itemC = `KESAR PURE ${uniqueSuffix}`;
    const vendorManu = `MANU SAREEN ${uniqueSuffix}`;
    const vendorSonu = `SONU ${uniqueSuffix}`;

    const wb = new ExcelJS.Workbook();
    const karyana = wb.addWorksheet('KARYANA');
    karyana.addRow([
      'ITEM NAME',
      'BRAND',
      'PURCHASE PRICE',
      'VENDOR',
      'DATE OF ENQUIRY',
    ]);
    karyana.addRow([itemA, '', '100/- per box', vendorManu, '5.12.2024']);
    karyana.addRow([itemB, 'TOHFA', '1010/- KG', vendorManu, '15.05.2026']);
    karyana.addRow([itemB, 'TOHFA', '1035/- KG', vendorSonu, '18.07.2026']);
    karyana.addRow([itemC, '', '165/- 1gm +2% CD', vendorSonu, '8/12/2024']);

    const maneari = wb.addWorksheet('MANEARI');
    maneari.addRow([
      'ITEM NAME',
      'BRAND',
      'PURCHASE PRICE',
      'VENDOR',
      'DATE OF ENQUIRY',
    ]);
    maneari.addRow([
      `JAVITARI ${uniqueSuffix}`,
      '',
      '2300-2400/kg',
      vendorSonu,
      '14.02.2025',
    ]);
    wb.addWorksheet('Sheet9'); // Blank sheet should be skipped cleanly

    const xlsxBuffer = Buffer.from(await wb.xlsx.writeBuffer());

    const previewRes = await request(app.getHttpServer())
      .post('/api/v1/imports/PURCHASES/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', xlsxBuffer, {
        filename: 'karyana.xlsx',
        contentType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      .expect(201);

    expect(previewRes.body.sheetNames).toEqual(['KARYANA', 'MANEARI']);
    expect(previewRes.body.totalRows).toBe(5);
    expect(previewRes.body.validRows).toBe(5);
    expect(previewRes.body.errorRows).toBe(0);

    const enqueueRes = await request(app.getHttpServer())
      .post('/api/v1/imports/PURCHASES')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', xlsxBuffer, {
        filename: 'karyana.xlsx',
        contentType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      .expect(201);

    const jobId = enqueueRes.body.id;
    let jobDetail = enqueueRes.body;
    for (let i = 0; i < 25; i++) {
      if (jobDetail.status === 'COMPLETED' || jobDetail.status === 'FAILED') {
        break;
      }
      await new Promise((r) => setTimeout(r, 200));
      const res = await request(app.getHttpServer())
        .get(`/api/v1/imports/${jobId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      jobDetail = res.body;
    }

    expect(jobDetail.status).toBe('COMPLETED');
    expect(jobDetail.successRows).toBe(5);
    expect(jobDetail.failedRows).toBe(0);

    // Verify newest date (18.07.2026) wins for latestPrice on itemB
    const searchB = await request(app.getHttpServer())
      .get('/api/v1/products/overview-search')
      .query({ q: itemB })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(searchB.body[0].latestPrice).toBe(1035);
    expect(searchB.body[0].unit).toBe('kg');

    // Verify unit extracted from "100/- per box"
    const searchA = await request(app.getHttpServer())
      .get('/api/v1/products/overview-search')
      .query({ q: itemA })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(searchA.body[0].latestPrice).toBe(100);
    expect(searchA.body[0].unit).toBe('box');

    // Cleanup
    const itemsToClean = [
      itemA,
      itemB,
      itemC,
      `JAVITARI ${uniqueSuffix}`,
    ];
    await prisma.purchase.deleteMany({
      where: { product: { name: { in: itemsToClean } } },
    });
    await prisma.product.deleteMany({ where: { name: { in: itemsToClean } } });
    await prisma.vendor.deleteMany({
      where: { name: { in: [vendorManu, vendorSonu] } },
    });
    await prisma.brand.deleteMany({ where: { name: 'TOHFA' } });
    await prisma.importJob.delete({ where: { id: jobId } });
  });

  it('serves vendor details, product vendor price comparison, and order updates', async () => {
    const vendorsRes = await request(app.getHttpServer())
      .get('/api/v1/vendors')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const vendorId = vendorsRes.body[0].id;

    const vendorDetailRes = await request(app.getHttpServer())
      .get(`/api/v1/vendors/${vendorId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(vendorDetailRes.body._count).toBeDefined();
    expect(Array.isArray(vendorDetailRes.body.purchases)).toBe(true);
    expect(Array.isArray(vendorDetailRes.body.orders)).toBe(true);

    const productsRes = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const productId = productsRes.body[0].id;

    const compRes = await request(app.getHttpServer())
      .get(`/api/v1/products/${productId}/vendor-comparison`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(compRes.body)).toBe(true);

    const orderRes = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        entryMode: 'IMAGE_NOTE',
        vendorId,
        notes: 'Initial order note',
      })
      .expect(201);

    const patchOrderRes = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderRes.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ notes: 'Updated order note' })
      .expect(200);
    expect(patchOrderRes.body.notes).toBe('Updated order note');

    await prisma.order.delete({ where: { id: orderRes.body.id } });
  });
});
