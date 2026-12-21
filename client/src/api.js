export const API_URL = import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'https://tr-c2dk.onrender.com/' : '');
let token = localStorage.getItem('token');
export function setToken(value) {
 token = value;
 if (value) localStorage.setItem('token', value);
 else localStorage.removeItem('token');
}
export const hasToken = () => Boolean(token);
// One function for every request. Errors from the server look like
// { error: { code, message, details } }, so we turn them into a normal JS Error
// that carries the code (the UI can react to e.g. 'INSUFFICIENT_FUNDS').
export async function api(path, { method = 'GET', body, idempotencyKey } = {}) {
 const headers = { 'Content-Type': 'application/json' };
 if (token) headers.Authorization = `Bearer ${token}`;
 if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
 const res = await fetch(`${API_URL}${path}`, { method, headers, body: body ? JSON.stringify(body) :undefined });
 const data = await res.json().catch(() => ({}));
 if (!res.ok) {
 const err = new Error(data.error?.message || `Request failed (${res.status})`);
 err.code = data.error?.code;
 err.status = res.status;
 throw err;
 }
 return data;
}
export const usd = (cents) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const coins = (units) => (units / 1e8).toFixed(6);
