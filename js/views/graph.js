// Force-directed map of everything that is connected.
import * as S from '../store.js';
import { h, icon, titleOf, go, chip, empty, TYPE, btn } from '../ui.js';
const GROUP = { note: 'Knowledge', resource: 'Knowledge', collection: 'Knowledge', card: 'Knowledge', journal: 'Knowledge', task: 'Action', project: 'Action', block: 'Action', goal: 'Direction', habit: 'Direction', plan: 'Direction' };
const COLOR = { Knowledge: '--g1', Action: '--g2', Direction: '--g3' };
export function graph(cleanup) {
  const items = S.all('note', 'resource', 'collection', 'journal', 'task', 'project', 'goal', 'habit', 'plan', 'card').map(i => ({ i, out: S.outgoing(i.id) }));
  const deg = {}, edges = []; for (const { i, out } of items) for (const o of out) if (o.type !== 'block') { edges.push([i.id, o.id]); deg[i.id] = (deg[i.id] || 0) + 1; deg[o.id] = (deg[o.id] || 0) + 1; }
  const nodes = items.filter(x => deg[x.i.id]).sort((a, b) => deg[b.i.id] - deg[a.i.id]).slice(0, 300).map((x, k) => ({ i: x.i, d: deg[x.i.id], x: Math.cos(k * 2.4) * (30 + 14 * Math.sqrt(k)), y: Math.sin(k * 2.4) * (30 + 14 * Math.sqrt(k)), vx: 0, vy: 0 }));
  if (!nodes.length) return empty('map', 'No connections yet', 'Type [[ in any note to link something, or put a task in a project. The map draws itself.');
  const by = new Map(nodes.map(n => [n.i.id, n])), E = edges.map(([a, b]) => [by.get(a), by.get(b)]).filter(e => e[0] && e[1]);
  const cv = h('canvas', { role: 'img', 'aria-label': `Map of ${nodes.length} connected items. The list below has the same items.` }), wrap = h('div.graph', cv, h('div.legend', Object.keys(COLOR).map(k => h('span', h('i', { style: { background: `var(${COLOR[k]})` } }), k))), h('p.hint', 'Drag to move, scroll to zoom, select a dot to open it'));
  const c = cv.getContext('2d'); let W = 0, Hh = 0, k = 1, ox = 0, oy = 0, hover = null, heat = 1, raf, touched = false;
  const size = n => 5 + Math.min(9, Math.sqrt(n.d) * 2.4);
  const tick = () => {
    for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) { const p = nodes[a], q = nodes[b]; let dx = p.x - q.x || .1, dy = p.y - q.y || .1; const f = Math.min(7, 3400 / (dx * dx + dy * dy)) * heat, l = Math.hypot(dx, dy); dx *= f / l; dy *= f / l; p.vx += dx; p.vy += dy; q.vx -= dx; q.vy -= dy; }
    for (const [p, q] of E) { const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, f = (l - 110) * .03 * heat / l; p.vx += dx * f; p.vy += dy * f; q.vx -= dx * f; q.vy -= dy * f; }
    for (const n of nodes) { if (n.fixed) { n.vx = n.vy = 0; continue; } n.vx = (n.vx - n.x * .006 * heat) * .82; n.vy = (n.vy - n.y * .008 * heat) * .82; n.x += n.vx; n.y += n.vy; }
    heat *= .988;
  };
  const fit = () => { const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y), w = Math.max(...xs) - Math.min(...xs) + 220, hh = Math.max(...ys) - Math.min(...ys) + 120; k = Math.min(1.6, W / w, Hh / hh); ox = W / 2 - k * (Math.max(...xs) + Math.min(...xs)) / 2; oy = Hh / 2 - k * (Math.max(...ys) + Math.min(...ys)) / 2; };
  function draw() {
    const st = getComputedStyle(cv), v = n => st.getPropertyValue(n).trim(), dpr = devicePixelRatio || 1; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, Hh);
    const near = hover && new Set(E.flatMap(([a, b]) => a === hover ? [b] : b === hover ? [a] : []));
    for (const [a, b] of E) { const on = hover && (a === hover || b === hover); c.strokeStyle = on ? v('--ink') : v('--line2'); c.globalAlpha = hover && !on ? .35 : 1; c.lineWidth = on ? 1.6 : 1; c.beginPath(); c.moveTo(a.x * k + ox, a.y * k + oy); c.lineTo(b.x * k + ox, b.y * k + oy); c.stroke(); }
    c.font = `12px ${st.fontFamily}`; c.textAlign = 'center';
    const boxes = [];
    for (const n of nodes) {
      const x = n.x * k + ox, y = n.y * k + oy, r = size(n); c.globalAlpha = hover && n !== hover && !near.has(n) ? .3 : 1;
      c.fillStyle = v(COLOR[GROUP[n.i.type]]); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = v('--card'); c.stroke();
      if (n === hover || near?.has(n) || k > .55) { let t = titleOf(n.i); if (t.length > 26 && n !== hover) t = t.slice(0, 25) + '…'; const w = c.measureText(t).width, bx = [x - w / 2 - 2, y + r + 3, x + w / 2 + 2, y + r + 18]; if (n !== hover && boxes.some(o => bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1])) continue; boxes.push(bx); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = v('--card'); c.strokeText(t, x, y + r + 14); c.fillStyle = v('--ink'); c.fillText(t, x, y + r + 14); }
    }
    c.globalAlpha = 1;
  }
  const loop = () => { if (heat > .02) { tick(); if (!touched) fit(); } draw(); raf = heat > .02 ? requestAnimationFrame(loop) : 0; }, wake = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const ro = new ResizeObserver(() => { W = cv.clientWidth; Hh = cv.clientHeight; const d = devicePixelRatio || 1; cv.width = W * d; cv.height = Hh * d; if (!touched) fit(); wake(); }); ro.observe(cv);
  const hit = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 18; for (const n of nodes) { const d = Math.hypot(n.x * k + ox - x, n.y * k + oy - y) - size(n) + 6; if (d < bd) { bd = d; best = n; } } return best; };
  let dr = null; const pts = new Map(); let pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); const n = pts.size === 1 ? hit(e) : null; dr = { n, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: pts.size > 1 }; pinch = 0; });
  cv.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, e);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) zoom((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2, d / pinch); pinch = d; return; }
    if (!dr) { const n = hit(e); if (n !== hover) { hover = n; cv.style.cursor = n ? 'pointer' : 'grab'; wake(); } return; }
    if (Math.hypot(e.clientX - dr.x0, e.clientY - dr.y0) > 4) dr.moved = true; if (!dr.moved) return; touched = true;
    if (dr.n) { dr.n.fixed = true; dr.n.x += (e.clientX - dr.x) / k; dr.n.y += (e.clientY - dr.y) / k; heat = Math.max(heat, .3); } else { ox += e.clientX - dr.x; oy += e.clientY - dr.y; } dr.x = e.clientX; dr.y = e.clientY; wake();
  });
  const end = e => { pts.delete(e.pointerId); if (dr?.n) dr.n.fixed = false; if (dr && !dr.moved && dr.n && e.type === 'pointerup') go(dr.n.i); dr = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', () => { hover = null; wake(); });
  function zoom(cx, cy, f) { const r = cv.getBoundingClientRect(), x = cx - r.left, y = cy - r.top, nk = Math.max(.2, Math.min(4, k * f)); ox = x - (x - ox) * nk / k; oy = y - (y - oy) * nk / k; k = nk; touched = true; wake(); }
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * .0015)); }, { passive: false });
  cleanup(() => { cancelAnimationFrame(raf); ro.disconnect(); });
  return h('div', wrap, h('section.panel', h('h2', 'Most connected'), h('div.chips', nodes.slice(0, 24).map(n => chip(n.i, h('small', String(n.d)))))));
}
