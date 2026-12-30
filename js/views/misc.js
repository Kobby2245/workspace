import * as S from '../store.js';
import * as Sync from '../sync.js';
import { h, icon, btn, head, empty, titleOf, typeName, TYPE, href, star, ago, confirmBox, toast, field, select, tabs, download, text, modal } from '../ui.js';
import { mapImport, pad } from '../logic.js';
import { clean } from '../editor.js';
import { allowed } from '../remind.js';

export function favorites() {
  const l = S.all().filter(i => i.fav && TYPE[i.type]).sort((a, b) => b.updated - a.updated);
  return h('div', head('Favorites', 'Everything you starred.'), l.length ? h('div.rows', l.map(i => h('div', icon(TYPE[i.type][2]), h('a', { href: href(i) }, h('b', titleOf(i)), h('small', text(i.body, 90))), h('em', typeName(i)), star(i)))) : empty('star', 'No favorites yet', 'Star anything to keep it close.'));
}
export function trash() {
  const l = S.trashed().filter(i => TYPE[i.type]).sort((a, b) => b.trashed - a.trashed);
  const gone = async (ids, what) => { if (await confirmBox('Delete permanently?', `${what} will be deleted from every synced device. This can’t be undone.`, 'Delete permanently')) S.destroy(ids); };
  return h('div', head('Trash', 'Items stay here until you delete them.', l.length ? btn('Empty Trash', () => gone(l.map(i => i.id), `${l.length} item${l.length > 1 ? 's' : ''}`)) : null), l.length ? h('div.rows', l.map(i => h('div', icon(TYPE[i.type][2]), h('span', h('b', titleOf(i)), h('small', `${typeName(i)}, removed ${ago(i.trashed)}`)), btn('Restore', () => S.restore(i.id)), btn('Delete', () => gone([i.id], `“${titleOf(i)}”`), { cls: 'ghost' })))) : empty('trash', 'Trash is empty'));
}
const backup = () => { download(`workspace-backup-${S.today()}.json`, JSON.stringify({ app: 'workspace-connected', version: 1, exported: new Date().toISOString(), items: S.everything().map(({ _dirty, ...i }) => i) }, null, 1)); toast('Backup exported'); };
export async function importFile(f) {
  let j; try { j = JSON.parse(await f.text()); } catch { return toast('That file isn’t a readable backup'); }
  const { items, skipped } = mapImport(j, S.today());
  if (!items.length) return toast('No items found in that file');
  const fresh = items.filter(i => { const o = S.get(i.id); return !o || (i.updated || 0) > o.updated; }), n = {};
  fresh.forEach(i => { const t = TYPE[i.type]?.[0] || 'Record'; n[t] = (n[t] || 0) + 1; });
  if (!fresh.length) return toast('Everything in that backup is already here');
  const ok = await confirmBox('Import this backup?', `${Object.entries(n).map(([k, v]) => `${v} ${k.toLowerCase()}${v > 1 ? 's' : ''}`).join(', ')}.${items.length - fresh.length ? ` ${items.length - fresh.length} already here will be left alone.` : ''}${skipped ? ` ${skipped} unrecognised record${skipped > 1 ? 's' : ''} will be skipped.` : ''}`, 'Import');
  if (!ok) return;
  for (const i of fresh) { const o = S.get(i.id); if (o) await S.snapshot(o, true); }
  await S.put(fresh.map(i => ({ tags: [], links: [], ...i, body: clean(i.body) }))); toast(`${fresh.length} items imported`);
}
export function signInDialog() {
  modal('Sign in to sync', close => {
    const e = h('input', { type: 'email', autocomplete: 'username', required: true, autofocus: true }), p = h('input', { type: 'password', autocomplete: 'current-password', required: true }), msg = h('p.late', { role: 'alert' }), go = btn('Sign in', null, { cls: 'primary', type: 'submit' });
    return h('form', { onsubmit: async ev => { ev.preventDefault(); go.disabled = true; msg.textContent = ''; try { await Sync.signIn(e.value.trim(), p.value); close(); toast('Signed in. Your workspace is syncing.'); } catch (x) { msg.textContent = x instanceof TypeError ? 'Can’t reach the sync service. Check your connection.' : x.message; } go.disabled = false; } }, field('Email', e), field('Password', p), msg, h('div.row.end', go));
  });
}
export function setTheme(t) { t ? localStorage.setItem('ws-theme', t) : localStorage.removeItem('ws-theme'); t ? document.documentElement.dataset.theme = t : delete document.documentElement.dataset.theme; }
export function settings({ rerender }) {
  const s = S.settings(), u = Sync.user(), file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); } });
  const clip = `javascript:(()=>{const s=String(getSelection()).slice(0,1500);window.open(${JSON.stringify(location.href.split(/[?#]/)[0])}+'#/clip?u='+encodeURIComponent(location.href)+'&t='+encodeURIComponent(document.title)+'&q='+encodeURIComponent(s))})()`;
  const row = (t, d, ...c) => h('div.set', h('div', h('h3', t), d && h('p', d)), h('div.row', c)), num = (k, o) => select(String(s[k]), o.map(x => [String(x), `${x} minutes`]), v => S.setSettings({ [k]: +v }), { 'aria-label': k === 'focus' ? 'Focus length' : 'Break length' });
  const err = Sync.state.error;
  return h('div', head('Settings'), h('section.panel', h('h2', 'Sync'), u ? row(u.email, { synced: Sync.state.last ? `Synced ${ago(Sync.state.last)}` : 'Synced', syncing: 'Syncing…', offline: 'Offline. Changes are saved here and will sync later.', error: err }[Sync.state.status] || 'Ready', btn('Sync now', () => Sync.run()), btn('Sign out', async () => { await Sync.signOut(); rerender(); }))
      : row('Use it on all your devices', err || 'Everything is saved on this device. Sign in to sync it privately.', btn('Sign in', signInDialog, { cls: 'primary', icon: 'cloud' }))),
    h('section.panel', h('h2', 'Look and rhythm'), row('Appearance', '', tabs([['', 'Device'], ['light', 'Light'], ['dark', 'Dark']], localStorage.getItem('ws-theme') || '', v => { setTheme(v); rerender(); }, 'Appearance')), row('Focus session', 'Length of a round', num('focus', [15, 20, 25, 30, 45, 50, 60, 90])), row('Break', 'Suggested after a round', num('rest', [3, 5, 10, 15, 20])), row('Calendar opens at', '', select(String(s.dayStart), [5, 6, 7, 8, 9, 10].map(x => [String(x), `${pad(x)}:00`]), v => S.setSettings({ dayStart: +v }), { 'aria-label': 'Calendar opens at' }))),
    h('section.panel', h('h2', 'Reminders'), row('Notifications', !('Notification' in self) ? 'This browser doesn’t support notifications. Reminders appear inside the app.' : allowed() ? 'On for this device while Workspace is open, including in the background.' : Notification.permission === 'denied' ? 'Blocked in your browser’s site settings.' : 'Timed tasks, calendar blocks, habits and reviews. They work while Workspace is open, including in the background.', 'Notification' in self && Notification.permission === 'default' && btn('Turn on', async () => { await Notification.requestPermission(); rerender(); }, { icon: 'bell' })), row('Flashcard reminder', '', h('input', { type: 'time', value: s.reviewAt, 'aria-label': 'Flashcard reminder', onchange: e => S.setSettings({ reviewAt: e.target.value }) }))),
    h('section.panel', h('h2', 'Save from the web'), row('Clip button', 'Drag this to your bookmarks bar. On any page, select some text and press it to save the page and quote.', h('a.btn', { href: clip, onclick: e => { e.preventDefault(); toast('Drag this to your bookmarks bar'); } }, icon('resource', 16), h('span', 'Save to Workspace'))), row('On Android', 'Once installed, Workspace appears in the Share menu of other apps.')),
    h('section.panel', h('h2', 'Your content'), row('Export a backup', 'Everything, as one JSON file.', btn('Export', backup)), row('Import a backup', 'From this app or your earlier Workspace. Existing items are kept.', file, btn('Choose file', () => file.click())), row('Erase this device', u ? 'Removes the copy on this device. Synced items stay in your account.' : 'Removes everything. You aren’t signed in, so export a backup first.', btn('Erase', async () => { const d = S.dirty().length; if (await confirmBox('Erase this device?', u ? (d ? `${d} change${d > 1 ? 's haven’t' : ' hasn’t'} synced yet and will be lost.` : 'Your synced items stay in your account.') : 'You aren’t signed in, so everything here will be permanently lost.', 'Erase')) { await Sync.signOut(); await S.wipe(); location.hash = '#/today'; location.reload(); } }))),
    h('section.panel', h('h2', 'Shortcuts'), h('div.keys', [['Ctrl K', 'Search'], ['C', 'Capture'], ['F', 'Focus'], ['G then T, C, J, P, L, S', 'Today, Calendar, Journal, Projects, Library, Study'], ['[[', 'Link while writing'], ['Ctrl Enter', 'Turn a line into a task']].map(([k, d]) => h('div', h('kbd', k), h('span', d))))));
}
