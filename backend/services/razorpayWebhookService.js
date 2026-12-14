const crypto = require('crypto');
const mongoose = require('mongoose');
const BillingOrder = require('../model/BillingOrder');
const Subscription = require('../model/Subscription');
const RazorpayWebhookEvent = require('../model/RazorpayWebhookEvent');
const { getTestConfig, addBillingMonth } = require('./billingService');

function verifySignature(rawBody, signature, secret) {
  if (!Buffer.isBuffer(rawBody) || typeof signature !== 'string' || !/^[a-f\d]{64}$/i.test(signature)
    || typeof secret !== 'string' || secret.length === 0) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

async function acceptWebhook({ rawBody, signature, eventId, secret = process.env.RAZORPAY_WEBHOOK_SECRET }) {
  getTestConfig();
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

  const payment = payload.payload?.payment?.entity || null;
  const providerOrderId = typeof payment?.order_id === 'string' ? payment.order_id : null;
  const providerPaymentId = typeof payment?.id === 'string' ? payment.id : null;
  const session = await mongoose.startSession();
  let outcome = { duplicate: false, processed: false };
  try {
    await session.withTransaction(async () => {
      const existing = await RazorpayWebhookEvent.findOne({ provider: 'razorpay', eventId: eventId.trim() }).session(session).lean();
      if (existing) {
        outcome = { duplicate: true, processed: existing.processingStatus === 'processed' };
        return;
      }
      const [eventRecord] = await RazorpayWebhookEvent.create([{
        provider: 'razorpay',
        eventId: eventId.trim(),
        event: payload.event,
        payloadSha256: crypto.createHash('sha256').update(rawBody).digest('hex'),
        providerOrderId,
        providerPaymentId,
        processingStatus: 'received'
      }], { session });

      const ignore = (reason) => {
        eventRecord.processingStatus = 'ignored';
        eventRecord.decision = 'event_ignored';
        eventRecord.decisionReason = reason;
        outcome = { duplicate: false, processed: false, ignored: true };
      };

      if (payload.event === 'payment.failed' && /^order_[A-Za-z0-9]+$/.test(providerOrderId || '')) {
        const failed = await BillingOrder.findOneAndUpdate({ providerOrderId, status: 'pending' }, {
          $set: { status: 'failed', activeCheckout: false }
        }, { new: true, session });
        if (!failed) ignore('failed_payment_order_not_pending');
        else {
          eventRecord.processingStatus = 'processed';
          eventRecord.decision = 'payment_failed';
          eventRecord.decisionReason = null;
          outcome = { duplicate: false, processed: true, failed: true };
        }
      } else if (payload.event !== 'payment.captured') {
        ignore('unhandled_event_type');
      } else if (!payment || !/^pay_[A-Za-z0-9]+$/.test(providerPaymentId || '')
        || !/^order_[A-Za-z0-9]+$/.test(providerOrderId || '')
        || payment.status !== 'captured' || !Number.isSafeInteger(payment.amount)
        || typeof payment.currency !== 'string') {
        ignore('captured_payment_details_invalid');
      } else {
        const order = await BillingOrder.findOne({ providerOrderId }).session(session);
        if (!order) {
          ignore('local_checkout_order_not_found');
        } else if (order.status === 'captured') {
          ignore('checkout_order_already_captured');
        } else if (!['pending', 'expired', 'failed'].includes(order.status)
          || payment.amount !== order.amountPaise || payment.currency !== order.currency) {
          ignore('checkout_amount_currency_or_status_mismatch');
        } else {
          const subscription = await Subscription.findOne({ _id: order.subscriptionId, companyId: order.companyId }).session(session);
          if (!subscription) throw Object.assign(new Error('Subscription for captured checkout order was not found'), { code: 'BILLING_SUBSCRIPTION_NOT_FOUND' });
          const now = new Date();
          const paidStart = subscription.status === 'active' && subscription.paidThroughAt > now
            ? subscription.paidThroughAt : now;
          const changedOrder = await BillingOrder.updateOne({ _id: order._id, status: { $in: ['pending', 'expired', 'failed'] } }, {
            $set: {
              status: 'captured', activeCheckout: false, providerPaymentId,
              capturedAt: now, paymentCapturedEventId: eventId.trim()
            }
          }, { session });
          if (!changedOrder || changedOrder.modifiedCount !== 1) {
            ignore('checkout_order_changed_concurrently');
          } else {
            subscription.plan = order.plan;
            subscription.status = 'active';
            subscription.paidThroughAt = addBillingMonth(paidStart);
            subscription.billingInterval = 'monthly';
            subscription.billingCurrency = order.currency;
            subscription.billingAmountPaise = order.amountPaise;
            subscription.razorpayOrderId = providerOrderId;
            subscription.razorpayPaymentId = providerPaymentId;
            subscription.graceEndsAt = null;
            subscription.cancelAtPeriodEnd = false;
            subscription.canceledAt = null;
            subscription.readOnlyUntil = null;
            subscription.revision += 1;
            await subscription.save({ session });
            eventRecord.processingStatus = 'processed';
            eventRecord.decision = 'payment_activated';
            eventRecord.decisionReason = null;
            outcome = { duplicate: false, processed: true };
          }
        }
      }
      await eventRecord.save({ session });
    });
  } catch (error) {
    if (error.code === 11000) {
      const existing = await RazorpayWebhookEvent.findOne({ provider: 'razorpay', eventId: eventId.trim() }).lean();
      if (existing) return { duplicate: true, processed: existing.processingStatus === 'processed' };
    }
    throw error;
  } finally {
    await session.endSession();
  }
  return outcome;
}

module.exports = { acceptWebhook, verifySignature };
