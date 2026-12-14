const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const integrationUri = process.env.WAREFLOW_PROCUREMENT_WORKFLOW_TEST_URI;
const suite = integrationUri ? describe : describe.skip;
if (integrationUri) {
  const parsed = new URL(integrationUri);
  if (parsed.protocol !== 'mongodb:' || !['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname)) {
    throw new Error('WAREFLOW_PROCUREMENT_WORKFLOW_TEST_URI must connect to a local loopback MongoDB only.');
  }
  if (!parsed.pathname.includes('wareflow_procurement_workflow_test')) {
    throw new Error('WAREFLOW_PROCUREMENT_WORKFLOW_TEST_URI database name must include wareflow_procurement_workflow_test.');
  }
}

process.env.SECRET_OR_KEY = process.env.SECRET_OR_KEY || 'local-procurement-workflow-integration-test-secret';
const app = require('../server');
const User = require('../model/User');
const Company = require('../model/Company');
const CompanyMembership = require('../model/CompanyMembership');
const Warehouse = require('../model/Warehouse');
const Supplier = require('../model/Supplier');
const Item = require('../model/Item');
const Location = require('../model/Location');
const PurchaseOrder = require('../model/PurchaseOrder');
const GoodsReceipt = require('../model/GoodsReceipt');
const Putaway = require('../model/Putaway');
const Pallet = require('../model/Pallets');
const InventoryOperation = require('../model/InventoryOperation');
const Customer = require('../model/Customer');
const Order = require('../model/Order');
const Shipment = require('../model/Shipment');
const AuditLog = require('../model/AuditLog');
const Subscription = require('../model/Subscription');

suite('complete procurement and outbound workflow on a disposable local replica set', () => {
  let fixture;
  let originalGoodsReceiptCreate;
  let originalPutawayCreate;

  beforeAll(async () => {
    await mongoose.connect(integrationUri, { serverSelectionTimeoutMS: 5000 });
  });
  afterAll(async () => mongoose.disconnect());

  beforeEach(() => {
    originalGoodsReceiptCreate = GoodsReceipt.create;
    originalPutawayCreate = Putaway.create;
  });

  afterEach(async () => {
    GoodsReceipt.create = originalGoodsReceiptCreate;
    Putaway.create = originalPutawayCreate;
    if (!fixture) return;
    const companyId = fixture.company._id;
    await Promise.all([
      AuditLog.deleteMany({ companyId }), InventoryOperation.deleteMany({ companyId }),
      Shipment.deleteMany({ companyId }), Order.deleteMany({ companyId }), Customer.deleteMany({ companyId }),
      Putaway.deleteMany({ companyId }), GoodsReceipt.deleteMany({ companyId }), PurchaseOrder.deleteMany({ companyId }),
      Pallet.deleteMany({ companyId }), Location.deleteMany({ companyId }), Item.deleteMany({ companyId }),
      Supplier.deleteMany({ companyId }), Subscription.deleteMany({ companyId }),
      CompanyMembership.deleteMany({ companyId }), Warehouse.deleteMany({ companyId }), Company.deleteOne({ _id: companyId }),
      User.deleteOne({ _id: fixture.user._id })
    ]);
    fixture = null;
  });

  async function setup() {
    const suffix = new mongoose.Types.ObjectId().toString();
    const user = await User.create({ name: 'Fictional Workflow Admin', email: `workflow-${suffix}@example.test`, password: 'disposable-only-password', role: 'staff' });
    const company = await Company.create({ name: `Fictional Workflow ${suffix}`, slug: `workflow-${suffix}`, status: 'active', settings: { timeZone: 'Asia/Kolkata' } });
    const warehouse = await Warehouse.create({ ownerId: user._id, companyId: company._id, name: 'Fictional Workflow Warehouse', code: `WF${suffix.slice(-8)}` });
    const membership = await CompanyMembership.create({ userId: user._id, companyId: company._id, role: 'company_admin', status: 'active', assignedWarehouseIds: [warehouse._id] });
    const supplier = await Supplier.create({ ownerId: user._id, companyId: company._id, name: 'Fictional Supply Co', email: `supply-${suffix}@example.test` });
    const item = await Item.create({ ownerId: user._id, companyId: company._id, name: 'Fictional Widget', size: 1, skuNumber: `WF-${suffix}`, department: 'Fictional Goods', suppliers: [supplier._id] });
    const location = await Location.create({ ownerId: user._id, companyId: company._id, warehouse: warehouse._id, zone: 'STORAGE', row: 1, location: 1, level: 1, fullName: 'WF-STORAGE-01', maxSize: 1000, status: 'empty' });
    const token = jwt.sign({ id: String(user._id), role: 'staff' }, process.env.SECRET_OR_KEY);
    fixture = {
      user, company, warehouse, membership, supplier, item, location,
      headers: { Authorization: `Bearer ${token}`, 'x-company-id': String(company._id), 'x-warehouse-id': String(warehouse._id) }
    };
    return fixture;
  }

  async function makeSubmittedOrder() {
    const poResponse = await request(app).post('/api/purchase-orders').set(fixture.headers).send({
      supplierId: String(fixture.supplier._id), warehouseId: String(fixture.warehouse._id),
      lines: [{ productId: String(fixture.item._id), orderedQuantity: 10, unitCost: 125 }], notes: 'Fictional disposable workflow'
    });
    expect(poResponse.status).toBe(201);
    fixture.purchaseOrder = poResponse.body.data;
    const submitted = await request(app).post(`/api/purchase-orders/${fixture.purchaseOrder._id}/submit`).set(fixture.headers)
      .send({ expectedRevision: fixture.purchaseOrder.revision });
    expect(submitted.status).toBe(200);
    fixture.purchaseOrder = submitted.body.data;
    return fixture.purchaseOrder;
  }

  async function receiveTen(po = fixture.purchaseOrder, key = `receipt-${crypto.randomBytes(8).toString('hex')}`) {
    const body = { purchaseOrderId: String(po._id), expectedRevision: po.revision, lines: [{ purchaseOrderLineId: String(po.lines[0]._id), quantity: 10 }] };
    const received = await request(app).post('/api/grns').set(fixture.headers).set('Idempotency-Key', key).send(body);
    return { body, response: received, key };
  }

  test('runs PO through delivery and reconciles persisted balances, API totals, and movement history', async () => {
    await setup();
    const po = await makeSubmittedOrder();

    const receive = await receiveTen(po, 'workflow-receipt-001');
    expect(receive.response.status).toBe(201);
    expect(receive.response.body.idempotentReplay).toBe(false);
    fixture.receipt = receive.response.body.data;
    const concurrentReplay = await Promise.all([
      receiveTen(po, 'workflow-receipt-001'), receiveTen(po, 'workflow-receipt-001')
    ]);
    expect(concurrentReplay.map(row => row.response.status).sort()).toEqual([200, 200]);
    expect(concurrentReplay.every(row => row.response.body.idempotentReplay)).toBe(true);
    expect(await GoodsReceipt.countDocuments({ companyId: fixture.company._id })).toBe(1);
    expect(await Pallet.countDocuments({ companyId: fixture.company._id })).toBe(1);

    const holdPalletId = fixture.receipt.lines[0].receiptPalletId;
    const inspected = await request(app).patch(`/api/grns/${fixture.receipt._id}/lines/${fixture.receipt.lines[0]._id}/inspection`)
      .set(fixture.headers).send({
        expectedRevision: fixture.receipt.revision, acceptedQuantity: 9, rejectedQuantity: 1,
        damagedQuantity: 1, incorrectQuantity: 0, reason: 'One unit arrived damaged'
      });
    expect(inspected.status).toBe(200);
    fixture.receipt = inspected.body.data;
    const putawayBody = {
      expectedRevision: fixture.receipt.revision, quantity: 9, locationName: fixture.location.fullName,
      reason: 'Accepted fictional stock moved to storage'
    };
    const putawayHeaders = { ...fixture.headers, 'Idempotency-Key': 'workflow-putaway-001' };
    const putaway = await request(app).post(`/api/grns/${fixture.receipt._id}/lines/${fixture.receipt.lines[0]._id}/putaway`)
      .set(putawayHeaders).send(putawayBody);
    expect(putaway.status).toBe(201);
    expect(putaway.body.idempotentReplay).toBe(false);
    fixture.receipt = putaway.body.data.receipt;
    const replay = await request(app).post(`/api/grns/${fixture.receipt._id}/lines/${fixture.receipt.lines[0]._id}/putaway`)
      .set(putawayHeaders).send(putawayBody);
    expect(replay.status).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);
    expect(await Putaway.countDocuments({ companyId: fixture.company._id })).toBe(1);

    let pallets = await Pallet.find({ companyId: fixture.company._id, warehouseId: fixture.warehouse._id }).sort({ status: 1 }).lean();
    expect(pallets).toHaveLength(2);
    const held = pallets.find(row => String(row._id) === String(holdPalletId));
    const stored = pallets.find(row => row.status === 'store');
    expect(held).toMatchObject({ cont: 1, contAvailable: 0, contQuarantined: 1, status: 'damaged' });
    expect(held.movementLog.map(row => row.type)).toEqual(['receipt', 'quarantine', 'putaway']);
    expect(stored).toMatchObject({ cont: 9, contAvailable: 9, contQuarantined: 0, status: 'store', location: fixture.location.fullName });
    expect(stored.movementLog.map(row => row.type)).toEqual(['stock-in']);

    const [inventory, summary, movementHistory] = await Promise.all([
      request(app).get('/api/inventory').set(fixture.headers),
      request(app).get('/api/reports/summary').set(fixture.headers),
      request(app).get('/api/inventory/movements').query({ skuNumber: fixture.item.skuNumber }).set(fixture.headers)
    ]);
    expect(inventory.status).toBe(200);
    expect(inventory.body.data).toEqual([expect.objectContaining({ _id: fixture.item.skuNumber, availableQuantity: 9, onHandQuantity: 10, quarantinedQuantity: 1 })]);
    expect(summary.status).toBe(200);
    expect(summary.body.data).toMatchObject({
      totalAvailableQuantity: 9, totalOnHandQuantity: 10, totalQuarantinedQuantity: 1,
      received: { count: 1, quantity: 10 }, quarantined: { count: 1, quantity: 1 }, quality: { rejected: 1, damaged: 1, incorrect: 0 }
    });
    expect(summary.body.data.recentMovements.map(row => row.type).sort()).toEqual(['putaway', 'quarantine', 'receipt', 'stock-in'].sort());
    expect(summary.body.data.recentMovements.find(row => row.type === 'receipt')).toMatchObject({ quantity: 10, onHandBefore: 0, onHandAfter: 10 });
    expect(movementHistory.status).toBe(200);
    expect(movementHistory.body.data.map(row => row.type).sort()).toEqual(['putaway', 'quarantine', 'receipt', 'stock-in'].sort());
    expect(movementHistory.body.data.find(row => row.type === 'receipt')).toMatchObject({ quantity: 10, onHandBefore: 0, onHandAfter: 10 });
    expect(movementHistory.body.data.find(row => row.type === 'quarantine')).toMatchObject({ quantity: 1, quarantinedBefore: 0, quarantinedAfter: 1 });
    expect(movementHistory.body.data.find(row => row.type === 'putaway')).toMatchObject({ quantity: 9, onHandBefore: 10, onHandAfter: 1 });
    expect(movementHistory.body.data.find(row => row.type === 'stock-in')).toMatchObject({ quantity: 9, onHandBefore: 0, onHandAfter: 9 });

    const customer = await request(app).post('/api/customers').set(fixture.headers).send({ name: 'Fictional Delivery Customer' });
    expect(customer.status).toBe(201);
    fixture.customer = customer.body.data;
    const createdOrder = await request(app).post('/api/order').set(fixture.headers).send({
      customerId: fixture.customer._id, warehouseId: String(fixture.warehouse._id),
      lines: [{ productId: String(fixture.item._id), quantity: 4 }], notes: 'Fictional outbound verification'
    });
    expect(createdOrder.status).toBe(201);
    fixture.order = createdOrder.body.data;
    let response = await request(app).post(`/api/order/${fixture.order._id}/submit`).set(fixture.headers).send({ expectedRevision: fixture.order.revision });
    expect(response.status).toBe(200);
    fixture.order = response.body.data;
    response = await request(app).post(`/api/order/${fixture.order._id}/reserve`).set(fixture.headers).set('Idempotency-Key', 'workflow-reserve-001').send({ expectedRevision: fixture.order.revision });
    expect(response.status).toBe(201);
    fixture.order = response.body.order;
    response = await request(app).post(`/api/order/${fixture.order._id}/picking/assign`).set(fixture.headers).send({ userId: String(fixture.user._id), expectedRevision: fixture.order.revision });
    expect(response.status).toBe(200);
    fixture.order = response.body.data;
    const orderLine = fixture.order.lines[0];
    response = await request(app).post(`/api/order/${fixture.order._id}/picking/confirm`).set(fixture.headers).send({
      expectedRevision: fixture.order.revision, complete: true, lines: [{ orderLineId: String(orderLine._id), pickedQuantity: 4 }]
    });
    expect(response.status).toBe(200);
    fixture.order = response.body.data;
    response = await request(app).post(`/api/order/${fixture.order._id}/packing`).set(fixture.headers).set('Idempotency-Key', 'workflow-pack-001').send({
      expectedRevision: fixture.order.revision, packages: [{ weight: 1, notes: 'Fictional carton', lines: [{ orderLineId: String(orderLine._id), quantity: 4 }] }]
    });
    expect(response.status).toBe(201);
    fixture.order = response.body.order;
    const dispatchRequest = () => request(app).post(`/api/order/${fixture.order._id}/dispatch`)
      .set(fixture.headers).set('Idempotency-Key', 'workflow-dispatch-001')
      .send({ expectedRevision: fixture.order.revision, carrier: 'Fictional Carrier', trackingNumber: 'WF-TRACK-001' });
    const dispatches = await Promise.all([dispatchRequest(), dispatchRequest()]);
    expect(dispatches.map(row => row.status).sort()).toEqual([200, 201]);
    expect(dispatches.filter(row => row.body.idempotentReplay)).toHaveLength(1);
    const shipped = await Pallet.findById(stored._id).lean();
    expect(shipped).toMatchObject({ cont: 5, contAvailable: 5, contQuarantined: 0, contReserved: 0, contPicked: 0 });
    expect(shipped.movementLog.filter(row => row.type === 'dispatch')).toHaveLength(1);
    expect(shipped.movementLog.find(row => row.type === 'dispatch')).toMatchObject({ quantity: 4, onHandBefore: 9, onHandAfter: 5 });
    const delivered = await request(app).post(`/api/order/${fixture.order._id}/delivery`).set(fixture.headers).send({ deliveredTo: 'Fictional Receiver' });
    expect(delivered.status).toBe(200);
    const deliveryReplay = await request(app).post(`/api/order/${fixture.order._id}/delivery`).set(fixture.headers).send({ deliveredTo: 'Fictional Receiver' });
    expect(deliveryReplay.status).toBe(200);
    expect(deliveryReplay.body.idempotentReplay).toBe(true);
    pallets = await Pallet.find({ companyId: fixture.company._id, warehouseId: fixture.warehouse._id }).lean();
    expect(pallets.reduce((sum, row) => sum + row.contAvailable, 0)).toBe(5);
    expect(pallets.reduce((sum, row) => sum + row.contQuarantined, 0)).toBe(1);
    expect(pallets.reduce((sum, row) => sum + row.cont, 0)).toBe(6);
    const finalSummary = await request(app).get('/api/reports/summary').set(fixture.headers);
    expect(finalSummary.body.data).toMatchObject({ totalAvailableQuantity: 5, totalOnHandQuantity: 6, totalQuarantinedQuantity: 1, shipped: { count: 1, quantity: 4 } });
  });

  test('receipt failure rolls back purchase order quantities and receiving pallet creation', async () => {
    await setup();
    const po = await makeSubmittedOrder();
    GoodsReceipt.create = async () => { throw new Error('injected test receipt insert failure'); };
    const result = await receiveTen(po, 'workflow-rollback-001');
    expect(result.response.status).toBe(500);
    const [savedPo, receipts, pallets] = await Promise.all([
      PurchaseOrder.findById(po._id).lean(), GoodsReceipt.countDocuments({ companyId: fixture.company._id }),
      Pallet.countDocuments({ companyId: fixture.company._id })
    ]);
    expect(savedPo).toMatchObject({ status: 'submitted', revision: po.revision, lines: [expect.objectContaining({ receivedQuantity: 0 })] });
    expect(receipts).toBe(0);
    expect(pallets).toBe(0);
  });

  test('putaway failure rolls back source pallet, destination pallet, location, and receipt state', async () => {
    await setup();
    const po = await makeSubmittedOrder();
    const received = await receiveTen(po, 'workflow-putaway-rollback-rcpt');
    expect(received.response.status).toBe(201);
    const receipt = received.response.body.data;
    const inspected = await request(app).patch(`/api/grns/${receipt._id}/lines/${receipt.lines[0]._id}/inspection`).set(fixture.headers)
      .send({ expectedRevision: receipt.revision, acceptedQuantity: 9, rejectedQuantity: 1, damagedQuantity: 1, reason: 'One damaged unit' });
    expect(inspected.status).toBe(200);
    Putaway.create = async () => { throw new Error('injected test putaway insert failure'); };
    const failed = await request(app).post(`/api/grns/${receipt._id}/lines/${receipt.lines[0]._id}/putaway`)
      .set(fixture.headers).set('Idempotency-Key', 'workflow-putaway-rollback-01')
      .send({ expectedRevision: inspected.body.data.revision, quantity: 9, locationName: fixture.location.fullName });
    expect(failed.status).toBe(500);
    const [savedReceipt, pallets, location, putaways] = await Promise.all([
      GoodsReceipt.findById(receipt._id).lean(), Pallet.find({ companyId: fixture.company._id }).lean(),
      Location.findById(fixture.location._id).lean(), Putaway.countDocuments({ companyId: fixture.company._id })
    ]);
    expect(savedReceipt).toMatchObject({ status: 'inspected', revision: inspected.body.data.revision, lines: [expect.objectContaining({ putawayQuantity: 0 })] });
    expect(pallets).toHaveLength(1);
    expect(pallets[0]).toMatchObject({ cont: 10, contAvailable: 0, contQuarantined: 1 });
    expect(location).toMatchObject({ size: 0, status: 'empty', palletId: [] });
    expect(putaways).toBe(0);
  });
});
