// Two-way sync with Supabase over its REST API. Newest edit wins, per item.
import { SUPABASE_URL as URL_, SUPABASE_KEY as KEY, TABLE } from './config.js';
import * as S from './store.js';
const SK = 'ws-session';
export const state = { status: 'local', error: '', last: 0 };
const subs = new Set(); export const onState = f => subs.add(f);
const set = (status, error = '') => { state.status = status; state.error = error; subs.forEach(f => f()); };
const session = () => { try { return JSON.parse(localStorage.getItem(SK)); } catch { return null; } };
export const user = () => session()?.user || null;

async function auth(path, body, token) {
  const r = await fetch(`${URL_}/auth/v1/${path}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.msg || j.error_description || j.message || `Sign-in service returned ${r.status}`), { status: r.status });
  return j;
}
const keep = j => localStorage.setItem(SK, JSON.stringify({ access: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000, user: { id: j.user.id, email: j.user.email } }));

export async function signIn(email, password) {
  const j = await auth('token?grant_type=password', { email, password });
  const owner = await S.meta.get('owner');
  if (owner && owner !== j.user.id) throw new Error('This device holds another account’s workspace. Export a backup and erase this device in Settings first.');
  keep(j);
  if (!owner) { await S.meta.set('owner', j.user.id); await S.meta.set('cursor', 0); await S.markAllDirty(); }
  await run();
}
export async function signOut() {
  const s = session(); localStorage.removeItem(SK); set('local');
  if (s) await auth('logout?scope=local', {}, s.access).catch(() => {});
}
const lock = (n, f) => navigator.locks ? navigator.locks.request(n, f) : f();
async function token() {
  return lock('ws-auth', async () => {
    const s = session(); if (!s) throw Object.assign(new Error('Signed out'), { status: 401 });
    if (s.exp - Date.now() > 60000) return s.access;
    try { keep(await auth('token?grant_type=refresh_token', { refresh_token: s.refresh })); }
    catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) { localStorage.removeItem(SK); throw new Error('Your session ended. Sign in again to keep syncing.'); } throw e; }
    return session().access;
  });
}
async function rest(path, opt = {}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { ...opt, headers: { apikey: KEY, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...opt.headers } });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || `Sync failed (${r.status})`); }
  return r;
}
let running = null, again = false;
export function run() {
  if (!user()) { if (state.status !== 'error') set('local'); return Promise.resolve(); }
  if (!navigator.onLine) { set('offline'); return Promise.resolve(); }
  if (running) { again = true; return running; }
  return running = lock('ws-sync', cycle).finally(() => { running = null; if (again) { again = false; run(); } });
}
async function cycle() {
  set('syncing');
  try {
    // Pull first, re-reading a small overlap so rows committed out of order are never missed.
    let cur = (await S.meta.get('cursor')) || 0, from = Math.max(0, cur - 100);
    for (;;) {
      const rows = await (await rest(`${TABLE}?select=id,type,data,updated_ms,deleted,rev&rev=gt.${from}&order=rev.asc&limit=500`)).json();
      await S.apply(rows.map(r => r.deleted ? { id: r.id, type: r.type, deleted: true, updated: r.updated_ms } : { ...r.data, id: r.id, type: r.type, updated: r.updated_ms }));
      if (rows.length) { from = rows.at(-1).rev; if (from > cur) await S.meta.set('cursor', cur = from); }
      if (rows.length < 500) break;
    }
    for (let d = S.dirty(); d.length; d = S.dirty()) {
      const batch = d.slice(0, 200);
      await rest(`${TABLE}?on_conflict=user_id,id`, {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(batch.map(({ _dirty, updated, ...i }) => ({ id: i.id, type: i.type, data: i.deleted ? {} : i, updated_ms: updated, deleted: !!i.deleted })))
      });
      await S.markClean(batch);
    }
    state.last = Date.now(); set('synced');
  } catch (e) { set(navigator.onLine && !(e instanceof TypeError) ? 'error' : 'offline', e.message); }
}
let t;
export function start() {
  const soon = () => { clearTimeout(t); t = setTimeout(run, 1500); };
  const on = (ids, local) => local && soon(); on.quiet = soon; S.subscribe(on);
  addEventListener('online', run); addEventListener('offline', () => user() && set('offline'));
  document.addEventListener('visibilitychange', run);
  setInterval(() => document.visibilityState === 'visible' && run(), 60000);
  run();
}
