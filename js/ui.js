// Small DOM toolkit: elements, icons, dialogs, toasts, item helpers.
import * as S from './store.js';
import { toDate, diffDays, addDays, iso } from './logic.js';

const P = {
  today: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', journal: 'M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14',
  projects: 'M3 6h6l2 2h10v11H3z', library: 'M4 4v16M8 4v16M12 4v16M16 5l4 14.5', learning: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
  goals: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7.5 12a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M12 12h.01', habits: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
  insights: 'M4 20V10M10 20V4M16 20v-7M21 20H3', star: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3-5.6 3 1.2-6.200L3 9.500l6.3-.8z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', settings: 'M4 7h10M18 7h2M14 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M4 17h2M10 17h10M6 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  plus: 'M12 5v14M5 12h14', search: 'M4 11a7 7 0 1 0 14 0 7 7 0 1 0-14 0M16 16l5 5', x: 'M6 6l12 12M18 6L6 18', menu: 'M4 7h16M4 12h16M4 17h16', check: 'M5 12.500l4.5 4.500L19 7.5',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', play: 'M7 4.500v15l12-7.500z', pause: 'M8 5v14M16 5v14', stop: 'M6 6h12v12H6z', clock: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l3 2',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', note: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5', resource: 'M4 5h16v14H4zM4 9h16M7 7h.01',
  task: 'M4 4h16v16H4zM8 12l3 3 5-6', card: 'M3 8h14v11H3zM7 8V5h14v11h-4', undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6', redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6',
  ul: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', ol: 'M10 6h10M10 12h10M10 18h10M4 4.500L5.5 4v4M4 14.500h2.500L4 18h2.5', quote: 'M6 17c3-1 4-3 4-6V7H4v5h4M16 17c3-1 4-3 4-6V7h-6v5h4', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
  history: 'M4 12a8 8 0 1 1 2.5 5.800M4 12l-2-2M4 12l2.5-2M12 8v4l3 2', map: 'M4 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 6l7-1M7 8l4 8M16.5 7L13 16',
  more: 'M5 12h.01M12 12h.01M19 12h.01', block: 'M5 4h14v7H5zM5 14h14v6H5z', cloud: 'M7 18a4 4 0 0 1 0-8 6 6 0 0 1 11.5 1.500A3.3 3.3 0 0 1 18 18z', bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4', collection: 'M4 8h16v12H4zM6 5h12M8 2h8', repeat: 'M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z'
};
export const icon = (n, size = 18) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  s.setAttribute('class', `i i-${n}`); p.setAttribute('d', P[n] || P.note); s.append(p); return s;
};
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (props instanceof Node || typeof props !== 'object' || Array.isArray(props)) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className += ' ' + v;
    else if (k === 'style') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (['value', 'checked', 'selected', 'disabled'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  const add = c => { if (c == null || c === false || c === '') return; Array.isArray(c) ? c.forEach(add) : e.append(c); };
  kids.forEach(add);
  if ('value' in (props || {}) && t === 'select') e.value = props.value;
  return e;
}
export const btn = (label, on, { icon: ic, cls = '', title, type = 'button', ...rest } = {}) =>
  h('button.btn', { class: cls + (label ? '' : ' icon'), type, onclick: on, title: title || null, 'aria-label': label ? null : title, ...rest }, ic && icon(ic, label ? 16 : 18), label && h('span', label));

export const TYPE = {
  task: ['Task', 'projects', 'task'], project: ['Project', 'projects', 'projects'], goal: ['Goal', 'goals', 'goals'], note: ['Note', 'library', 'note'], resource: ['Resource', 'library', 'resource'],
  journal: ['Journal entry', 'journal', 'journal'], plan: ['Learning plan', 'learning', 'learning'], card: ['Flashcard', 'learning', 'card'], habit: ['Habit', 'habits', 'habits'], block: ['Calendar block', 'calendar', 'block'], collection: ['Collection', 'library', 'collection']
};
export const typeName = i => TYPE[i.type]?.[0] || 'Item';
export const titleOf = i => i.type === 'card' ? (i.front || 'Flashcard') : i.title || (i.daily ? fmt(i.date, { weekday: 'short', month: 'short', day: 'numeric' }) : '') || (i.type === 'block' ? `${S.live(i.ref) ? titleOf(S.get(i.ref)) : 'Busy'}, ${fmt(i.date)}` : '') || `Untitled ${typeName(i).toLowerCase()}`;
export const href = i => i.type === 'block' ? `#/calendar?d=${i.date}` : i.type === 'collection' ? `#/library?c=${encodeURIComponent(i.id)}` : i.type === 'card' ? (i.plan && S.live(i.plan) ? `#/learning/${encodeURIComponent(i.plan)}` : '#/learning?tab=cards') : `#/${TYPE[i.type]?.[1] || 'today'}/${encodeURIComponent(i.id)}`;
export const go = x => { location.hash = typeof x === 'string' ? x : href(x); };
export const text = (html, n = 140) => { const d = new DOMParser().parseFromString((html || '').replace(/<(\/p|\/li|\/h\d|br)[^>]*>/g, ' $&'), 'text/html'); d.querySelectorAll('a[data-item]').forEach(x => { const i = S.live(x.dataset.item); if (i) x.textContent = titleOf(i); }); const t = d.body.textContent.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).trimEnd() + '…' : t; };

export const fmt = (s, o = { month: 'short', day: 'numeric' }) => toDate(s).toLocaleDateString(undefined, o);
export function rel(s) {
  const n = diffDays(s, S.today());
  if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return fmt(s, { weekday: 'long' });
  return fmt(s, { month: 'short', day: 'numeric', ...(s.slice(0, 4) !== S.today().slice(0, 4) && { year: 'numeric' }) });
}
export const dur = m => { m = Math.round(m); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`; };
export const ago = ms => { const m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : fmt(iso(new Date(ms))); };

export function modal(title, build, { wide } = {}) {
  const prev = document.activeElement;
  const d = h('dialog.modal', { class: wide ? 'wide' : '', 'aria-label': title });
  const close = () => d.close();
  d.append(h('header', h('h2', title), btn('', close, { icon: 'x', title: 'Close', cls: 'ghost' })), h('div.modal-body', build(close)));
  d.addEventListener('close', () => { d.remove(); prev?.isConnected && prev.focus?.({ preventScroll: true }); });
  let down; d.addEventListener('pointerdown', e => { down = e.target === d; });
  d.addEventListener('click', e => { if (e.target === d && down) close(); });
  document.body.append(d); d.showModal();
  d.querySelector('[autofocus]')?.focus();
  return d;
}
export const confirmBox = (title, msg, yes) => new Promise(ok => {
  let r = false;
  modal(title, close => [h('p', msg), h('div.row.end', btn('Cancel', close), btn(yes, () => { r = true; close(); }, { cls: 'primary', autofocus: true }))]).addEventListener('close', () => ok(r));
});
export function toast(msg, action, fn) {
  const box = document.getElementById('toasts');
  const t = h('div.toast', h('span', msg), action && btn(action, () => { fn(); t.remove(); }, { cls: 'ghost' }));
  box.append(t); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.remove(), action ? 7000 : 3500);
}
export const field = (label, el, hint) => h('label.field', h('span', label), el, hint && h('small', hint));
export const select = (value, opts, on, props = {}) => h('select', { value: value ?? '', onchange: e => on(e.target.value), ...props }, opts.map(([v, l]) => h('option', { value: v }, l)));
export const pick = (type, none) => [['', none], ...S.all(type).filter(i => i.status !== 'done').sort((a, b) => titleOf(a).localeCompare(titleOf(b))).map(i => [i.id, titleOf(i)])];
export const pickWith = (type, none, cur) => { const p = pick(type, none), c = cur && S.live(cur); return c && !p.some(x => x[0] === cur) ? [...p, [cur, titleOf(c)]] : p; };
export const tabs = (list, cur, on, label = 'View') => h('div.tabs', { role: 'group', 'aria-label': label }, list.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === cur), onclick: () => on(v) }, l)));
export const empty = (ic, title, msg, ...acts) => h('div.empty', h('span.empty-i', icon(ic, 24)), h('h3', title), msg && h('p', msg), acts.length ? h('div.row', acts) : null);
export const head = (title, sub, ...acts) => h('header.page', h('div', h('h1', title), sub && h('p', sub)), h('div.row', acts));
export const bar = (v, label) => h('div.bar', { role: 'progressbar', 'aria-label': label, 'aria-valuenow': Math.round(v * 100), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: `${v * 100}%` } }));
export function ring(v, size = 72, label = '') {
  const e = h('div.ring', { style: { '--v': v * 360 + 'deg', '--s': size + 'px' }, role: 'img', 'aria-label': `${label} ${Math.round(v * 100)}%` }, h('b', `${Math.round(v * 100)}%`)); return e;
}
export const star = i => h('button.star', { type: 'button', 'aria-pressed': String(!!i.fav), 'aria-label': i.fav ? 'Remove from favorites' : 'Add to favorites', title: 'Favorite', onclick: e => { e.stopPropagation(); S.patch(i.id, { fav: !i.fav }); } }, icon('star'));
export const chip = (i, extra) => h('a.chip', { href: href(i), 'data-type': i.type }, icon(TYPE[i.type]?.[2] || 'note', 14), h('span', titleOf(i)), extra);
export const remove = (i, back) => { S.trash(i.id); toast(`Moved “${titleOf(i).slice(0, 40)}” to Trash`, 'Undo', () => S.restore(i.id)); if (back) go(back); };
export const download = (name, data) => { const a = h('a', { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
export { addDays };
