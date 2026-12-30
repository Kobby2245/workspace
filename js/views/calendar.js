// Week and day planner. Drag tasks onto the grid; drag blocks to move; pull the lower edge to resize.
import * as S from '../store.js';
import { h, icon, btn, head, tabs, modal, field, select, titleOf, href, fmt, dur, toast, go, pick } from '../ui.js';
import { addDays, weekStart, hhmm, mins, isDate } from '../logic.js';
import { blocksOn, todayTasks, setStatus } from '../actions.js';
import { begin } from '../focus.js';
const H = 52, SNAP = 15; let view = null, day = null, scroll = null;
const snap = m => Math.round(m / SNAP) * SNAP, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function blockDialog(b = {}) {
  modal(b.id ? 'Edit block' : 'Plan time', close => {
    const v = { kind: 'event', date: S.today(), start: 540, dur: 60, title: '', ref: '', ...b };
    const title = h('input', { value: v.title || '', placeholder: 'What is this time for?', autofocus: !b.id }), date = h('input', { type: 'date', value: v.date, required: true }), start = h('input', { type: 'time', value: hhmm(v.start), required: true, step: 300 }), len = select(String(v.dur), [...new Set([15, 30, 45, 60, 90, 120, 180, 240, v.dur])].sort((a, z) => a - z).map(x => [String(x), dur(x)]), () => {});
    const items = [['', 'Nothing linked'], ...S.all('task', 'plan', 'project').filter(i => i.status !== 'done' || i.id === v.ref).sort((a, z) => titleOf(a).localeCompare(titleOf(z))).map(i => [i.id, `${i.type === 'plan' ? 'Study: ' : i.type === 'project' ? 'Project: ' : ''}${titleOf(i)}`])];
    const ref = select(v.ref, items, () => {});
    const r = S.live(v.ref);
    return h('form', { onsubmit: e => {
      e.preventDefault(); if (!isDate(date.value)) return; const it = S.live(ref.value), s = mins(start.value), d = Math.min(+len.value, 1440 - s);
      const n = { title: title.value.trim(), date: date.value, start: s, dur: d, ref: ref.value, kind: it?.type === 'plan' ? 'study' : it ? 'task' : 'event' };
      if (!n.title && !it) return title.focus();
      b.id ? S.patch(b.id, n) : S.create('block', n); close();
    } }, field('Link to', ref), field('Title', title, r ? 'Leave empty to use the linked item’s name' : null), h('div.two', field('Date', date), field('Starts', start), field('Length', len)),
      h('div.row.end', b.id && btn('Delete', () => { S.trash(b.id); close(); toast('Block removed', 'Undo', () => S.restore(b.id)); }), r && btn('Open item', () => { close(); go(r); }), r && btn('Focus', () => { close(); begin(r.id, v.dur); }, { icon: 'play' }), b.id && v.kind === 'study' && btn(v.done ? 'Not studied' : 'Mark studied', () => { studied(b.id); close(); }, { icon: 'check' }), btn(b.id ? 'Save' : 'Add', null, { cls: 'primary', type: 'submit' })));
  });
}
export function studied(id) {
  const b = S.get(id), done = !b.done; S.patch(id, { done });
  const sid = `study:${id}`;
  if (done) S.put({ id: sid, type: 'session', ref: b.ref, minutes: b.dur, date: b.date, created: Date.now(), trashed: 0, deleted: false }); else S.destroy(sid);
}
function lanes(bs) { // side-by-side layout for overlaps
  const out = []; let group = [], end = -1;
  const close = () => { const n = Math.max(0, ...group.map(g => g.l)) + 1; group.forEach(g => { g.n = n; out.push(g); }); group = []; };
  for (const b of bs) { if (b.start >= end) { close(); end = -1; } const used = new Set(group.filter(g => g.b.start + g.b.dur > b.start).map(g => g.l)); let l = 0; while (used.has(l)) l++; group.push({ b, l }); end = Math.max(end, b.start + b.dur); }
  close(); return out;
}

export default function calendar({ rerender, params, cleanup }) {
  const today = S.today(); if (params.get('d') && isDate(params.get('d')) && params.get('d') !== calendar.last) { day = calendar.last = params.get('d'); }
  day ||= today; view ||= innerWidth < 820 ? 'day' : 'week';
  const days = view === 'day' ? [day] : Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));
  const step = n => { day = addDays(day, n * (view === 'day' ? 1 : 7)); rerender(); };
  const cols = new Map();
  const at = (x, y) => { for (const [d, c] of cols) { const r = c.getBoundingClientRect(), g = grid.getBoundingClientRect(); if (x >= r.left && x < r.right && y >= g.top && y < g.bottom) return { d, m: (y - r.top) / H * 60 }; } return null; };
  function drag(e, { label, len, grab = 0, drop, el }) {
    if (e.button || e.pointerType === 'touch') return;
    const x0 = e.clientX, y0 = e.clientY; let ghost, slot;
    const move = ev => {
      if (!ghost) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return; ghost = h('div.dropslot', h('b', label), h('small')); el.classList.add('dragging'); document.body.classList.add('drag'); }
      ev.preventDefault(); const p = at(ev.clientX, ev.clientY); slot = p && { date: p.d, start: clamp(snap(p.m - grab), 0, 1440 - len) };
      if (!slot) return ghost.remove(); ghost.style.top = slot.start / 60 * H + 'px'; ghost.style.height = len / 60 * H + 'px'; ghost.lastChild.textContent = hhmm(slot.start); cols.get(slot.date).append(ghost);
    };
    const up = ev => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); el.classList.remove('dragging'); document.body.classList.remove('drag');
      if (ghost) { ghost.remove(); const stop = c => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 50); if (slot && ev.type === 'pointerup') drop(slot); } };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  function resize(e, b, el) {
    if (e.button) return; e.stopPropagation(); e.preventDefault(); const y0 = e.clientY; let len = b.dur;
    const move = ev => { len = clamp(snap(b.dur + (ev.clientY - y0) / H * 60), 15, 1440 - b.start); el.style.height = len / 60 * H - 2 + 'px'; };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); const stop = c => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 50); if (len !== b.dur) S.patch(b.id, { dur: len }); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
  const grid = h('div.cgrid', { tabindex: 0, 'aria-label': 'Schedule' }, h('div.hours', Array.from({ length: 24 }, (_, i) => h('span', { style: { top: i * H + 'px' } }, i ? hhmm(i * 60) : ''))),
    days.map(d => {
      const c = h('div.col', { class: d === today ? 'today' : '', style: { height: 24 * H + 'px' }, onclick: e => { if (e.target === c) blockDialog({ date: d, start: clamp(Math.floor((e.clientY - c.getBoundingClientRect().top) / H * 2) * 30, 0, 1410), dur: 60 }); } },
        lanes(blocksOn(d)).map(({ b, l, n }) => {
          const r = S.live(b.ref), done = b.done || r?.status === 'done', name = b.title || (r ? titleOf(r) : 'Busy');
          const el = h('button.blk', { type: 'button', 'data-kind': b.kind, class: (done ? 'done ' : '') + (b.dur <= 30 ? 'short' : ''), style: { top: b.start / 60 * H + 'px', height: b.dur / 60 * H - 2 + 'px', left: `${l / n * 100}%`, width: `calc(${100 / n}% - 3px)` }, 'aria-label': `${name}, ${hhmm(b.start)}, ${dur(b.dur)}`, onclick: () => blockDialog(S.get(b.id)), onpointerdown: e => drag(e, { el, label: name, len: b.dur, grab: (e.clientY - el.getBoundingClientRect().top) / H * 60, drop: s => S.patch(b.id, s) }) },
            h('b', name), h('small', `${hhmm(b.start)}–${hhmm(b.start + b.dur)}`), h('i.rs', { onpointerdown: e => resize(e, b, el) }));
          return el;
        }));
      if (d === today) { const line = h('div.nowline'), set = () => { const n = new Date(); line.style.top = (n.getHours() * 60 + n.getMinutes()) / 60 * H + 'px'; }; set(); const t = setInterval(set, 60000); cleanup(() => clearInterval(t)); c.append(line); }
      cols.set(d, c); return c;
    }));
  grid.addEventListener('scroll', () => { scroll = grid.scrollTop; });
  requestAnimationFrame(() => { grid.scrollTop = scroll ?? S.settings().dayStart * H; });

  const planned = new Set(S.all('block').filter(b => b.date >= today).map(b => b.ref)), hot = todayTasks().map(x => x.t), rest = S.all('task').filter(t => t.status !== 'done' && !hot.includes(t)).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const plan = i => { const now = new Date(), free = day === today ? Math.min(1380, snap(now.getHours() * 60 + now.getMinutes() + 15)) : 540; blockDialog({ date: day, start: free, dur: i.est || 60, ref: i.id, kind: i.type === 'plan' ? 'study' : 'task' }); };
  const src = i => { const el = h('button.src', { type: 'button', 'data-type': i.type, onclick: () => plan(i), onpointerdown: e => drag(e, { el, label: titleOf(i), len: i.est || 60, drop: s => { S.create('block', { ...s, dur: i.est || 60, ref: i.id, kind: i.type === 'plan' ? 'study' : 'task' }); } }) }, icon('grip', 14), h('span', titleOf(i), h('small', i.type === 'plan' ? 'Study' : i.due ? fmt(i.due) : ''))); return el; };
  const list = [...hot, ...rest].filter(t => !planned.has(t.id)), plans = S.all('plan').filter(p => (p.status || 'active') === 'active');
  const title = view === 'day' ? fmt(day, { weekday: 'long', month: 'long', day: 'numeric' }) : `${fmt(days[0])} – ${fmt(days[6], { month: days[0].slice(0, 7) === days[6].slice(0, 7) ? undefined : 'short', day: 'numeric' })}`;
  return h('div.calwrap', head('Calendar', 'Give your tasks and study a place in the day.', btn('Plan time', () => blockDialog({ date: day }), { icon: 'plus', cls: 'primary' })),
    h('div.row.between.wrap', h('div.row', btn('Today', () => { day = today; scroll = null; rerender(); }), btn('', () => step(-1), { icon: 'left', title: 'Earlier', cls: 'ghost' }), btn('', () => step(1), { icon: 'right', title: 'Later', cls: 'ghost' }), h('h2.caltitle', title)), tabs([['day', 'Day'], ['week', 'Week']], view, v => { view = v; rerender(); })),
    h('div.cal', h('div.sheet', { style: { '--n': days.length } }, h('div.chead', h('span'), days.map(d => { const due = S.all('task').filter(t => t.due === d && t.status !== 'done'); return h('div', { class: d === today ? 'today' : '' }, h('button', { type: 'button', onclick: () => { day = d; view = 'day'; rerender(); } }, fmt(d, { weekday: 'short' }), h('b', String(+d.slice(8)))), due.slice(0, 2).map(t => h('a.due', { href: href(t), title: `Due: ${titleOf(t)}` }, titleOf(t))), due.length > 2 ? h('small', `+${due.length - 2} due`) : null); })), grid),
      h('aside.panel', h('h2', 'To schedule'), h('p.hint', 'Drag onto the calendar, or tap to pick a time.'), list.length || plans.length ? h('div.srcs', list.slice(0, 40).map(src), plans.map(src)) : h('p.hint', 'Every open task has a time.'))));
}
