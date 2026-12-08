const { PLANS } = require('./subscriptionService');

const PLAN_CATALOG = Object.freeze({
  pilot: Object.freeze({ name: 'Pilot', amountPaise: 99900, currency: 'INR', interval: 'monthly', limits: PLANS.pilot }),
  team: Object.freeze({ name: 'Team', amountPaise: 299900, currency: 'INR', interval: 'monthly', limits: PLANS.team }),
  business: Object.freeze({ name: 'Business', amountPaise: 699900, currency: 'INR', interval: 'monthly', limits: PLANS.business })
});

function publicPlanCatalog() {
  return Object.entries(PLAN_CATALOG).map(([id, plan]) => ({
    id, name: plan.name, amountPaise: plan.amountPaise,
    amountRupees: plan.amountPaise / 100, currency: plan.currency,
    interval: plan.interval, limits: { ...plan.limits }
  }));
}

module.exports = { PLAN_CATALOG, publicPlanCatalog };
