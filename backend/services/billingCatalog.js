const { PLANS } = require('./subscriptionService');

const PLAN_CATALOG = Object.freeze({
  pilot: Object.freeze({ name: 'Pilot', amountPaise: 99900, currency: 'INR', interval: 'monthly', limits: PLANS.pilot, features: ['Core warehouse workflows', 'Inventory and order tracking'] }),
  team: Object.freeze({ name: 'Team', amountPaise: 299900, currency: 'INR', interval: 'monthly', limits: PLANS.team, features: ['Core warehouse workflows', 'Inventory and order tracking', 'Multi-warehouse operations'] }),
  business: Object.freeze({ name: 'Business', amountPaise: 699900, currency: 'INR', interval: 'monthly', limits: PLANS.business, features: ['Core warehouse workflows', 'Inventory and order tracking', 'Multi-warehouse operations', 'Expanded team and volume limits'] })
});

function publicPlanCatalog() {
  return Object.entries(PLAN_CATALOG).map(([id, plan]) => ({
    id, name: plan.name, amountPaise: plan.amountPaise,
    amountRupees: plan.amountPaise / 100, currency: plan.currency,
    interval: plan.interval, limits: { ...plan.limits }, features: [...plan.features]
  }));
}

module.exports = { PLAN_CATALOG, publicPlanCatalog };
