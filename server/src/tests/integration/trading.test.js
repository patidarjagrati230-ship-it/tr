test('10 parallel buys with money for one: exactly one wins, never negative', { skip }, async () => {
 const user = await userWithCash(10_000_00);
 const results = await Promise.allSettled(
 Array.from({ length: 10 }, (_, i) =>
 svc.executeTrade({ userId: user._id, symbol: 'BTCUSDT', side: 'BUY', qtyUnits: TENTH, priceCents:
 PRICE, idempotencyKey: `p-${user._id}-${i}` })
 )
 );
 const ok = results.filter((r) => r.status === 'fulfilled');
 assert.equal(ok.length, 1);
 assert.ok(results.filter((r) => r.status === 'rejected').every((r) => r.reason.code ===
 'INSUFFICIENT_FUNDS'));
 const wallet = await svc.Wallet.findOne({ userId: user._id }).lean();
 assert.equal(wallet.cashCents, 10_000_00 - 6_500_00);
 assert.equal(wallet.holdings.BTC, TENTH);
 assert.deepEqual(await svc.reconcileUser(user._id), []);
});
test('same idempotency key twice (even in parallel) trades once', { skip }, async () => {
 const user = await userWithCash(10_000_00);
 const args = { userId: user._id, symbol: 'BTCUSDT', side: 'BUY', qtyUnits: 1_000_000, priceCents: PRICE,
 idempotencyKey: `same-${user._id}` };
 const [a, b, c] = await Promise.all([svc.executeTrade(args), svc.executeTrade(args),
 svc.executeTrade(args)]);
 assert.equal(String(a.order._id), String(b.order._id));
 assert.equal(String(a.order._id), String(c.order._id));
 assert.equal(await svc.Order.countDocuments({ userId: user._id }), 1);
 assert.deepEqual(await svc.reconcileUser(user._id), []);
});
test('a failure halfway rolls everything back', { skip }, async () => {
 const user = await userWithCash(10_000_00);
 await assert.rejects(
 svc.executeTrade({ userId: user._id, symbol: 'BTCUSDT', side: 'BUY', qtyUnits: 1_000_000, priceCents:
 PRICE, idempotencyKey: `half-${user._id}`, source: 'bogus' })
 );
 const wallet = await svc.Wallet.findOne({ userId: user._id }).lean();
 assert.equal(wallet.cashCents, 10_000_00);
 assert.equal(await svc.Order.countDocuments({ userId: user._id }), 0);
 assert.deepEqual(await svc.reconcileUser(user._id), []);
});
