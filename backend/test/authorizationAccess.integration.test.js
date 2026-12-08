const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const integrationUri = process.env.WAREFLOW_AUTHORIZATION_TEST_URI;
const describeIfDisposableLocalReplica = integrationUri ? describe : describe.skip;

if (integrationUri) {
  const parsedUri = new URL(integrationUri);
  if (parsedUri.protocol !== 'mongodb:' || !['127.0.0.1', 'localhost', '::1'].includes(parsedUri.hostname)) {
    throw new Error('WAREFLOW_AUTHORIZATION_TEST_URI must connect to a local loopback MongoDB only.');
  }
  if (!parsedUri.pathname.includes('wareflow_authorization_test')) {
    throw new Error('WAREFLOW_AUTHORIZATION_TEST_URI database name must include wareflow_authorization_test.');
  }
}

process.env.SECRET_OR_KEY = process.env.SECRET_OR_KEY || 'local-authorization-integration-test-secret';
const app = require('../server');
const Company = require('../model/Company');
const CompanyMembership = require('../model/CompanyMembership');
const User = require('../model/User');
const Warehouse = require('../model/Warehouse');
const Item = require('../model/Item');
const Pallet = require('../model/Pallets');
const InventoryOperation = require('../model/InventoryOperation');
const PurchaseOrder = require('../model/PurchaseOrder');
const GoodsReceipt = require('../model/GoodsReceipt');

describeIfDisposableLocalReplica('persisted tenant authorization through real Express routes', () => {
  let fixtures;

  beforeAll(async () => {
    await mongoose.connect(integrationUri, { serverSelectionTimeoutMS: 5000 });
  });

  afterAll(async () => mongoose.disconnect());

  beforeEach(() => {
    fixtures = { companies: [], warehouses: [], users: [], memberships: [], items: [], pallets: [] };
  });

  afterEach(async () => {
    if (!fixtures) return;
    await Promise.all([
      Pallet.deleteMany({ _id: { $in: fixtures.pallets } }),
      Item.deleteMany({ _id: { $in: fixtures.items } }),
      CompanyMembership.deleteMany({ _id: { $in: fixtures.memberships } }),
      Warehouse.deleteMany({ _id: { $in: fixtures.warehouses } }),
      Company.deleteMany({ _id: { $in: fixtures.companies } }),
      User.deleteMany({ _id: { $in: fixtures.users } })
    ]);
  });

  async function setup() {
    const suffix = crypto.randomBytes(8).toString('hex');
    const companies = await Company.create([
      { name: `Fictional Alpha ${suffix}`, slug: `auth-alpha-${suffix}`, status: 'active' },
      { name: `Fictional Beta ${suffix}`, slug: `auth-beta-${suffix}`, status: 'active' }
    ]);
    fixtures.companies.push(...companies.map(row => row._id));

    const users = await User.create(Array.from({ length: 7 }, (_, index) => ({
      name: `Fictional Authorization User ${index}`,
      email: `authorization-${suffix}-${index}@example.test`,
      password: 'disposable-only-password', role: 'staff', accountStatus: 'active'
    })));
    fixtures.users.push(...users.map(row => row._id));

    const warehouses = await Warehouse.create([
      { ownerId: users[0]._id, companyId: companies[0]._id, name: 'Alpha Assigned', code: `AA${suffix.slice(-6)}` },
      { ownerId: users[0]._id, companyId: companies[0]._id, name: 'Alpha Unassigned', code: `AU${suffix.slice(-6)}` },
      { ownerId: users[6]._id, companyId: companies[1]._id, name: 'Beta Foreign', code: `BF${suffix.slice(-6)}` }
    ]);
    fixtures.warehouses.push(...warehouses.map(row => row._id));

    const roles = ['company_admin', 'warehouse_manager', 'inventory_manager', 'procurement_manager', 'warehouse_staff', 'auditor'];
    const memberships = await CompanyMembership.create(roles.map((role, index) => ({
      userId: users[index]._id, companyId: companies[0]._id, role, status: 'active',
      assignedWarehouseIds: [warehouses[0]._id]
    })));
    fixtures.memberships.push(...memberships.map(row => row._id));

    const items = await Item.create([
      { ownerId: users[0]._id, companyId: companies[0]._id, name: 'Alpha fictional item', size: 1, skuNumber: `ALPHA-${suffix}`, department: 'Test' },
      { ownerId: users[6]._id, companyId: companies[1]._id, name: 'Beta fictional item', size: 1, skuNumber: `BETA-${suffix}`, department: 'Test' },
      { ownerId: users[6]._id, companyId: null, name: 'Legacy fictional item', size: 1, skuNumber: `LEGACY-${suffix}`, department: 'Test' }
    ]);
    fixtures.items.push(...items.map(row => row._id));
    const pallets = await Pallet.create([
      { ownerId: users[0]._id, companyId: companies[0]._id, warehouseId: warehouses[0]._id, item: items[0]._id, size: 1, skuNumber: items[0].skuNumber, status: 'store', location: 'ALPHA-A1', cont: 7, contAvailable: 7 },
      { ownerId: users[0]._id, companyId: companies[0]._id, warehouseId: warehouses[1]._id, item: items[0]._id, size: 1, skuNumber: items[0].skuNumber, status: 'store', location: 'ALPHA-A2', cont: 5, contAvailable: 5 },
      { ownerId: users[6]._id, companyId: companies[1]._id, warehouseId: warehouses[2]._id, item: items[1]._id, size: 1, skuNumber: items[1].skuNumber, status: 'store', location: 'BETA-B1', cont: 11, contAvailable: 11 },
      { ownerId: users[6]._id, companyId: null, warehouseId: null, item: items[2]._id, size: 1, skuNumber: items[2].skuNumber, status: 'store', location: 'LEGACY-01', cont: 3, contAvailable: 3 }
    ]);
    fixtures.pallets.push(...pallets.map(row => row._id));
    return { suffix, companies, users, warehouses, roles, items, pallets };
  }

  function auth(user) {
    return `Bearer ${jwt.sign({ id: String(user._id), role: 'staff' }, process.env.SECRET_OR_KEY)}`;
  }

  function scoped(user, companyId, warehouseId) {
    let call = request(app).get('/api/inventory').set('Authorization', auth(user));
    if (companyId) call = call.set('X-Company-Id', String(companyId));
    if (warehouseId) call = call.set('X-Warehouse-Id', String(warehouseId));
    return call;
  }

  async function dataSnapshot() {
    const [pallets, items, memberships, purchaseOrders, receipts, operations] = await Promise.all([
      Pallet.find({ _id: { $in: fixtures.pallets } }).sort({ _id: 1 }).lean(),
      Item.find({ _id: { $in: fixtures.items } }).sort({ _id: 1 }).lean(),
      CompanyMembership.find({ _id: { $in: fixtures.memberships } }).sort({ _id: 1 }).lean(),
      PurchaseOrder.countDocuments({ companyId: { $in: fixtures.companies } }),
      GoodsReceipt.countDocuments({ companyId: { $in: fixtures.companies } }),
      InventoryOperation.countDocuments({ companyId: { $in: fixtures.companies } })
    ]);
    return { pallets, items, memberships, purchaseOrders, receipts, operations };
  }

  test('all seven role types read only their persisted company and assigned warehouse scope', async () => {
    const { companies, users, warehouses, roles, items } = await setup();
    const before = await dataSnapshot();
    for (let index = 0; index < roles.length; index += 1) {
      const response = await scoped(users[index], companies[0]._id, warehouses[0]._id);
      expect(response.status).toBe(200);
      expect(response.body.data).toEqual(expect.arrayContaining([
        expect.objectContaining({ _id: items[0].skuNumber, availableQuantity: 7 })
      ]));
      expect(response.body.data.map(row => row._id)).not.toContain(items[1].skuNumber);
      // Only a company admin can deliberately select the other warehouse in the same tenant.
      const unassigned = await scoped(users[index], companies[0]._id, warehouses[1]._id);
      if (roles[index] === 'company_admin') {
        expect(unassigned.status).toBe(200);
        expect(unassigned.body.data).toEqual(expect.arrayContaining([
          expect.objectContaining({ _id: items[0].skuNumber, availableQuantity: 5 })
        ]));
      } else {
        expect(unassigned.status).toBe(403);
        expect(unassigned.body.code).toBe('WAREHOUSE_ACCESS_DENIED');
      }
      expect(await dataSnapshot()).toEqual(before);
      const foreign = await scoped(users[index], companies[0]._id, warehouses[2]._id);
      if (roles[index] === 'company_admin') {
        expect(foreign.status).toBe(404);
        expect(foreign.body.code).toBe('WAREHOUSE_NOT_FOUND');
      } else {
        expect(foreign.status).toBe(403);
        expect(foreign.body.code).toBe('WAREHOUSE_ACCESS_DENIED');
      }
      expect(await dataSnapshot()).toEqual(before);
      const otherCompany = await scoped(users[index], companies[1]._id, warehouses[2]._id);
      expect(otherCompany.status).toBe(403);
      expect(otherCompany.body.code).toBe('COMPANY_MEMBERSHIP_REQUIRED');
      expect(await dataSnapshot()).toEqual(before);
    }

    // A legacy Staff account has no membership and stays inside its owner-only boundary.
    const legacy = await scoped(users[6], null, null);
    expect(legacy.status).toBe(200);
    expect(legacy.body.data.map(row => row._id)).toEqual([items[2].skuNumber]);
    expect(legacy.body.data.map(row => row._id)).not.toContain(items[1].skuNumber);
    expect((await scoped(users[6], companies[0]._id, warehouses[0]._id)).status).toBe(403);
  });

  test('real route permissions allow each role action and deny forbidden writes without changing records', async () => {
    const { companies, users, warehouses } = await setup();
    const before = await dataSnapshot();
    const expected = [
      { allowed: ['POST', '/api/inventory/adjust', {}], denied: ['POST', '/api/admin/users', {}] },
      { allowed: ['POST', '/api/inventory/adjust', {}], denied: ['POST', '/api/purchase-orders', {}] },
      { allowed: ['POST', '/api/inventory/adjust', {}], denied: ['POST', '/api/grns', {}] },
      { allowed: ['POST', '/api/purchase-orders', {}], denied: ['POST', '/api/inventory/adjust', {}] },
      { allowed: ['POST', '/api/grns', {}], denied: ['POST', '/api/inventory/adjust', {}] },
      { allowed: ['GET', '/api/inventory', null], denied: ['POST', '/api/inventory/adjust', {}] },
      { allowed: ['POST', '/api/products', {}], denied: ['POST', '/api/inventory/adjust', {}] }
    ];
    for (let index = 0; index < expected.length; index += 1) {
      const [method, path, body] = expected[index].allowed;
      const [deniedMethod, deniedPath, deniedBody] = expected[index].denied;
      const user = users[index];
      const make = (verb, url, payload) => {
        let call = request(app)[verb.toLowerCase()](url).set('Authorization', auth(user));
        if (index < 6) call = call.set('X-Company-Id', String(companies[0]._id)).set('X-Warehouse-Id', String(warehouses[0]._id));
        return payload ? call.send(payload) : call;
      };
      const allowed = await make(method, path, body);
      if (method === 'GET') expect(allowed.status).toBe(200);
      else expect([201, 400, 422]).toContain(allowed.status);

      const denied = await make(deniedMethod, deniedPath, deniedBody);
      expect(denied.status).toBe(403);
      if (denied.body.code) expect(denied.body.code).toMatch(/PERMISSION_REQUIRED|PLATFORM_ROLE_REQUIRED|PERMISSION_NOT_CONFIGURED/);
      expect(await dataSnapshot()).toEqual(before);
    }
  });
});
