const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { billingSummary, createCheckoutOrder, verifyCheckoutResponse } = require('../services/billingService');
const { redeemPrivateCoupon } = require('../services/privateCouponService');

const router = express.Router();

router.get('/summary', asyncHandler(async (req, res) => {
  const data = await billingSummary(req.tenant.companyId);
  return res.json({ success: true, data });
}));

router.post('/checkout', asyncHandler(async (req, res) => {
  const order = await createCheckoutOrder({
    companyId: req.tenant.companyId,
    actorId: req.auth.id,
    planId: req.body?.planId,
    requestKey: req.get('Idempotency-Key')
  });
  return res.status(201).json({ success: true, data: order });
}));

router.post('/verify-checkout', asyncHandler(async (req, res) => {
  const result = await verifyCheckoutResponse({
    companyId: req.tenant.companyId,
    orderId: req.body?.razorpay_order_id,
    paymentId: req.body?.razorpay_payment_id,
    signature: req.body?.razorpay_signature
  });
  return res.json({ success: true, data: result });
}));

router.post('/redeem-coupon', asyncHandler(async (req, res) => {
  const result = await redeemPrivateCoupon({ companyId: req.tenant.companyId, actorId: req.auth.id, submittedCode: req.body?.code });
  return res.json({ success: true, data: result });
}));

module.exports = router;
