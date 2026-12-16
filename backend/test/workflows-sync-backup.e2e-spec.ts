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

  it('serves /api/v1/health without authentication', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('vendortrack-api');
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
});
