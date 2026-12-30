// Quick capture and search.
import * as S from './store.js';
import { h, icon, btn, modal, tabs, toast, go, rel, titleOf, typeName, TYPE, text, select } from './ui.js';
import { parseCapture, esc } from './logic.js';
import { findItems } from './editor.js';
import { dailyPage } from './actions.js';

export function capture(init = {}) {
  let kind = init.kind || 'auto';
  modal('Capture', close => {
    const inp = h('textarea', { rows: 3, autofocus: true, 'aria-label': 'What’s on your mind?', placeholder: 'Call Sam tomorrow 3pm #home !high' }); inp.value = init.text || '';
    const info = h('div.parsed', { 'aria-live': 'polite' }), bar = h('div');
    const read = () => {
      const p = parseCapture(inp.value.trim().split('\n')[0] || '', S.today(), S.all('project').filter(x => x.status !== 'done'));
      if (init.project && !p.project) p.project = init.project;
      const k = kind === 'auto' ? p.kind : kind; return { p, k };
    };
    const paint = () => {
      bar.replaceChildren(tabs([['auto', 'Auto'], ['task', 'Task'], ['thought', 'Journal'], ['note', 'Note'], ['resource', 'Link']], kind, v => { kind = v; paint(); inp.focus(); }, 'Capture as'));
      info.replaceChildren(); if (!inp.value.trim()) return void info.append(h('span.hint', kind === 'thought' ? 'Added to today’s journal page' : 'Dates, times, #tags, !high, @Project and “every week” are understood'));
      const { p, k } = read(), c = (ic, t) => info.append(h('span.tag', icon(ic, 13), t));
      c(k === 'thought' ? 'journal' : TYPE[k][2], k === 'thought' ? 'Journal' : TYPE[k][0]);
      if (k === 'task') { if (p.due) c('calendar', rel(p.due) + (p.time ? ` ${p.time}` : '')); if (p.repeat) c('repeat', p.repeat); if (p.priority) c('star', p.priority); }
      if (k === 'task' || k === 'resource') { if (p.project) c('projects', titleOf(S.get(p.project))); p.tags.forEach(t => c('link', '#' + t)); }
    };
    const save = e => {
      e?.preventDefault(); const raw = inp.value.trim(); if (!raw) return inp.focus();
      const { p, k } = read(), lines = raw.split('\n'), rest = lines.slice(1).filter(l => l.trim()).map(l => `<p>${esc(l)}</p>`).join('');
      let i;
      if (k === 'task') i = S.create('task', { title: p.title, tags: p.tags, due: p.due || '', time: p.time || '', repeat: p.repeat || '', priority: p.priority || 'normal', project: p.project || '', status: 'open', body: rest });
      else if (k === 'resource') { const u = p.url || (raw.match(/https?:\/\/\S+/) || [])[0]; if (!u) return toast('Paste a web address for a link'); i = S.create('resource', { title: init.title || p.title || u, url: u, state: 'unread', project: p.project || '', body: (init.quote ? `<blockquote>${esc(init.quote)}</blockquote>` : '') + rest }); }
      else if (k === 'note') i = S.create('note', { title: lines[0].slice(0, 160), body: rest, project: init.project || '' });
      else { const id = dailyPage(), d = S.get(id), t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); S.patch(id, { body: (d.body || '') + `<p><b>${esc(t)}</b> ${lines.map(esc).join('<br>')}</p>` }); i = S.get(id); }
      close(); toast(`${k === 'thought' ? 'Added to today’s page' : typeName(i) + ' saved'}`, 'Open', () => go(i));
    };
    inp.addEventListener('input', paint); inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) save(e); });
    paint();
    return h('form.capture', { onsubmit: save }, bar, inp, info, h('div.row.end', h('span.hint', 'Shift+Enter for a new line'), btn('Save', null, { cls: 'primary', type: 'submit' })));
  });
}

export function search() {
  modal('Search', close => {
    const q = h('input', { type: 'search', autofocus: true, placeholder: 'Search everything, including inside notes', 'aria-label': 'Search' }), list = h('div.results'); let sel = 0, hits = [];
    const paint = () => {
      hits = findItems(q.value, 30); sel = Math.max(0, Math.min(sel, hits.length - 1));
      list.replaceChildren(...(hits.length ? hits.map((i, n) => h('a', { href: hrefFor(i), class: n === sel ? 'on' : '', onclick: close }, icon(TYPE[i.type][2], 17), h('span', h('b', titleOf(i)), h('small', snippet(i, q.value))), h('em', typeName(i)))) : [h('p.hint', 'Nothing matches. Try fewer words.')]));
      list.children[sel]?.scrollIntoView?.({ block: 'nearest' });
    };
    q.addEventListener('input', () => { sel = 0; paint(); });
    q.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; paint(); }
      if (e.key === 'Enter' && hits[sel]) { e.preventDefault(); close(); go(hits[sel]); }
    });
    paint(); return [q, list];
  }, { wide: true });
}
import { href as hrefFor } from './ui.js';
function snippet(i, q) {
  const t = text(i.body, 1e5) || i.back || i.url || '', w = q.toLowerCase().split(/\s+/)[0], at = w ? t.toLowerCase().indexOf(w) : -1;
  return at > 50 ? '…' + t.slice(at - 40, at + 90) : t.slice(0, 120);
}
