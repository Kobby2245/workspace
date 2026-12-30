import * as S from '../store.js';
import { h, icon, btn, head, empty, tabs, bar, go, rel, titleOf, href, text, star, dur, select } from '../ui.js';
import { progress, tasksOf, focusMinutes, setStatus } from '../actions.js';
import { taskRow } from './today.js';
import { capture } from '../capture.js';
let tab = 'projects', status = 'active', filter = '';

export function board(tasks, project) {
  const cols = [['open', 'To do'], ['doing', 'In progress'], ['done', 'Done']];
  return h('div.board', cols.map(([s, l]) => {
    const list = tasks.filter(t => (t.status || 'open') === s).sort((a, b) => s === 'done' ? (b.doneMs || 0) - (a.doneMs || 0) : (a.due || '9').localeCompare(b.due || '9') || (a.priority === 'high' ? -1 : 0) - (b.priority === 'high' ? -1 : 0) || a.created - b.created);
    const col = h('section', { 'data-col': s, ondragover: e => { e.preventDefault(); col.classList.add('over'); }, ondragleave: e => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); }, ondrop: e => { e.preventDefault(); col.classList.remove('over'); const t = S.live(e.dataTransfer.getData('text/task')); if (t && t.status !== s) setStatus(t, s); } },
      h('h3', l, h('small', String(list.length))),
      list.slice(0, s === 'done' ? 20 : 200).map(t => h('article.tcard', { draggable: 'true', class: t.priority === 'high' ? 'high' : '', ondragstart: e => { e.dataTransfer.setData('text/task', t.id); e.dataTransfer.effectAllowed = 'move'; } },
        h('a', { href: href(t), draggable: 'false' }, titleOf(t)),
        h('div.row.between', h('small', { class: t.due && t.due < S.today() && s !== 'done' ? 'late' : '' }, [t.due && rel(t.due), !project && t.project && S.live(t.project) && titleOf(S.live(t.project)), t.priority === 'high' && 'High'].filter(Boolean).join(' · ')), select(s, cols, v => setStatus(t, v), { 'aria-label': `Move ${titleOf(t)}`, class: 'mini' })))),
      s !== 'done' && btn('Add task', () => project ? quickAdd(project, s) : capture({ kind: 'task' }), { icon: 'plus', cls: 'ghost sm' }));
    return col;
  }));
}
function quickAdd(project, s) { go(S.create('task', { status: s, priority: 'normal', project })); }

export default function projects({ rerender }) {
  const all = S.all('project'), list = all.filter(p => (p.status || 'active') === status).sort((a, b) => !!b.fav - !!a.fav || (a.due || '9').localeCompare(b.due || '9') || b.updated - a.updated);
  const tasks = S.all('task').filter(t => !filter || (filter === 'none' ? !t.project : t.project === filter));
  return h('div', head('Projects', 'Turn plans into the next small step.', btn('Add task', () => capture({ kind: 'task' }), { icon: 'task' }), btn('New project', () => go(S.create('project', { status: 'active' })), { icon: 'plus', cls: 'primary' })),
    h('div.row.between.wrap', tabs([['projects', 'Projects'], ['board', 'Task board']], tab, v => { tab = v; rerender(); }),
      tab === 'projects' ? tabs([['active', 'Active'], ['paused', 'Paused'], ['done', 'Completed']], status, v => { status = v; rerender(); }, 'Status') : select(filter, [['', 'All tasks'], ['none', 'No project'], ...all.map(p => [p.id, titleOf(p)])], v => { filter = v; rerender(); }, { 'aria-label': 'Filter by project' })),
    tab === 'board' ? board(tasks) : h('div',
      list.length ? h('div.plist', list.map(p => {
        const t = tasksOf(p.id), open = t.filter(x => x.status !== 'done').sort((a, b) => (a.status === 'doing' ? 0 : 1) - (b.status === 'doing' ? 0 : 1) || (a.due || '9').localeCompare(b.due || '9') || a.created - b.created), g = S.live(p.goal), v = progress(p), m = focusMinutes(p.id);
        return h('article.project', h('div.row.between', h('h3', h('a', { href: href(p) }, titleOf(p))), star(p)), p.body && h('p', text(p.body, 120)),
          h('div.next', h('small', 'Next step'), open[0] ? h('a', { href: href(open[0]) }, titleOf(open[0])) : h('span', t.length ? 'Everything is done' : 'No tasks yet')),
          bar(v, `${titleOf(p)} progress`), h('div.meta', h('span', `${t.length - open.length} of ${t.length} done`), m ? h('span', icon('clock', 13), dur(m)) : null, p.due && h('span', { class: p.due < S.today() ? 'late' : '' }, icon('calendar', 13), rel(p.due)), g && h('span', icon('goals', 13), titleOf(g))));
      })) : empty('projects', status === 'active' ? 'Start something' : `No ${status === 'done' ? 'completed' : 'paused'} projects`, status === 'active' ? 'A project holds tasks, notes and time in one place.' : ''),
      status === 'active' ? h('section.panel', h('h2', 'Tasks without a project'), (l => l.length ? l.map(t => taskRow(t)) : h('p.hint', 'None. Every open task has a home.'))(S.all('task').filter(t => !S.live(t.project) && t.status !== 'done'))) : null));
}
