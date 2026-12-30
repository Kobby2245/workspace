import * as S from '../store.js';
import { h, icon, btn, head, empty, titleOf, href, fmt, go } from '../ui.js';
import { doneOn, toggleHabit, habitRate } from '../actions.js';
import { addDays, streak, weekStart } from '../logic.js';
export const target = x => (x.target || 7) >= 7 ? 'Every day' : `${x.target}× a week`;
export function heat(x, weeks = 18) {
  const today = S.today(), s = addDays(weekStart(today), -7 * (weeks - 1));
  return h('div.heat', { role: 'img', 'aria-label': `${titleOf(x)}: last ${weeks} weeks`, style: { '--w': weeks } }, Array.from({ length: weeks * 7 }, (_, i) => addDays(s, i)).map(d => h('i', { class: d > today ? 'off' : doneOn(x.id, d) ? 'on' : '', title: d > today ? null : `${fmt(d)}: ${doneOn(x.id, d) ? 'done' : 'not done'}` })));
}
export default function habits() {
  const today = S.today(), days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), list = S.all('habit').sort((a, b) => !!a.paused - !!b.paused || a.created - b.created);
  const add = () => go(S.create('habit', { target: 7 }));
  return h('div', head('Habits', 'Keep the chain going. Missed days can be filled in.', btn('New habit', add, { icon: 'plus', cls: 'primary' })),
    list.length ? h('div.habits', h('div.hrow.hh', h('span'), days.map(d => h('b', { class: d === today ? 'on' : '' }, fmt(d, { weekday: 'short' }), h('small', String(+d.slice(8))))), h('span', 'Streak')),
      list.map(x => { const n = streak(x.target || 7, d => doneOn(x.id, d), today), g = S.live(x.goal);
        return h('article', { class: x.paused ? 'paused' : '' }, h('div.hrow', h('a', { href: href(x) }, h('b', titleOf(x)), h('small', [target(x), g && titleOf(g), x.paused && 'Paused'].filter(Boolean).join(' · '))),
          days.map(d => h('button.dot', { type: 'button', 'aria-pressed': String(doneOn(x.id, d)), 'aria-label': `${titleOf(x)}, ${fmt(d, { weekday: 'long', month: 'short', day: 'numeric' })}`, onclick: () => toggleHabit(x.id, d) }, icon('check', 15))),
          h('span.streak', icon('flame', 16), h('b', String(n)), h('small', (x.target || 7) >= 7 ? 'days' : 'weeks'))), h('div.row.between.hfoot', heat(x), h('small', `${Math.round(habitRate(x) * 100)}% over 4 weeks`)));
      })) : empty('habits', 'Start with one small habit', 'Tick it off here or on Today. Link it to a goal and it counts toward progress.', btn('Add a habit', add, { cls: 'primary' })));
}
