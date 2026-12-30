import * as S from '../store.js';
import { h, icon, btn, head, empty, tabs, go, rel, titleOf, href, text, star, bar, dur, select, fmt } from '../ui.js';
import { progress, dueCards, focusMinutes } from '../actions.js';
import { review, addDays, hhmm } from '../logic.js';
import { cardDialog } from '../editor.js';
import { blockDialog, studied } from './calendar.js';
let tab = 'plans', status = 'active', run = null;
const wait = n => n === 0 ? 'again now' : n < 30 ? `${n}d` : n < 365 ? `${Math.round(n / 30)}mo` : `${(n / 365).toFixed(1)}y`;

export function startReview(plan, rerender) { const q = dueCards(plan).sort((a, b) => (a.due || '').localeCompare(b.due || '')).map(c => c.id); if (q.length) run = { plan, q, i: 0, show: false, n: 0, total: q.length }; if (rerender) rerender(); else { location.hash = '#/learning?go=1'; } }
function reviewer({ rerender, cleanup }) {
  while (run.i < run.q.length && !S.live(run.q[run.i])) run.i++;
  const c = S.live(run.q[run.i]), today = S.today(), end = () => { run = null; rerender(); };
  if (!c) return h('div.review', h('div.flash.fin', icon('check', 40), h('h2', 'Review complete'), h('p', `${run.n} card${run.n === 1 ? '' : 's'} reviewed. The next ones will find you on Today.`), btn('Back to Learning', end, { cls: 'primary', autofocus: true })));
  const grade = g => { const r = review(c, g, today); S.patch(c.id, { ...r, hist: [...(c.hist || []), today].slice(-200) }, { quiet: true }); run.n++; if (g === 0) run.q.push(c.id); run.i++; run.show = false; rerender(); };
  const show = () => { run.show = true; rerender(); };
  const key = e => { if (e.target.closest('input,textarea,dialog') || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return; if (!run?.show && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); show(); } else if (run?.show && '1234'.includes(e.key)) { e.preventDefault(); grade(+e.key - 1); } else if (e.key === 'Escape') end(); };
  addEventListener('keydown', key); cleanup(() => removeEventListener('keydown', key));
  const src = S.live(c.source) || S.live(c.plan);
  return h('div.review', h('div.row.between', h('span', `${Math.min(run.i + 1, run.q.length)} of ${run.q.length}`), btn('End review', end, { cls: 'ghost' })), bar(run.i / run.q.length, 'Review progress'),
    h('div.flash', h('p.q', c.front), run.show && h('p.a', c.back), src && run.show && h('a', { href: href(src) }, icon('link', 13), titleOf(src))),
    run.show ? h('div.grades', ['Again', 'Hard', 'Good', 'Easy'].map((l, g) => h('button', { type: 'button', 'data-g': g, onclick: () => grade(g) }, h('b', l), h('small', wait(review(c, g, today).interval)), h('kbd', String(g + 1))))) : btn('Show answer', show, { cls: 'primary big' }));
}
export const studyRow = b => h('div.study', { class: b.done ? 'done' : '' }, h('button.box', { type: 'button', role: 'checkbox', 'aria-checked': String(!!b.done), 'aria-label': 'Studied', onclick: () => studied(b.id) }, icon('check', 14)), h('span', b.title || titleOf(S.live(b.ref) || b), h('small', `${rel(b.date)}, ${hhmm(b.start)} · ${dur(b.dur)}`)), btn('Edit', () => blockDialog(S.get(b.id)), { cls: 'ghost sm' }));

export default function learning(ctx) {
  const { rerender, params } = ctx;
  if (params.has('tab')) tab = params.get('tab');
  if (params.has('review')) startReviewQuiet();
  if ([...params.keys()].length) history.replaceState(null, '', '#/learning');
  if (run) return reviewer(ctx);
  const today = S.today(), due = dueCards(), plans = S.all('plan').filter(p => (p.status || 'active') === status).sort((a, b) => !!b.fav - !!a.fav || b.updated - a.updated), up = S.all('block').filter(b => b.kind === 'study' && !b.done && b.date >= addDays(today, -7)).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const cards = S.all('card').sort((a, b) => (a.due || '').localeCompare(b.due || ''));
  return h('div', head('Learning', 'Study with a plan, and remember what you learned.', btn('New flashcard', () => cardDialog(), { icon: 'card' }), btn('New plan', () => go(S.create('plan', { status: 'active', topics: [] })), { icon: 'plus', cls: 'primary' })),
    h('section.deck', { class: due.length ? '' : 'calm' }, h('div', h('h2', due.length ? `${due.length} card${due.length > 1 ? 's' : ''} ready` : cards.length ? 'All caught up' : 'Remember more of what you read'), h('p', due.length ? `About ${Math.max(1, Math.round(due.length / 5))} minutes. Cards you know well come back less often.` : cards.length ? `Next review ${rel(cards[0].due).toLowerCase()}.` : 'Write “question :: answer” in any note, then choose Make flashcard.')), due.length ? btn('Start review', () => startReview('', rerender), { cls: 'primary big', icon: 'play' }) : null),
    h('div.row.between.wrap', tabs([['plans', 'Plans'], ['cards', `Flashcards (${cards.length})`]], tab, v => { tab = v; rerender(); }), tab === 'plans' && tabs([['active', 'Active'], ['paused', 'Paused'], ['done', 'Completed']], status, v => { status = v; rerender(); }, 'Status')),
    tab === 'plans' ? [plans.length ? h('div.plans', plans.map(p => { const n = dueCards(p.id).length, m = focusMinutes(p.id), next = (p.topics || []).find(t => !t.done); return h('article.plan', h('div.row.between', h('h3', h('a', { href: href(p) }, titleOf(p))), star(p)), h('p', text(p.body, 120)), h('div.steps', { role: 'img', 'aria-label': `${(p.topics || []).filter(t => t.done).length} of ${(p.topics || []).length} topics done` }, (p.topics || []).map(t => h('i', { class: t.done ? 'on' : '', title: t.t }))), h('p.nextt', next ? ['Next: ', h('b', next.t)] : (p.topics || []).length ? 'Every topic done' : 'Add topics to see your path'), h('div.meta', m ? h('span', icon('clock', 13), dur(m)) : null, h('span', icon('card', 13), n ? `${n} due` : `${S.all('card').filter(c => c.plan === p.id).length} cards`))); })) : empty('learning', 'Pick something to learn', 'A plan holds topics, study sessions and flashcards.'),
      h('section.panel', h('h2', 'Study sessions', btn('Plan a session', () => { const p = S.all('plan').find(x => (x.status || 'active') === 'active'); blockDialog({ ref: p?.id || '', kind: 'study' }); }, { icon: 'plus', cls: 'ghost sm' })), up.length ? up.map(studyRow) : h('p.hint', 'None planned. Sessions you plan appear in your calendar and on Today.'))]
      : cards.length ? h('div.cardlist', cards.map(c => h('button', { type: 'button', onclick: () => cardDialog(S.get(c.id)) }, h('b', c.front), h('span', c.back), h('small', [S.live(c.plan) && titleOf(S.live(c.plan)), (c.due || today) <= today ? 'Due now' : `Due ${rel(c.due)}`].filter(Boolean).join(' · '))))) : empty('card', 'No flashcards yet', 'Make one here, or from any line in a note.', btn('New flashcard', () => cardDialog(), { cls: 'primary' })));
}
function startReviewQuiet() { const q = dueCards().map(c => c.id); if (q.length) run = { plan: '', q, i: 0, show: false, n: 0, total: q.length }; }
