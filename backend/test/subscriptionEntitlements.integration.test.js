const mongoose = require('mongoose');
process.env.SECRET_OR_KEY = 'wareflow-subscription-integration-test-secret';
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../server');
const integrationUri = process.env.WAREFLOW_SUBSCRIPTION_TEST_URI;
const testDatabaseName = 'wareflow_subscription_test';
const testReplicaSet = 'wareflowSubscriptionTest';
const suite = integrationUri ? describe : describe.skip;

function assertDisposableTarget(uri) {
  const parsed = new URL(uri);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)
    || parsed.pathname !== `/${testDatabaseName}`
    || parsed.searchParams.get('replicaSet') !== testReplicaSet) {
    throw new Error(`Refusing subscription integration tests unless the URI targets loopback /${testDatabaseName} on replica set ${testReplicaSet}.`);
  }
}

suite('subscription entitlements with persisted tenant data (disposable replica set)', () => {
  let Company;
  let CompanyMembership;
  let Warehouse;
  let Item;
  let Order;
  let User;
  let company;
  let companyAdmin;
  const now = new Date('2026-02-15T12:00:00.000Z');
  const ownerId = () => new mongoose.Types.ObjectId();

  beforeAll(async () => {
    assertDisposableTarget(integrationUri);
    await mongoose.connect(integrationUri, { serverSelectionTimeoutMS: 5000 });
    await mongoose.connection.dropDatabase();
    Company = require('../model/Company');
    CompanyMembership = require('../model/CompanyMembership');
    Warehouse = require('../model/Warehouse');
    Item = require('../model/Item');
    Order = require('../model/Order');
    User = require('../model/User');
    const Subscription = require('../model/Subscription');
    await Promise.all([Company.syncIndexes(), CompanyMembership.syncIndexes(), Warehouse.syncIndexes(), Item.syncIndexes(), Order.syncIndexes(), Subscription.syncIndexes()]);
    company = await Company.create({ name: 'Fixture Co', slug: 'subscription-fixture', status: 'active', settings: { timeZone: 'America/Los_Angeles' } });
    await require('../services/subscriptionService').ensureSubscription(company, now);
    companyAdmin = await User.create({
      name: 'Subscription Test Admin', email: 'subscription-admin@example.test', password: 'test-password-hash',
      role: 'staff', accountStatus: 'active', emailVerificationStatus: 'verified', status: 'on'
    });
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }, 30000);

  test('counts active memberships only; pending invitations and inactive seats are excluded', async () => {
    await CompanyMembership.create([
      { companyId: company._id, userId: companyAdmin._id, role: 'company_admin', status: 'active' },
      ...[1, 2].map(() => ({ companyId: company._id, userId: ownerId(), role: 'warehouse_staff', status: 'active' })),
      { companyId: company._id, userId: ownerId(), role: 'warehouse_staff', status: 'invited' },
      { companyId: company._id, userId: ownerId(), role: 'warehouse_staff', status: 'inactive' }
    ]);
    const service = require('../services/subscriptionService');
    const usage = await service.getUsage(company._id, 'seats', now);
    expect(usage.used).toBe(3);
    expect(usage.limit).toBe(3);
    await expect(service.assertWithinLimit(company._id, 'seats', now)).rejects.toMatchObject({ code: 'SUBSCRIPTION_LIMIT_REACHED' });

    const revisionBefore = (await Company.findById(company._id).select('subscriptionUsageRevision').lean()).subscriptionUsageRevision || 0;
    const session = await mongoose.startSession();
    try {
      await expect(session.withTransaction(async () => {
        await service.assertWithinLimit(company._id, 'seats', now, session);
        await CompanyMembership.create([{ companyId: company._id, userId: ownerId(), role: 'warehouse_staff', status: 'active' }], { session });
      })).rejects.toMatchObject({ code: 'SUBSCRIPTION_LIMIT_REACHED' });
    } finally { await session.endSession(); }
    expect(await CompanyMembership.countDocuments({ companyId: company._id, status: 'active' })).toBe(3);
    expect((await Company.findById(company._id).select('subscriptionUsageRevision').lean()).subscriptionUsageRevision || 0).toBe(revisionBefore);
  });

  test('counts active warehouses only', async () => {
    await Warehouse.create([
      { companyId: company._id, ownerId: ownerId(), name: 'Main', code: 'MAIN' },
      { companyId: company._id, ownerId: ownerId(), name: 'Inactive', code: 'INACTIVE', active: false }
    ]);
    const service = require('../services/subscriptionService');
    expect((await service.getUsage(company._id, 'warehouses', now)).used).toBe(1);
    await expect(service.assertWithinLimit(company._id, 'warehouses', now)).rejects.toMatchObject({ code: 'SUBSCRIPTION_LIMIT_REACHED' });

    const session = await mongoose.startSession();
    try {
      await expect(session.withTransaction(async () => {
        await service.assertWithinLimit(company._id, 'warehouses', now, session);
        await Warehouse.create([{ companyId: company._id, ownerId: ownerId(), name: 'Denied', code: 'DENIED' }], { session });
      })).rejects.toMatchObject({ code: 'SUBSCRIPTION_LIMIT_REACHED' });
    } finally { await session.endSession(); }
    expect(await Warehouse.countDocuments({ companyId: company._id })).toBe(2);
  });

  test('excludes archived SKUs from the catalog cap', async () => {
    await Item.create([
      { companyId: company._id, ownerId: ownerId(), name: 'Active SKU', size: 1, skuNumber: 'ACTIVE-1', department: 'QA' },
      { companyId: company._id, ownerId: ownerId(), name: 'Archived SKU', size: 1, skuNumber: 'ARCHIVE-1', department: 'QA', archivedAt: now }
    ]);
    const service = require('../services/subscriptionService');
    expect((await service.getUsage(company._id, 'skus', now)).used).toBe(1);
    await expect(service.assertWithinLimit(company._id, 'skus', now)).resolves.toMatchObject({ used: 1 });
    await Item.insertMany(Array.from({ length: 999 }, (_, index) => ({
      companyId: company._id, ownerId: ownerId(), name: `SKU ${index}`, size: 1,
      skuNumber: `SKU-${index}`, department: 'QA'
    })));
    const session = await mongoose.startSession();
    try {
      await expect(session.withTransaction(async () => {
        await service.assertWithinLimit(company._id, 'skus', now, session);
        await Item.create([{ companyId: company._id, ownerId: ownerId(), name: 'Denied SKU', size: 1, skuNumber: 'DENIED-SKU', department: 'QA' }], { session });
      })).rejects.toMatchObject({ code: 'SUBSCRIPTION_LIMIT_REACHED' });
    } finally { await session.endSession(); }
    expect(await Item.countDocuments({ companyId: company._id, archivedAt: null })).toBe(1000);
  });

  test('counts non-cancelled orders in the company-local calendar month', async () => {
    const { usagePeriod } = require('../services/subscriptionService');
    const period = usagePeriod(now, 'America/Los_Angeles');
    await Order.create([
      { companyId: company._id, ownerId: ownerId(), status: 'draft', date: new Date(period.start.getTime() + 1000) },
      { companyId: company._id, ownerId: ownerId(), status: 'cancelled', date: new Date(period.start.getTime() + 2000) },
      { companyId: company._id, ownerId: ownerId(), status: 'delivered', date: new Date(period.start.getTime() - 1000) },
      { companyId: company._id, ownerId: ownerId(), status: 'submitted', date: period.end }
    ]);
    const service = require('../services/subscriptionService');
    const usage = await service.getUsage(company._id, 'orders', now);
    expect(usage.timezone).toBe('America/Los_Angeles');
    expect(usage.used).toBe(1);
    await Order.insertMany(Array.from({ length: 499 }, (_, index) => ({
      companyId: company._id, ownerId: ownerId(), status: 'draft', reference: `MONTH-${index}`,
      date: new Date(period.start.getTime() + 3000 + index)
    })));
    const session = await mongoose.startSession();
    try {
      await expect(session.withTransaction(async () => {
        await service.assertWithinLimit(company._id, 'orders', now, session);
        await Order.create([{ companyId: company._id, ownerId: ownerId(), status: 'draft', date: now }], { session });
      })).rejects.toMatchObject({ code: 'SUBSCRIPTION_LIMIT_REACHED' });
    } finally { await session.endSession(); }
    expect((await service.getUsage(company._id, 'orders', now)).used).toBe(500);
  });

  test('persists trial expiry and renewal failure states, allows grace access, and then remains read-only', async () => {
    const service = require('../services/subscriptionService');
    const Subscription = require('../model/Subscription');
    const sub = await Subscription.findOne({ companyId: company._id });
    sub.status = 'trialing';
    sub.trialEndsAt = new Date(now.getTime() + 1000);
    sub.graceEndsAt = new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000);
    await sub.save();
    await service.advanceState(sub, new Date(now.getTime() + 2000));
    expect(sub.status).toBe('grace');
    await service.advanceState(sub, sub.graceEndsAt);
    expect(sub.status).toBe('read_only');
    await expect(service.assertCompanyWritable(company._id, sub.graceEndsAt)).rejects.toMatchObject({ code: 'SUBSCRIPTION_READ_ONLY' });

    sub.status = 'active';
    sub.cancelAtPeriodEnd = false;
    await sub.save();
    const pastDue = await service.markPastDue(sub._id, now);
    await expect(service.assertCompanyWritable(company._id, new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000))).resolves.toMatchObject({ status: 'past_due' });
    await service.advanceState(pastDue, pastDue.graceEndsAt);
    expect(pastDue.status).toBe('read_only');
    await expect(service.assertCompanyWritable(company._id, pastDue.graceEndsAt)).rejects.toMatchObject({ code: 'SUBSCRIPTION_READ_ONLY' });

    pastDue.status = 'active';
    pastDue.paidThroughAt = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
    pastDue.graceEndsAt = null;
    await pastDue.save();
    const canceled = await service.requestCancellation(pastDue._id, now);
    expect(canceled.cancelAtPeriodEnd).toBe(true);
    await service.advanceState(canceled, new Date(canceled.paidThroughAt.getTime() - 1));
    expect(canceled.status).toBe('active');
    await service.advanceState(canceled, canceled.paidThroughAt);
    expect(canceled.status).toBe('read_only');
    expect(canceled.readOnlyUntil.getTime()).toBe(canceled.paidThroughAt.getTime() + service.CANCELED_RETENTION_MS);
  });

  test('real API cap denials leave company data and usage-lock revisions unchanged', async () => {
    const service = require('../services/subscriptionService');
    const Subscription = require('../model/Subscription');
    const activeSubscription = await Subscription.findOne({ companyId: company._id });
    activeSubscription.status = 'active';
    activeSubscription.trialEndsAt = null;
    activeSubscription.graceEndsAt = null;
    activeSubscription.paidThroughAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    activeSubscription.cancelAtPeriodEnd = false;
    await activeSubscription.save();

    const period = service.usagePeriod(new Date(), company.settings.timeZone);
    await Order.insertMany(Array.from({ length: 500 }, (_, index) => ({
      companyId: company._id, ownerId: companyAdmin._id, status: 'draft',
      date: new Date(period.start.getTime() + index)
    })));
    const before = {
      seats: await CompanyMembership.countDocuments({ companyId: company._id }),
      warehouses: await Warehouse.countDocuments({ companyId: company._id }),
      skus: await Item.countDocuments({ companyId: company._id }),
      orders: await Order.countDocuments({ companyId: company._id }),
      revision: (await Company.findById(company._id).select('subscriptionUsageRevision').lean()).subscriptionUsageRevision || 0
    };
    const token = jwt.sign({ id: String(companyAdmin._id), role: 'staff', authVersion: companyAdmin.authVersion || 0 }, process.env.SECRET_OR_KEY);
    const headers = { Authorization: `Bearer ${token}` };

    const warehouseDenied = await request(app).post('/api/warehouses').set(headers).send({ name: 'Over limit', code: 'OVER-LIMIT' });
    expect(warehouseDenied.status).toBe(403);
    expect(warehouseDenied.body.code).toBe('SUBSCRIPTION_LIMIT_REACHED');

    const skuDenied = await request(app).post('/api/products').set(headers).send({ name: 'Over limit SKU', skuNumber: 'OVER-LIMIT-SKU', size: 1, department: 'QA' });
    expect(skuDenied.status).toBe(403);
    expect(skuDenied.body.code).toBe('SUBSCRIPTION_LIMIT_REACHED');

    const orderDenied = await request(app).post('/api/order/create').set(headers).send({ items: [{ skuNumber: 'OVER-LIMIT-ORDER', cont: 1 }] });
    expect(orderDenied.status).toBe(403);
    expect(orderDenied.body.code).toBe('SUBSCRIPTION_LIMIT_REACHED');

    expect({
      seats: await CompanyMembership.countDocuments({ companyId: company._id }),
      warehouses: await Warehouse.countDocuments({ companyId: company._id }),
      skus: await Item.countDocuments({ companyId: company._id }),
      orders: await Order.countDocuments({ companyId: company._id }),
      revision: (await Company.findById(company._id).select('subscriptionUsageRevision').lean()).subscriptionUsageRevision || 0
    }).toEqual(before);
  });

  test('freezes a company timezone for its open month and switches periods contiguously', async () => {
    const service = require('../services/subscriptionService');
    const Subscription = require('../model/Subscription');
    const timezoneCompany = await Company.create({
      name: 'Timezone Fixture Co', slug: 'subscription-timezone-fixture', status: 'active',
      settings: { timeZone: 'America/Los_Angeles' }
    });
    await service.ensureSubscription(timezoneCompany, now);
    const sub = await Subscription.findOne({ companyId: timezoneCompany._id });
    const originalStart = new Date(sub.usagePeriodStart);
    const originalEnd = new Date(sub.usagePeriodEnd);
    timezoneCompany.settings.timeZone = 'Asia/Kolkata';
    await timezoneCompany.save();

    const stillCurrent = await service.ensureSubscription(timezoneCompany._id, new Date('2026-02-28T12:00:00.000Z'));
    expect(stillCurrent.timezone).toBe('America/Los_Angeles');
    expect(stillCurrent.usagePeriodStart.getTime()).toBe(originalStart.getTime());
    expect(stillCurrent.usagePeriodEnd.getTime()).toBe(originalEnd.getTime());

    const switched = await service.ensureSubscription(timezoneCompany._id, originalEnd);
    expect(switched.timezone).toBe('Asia/Kolkata');
    expect(switched.usagePeriodStart.getTime()).toBe(originalEnd.getTime());
    expect(switched.usagePeriodEnd.toISOString()).toBe('2026-03-31T18:30:00.000Z');
    const next = await service.ensureSubscription(timezoneCompany._id, switched.usagePeriodEnd);
    expect(next.usagePeriodStart.getTime()).toBe(switched.usagePeriodEnd.getTime());
    expect(next.usagePeriodEnd.toISOString()).toBe('2026-04-30T18:30:00.000Z');
  });
});
