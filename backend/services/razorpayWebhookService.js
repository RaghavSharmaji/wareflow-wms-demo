const crypto = require('crypto');
const RazorpayWebhookEvent = require('../model/RazorpayWebhookEvent');

function verifySignature(rawBody, signature, secret) {
  if (!Buffer.isBuffer(rawBody) || typeof signature !== 'string' || !/^[a-f\d]{64}$/i.test(signature)
    || typeof secret !== 'string' || secret.length === 0) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

async function acceptWebhook({ rawBody, signature, eventId, secret = process.env.RAZORPAY_WEBHOOK_SECRET }) {
  if (!secret) {
    const error = new Error('Webhook verification is not configured');
    error.status = 503;
    error.code = 'WEBHOOK_NOT_CONFIGURED';
    throw error;
  }
  if (!verifySignature(rawBody, signature, secret)) {
    const error = new Error('Invalid webhook signature');
    error.status = 401;
    error.code = 'INVALID_WEBHOOK_SIGNATURE';
    throw error;
  }
  if (typeof eventId !== 'string' || eventId.trim().length === 0 || eventId.length > 256) {
    const error = new Error('Missing or invalid Razorpay event ID');
    error.status = 400;
    error.code = 'INVALID_WEBHOOK_EVENT_ID';
    throw error;
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    const error = new Error('Malformed webhook JSON');
    error.status = 400;
    error.code = 'INVALID_WEBHOOK_PAYLOAD';
    throw error;
  }
  if (!payload || typeof payload.event !== 'string' || payload.event.length === 0 || payload.event.length > 128) {
    const error = new Error('Webhook event name is missing or invalid');
    error.status = 400;
    error.code = 'INVALID_WEBHOOK_PAYLOAD';
    throw error;
  }

  try {
    await RazorpayWebhookEvent.create({
      provider: 'razorpay',
      eventId: eventId.trim(),
      event: payload.event,
      payloadSha256: crypto.createHash('sha256').update(rawBody).digest('hex'),
      processingStatus: 'received'
    });
    return { duplicate: false };
  } catch (error) {
    if (error.code === 11000) return { duplicate: true };
    throw error;
  }
}

module.exports = { acceptWebhook, verifySignature };
