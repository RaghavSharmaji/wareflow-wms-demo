const mongoose = require('mongoose');

const RazorpayWebhookEventSchema = new mongoose.Schema({
  provider: { type: String, enum: ['razorpay'], required: true, default: 'razorpay' },
  eventId: { type: String, required: true },
  event: { type: String, required: true },
  payloadSha256: { type: String, required: true },
  providerOrderId: { type: String, default: null },
  providerPaymentId: { type: String, default: null },
  decision: { type: String, enum: ['payment_activated', 'event_ignored', null], default: null },
  decisionReason: { type: String, default: null },
  receivedAt: { type: Date, required: true, default: Date.now },
  processingStatus: { type: String, enum: ['received', 'processed', 'ignored'], required: true, default: 'received' }
}, { timestamps: true });

RazorpayWebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true, name: 'razorpay_event_once' });
RazorpayWebhookEventSchema.set('autoIndex', false);

module.exports = mongoose.model('razorpay_webhook_events', RazorpayWebhookEventSchema);
