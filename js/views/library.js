import * as S from '../store.js';
import { h, icon, btn, head, empty, tabs, go, titleOf, href, text, star, ago, modal, field, confirmBox, select, TYPE, toast } from '../ui.js';
import { capture } from '../capture.js';
import { findItems } from '../editor.js';
import { graph } from './graph.js';
let tab = 'items', coll = '', tag = '', q = '', kind = '';
function collDialog(c) {
  modal(c ? 'Edit collection' : 'New collection', close => {
    const i = h('input', { value: c?.title || '', required: true, autofocus: true });
    return h('form', { onsubmit: e => { e.preventDefault(); const t = i.value.trim(); if (!t) return; if (c) S.patch(c.id, { title: t }); else coll = S.create('collection', { title: t }).id; close(); } }, field('Name', i),
      h('div.row.end', c && btn('Delete', () => { S.trash(c.id); coll = ''; close(); toast('Collection moved to Trash. Its items are kept.', 'Undo', () => S.restore(c.id)); }), btn('Save', null, { cls: 'primary', type: 'submit' })));
  });
}
export default function library({ rerender, params, cleanup }) {
  if (params.has('c')) { coll = params.get('c'); tab = 'items'; history.replaceState(null, '', '#/library'); }
  if (params.has('tab')) { tab = params.get('tab'); history.replaceState(null, '', '#/library'); }
  const all = S.all('note', 'resource'), cols = S.all('collection').sort((a, b) => a.title.localeCompare(b.title)), tags = {};
  if (coll && coll !== '-' && !S.live(coll)) coll = '';
  all.forEach(i => (i.tags || []).forEach(t => { tags[t] = (tags[t] || 0) + 1; }));
  const actions = [btn('Save a link', () => capture({ kind: 'resource' }), { icon: 'link' }), btn('New note', () => go(S.create('note', { collection: coll === '-' ? '' : coll })), { icon: 'plus', cls: 'primary' })];
  const top = [head('Library', 'Notes and links, and how they connect.', ...actions), tabs([['items', 'Shelves'], ['map', 'Connection map']], tab, v => { tab = v; rerender(); })];
  if (tab === 'map') return h('div', top, graph(cleanup));
  const grid = h('div.shelf'), input = h('input', { type: 'search', placeholder: 'Filter notes and links', 'aria-label': 'Filter library', value: q, oninput: e => { q = e.target.value; fill(); } });
  function fill() {
    let l = q.trim() ? findItems(q, 200, ['note', 'resource']) : [...all].sort((a, b) => !!b.fav - !!a.fav || b.updated - a.updated);
    l = l.filter(i => (!coll || (coll === '-' ? !S.live(i.collection) : i.collection === coll)) && (!tag || (i.tags || []).includes(tag)) && (!kind || i.type === kind));
    grid.replaceChildren(...(l.length ? l.slice(0, 300).map(i => { const n = S.outgoing(i.id).length + S.backlinks(i.id).length; let host = ''; try { host = new URL(i.url).hostname.replace('www.', ''); } catch {}
      return h('article.vol', { 'data-type': i.type }, h('div.row.between', h('small', icon(TYPE[i.type][2], 13), i.type === 'resource' ? host || 'Link' : 'Note'), star(i)), h('h3', h('a', { href: href(i) }, titleOf(i))), h('p', text(i.body, 150)), h('footer', h('span', ago(i.updated)), n ? h('span', icon('map', 12), String(n)) : null, i.type === 'resource' && i.state && h('span', { unread: 'To read', reading: 'Reading', done: 'Read' }[i.state]), (i.tags || []).slice(0, 3).map(t => h('span', '#' + t)))); })
      : [empty('library', q || coll || tag || kind ? 'Nothing matches' : 'Your shelves are empty', q || tag || kind ? 'Try a different filter.' : 'Write a note, or save a link to read later.')]));
  }
  fill();
  return h('div', top, h('div.libbar', input, select(kind, [['', 'Notes and links'], ['note', 'Notes'], ['resource', 'Links']], v => { kind = v; rerender(); }, { 'aria-label': 'Type' }), Object.keys(tags).length ? select(tag, [['', 'Any tag'], ...Object.entries(tags).sort((a, b) => b[1] - a[1]).map(([t, n]) => [t, `#${t} (${n})`])], v => { tag = v; rerender(); }, { 'aria-label': 'Tag' }) : null),
    h('div.row.wrap.colls', h('button', { type: 'button', 'aria-pressed': String(!coll), onclick: () => { coll = ''; rerender(); } }, 'All'), h('button', { type: 'button', 'aria-pressed': String(coll === '-'), onclick: () => { coll = '-'; rerender(); } }, 'Unfiled'), cols.map(c => h('button', { type: 'button', 'aria-pressed': String(coll === c.id), onclick: () => { coll = c.id; rerender(); } }, titleOf(c))), btn('Collection', () => collDialog(), { icon: 'plus', cls: 'ghost sm' }), coll && coll !== '-' && btn('Edit', () => collDialog(S.get(coll)), { cls: 'ghost sm' })), grid);
}
