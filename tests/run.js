import * as L from '../js/logic.js';
import { clean } from '../js/editor.js';
const out = []; let bad = 0;
const eq = (n, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b), ok = x === y; if (!ok) bad++; out.push(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `\n     got  ${x}\n     want ${y}`}`); };
const T = '2026-12-30'; // Wednesday
const P = [{ id: 'p', title: 'Kitchen' }, { id: 'q', title: 'Kitchen refit' }];
const pick = (s, ...k) => { const r = L.parseCapture(s, T, P); return k.map(x => r[x]); };
eq('full phrase', pick('Call Sam tomorrow 3pm #home !high @Kitchen refit', 'title', 'due', 'time', 'tags', 'priority', 'project'), ['Call Sam', '2026-12-31', '15:00', ['home'], 'high', 'q']);
eq('weekday', pick('Send report on Friday', 'title', 'due'), ['Send report', '2027-01-01']);
eq('next weekday', pick('Gym next friday', 'due'), ['2027-01-08']);
eq('next monday', pick('Gym next monday', 'due'), ['2027-01-04']);
eq('month rollover', pick('Pay tax Jan 5', 'title', 'due'), ['Pay tax', '2027-01-05']);
eq('every monday', pick('Bins every monday', 'title', 'due', 'repeat'), ['Bins', '2027-01-04', 'weekly']);
eq('in 2 weeks', pick('Renew in 2 weeks', 'due'), ['2027-01-13']);
eq('24h time', pick('Standup 09:30', 'time', 'due'), ['09:30', T]);
eq('plain words untouched', pick('Read chapter 3 of May memoir', 'title', 'due'), ['Read chapter 3 of May memoir', undefined]);
eq('issue number is not a tag', pick('Fix #42', 'title', 'tags'), ['Fix #42', []]);
eq('email is not a project', pick('Mail a@kitchen', 'project'), [undefined]);
eq('url', pick('https://example.com/a Good read', 'kind', 'title', 'url'), ['resource', 'Good read', 'https://example.com/a']);
eq('only a date keeps a title', pick('tomorrow', 'title'), ['tomorrow']);
eq('invalid date', L.isDate('2026-02-30'), false);
eq('month end clamps', L.addMonths('2027-01-31', 1), '2027-02-28');
eq('monthly remembers the 31st', L.nextDue('2027-02-28', 'monthly', '2027-02-28', 31), '2027-03-31');
eq('late daily repeat skips to today', L.nextDue('2026-12-20', 'daily', T), T);
eq('weekdays skip weekend', L.nextDue('2027-01-01', 'weekdays', '2027-01-01'), '2027-01-04');
eq('dst-safe day difference', L.diffDays('2027-04-01', '2027-03-01'), 31);
const set = s => d => s.includes(d);
eq('daily streak, today open', L.streak(7, set(['2026-12-29', '2026-12-28']), T), 2);
eq('daily streak broken', L.streak(7, set(['2026-12-28']), T), 0);
eq('weekly streak', L.streak(2, set(['2026-12-22', '2026-12-24', '2026-12-29']), T), 1);
eq('new habit consistency', L.consistency(7, set([T]), T, T), 1);
eq('consistency 3 a week', L.consistency(3, set(['2026-12-29', '2026-12-28', '2026-12-26', '2026-12-25', '2026-12-24', '2026-12-23']), T, '2026-12-03'), .5);
let c = L.review({}, 2, T); eq('first good', [c.interval, c.due], [1, '2026-12-31']);
c = L.review(c, 2, T); c = L.review(c, 2, T); eq('third good', c.interval, 10);
eq('again resets', (({ interval, reps, lapses, ease }) => [interval, reps, lapses, ease])(L.review(c, 0, T)), [0, 0, 1, 2.3]);
eq('hard < good < easy', [1, 2, 3].map(g => L.review({ interval: 10, reps: 3 }, g, T).interval), [12, 25, 33]);
const r = (t, s) => L.todayReason({ status: 'open', ...t }, T, s)?.text;
eq('today reasons', [r({ due: '2026-12-28' }), r({ due: T }), r({}, true), r({ focusDate: '2026-11-30' }), r({ priority: 'high' }), r({}), r({ status: 'done', due: T })], ['2 days overdue', 'Due today', 'In your calendar', 'Carried over', 'High priority', undefined, undefined]);
const im = L.mapImport({ records: [
  { id: 'a', kind: 'project', title: 'W', document: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x < y', marks: [{ type: 'bold' }] }] }] }, data: { status: 'active', tags: [] }, createdAt: 1, updatedAt: 2, favorite: true },
  { id: 'b', kind: 'task', title: 'T', data: { status: 'open', projectId: 'a', focusDate: '2026-11-30', priority: 'high' }, createdAt: 1, updatedAt: 2 },
  { id: 'j', kind: 'journal', title: 'D', data: { daily: true }, recordDate: '2026-11-30', excerpt: 'one\ntwo', createdAt: 1, updatedAt: 2 },
  { id: 'l', kind: 'learning', title: 'L', data: { status: 'active', topics: [] }, createdAt: 1, updatedAt: 2 }, { id: 'z', kind: 'alien', title: 'Z' }
], links: [{ sourceId: 'j', targetId: 'a', kind: 'inline' }] }, T);
eq('import types', [im.items.map(i => i.type), im.skipped], [['project', 'task', 'journal', 'plan'], 1]);
eq('import body, star, project, link', [im.items[0].body, im.items[0].fav, im.items[1].project, im.items[2].links, im.items[2].body, im.items[2].date], ['<p><b>x &lt; y</b></p>', true, 'a', ['a'], '<p>one</p><p>two</p>', '2026-11-30']);
eq('import own backup strips dirty flag', L.mapImport({ app: 'workspace-connected', items: [{ id: '1', type: 'note', _dirty: 1 }, { id: '2', type: 'bogus' }] }, T), { items: [{ id: '1', type: 'note' }], skipped: 1 });
eq('goal average', L.goalProgress([1, 0, .5]), .5);
eq('sanitizer drops scripts and handlers', clean('<p onclick="x()">a<script>1</scr' + 'ipt><img src=x onerror=1><a href="javascript:1">b</a></p>'), '<p>ab</p>');
eq('sanitizer nested unknown tags', clean('<section><span><svg><a href="javascript:1">q</a></svg>hi</span></section>'), 'hi');
eq('sanitizer keeps links and checks', clean('<ul class="check x"><li data-done="1" style="a">t</li></ul><a href="https://e.com" onmouseover="1">e</a><a data-item="i" class="z">c</a>'), '<ul class="check"><li data-done="1">t</li></ul><a href="https://e.com">e</a><a data-item="i">c</a>');
document.getElementById('o').textContent = `${out.length - bad} passed, ${bad} failed\n\n${out.join('\n')}`; document.title = bad ? `FAIL ${bad}` : 'All tests pass';
