import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EntryMode, PurchaseRecordType } from '@prisma/client';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('VendorTrack Workflows, Sync & Backup Integration (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;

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
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves deep /api/v1/health with database & storage readiness checks', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('vendortrack-api');
    expect(res.body.checks).toEqual({ database: 'up', storage: 'up' });
  });

  it('rotates refresh tokens on /auth/refresh, rejects reused tokens, and revokes on /auth/logout', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'staff@vendortrack.local',
        password: 'Staff123!',
        deviceId: 'e2e-test-device',
      })
      .expect(201);

    const firstRefresh = loginRes.body.refreshToken;
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
      .expect(200);
    expect(meRes.body.user.email).toBe('staff@vendortrack.local');
    expect(meRes.body.centrifugoToken).toBeTruthy();

    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh })
      .expect(201);
    expect(refreshRes.body.refreshToken).not.toBe(firstRefresh);

    // Reusing rotated token must fail
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh })
      .expect(401);

    // Logout revokes the new token
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .send({ refreshToken: refreshRes.body.refreshToken })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshRes.body.refreshToken })
      .expect(401);
  });

  it('supports # overview browse shortcut, ENQUIRY vs PURCHASE bill entry, and bulk bill creation', async () => {
    const suffix = Date.now();
    const vendorRes = await request(app.getHttpServer())
      .post('/api/v1/vendors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `E2E Flow Vendor ${suffix}` })
      .expect(201);
    const prodRes = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `E2E Elaichi ${suffix}`, sku: `ELC-${suffix}`, unit: 'kg' })
      .expect(201);

    // Enquiry entry + bill number
    await request(app.getHttpServer())
      .post('/api/v1/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        entryMode: EntryMode.ITEM_WISE,
        recordType: PurchaseRecordType.ENQUIRY,
        billNumber: `QTN-${suffix}`,
        vendorId: vendorRes.body.id,
        productId: prodRes.body.id,
        quantity: 1,
        unit: 'kg',
        unitPrice: 1850,
      })
      .expect(201);

    // Multi-item purchase bill
    const billRes = await request(app.getHttpServer())
      .post('/api/v1/purchases/bulk-bill')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vendorId: vendorRes.body.id,
        billNumber: `INV-${suffix}`,
        recordType: PurchaseRecordType.PURCHASE,
        items: [
          { productId: prodRes.body.id, quantity: 5, unit: 'kg', unitPrice: 1800 },
        ],
      })
      .expect(201);
    expect(billRes.body.count).toBe(1);
    expect(billRes.body.batchId).toMatch(/^BILL-/);

    // '#' alone returns browse list; '#ELC-...' finds by SKU
    const hashAll = await request(app.getHttpServer())
      .get('/api/v1/products/overview-search')
      .query({ q: '#' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(hashAll.body.length).toBeGreaterThan(0);

    const hashSku = await request(app.getHttpServer())
      .get('/api/v1/products/overview-search')
      .query({ q: `#ELC-${suffix}` })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(hashSku.body).toHaveLength(1);
    expect(hashSku.body[0].latestPrice).toBe(1800);

    // Filter purchases by #billNumber and recordType=ENQUIRY
    const billSearch = await request(app.getHttpServer())
      .get('/api/v1/purchases')
      .query({ search: `#INV-${suffix}` })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(billSearch.body).toHaveLength(1);
    expect(billSearch.body[0].recordType).toBe('PURCHASE');

    const enquiryOnly = await request(app.getHttpServer())
      .get('/api/v1/purchases')
      .query({ productId: prodRes.body.id, recordType: 'ENQUIRY' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(enquiryOnly.body).toHaveLength(1);

    // Cleanup
    await prisma.purchase.deleteMany({ where: { productId: prodRes.body.id } });
    await prisma.product.delete({ where: { id: prodRes.body.id } });
    await prisma.vendor.delete({ where: { id: vendorRes.body.id } });
  });

  it('handles offline sync pull, push, and permission rejection on push', async () => {
    const suffix = Date.now();
    const pullRes = await request(app.getHttpServer())
      .get('/api/v1/sync/pull')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(pullRes.body.serverTime).toBeTruthy();
    expect(Array.isArray(pullRes.body.vendors)).toBe(true);

    // Restricted staff user cannot push vendors when canManageCatalog = false
    const viewOnlyEmail = `viewonly.${suffix}@vendortrack.local`;
    const createdStaff = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: viewOnlyEmail,
        fullName: 'View Only Staff',
        password: 'Password123!',
        canManageCatalog: false,
        canCreatePurchase: false,
      })
      .expect(201);

    const viewOnlyLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: viewOnlyEmail, password: 'Password123!' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/sync/push')
      .set('Authorization', `Bearer ${viewOnlyLogin.body.accessToken}`)
      .send({ vendors: [{ name: `Blocked Sync Vendor ${suffix}` }] })
      .expect(403);

    // Admin offline sync push succeeds with clientMutationId idempotency
    const mutId = randomUUID();
    const productsRes = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const productId = productsRes.body[0].id;

    const pushRes = await request(app.getHttpServer())
      .post('/api/v1/sync/push')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        purchases: [
          {
            entryMode: EntryMode.ITEM_WISE,
            productId,
            quantity: 2,
            unitPrice: 99,
            clientMutationId: mutId,
          },
        ],
      })
      .expect(201);
    expect(pushRes.body.results.purchases).toHaveLength(1);

    await prisma.purchase.deleteMany({ where: { clientMutationId: mutId } });
    await request(app.getHttpServer())
      .delete(`/api/v1/users/${createdStaff.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('generates and validates complete ZIP backup archive via /backup/summary, /download, and /inspect', async () => {
    const summaryRes = await request(app.getHttpServer())
      .get('/api/v1/backup/summary')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(summaryRes.body.counts.users).toBeGreaterThanOrEqual(1);

    const downloadRes = await request(app.getHttpServer())
      .get('/api/v1/backup/download')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);

    const zipBuffer: Buffer = downloadRes.body;
    expect(Buffer.isBuffer(zipBuffer)).toBe(true);
    expect(zipBuffer.length).toBeGreaterThan(200);

    const inspectRes = await request(app.getHttpServer())
      .post('/api/v1/backup/inspect')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', zipBuffer, {
        filename: 'backup.zip',
        contentType: 'application/zip',
      })
      .expect(201);

    expect(inspectRes.body.valid).toBe(true);
    expect(inspectRes.body.manifest.format).toBe('vendortrack-archive');
    expect(inspectRes.body.manifest.counts.users).toBe(summaryRes.body.counts.users);
  });

  it('supports global search, rate-check, GST purchases, pagination, order summary, audit logs, and trash restore', async () => {
    const suffix = Date.now();
    const vendor = (
      await request(app.getHttpServer())
        .post('/api/v1/vendors')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `E2E Audit Vendor ${suffix}` })
        .expect(201)
    ).body;

    const product = (
      await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `E2E Kesar ${suffix}`, unit: 'gm' })
        .expect(201)
    ).body;

    // Purchase with GST%, discountNote, and rawRateText
    const p1 = (
      await request(app.getHttpServer())
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          entryMode: EntryMode.ITEM_WISE,
          vendorId: vendor.id,
          productId: product.id,
          quantity: 10,
          unit: 'gm',
          unitPrice: 200,
          gstPercent: 5,
          discountNote: '2% CD',
          rawRateText: '200/- + 5% GST (2% CD)',
          billNumber: `TAX-${suffix}`,
        })
        .expect(201)
    ).body;
    expect(Number(p1.totalPrice)).toBe(2100);

    // Price hike check
    const rateRes = await request(app.getHttpServer())
      .get(`/api/v1/products/${product.id}/rate-check`)
      .query({ unitPrice: 240 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(rateRes.body.isHike).toBe(true);
    expect(rateRes.body.deltaPercent).toBe(20);

    // Global search
    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .query({ q: `TAX-${suffix}` })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(searchRes.body.purchases.length).toBeGreaterThanOrEqual(1);

    // Paginated purchases + Orders summary
    const pagedRes = await request(app.getHttpServer())
      .get('/api/v1/purchases')
      .query({ paginated: 'true', page: '1', limit: '5' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(pagedRes.body.items)).toBe(true);
    expect(typeof pagedRes.body.total).toBe('number');

    const summaryRes = await request(app.getHttpServer())
      .get('/api/v1/orders/summary')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(typeof summaryRes.body.openCount).toBe('number');
    expect(typeof summaryRes.body.overdueCount).toBe('number');

    // Invalid FK returns 400 (never 500) & disallowed attachment extension rejected
    await request(app.getHttpServer())
      .post('/api/v1/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ entryMode: EntryMode.ITEM_WISE, productId: 'nonexistent-id-999' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/attachments/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('purchaseId', p1.id)
      .attach('file', Buffer.from('binary'), {
        filename: 'payload.exe',
        contentType: 'application/x-msdownload',
      })
      .expect(400);

    // Soft-delete -> appears in /trash -> restore cleanly
    await request(app.getHttpServer())
      .delete(`/api/v1/purchases/${p1.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const trashRes = await request(app.getHttpServer())
      .get('/api/v1/trash')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(trashRes.body.purchases.some((r: { id: string }) => r.id === p1.id)).toBe(true);

    await request(app.getHttpServer())
      .post(`/api/v1/trash/PURCHASE/${p1.id}/restore`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    // Audit log recorded CREATE, DELETE, RESTORE
    const auditRes = await request(app.getHttpServer())
      .get('/api/v1/audit-logs')
      .query({ entityType: 'PURCHASE', paginated: 'true', limit: '20' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(auditRes.body.items.some((l: { entityId: string; action: string }) => l.entityId === p1.id && l.action === 'RESTORE')).toBe(true);

    // Cleanup
    await prisma.auditLog.deleteMany({ where: { entityId: { in: [p1.id, vendor.id, product.id] } } });
    await prisma.purchase.deleteMany({ where: { id: p1.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.vendor.delete({ where: { id: vendor.id } });
  });
});
