const crypto = require('crypto');
const mongoose = require('mongoose');
const Company = require('../model/Company');
const AuditLog = require('../model/AuditLog');
const CouponRedemption = require('../model/CouponRedemption');
const CouponCampaign = require('../model/CouponCampaign');
const { PLAN_CATALOG } = require('./billingCatalog');
const { ensureSubscription } = require('./subscriptionService');

function couponConfig(env = process.env) {
  const { WAREFLOW_PRIVATE_COUPON_CODE: code, WAREFLOW_PRIVATE_COUPON_COMPANY_ID: companyId,
    WAREFLOW_PRIVATE_COUPON_ACCOUNT_ID: actorId, WAREFLOW_PRIVATE_COUPON_PLAN: plan,
    WAREFLOW_PRIVATE_COUPON_EXPIRES_AT: expiresAt, WAREFLOW_PRIVATE_COUPON_MAX_REDEMPTIONS: maxRaw,
    WAREFLOW_PRIVATE_COUPON_CAMPAIGN: campaign = 'private-company-upgrade' } = env;
  const max = Number(maxRaw);
  if (typeof code !== 'string' || code.length < 16 || !mongoose.Types.ObjectId.isValid(companyId)
    || !mongoose.Types.ObjectId.isValid(actorId) || !PLAN_CATALOG[plan]
    || !expiresAt || !Number.isFinite(Date.parse(expiresAt)) || !Number.isSafeInteger(max) || max < 1
    || typeof campaign !== 'string' || !/^[a-zA-Z0-9_-]{3,80}$/.test(campaign)) return null;
  return { code, companyId: String(companyId), actorId: String(actorId), plan,
    expiresAt: new Date(expiresAt), max, campaign };
}

function couponError(status, message, code) { return Object.assign(new Error(message), { status, code }); }

async function redeemPrivateCoupon({ companyId, actorId, submittedCode, now = new Date() }) {
  const config = couponConfig();
  // Compare a fixed length digest so a code is never returned in errors or logs.
  const actual = crypto.createHash('sha256').update(typeof submittedCode === 'string' ? submittedCode : '').digest();
  const expected = crypto.createHash('sha256').update(config?.code || crypto.randomBytes(32).toString('hex')).digest();
  const validSecret = crypto.timingSafeEqual(actual, expected);
  if (!config || !validSecret || String(companyId) !== config.companyId || String(actorId) !== config.actorId) {
    throw couponError(404, 'This coupon is invalid or unavailable.', 'COUPON_INVALID');
  }
  if (now >= config.expiresAt) throw couponError(410, 'This coupon has expired.', 'COUPON_EXPIRED');

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const company = await Company.findOne({ _id: config.companyId, status: 'active' }).session(session).lean();
      if (!company) throw couponError(404, 'This coupon is invalid or unavailable.', 'COUPON_INVALID');
      const subscription = await ensureSubscription(company, now, session);
      const existing = await CouponRedemption.findOne({ campaign: config.campaign, companyId: company._id }).session(session).lean();
      if (existing) throw couponError(409, 'This coupon has already been redeemed for this company.', 'COUPON_ALREADY_REDEEMED');
      const campaign = await CouponCampaign.findOneAndUpdate(
        { campaign: config.campaign, redemptions: { $lt: config.max } },
        { $inc: { redemptions: 1 } }, { upsert: true, new: true, setDefaultsOnInsert: true, session }
      );
      if (!campaign) throw couponError(409, 'This coupon has reached its redemption limit.', 'COUPON_USAGE_LIMIT');
      const [redemption] = await CouponRedemption.create([{
        campaign: config.campaign, companyId: company._id, actorId,
        subscriptionId: subscription._id, plan: config.plan, redeemedAt: now
      }], { session });
      subscription.plan = config.plan;
      subscription.status = 'active';
      subscription.paidThroughAt = null;
      subscription.billingInterval = null;
      subscription.billingCurrency = null;
      subscription.billingAmountPaise = null;
      subscription.razorpayOrderId = null;
      subscription.razorpayPaymentId = null;
      subscription.couponRedemptionId = redemption._id;
      subscription.graceEndsAt = null;
      subscription.cancelAtPeriodEnd = false;
      subscription.canceledAt = null;
      subscription.readOnlyUntil = null;
      subscription.revision += 1;
      await subscription.save({ session });
      await AuditLog.create([{
        actor: actorId, companyId: company._id, action: 'company.subscription.coupon-redeemed',
        details: { redemptionId: String(redemption._id), campaign: config.campaign, plan: config.plan }
      }], { session });
      result = { plan: config.plan, redemptionId: String(redemption._id) };
    });
  } catch (error) {
    if (error.code === 11000) throw couponError(409, 'This coupon has already been redeemed or reached its usage limit.', 'COUPON_ALREADY_REDEEMED');
    throw error;
  } finally { await session.endSession(); }
  return result;
}

module.exports = { couponConfig, redeemPrivateCoupon };
