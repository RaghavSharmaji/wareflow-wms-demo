const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const integrationUri = process.env.WAREFLOW_BILLING_TEST_URI;
const testDatabaseName = 'wareflow_billing_test';
const testReplicaSet = 'wareflowBillingTest';
const suite = integrationUri ? describe : describe.skip;
const testKeyId = 'rzp_test_wareflowfixture123';
const testKeySecret = 'disposable-razorpay-test-key-secret';
const testWebhookSecret = 'disposable-razorpay-test-webhook-secret';
const oldEnvironment = {};
const envKeys = ['SECRET_OR_KEY', 'RAZORPAY_MODE', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'];
envKeys.forEach(key => { oldEnvironment[key] = process.env[key]; });
process.env.SECRET_OR_KEY = 'wareflow-billing-integration-test-secret';

function assertDisposableTarget(uri) {
  const parsed = new URL(uri);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)
    || parsed.pathname !== `/${testDatabaseName}`
    || parsed.searchParams.get('replicaSet') !== testReplicaSet) {
    throw new Error(`Refusing billing integration tests unless the URI targets loopback /${testDatabaseName} on replica set ${testReplicaSet}.`);
  }
}

function authHeader(user) {
  return `Bearer ${jwt.sign({ id: String(user._id), role: 'staff' }, process.env.SECRET_OR_KEY)}`;
}

function checkoutSignature(orderId, paymentId) {
  return crypto.createHmac('sha256', testKeySecret).update(`${orderId}|${paymentId}`).digest('hex');
}

function webhookSignature(body) {
  return crypto.createHmac('sha256', testWebhookSecret).update(body).digest('hex');
}

function postWebhook(body, eventId) {
  const raw = JSON.stringify(body);
  return request(app).post('/api/webhooks/razorpay')
    .set('Content-Type', 'application/json')
    .set('X-Razorpay-Signature', webhookSignature(Buffer.from(raw)))
    .set('x-razorpay-event-id', eventId)
    .send(raw);
}

let app;
suite('Razorpay Test Mode checkout and captured-event processing (disposable replica set)', () => {
  let Company;
  let CompanyMembership;
  let User;
  let Subscription;
  let BillingOrder;
  let WebhookEvent;
  let company;
  let user;
  let token;
  let gatewayFetch;

  beforeAll(async () => {
    assertDisposableTarget(integrationUri);
    Object.assign(process.env, {
      RAZORPAY_MODE: 'test', RAZORPAY_KEY_ID: testKeyId,
      RAZORPAY_KEY_SECRET: testKeySecret, RAZORPAY_WEBHOOK_SECRET: testWebhookSecret
    });
    app = require('../server');
    await mongoose.connect(integrationUri, { serverSelectionTimeoutMS: 5000 });
    await mongoose.connection.dropDatabase();
    Company = require('../model/Company');
    CompanyMembership = require('../model/CompanyMembership');
    User = require('../model/User');
    Subscription = require('../model/Subscription');
    BillingOrder = require('../model/BillingOrder');
    WebhookEvent = require('../model/RazorpayWebhookEvent');
    await Promise.all([
      Company.syncIndexes(), CompanyMembership.syncIndexes(), User.syncIndexes(),
      Subscription.syncIndexes(), BillingOrder.syncIndexes(), WebhookEvent.syncIndexes()
    ]);
  }, 30000);

  beforeEach(() => {
    Object.assign(process.env, {
      RAZORPAY_MODE: 'test', RAZORPAY_KEY_ID: testKeyId,
      RAZORPAY_KEY_SECRET: testKeySecret, RAZORPAY_WEBHOOK_SECRET: testWebhookSecret
    });
  });

  afterEach(() => {
    if (gatewayFetch) { global.fetch = gatewayFetch; gatewayFetch = null; }
  });

  afterAll(async () => {
    if (gatewayFetch) global.fetch = gatewayFetch;
    for (const key of envKeys) {
      if (oldEnvironment[key] === undefined) delete process.env[key];
      else process.env[key] = oldEnvironment[key];
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }, 30000);

  async function createFixture(label) {
    const suffix = crypto.randomBytes(6).toString('hex');
    company = await Company.create({ name: `Billing ${label} ${suffix}`, slug: `billing-${label}-${suffix}`, status: 'active' });
    user = await User.create({ name: 'Billing Test Admin', email: `billing-${suffix}@example.test`, password: 'test-password-hash', role: 'staff', accountStatus: 'active' });
    await CompanyMembership.create({ companyId: company._id, userId: user._id, role: 'company_admin', status: 'active' });
    await require('../services/subscriptionService').ensureSubscription(company);
    token = authHeader(user);
    return { company, user, token };
  }

  async function mockProviderOrder(planId, orderId = `order_fixture${crypto.randomBytes(4).toString('hex')}`) {
    const planAmounts = { pilot: 99900, team: 299900, business: 699900 };
    gatewayFetch = global.fetch;
    global.fetch = jest.fn(async (url, options) => {
      expect(url).toBe('https://api.razorpay.com/v1/orders');
      expect(options.method).toBe('POST');
      expect(options.headers.Authorization).toBe(`Basic ${Buffer.from(`${testKeyId}:${testKeySecret}`).toString('base64')}`);
      const sent = JSON.parse(options.body);
      expect(sent).toMatchObject({ amount: planAmounts[planId], currency: 'INR' });
      return { ok: true, json: async () => ({ id: orderId, amount: sent.amount, currency: sent.currency, status: 'created' }) };
    });
    return orderId;
  }

  test('serves the approved monthly INR catalog and keeps checkout unavailable without Test Mode keys', async () => {
    await createFixture('catalog');
    delete process.env.RAZORPAY_MODE;
    const summary = await request(app).get('/api/billing/summary').set('Authorization', token).set('X-Company-Id', String(company._id));
    expect(summary.status).toBe(200);
    expect(summary.body.data.plans.map(({ id, amountRupees, interval }) => ({ id, amountRupees, interval }))).toEqual([
      { id: 'pilot', amountRupees: 999, interval: 'monthly' },
      { id: 'team', amountRupees: 2999, interval: 'monthly' },
      { id: 'business', amountRupees: 6999, interval: 'monthly' }
    ]);
    expect(summary.body.data.checkoutEnabled).toBe(false);
    expect(summary.body.data.taxNotice).toMatch(/before applicable GST/i);
    const disabled = await request(app).post('/api/billing/checkout')
      .set('Authorization', token).set('X-Company-Id', String(company._id)).set('Idempotency-Key', 'billing-disabled-key-01')
      .send({ planId: 'pilot', amountPaise: 1 });
    expect(disabled.status).toBe(503);
    expect(await BillingOrder.countDocuments({ companyId: company._id })).toBe(0);
  });

  test('creates only server-priced Test Mode orders and reuses an idempotent checkout request', async () => {
    await createFixture('orders');
    const orderId = await mockProviderOrder('team');
    const makeRequest = () => request(app).post('/api/billing/checkout')
      .set('Authorization', token).set('X-Company-Id', String(company._id)).set('Idempotency-Key', 'billing-team-request-001')
      .send({ planId: 'team', amountPaise: 1, currency: 'USD' });
    const first = await makeRequest();
    const retry = await makeRequest();
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({ orderId, amount: 299900, amountRupees: 2999, currency: 'INR', interval: 'monthly', keyId: testKeyId });
    expect(first.body.data.taxNotice).toMatch(/GST is not calculated or included/i);
    expect(retry.body.data.orderId).toBe(orderId);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(await BillingOrder.countDocuments({ companyId: company._id, activeCheckout: true })).toBe(1);
  });

  test('checkout signature verification never activates access before a captured webhook', async () => {
    await createFixture('callback');
    const orderId = await mockProviderOrder('pilot');
    const created = await request(app).post('/api/billing/checkout')
      .set('Authorization', token).set('X-Company-Id', String(company._id)).set('Idempotency-Key', 'billing-callback-request-01')
      .send({ planId: 'pilot' });
    expect(created.status).toBe(201);
    const paymentId = `pay_fixture${crypto.randomBytes(4).toString('hex')}`;
    const invalid = await request(app).post('/api/billing/verify-checkout')
      .set('Authorization', token).set('X-Company-Id', String(company._id))
      .send({ razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: '0'.repeat(64) });
    expect(invalid.status).toBe(401);
    const valid = await request(app).post('/api/billing/verify-checkout')
      .set('Authorization', token).set('X-Company-Id', String(company._id))
      .send({ razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: checkoutSignature(orderId, paymentId) });
    expect(valid.status).toBe(200);
    expect(valid.body.data).toMatchObject({ verified: true, accessStatus: 'awaiting_capture_webhook' });
    const subscription = await Subscription.findOne({ companyId: company._id }).lean();
    expect(subscription.status).toBe('trialing');
    expect(subscription.paidThroughAt).toBeNull();
  });

  test('activates once after signed payment.captured event; duplicate receipt does not extend access twice', async () => {
    await createFixture('webhook');
    const orderId = await mockProviderOrder('business');
    const created = await request(app).post('/api/billing/checkout')
      .set('Authorization', token).set('X-Company-Id', String(company._id)).set('Idempotency-Key', 'billing-webhook-request-01')
      .send({ planId: 'business' });
    expect(created.status).toBe(201);
    const paymentId = `pay_fixture${crypto.randomBytes(4).toString('hex')}`;
    const paymentEvent = {
      event: 'payment.captured',
      payload: { payment: { entity: { id: paymentId, order_id: orderId, status: 'captured', amount: 699900, currency: 'INR' } } }
    };
    const [first, retry] = await Promise.all([
      postWebhook(paymentEvent, 'evt-billing-captured-001'),
      postWebhook(paymentEvent, 'evt-billing-captured-001')
    ]);
    if (first.status !== 200 || retry.status !== 200) throw new Error(`Webhook responses: ${JSON.stringify([first.status, first.body, retry.status, retry.body])}`);
    expect(first.body.processed).toBe(true);
    expect(retry.body.processed).toBe(true);
    expect([first.body, retry.body].filter(body => body.duplicate)).toHaveLength(1);
    expect(await WebhookEvent.countDocuments({ eventId: 'evt-billing-captured-001' })).toBe(1);
    const subscription = await Subscription.findOne({ companyId: company._id }).lean();
    expect(subscription).toMatchObject({ status: 'active', plan: 'business', billingInterval: 'monthly', billingCurrency: 'INR', billingAmountPaise: 699900, razorpayOrderId: orderId, razorpayPaymentId: paymentId });
    expect(subscription.paidThroughAt.getTime()).toBeGreaterThan(Date.now());
    const throughOnce = subscription.paidThroughAt;
    const storedOrder = await BillingOrder.findOne({ providerOrderId: orderId }).lean();
    expect(storedOrder).toMatchObject({ status: 'captured', activeCheckout: false, providerPaymentId: paymentId, paymentCapturedEventId: 'evt-billing-captured-001' });
    const repeated = await postWebhook(paymentEvent, 'evt-billing-captured-001');
    expect(repeated.body.duplicate).toBe(true);
    expect((await Subscription.findOne({ companyId: company._id }).lean()).paidThroughAt.getTime()).toBe(throughOnce.getTime());
  });

  test('ignores authorized, wrong-amount, and unknown-order events without changing subscription access', async () => {
    await createFixture('ignored');
    const orderId = await mockProviderOrder('team');
    const created = await request(app).post('/api/billing/checkout')
      .set('Authorization', token).set('X-Company-Id', String(company._id)).set('Idempotency-Key', 'billing-ignored-request-001')
      .send({ planId: 'team' });
    expect(created.status).toBe(201);
    const authorized = await postWebhook({
      event: 'payment.authorized', payload: { payment: { entity: { id: 'pay_authorized1', order_id: orderId, status: 'authorized', amount: 299900, currency: 'INR' } } }
    }, 'evt-billing-authorized-001');
    const wrongAmount = await postWebhook({
      event: 'payment.captured', payload: { payment: { entity: { id: 'pay_wrongamount1', order_id: orderId, status: 'captured', amount: 299800, currency: 'INR' } } }
    }, 'evt-billing-wrong-amount-001');
    const unknownOrder = await postWebhook({
      event: 'payment.captured', payload: { payment: { entity: { id: 'pay_unknownorder1', order_id: 'order_unknown1', status: 'captured', amount: 299900, currency: 'INR' } } }
    }, 'evt-billing-unknown-order-001');
    if ([authorized, wrongAmount, unknownOrder].some(response => response.status !== 200)) {
      throw new Error(`Ignored webhook responses: ${JSON.stringify([authorized.status, authorized.body, wrongAmount.status, wrongAmount.body, unknownOrder.status, unknownOrder.body])}`);
    }
    expect([authorized.body.ignored, wrongAmount.body.ignored, unknownOrder.body.ignored]).toEqual([true, true, true]);
    expect((await Subscription.findOne({ companyId: company._id }).lean()).status).toBe('trialing');
  });
});
