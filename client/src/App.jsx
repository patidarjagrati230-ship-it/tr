import { useEffect, useState } from 'react';
import { api, setToken, hasToken } from './api.js';
import Auth from './components/Auth.jsx';
import Dashboard from './components/Dashboard.jsx';
import Leaderboard from './components/Leaderboard.jsx';
export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(hasToken());
  const [tab, setTab] = useState('trade');
  // On first load: if we have a saved token, ask the server who we are.
  useEffect(() => {
    if (!hasToken()) return;
    api('/api/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, []);
  function logout() {
    setToken(null);
    setUser(null);
  }
  if (loading) return <p className="center">Loading...</p>;
  if (!user) return <Auth onLogin={setUser} />;
  return (
    <div className="app">
      <header>
        <h1>TradeLab</h1>
        <nav>
          <button className={tab === 'trade' ? 'active' : ''} onClick={() => setTab('trade')}>Trade</button>
          <button className={tab === 'board' ? 'active' : ''} onClick={() =>
            setTab('board')}>Leaderboard</button>
        </nav>
        <span>{user.name} <button onClick={logout}>Log out</button></span>
      </header>
      <p className="banner">Simulation only. Fake money, real market prices. Not financial advice.</p>
      {tab === 'trade' ? <Dashboard user={user} onUserChange={setUser} /> : <Leaderboard />}
    </div>
  );
}