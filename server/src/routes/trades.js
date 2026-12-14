// import crypto from 'node:crypto';
// import { Router } from 'express';
// import { z } from 'zod';
// import { authRequired } from '../middleware/auth.js';
// import { validate } from '../middleware/validate.js';
// import { tradeLimiter } from '../middleware/rateLimit.js';
// import { naiveTrade } from '../services/tradeService.naive.js';
// import { getPrice } from '../services/marketCache.js';
// import { SYMBOLS } from '../config/env.js';
// import { parseCoins } from '../lib/money.js';
// import { Errors } from '../lib/errors.js';
// const router = Router();
// router.use(authRequired);
// const tradeSchema = z.object({
//  symbol: z.string().refine((s) => SYMBOLS.includes(s), 'Unknown symbol'),
//  side: z.enum(['BUY', 'SELL']),
//  qty: z.string(), // "0.001"
// });
// router.post('/', tradeLimiter, validate(tradeSchema), async (req, res) => {
//  const { symbol, side, qty } = req.valid.body;
//  // Price SERVER decide karta hai, client nahi. Client bola "BTC $1 ka hai" to?
//  const priceCents = getPrice(symbol);
//  if (!priceCents) throw Errors.priceStale();
//  let qtyUnits;
//  try { qtyUnits = parseCoins(qty); } catch { throw Errors.badRequest('qty aisa ho: "0.001"'); }
//  if (qtyUnits <= 0) throw Errors.badRequest('qty zero se zyada ho');
//  const { order } = await naiveTrade({
//  userId: req.userId, symbol, side, qtyUnits, priceCents,
//  idempotencyKey: crypto.randomUUID(), // abhi har baar naya (Day 8 badlega)
//  });
//  res.status(201).json({ order });
// });
// export default router;



import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/auth.js';
import { validate, requireIdempotencyKey } from '../middleware/validate.js';
import { tradeLimiter } from '../middleware/rateLimit.js';
import { executeTrade } from '../services/tradeService.js';
import { getPrice } from '../services/marketCache.js';
import { Order } from '../models/Order.js';
import { SYMBOLS } from '../config/env.js';
import { parseCoins, costCents } from '../lib/money.js'
import { Errors } from '../lib/errors.js';
const router = Router();
router.use(authRequired);
const MAX_ORDER_CENTS = 50_000_00; // $50,000 per order
const tradeSchema = z.object({
 symbol: z.string().refine((s) => SYMBOLS.includes(s), 'Unknown symbol'),
 side: z.enum(['BUY', 'SELL']),
 qty: z.string(), // "0.001"
});
router.post('/', tradeLimiter, requireIdempotencyKey, validate(tradeSchema), async (req, res) => {
 const { symbol, side, qty } = req.valid.body;
 // The server decides the price. A client-supplied price could be faked.
 const priceCents = getPrice(symbol);
 if (!priceCents) throw Errors.priceStale();
 let qtyUnits;
 try {
 qtyUnits = parseCoins(qty);
 } catch {
 throw Errors.badRequest('qty must look like "0.001" (max 8 decimals)');
 }
 if (qtyUnits <= 0) throw Errors.badRequest('qty must be greater than zero');
 if (costCents(qtyUnits, priceCents) > MAX_ORDER_CENTS) throw Errors.badRequest('Order is too large');
 const result = await executeTrade({
 userId: req.userId,
 symbol,
 side,
 qtyUnits,
 priceCents,
 idempotencyKey: req.idempotencyKey,
 });
 res.status(result.replayed ? 200 : 201).json(result);
});
const pageSchema = z.object({
 limit: z.coerce.number().int().min(1).max(100).default(20),
 before: z.string().optional(),
});
router.get('/', validate(pageSchema, 'query'), async (req, res) => {
 const { limit, before } = req.valid.query;
 const filter = { userId: req.userId, ...(before ? { _id: { $lt: before } } : {}) };
 const rows = await Order.find(filter).sort({ _id: -1 }).limit(limit).lean();
 res.json({ orders: rows, nextBefore: rows.length === limit ? rows[rows.length - 1]._id : null });
});
export default router;