const Location = require('../model/Location');
const Warehouse = require('../model/Warehouse');
const createCrudRouter = require('./crudFactory');
const validators = require('../validators/records');
const { assertWithinLimit } = require('../services/subscriptionService');

module.exports = createCrudRouter({
  Model: Warehouse,
  transactionalCreate: true,
  transactionalUpdate: true,
  writeRoles: ['company_admin'],
  validate: validators.warehouse,
  beforeCreate: async (_, req, session) => {
    if (req.tenant?.companyId) await assertWithinLimit(req.tenant.companyId, 'warehouses', new Date(), session);
  },
  beforeUpdate: async (_, current, req, session) => {
    if (req.tenant?.companyId && current.active === false && req.body?.active === true) {
      await assertWithinLimit(req.tenant.companyId, 'warehouses', new Date(), session);
    }
  },
  beforeDelete: warehouse => Location.exists({ warehouse: warehouse._id })
});
