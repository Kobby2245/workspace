// Rich text editor: formatting, checklists, [[links]], and turning lines into tasks or flashcards.
import * as S from './store.js';
import { h, icon, btn, titleOf, typeName, TYPE, go, modal, toast, field, text } from './ui.js';
import { esc } from './logic.js';

const OK = new Set(['P', 'BR', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'BLOCKQUOTE', 'PRE', 'CODE', 'A', 'HR']);
/** Allow-list sanitizer. Returns inert, clean HTML. */
export function clean(html, live) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  const walk = n => {
    for (const c of [...n.childNodes]) {
      if (c.nodeType === 3) continue;
      if (c.nodeType !== 1) { c.remove(); continue; }
      if (['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'SVG', 'MATH', 'TITLE', 'NOSCRIPT'].includes(c.tagName.toUpperCase())) { c.remove(); continue; }
      walk(c);
      if (c.tagName === 'P' && !c.childNodes.length) { c.remove(); continue; }
      if (c.tagName === 'DIV') { const p = doc.createElement('p'); const nested = c.querySelector('p,ul,ol,h1,h2,h3,blockquote,pre'); if (nested) c.replaceWith(...c.childNodes); else { p.append(...c.childNodes); c.replaceWith(p); } continue; }
      if (!OK.has(c.tagName)) { c.replaceWith(...c.childNodes); continue; }
      const id = c.tagName === 'A' && c.getAttribute('data-item'), u = c.getAttribute('href') || '', chk = c.tagName === 'UL' && c.classList.contains('check'), dn = c.getAttribute('data-done');
      for (const a of [...c.attributes]) c.removeAttribute(a.name);
      if (chk) c.className = 'check';
      if (c.tagName === 'LI' && dn != null) c.setAttribute('data-done', dn === '1' ? '1' : '0');
      if (id) {
        c.setAttribute('data-item', id);
        if (live) { const i = S.live(id); if (i) c.textContent = titleOf(i); c.setAttribute('contenteditable', 'false'); c.className = i ? 'ref' : 'ref gone'; if (i) c.setAttribute('data-type', i.type); }
      } else if (c.tagName === 'A') {
        if (/^(https?:|mailto:)/i.test(u)) { c.setAttribute('href', u); if (live) { c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener noreferrer'); } }
        else c.replaceWith(...c.childNodes);
      }
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

export function editor({ item, onSave, placeholder = 'Write freely. Type [[ to link anything.' }) {
  const ed = h('div.prose', { contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Content', 'data-ph': placeholder, spellcheck: 'true' });
  ed.innerHTML = clean(item.body, true) || '<p><br></p>';
  const cmd = (c, v) => { ed.focus(); document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand(c, false, v); changed(); };
  let timer, dirty = false;
  const isEmpty = () => !ed.textContent.trim() && !ed.querySelector('li,hr,a');
  const flush = quiet => { clearTimeout(timer); if (dirty) { dirty = false; onSave(isEmpty() ? '' : clean(ed.innerHTML), quiet); } };
  function changed() { dirty = true; ed.classList.toggle('is-empty', isEmpty()); clearTimeout(timer); timer = setTimeout(flush, 500); }
  ed.classList.toggle('is-empty', isEmpty());

  const block = () => { const s = getSelection(); let n = s.rangeCount && s.anchorNode; if (!n || !ed.contains(n)) return null; while (n && n.parentNode !== ed && n.nodeName !== 'LI') n = n.parentNode; return n?.nodeType === 1 && n !== ed ? n : null; };
  const lineText = b => { const c = b.cloneNode(true); c.querySelectorAll?.('ul,ol').forEach(x => x.remove()); return c.textContent.replace(/\u00a0/g, ' ').trim(); };
  const chipHtml = i => `<a data-item="${esc(i.id)}" data-type="${i.type}" class="ref">${esc(titleOf(i))}</a>`;
  // Chips are locked after insertion: inserting them already locked makes Chromium split the paragraph.
  const putChip = i => { document.execCommand('insertHTML', false, chipHtml(i) + '&nbsp;'); ed.querySelectorAll('a[data-item]:not([contenteditable])').forEach(a => a.setAttribute('contenteditable', 'false')); };
  function checklist() {
    const b = block(), ul = b?.closest?.('ul');
    if (ul) ul.classList.toggle('check');
    else { document.execCommand('insertUnorderedList'); block()?.closest('ul')?.classList.add('check'); }
    changed();
  }
  function toTask() {
    const sel = String(getSelection()).trim(), b = block(), t = (sel || (b && lineText(b)) || '').slice(0, 200);
    if (!t) return toast('Put the cursor on a line first');
    const task = S.create('task', { title: t, status: 'open', priority: 'normal', source: item.id, project: item.type === 'project' ? item.id : item.project || '', goal: item.type === 'goal' ? item.id : '' });
    if (sel) putChip(task);
    else { const r = document.createRange(); r.selectNodeContents(b); const s = getSelection(); s.removeAllRanges(); s.addRange(r); putChip(task); }
    changed(); toast('Task created and linked', 'Open', () => go(task));
  }
  function toCard() {
    const sel = String(getSelection()).trim(), b = block(), t = sel || (b && lineText(b)) || '', [f, k] = t.split(/\s*(?:::|\s[–—]\s)\s*/);
    cardDialog({ front: f || '', back: k || '', source: item.id, plan: item.type === 'plan' ? item.id : '' });
  }
  function addLink() {
    const s = getSelection(), r = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null, label = String(s);
    modal('Add a web link', close => {
      const u = h('input', { type: 'url', placeholder: 'https://', autofocus: true, required: true });
      return h('form', { onsubmit: e => {
        e.preventDefault(); let v = u.value.trim(); if (!/^(https?:|mailto:)/i.test(v)) v = 'https://' + v; close(); ed.focus();
        if (r) { s.removeAllRanges(); s.addRange(r); }
        document.execCommand('insertHTML', false, `<a href="${esc(v)}">${esc(label || v)}</a>&nbsp;`); changed();
      } }, field('Address', u), h('div.row.end', btn('Add link', null, { cls: 'primary', type: 'submit' })));
    });
  }

  // [[ linking
  let pop, opts = [], sel = 0;
  const closePop = () => { pop?.remove(); pop = null; };
  const query = () => { const s = getSelection(); if (!s.isCollapsed || s.anchorNode?.nodeType !== 3 || !ed.contains(s.anchorNode)) return null; const m = s.anchorNode.data.slice(0, s.anchorOffset).match(/\[\[([^\[\]]{0,60})$/); return m && { node: s.anchorNode, from: m.index, to: s.anchorOffset, q: m[1].trim() }; };
  function link(o) {
    const q = query(); closePop(); if (!q) return;
    const i = o.id ? o : S.create('note', { title: q.q });
    const r = document.createRange(); r.setStart(q.node, q.from); r.setEnd(q.node, q.to);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    putChip(i); changed();
  }
  function showPop() {
    const q = query(); if (!q) return closePop();
    opts = findItems(q.q, 7).filter(i => i.id !== item.id);
    if (q.q && !opts.some(o => titleOf(o).toLowerCase() === q.q.toLowerCase())) opts.push({ make: true, title: `Create note “${q.q}”` });
    if (!opts.length) return closePop();
    sel = Math.min(sel, opts.length - 1); closePop();
    const r = document.createRange(); r.setStart(q.node, q.from); r.setEnd(q.node, q.to); const b = r.getBoundingClientRect();
    pop = h('div.pop', { role: 'listbox', 'aria-label': 'Link to' }, opts.map((o, n) => h('button', { type: 'button', role: 'option', 'aria-selected': String(n === sel), onmousedown: e => { e.preventDefault(); link(o); } }, icon(o.make ? 'plus' : TYPE[o.type][2], 15), h('span', o.make ? o.title : titleOf(o)), !o.make && h('small', typeName(o)))));
    document.body.append(pop);
    pop.style.left = Math.max(8, Math.min(b.left, innerWidth - pop.offsetWidth - 8)) + 'px';
    pop.style.top = (b.bottom + pop.offsetHeight + 8 > innerHeight ? b.top - pop.offsetHeight - 6 : b.bottom + 6) + 'px';
  }
  const SHORT = { '#': () => cmd('formatBlock', 'H1'), '##': () => cmd('formatBlock', 'H2'), '###': () => cmd('formatBlock', 'H3'), '-': () => cmd('insertUnorderedList'), '*': () => cmd('insertUnorderedList'), '1.': () => cmd('insertOrderedList'), '[]': checklist, '>': () => cmd('formatBlock', 'BLOCKQUOTE') };
  function shortcut() {
    const b = block(), s = getSelection(); if (!b || b.nodeName !== 'P' || !s.isCollapsed) return;
    const r = s.getRangeAt(0).cloneRange(); r.setStart(b, 0); const m = r.toString().match(/^(\S{1,3})[ \u00a0]$/), act = m && SHORT[m[1]];
    if (act) { s.removeAllRanges(); s.addRange(r); document.execCommand('delete'); act(); }
  }
  ed.addEventListener('input', e => { changed(); if (e.inputType === 'insertText' && /\s$/.test(e.data || '')) shortcut(); showPop(); });
  ed.addEventListener('blur', () => { closePop(); flush(); });
  ed.addEventListener('keydown', e => {
    if (pop) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length; return showPop(); }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); link(opts[sel]); sel = 0; return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return closePop(); }
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); return toTask(); }
    if (e.key === 'Enter' && !e.shiftKey) setTimeout(() => { const li = block(); if (li?.nodeName === 'LI' && li.closest('ul.check') && !li.textContent.trim()) li.setAttribute('data-done', '0'); });
  });
  ed.addEventListener('paste', e => {
    e.preventDefault(); const html = e.clipboardData.getData('text/html'), t = e.clipboardData.getData('text/plain');
    if (/^https?:\/\/\S+$/.test(t.trim())) document.execCommand('insertHTML', false, `<a href="${esc(t.trim())}">${esc(String(getSelection()) || t.trim())}</a>&nbsp;`);
    else html ? document.execCommand('insertHTML', false, clean(html, true)) : document.execCommand('insertText', false, t);
    changed();
  });
  ed.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (a?.dataset.item) { e.preventDefault(); const i = S.live(a.dataset.item); if (!i) return toast('That item is no longer here'); flush(); return go(i); }
    if (a?.href) { e.preventDefault(); return void window.open(a.href, '_blank', 'noopener,noreferrer'); }
    const li = e.target.closest('ul.check > li');
    if (li && e.clientX - li.getBoundingClientRect().left < 26) { li.setAttribute('data-done', li.dataset.done === '1' ? '0' : '1'); changed(); }
  });

  const t = (ic, title, on, label) => h('button', { type: 'button', title, 'aria-label': title, onmousedown: e => e.preventDefault(), onclick: on }, label ? h('b', label) : icon(ic, 16));
  const style = h('select', { 'aria-label': 'Text style', onchange: e => { cmd('formatBlock', e.target.value); } }, [['P', 'Text'], ['H1', 'Heading 1'], ['H2', 'Heading 2'], ['H3', 'Heading 3'], ['BLOCKQUOTE', 'Quote'], ['PRE', 'Code']].map(([v, l]) => h('option', { value: v }, l)));
  ed.addEventListener('keyup', sync); ed.addEventListener('mouseup', sync);
  function sync() { let b = block(); while (b && b.parentNode !== ed) b = b.parentNode; style.value = ['H1', 'H2', 'H3', 'BLOCKQUOTE', 'PRE'].includes(b?.nodeName) ? b.nodeName : 'P'; }
  const tools = h('div.tools', { role: 'toolbar', 'aria-label': 'Formatting' }, style,
    t('', 'Bold', () => cmd('bold'), 'B'), t('', 'Italic', () => cmd('italic'), 'I'), t('', 'Underline', () => cmd('underline'), 'U'), h('i.sep'),
    t('ul', 'Bullet list', () => cmd('insertUnorderedList')), t('ol', 'Numbered list', () => cmd('insertOrderedList')), t('task', 'Checklist', checklist), t('link', 'Web link', addLink),
    t('map', 'Link to an item', () => { ed.focus(); document.execCommand('insertText', false, '[['); }), h('i.sep'),
    t('undo', 'Undo', () => cmd('undo')), t('redo', 'Redo', () => cmd('redo')), h('i.sep'),
    h('button.wide', { type: 'button', title: 'Turn this line into a task (Ctrl+Enter)', onmousedown: e => e.preventDefault(), onclick: toTask }, icon('task', 15), 'Make task'),
    h('button.wide', { type: 'button', title: 'Turn this line into a flashcard', onmousedown: e => e.preventDefault(), onclick: toCard }, icon('card', 15), 'Make flashcard'));
  return { el: h('div.editor', tools, ed), flush: q => { closePop(); flush(q); }, focus: () => ed.focus() };
}

export function cardDialog(c = {}) {
  modal(c.id ? 'Edit flashcard' : 'New flashcard', close => {
    const f = h('textarea', { rows: 2, required: true, autofocus: true }), b = h('textarea', { rows: 4, required: true }), p = h('select', [['', 'No plan'], ...S.all('plan').map(x => [x.id, titleOf(x)])].map(([v, l]) => h('option', { value: v }, l)));
    f.value = c.front || ''; b.value = c.back || ''; p.value = c.plan || '';
    return h('form', { onsubmit: e => {
      e.preventDefault(); const v = { front: f.value.trim(), back: b.value.trim(), plan: p.value }; if (!v.front || !v.back) return;
      if (c.id) { S.patch(c.id, v); close(); } else { S.create('card', { ...v, source: c.source || '', due: S.today() }); toast('Flashcard added'); if (e.submitter?.name === 'more') { f.value = b.value = ''; f.focus(); } else close(); }
    } }, field('Question', f), field('Answer', b), field('Learning plan', p),
      h('div.row.end', c.id ? btn('Delete', () => { S.trash(c.id); close(); toast('Moved to Trash', 'Undo', () => S.restore(c.id)); }) : btn('Save and add another', null, { type: 'submit', name: 'more' }), btn('Save', null, { cls: 'primary', type: 'submit' })));
  });
}

const hay = new WeakMap();
/** Full-text search across titles, tags, and content. */
export function findItems(q, max = 30, types) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = S.all(...(types || ['task', 'project', 'goal', 'note', 'resource', 'journal', 'plan', 'card', 'habit', 'collection']));
  return list.map(i => {
    const t = titleOf(i).toLowerCase(); let s = 0;
    if (words.length) {
      let b = hay.get(i); if (b == null) hay.set(i, b = [text(i.body, 1e6), (i.tags || []).map(x => '#' + x).join(' '), i.url, i.back, i.type === 'journal' ? i.date : ''].join(' ').toLowerCase());
      for (const w of words) { if (t.startsWith(w)) s += 12; else if (t.includes(w)) s += 8; else if (b.includes(w)) s += 3; else return null; }
    }
    return { i, s: s + (i.fav ? 1 : 0) + (i.status === 'done' ? -2 : 0) };
  }).filter(Boolean).sort((a, b) => b.s - a.s || b.i.updated - a.i.updated).slice(0, max).map(x => x.i);
}
