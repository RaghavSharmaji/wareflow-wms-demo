const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');

const integrationUri = process.env.WAREFLOW_INVENTORY_REPORT_TEST_URI;
const describeIfLocalReplica = integrationUri ? describe : describe.skip;
if (integrationUri) {
  const parsedUri = new URL(integrationUri);
  if (parsedUri.protocol !== 'mongodb:' || !['127.0.0.1', 'localhost', '::1'].includes(parsedUri.hostname)) {
    throw new Error('WAREFLOW_INVENTORY_REPORT_TEST_URI must connect to a local loopback MongoDB only.');
  }
  if (!parsedUri.pathname.includes('wareflow_inventory_report_test')) {
    throw new Error('WAREFLOW_INVENTORY_REPORT_TEST_URI database name must include wareflow_inventory_report_test.');
  }
}

process.env.SECRET_OR_KEY = process.env.SECRET_OR_KEY || 'local-inventory-report-integration-test-secret';
const app = require('../server');
const Company = require('../model/Company');
const CompanyMembership = require('../model/CompanyMembership');
const AuditLog = require('../model/AuditLog');
const GoodsReceipt = require('../model/GoodsReceipt');
const Customer = require('../model/Customer');
const Item = require('../model/Item');
const InventoryOperation = require('../model/InventoryOperation');
const Order = require('../model/Order');
const Pallet = require('../model/Pallets');
const Shipment = require('../model/Shipment');
const User = require('../model/User');
const Warehouse = require('../model/Warehouse');

describeIfLocalReplica('tenant scoped inventory and movement reporting on disposable local replica set', () => {
  let fixture;
  let token;
  let headers;

  beforeAll(async () => {
    await mongoose.connect(integrationUri, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([User.init(), CompanyMembership.init(), Item.init(), Pallet.init(), Warehouse.init()]);
  });
  afterAll(async () => mongoose.disconnect());

  beforeEach(async () => {
    const suffix = new mongoose.Types.ObjectId().toString();
    const owner = await User.create({ name: 'Fictional Inventory Reporter', email: `inventory-${suffix}@example.test`, password: 'fake-only-password', role: 'staff' });
    const company = await Company.create({ name: `Fictional Inventory ${suffix}`, slug: `fictional-inventory-${suffix}`, status: 'active' });
    const warehouse = await Warehouse.create({ ownerId: owner._id, companyId: company._id, name: 'Fictional Test Warehouse', code: `IT-${suffix.slice(-8)}` });
    const membership = await CompanyMembership.create({
      userId: owner._id, companyId: company._id, role: 'company_admin', status: 'active', assignedWarehouseIds: [warehouse._id]
    });
    const item = await Item.create({ ownerId: owner._id, companyId: company._id, name: 'Fictional Smoke Widget', size: 1, skuNumber: `SMOKE-${suffix}`, department: 'Fictional Goods', reorderLevel: 2 });
    const receivedAt = new Date();
    const receiptId = new mongoose.Types.ObjectId();
    const movement = (type, quantity, delta, stockBefore, stockAfter) => ({
      type, quantity, delta, stockBefore, stockAfter, referenceType: 'goods_receipt', referenceId: receiptId,
      reason: `Fictional ${type}`, responsibleUser: owner._id,
      createdAt: new Date(receivedAt.getTime() + ({ receipt: 0, quarantine: 1, putaway: 2, 'stock-in': 3 }[type]))
    });
    const damagedPallet = await Pallet.create({
      ownerId: owner._id, companyId: company._id, warehouseId: warehouse._id, item: item._id,
      size: 1, skuNumber: item.skuNumber, status: 'damaged', location: 'SMOKE-RECEIVING', cont: 1,
      contAvailable: 0, contQuarantined: 1,
      movementLog: [movement('receipt', 10, 10, 0, 10), movement('quarantine', 1, 0, 10, 9), movement('putaway', 9, -9, 9, 0)]
    });
    const storedPallet = await Pallet.create({
      ownerId: owner._id, companyId: company._id, warehouseId: warehouse._id, item: item._id,
      size: 1, skuNumber: item.skuNumber, status: 'store', location: 'SMOKE-STORAGE', cont: 9,
      contAvailable: 9, contQuarantined: 0, movementLog: [movement('stock-in', 9, 9, 0, 9)]
    });
    const goodsReceipt = await GoodsReceipt.create({
      ownerId: owner._id, companyId: company._id, warehouseId: warehouse._id,
      purchaseOrderId: new mongoose.Types.ObjectId(), supplierId: new mongoose.Types.ObjectId(),
      reference: `GRN-${suffix}`, requestKey: `receipt-${suffix}`, requestHash: 'a'.repeat(64),
      status: 'completed', receivedBy: owner._id,
      lines: [{ purchaseOrderLineId: new mongoose.Types.ObjectId(), productId: item._id, skuNumber: item.skuNumber, productName: item.name,
        receivedQuantity: 10, acceptedQuantity: 9, rejectedQuantity: 1, damagedQuantity: 1, incorrectQuantity: 0, putawayQuantity: 9, receiptPalletId: damagedPallet._id }]
    });
    fixture = { owner, company, warehouse, membership, item, damagedPallet, storedPallet, goodsReceipt, customer: null, order: null };
    token = jwt.sign({ id: String(owner._id), role: 'staff' }, process.env.SECRET_OR_KEY);
    headers = {
      Authorization: `Bearer ${token}`,
      'x-company-id': String(company._id),
      'x-warehouse-id': String(warehouse._id)
    };
  });

  afterEach(async () => {
    if (!fixture) return;
    await Promise.all([
      AuditLog.deleteMany({ companyId: fixture.company._id }),
      InventoryOperation.deleteMany({ companyId: fixture.company._id }),
      ...(fixture.order ? [Order.deleteMany({ _id: fixture.order._id }), Shipment.deleteMany({ orderId: fixture.order._id })] : []),
      ...(fixture.customer ? [Customer.deleteMany({ _id: fixture.customer._id })] : []),
      GoodsReceipt.deleteMany({ _id: fixture.goodsReceipt._id }),
      Pallet.deleteMany({ _id: { $in: [fixture.damagedPallet._id, fixture.storedPallet._id] } }),
      Item.deleteMany({ _id: fixture.item._id }),
      CompanyMembership.deleteMany({ _id: fixture.membership._id }),
      Warehouse.deleteMany({ _id: fixture.warehouse._id }),
      Company.deleteMany({ _id: fixture.company._id }),
      User.deleteMany({ _id: fixture.owner._id })
    ]);
    fixture = null;
  });

  test('inventory, summary, and movement APIs report nine available and one quarantined after receipt', async () => {
    const [inventory, summary, movementResponse] = await Promise.all([
      request(app).get('/api/inventory').set(headers),
      request(app).get('/api/reports/summary').set(headers),
      request(app).get('/api/inventory/movements').query({ skuNumber: fixture.item.skuNumber }).set(headers)
    ]);

    expect(inventory.status).toBe(200);
    expect(inventory.body.data).toEqual([expect.objectContaining({
      _id: fixture.item.skuNumber, availableQuantity: 9, onHandQuantity: 10, quarantinedQuantity: 1
    })]);
    expect(summary.status).toBe(200);
    expect(summary.body.data).toMatchObject({
      totalAvailableQuantity: 9, totalOnHandQuantity: 10, totalQuarantinedQuantity: 1,
      received: { count: 1, quantity: 10 }, quarantined: { count: 1, quantity: 1 },
      quality: { rejected: 1, damaged: 1, incorrect: 0 }
    });
    expect(summary.body.data.recentMovements).toHaveLength(4);
    expect(movementResponse.status).toBe(200);
    expect(movementResponse.body.data.map(({ type, quantity }) => ({ type, quantity }))).toEqual([
      { type: 'stock-in', quantity: 9 }, { type: 'putaway', quantity: 9 },
      { type: 'quarantine', quantity: 1 }, { type: 'receipt', quantity: 10 }
    ]);
  });

  test('dispatch deducts physical stock once and delivery never deducts it again', async () => {
    const customerResponse = await request(app).post('/api/customers').set(headers).send({ name: 'Fictional Smoke Customer' });
    expect(customerResponse.status).toBe(201);
    fixture.customer = customerResponse.body.data;
    const orderResponse = await request(app).post('/api/order').set(headers).send({
      customerId: fixture.customer._id, warehouseId: String(fixture.warehouse._id),
      lines: [{ productId: String(fixture.item._id), quantity: 4 }], notes: 'Disposable smoke test only'
    });
    expect(orderResponse.status).toBe(201);
    fixture.order = orderResponse.body.data;

    const submitted = await request(app).post(`/api/order/${fixture.order._id}/submit`).set(headers).send({ expectedRevision: fixture.order.revision });
    expect(submitted.status).toBe(200);
    const reserved = await request(app).post(`/api/order/${fixture.order._id}/reserve`).set(headers).set('Idempotency-Key', 'smoke-reserve-key-001').send({ expectedRevision: submitted.body.data.revision });
    expect(reserved.status).toBe(201);
    const assigned = await request(app).post(`/api/order/${fixture.order._id}/picking/assign`).set(headers).send({ userId: String(fixture.owner._id), expectedRevision: reserved.body.order.revision });
    expect(assigned.status).toBe(200);
    const orderLine = assigned.body.data.lines[0];
    const picked = await request(app).post(`/api/order/${fixture.order._id}/picking/confirm`).set(headers).send({
      expectedRevision: assigned.body.data.revision, complete: true,
      lines: [{ orderLineId: orderLine._id, pickedQuantity: 4 }]
    });
    expect(picked.status).toBe(200);
    const packed = await request(app).post(`/api/order/${fixture.order._id}/packing`).set(headers).set('Idempotency-Key', 'smoke-pack-key-001').send({
      expectedRevision: picked.body.data.revision,
      packages: [{ weight: 1, notes: 'Fictional parcel', lines: [{ orderLineId: orderLine._id, quantity: 4 }] }]
    });
    expect(packed.status).toBe(201);

    const dispatchBody = { expectedRevision: packed.body.order.revision, carrier: 'Fictional Local Carrier', trackingNumber: 'SMOKE-TRACK-001' };
    const dispatchHeaders = { ...headers, 'Idempotency-Key': 'smoke-dispatch-key-001' };
    const dispatched = await request(app).post(`/api/order/${fixture.order._id}/dispatch`).set(dispatchHeaders).send(dispatchBody);
    const dispatchReplay = await request(app).post(`/api/order/${fixture.order._id}/dispatch`).set(dispatchHeaders).send(dispatchBody);
    expect(dispatched.status).toBe(201);
    expect(dispatched.body.order.status).toBe('dispatched');
    expect(dispatchReplay.status).toBe(200);
    expect(dispatchReplay.body.idempotentReplay).toBe(true);

    const palletAfterDispatch = await Pallet.findById(fixture.storedPallet._id).lean();
    expect(palletAfterDispatch).toMatchObject({ cont: 5, contAvailable: 5, contReserved: 0, contPicked: 0 });
    expect(palletAfterDispatch.movementLog.filter(row => row.type === 'dispatch')).toHaveLength(1);
    expect(palletAfterDispatch.movementLog.find(row => row.type === 'dispatch')).toMatchObject({
      quantity: 4, stockBefore: 5, stockAfter: 5, onHandBefore: 9, onHandAfter: 5
    });

    const deliveryBody = { deliveredTo: 'Fictional Recipient', deliveryNotes: 'Delivered in smoke test' };
    const delivered = await request(app).post(`/api/order/${fixture.order._id}/delivery`).set(headers).send(deliveryBody);
    const deliveryReplay = await request(app).post(`/api/order/${fixture.order._id}/delivery`).set(headers).send(deliveryBody);
    expect(delivered.status).toBe(200);
    expect(delivered.body.order.status).toBe('delivered');
    expect(deliveryReplay.body.idempotentReplay).toBe(true);
    const palletAfterDelivery = await Pallet.findById(fixture.storedPallet._id).lean();
    expect(palletAfterDelivery.cont).toBe(5);
    expect(palletAfterDelivery.movementLog.filter(row => row.type === 'dispatch')).toHaveLength(1);

    const finalSummary = await request(app).get('/api/reports/summary').set(headers);
    expect(finalSummary.body.data).toMatchObject({ totalAvailableQuantity: 5, totalOnHandQuantity: 6, totalQuarantinedQuantity: 1, shipped: { count: 1, quantity: 4 } });
  });
});
