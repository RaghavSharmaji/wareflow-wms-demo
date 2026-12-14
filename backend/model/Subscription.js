const mongoose = require('mongoose');

const SubscriptionSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'companies', required: true, unique: true, index: true },
  plan: { type: String, enum: ['pilot', 'team', 'business'], required: true, default: 'pilot' },
  status: { type: String, enum: ['trialing', 'grace', 'active', 'past_due', 'canceled', 'read_only'], required: true, default: 'trialing', index: true },
  trialStartedAt: { type: Date, default: null },
  trialEndsAt: { type: Date, default: null },
  graceEndsAt: { type: Date, default: null },
  paidThroughAt: { type: Date, default: null },
  billingInterval: { type: String, enum: ['monthly', null], default: null },
  billingCurrency: { type: String, enum: ['INR', null], default: null },
  billingAmountPaise: { type: Number, min: 1, default: null },
  razorpayOrderId: { type: String, default: null },
  razorpayPaymentId: { type: String, default: null },
  couponRedemptionId: { type: mongoose.Schema.Types.ObjectId, default: null },
  cancelAtPeriodEnd: { type: Boolean, default: false },
  canceledAt: { type: Date, default: null },
  readOnlyUntil: { type: Date, default: null },
  timezone: { type: String, trim: true, default: 'Asia/Kolkata' },
  usagePeriodStart: { type: Date, default: null },
  usagePeriodEnd: { type: Date, default: null },
  revision: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

SubscriptionSchema.set('autoIndex', false);
module.exports = mongoose.model('subscriptions', SubscriptionSchema);
