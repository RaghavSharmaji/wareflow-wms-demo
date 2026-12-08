const crypto = require('crypto');

jest.mock('../model/RazorpayWebhookEvent', () => ({ create: jest.fn() }));
const RazorpayWebhookEvent = require('../model/RazorpayWebhookEvent');
const { acceptWebhook, verifySignature } = require('../services/razorpayWebhookService');

const secret = 'unit-test-webhook-secret';
const rawBody = Buffer.from('{ "event" : "payment.captured" }');
const signature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

describe('Razorpay webhook service', () => {
  beforeEach(() => {
    RazorpayWebhookEvent.create.mockReset().mockResolvedValue({});
    process.env.RAZORPAY_WEBHOOK_SECRET = secret;
  });

  afterAll(() => { delete process.env.RAZORPAY_WEBHOOK_SECRET; });

  test('verifies HMAC SHA-256 on exact raw bytes', () => {
    expect(verifySignature(rawBody, signature, secret)).toBe(true);
    expect(verifySignature(Buffer.from('{"event":"payment.captured"}'), signature, secret)).toBe(false);
    expect(verifySignature(rawBody, 'bad-signature', secret)).toBe(false);
  });

  test('rejects absent secret, signature, malformed JSON and event ID without database writes', async () => {
    await expect(acceptWebhook({ rawBody, signature, eventId: 'evt-1', secret: '' })).rejects.toMatchObject({ status: 503 });
    await expect(acceptWebhook({ rawBody, signature: undefined, eventId: 'evt-1' })).rejects.toMatchObject({ status: 401 });
    const malformed = Buffer.from('{"event":');
    const malformedSignature = crypto.createHmac('sha256', secret).update(malformed).digest('hex');
    await expect(acceptWebhook({ rawBody: malformed, signature: malformedSignature, eventId: 'evt-2' })).rejects.toMatchObject({ status: 400 });
    await expect(acceptWebhook({ rawBody, signature, eventId: '' })).rejects.toMatchObject({ status: 400 });
    expect(RazorpayWebhookEvent.create).not.toHaveBeenCalled();
  });

  test('stores a verified event as received and treats a unique-key collision as a duplicate', async () => {
    await expect(acceptWebhook({ rawBody, signature, eventId: 'evt-3' })).resolves.toEqual({ duplicate: false });
    expect(RazorpayWebhookEvent.create).toHaveBeenCalledWith(expect.objectContaining({
      provider: 'razorpay', eventId: 'evt-3', event: 'payment.captured', processingStatus: 'received',
      payloadSha256: crypto.createHash('sha256').update(rawBody).digest('hex')
    }));
    const duplicate = Object.assign(new Error('duplicate'), { code: 11000 });
    RazorpayWebhookEvent.create.mockRejectedValueOnce(duplicate);
    await expect(acceptWebhook({ rawBody, signature, eventId: 'evt-3' })).resolves.toEqual({ duplicate: true });
  });
});
