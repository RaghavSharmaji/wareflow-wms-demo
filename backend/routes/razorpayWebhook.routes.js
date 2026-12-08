const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { acceptWebhook } = require('../services/razorpayWebhookService');

const router = express.Router();

router.post('/', asyncHandler(async (req, res) => {
  const result = await acceptWebhook({
    rawBody: req.body,
    signature: req.get('X-Razorpay-Signature'),
    eventId: req.get('x-razorpay-event-id')
  });
  return res.status(200).json({
    success: true,
    received: true,
    duplicate: result.duplicate,
    processed: Boolean(result.processed),
    ...(result.ignored ? { ignored: true } : {})
  });
}));

module.exports = router;
