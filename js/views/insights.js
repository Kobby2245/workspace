import * as S from '../store.js';
import { h, icon, btn, head, tabs, empty, dur, fmt, titleOf, href, go, text, rel, bar } from '../ui.js';
import { addDays, weekStart, streak, esc, iso } from '../logic.js';
import { doneOn, habitRate, progress, blocksOn, dueCards } from '../actions.js';
import { MOODS, entryTitle } from './journal.js';
let tab = 'trends', range = 14;
const NS = 'http://www.w3.org/2000/svg', sv = (t, a, ...k) => { const e = document.createElementNS(NS, t); for (const x in a) e.setAttribute(x, a[x]); e.append(...k); return e; };

/** One-series daily chart with hover and a table view. kind: 'bar' | 'line' */
function chart({ title, sub, days, val, kind = 'bar', show, max, ticks }) {
  const data = days.map(d => ({ d, v: val(d) })), any = data.some(x => x.v), W = 640, Hh = 190, L = 40, B = 24, T = 10, iw = W - L - 6, ih = Hh - B - T;
  const top = max || (m => { const s = [1, 2, 5, 10, 15, 30, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720, 960, 1440]; return s.find(x => x >= m) || Math.ceil(m); })(Math.max(1, ...data.map(x => x.v || 0)));
  const x = i => L + (i + .5) * iw / data.length, y = v => T + ih - v / top * ih, svg = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, role: 'img', 'aria-label': `${title}. ${sub}` });
  for (const [v, l] of ticks || [[0, show(0)], [top / 2, Number.isInteger(top / 2) ? show(top / 2) : ''], [top, show(top)]]) { if (l === '') continue; const t = sv('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'ax' }); t.textContent = l; svg.append(sv('line', { x1: L, x2: W - 6, y1: y(v), y2: y(v), class: v ? 'gl' : 'gl base' }), t); }
  const every = Math.ceil(data.length / 7); data.forEach((p, i) => { if ((data.length - 1 - i) % every) return; const t = sv('text', { x: x(i), y: Hh - 6, 'text-anchor': 'middle', class: 'ax' }); t.textContent = fmt(p.d); svg.append(t); });
  if (kind === 'bar') { const w = Math.min(24, iw / data.length - 2); data.forEach((p, i) => { if (!p.v) return; const t = y(p.v), b = y(0), r = Math.min(4, b - t, w / 2); svg.append(sv('path', { class: 'mk', d: `M${x(i) - w / 2} ${b}V${t + r}q0-${r} ${r}-${r}h${w - 2 * r}q${r} 0 ${r} ${r}V${b}z` })); }); }
  else { let d = '', gap = true; data.forEach((p, i) => { if (!p.v) return void (gap = true); d += `${gap ? 'M' : 'L'}${x(i)} ${y(p.v)}`; gap = false; }); svg.append(sv('path', { class: 'ln', d })); data.forEach((p, i) => p.v && svg.append(sv('circle', { cx: x(i), cy: y(p.v), r: 4, class: 'pt' }))); }
  const cross = sv('line', { y1: T, y2: T + ih, class: 'cross', visibility: 'hidden' }), tip = h('div.tip', { hidden: true }); svg.append(cross);
  const box = h('div.plot', { onpointermove: e => { const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(data.length - 1, Math.floor(((e.clientX - r.left) / r.width * W - L) / iw * data.length))); cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible'); tip.hidden = false; tip.replaceChildren(h('b', data[i].v ? show(data[i].v) : 'None'), h('span', fmt(data[i].d, { weekday: 'short', month: 'short', day: 'numeric' }))); tip.style.left = Math.max(12, Math.min(88, x(i) / W * 100)) + '%'; }, onpointerleave: () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); } }, svg, tip);
  return h('section.panel.chart', h('h2', title), h('p.hint', any ? sub : 'Nothing recorded in this period yet.'), any && box, any && h('details', h('summary', 'Show as a table'), h('table', h('tbody', data.filter(p => p.v).map(p => h('tr', h('th', { scope: 'row' }, fmt(p.d, { weekday: 'short', month: 'short', day: 'numeric' })), h('td', show(p.v))))))));
}
const sess = (a, b) => S.all('session').filter(s => s.date >= a && s.date <= b);
const sum = l => l.reduce((a, s) => a + s.minutes, 0);
export function moodOn(d) { const m = S.all('journal').filter(j => j.date === d && j.mood).map(j => j.mood); return m.length ? m.reduce((a, b) => a + b, 0) / m.length : 0; }
export function byProject(list) { const t = {}; for (const s of list) { const r = S.get(s.ref), k = r?.type === 'task' && S.live(r.project) ? r.project : r && !r.trashed ? r.id : ''; t[k] = (t[k] || 0) + s.minutes; } return Object.entries(t).sort((a, b) => b[1] - a[1]); }
const near = v => MOODS[Math.max(1, Math.round(v))];

function facts(w) {
  const end = addDays(w, 6), inW = d => d >= w && d <= end;
  return { end, done: S.all('task').filter(t => t.status === 'done' && inW(t.doneAt || '')), sessions: sess(w, end), journal: S.all('journal').filter(j => inW(j.date) && !j.review && (j.body || j.title)).sort((a, b) => a.date.localeCompare(b.date)),
    moods: Array.from({ length: 7 }, (_, i) => moodOn(addDays(w, i))).filter(Boolean), habits: S.all('habit').filter(x => !x.paused).map(x => ({ x, n: Array.from({ length: 7 }, (_, i) => doneOn(x.id, addDays(w, i))).filter(Boolean).length })), notes: S.all('note', 'resource').filter(n => inW(iso(new Date(n.created)))),
    late: S.all('task').filter(t => t.status !== 'done' && t.due && t.due <= end && t.due < S.today()), next: S.all('task').filter(t => t.status !== 'done' && t.due > end && t.due <= addDays(end, 7)).sort((a, b) => a.due.localeCompare(b.due)), cards: S.all('card').reduce((a, c) => a + (c.hist || []).filter(inW).length, 0) };
}
function writeReview(w) {
  const id = `review:${w}`; if (S.live(id)) return go(S.get(id));
  const f = facts(w), ref = i => `<a data-item="${esc(i.id)}">${esc(titleOf(i))}</a>`, ul = (l, fn) => `<ul>${l.map(x => `<li>${fn(x)}</li>`).join('')}</ul>`; let b = '';
  if (f.done.length) b += `<h2>Finished</h2>${ul(f.done, ref)}`;
  if (f.sessions.length) b += `<h2>Where time went</h2><p>${dur(sum(f.sessions))} of focus.</p>${ul(byProject(f.sessions), ([k, m]) => `${k ? ref(S.get(k)) : 'Unlinked focus'}: ${dur(m)}`)}`;
  if (f.habits.length) b += `<h2>Habits</h2>${ul(f.habits, ({ x, n }) => `${ref(x)}: ${n} of ${x.target || 7}`)}`;
  if (f.moods.length) b += `<h2>Mood</h2><p>Mostly ${near(f.moods.reduce((a, x) => a + x, 0) / f.moods.length).toLowerCase()}, across ${f.moods.length} day${f.moods.length > 1 ? 's' : ''}.</p>`;
  if (f.journal.length) b += `<h2>From the journal</h2>${ul(f.journal, j => `${ref({ ...j, title: entryTitle(j) })} ${esc(text(j.body, 100))}`)}`;
  if (f.late.length) b += `<h2>Slipped</h2>${ul(f.late, ref)}`;
  if (f.next.length) b += `<h2>Coming up</h2>${ul(f.next, t => `${ref(t)}, ${fmt(t.due, { weekday: 'long' })}`)}`;
  b += '<h2>What went well?</h2><p><br></p><h2>What would I change?</h2><p><br></p><h2>One thing for next week</h2><p><br></p>';
  S.put({ id, type: 'journal', review: true, date: S.today() < f.end ? S.today() : f.end, title: `Week of ${fmt(w, { month: 'long', day: 'numeric' })}`, body: b, tags: ['review'], links: [], created: Date.now(), trashed: 0, deleted: false }); go(S.get(id));
}
let wk = null;
export default function insights({ rerender, params }) {
  if (params.has('tab')) { tab = params.get('tab'); history.replaceState(null, '', '#/insights'); }
  const today = S.today(), days = Array.from({ length: range }, (_, i) => addDays(today, i - range + 1)), a = days[0], ss = sess(a, today), done = S.all('task').filter(t => t.status === 'done' && t.doneAt >= a && t.doneAt <= today);
  const top = [head('Insights', 'What your own records say, worked out on this device.'), tabs([['trends', 'Trends'], ['review', 'Weekly review']], tab, v => { tab = v; rerender(); })];
  if (tab === 'review') {
    wk ||= weekStart(today); const f = facts(wk), old = S.live(`review:${wk}`), prev = S.all('journal').filter(j => j.review).sort((x, y) => y.date.localeCompare(x.date));
    return h('div', top, h('section.panel.wreview', h('div.row.between.wrap', h('div.row', btn('', () => { wk = addDays(wk, -7); rerender(); }, { icon: 'left', title: 'Previous week', cls: 'ghost' }), h('h2', `${fmt(wk)} – ${fmt(f.end)}`), btn('', () => { wk = addDays(wk, 7); rerender(); }, { icon: 'right', title: 'Next week', cls: 'ghost', disabled: wk >= weekStart(today) })), btn(old ? 'Open review' : 'Draft my review', () => writeReview(wk), { cls: 'primary' })),
      h('dl.facts', [[f.done.length, 'tasks finished'], [dur(sum(f.sessions)), 'focused'], [f.journal.length, 'journal entries'], [f.notes.length, 'notes and links saved'], [f.cards, 'cards reviewed'], [f.late.length, 'overdue']].map(([n, l]) => h('div', h('dt', l), h('dd', String(n))))), h('p.hint', old ? 'This week’s review is written. Open it to keep editing.' : 'The draft gathers what you finished, where time went, habits, mood and what’s next, then leaves space for your thoughts.')),
      prev.length ? h('section.panel', h('h2', 'Past reviews'), h('div.chips', prev.map(j => h('a.chip', { href: href(j) }, icon('journal', 14), h('span', titleOf(j)))))) : null);
  }
  const moods = days.map(moodOn).filter(Boolean), split = byProject(ss), mx = split[0]?.[1] || 1, hb = S.all('habit').filter(x => !x.paused);
  const fd = days.filter(d => sum(ss.filter(s => s.date === d)) >= 25), av = l => l.map(moodOn).filter(Boolean), A = av(fd), Z = av(days.filter(d => !fd.includes(d))), mean = l => l.reduce((x, y) => x + y, 0) / l.length;
  return h('div', top, h('div.row.between.wrap', tabs([[14, '2 weeks'], [30, '30 days'], [90, '90 days']], range, v => { range = v; rerender(); }, 'Period'), h('div.kpis', [[dur(sum(ss)), 'focused'], [done.length, 'tasks done'], [moods.length ? near(mean(moods)) : '–', 'typical mood']].map(([n, l]) => h('div', h('b', String(n)), h('small', l))))),
    h('div.charts', chart({ title: 'Focus time', sub: `Minutes logged per day. Average ${dur(sum(ss) / range)}.`, days, val: d => sum(ss.filter(s => s.date === d)), show: dur }), chart({ title: 'Tasks finished', sub: 'Per day.', days, val: d => done.filter(t => t.doneAt === d).length, show: v => String(Math.round(v * 10) / 10) }),
      chart({ title: 'Mood', sub: 'From your daily pages. Days without a mood are left blank.', days, val: moodOn, kind: 'line', max: 5, show: near, ticks: [[1, 'Rough'], [3, 'Okay'], [5, 'Great']] }),
      h('section.panel', h('h2', 'Where focus went'), split.length ? h('div.hbars', split.slice(0, 8).map(([k, m]) => h('div', h('span', k ? h('a', { href: href(S.get(k)) }, titleOf(S.get(k))) : 'Unlinked'), h('i', h('em', { style: { width: m / mx * 100 + '%' } })), h('b', dur(m))))) : h('p.hint', 'Run a focus session on a task or plan to see this.')),
      h('section.panel', h('h2', 'Habit consistency'), hb.length ? h('div.hbars', hb.map(x => h('div', h('a', { href: href(x) }, titleOf(x)), h('i', h('em', { style: { width: habitRate(x) * 100 + '%' } })), h('b', `${Math.round(habitRate(x) * 100)}%`)))) : h('p.hint', 'No habits yet.'), hb.length ? h('p.hint', 'Last four weeks, against each habit’s own target.') : null),
      A.length >= 4 && Z.length >= 4 ? h('section.panel', h('h2', 'Focus and mood'), h('p', `On days with 25 minutes or more of focus, your mood averaged ${mean(A).toFixed(1)} out of 5, compared with ${mean(Z).toFixed(1)} on other days.`), h('p.hint', `Based on ${A.length + Z.length} days. It shows they move together, not that one causes the other.`)) : null));
}
