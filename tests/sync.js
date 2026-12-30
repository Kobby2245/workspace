// Sync engine against an in-memory stand-in that follows the same rules as supabase/schema.sql.
import * as S from '../js/store.js';
import * as Sync from '../js/sync.js';
const out = [], eq = (n, a, b) => out.push(`${JSON.stringify(a) === JSON.stringify(b) ? 'ok  ' : 'FAIL'} ${n}  ${JSON.stringify(a)}`);
const rows = new Map(); let rev = 0, refreshes = 0, fail = 0, slow = null, posts = 0;
const write = r => { const o = rows.get(r.id); if (o && r.updated_ms < o.updated_ms) return; rows.set(r.id, { ...r, rev: ++rev }); };
const real = window.fetch, json = (b, s = 200) => new Response(b == null ? null : JSON.stringify(b), { status: s });
window.fetch = async (u, o = {}) => {
  u = new URL(u, location.href); if (!u.hostname.endsWith('supabase.co')) return real(u, o);
  if (fail) { fail--; throw new TypeError('network'); }
  if (u.pathname.startsWith('/auth/')) { if (/refresh/.test(u.search)) refreshes++; const b = JSON.parse(o.body || '{}'); if (b.password === 'bad') return json({ msg: 'Invalid login credentials' }, 400); return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: b.email === 'two@example.test' ? 'u2' : 'u1', email: b.email || 'one@example.test' } }); }
  if (o.method === 'POST') { posts++; if (slow) await slow(); JSON.parse(o.body).forEach(write); return json(null, 201); }
  const gt = +u.searchParams.get('rev').slice(3); return json([...rows.values()].filter(r => r.rev > gt).sort((a, b) => a.rev - b.rev).slice(0, +u.searchParams.get('limit')));
};
const saved = localStorage.getItem('ws-session'); localStorage.removeItem('ws-session');
await S.open('workspace-sync-test');
try {
  const a = S.create('note', { title: 'written before signing in' });
  let e = ''; await Sync.signIn('one@example.test', 'bad').catch(x => { e = x.message; }); eq('wrong password is reported', e, 'Invalid login credentials');
  await Sync.signIn('one@example.test', 'ok'); eq('existing work uploads on first sign-in', [rows.get(a.id)?.data.title, S.dirty().length, Sync.state.status], ['written before signing in', 0, 'synced']);
  write({ id: 'r1', type: 'note', data: { title: 'from phone', type: 'note' }, updated_ms: Date.now(), deleted: false }); await Sync.run(); eq('remote item arrives', S.get('r1')?.title, 'from phone');
  S.patch('r1', { title: 'edited here' }); write({ id: 'r1', type: 'note', data: { title: 'older phone edit' }, updated_ms: Date.now() - 9e5, deleted: false }); await Sync.run(); eq('newer local edit wins', [S.get('r1').title, rows.get('r1').data.title], ['edited here', 'edited here']);
  S.patch('r1', { title: 'stale local', body: '<p>keep me</p>' }); write({ id: 'r1', type: 'note', data: { title: 'newer phone edit', body: '<p>b</p>' }, updated_ms: Date.now() + 5000, deleted: false }); await Sync.run(); eq('newer remote edit wins, local text kept in history', [S.get('r1').title, (await S.versions('r1'))[0]?.body], ['newer phone edit', '<p>keep me</p>']);
  slow = async () => { slow = null; S.patch(a.id, { title: 'typed during upload' }); }; S.patch(a.id, { title: 'first' }); await Sync.run(); eq('edit made during upload is not lost', [rows.get(a.id).data.title, S.dirty().length], ['typed during upload', 0]);
  S.destroy(a.id); await Sync.run(); eq('deletion syncs', [rows.get(a.id).deleted, S.get(a.id) === undefined], [true, true]);
  write({ id: 'r1', type: 'note', data: {}, updated_ms: Date.now() + 9000, deleted: true }); await Sync.run(); eq('remote deletion applies', S.get('r1') === undefined, true);
  await S.put(Array.from({ length: 1203 }, (_, i) => ({ id: 'bulk' + i, type: 'note', title: 'n' + i }))); posts = 0; await Sync.run(); eq('large upload is batched', [posts, [...rows.keys()].filter(k => k.startsWith('bulk')).length], [7, 1203]);
  await S.meta.set('cursor', 0); for (let i = 0; i < 1100; i++) write({ id: 'p' + i, type: 'note', data: { title: 'p' }, updated_ms: Date.now(), deleted: false }); await Sync.run(); eq('large download pages through', S.all('note').filter(n => n.id.startsWith('p')).length, 1100);
  fail = 1; S.create('note', { title: 'offline note' }); await Sync.run(); const off = [Sync.state.status, S.dirty().length]; await Sync.run(); eq('network failure keeps the change and retries', [...off, S.dirty().length], ['offline', 1, 0]);
  const s = JSON.parse(localStorage.getItem('ws-session')); s.exp = 0; localStorage.setItem('ws-session', JSON.stringify(s)); refreshes = 0; await Sync.run(); eq('expired session refreshes once', [refreshes, Sync.state.status], [1, 'synced']);
  await Sync.signOut(); e = ''; await Sync.signIn('two@example.test', 'ok').catch(x => { e = x.message; }); eq('a different account cannot mix into this device', [/another account/.test(e), Sync.user()], [true, null]);
} catch (e) { out.push('FAIL threw ' + e.stack); }
window.fetch = real;
const { SUPABASE_URL, SUPABASE_KEY, TABLE } = await import('../js/config.js');
const live = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?select=id&limit=1`, { headers: { apikey: SUPABASE_KEY } }).then(async r => [r.status, (await r.json()).message]).catch(e => ['unreachable', e.message]);
eq('live database reachable and refuses anonymous reads', live[0] === 401 && /permission denied/.test(live[1]), true); out.push('     ' + JSON.stringify(live));
saved ? localStorage.setItem('ws-session', saved) : localStorage.removeItem('ws-session'); indexedDB.deleteDatabase('workspace-sync-test');
const bad = out.filter(x => x.startsWith('FAIL')).length; document.getElementById('o').textContent = `${bad} failed\n${out.join('\n')}`; document.title = bad ? 'FAIL' : 'Sync tests pass';
