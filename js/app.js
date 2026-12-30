import * as S from './store.js';
import * as Sync from './sync.js';
import { h, icon, btn, go, toast, empty, titleOf, TYPE } from './ui.js';
import { capture, search } from './capture.js';
import { startClock, choose, paint as paintFocus } from './focus.js';
import { startReminders } from './remind.js';
import { todayTasks, dueCards } from './actions.js';
import today from './views/today.js';
import calendar from './views/calendar.js';
import journal from './views/journal.js';
import projects from './views/projects.js';
import library from './views/library.js';
import learning from './views/learning.js';
import goals from './views/goals.js';
import habits from './views/habits.js';
import insights from './views/insights.js';
import itemView, { adder } from './views/item.js';
import { favorites, trash, settings } from './views/misc.js';

const V = { today, calendar, journal, projects, library, learning, goals, habits, insights, favorites, trash, settings };
const NAV = [['Plan', [['today', 'Today'], ['calendar', 'Calendar'], ['projects', 'Projects']]], ['Think', [['journal', 'Journal'], ['library', 'Library'], ['learning', 'Learning']]], ['Grow', [['goals', 'Goals'], ['habits', 'Habits'], ['insights', 'Insights']]]];
const main = document.getElementById('main'), side = document.getElementById('side');
let cleanups = [], lastKey = '', pending = false, pointer = false, queued = 0;

function route() {
  const [path, q] = location.hash.replace(/^#\/?/, '').split('?'), [view, id] = path.split('/');
  let key; try { key = id && decodeURIComponent(id); } catch {}
  return { view: V[view] ? view : view === 'clip' ? 'clip' : 'today', id: key, params: new URLSearchParams(q || '') };
}
function render() {
  queued = 0; pending = false;
  const r = route();
  if (r.view === 'clip') { const p = r.params; history.replaceState(null, '', '#/library'); const u = p.get('u') || ''; if (/^https?:/i.test(u)) capture({ kind: 'resource', text: u, title: (p.get('t') || '').slice(0, 200), quote: (p.get('q') || '').slice(0, 1500) }); return render(); }
  const key = r.view + '/' + (r.id || ''), y = scrollY, same = key === lastKey, refocus = same && adder.refocus; adder.refocus = '';
  const af = same && document.activeElement?.closest?.('#main') ? document.activeElement.getAttribute('aria-label') : null;
  cleanups.splice(0).forEach(f => f());
  const ctx = { rerender: schedule, params: r.params, cleanup: f => cleanups.push(f) };
  let el;
  try { const item = r.id && S.get(r.id); el = r.id ? (item && TYPE[item.type] ? itemView({ ...ctx, item }) : empty('search', 'That item isn’t here', 'It may have been deleted, or hasn’t synced to this device yet.', btn('Go to Today', () => go('#/today')))) : V[r.view](ctx); }
  catch (e) { console.error(e); el = empty('x', 'This page couldn’t be shown', 'Your content is safe. Try another section or reload.', btn('Reload', () => location.reload())); }
  document.body.dataset.view = r.view; document.body.classList.remove('nav-open'); main.replaceChildren(el);
  if (same) { scrollTo(0, y); const f = refocus || af; if (f) [...main.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === f)?.focus({ preventScroll: true }); } else { scrollTo(0, 0); if (lastKey && document.activeElement === document.body) main.focus({ preventScroll: true }); }
  lastKey = key; nav(r.view);
}
const typing = () => { const a = document.activeElement; return main.contains(a) && (a.isContentEditable || a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' && !['checkbox', 'button', 'file'].includes(a.type)); };
function schedule() { if (!queued) queued = requestAnimationFrame(render); if (document.hidden) { cancelAnimationFrame(queued); render(); } }
// Never rebuild the page under someone's cursor: wait until they leave the field.
function dataChanged() { nav(route().view); if (typing() || pointer) pending = true; else schedule(); }
const settle = () => setTimeout(() => { if (pending && !typing() && !pointer) schedule(); }, 60);
main.addEventListener('focusout', settle);
addEventListener('pointerdown', () => { pointer = true; }, true);
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { pointer = false; settle(); }, true);

function nav(view) {
  const n = { today: todayTasks().length, learning: dueCards().length }, a = (v, l) => h('a', { href: `#/${v}`, 'aria-current': v === view ? 'page' : null, 'data-v': v }, icon(v === 'favorites' ? 'star' : v), h('span', l), n[v] ? h('small', { 'aria-label': `${n[v]} waiting` }, String(n[v])) : null);
  const st = Sync.state, u = Sync.user();
  side.replaceChildren(h('a.brand', { href: '#/today' }, h('img', { src: 'icons/icon.svg', alt: '', width: 26, height: 26 }), 'Workspace'),
    NAV.map(([g, l]) => h('div.ng', h('h2', g), l.map(x => a(...x)))).reduce((f, x) => (f.append(x), f), document.createDocumentFragment()),
    h('div.ng.foot', a('favorites', 'Favorites'), a('trash', 'Trash'), a('settings', 'Settings')),
    h('a.sync', { href: '#/settings', 'data-s': S.saveError ? 'error' : st.status }, h('i'), S.saveError ? 'Couldn’t save on this device' : !u ? 'Saved on this device' : { synced: 'Synced', syncing: 'Syncing…', offline: 'Offline, saved here', error: 'Sync problem', local: 'Signed in' }[st.status]));
  document.getElementById('crumb').textContent = [...NAV.flatMap(x => x[1]), ['favorites', 'Favorites'], ['trash', 'Trash'], ['settings', 'Settings']].find(x => x[0] === view)?.[1] || '';
  for (const l of document.querySelectorAll('#dock a')) l.dataset.v === view ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current');
}
let g = 0;
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) search(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest('input,textarea,select,[contenteditable]')) return;
  const k = e.key.toLowerCase();
  if (Date.now() - g < 1200) { g = 0; const v = { t: 'today', c: 'calendar', j: 'journal', p: 'projects', l: 'library', s: 'learning', g: 'goals', h: 'habits', i: 'insights' }[k]; if (v) { e.preventDefault(); return go(`#/${v}`); } }
  if (k === 'g') g = Date.now(); else if (k === 'c') { e.preventDefault(); capture(); } else if (k === 'f') { e.preventDefault(); choose(); } else if (k === '/') { e.preventDefault(); search(); }
});

async function boot() {
  try { await S.open(); } catch (e) { console.error(e); main.replaceChildren(empty('x', 'Storage isn’t available', 'Workspace keeps your content in this browser. Private windows can block that. Open it in a normal window.')); return; }
  const share = new URLSearchParams(location.search);
  if (share.has('share') || share.has('text') || share.has('url')) { const u = [share.get('url'), share.get('text')].join(' ').match(/https?:\/\/\S+/)?.[0], t = share.get('share') || ''; history.replaceState(null, '', location.pathname + '#/today'); setTimeout(() => capture(u ? { kind: 'resource', text: u, title: t } : { text: [t, share.get('text')].filter(Boolean).join('\n') }), 50); }
  const top = document.getElementById('top');
  top.append(btn('', () => document.body.classList.toggle('nav-open'), { icon: 'menu', title: 'Menu', cls: 'ghost menu' }), h('b', { id: 'crumb' }), h('button.find', { type: 'button', onclick: search, 'aria-label': 'Search' }, icon('search', 16), h('span', 'Search'), h('kbd', 'Ctrl K')), h('div', { id: 'focusbar' }), btn('Capture', () => capture(), { icon: 'plus', cls: 'primary cap', title: 'Capture (C)' }));
  document.getElementById('dock').append(...[['today', 'Today'], ['calendar', 'Calendar'], ['projects', 'Projects'], ['journal', 'Journal'], ['library', 'Library']].map(([v, l]) => h('a', { href: `#/${v}`, 'data-v': v }, icon(v, 21), h('span', l))));
  document.getElementById('skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
  document.getElementById('shade').addEventListener('click', () => document.body.classList.remove('nav-open'));
  S.subscribe(dataChanged); Sync.onState(() => { nav(route().view); if (route().view === 'settings') dataChanged(); });
  addEventListener('hashchange', render); addEventListener('pagehide', () => cleanups.forEach(f => f()));
  document.addEventListener('visibilitychange', () => { if (document.hidden) document.activeElement?.blur?.(); else dataChanged(); });
  let day = S.today(); setInterval(() => { if (S.today() !== day) { day = S.today(); dataChanged(); } }, 30000);
  render(); startClock(); startReminders(); Sync.start();
  if ('serviceWorker' in navigator && !new URLSearchParams(location.search).has('nosw')) navigator.serviceWorker.register('sw.js').then(r => r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('A new version is ready', 'Reload', () => location.reload()); }); })).catch(e => console.warn('Offline mode unavailable', e));
}
boot();
