const mongoose = require('mongoose');

const BillingOrderSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'companies', required: true },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'subscriptions', required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
  requestKey: { type: String, required: true },
  receipt: { type: String, required: true },
  plan: { type: String, enum: ['pilot', 'team', 'business'], required: true },
  interval: { type: String, enum: ['monthly'], required: true, default: 'monthly' },
  amountPaise: { type: Number, required: true, min: 1 },
  currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
  status: { type: String, enum: ['creating', 'pending', 'captured', 'creation_failed', 'expired', 'failed'], required: true, default: 'creating' },
  activeCheckout: { type: Boolean, required: true, default: true },
  providerOrderId: { type: String, default: null },
  providerPaymentId: { type: String, default: null },
  checkoutSignatureVerifiedAt: { type: Date, default: null },
  capturedAt: { type: Date, default: null },
  paymentCapturedEventId: { type: String, default: null },
  expiresAt: { type: Date, required: true }
}, { timestamps: true });

BillingOrderSchema.index({ companyId: 1, requestKey: 1 }, { unique: true, name: 'company_checkout_request_once' });
BillingOrderSchema.index({ companyId: 1 }, { unique: true, partialFilterExpression: { activeCheckout: true }, name: 'one_open_checkout_per_company' });
BillingOrderSchema.index({ providerOrderId: 1 }, { unique: true, partialFilterExpression: { providerOrderId: { $type: 'string' } }, name: 'provider_order_once' });
BillingOrderSchema.index({ providerPaymentId: 1 }, { unique: true, partialFilterExpression: { providerPaymentId: { $type: 'string' } }, name: 'provider_payment_once' });
BillingOrderSchema.set('autoIndex', false);

module.exports = mongoose.model('billing_orders', BillingOrderSchema);
