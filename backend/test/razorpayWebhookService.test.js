const crypto = require('crypto');
const { verifySignature } = require('../services/razorpayWebhookService');

const secret = 'unit-test-webhook-secret';
const rawBody = Buffer.from('{ "event" : "payment.captured" }');
const signature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

describe('Razorpay webhook signature helper', () => {
  test('verifies HMAC SHA-256 on exact raw bytes', () => {
    expect(verifySignature(rawBody, signature, secret)).toBe(true);
    expect(verifySignature(Buffer.from('{"event":"payment.captured"}'), signature, secret)).toBe(false);
    expect(verifySignature(rawBody, 'bad-signature', secret)).toBe(false);
  });
});
