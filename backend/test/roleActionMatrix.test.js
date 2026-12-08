const express = require('express');
const request = require('supertest');
const { requireCompanyPermission, requirePlatformRole } = require('../middleware/permissions');

const app = express();
app.use((req, res, next) => {
  const role = req.get('x-test-role');
  req.auth = { id: 'fictional-actor', role: 'staff' };
  req.tenant = role === 'legacy_staff'
    ? { legacyOwnerId: 'fictional-actor' }
    : { companyId: 'fictional-company', membershipRole: role };
  next();
});
app.get('/api/inventory', requireCompanyPermission('inventory.view'), (_req, res) => res.sendStatus(200));
app.post('/api/inventory/adjust', requireCompanyPermission('inventory.adjust'), (_req, res) => res.sendStatus(201));
app.post('/api/purchase-orders', requireCompanyPermission('purchaseOrders.create'), (_req, res) => res.sendStatus(201));
app.post('/api/grns', requireCompanyPermission('receiving.execute'), (_req, res) => res.sendStatus(201));
app.post('/api/products', requireCompanyPermission('products.create'), (_req, res) => res.sendStatus(201));
app.post('/api/platform/users', requirePlatformRole('super_admin'), (_req, res) => res.sendStatus(201));

const matrix = [
  ['Company Admin', 'company_admin', 'POST', '/api/inventory/adjust', 201, '/api/platform/users', 403],
  ['Warehouse Manager', 'warehouse_manager', 'POST', '/api/inventory/adjust', 201, '/api/purchase-orders', 403],
  ['Inventory Manager', 'inventory_manager', 'POST', '/api/inventory/adjust', 201, '/api/grns', 403],
  ['Procurement Manager', 'procurement_manager', 'POST', '/api/purchase-orders', 201, '/api/inventory/adjust', 403],
  ['Warehouse Staff', 'warehouse_staff', 'POST', '/api/grns', 201, '/api/inventory/adjust', 403],
  ['Legacy Staff', 'legacy_staff', 'POST', '/api/products', 201, '/api/inventory/adjust', 403],
  ['Auditor', 'auditor', 'GET', '/api/inventory', 200, '/api/inventory/adjust', 403]
];

describe('fictional role/action API authorization matrix', () => {
  test.each(matrix)('%s: allows the assigned action and denies a restricted action', async (_label, role, allowedMethod, allowedPath, allowedStatus, deniedPath, deniedStatus) => {
    const allowed = await request(app)[allowedMethod.toLowerCase()](allowedPath).set('x-test-role', role);
    expect(allowed.status).toBe(allowedStatus);
    const denied = await request(app).post(deniedPath).set('x-test-role', role);
    expect(denied.status).toBe(deniedStatus);
  });
});
