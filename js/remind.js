// Reminders while the app is open (a tab or the installed app, including in the background).
import * as S from './store.js';
import { mins, hhmm } from './logic.js';
import { toast, titleOf } from './ui.js';
import { doneOn, dueCards, blocksOn } from './actions.js';
export const allowed = () => 'Notification' in self && Notification.permission === 'granted';
export async function notify(title, body = '', url = '#/today') {
  if (!allowed() || document.visibilityState === 'visible' && document.hasFocus()) return toast(body ? `${title}: ${body}` : title);
  const o = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: title + body, data: { url } };
  const r = await navigator.serviceWorker?.getRegistration().catch(() => null);
  r ? r.showNotification(title, o) : new Notification(title, o);
}
/** Everything that should remind today: [key, minute, title, body, url]. */
export function dueNow(today, set) {
  const out = [];
  for (const b of blocksOn(today)) if (!b.done) out.push([`b:${b.id}:${b.start}`, b.start - 5, `Starting at ${hhmm(b.start)}`, b.title || titleOf(S.live(b.ref) || b), '#/calendar']);
  for (const t of S.all('task')) if (t.status !== 'done' && t.due === today && t.time) out.push([`t:${t.id}:${t.time}`, mins(t.time) - 10, `Due at ${t.time}`, titleOf(t), `#/projects/${encodeURIComponent(t.id)}`]);
  for (const x of S.all('habit')) if (x.remind && !doneOn(x.id, today)) out.push([`h:${x.id}:${x.remind}`, mins(x.remind), 'Habit', titleOf(x), '#/habits']);
  const n = dueCards().length;
  if (n && set.reviewAt) out.push(['cards', mins(set.reviewAt), 'Flashcards ready', `${n} to review`, '#/learning?tab=cards']);
  return out;
}
export function startReminders() {
  const tick = () => navigator.locks ? navigator.locks.request('ws-remind', { ifAvailable: true }, l => l && check()) : check();
  const check = () => {
    const today = S.today(), d = new Date(), now = d.getHours() * 60 + d.getMinutes();
    let log = {}; try { log = JSON.parse(localStorage.getItem('ws-fired')) || {}; } catch {}
    if (log.day !== today) log = { day: today };
    for (const [k, at, ...n] of dueNow(today, S.settings())) if (now >= at && now < at + 30 && !log[k]) { log[k] = 1; notify(...n); }
    localStorage.setItem('ws-fired', JSON.stringify(log));
  };
  setTimeout(tick, 3000); setInterval(tick, 30000);
}
