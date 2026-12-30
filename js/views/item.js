// One page for any item: properties, writing, type-specific parts, and connections.
import * as S from '../store.js';
import { h, icon, btn, field, select, pickWith, titleOf, typeName, TYPE, href, go, chip, star, remove, rel, dur, bar, modal, ago, toast, fmt, empty, ring } from '../ui.js';
import { setStatus, tasksOf, progress, focusMinutes, blocksOn, dueCards, habitRate, doneOn, toggleHabit } from '../actions.js';
import { isDate, toDate, hhmm, streak, weekStart } from '../logic.js';
import { editor, findItems, cardDialog, clean } from '../editor.js';
import { board } from './projects.js';
import { taskRow } from './today.js';
import { blockDialog } from './calendar.js';
import { goalBreakdown } from './goals.js';
import { startReview, studyRow } from './learning.js';
import { heat, target } from './habits.js';
import { moodPicker, entryTitle } from './journal.js';
import { choose } from '../focus.js';

function props(i) {
  const set = (k, v) => S.patch(i.id, { [k]: v }), date = (k, l) => field(l, h('input', { type: 'date', value: i[k] || '', onchange: e => { if (!e.target.value || isDate(e.target.value)) S.patch(i.id, k === 'due' ? { due: e.target.value, repeatDay: e.target.value ? toDate(e.target.value).getDate() : undefined } : { [k]: e.target.value }); } }));
  const link = (k, type, l) => field(l, select(i[k], pickWith(type, 'None', i[k]), v => set(k, v))), stat = o => field('Status', select(i.status || o[0][0], o, v => i.type === 'task' ? setStatus(S.get(i.id), v) : set('status', v)));
  const life = [['active', 'Active'], ['paused', 'Paused'], ['done', 'Completed']];
  switch (i.type) {
    case 'task': return [stat([['open', 'To do'], ['doing', 'In progress'], ['done', 'Done']]), date('due', 'Due'), field('Time', h('input', { type: 'time', value: i.time || '', onchange: e => S.patch(i.id, { time: e.target.value, ...(e.target.value && !i.due && { due: S.today() }) }) })), field('Priority', select(i.priority || 'normal', [['high', 'High'], ['normal', 'Normal'], ['low', 'Low']], v => set('priority', v))), link('project', 'project', 'Project'), link('goal', 'goal', 'Goal'), field('Repeats', select(i.repeat || '', [['', 'Never'], ['daily', 'Daily'], ['weekdays', 'Weekdays'], ['weekly', 'Weekly'], ['monthly', 'Monthly']], v => S.patch(i.id, { repeat: v, ...(v && !i.due && { due: S.today() }) }))), field('Takes about', select(String(i.est || ''), [['', 'Not set'], ...[15, 30, 45, 60, 90, 120, 180, 240].map(x => [String(x), dur(x)])], v => set('est', +v || 0)))];
    case 'project': return [stat(life), date('due', 'Target date'), link('goal', 'goal', 'Goal')];
    case 'goal': return [stat([['active', 'Active'], ['done', 'Achieved']]), date('due', 'Target date')];
    case 'plan': return [stat(life), date('due', 'Target date'), link('goal', 'goal', 'Goal'), link('project', 'project', 'Project')];
    case 'note': return [link('collection', 'collection', 'Collection'), link('project', 'project', 'Project')];
    case 'resource': return [field('Address', h('input', { type: 'url', value: i.url || '', placeholder: 'https://', onchange: e => set('url', e.target.value.trim()) })), field('Reading', select(i.state || 'unread', [['unread', 'To read'], ['reading', 'Reading'], ['done', 'Read']], v => set('state', v))), link('collection', 'collection', 'Collection'), link('project', 'project', 'Project')];
    case 'journal': return [i.daily ? null : field('Date', h('input', { type: 'date', value: i.date, onchange: e => isDate(e.target.value) && set('date', e.target.value) })), h('div.field', h('span', 'Mood'), moodPicker(i.mood, m => set('mood', m)))];
    case 'habit': return [field('How often', select(String(i.target || 7), [7, 6, 5, 4, 3, 2, 1].map(x => [String(x), target({ target: x })]), v => set('target', +v))), field('Remind at', h('input', { type: 'time', value: i.remind || '', onchange: e => set('remind', e.target.value) })), link('goal', 'goal', 'Goal'), field('Status', select(i.paused ? '1' : '', [['', 'Active'], ['1', 'Paused']], v => set('paused', !!v)))];
  }
  return [];
}
function extra(i, rerender) {
  const today = S.today();
  if (i.type === 'project') return h('section', h('div.row.between', h('h2', 'Tasks'), h('small', `${Math.round(progress(i) * 100)}% done`)), adder('Add a task and press Enter', t => S.create('task', { title: t, status: 'open', priority: 'normal', project: i.id })), board(tasksOf(i.id), i.id));
  if (i.type === 'goal') { const t = S.all('task').filter(x => x.goal === i.id); return h('section', h('div.row', ring(progress(i), 88, 'Goal progress'), h('div', h('h2', 'Progress'), h('p.hint', 'The average of everything linked here.'))), goalBreakdown(i), adder('Add a task for this goal', x => S.create('task', { title: x, status: 'open', priority: 'normal', goal: i.id })), t.map(x => taskRow(x))); }
  if (i.type === 'habit') { const n = streak(i.target || 7, d => doneOn(i.id, d), today); return h('section', h('div.row.between', h('h2', `${n} ${(i.target || 7) >= 7 ? 'day' : 'week'} streak`), btn(doneOn(i.id, today) ? 'Done today' : 'Mark done today', () => toggleHabit(i.id, today), { icon: 'check', cls: doneOn(i.id, today) ? '' : 'primary' })), heat(i, 26), h('p.hint', `${Math.round(habitRate(i) * 100)}% consistent over the last four weeks`)); }
  if (i.type === 'plan') {
    const T = i.topics || [], save = topics => S.patch(i.id, { topics }), bl = S.all('block').filter(b => b.ref === i.id).sort((a, b) => b.date.localeCompare(a.date)), cards = S.all('card').filter(c => c.plan === i.id), due = dueCards(i.id).length;
    return h('section', h('h2', 'Topics'), T.map((t, n) => h('div.topic', { class: t.done ? 'done' : '' }, h('button.box', { type: 'button', role: 'checkbox', 'aria-checked': String(!!t.done), 'aria-label': t.t, onclick: () => save(T.map((x, k) => k === n ? { ...x, done: !x.done } : x)) }, icon('check', 14)), h('input', { value: t.t, 'aria-label': 'Topic', onchange: e => save(e.target.value.trim() ? T.map((x, k) => k === n ? { ...x, t: e.target.value.trim() } : x) : T.filter((_, k) => k !== n)) }), btn('', () => n && save(T.map((x, k) => k === n - 1 ? T[n] : k === n ? T[n - 1] : x)), { icon: 'left', title: 'Move up', cls: 'ghost sm up', disabled: !n }), btn('', () => save(T.filter((_, k) => k !== n)), { icon: 'x', title: 'Remove topic', cls: 'ghost sm' }))),
      adder('Add a topic and press Enter', t => S.patch(i.id, { topics: [...(S.get(i.id).topics || []), { t, done: false }] })),
      h('div.row.between', h('h2', 'Study sessions'), btn('Plan session', () => blockDialog({ ref: i.id, kind: 'study' }), { icon: 'plus' })), bl.length ? bl.slice(0, 20).map(studyRow) : h('p.hint', 'Planned sessions show up in your calendar.'),
      h('div.row.between', h('h2', `Flashcards (${cards.length})`), h('div.row', due ? btn(`Review ${due}`, () => startReview(i.id), { icon: 'play', cls: 'primary' }) : null, btn('Add card', () => cardDialog({ plan: i.id }), { icon: 'plus' }))), cards.length ? h('div.cardlist', cards.slice(0, 60).map(c => h('button', { type: 'button', onclick: () => cardDialog(S.get(c.id)) }, h('b', c.front), h('span', c.back)))) : null);
  }
  return null;
}
export function adder(ph, add) {
  const x = h('input', { placeholder: ph, 'aria-label': ph });
  return h('form.adder', { onsubmit: e => { e.preventDefault(); const t = x.value.trim(); if (!t) return; x.value = ''; adder.refocus = ph; add(t); x.blur(); } }, icon('plus', 16), x);
}
function linkDialog(i) {
  modal('Connect to', close => {
    const q = h('input', { type: 'search', autofocus: true, placeholder: 'Find an item', 'aria-label': 'Find an item' }), l = h('div.results');
    const paint = () => l.replaceChildren(...findItems(q.value, 12).filter(x => x.id !== i.id).map(x => h('button', { type: 'button', onclick: () => { const c = S.get(i.id); S.patch(i.id, { links: [...new Set([...(c.links || []), x.id])] }); close(); } }, icon(TYPE[x.type][2], 16), h('span', h('b', titleOf(x))), h('em', typeName(x)))));
    q.addEventListener('input', paint); paint(); return [q, l];
  });
}
async function historyDialog(i) {
  const v = await S.versions(i.id);
  modal('Version history', close => v.length ? h('div.vers', v.map(x => h('details', h('summary', `${fmt(new Date(x.at).toLocaleDateString('sv'))}, ${new Date(x.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`), (() => { const d = h('div.prose.ro'); d.innerHTML = clean(x.body, true) || '<p>Empty</p>'; return d; })(), btn('Restore this version', async () => { await S.snapshot(S.get(i.id), true); S.patch(i.id, { body: x.body, title: x.title }); close(); toast('Version restored'); })))) : h('p.hint', 'Earlier versions appear here as you edit. They’re kept on this device.'), { wide: true });
}

export default function itemView({ item: i, rerender, cleanup }) {
  const back = `#/${TYPE[i.type][1]}`;
  if (i.trashed) return h('div', empty('trash', `“${titleOf(i)}” is in the Trash`, '', btn('Restore', () => S.restore(i.id), { cls: 'primary' }), btn('Go back', () => go(back))));
  let snapped = false; const snap = () => { if (!snapped) { snapped = true; S.snapshot(S.get(i.id)); } };
  const ed = editor({ item: i, placeholder: { goal: 'Why does this matter? What will be different?', habit: 'When and where will you do it?', project: 'What does finished look like?', plan: 'What do you want to be able to do?' }[i.type], onSave: (body, quiet) => { snap(); S.patch(i.id, { body }, { quiet: !!quiet }); } });
  let tt, last = i.title; const saveT = quiet => { clearTimeout(tt); const v = title.value.replace(/\s*\n\s*/g, ' ').trim(); if (v !== last) { snap(); last = v; S.patch(i.id, { title: v }, { quiet }); } };
  const title = h('textarea.title', { rows: 1, 'aria-label': 'Title', placeholder: i.type === 'journal' ? entryTitle(i) : `${typeName(i)} name`, oninput: () => { grow(); clearTimeout(tt); tt = setTimeout(saveT, 500); }, onblur: () => saveT(), onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); ed.focus(); } } }); title.value = i.title;
  const grow = () => { title.style.height = 'auto'; title.style.height = title.scrollHeight + 'px'; }; requestAnimationFrame(() => { grow(); if (!i.title && !i.body && i.type !== 'journal' && document.activeElement === document.body) title.focus(); });
  cleanup(() => { saveT(true); ed.flush(true); });
  const tags = h('input', { value: (i.tags || []).join(', '), placeholder: 'home, ideas', onchange: e => S.patch(i.id, { tags: [...new Set(e.target.value.split(',').map(t => t.trim().replace(/^#/, '').toLowerCase()).filter(Boolean))] }) });
  const out = S.outgoing(i.id), inn = S.backlinks(i.id).filter(x => !out.includes(x) && !(i.type === 'project' && x.type === 'task')), mins = focusMinutes(i.id), unlink = x => (i.links || []).includes(x.id) && h('button', { type: 'button', 'aria-label': `Unlink ${titleOf(x)}`, onclick: e => { e.preventDefault(); e.stopPropagation(); S.patch(i.id, { links: i.links.filter(l => l !== x.id) }); } }, icon('x', 12));
  const x = extra(i, rerender);
  return h('div.item', { 'data-type': i.type }, h('div.ibar', h('a', { href: back }, icon('left', 16), { projects: 'Projects', library: 'Library', journal: 'Journal', learning: 'Learning', goals: 'Goals', habits: 'Habits' }[TYPE[i.type][1]]), h('div.row', ['task', 'project', 'plan'].includes(i.type) && i.status !== 'done' && btn('Focus', () => choose(i.id), { icon: 'clock' }), i.type === 'task' && i.status !== 'done' && btn('Schedule', () => blockDialog({ ref: i.id, dur: i.est || 60 }), { icon: 'calendar' }), i.type === 'resource' && /^https?:/i.test(i.url || '') && h('a.btn', { href: i.url, target: '_blank', rel: 'noopener noreferrer' }, icon('link', 16), h('span', 'Open link')), star(i), btn('', () => { ed.flush(); historyDialog(i); }, { icon: 'history', title: 'Version history', cls: 'ghost' }), btn('', () => remove(i, back), { icon: 'trash', title: 'Move to Trash', cls: 'ghost' }))),
    h('div.icols', h('article', i.type === 'journal' && h('time.jdate', fmt(i.date, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })), title, ed.el, x),
      h('aside', h('div.props', props(i), field('Tags', tags)), h('section', h('div.row.between', h('h2', 'Connections'), btn('Connect', () => linkDialog(i), { icon: 'link', cls: 'ghost sm' })), out.length ? [h('h3', 'Links to'), h('div.chips', out.map(o => chip(o, unlink(o))))] : null, inn.length ? [h('h3', 'Mentioned in'), h('div.chips', inn.map(o => chip(o)))] : null, !out.length && !inn.length && h('p.hint', 'Nothing yet. Type [[ while writing, or use Connect.')), h('p.hint', [mins ? `${dur(mins)} of focus` : '', `Created ${ago(i.created)}`, `Edited ${ago(i.updated)}`].filter(Boolean).join(' · ')))));
}
