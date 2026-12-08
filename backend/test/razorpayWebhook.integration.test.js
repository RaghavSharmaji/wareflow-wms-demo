const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../server');

const integrationUri = process.env.WAREFLOW_RAZORPAY_WEBHOOK_TEST_URI;
const testDatabaseName = 'wareflow_razorpay_webhook_test';
const testReplicaSet = 'wareflowRazorpayWebhookTest';
const suite = integrationUri ? describe : describe.skip;
const webhookSecret = 'disposable-razorpay-webhook-test-secret';
const priorPaymentEnvironment = Object.fromEntries(['RAZORPAY_MODE', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET']
  .map(key => [key, process.env[key]]));

function assertDisposableTarget(uri) {
  const parsed = new URL(uri);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)
    || parsed.pathname !== `/${testDatabaseName}`
    || parsed.searchParams.get('replicaSet') !== testReplicaSet) {
    throw new Error(`Refusing webhook integration tests unless the URI targets loopback /${testDatabaseName} on replica set ${testReplicaSet}.`);
  }
}

function sign(rawBody) {
  return crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
}

function post(rawBody, eventId, signature = sign(rawBody)) {
  return request(app).post('/api/webhooks/razorpay')
    .set('Content-Type', 'application/json')
    .set('X-Razorpay-Signature', signature)
    .set('x-razorpay-event-id', eventId)
    .send(rawBody.toString('utf8'));
}

suite('Razorpay webhook intake (disposable replica set)', () => {
  let Company;
  let Subscription;
  let WebhookEvent;
  let subscription;

  beforeAll(async () => {
    assertDisposableTarget(integrationUri);
    Object.assign(process.env, {
      RAZORPAY_MODE: 'test', RAZORPAY_KEY_ID: 'rzp_test_webhookintegration123',
      RAZORPAY_KEY_SECRET: 'disposable-test-key-secret', RAZORPAY_WEBHOOK_SECRET: webhookSecret
    });
    await mongoose.connect(integrationUri, { serverSelectionTimeoutMS: 5000 });
    await mongoose.connection.dropDatabase();
    Company = require('../model/Company');
    Subscription = require('../model/Subscription');
    WebhookEvent = require('../model/RazorpayWebhookEvent');
    await Promise.all([Company.syncIndexes(), Subscription.syncIndexes(), WebhookEvent.syncIndexes()]);
    const company = await Company.create({ name: 'Webhook Fixture', slug: 'webhook-fixture', status: 'active' });
    [subscription] = await Subscription.create([{ companyId: company._id, plan: 'pilot', status: 'trialing' }]);
  }, 30000);

  afterAll(async () => {
    for (const [key, value] of Object.entries(priorPaymentEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }, 30000);

  test('rejects missing and invalid signatures before persisting an event', async () => {
    const rawBody = Buffer.from('{"event":"payment.captured"}');
    const missing = await request(app).post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json').set('x-razorpay-event-id', 'evt-missing').send(rawBody.toString('utf8'));
    expect(missing.status).toBe(401);
    expect((await post(rawBody, 'evt-invalid', '0'.repeat(64))).status).toBe(401);
    expect(await WebhookEvent.countDocuments()).toBe(0);
  });

  test('verifies exact raw bytes and rejects malformed signed JSON', async () => {
    const rawBody = Buffer.from('{ "event" : "payment.captured" }');
    expect((await post(rawBody, 'evt-raw-valid')).status).toBe(200);
    const body = Buffer.from('{"event":"payment.captured"}');
    expect((await post(body, 'evt-tampered', sign(rawBody))).status).toBe(401);
    const malformed = Buffer.from('{"event":');
    expect((await post(malformed, 'evt-malformed')).status).toBe(400);
    expect(await WebhookEvent.countDocuments()).toBe(1);
  });

  test('deduplicates concurrent deliveries and does not activate subscription access', async () => {
    const rawBody = Buffer.from('{"event":"subscription.activated"}');
    const responses = await Promise.all([
      post(rawBody, 'evt-duplicate'),
      post(rawBody, 'evt-duplicate')
    ]);
    expect(responses.map(response => response.status)).toEqual([200, 200]);
    expect(responses.map(response => response.body.duplicate).sort()).toEqual([false, true]);
    expect(await WebhookEvent.countDocuments({ eventId: 'evt-duplicate' })).toBe(1);
    const persisted = await Subscription.findById(subscription._id).lean();
    expect(persisted.status).toBe('trialing');
    expect(persisted.paidThroughAt).toBeNull();
  });
});
