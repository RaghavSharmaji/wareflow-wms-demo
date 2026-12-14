const mongoose = require('mongoose');

const CouponRedemptionSchema = new mongoose.Schema({
  campaign: { type: String, required: true },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'companies', required: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'subscriptions', required: true },
  plan: { type: String, enum: ['pilot', 'team', 'business'], required: true },
  redeemedAt: { type: Date, required: true }
}, { timestamps: true });
CouponRedemptionSchema.index({ campaign: 1, companyId: 1 }, { unique: true, name: 'coupon_company_once' });

module.exports = mongoose.model('coupon_redemptions', CouponRedemptionSchema);
