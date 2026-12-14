const mongoose = require('mongoose');

const CouponCampaignSchema = new mongoose.Schema({
  campaign: { type: String, required: true, unique: true },
  redemptions: { type: Number, required: true, default: 0, min: 0 }
}, { timestamps: true });

module.exports = mongoose.model('coupon_campaigns', CouponCampaignSchema);
