const mongoose = require('mongoose');

const AuthActionThrottleSchema = new mongoose.Schema({
  keyHash: { type: String, required: true },
  windowStart: { type: Date, required: true },
  count: { type: Number, required: true, default: 0 },
  expiresAt: { type: Date, required: true }
}, { versionKey: false });

AuthActionThrottleSchema.index({ keyHash: 1, windowStart: 1 }, { unique: true });
AuthActionThrottleSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('auth_action_throttles', AuthActionThrottleSchema);
