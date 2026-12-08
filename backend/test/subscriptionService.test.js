const {
  PLANS, usagePeriod, periodStartingAt, nextStatus, assertUnderLimit, TRIAL_MS, GRACE_MS, CANCELED_RETENTION_MS
} = require('../services/subscriptionService');

describe('subscription plan fixtures', () => {
  test('uses the provisional server-side entitlement caps', () => {
    expect(PLANS).toEqual({
      pilot: { seats: 3, warehouses: 1, skus: 1000, orders: 500 },
      team: { seats: 10, warehouses: 3, skus: 10000, orders: 5000 },
      business: { seats: 25, warehouses: 10, skus: 50000, orders: 25000 }
    });
  });

  test('sets monthly boundaries at local midnight in the company timezone', () => {
    const now = new Date('2026-02-15T12:00:00.000Z');
    const india = usagePeriod(now, 'Asia/Kolkata');
    expect(india.start.toISOString()).toBe('2026-01-31T18:30:00.000Z');
    expect(india.end.toISOString()).toBe('2026-02-28T18:30:00.000Z');
    const losAngeles = usagePeriod(now, 'America/Los_Angeles');
    expect(losAngeles.start.toISOString()).toBe('2026-02-01T08:00:00.000Z');
    expect(losAngeles.end.toISOString()).toBe('2026-03-01T08:00:00.000Z');
    expect(usagePeriod(new Date(india.end.getTime() - 1), 'Asia/Kolkata').start.toISOString()).toBe(india.start.toISOString());
    expect(usagePeriod(india.end, 'Asia/Kolkata').start.toISOString()).toBe(india.end.toISOString());
  });

  test('switches the timezone at the prior period boundary without a gap or overlap', () => {
    const oldEnd = new Date('2026-03-01T08:00:00.000Z'); // Los Angeles March boundary
    const transition = periodStartingAt(oldEnd, 'Asia/Kolkata');
    expect(transition.start.toISOString()).toBe(oldEnd.toISOString());
    expect(transition.end.toISOString()).toBe('2026-03-31T18:30:00.000Z');
    const next = periodStartingAt(transition.end, 'Asia/Kolkata');
    expect(next.start.toISOString()).toBe(transition.end.toISOString());
    expect(next.end.toISOString()).toBe('2026-04-30T18:30:00.000Z');
  });

  test('rolls trials and failed renewal through grace into read-only', () => {
    const start = new Date('2026-01-01T00:00:00.000Z');
    const trialEnd = new Date(start.getTime() + TRIAL_MS);
    const graceEnd = new Date(trialEnd.getTime() + GRACE_MS);
    const trial = { status: 'trialing', trialEndsAt: trialEnd, graceEndsAt: graceEnd };
    expect(nextStatus(trial, new Date(trialEnd.getTime() - 1))).toBe('trialing');
    expect(nextStatus(trial, trialEnd)).toBe('grace');
    expect(nextStatus({ ...trial, status: 'grace' }, graceEnd)).toBe('read_only');
    expect(nextStatus({ status: 'past_due', graceEndsAt: graceEnd }, graceEnd)).toBe('read_only');
  });

  test('cancellation preserves active access through paid-through and then switches to read-only', () => {
    const paidThroughAt = new Date('2026-03-01T00:00:00.000Z');
    const canceled = { status: 'active', cancelAtPeriodEnd: true, paidThroughAt };
    expect(nextStatus(canceled, new Date(paidThroughAt.getTime() - 1))).toBe('active');
    expect(nextStatus(canceled, paidThroughAt)).toBe('read_only');
    expect(CANCELED_RETENTION_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });

  test('monthly paid access enters renewal grace at expiry and then becomes read-only', () => {
    const paidThroughAt = new Date('2026-03-01T00:00:00.000Z');
    const graceEndsAt = new Date(paidThroughAt.getTime() + GRACE_MS);
    const paid = { status: 'active', cancelAtPeriodEnd: false, paidThroughAt };
    expect(nextStatus(paid, new Date(paidThroughAt.getTime() - 1))).toBe('active');
    expect(nextStatus(paid, paidThroughAt)).toBe('past_due');
    expect(nextStatus({ ...paid, status: 'past_due', graceEndsAt }, new Date(graceEndsAt.getTime() - 1))).toBe('past_due');
    expect(nextStatus({ ...paid, status: 'past_due', graceEndsAt }, graceEndsAt)).toBe('read_only');
  });

  test('blocks an operation at the cap and permits one below it', () => {
    try { assertUnderLimit({ resource: 'seats', used: 3, limit: 3 }, 'pilot'); throw new Error('expected limit error'); }
    catch (error) {
      expect(error.status).toBe(403);
      expect(error.code).toBe('SUBSCRIPTION_LIMIT_REACHED');
    }
    expect(() => assertUnderLimit({ resource: 'orders', used: 499, limit: 500 }, 'pilot')).not.toThrow();
  });
});
