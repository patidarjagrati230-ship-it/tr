import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLlmOutput, applyGuardrails, extractJson, MIN_CONFIDENCE } from '../../lib/guardrails.js';
import { costCents } from '../../lib/money.js';
const SYMBOLS = ['BTCUSDT', 'ETHUSDT'];
const good = (over = {}) => ({ symbol: 'BTCUSDT', action: 'BUY', sizePercent: 10, confidence: 0.8, reason:'x', ...over });
const ctx = (over = {}) => ({
 riskLevel: 'medium',
 cashCents: 1_000_000, // $10,000
 holdingUnits: 100_000_000, // 1 BTC
 priceCents: 6_500_000,
 lastBotTradeAt: null,
 now: new Date('2026-10-12T10:00:00Z'),
 ...over,
});
// ---- parsing the model's text ----
test('extractJson handles fenced and chatty output', () => {
 assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
 assert.deepEqual(extractJson('Sure! Here you go: {"a":1} Hope it helps'), { a: 1 });
 assert.throws(() => extractJson('no json here'));
});
test('parseLlmOutput accepts valid output and drops unknown symbols', () => {
 const text = JSON.stringify({ decisions: [good(), good({ symbol: 'DOGEUSDT' })] });
 const r = parseLlmOutput(text, SYMBOLS);
 assert.equal(r.ok, true);
 assert.equal(r.decisions.length, 1);
});
test('parseLlmOutput rejects garbage without throwing', () => {
 for (const bad of [
 'I think you should buy bitcoin',
 '{"decisions":[{"symbol":"BTCUSDT","action":"MOON","sizePercent":5,"confidence":0.9,"reason":"x"}]}',
 '{"decisions":[{"symbol":"BTCUSDT","action":"BUY","sizePercent":500,"confidence":0.9,"reason":"x"}]}',
 '{"decisions":[{"symbol":"BTCUSDT","action":"BUY","sizePercent":5,"confidence":7,"reason":"x"}]}',
 '{"wrong":"shape"}',
 '',
 null,
 ]) {
 const r = parseLlmOutput(bad, SYMBOLS);
 assert.equal(r.ok, false, `should reject ${JSON.stringify(bad)}`);
 }
});
// ---- the safety rules ----
test('HOLD stays HOLD', () => {
 assert.equal(applyGuardrails(good({ action: 'HOLD' }), ctx()).action, 'HOLD');
});
test('low confidence becomes HOLD', () => {
 const r = applyGuardrails(good({ confidence: MIN_CONFIDENCE - 0.01 }), ctx());
 assert.equal(r.action, 'HOLD');
});
test('size is capped by risk level', () => {
 const r = applyGuardrails(good({ sizePercent: 90 }), ctx({ riskLevel: 'low' })); // cap 5%
 assert.equal(r.action, 'BUY');
 assert.match(r.note, /capped/);
 const spent = costCents(r.qtyUnits, 6_500_000);
 assert.ok(spent <= 50_000, `spent ${spent} should be <= 5% of $10,000`);
});
test('a BUY can never cost more than the wallet holds', () => {
 for (const cash of [1500, 99_999, 1_000_000, 123_456_789]) {
 const r = applyGuardrails(good({ sizePercent: 100 }), ctx({ cashCents: cash, riskLevel: 'high' }));
 if (r.action === 'BUY') assert.ok(costCents(r.qtyUnits, 6_500_000) <= cash);
 }
});
test('a SELL can never exceed holdings', () => {
 const r = applyGuardrails(good({ action: 'SELL', sizePercent: 100 }), ctx({ riskLevel: 'high' }));
 assert.equal(r.action, 'SELL');
 assert.ok(r.qtyUnits <= 100_000_000 * 0.2 + 1);
});
test('SELL with nothing to sell becomes HOLD', () => {
 assert.equal(applyGuardrails(good({ action: 'SELL' }), ctx({ holdingUnits: 0 })).action, 'HOLD');
});
test('tiny trades below $10 are blocked', () => {
 assert.equal(applyGuardrails(good(), ctx({ cashCents: 5_000 })).action, 'HOLD'); // 5% of $50 = $2.50
});
test('cooldown blocks a second trade within 30 minutes', () => {
 const now = new Date('2026-10-12T10:00:00Z');
 const recent = new Date(now.getTime() - 10 * 60_000);
 const old = new Date(now.getTime() - 40 * 60_000);
 assert.equal(applyGuardrails(good(), ctx({ lastBotTradeAt: recent })).action, 'HOLD');
 assert.equal(applyGuardrails(good(), ctx({ lastBotTradeAt: old })).action, 'BUY');
});
test('missing price blocks trading', () => {
 assert.equal(applyGuardrails(good(), ctx({ priceCents: null })).action, 'HOLD');
});