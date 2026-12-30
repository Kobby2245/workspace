// Pure rules: dates, capture parsing, repeats, streaks, spaced repetition, progress, import mapping.
export const pad = n => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a, b) => Math.round((Date.UTC(...ymd(a)) - Date.UTC(...ymd(b))) / 864e5);
const ymd = s => { const [y, m, d] = s.split('-').map(Number); return [y, m - 1, d]; };
export const dow = s => toDate(s).getDay();
export const weekStart = s => addDays(s, -((dow(s) + 6) % 7));
export const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(toDate(s)) === s;
export const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const hhmm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const addMonths = (s, n, day) => {
  const d = toDate(s), want = day || d.getDate(), t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  t.setDate(Math.min(want, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
  return iso(t);
};

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "Call Sam tomorrow 3pm #home !high @Kitchen every week" -> structured task fields. */
export function parseCapture(text, today, projects = []) {
  const out = { title: '', tags: [] };
  let s = ` ${text} `;
  const take = (re, fn) => { const m = s.match(re); if (m && fn(m) !== false) s = s.replace(m[0], ' '); };
  const url = text.trim().match(/^(https?:\/\/\S+)(?:\s+(.*))?$/s);
  if (url) return { kind: 'resource', url: url[1], title: (url[2] || '').trim() || url[1].replace(/^https?:\/\/(www\.)?/, '').slice(0, 80), tags: [] };

  for (const p of [...projects].sort((a, b) => b.title.length - a.title.length)) {
    const i = p.title ? s.toLowerCase().indexOf(` @${p.title.toLowerCase()} `) : -1;
    if (i >= 0) { out.project = p.id; s = s.slice(0, i) + ' ' + s.slice(i + p.title.length + 2); break; }
  }
  s = s.replace(/\s#([\p{L}\d][\p{L}\d_-]*)(?=\s)/gu, (_, t) => { if (!/^\d+$/.test(t)) { out.tags.push(t.toLowerCase()); return ' '; } return _; });
  take(/\s!(high|low|normal|!{0,2})(?=\s)/i, m => { const p = m[1].toLowerCase(); out.priority = p === 'low' ? 'low' : p === 'normal' ? 'normal' : 'high'; });
  take(/\severy\s+(day|weekday|week|month|sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?(?=\s)/i, m => {
    const r = m[1].toLowerCase(), d = DAYS.indexOf(r);
    out.repeat = r === 'day' ? 'daily' : r === 'weekday' ? 'weekdays' : r === 'month' ? 'monthly' : 'weekly';
    out.due = d >= 0 ? addDays(today, (d - dow(today) + 7) % 7) : r === 'weekday' && [0, 6].includes(dow(today)) ? addDays(today, dow(today) ? 2 : 1) : today;
  });
  const pre = '\\s(?:(?:on|by|due|for)\\s+)?';
  const dateRules = [
    [/(\d{4}-\d\d-\d\d)/, m => isDate(m[1]) && m[1]],
    [/(today|tonight)/, () => today],
    [/(tomorrow|tmr|tmrw)/, () => addDays(today, 1)],
    [/in\s+(\d{1,3})\s+(day|week|month)s?/, m => m[2] === 'month' ? addMonths(today, +m[1]) : addDays(today, m[1] * (m[2] === 'week' ? 7 : 1))],
    [/next\s+week/, () => addDays(weekStart(today), 7)],
    [new RegExp(`(next\\s+|this\\s+)?(${DAYS.join('|')})`), m => { let n = (DAYS.indexOf(m[2]) - dow(today) + 7) % 7 || 7; if (/next/.test(m[1] || '') && n < 7 && weekStart(addDays(today, n)) === weekStart(today)) n += 7; return addDays(today, n); }],
    [new RegExp(`(${MONTHS.join('|')})[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?`), m => monthDay(m[1], m[2], today)],
    [new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join('|')})[a-z]*`), m => monthDay(m[2], m[1], today)]
  ];
  for (const [re, fn] of dateRules) {
    let hit = false;
    take(new RegExp(pre + re.source + '(?=[\\s,.])', 'i'), m => {
      const v = fn(m.map(x => x && x.toLowerCase())); if (!v) return false; out.due = v; hit = true;
    });
    if (hit) break;
  }
  take(/\s(?:at\s+)?(\d{1,2})(?::(\d\d))?\s?(am|pm)(?=[\s,.])/i, m => {
    let h = +m[1], mm = +(m[2] || 0); if (h < 1 || h > 12 || mm > 59) return false;
    h = h % 12 + (/pm/i.test(m[3]) ? 12 : 0); out.time = `${pad(h)}:${pad(mm)}`;
  });
  if (!out.time) take(/\s(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=[\s,.])/, m => { out.time = `${pad(+m[1])}:${m[2]}`; });
  if (out.time && !out.due) out.due = today;
  out.title = s.replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim().replace(/[,\s]+$/, '');
  if (!out.title) out.title = text.trim();
  out.kind = 'task';
  return out;
}
function monthDay(mon, day, today) {
  const y = +today.slice(0, 4), m = MONTHS.indexOf(mon) + 1, mk = yy => `${yy}-${pad(m)}-${pad(+day)}`;
  if (!isDate(mk(y))) return isDate(mk(y + 1)) && mk(y + 1);
  return mk(y) < today ? (isDate(mk(y + 1)) && mk(y + 1)) : mk(y);
}

/** Next due date for a repeating task, never in the past. */
export function nextDue(due, repeat, today, day) {
  let d = due || today; const base = d; let n = 0;
  do {
    n++;
    if (repeat === 'daily') d = addDays(d, 1);
    else if (repeat === 'weekdays') { do d = addDays(d, 1); while ([0, 6].includes(dow(d))); }
    else if (repeat === 'weekly') d = addDays(d, 7);
    else if (repeat === 'monthly') d = addMonths(base, n, day);
    else return null;
  } while (d < today && n < 4000);
  return d;
}

/** Habit streak: days for daily habits, weeks for "n per week" habits. An unfinished current period never breaks it. */
export function streak(target, done, today) {
  let n = 0;
  if (target >= 7) {
    let d = done(today) ? today : addDays(today, -1);
    while (done(d) && n < 5000) { n++; d = addDays(d, -1); }
    return n;
  }
  const count = w => { let c = 0; for (let i = 0; i < 7; i++) if (done(addDays(w, i))) c++; return c; };
  let w = weekStart(today);
  if (count(w) >= target) n++;
  for (w = addDays(w, -7); count(w) >= target && n < 1000; w = addDays(w, -7)) n++;
  return n;
}
export function consistency(target, done, today, since) {
  const days = Math.min(28, since ? Math.max(1, diffDays(today, since) + 1) : 28);
  let c = 0; for (let i = 0; i < days; i++) if (done(addDays(today, -i))) c++;
  return Math.min(1, c / Math.max(1, Math.round(days * target / 7)));
}

/** Spaced repetition (SM-2 family). grade: 0 again, 1 hard, 2 good, 3 easy. */
export function review(card, grade, today) {
  let { ease = 2.5, interval = 0, reps = 0, lapses = 0 } = card;
  if (grade === 0) { ease = Math.max(1.3, ease - 0.2); if (reps) lapses++; reps = 0; interval = 0; }
  else {
    if (reps === 0) interval = [0, 1, 1, 4][grade];
    else if (reps === 1) interval = [0, 2, 4, 7][grade];
    else interval = Math.max(interval + 1, Math.round(interval * [0, 1.2, ease, ease * 1.3][grade]));
    ease = Math.max(1.3, ease + [0, -0.15, 0, 0.15][grade]); reps++;
  }
  interval = Math.min(interval, 730);
  return { ease: Math.round(ease * 100) / 100, interval, reps, lapses, due: addDays(today, interval) };
}

/** Why a task belongs on Today, or null. */
export function todayReason(t, today, scheduled) {
  if (t.status === 'done') return null;
  if (t.due && t.due < today) { const n = diffDays(today, t.due); return { score: 100 + Math.min(n, 30), text: `${n} day${n > 1 ? 's' : ''} overdue`, late: true }; }
  if (t.due === today) return { score: 90, text: t.time ? `Due ${t.time}` : 'Due today' };
  if (scheduled) return { score: 85, text: 'In your calendar' };
  if (t.focusDate && t.focusDate <= today) return { score: 80, text: t.focusDate === today ? 'Chosen for today' : 'Carried over' };
  if (t.priority === 'high') return { score: 60, text: 'High priority' };
  if (t.status === 'doing') return { score: 55, text: 'In progress' };
  return null;
}

export const ratio = (done, total) => total ? done / total : 0;
/** Goal progress = average of what is linked to it. */
export const goalProgress = parts => parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Previous app's document format -> HTML. */
export function docToHtml(n) {
  if (!n) return '';
  if (typeof n === 'string') return n.split(/\n+/).map(l => `<p>${esc(l)}</p>`).join('');
  const kids = () => (n.content || []).map(docToHtml).join('');
  const a = n.attrs || {};
  switch (n.type) {
    case 'text': return (n.marks || []).reduce((h, m) => {
      const t = { bold: 'b', italic: 'i', underline: 'u', strike: 's', code: 'code' }[m.type];
      if (t) return `<${t}>${h}</${t}>`;
      if (m.type === 'link' && m.attrs?.href) {
        const id = String(m.attrs.href).match(/[?&#/](?:item=)?([0-9a-f]{8}-[0-9a-f-]{27})/i);
        return id ? `<a data-item="${esc(id[1])}">${h}</a>` : `<a href="${esc(m.attrs.href)}">${h}</a>`;
      }
      return h;
    }, esc(n.text));
    case 'heading': { const l = Math.min(3, a.level || 1); return `<h${l}>${kids()}</h${l}>`; }
    case 'paragraph': return `<p>${kids() || '<br>'}</p>`;
    case 'bulletList': return `<ul>${kids()}</ul>`;
    case 'orderedList': return `<ol>${kids()}</ol>`;
    case 'taskList': return `<ul class="check">${kids()}</ul>`;
    case 'taskItem': return `<li data-done="${a.checked ? 1 : 0}">${kids()}</li>`;
    case 'listItem': return `<li>${kids()}</li>`;
    case 'blockquote': return `<blockquote>${kids()}</blockquote>`;
    case 'codeBlock': return `<pre>${kids()}</pre>`;
    case 'hardBreak': return '<br>';
    case 'horizontalRule': return '<hr>';
    default: {
      const id = a.itemId || a.targetId || a.id;
      return id ? `<a data-item="${esc(id)}">${esc(a.title || a.label || 'Linked item')}</a>` : kids();
    }
  }
}

const KIND = { learning: 'plan', learningPlan: 'plan', entry: 'journal', session: 'block', studySession: 'block', study_session: 'block' };
const TYPES = ['task', 'project', 'goal', 'note', 'resource', 'journal', 'plan', 'card', 'habit', 'habitlog', 'block', 'session', 'collection', 'settings'];
/** Accepts this app's backups and the earlier Workspace app's. Returns {items, skipped}. */
export function mapImport(json, today) {
  if (json?.app === 'workspace-connected') {
    const ok = (json.items || []).filter(i => i && typeof i.id === 'string' && TYPES.includes(i.type));
    return { items: ok.map(({ _dirty, ...i }) => i), skipped: (json.items || []).length - ok.length };
  }
  const recs = [], links = [];
  const walk = (v, key, depth) => {
    if (!v || typeof v !== 'object' || depth > 5) return;
    if (Array.isArray(v)) {
      for (const r of v) {
        if (r?.sourceId && r?.targetId) links.push(r);
        else if (r && typeof r === 'object' && r.id && (r.kind || r.type || r.title != null || r.name)) recs.push({ ...r, kind: r.kind || r.type || key.replace(/s$/, '') });
      }
    } else for (const k in v) walk(v[k], k, depth + 1);
  };
  walk(json, '', 0);
  const items = []; let skipped = 0;
  for (const r of recs) {
    const d = r.data || {}, type = KIND[r.kind] || r.kind;
    if (!TYPES.includes(type)) { skipped++; continue; }
    const ms = v => typeof v === 'number' ? v : Date.parse(v) || Date.now();
    const doc = r.document ?? r.content ?? r.body ?? r.excerpt;
    const i = {
      id: String(r.id), type, title: r.title || r.name || '', body: docToHtml(doc?.type || typeof doc === 'string' ? doc : null),
      tags: d.tags || r.tags || [], fav: !!r.favorite, created: ms(r.createdAt), updated: ms(r.updatedAt),
      links: (r.relatedIds || []).map(String)
    };
    if (r.deletedAt) i.trashed = ms(r.deletedAt);
    if (d.projectId) i.project = d.projectId;
    if (d.goalId) i.goal = d.goalId;
    if (d.collectionId) i.collection = d.collectionId;
    const date = r.recordDate || d.date || null, due = d.dueDate || d.targetDate || date;
    if (type === 'task') Object.assign(i, { status: /done|complete/.test(d.status || '') ? 'done' : d.status === 'doing' || d.status === 'in_progress' ? 'doing' : 'open', priority: ['high', 'low'].includes(d.priority) ? d.priority : 'normal', due: isDate(due) ? due : '', focusDate: d.focusDate || '' });
    if (['project', 'goal', 'plan'].includes(type)) Object.assign(i, { status: /done|complete/.test(d.status || '') ? 'done' : d.status === 'paused' ? 'paused' : 'active', due: isDate(due) ? due : '' });
    if (type === 'plan') i.topics = (d.topics || []).map(t => typeof t === 'string' ? { t, done: false } : { t: t.title || t.name || t.text || '', done: !!(t.done || t.completed || /done|complete/.test(t.status || '')) });
    if (type === 'journal') { i.date = isDate(date) ? date : iso(new Date(i.created)); if (d.daily) i.daily = true; }
    if (type === 'resource') i.url = d.url || r.url || '';
    if (type === 'block') Object.assign(i, { kind: 'study', date: isDate(date) ? date : today, start: d.time ? mins(d.time) : 540, dur: d.durationMinutes || d.duration || 30, ref: d.learningId || d.planId || d.parentId || '' });
    items.push(i);
  }
  const by = new Map(items.map(i => [i.id, i]));
  for (const l of links) { const s = by.get(l.sourceId); if (s && by.has(l.targetId) && !s.links.includes(l.targetId)) s.links.push(l.targetId); }
  return { items, skipped };
}
