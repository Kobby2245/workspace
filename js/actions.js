// Actions that touch more than one area of the workspace.
import * as S from './store.js';
import { nextDue, ratio, goalProgress, consistency, iso, toDate, todayReason, diffDays } from './logic.js';
import { toast, rel } from './ui.js';

export const doneOn = (h, d) => !!S.live(`${h}:${d}`);
export function toggleHabit(h, d) {
  const id = `${h}:${d}`;
  S.live(id) ? S.destroy(id) : S.put({ id, type: 'habitlog', habit: h, date: d, created: Date.now(), trashed: 0, deleted: false });
}
export function setStatus(t, status) {
  const today = S.today(), was = t.status === 'done';
  if (status === 'done' && !was) {
    const up = { ...t, status, doneAt: today, doneMs: Date.now() }; const items = [up];
    if (t.repeat) {
      const series = t.series || t.id, due = nextDue(t.due, t.repeat, today, t.repeatDay), id = `${series}@${due}`;
      if (due && !S.live(id)) {
        up.next = id;
        const { doneAt, doneMs, focusDate, next, _dirty, ...keep } = t;
        items.push({ ...keep, id, series, due, repeatDay: t.repeatDay || (t.due ? toDate(t.due).getDate() : undefined), status: 'open', body: (t.body || '').replace(/data-done="1"/g, 'data-done="0"'), created: Date.now(), trashed: 0, deleted: false });
      }
    }
    S.put(items);
    toast(up.next ? `Done. Next one ${rel(items[1].due).toLowerCase()}` : 'Done', 'Undo', () => setStatus(S.get(t.id), t.status || 'open'));
  } else {
    const items = [{ ...t, status, ...(was && status !== 'done' ? { doneAt: '', doneMs: 0, next: '' } : {}) }];
    const n = was && status !== 'done' && t.next && S.live(t.next);
    if (n && n.status === 'open') items.push({ ...n, trashed: Date.now() });
    S.put(items);
  }
}
export const tasksOf = p => S.all('task').filter(t => t.project === p);
export const habitRate = h => consistency(h.target || 7, d => doneOn(h.id, d), S.today(), iso(new Date(h.created)));
export function progress(i) {
  if (i.status === 'done') return 1;
  if (i.type === 'project') { const t = tasksOf(i.id); return ratio(t.filter(x => x.status === 'done').length, t.length); }
  if (i.type === 'plan') return ratio((i.topics || []).filter(t => t.done).length, (i.topics || []).length);
  if (i.type === 'habit') return habitRate(i);
  if (i.type === 'goal') return goalProgress(goalParts(i.id).map(p => p.v));
  return 0;
}
export function goalParts(g) {
  const parts = S.all('project', 'plan', 'habit').filter(i => i.goal === g).map(i => ({ i, v: progress(i) }));
  const t = S.all('task').filter(x => x.goal === g && !(x.project && S.live(x.project)?.goal === g));
  if (t.length) parts.push({ tasks: t, v: ratio(t.filter(x => x.status === 'done').length, t.length) });
  return parts;
}
export const dueCards = plan => S.all('card').filter(c => (!plan || c.plan === plan) && (c.due || S.today()) <= S.today());
export const blocksOn = d => S.all('block').filter(b => b.date === d).sort((a, b) => a.start - b.start);
export function todayTasks() {
  const today = S.today(), sched = new Set(blocksOn(today).map(b => b.ref));
  return S.all('task').map(t => ({ t, r: todayReason(t, today, sched.has(t.id)) })).filter(x => x.r).sort((a, b) => b.r.score - a.r.score || (a.t.time || '99').localeCompare(b.t.time || '99') || a.t.created - b.t.created);
}
/** Focus minutes credited to an item, including work on its children. */
export function focusMinutes(id) {
  return S.all('session').filter(s => { if (s.ref === id) return true; const r = S.get(s.ref); return r && (r.project === id || r.goal === id || (r.project && S.get(r.project)?.goal === id)); }).reduce((a, s) => a + s.minutes, 0);
}
/** Days since anything linked to a goal moved. */
export function goalIdle(g) {
  const ids = new Set([g.id, ...S.all('project', 'plan', 'habit').filter(i => i.goal === g.id).map(i => i.id)]);
  let last = g.created;
  for (const i of S.everything()) if (ids.has(i.id) || ids.has(i.project) || i.goal === g.id || ids.has(i.ref) || ids.has(i.habit)) last = Math.max(last, i.updated || 0);
  return diffDays(S.today(), iso(new Date(last)));
}
export function dailyPage(d = S.today()) {
  const id = `day:${d}`, old = S.get(id);
  if (!old) S.put({ id, type: 'journal', daily: true, date: d, title: '', body: '', tags: [], links: [], created: Date.now() });
  else if (old.trashed) S.restore(id);
  return id;
}
