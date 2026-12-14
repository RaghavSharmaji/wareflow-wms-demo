const mongoose = require('mongoose');
const Subscription = require('../model/Subscription');
const Company = require('../model/Company');
const CompanyMembership = require('../model/CompanyMembership');
const Warehouse = require('../model/Warehouse');
const Item = require('../model/Item');
const Order = require('../model/Order');
const BillingOrder = require('../model/BillingOrder');

const TRIAL_MS = 14 * 24 * 60 * 60 * 1000;
const GRACE_MS = 7 * 24 * 60 * 60 * 1000;
const CANCELED_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const PLANS = Object.freeze({
  pilot: Object.freeze({ seats: 3, warehouses: 1, skus: 1000, orders: 500 }),
  team: Object.freeze({ seats: 10, warehouses: 3, skus: 10000, orders: 5000 }),
  business: Object.freeze({ seats: 25, warehouses: 10, skus: 50000, orders: 25000 })
});
const ORDER_CANCELLED = ['cancelled', 'canceled'];

function nextStatus(subscription, now = new Date()) {
  let next = subscription.status;
  if (next === 'trialing' && subscription.trialEndsAt && now >= subscription.trialEndsAt) {
    next = subscription.graceEndsAt && now < subscription.graceEndsAt ? 'grace' : 'read_only';
  } else if (next === 'grace' && subscription.graceEndsAt && now >= subscription.graceEndsAt) next = 'read_only';
  else if (next === 'past_due' && subscription.graceEndsAt && now >= subscription.graceEndsAt) next = 'read_only';
  else if (next === 'active' && subscription.cancelAtPeriodEnd && subscription.paidThroughAt && now >= subscription.paidThroughAt) next = 'read_only';
  else if (next === 'active' && subscription.paidThroughAt && now >= subscription.paidThroughAt) {
    const graceEndsAt = new Date(subscription.paidThroughAt.getTime() + GRACE_MS);
    next = now < graceEndsAt ? 'past_due' : 'read_only';
  }
  return next;
}

function fail(status, message, code) {
  return Object.assign(new Error(message), { status, code });
}

function validTimezone(value) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date()); return value; }
  catch (_) { return 'Asia/Kolkata'; }
}

function localDateParts(date, timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
}

function localMidnightUtc(year, month, timezone) {
  // Iteratively reconcile a UTC timestamp with the requested local wall clock.
  let guess = Date.UTC(year, month - 1, 1);
  for (let i = 0; i < 3; i += 1) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(guess));
    const values = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
    const represented = Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute, values.second);
    guess += Date.UTC(year, month - 1, 1) - represented;
  }
  return new Date(guess);
}

function usagePeriod(now, timezone) {
  const zone = validTimezone(timezone || 'Asia/Kolkata');
  const { year, month } = localDateParts(now, zone);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return { timezone: zone, start: localMidnightUtc(year, month, zone), end: localMidnightUtc(nextYear, nextMonth, zone) };
}

function periodStartingAt(start, timezone) {
  const zone = validTimezone(timezone || 'Asia/Kolkata');
  const day = localDateParts(new Date(start.getTime() + 1), zone);
  let end = localMidnightUtc(day.year, day.month, zone);
  if (end <= start) {
    const year = day.month === 12 ? day.year + 1 : day.year;
    const month = day.month === 12 ? 1 : day.month + 1;
    end = localMidnightUtc(year, month, zone);
  }
  return { timezone: zone, start, end };
}

async function refreshUsagePeriod(subscription, company, now = new Date()) {
  if (!subscription.usagePeriodStart || !subscription.usagePeriodEnd) {
    const period = usagePeriod(now, company.settings?.timeZone || subscription.timezone);
    subscription.timezone = period.timezone;
    subscription.usagePeriodStart = period.start;
    subscription.usagePeriodEnd = period.end;
    subscription.revision += 1;
    await subscription.save();
    return period;
  }
  if (now < subscription.usagePeriodEnd) {
    return { timezone: subscription.timezone, start: subscription.usagePeriodStart, end: subscription.usagePeriodEnd };
  }

  const nextTimezone = validTimezone(company.settings?.timeZone || subscription.timezone);
  let next = periodStartingAt(subscription.usagePeriodEnd, nextTimezone);
  // Catch up if a tenant had no requests for several months.
  for (let periods = 0; now >= next.end && periods < 2400; periods += 1) {
    next = periodStartingAt(next.end, nextTimezone);
  }
  if (now >= next.end) throw fail(409, 'Subscription usage period could not be advanced safely.', 'USAGE_PERIOD_ADVANCE_FAILED');
  subscription.timezone = next.timezone;
  subscription.usagePeriodStart = next.start;
  subscription.usagePeriodEnd = next.end;
  subscription.revision += 1;
  await subscription.save();
  return next;
}

async function ensureSubscription(companyOrId, now = new Date(), session) {
  const company = typeof companyOrId === 'object' && companyOrId?._id && typeof companyOrId.status === 'string'
    ? companyOrId
    : await Company.findById(companyOrId).session(session || null).lean();
  if (!company || company.status !== 'active') throw fail(403, 'An active company is required to use a subscription.', 'COMPANY_UNAVAILABLE');
  let subscription = company.subscriptionId
    ? await Subscription.findById(company.subscriptionId).session(session || null)
    : await Subscription.findOne({ companyId: company._id }).session(session || null);
  if (!subscription) {
    if (!session) {
      const ownSession = await mongoose.startSession();
      try {
        await ownSession.withTransaction(async () => {
          subscription = await ensureSubscription(company, now, ownSession);
        });
      } finally { await ownSession.endSession(); }
      return subscription;
    }
    const timezone = validTimezone(company.settings?.timeZone || 'Asia/Kolkata');
    const start = now;
    const period = usagePeriod(start, timezone);
    const values = {
      companyId: company._id, plan: 'pilot', status: 'trialing', timezone,
      trialStartedAt: start, trialEndsAt: new Date(start.getTime() + TRIAL_MS),
      graceEndsAt: new Date(start.getTime() + TRIAL_MS + GRACE_MS),
      usagePeriodStart: period.start, usagePeriodEnd: period.end
    };
    try {
      if (session) [subscription] = await Subscription.create([values], { session });
      else subscription = await Subscription.create(values);
    } catch (error) {
      if (error.code !== 11000) throw error;
      subscription = await Subscription.findOne({ companyId: company._id }).session(session || null);
    }
  }
  if (String(company.subscriptionId || '') !== String(subscription._id)) {
    await Company.updateOne({ _id: company._id }, { $set: { subscriptionId: subscription._id } }, { session });
  }
  if (session) subscription.$session(session);
  await refreshUsagePeriod(subscription, company, now);
  return advanceState(subscription, now);
}

async function advanceState(subscription, now = new Date()) {
  let next = nextStatus(subscription, now);
  let needsSave = false;
  if (subscription.status === 'active' && next === 'past_due'
    && (!subscription.graceEndsAt || subscription.graceEndsAt.getTime() !== subscription.paidThroughAt.getTime() + GRACE_MS)) {
    subscription.graceEndsAt = new Date(subscription.paidThroughAt.getTime() + GRACE_MS);
    needsSave = true;
  }
  if (next === 'canceled') {
    subscription.canceledAt = subscription.canceledAt || now;
    subscription.readOnlyUntil = subscription.readOnlyUntil || new Date(subscription.canceledAt.getTime() + CANCELED_RETENTION_MS);
    next = 'read_only';
    needsSave = true;
  }
  if (next === 'read_only' && subscription.cancelAtPeriodEnd && subscription.paidThroughAt && now >= subscription.paidThroughAt) {
    subscription.canceledAt = subscription.canceledAt || subscription.paidThroughAt;
    subscription.readOnlyUntil = subscription.readOnlyUntil || new Date(subscription.canceledAt.getTime() + CANCELED_RETENTION_MS);
    needsSave = true;
  }
  if (subscription.status !== next || needsSave) {
    subscription.status = next;
    subscription.revision += 1;
    await subscription.save();
  }
  return subscription;
}

async function markPastDue(subscriptionId, now = new Date()) {
  const sub = await Subscription.findById(subscriptionId);
  if (!sub) throw fail(404, 'Subscription was not found.', 'SUBSCRIPTION_NOT_FOUND');
  if (sub.status !== 'active') throw fail(409, 'Only an active subscription can become past due.', 'SUBSCRIPTION_TRANSITION_INVALID');
  sub.status = 'past_due';
  sub.graceEndsAt = new Date(now.getTime() + GRACE_MS);
  sub.revision += 1;
  await sub.save();
  return sub;
}

async function requestCancellation(subscriptionId, now = new Date(), session) {
  const sub = await Subscription.findById(subscriptionId).session(session || null);
  if (!sub) throw fail(404, 'Subscription was not found.', 'SUBSCRIPTION_NOT_FOUND');
  if (sub.status !== 'active' || !sub.paidThroughAt || sub.paidThroughAt <= now) {
    throw fail(409, 'Only an active paid period can be scheduled for cancellation.', 'SUBSCRIPTION_TRANSITION_INVALID');
  }
  sub.cancelAtPeriodEnd = true;
  sub.revision += 1;
  await sub.save({ session });
  return sub;
}

async function getUsage(companyId, resource, now = new Date(), session) {
  const company = await Company.findById(companyId).select('_id settings').session(session || null).lean();
  const subscription = await Subscription.findOne({ companyId }).session(session || null).lean();
  const plan = PLANS[subscription?.plan || 'pilot'];
  const currentPeriod = subscription?.usagePeriodStart && subscription?.usagePeriodEnd
    && now >= subscription.usagePeriodStart && now < subscription.usagePeriodEnd;
  const timezone = validTimezone(currentPeriod
    ? subscription.timezone
    : company?.settings?.timeZone || subscription?.timezone || 'Asia/Kolkata');
  let used;
  if (resource === 'seats') used = await CompanyMembership.countDocuments({ companyId, status: 'active' }).session(session || null);
  else if (resource === 'warehouses') used = await Warehouse.countDocuments({ companyId, active: { $ne: false } }).session(session || null);
  else if (resource === 'skus') used = await Item.countDocuments({ companyId, archivedAt: null }).session(session || null);
  else if (resource === 'orders') {
    const period = currentPeriod
      ? { start: subscription.usagePeriodStart, end: subscription.usagePeriodEnd }
      : usagePeriod(now, timezone);
    used = await Order.countDocuments({
      companyId, date: { $gte: period.start, $lt: period.end }, status: { $nin: ORDER_CANCELLED }
    }).session(session || null);
  } else throw new TypeError(`Unknown subscription usage resource: ${resource}`);
  return { resource, used, limit: plan[resource], remaining: Math.max(plan[resource] - used, 0), timezone };
}

async function assertWithinLimit(companyId, resource, now = new Date(), session) {
  const subscription = await ensureSubscription(companyId, now, session);
  if (session) {
    const lock = await Company.updateOne({ _id: companyId }, { $inc: { subscriptionUsageRevision: 1 } }, { session });
    if (!lock || lock.matchedCount !== 1) throw fail(404, 'Company was not found.', 'COMPANY_NOT_FOUND');
  }
  const usage = await getUsage(companyId, resource, now, session);
  try { assertUnderLimit(usage, subscription.plan); }
  catch (error) {
    if (error.code === 'SUBSCRIPTION_LIMIT_REACHED') {
      const checkout = await BillingOrder.exists({ companyId, activeCheckout: true, status: 'pending', expiresAt: { $gt: now } }).session(session || null);
      error.details.checkoutInProgress = Boolean(checkout);
    }
    throw error;
  }
  return usage;
}

function assertUnderLimit(usage, plan = 'pilot') {
  if (usage.used < usage.limit) return;
  throw Object.assign(fail(403, `The ${usage.resource} limit for the ${plan} plan has been reached.`, 'SUBSCRIPTION_LIMIT_REACHED'), {
    details: { resource: usage.resource, used: usage.used, limit: usage.limit, plan }
  });
}

async function subscriptionSummary(companyId, now = new Date()) {
  const company = await Company.findById(companyId).select('_id status settings subscriptionId').lean();
  const subscription = await ensureSubscription(company, now);
  const period = { timezone: subscription.timezone, start: subscription.usagePeriodStart, end: subscription.usagePeriodEnd };
  const usage = {};
  for (const resource of ['seats', 'warehouses', 'skus', 'orders']) usage[resource] = await getUsage(companyId, resource, now);
  return {
    id: String(subscription._id), companyId: String(companyId), plan: subscription.plan,
    status: subscription.status, trialStartedAt: subscription.trialStartedAt,
    trialEndsAt: subscription.trialEndsAt, graceEndsAt: subscription.graceEndsAt,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd, paidThroughAt: subscription.paidThroughAt,
    readOnlyUntil: subscription.readOnlyUntil, timezone: period.timezone,
    usagePeriod: { start: period.start, end: period.end }, usage,
    payable: false, revision: subscription.revision
  };
}

async function assertCompanyWritable(companyId, now = new Date()) {
  const company = await Company.findById(companyId).select('_id status settings subscriptionId').lean();
  const subscription = await ensureSubscription(company, now);
  if (!['trialing', 'grace', 'past_due', 'active'].includes(subscription.status)) {
    throw fail(403, 'This company is read-only until its subscription is restored. Existing data remains available.', 'SUBSCRIPTION_READ_ONLY');
  }
  return subscription;
}

module.exports = {
  PLANS, usagePeriod, periodStartingAt, refreshUsagePeriod, ensureSubscription, advanceState, markPastDue, requestCancellation,
  getUsage, assertWithinLimit, subscriptionSummary, assertCompanyWritable, TRIAL_MS, GRACE_MS,
  CANCELED_RETENTION_MS, nextStatus, assertUnderLimit
};
