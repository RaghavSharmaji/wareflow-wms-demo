const express = require('express');
const Item = require('../model/Item');
const Location = require('../model/Location');
const Warehouse = require('../model/Warehouse');
const Pallet = require('../model/Pallets');
const auth = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const { availableQuantityExpression } = require('../services/inventoryBalance');
const GoodsReceipt = require('../model/GoodsReceipt');
const { movementDateMatch, movementTotals, qualityTotals } = require('../services/movementReport');

const router = express.Router();
router.use(auth);

async function stockBySku() {
  const rows = await Pallet.aggregate([
    {
      $group: {
        _id: '$skuNumber',
        quantity: { $sum: availableQuantityExpression() },
        palletCount: { $sum: 1 }
      }
    }
  ]);
  return new Map(rows.map(row => [row._id, row]));
}

router.get('/low-stock', asyncHandler(async (req, res) => {
  const [items, stock] = await Promise.all([
    Item.find({ reorderLevel: { $gt: 0 } }).lean(),
    stockBySku()
  ]);
  const data = items.map(item => ({
    item,
    availableQuantity: (stock.get(item.skuNumber) || {}).quantity || 0,
    palletCount: (stock.get(item.skuNumber) || {}).palletCount || 0
  })).filter(row => row.availableQuantity <= row.item.reorderLevel);
  res.json({ success: true, count: data.length, data });
}));

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

router.get('/summary', asyncHandler(async (req, res) => {
  const currentYear = new Date().getUTCFullYear();
  const parsedYear = Number.parseInt(req.query.year, 10);
  const year = Number.isSafeInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100 ? parsedYear : currentYear;
  const yearStart = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0, 0));

  const [
    productCount,
    warehouseCount,
    locationCount,
    occupiedLocationCount,
    availableLocationCount,
    stock,
    movementGroups,
    qualityRows,
    recentMovements,
    monthlyGroups,
    availableYearRows
  ] = await Promise.all([
    Item.countDocuments(),
    Warehouse.countDocuments(),
    Location.countDocuments(),
    Location.countDocuments({ status: 'occupied' }),
    Location.countDocuments({ status: 'empty' }),
    Pallet.aggregate([{ $group: {
      _id: null,
      quantity: { $sum: availableQuantityExpression() },
      onHandQuantity: { $sum: { $ifNull: ['$cont', 0] } },
      quarantinedQuantity: { $sum: { $ifNull: ['$contQuarantined', 0] } }
    } }]),
    Pallet.aggregate([
      { $unwind: '$movementLog' },
      { $group: { _id: { type: '$movementLog.type', referenceType: '$movementLog.referenceType' }, movementCount: { $sum: 1 }, quantity: { $sum: '$movementLog.quantity' } } }
    ]),
    GoodsReceipt.aggregate([
      { $unwind: '$lines' },
      { $group: { _id: null, rejected: { $sum: '$lines.rejectedQuantity' }, damaged: { $sum: '$lines.damagedQuantity' }, incorrect: { $sum: '$lines.incorrectQuantity' } } }
    ]),
    Pallet.aggregate([
      { $unwind: '$movementLog' },
      { $sort: { 'movementLog.createdAt': -1 } },
      { $limit: 10 },
      { $project: {
        palletId: '$_id', skuNumber: 1, type: '$movementLog.type', referenceType: '$movementLog.referenceType',
        quantity: '$movementLog.quantity', stockBefore: '$movementLog.stockBefore', stockAfter: '$movementLog.stockAfter',
        onHandBefore: '$movementLog.onHandBefore', onHandAfter: '$movementLog.onHandAfter',
        quarantinedBefore: '$movementLog.quarantinedBefore', quarantinedAfter: '$movementLog.quarantinedAfter',
        reason: '$movementLog.reason', createdAt: '$movementLog.createdAt'
      } }
    ]),
    Pallet.aggregate([
      { $unwind: '$movementLog' },
      { $match: { 'movementLog.createdAt': { $gte: yearStart, $lt: yearEnd } } },
      {
        $group: {
          _id: {
            month: { $month: { date: '$movementLog.createdAt', timezone: 'UTC' } },
            type: '$movementLog.type'
          },
          quantity: { $sum: '$movementLog.quantity' },
          count: { $sum: 1 }
        }
      }
    ]),
    Pallet.aggregate([
      { $unwind: '$movementLog' },
      { $group: { _id: { $year: { date: '$movementLog.createdAt', timezone: 'UTC' } } } },
      { $sort: { _id: -1 } }
    ])
  ]);
  const totals = movementTotals(movementGroups.map(row => ({
    type: row._id.type, referenceType: row._id.referenceType, count: row.movementCount, quantity: row.quantity
  })));
  const monthlyMap = new Map(
    MONTH_LABELS.map((label, idx) => [
      idx + 1,
      { month: idx + 1, label, inQuantity: 0, outQuantity: 0, totalQuantity: 0, eventCount: 0 }
    ])
  );
  for (const row of monthlyGroups) {
    const bucket = monthlyMap.get(row._id.month);
    if (!bucket) continue;
    const qty = Number(row.quantity || 0);
    bucket.eventCount += Number(row.count || 0);
    if (['receipt', 'stock-in', 'putaway'].includes(row._id.type)) {
      bucket.inQuantity += qty;
    } else if (['dispatch', 'stock-out', 'pick'].includes(row._id.type)) {
      bucket.outQuantity += qty;
    }
    bucket.totalQuantity += qty;
  }
  const years = [...new Set([currentYear, year, ...availableYearRows.map(r => r._id).filter(Boolean)])].sort((a, b) => b - a);
  res.json({
    success: true,
    data: {
      productCount,
      warehouseCount,
      locationCount,
      occupiedLocationCount,
      availableLocationCount,
      totalAvailableQuantity: stock.length ? stock[0].quantity : 0,
      totalOnHandQuantity: stock.length ? stock[0].onHandQuantity : 0,
      totalQuarantinedQuantity: stock.length ? stock[0].quarantinedQuantity : 0,
      ...totals,
      quality: qualityTotals(qualityRows),
      recentMovements,
      monthlyYear: year,
      availableYears: years,
      monthlyMovements: [...monthlyMap.values()]
    }
  });
}));

router.get('/movements/summary', asyncHandler(async (req, res) => {
  let match;
  let qualityDateMatch;
  try {
    match = movementDateMatch(req.query.from, req.query.to);
    qualityDateMatch = movementDateMatch(req.query.from, req.query.to, 'lines.inspectedAt');
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
  const data = await Pallet.aggregate([
    { $unwind: '$movementLog' },
    ...(match ? [{ $match: match }] : []),
    { $group: { _id: { type: '$movementLog.type', referenceType: '$movementLog.referenceType' }, count: { $sum: 1 }, quantity: { $sum: '$movementLog.quantity' } } },
    { $sort: { '_id.type': 1, '_id.referenceType': 1 } }
  ]);
  const qualityRows = await GoodsReceipt.aggregate([
    { $unwind: '$lines' },
    ...(qualityDateMatch ? [{ $match: qualityDateMatch }] : []),
    { $group: { _id: null, rejected: { $sum: '$lines.rejectedQuantity' }, damaged: { $sum: '$lines.damagedQuantity' }, incorrect: { $sum: '$lines.incorrectQuantity' } } }
  ]);
  const groups = data.map(row => ({ type: row._id.type, referenceType: row._id.referenceType, count: row.count, quantity: row.quantity }));
  const compatibleData = data.map(row => ({ ...row, _id: row._id.type, referenceType: row._id.referenceType }));
  res.json({ success: true, data: compatibleData, totals: movementTotals(groups), quality: qualityTotals(qualityRows) });
}));

module.exports = router;
