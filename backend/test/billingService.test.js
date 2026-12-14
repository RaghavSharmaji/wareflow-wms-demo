const crypto = require('crypto');
const { getTestConfig, isTestCheckoutConfigured, publicPlanCatalog, validCheckoutSignature, addBillingMonth } = require('../services/billingService');

describe('billing catalog and Test Mode guard', () => {
  test('exposes the approved monthly prices and draft entitlement caps', () => {
    expect(publicPlanCatalog()).toEqual([
      { id: 'pilot', name: 'Pilot', amountPaise: 99900, amountRupees: 999, currency: 'INR', interval: 'monthly', limits: { seats: 3, warehouses: 1, skus: 1000, orders: 500 }, features: ['Core warehouse workflows', 'Inventory and order tracking'] },
      { id: 'team', name: 'Team', amountPaise: 299900, amountRupees: 2999, currency: 'INR', interval: 'monthly', limits: { seats: 10, warehouses: 3, skus: 10000, orders: 5000 }, features: ['Core warehouse workflows', 'Inventory and order tracking', 'Multi-warehouse operations'] },
      { id: 'business', name: 'Business', amountPaise: 699900, amountRupees: 6999, currency: 'INR', interval: 'monthly', limits: { seats: 25, warehouses: 10, skus: 50000, orders: 25000 }, features: ['Core warehouse workflows', 'Inventory and order tracking', 'Multi-warehouse operations', 'Expanded team and volume limits'] }
    ]);
  });

  test('rejects live-mode identifiers and requires explicit sandbox configuration', () => {
    expect(isTestCheckoutConfigured({ RAZORPAY_MODE: 'test', RAZORPAY_KEY_ID: 'rzp_live_secret123', RAZORPAY_KEY_SECRET: 'secret-123' })).toBe(false);
    expect(isTestCheckoutConfigured({ RAZORPAY_MODE: 'live', RAZORPAY_KEY_ID: 'rzp_test_key123', RAZORPAY_KEY_SECRET: 'secret-123' })).toBe(false);
    expect(() => getTestConfig({ RAZORPAY_MODE: 'test', RAZORPAY_KEY_ID: 'rzp_test_key123', RAZORPAY_KEY_SECRET: 'secret-123' })).not.toThrow();
  });

  test('verifies the checkout response HMAC over order ID and payment ID', () => {
    const secret = 'sandbox-key-secret';
    const orderId = 'order_example123';
    const paymentId = 'pay_example123';
    const signature = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
    expect(validCheckoutSignature(orderId, paymentId, signature, secret)).toBe(true);
    expect(validCheckoutSignature(orderId, paymentId, '0'.repeat(64), secret)).toBe(false);
    expect(validCheckoutSignature(orderId, paymentId, signature, '')).toBe(false);
  });

  test('advances paid-through dates by one UTC calendar month and clamps month end', () => {
    expect(addBillingMonth(new Date('2026-01-31T12:15:30.000Z')).toISOString()).toBe('2026-02-28T12:15:30.000Z');
    expect(addBillingMonth(new Date('2028-01-31T12:15:30.000Z')).toISOString()).toBe('2028-02-29T12:15:30.000Z');
    expect(addBillingMonth(new Date('2026-12-31T12:15:30.000Z')).toISOString()).toBe('2027-01-31T12:15:30.000Z');
  });
});
