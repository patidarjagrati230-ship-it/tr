import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, API_URL, usd, coins } from '../api.js';
const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'];
// ---- live prices over Socket.io -------------------------------------------
function usePrices() {
 const [prices, setPrices] = useState({});
 useEffect(() => {
 const socket = io(API_URL);
 socket.on('prices', setPrices); // the server pushes once per second
 return () => socket.disconnect(); // clean up when the component leaves the screen
 }, []);
 return prices;
}
function PriceBoard({ prices }) {
 return (
 <section className="card">
 <h2>Live prices</h2>
 <div className="grid">
 {SYMBOLS.map((s) => {
 const p = prices[s];
 const stale = !p || Date.now() - p.ts > 15000;
 return (
 <div key={s} className="tile">
 <span className="muted">{s.replace('USDT', '')}</span>
 <strong>{p ? usd(p.priceCents) : '...'}</strong>
 {stale && <small className="error">no fresh price</small>}
 </div>
 );
 })}
 </div>
 </section>
 );
}
// ---- portfolio -----------------------------------------------------------
function Portfolio({ refreshKey }) {
 const [p, setP] = useState(null);
 useEffect(() => {
 let alive = true;
 const load = () => api('/api/portfolio').then((d) => alive && setP(d.portfolio)).catch(() => {});
 load();
 const t = setInterval(load, 5000);
 return () => {
 alive = false;
 clearInterval(t);
 };
 }, [refreshKey]);
 if (!p) return <section className="card"><h2>Portfolio</h2><p className="muted">Loading...</p></section>;
 return (
 <section className="card">
 <h2>Portfolio</h2>
 <p>Cash: <strong>{usd(p.cashCents)}</strong></p>
 <p>Total value: <strong>{usd(p.totalValueCents)}</strong>{' '}
 <span className={p.pnlCents >= 0 ? 'up' : 'down'}>({p.pnlPct}% vs. money loaded)</span></p>
 <ul>
 {p.positions.filter((x) => x.units > 0).map((x) => (
 <li key={x.asset}>{x.asset}: {coins(x.units)} (~{usd(x.valueCents)})</li>
 ))}
 </ul>
 </section>
 );
}
// ---- forms ---------------------------------------------------------------
// The Idempotency-Key is created ONCE per form "attempt" and reused if the same
// request is sent again. After a success we make a new one for the next action.
function Deposit({ onDone }) {
 const [amount, setAmount] = useState('1000.00');
 const [key, setKey] = useState(() => crypto.randomUUID());
 const [msg, setMsg] = useState('');
 async function submit(e) {
 e.preventDefault();
setMsg('');
 try {
 await api('/api/wallet/deposit', { method: 'POST', body: { amountUsd: amount }, idempotencyKey: key
 });
 setKey(crypto.randomUUID());
 setMsg('Fake money added');
 onDone();
 } catch (err) {
 setMsg(err.message);
 }
 }
 return (
 <form className="card" onSubmit={submit}>
 <h2>Load fake money</h2>
 <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
 <button>Add</button>
 {msg && <p className="muted">{msg}</p>}
 </form>
 );
}
function TradeForm({ onDone }) {
 const [symbol, setSymbol] = useState('BTCUSDT');
 const [side, setSide] = useState('BUY');
 const [qty, setQty] = useState('0.001');
 const [key, setKey] = useState(() => crypto.randomUUID());
 const [msg, setMsg] = useState('');
 const [busy, setBusy] = useState(false);
 async function submit(e) {
 e.preventDefault();
 setMsg('');
 setBusy(true);
 try {
 const r = await api('/api/trades', { method: 'POST', body: { symbol, side, qty }, idempotencyKey: key
 });
 setKey(crypto.randomUUID());
 setMsg(`${side} filled at ${usd(r.order.priceCents)}`);
 onDone();
 } catch (err) {
 setMsg(`${err.code || 'ERROR'}: ${err.message}`);
 } finally {
 setBusy(false);
 }
 }
 return (
 <form className="card" onSubmit={submit}>
 <h2>Trade</h2>
 <select value={symbol} onChange={(e) => setSymbol(e.target.value)}>{SYMBOLS.map((s) => <option
  key={s}>{s}</option>)}</select>
 <select value={side} onChange={(e) =>
 setSide(e.target.value)}><option>BUY</option><option>SELL</option></select>
 <input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" aria-label="quantity"
  />
 <button disabled={busy}>Market {side}</button>
 {msg && <p className="muted">{msg}</p>}
 </form>
 );
}
// ---- bot -----------------------------------------------------------------
function BotPanel({ user, onUserChange, refreshKey }) {
 const [decisions, setDecisions] = useState([]);
 useEffect(() => {
 api('/api/bot/decisions?limit=15').then((d) => setDecisions(d.decisions)).catch(() => {});
 const t = setInterval(() => api('/api/bot/decisions?limit=15').then((d) =>
 setDecisions(d.decisions)).catch(() => {}), 15000);
 return () => clearInterval(t);
 }, [refreshKey]);
 async function update(patch) {
 const d = await api('/api/auth/me/bot', { method: 'PATCH', body: patch });
 onUserChange(d.user);
 }
 return (
 <section className="card wide">
 <h2>Trading bot</h2>
 <label>
     <input type="checkbox" checked={user.botEnabled} onChange={(e) => update({ botEnabled:
 e.target.checked })} /> Bot trades for me
 </label>{' '}
 <select value={user.riskLevel} onChange={(e) => update({ riskLevel: e.target.value })}>
 <option value="low">Low risk (max 5% per trade)</option>
 <option value="medium">Medium risk (max 10%)</option>
 <option value="high">High risk (max 20%)</option>
 </select>
 <h3>Decision log</h3>
 {decisions.length === 0 && <p className="muted">No decisions yet. The bot runs every few minutes.</p>}
 <ul className="log">
 {decisions.map((d) => (
 <li key={d._id}>
 <strong className={d.action}>{d.action}</strong> {d.symbol.replace('USDT', '')}
 <span className="muted"> {new Date(d.createdAt).toLocaleTimeString()}</span>
 {/* React escapes text automatically. The model's reason is untrusted text, so we never use
  dangerouslySetInnerHTML. */}
 <div>{d.reason}</div>
 {d.guardrailNote && <small className="muted">Guardrail: {d.guardrailNote}</small>}
 </li>
 ))}
 </ul>
 </section>
 );
}
export default function Dashboard({ user, onUserChange }) {
 const prices = usePrices();
 const [refreshKey, setRefreshKey] = useState(0);
 const bump = () => setRefreshKey((k) => k + 1); // changing this number makes children reload
 return (
 <main className="layout">
 <PriceBoard prices={prices} />
 <Portfolio refreshKey={refreshKey} />
 <Deposit onDone={bump} />
 <TradeForm onDone={bump} />
 <BotPanel user={user} onUserChange={onUserChange} refreshKey={refreshKey} />
 </main>
 );
}