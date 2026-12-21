import { useState } from 'react';
import { api, setToken } from '../api.js';
export default function Auth({ onLogin }) {
    const [mode, setMode] = useState('login');
    const [form, setForm] = useState({ email: '', name: '', password: '' });
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
    async function submit(e) {
        e.preventDefault();
        setError('');
        setBusy(true);
        try {
            const body = mode === 'login' ? { email: form.email, password: form.password } : form;
            const data = await api(`/api/auth/${mode}`, { method: 'POST', body });
            setToken(data.token);
            onLogin(data.user);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <form className="card auth" onSubmit={submit}>
            <h1>TradeLab</h1>
            <p className="muted">Paper trading with a news-reading bot. No real money.</p>
            <input placeholder="Email" type="email" value={form.email} onChange={set('email')} required />
            {mode === 'register' && <input placeholder="Display name" value={form.name} onChange={set('name')}
                required minLength={2} />}
            <input placeholder="Password (8+ characters)" type="password" value={form.password}
                onChange={set('password')} required minLength={8} />
            {error && <p className="error">{error}</p>}
            <button disabled={busy}>{mode === 'login' ? 'Log in' : 'Create account'}</button>
            <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' :
                'login')}>
                {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
            </button>
        </form>
    );
}

