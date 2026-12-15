// Usage: npm run seed:users
// Creates 5 demo users (password: demo12345) with $10,000 each and a few random trades,
// so the leaderboard has something to show. Needs candles in the database first.
import { connectDb, disconnectDb } from '../config/db.js';
import { User } from '../models/User.js';
import { createUserWithWallet, deposit } from '../services/walletService.js';
import { executeTrade } from '../services/tradeService.js';
import { getLatestClose } from '../services/candleService.js';
import { unitsForBudget } from '../lib/money.js';
import bcrypt from 'bcryptjs';
const NAMES = ['Aarav', 'Diya', 'Kabir', 'Meera', 'Rohan'];
const SYMBOL_LIST = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'];
await connectDb();
const passwordHash = await bcrypt.hash('demo12345', 10);
for (const name of NAMES) {
 const email = `${name.toLowerCase()}@demo.tradelab.test`;
 let user = await User.findOne({ email });
 if (!user) {
 user = await createUserWithWallet({ email, name, passwordHash });
 await deposit({ userId: user._id, cents: 10_000_00, idempotencyKey: `seed-deposit-${user._id}` });
 }
 for (let i = 0; i < 3; i++) {
 const symbol = SYMBOL_LIST[Math.floor(Math.random() * SYMBOL_LIST.length)];
 const price = await getLatestClose(symbol);
 if (!price) {
 console.log(`No candles for ${symbol}, run: npm run backfill -- 2`);
 continue;
 }
 const budget = Math.floor(10_000_00 * (0.05 + Math.random() * 0.2)); // 5-25% of the starting cash
 await executeTrade({
 userId: user._id,
 symbol,
 side: 'BUY',
qtyUnits: unitsForBudget(budget, price),
 priceCents: price,
 idempotencyKey: `seed-${user._id}-${i}-${Date.now()}`,
 }).catch((e) => console.log(` ${name}: ${e.code || e.message}`));
 }
 console.log(`Seeded ${name} (${email})`);
}
await disconnectDb();
