const crypto = require('crypto');
const mongoose = require('mongoose');
const BillingOrder = require('../model/BillingOrder');
const Company = require('../model/Company');
const Subscription = require('../model/Subscription');
const { ensureSubscription, subscriptionSummary, GRACE_MS } = require('./subscriptionService');
const { PLAN_CATALOG, publicPlanCatalog } = require('./billingCatalog');

const RAZORPAY_ORDERS_URL = 'https://api.razorpay.com/v1/orders';
const CHECKOUT_TTL_MS = 15 * 60 * 1000;

function fail(status, message, code) {
  return Object.assign(new Error(message), { status, code });
}

function getTestConfig(env = process.env) {
  const keyId = env.RAZORPAY_KEY_ID;
  const keySecret = env.RAZORPAY_KEY_SECRET;
  if (env.RAZORPAY_MODE !== 'test' || typeof keyId !== 'string' || !/^rzp_test_[A-Za-z0-9]+$/.test(keyId)
    || typeof keySecret !== 'string' || keySecret.length < 8) {
    throw fail(503, 'Razorpay Test Mode checkout is not configured.', 'RAZORPAY_TEST_MODE_UNAVAILABLE');
  }
  return { keyId, keySecret };
}

function isTestCheckoutConfigured(env = process.env) {
  try { getTestConfig(env); return true; } catch (_) { return false; }
}

function publicOrder(order, keyId) {
  return {
    orderId: order.providerOrderId,
    receipt: order.receipt,
    plan: order.plan,
    amount: order.amountPaise,
    amountPaise: order.amountPaise,
    amountRupees: order.amountPaise / 100,
    currency: order.currency,
    interval: order.interval,
    keyId,
    expiresAt: order.expiresAt,
    taxNotice: 'Applicable GST is not calculated or included in this Test Mode amount.'
  };
}

function createOrderConflict(message = 'A checkout is already in progress for this company.') {
  return fail(409, message, 'CHECKOUT_ALREADY_IN_PROGRESS');
}

function addBillingMonth(date) {
  const year = date.getUTCFullYear();
  const nextMonthIndex = date.getUTCMonth() + 1;
  const targetYear = year + Math.floor(nextMonthIndex / 12);
  const targetMonth = nextMonthIndex % 12;
  const finalDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(
    targetYear, targetMonth, Math.min(date.getUTCDate(), finalDay),
    date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds()
  ));
}

async function expireAbandonedCheckouts(companyId, now) {
  await BillingOrder.updateMany({ companyId, activeCheckout: true, expiresAt: { $lte: now } }, {
    $set: { activeCheckout: false, status: 'expired' }
  });
}

async function createCheckoutOrder({ companyId, actorId, planId, requestKey, now = new Date() }) {
  const { keyId, keySecret } = getTestConfig();
  const plan = PLAN_CATALOG[planId];
  if (!plan) throw fail(400, 'Choose a valid WareFlow plan.', 'BILLING_PLAN_INVALID');
  if (typeof requestKey !== 'string' || !/^[A-Za-z0-9_-]{12,80}$/.test(requestKey)) {
    throw fail(400, 'A valid Idempotency-Key header is required.', 'IDEMPOTENCY_KEY_REQUIRED');
  }

  const company = await Company.findById(companyId).select('_id name status subscriptionId settings').lean();
  if (!company || company.status !== 'active') throw fail(403, 'An active company is required to check out.', 'COMPANY_UNAVAILABLE');
  const subscription = await ensureSubscription(company, now);
  const priorRequest = await BillingOrder.findOne({ companyId, requestKey });
  if (priorRequest) {
    if (priorRequest.plan !== planId) throw fail(409, 'This Idempotency-Key was already used for a different plan.', 'IDEMPOTENCY_KEY_REUSED');
    if (priorRequest.status === 'pending' && priorRequest.providerOrderId) return publicOrder(priorRequest, keyId);
    throw createOrderConflict('This checkout request has already been used. Start a new checkout if the prior order expired or failed.');
  }
  await expireAbandonedCheckouts(companyId, now);
  const existingCheckout = await BillingOrder.findOne({ companyId, activeCheckout: true });
  if (existingCheckout) throw createOrderConflict();

  const receipt = `wf_${crypto.randomUUID()}`;
  const expiresAt = new Date(now.getTime() + CHECKOUT_TTL_MS);
  let localOrder;
  try {
    [localOrder] = await BillingOrder.create([{
      companyId, subscriptionId: subscription._id, createdBy: actorId, requestKey, receipt,
      plan: planId, interval: 'monthly', amountPaise: plan.amountPaise, currency: 'INR',
      status: 'creating', activeCheckout: true, expiresAt
    }]);
  } catch (error) {
    if (error.code === 11000) {
      const sameKey = await BillingOrder.findOne({ companyId, requestKey });
      if (sameKey && sameKey.plan !== planId) throw fail(409, 'This Idempotency-Key was already used for a different plan.', 'IDEMPOTENCY_KEY_REUSED');
      if (sameKey?.status === 'pending' && sameKey.providerOrderId) return publicOrder(sameKey, keyId);
      throw createOrderConflict();
    }
    throw error;
  }

  let providerOrder;
  try {
    const response = await fetch(RAZORPAY_ORDERS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: plan.amountPaise,
        currency: 'INR',
        receipt,
        notes: { company_id: String(companyId), subscription_id: String(subscription._id), plan: planId, interval: 'monthly' }
      }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Razorpay order creation failed');
    providerOrder = await response.json();
    if (typeof providerOrder.id !== 'string' || !/^order_[A-Za-z0-9]+$/.test(providerOrder.id)
      || providerOrder.amount !== plan.amountPaise || providerOrder.currency !== 'INR'
      || (providerOrder.status && providerOrder.status !== 'created')) {
      throw new Error('Razorpay returned an unexpected order response');
    }
  } catch (_) {
    await BillingOrder.updateOne({ _id: localOrder._id, status: 'creating' }, {
      $set: { status: 'creation_failed', activeCheckout: false }
    });
    throw fail(502, 'Razorpay could not create the Test Mode order. Retry with a new checkout request.', 'RAZORPAY_ORDER_CREATE_FAILED');
  }

  const saved = await BillingOrder.findOneAndUpdate({ _id: localOrder._id, status: 'creating' }, {
    $set: { providerOrderId: providerOrder.id, status: 'pending' }
  }, { new: true });
  if (!saved) throw fail(503, 'The checkout order could not be stored safely.', 'BILLING_ORDER_PERSIST_FAILED');
  return publicOrder(saved, keyId);
}

function validCheckoutSignature(orderId, paymentId, signature, secret) {
  if (typeof orderId !== 'string' || typeof paymentId !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(paymentId)
    || typeof signature !== 'string' || !/^[a-f\d]{64}$/i.test(signature)
    || typeof secret !== 'string' || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

async function verifyCheckoutResponse({ companyId, orderId, paymentId, signature }) {
  const { keySecret } = getTestConfig();
  if (typeof orderId !== 'string' || !/^order_[A-Za-z0-9]+$/.test(orderId)
    || !validCheckoutSignature(orderId, paymentId, signature, keySecret)) {
    throw fail(401, 'The Razorpay checkout signature is invalid.', 'CHECKOUT_SIGNATURE_INVALID');
  }
  const order = await BillingOrder.findOne({ companyId, providerOrderId: orderId });
  if (!order) throw fail(404, 'This checkout order does not belong to the selected company.', 'BILLING_ORDER_NOT_FOUND');
  if (!['pending', 'captured'].includes(order.status)) throw createOrderConflict('This checkout order is no longer available.');
  if (order.status === 'captured' && order.providerPaymentId !== paymentId) {
    throw fail(409, 'The payment does not match the captured checkout order.', 'CHECKOUT_PAYMENT_MISMATCH');
  }
  order.checkoutSignatureVerifiedAt = order.checkoutSignatureVerifiedAt || new Date();
  await order.save();
  return { verified: true, accessStatus: order.status === 'captured' ? 'active' : 'awaiting_capture_webhook' };
}

async function billingSummary(companyId, now = new Date()) {
  const subscription = await subscriptionSummary(companyId, now);
  await expireAbandonedCheckouts(companyId, now);
  const config = (() => { try { return getTestConfig(); } catch (_) { return null; } })();
  const pending = config ? await BillingOrder.findOne({ companyId, activeCheckout: true, status: 'pending', expiresAt: { $gt: now } }).lean() : null;
  return {
    subscription: {
      ...subscription,
      payable: isTestCheckoutConfigured(),
      billingInterval: subscription.billingInterval || null,
      billingCurrency: subscription.billingCurrency || null,
      billingAmountPaise: subscription.billingAmountPaise || null,
      razorpayOrderId: subscription.razorpayOrderId || null
    },
    plans: publicPlanCatalog(),
    checkoutEnabled: Boolean(config),
    openCheckout: pending ? publicOrder(pending, config.keyId) : null,
    billingMode: 'test',
    taxNotice: 'Approved plan prices are before applicable GST. GST calculation and invoicing are not part of this Test Mode checkout.'
  };
}

module.exports = {
  RAZORPAY_ORDERS_URL, PLAN_CATALOG, publicPlanCatalog, getTestConfig, isTestCheckoutConfigured, addBillingMonth,
  createCheckoutOrder, validCheckoutSignature, verifyCheckoutResponse, billingSummary, GRACE_MS
};
