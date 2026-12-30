import * as S from '../store.js';
import { h, icon, btn, head, empty, fmt, text, go, href, star, titleOf } from '../ui.js';
import { addMonths, addDays, weekStart, iso, toDate } from '../logic.js';
import { dailyPage } from '../actions.js';
export const MOODS = ['', 'Rough', 'Low', 'Okay', 'Good', 'Great'];
export const moodFace = m => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', 24); s.setAttribute('height', 24); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'face'); const c = [0, 12.5, 14.5, 16, 17.8, 19.5][m]; const y = [0, 17.5, 16.7, 16, 15, 14.3][m]; const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', `M2.500 12a9.500 9.500 0 1 0 19 0 9.500 9.500 0 1 0-19 0M9 9.500v.6M15 9.500v.6M8 ${y}Q12 ${c} 16 ${y}`); s.append(p); return s; };
export const moodPicker = (cur, on) => h('div.moods', { role: 'group', 'aria-label': 'Mood' }, [1, 2, 3, 4, 5].map(m => h('button', { type: 'button', 'data-m': m, 'aria-pressed': String(cur === m), title: MOODS[m], 'aria-label': MOODS[m], onclick: () => on(cur === m ? 0 : m) }, moodFace(m))));
let month = null;
export const entryTitle = j => j.title || (j.daily ? fmt(j.date, { weekday: 'long', month: 'long', day: 'numeric' }) : 'Untitled entry');

export default function journal({ rerender }) {
  const today = S.today(); month ||= today.slice(0, 7) + '-01';
  const list = S.all('journal').filter(j => j.body || j.title || j.mood).sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  const by = {}; for (const j of list) (by[j.date] ||= []).push(j);
  const start = weekStart(month), days = Array.from({ length: addDays(start, 35).slice(0, 7) === month.slice(0, 7) ? 42 : 35 }, (_, i) => addDays(start, i));
  const past = list.filter(j => j.date.slice(5) === today.slice(5) && j.date < today || j.date === addMonths(today, -1));
  const open = d => go(S.get(dailyPage(d)));
  return h('div', head('Journal', 'Think on paper. Anything you write can become a task, a note or a card.', btn('New entry', () => go(S.create('journal', { date: today })), { icon: 'plus' }), btn('Today’s page', () => open(today), { icon: 'journal', cls: 'primary' })),
    h('div.journal',
      h('aside', h('div.month', h('div.row.between', btn('', () => { month = addMonths(month, -1); rerender(); }, { icon: 'left', title: 'Previous month', cls: 'ghost' }), h('h2', fmt(month, { month: 'long', year: 'numeric' })), btn('', () => { month = addMonths(month, 1); rerender(); }, { icon: 'right', title: 'Next month', cls: 'ghost' })),
        h('div.mgrid', ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => h('b', { 'aria-hidden': 'true' }, x)), days.map(d => { const e = by[d], m = e?.find(x => x.mood)?.mood; return h('button', { type: 'button', class: (d.slice(0, 7) !== month.slice(0, 7) ? 'out ' : '') + (d === today ? 'today ' : '') + (e ? 'has' : ''), 'data-m': m || null, 'aria-label': fmt(d, { month: 'long', day: 'numeric' }) + (e ? ', has entry' : '') + (m ? `, ${MOODS[m]}` : ''), disabled: d > today, onclick: () => open(d) }, String(+d.slice(8))); }))),
        past.length ? h('div.lookback', h('h3', 'Looking back'), past.slice(0, 3).map(j => h('a', { href: href(j) }, h('b', fmt(j.date, { month: 'short', day: 'numeric', year: 'numeric' })), h('span', text(j.body, 90) || entryTitle(j))))) : null),
      h('div.entries', list.length ? list.slice(0, 200).map(j => h('article.entry', h('time', h('b', String(+j.date.slice(8))), h('span', fmt(j.date, { month: 'short' }) + (j.date.slice(0, 4) !== today.slice(0, 4) ? ' ' + j.date.slice(0, 4) : ''))), h('a', { href: href(j) }, h('h3', entryTitle(j)), h('p', text(j.body, 240))), h('div', j.mood ? h('span.moodtag', { 'data-m': j.mood, title: MOODS[j.mood] }, moodFace(j.mood)) : null, star(j))))
        : empty('journal', 'Your first page is waiting', 'A line is enough.', btn('Write today’s page', () => open(today), { cls: 'primary' })))));
}
