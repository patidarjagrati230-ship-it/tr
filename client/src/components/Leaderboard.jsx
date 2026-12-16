import { useEffect, useState } from 'react';
import { api, usd } from '../api.js';
export default function Leaderboard() {
 const [data, setData] = useState(null);
 const [error, setError] = useState('');
 useEffect(() => {
 api('/api/leaderboard').then(setData).catch((e) => setError(e.message));
 }, []);
 if (error) return <p className="error center">{error}</p>;
 if (!data) return <p className="center">Loading...</p>;
 return (
 <main className="layout">
 <section className="card wide">
 <h2>Leaderboard (return on money loaded)</h2>
 <table>
 <thead><tr><th>#</th><th>Name</th><th>Value</th><th>Return</th></tr></thead>
 <tbody>
 {data.leaderboard.map((r, i) => (
 <tr key={i}><td>{i + 1}</td><td>{r.name}</td><td>{usd(r.valueCents)}</td>
 <td className={r.returnPct >= 0 ? 'up' : 'down'}>{r.returnPct}%</td></tr>
 ))}
 </tbody>
 </table>
 <h3>Benchmark: buy and hold for 7 days</h3>
 <p className="muted">
 {Object.entries(data.buyAndHold7d).map(([a, v]) => `${a}: ${v === null ? 'n/a' : v +
 '%'}`).join(' ')}
 </p>
 </section>
 </main>
 );
}
