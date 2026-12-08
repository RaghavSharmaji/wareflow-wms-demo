const { assertCompanyWritable } = require('../services/subscriptionService');

module.exports = async function subscriptionAccess(req, res, next) {
  if (!req.tenant?.companyId || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  try {
    await assertCompanyWritable(req.tenant.companyId);
    return next();
  } catch (error) {
    return next(error);
  }
};
