import * as S from '../store.js';
import { h, icon, btn, head, empty, chip, rel, dur, titleOf, href, go, text, ring, toast, fmt } from '../ui.js';
import { todayTasks, setStatus, blocksOn, doneOn, toggleHabit, dueCards, dailyPage, progress, goalIdle, focusMinutes } from '../actions.js';
import { hhmm, addDays } from '../logic.js';
import { choose, begin } from '../focus.js';
import { capture } from '../capture.js';
import { streak } from '../logic.js';
import { MOODS, moodPicker } from './journal.js';

export function taskRow(t, note, opts = {}) {
  const p = t.project && opts.project !== false && S.live(t.project), done = t.status === 'done';
  return h('div.task', { class: done ? 'done' : '', 'data-task': t.id },
    h('button.box', { type: 'button', role: 'checkbox', 'aria-checked': String(done), 'aria-label': `Complete ${titleOf(t)}`, onclick: () => setStatus(t, done ? 'open' : 'done') }, icon('check', 14)),
    h('a.task-t', { href: href(t) }, titleOf(t), h('small', note?.text && h('span', { class: note.late ? 'late' : '' }, note.text), !note && t.due && !done && h('span', { class: t.due < S.today() ? 'late' : '' }, rel(t.due) + (t.time ? ` ${t.time}` : '')), t.repeat && h('span', icon('repeat', 12), t.repeat), p && h('span', titleOf(p)), (t.tags || []).map(x => h('span', '#' + x)))),
    t.priority === 'high' && !done && h('span.pri', 'High'),
    !done && btn('', () => begin(t.id), { icon: 'play', title: `Focus on ${titleOf(t)}`, cls: 'ghost sm' }));
}

export default function today() {
  const d = S.today(), tasks = todayTasks(), blocks = blocksOn(d), habits = S.all('habit').filter(x => !x.paused), cards = dueCards(), page = S.live(`day:${d}`);
  const hour = new Date().getHours(), hi = hour < 5 ? 'Still up?' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const doneN = S.all('task').filter(t => t.doneAt === d), mins = S.all('session').filter(s => s.date === d).reduce((a, s) => a + s.minutes, 0);
  const idle = S.all('goal').filter(g => g.status !== 'done').map(g => ({ g, n: goalIdle(g) })).filter(x => x.n >= 7).sort((a, b) => b.n - a.n)[0];
  const inbox = S.all('task').filter(t => t.status !== 'done' && !t.project && !t.due && !t.focusDate && t.priority !== 'high' && t.status !== 'doing');
  const unread = S.all('resource').filter(r => r.state === 'reading')[0];
  const sum = [tasks.length && `${tasks.length} task${tasks.length > 1 ? 's' : ''}`, blocks.length && `${blocks.length} on the calendar`, cards.length && `${cards.length} card${cards.length > 1 ? 's' : ''} to review`].filter(Boolean).join(', ');
  const now = hour * 60 + new Date().getMinutes();

  return h('div', head(hi, `${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}${sum ? ` · ${sum}` : ''}`, btn('Focus', () => choose(tasks[0]?.t.id), { icon: 'clock' }), btn('Add task', () => capture({ kind: 'task' }), { icon: 'plus', cls: 'primary' })),
    h('div.daygrid',
      h('section.panel.lead', h('h2', 'What matters now'),
        tasks.length ? tasks.map(({ t, r }) => taskRow(t, r)) : empty('check', doneN.length ? 'All clear' : 'Nothing is asking for you', doneN.length ? `${doneN.length} finished today.` : 'Tasks appear here when they’re due, scheduled, high priority or in progress.'),
        doneN.length ? h('details.donelist', h('summary', `${doneN.length} done today`), doneN.map(t => taskRow(t))) : null,
        inbox.length ? h('details.donelist', h('summary', `${inbox.length} unsorted task${inbox.length > 1 ? 's' : ''}`), inbox.map(t => taskRow(t))) : null),
      h('section.panel', h('h2', 'Schedule', h('a', { href: '#/calendar' }, 'Open calendar')),
        blocks.length ? h('ol.agenda', blocks.map(b => { const r = S.live(b.ref), past = b.start + b.dur < now; return h('li', { class: past || b.done ? 'past' : b.start <= now ? 'now' : '', 'data-kind': b.kind }, h('time', hhmm(b.start)), h('a', { href: r ? href(r) : href(b) }, b.title || (r ? titleOf(r) : 'Busy'), h('small', dur(b.dur)))); }))
          : h('p.hint', 'Nothing scheduled. Drag tasks into the calendar to plan your day.')),
      h('section.panel', h('h2', 'Habits', h('a', { href: '#/habits' }, 'All habits')),
        habits.length ? h('div.hab', habits.map(x => { const on = doneOn(x.id, d), n = streak(x.target || 7, k => doneOn(x.id, k), d); return h('button', { type: 'button', 'aria-pressed': String(on), onclick: () => toggleHabit(x.id, d) }, h('i', icon('check', 14)), h('span', titleOf(x)), n > 0 && h('small', `${n}${(x.target || 7) >= 7 ? 'd' : 'w'}`)); })) : h('p.hint', 'Small things, repeated. ', h('a', { href: '#/habits' }, 'Add a habit'))),
      h('section.panel', h('h2', 'Journal', h('a', { href: '#/journal', onclick: e => { e.preventDefault(); go(S.get(dailyPage())); } }, page?.body ? 'Continue' : 'Write')),
        h('p.hint', 'How is today going?'), moodPicker(page?.mood, m => S.patch(dailyPage(), { mood: m })), page?.body && h('p.excerpt', text(page.body, 160))),
      h('section.panel', h('h2', 'Keep going'), h('div.nudges',
        cards.length ? h('a', { href: '#/learning?review=1' }, icon('card'), h('span', h('b', `Review ${cards.length} flashcard${cards.length > 1 ? 's' : ''}`), h('small', `About ${Math.max(1, Math.round(cards.length / 5))} min`))) : null,
        idle ? h('a', { href: href(idle.g) }, icon('goals'), h('span', h('b', titleOf(idle.g)), h('small', `Nothing has moved here for ${idle.n} days`))) : null,
        unread ? h('a', { href: href(unread) }, icon('resource'), h('span', h('b', titleOf(unread)), h('small', 'You were reading this'))) : null,
        new Date().getDay() === 0 || new Date().getDay() >= 5 ? h('a', { href: '#/insights?tab=review' }, icon('insights'), h('span', h('b', 'Weekly review'), h('small', 'A draft is ready from your week'))) : null,
        h('div.stat', h('b', dur(mins)), h('small', 'focused today'))))));
}
