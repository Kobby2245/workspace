// Local-first store: everything lives in memory + IndexedDB, and syncs later if signed in.
import { iso } from './logic.js';
const map = new Map(), subs = new Set();
let db, rev = 0, idx = null, idxRev = -1;
const chan = 'BroadcastChannel' in self ? new BroadcastChannel('workspace') : null;

const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = (s, mode = 'readonly') => db.transaction(s, mode).objectStore(s);
export const uid = () => crypto.randomUUID();
export let saveError = null;

export async function open(name = 'workspace') {
  const r = indexedDB.open(name, 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore('items', { keyPath: 'id' });
    r.result.createObjectStore('meta');
    r.result.createObjectStore('versions', { autoIncrement: true }).createIndex('item', 'item');
  };
  db = await req(r);
  for (const i of await req(tx('items').getAll())) map.set(i.id, i);
  if (chan) chan.onmessage = async e => {
    if (e.data === 'reload') return location.reload();
    for (const id of e.data) { const i = await req(tx('items').get(id)); i ? map.set(id, i) : map.delete(id); }
    changed([]);
  };
  navigator.storage?.persist?.();
}
export const meta = { get: k => req(tx('meta').get(k)), set: (k, v) => req(tx('meta', 'readwrite').put(v, k)) };

function changed(ids, local) { rev++; for (const f of subs) f(ids, local); }
export const subscribe = f => (subs.add(f), () => subs.delete(f));

function persist(items) {
  const t = db.transaction('items', 'readwrite'), s = t.objectStore('items');
  items.forEach(i => s.put(i));
  return new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error); })
    .then(() => { saveError = null; chan?.postMessage(items.map(i => i.id)); })
    .catch(e => { saveError = e; changed([]); throw e; });
}
/** Local edit. */
export function put(items, { quiet } = {}) {
  items = [].concat(items);
  const now = Date.now();
  items = items.map(i => { const old = map.get(i.id); const n = { ...i, updated: Math.max(now, (old?.updated || 0) + 1), _dirty: 1 }; map.set(n.id, n); return n; });
  const p = persist(items);
  quiet ? (rev++, subs.forEach(f => f.quiet?.())) : changed(items.map(i => i.id), true);
  return p;
}
/** Apply without marking dirty (from the server). */
export async function apply(items) {
  const use = [];
  for (const i of items) {
    const old = map.get(i.id);
    if (old && old.updated >= i.updated) continue;
    if (old?._dirty && old.body && old.body !== i.body) await snapshot(old, true);
    map.set(i.id, i); use.push(i);
  }
  if (use.length) { await persist(use); changed(use.map(i => i.id)); }
  return use.length;
}
export async function markClean(sent) {
  const c = [];
  for (const s of sent) { const i = map.get(s.id); if (i && i.updated === s.updated) { const n = { ...i }; delete n._dirty; map.set(i.id, n); c.push(n); } }
  if (c.length) { await persist(c); rev++; }
}
export const dirty = () => [...map.values()].filter(i => i._dirty);
export const markAllDirty = () => { const a = [...map.values()].map(i => ({ ...i, _dirty: 1 })); a.forEach(i => map.set(i.id, i)); return persist(a); };

export const get = id => { const i = map.get(id); return i && !i.deleted ? i : undefined; };
export const live = id => { const i = get(id); return i && !i.trashed ? i : undefined; };
export const all = (...types) => [...map.values()].filter(i => !i.deleted && !i.trashed && (!types.length || types.includes(i.type)));
export const trashed = () => [...map.values()].filter(i => !i.deleted && i.trashed);
export const everything = () => [...map.values()].filter(i => !i.deleted);
export function create(type, props = {}) {
  const i = { id: uid(), type, title: '', body: '', tags: [], links: [], created: Date.now(), ...props };
  put(i); return map.get(i.id);
}
export const patch = (id, props, opt) => { const i = map.get(id); if (i) return put({ ...i, ...props }, opt); };
export const trash = id => patch(id, { trashed: Date.now() });
export const restore = id => patch(id, { trashed: 0 });
export const destroy = ids => put([].concat(ids).map(id => ({ id, type: map.get(id)?.type || 'note', deleted: true })));
export const settings = () => ({ focus: 25, rest: 5, dayStart: 7, reviewAt: '18:00', ...(get('settings') || {}) });
export const setSettings = p => put({ id: 'settings', type: 'settings', ...(get('settings') || {}), ...p });
export async function wipe() { db.close(); await req(indexedDB.deleteDatabase(db.name)); chan?.postMessage('reload'); }

// Connections: explicit links + inline links + project/goal/collection/source fields, both directions.
const FIELDS = ['project', 'goal', 'collection', 'plan', 'source', 'ref'];
const inline = body => body ? [...body.matchAll(/data-item="([^"]+)"/g)].map(m => m[1]) : [];
function index() {
  if (idxRev === rev && idx) return idx;
  const out = new Map(), back = new Map();
  for (const i of all()) {
    if (['habitlog', 'session', 'settings'].includes(i.type)) continue;
    const s = new Set([...(i.links || []), ...inline(i.body), ...FIELDS.map(f => i[f]).filter(Boolean)]);
    s.delete(i.id);
    const l = [...s].filter(live); out.set(i.id, l);
    for (const t of l) (back.get(t) || back.set(t, new Set()).get(t)).add(i.id);
  }
  idx = { out, back }; idxRev = rev; return idx;
}
export const outgoing = id => (index().out.get(id) || []).map(get);
export const backlinks = id => [...(index().back.get(id) || [])].map(get);

// Version history (kept on this device, 30 per item).
export async function snapshot(i, force) {
  if (!i?.body && !i?.title) return;
  const list = await versions(i.id), last = list[0];
  if (last && (last.body === i.body && last.title === i.title || !force && Date.now() - last.at < 6e5)) return;
  await req(tx('versions', 'readwrite').add({ item: i.id, at: Date.now(), title: i.title, body: i.body }));
  if (list.length >= 30) { const keys = await req(tx('versions').index('item').getAllKeys(i.id)); const s = tx('versions', 'readwrite'); keys.slice(0, keys.length - 30).forEach(k => s.delete(k)); }
}
export const versions = async id => (await req(tx('versions').index('item').getAll(id))).reverse();
export const today = () => iso();
