const mongoose = require('mongoose');

const AccountActionTokenSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  purpose: { type: String, enum: ['email_verification', 'password_reset'], required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true, index: true },
  expiresAt: { type: Date, required: true },
  consumedAt: { type: Date, default: null },
}, { timestamps: true });

AccountActionTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('account_action_tokens', AccountActionTokenSchema);
