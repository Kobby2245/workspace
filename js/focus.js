// Focus timer: survives reloads, logs time against whatever you worked on.
import * as S from './store.js';
import { h, icon, btn, titleOf, toast, modal, field, select, dur, href, go } from './ui.js';
import { iso } from './logic.js';
import { notify } from './remind.js';
const K = 'ws-focus';
export const cur = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } };
const save = v => { v ? localStorage.setItem(K, JSON.stringify(v)) : localStorage.removeItem(K); paint(); };
const left = f => f.paused ?? f.end - Date.now();

export function begin(ref, minutes = S.settings().focus, rest = false) {
  const f = cur(); if (f && !f.rest) return toast('A focus session is already running');
  save({ ref: ref || '', start: Date.now(), total: minutes * 6e4, end: Date.now() + minutes * 6e4, rest });
  if (!rest) { const t = ref && S.live(ref); if (t?.type === 'task' && t.status === 'open') S.patch(t.id, { status: 'doing' }); }
}
export const pause = () => { const f = cur(); if (f) save(f.paused != null ? { ...f, end: Date.now() + f.paused, paused: null } : { ...f, paused: Math.max(0, f.end - Date.now()) }); };
export function stop(finished) {
  const f = cur(); if (!f) return; save(null);
  if (f.rest) { if (finished) { notify('Break over', 'Ready for another round?'); toast('Break over', 'Focus again', () => begin(f.ref)); } return; }
  const m = Math.round((f.total - Math.max(0, finished ? 0 : left(f))) / 6e4);
  if (m < 1) return toast('Stopped. Under a minute isn’t logged');
  const t = f.ref && S.live(f.ref);
  S.put({ id: `focus:${f.start}`, type: 'session', ref: f.ref, minutes: m, date: iso(new Date(f.start)), at: f.start, created: Date.now() });
  if (finished) notify('Focus session complete', t ? titleOf(t) : `${m} minutes`);
  toast(`${dur(m)} logged${t ? ` to “${titleOf(t).slice(0, 30)}”` : ''}`, finished ? 'Take a break' : '', () => begin(f.ref, S.settings().rest, true));
}
export function choose(ref = '') {
  modal('Start a focus session', close => {
    let r = ref, m = S.settings().focus;
    const opts = [['', 'Nothing in particular'], ...S.all('task', 'project', 'plan').filter(i => i.status !== 'done').sort((a, b) => b.updated - a.updated).map(i => [i.id, titleOf(i)])];
    return [field('Work on', select(r, opts, v => { r = v; })), field('For', select(String(m), [...new Set([15, 25, 45, 60, 90, m])].sort((a, b) => a - b).map(x => [String(x), `${x} minutes`]), v => { m = +v; })),
      h('div.row.end', btn('Start', () => { close(); begin(r, m); }, { icon: 'play', cls: 'primary', autofocus: true }))];
  });
}
const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let shown = '';
export function paint() {
  const box = document.getElementById('focusbar'), f = cur(); if (!box) return;
  document.body.classList.toggle('focusing', !!f);
  if (!f) { box.replaceChildren(); shown = ''; if (/^\d+:\d\d · /.test(document.title)) document.title = 'Workspace'; return; }
  if (left(f) <= 0) return stop(true);
  const key = `${f.start}|${f.paused != null}`, t = clock(left(f));
  if (key !== shown) {
    shown = key; const i = f.ref && S.live(f.ref);
    box.replaceChildren(h('div.focusbar', h('b.t', t), h('a', { href: i ? href(i) : '#/today' }, f.rest ? 'Break' : i ? titleOf(i) : 'Focus session'),
      btn('', pause, { icon: f.paused != null ? 'play' : 'pause', title: f.paused != null ? 'Resume' : 'Pause', cls: 'ghost' }), btn('', () => stop(false), { icon: 'stop', title: f.rest ? 'End break' : 'Stop and log time', cls: 'ghost' }), h('i.fill')));
  }
  box.querySelector('.t').textContent = t; box.querySelector('.fill').style.width = `${(1 - left(f) / f.total) * 100}%`;
  document.title = `${t} · ${f.rest ? 'Break' : 'Focus'}`;
}
addEventListener('storage', e => e.key === K && paint());
export const startClock = () => { paint(); setInterval(paint, 1000); };
