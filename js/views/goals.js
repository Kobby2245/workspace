import * as S from '../store.js';
import { h, icon, btn, head, empty, tabs, go, rel, titleOf, href, ring, bar, text, dur } from '../ui.js';
import { progress, goalParts, focusMinutes, goalIdle } from '../actions.js';
let status = 'active';
export function goalBreakdown(g) {
  const parts = goalParts(g.id);
  return parts.length ? h('ul.parts', parts.map(p => h('li', p.i ? h('a', { href: href(p.i) }, icon({ project: 'projects', plan: 'learning', habit: 'habits' }[p.i.type], 15), titleOf(p.i)) : h('span', icon('task', 15), `${p.tasks.length} direct task${p.tasks.length > 1 ? 's' : ''}`), bar(p.v, 'Progress'), h('small', `${Math.round(p.v * 100)}%`)))) : h('p.hint', 'Link a project, learning plan, habit or task to this goal and its progress adds up here.');
}
export default function goals({ rerender }) {
  const list = S.all('goal').filter(g => (g.status === 'done') === (status === 'done')).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  return h('div', head('Goals', 'Progress adds up from the work, study and habits linked to each goal.', btn('New goal', () => go(S.create('goal', { status: 'active' })), { icon: 'plus', cls: 'primary' })),
    tabs([['active', 'Active'], ['done', 'Achieved']], status, v => { status = v; rerender(); }, 'Status'),
    list.length ? h('div.goals', list.map(g => { const m = focusMinutes(g.id), idle = goalIdle(g); return h('article.goal', ring(progress(g), 104, titleOf(g)), h('div', h('h3', h('a', { href: href(g) }, titleOf(g))), g.body && h('p', text(g.body, 140)), h('div.meta', g.due && h('span', { class: g.due < S.today() && g.status !== 'done' ? 'late' : '' }, icon('calendar', 13), rel(g.due)), m ? h('span', icon('clock', 13), dur(m)) : null, g.status !== 'done' && idle >= 7 ? h('span', `Quiet for ${idle} days`) : null), goalBreakdown(g))); }))
      : empty('goals', status === 'active' ? 'What are you working toward?' : 'Nothing here yet', status === 'active' ? 'Set a goal, then link projects, plans and habits to it.' : 'Achieved goals are kept here.', status === 'active' && btn('Create a goal', () => go(S.create('goal', { status: 'active' })), { cls: 'primary' })));
}
