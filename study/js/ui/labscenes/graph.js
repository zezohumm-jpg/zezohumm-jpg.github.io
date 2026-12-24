import { svg } from '../dom.js';

// Generic scene: boxes joined by arrows. Each simulation result recolours boxes
// (ok / high / low / off), blocks or animates arrows, and can rewrite a box's small text.
export function createGraphScene(def) {
  const [W, H] = (def.viewBox || '0 0 320 240').split(' ').slice(2).map(Number);
  const nodes = new Map(def.nodes.map((n) => [n.id, n]));
  const mid = (n) => [n.x + (n.w || 96) / 2, n.y + (n.h || 38) / 2];
  const edgeEls = def.edges.map((e) => {
    const a = nodes.get(e.from); const b = nodes.get(e.to);
    const [x1, y1] = mid(a); const [x2, y2] = mid(b);
    const dx = x2 - x1; const dy = y2 - y1; const len = Math.hypot(dx, dy) || 1;
    const sx = x1 + (dx / len) * Math.min((a.w || 96) / 2, len / 2.2 * Math.abs(dx) / len + 0.01) ; // start at box edge (approx)
    const sy = y1 + (dy / len) * (Math.abs(dy) > Math.abs(dx) ? (a.h || 38) / 2 : 0);
    const ex = x2 - (dx / len) * (Math.abs(dx) >= Math.abs(dy) ? (b.w || 96) / 2 + 4 : 0);
    const ey = y2 - (dy / len) * (Math.abs(dy) > Math.abs(dx) ? (b.h || 38) / 2 + 4 : 0);
    const line = svg('line', { x1: sx, y1: sy, x2: ex, y2: ey, class: 'ge-line', 'marker-end': 'url(#ge-arrow)' });
    const cross = svg('text', { x: (sx + ex) / 2, y: (sy + ey) / 2 + 5, class: 'ge-x', 'text-anchor': 'middle' }, '✕');
    const label = e.label ? svg('text', { x: (sx + ex) / 2, y: (sy + ey) / 2 - 7, class: 'ge-label', 'text-anchor': 'middle' }, e.label) : null;
    return { id: e.id, g: svg('g', { class: 'ge' }, line, cross, label) };
  });
  const nodeEls = def.nodes.map((n) => {
    const w = n.w || 96; const h = n.h || 38;
    const sub = svg('text', { x: n.x + w / 2, y: n.y + h - 7, class: 'gn-sub', 'text-anchor': 'middle' }, '');
    const g = svg('g', { class: 'gn ok' },
      svg('rect', { x: n.x, y: n.y, width: w, height: h, rx: 10 }),
      svg('text', { x: n.x + w / 2, y: n.y + (n.sub !== undefined || true ? h / 2 - 1 : h / 2 + 4), class: 'gn-t', 'text-anchor': 'middle' }, n.label), sub);
    return { id: n.id, g, sub };
  });
  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lab-scene graph', role: 'img', 'aria-label': def.aria || 'مخطط تفاعلي' },
    svg('defs', null, svg('marker', { id: 'ge-arrow', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, svg('path', { d: 'M0 0L10 5L0 10z', class: 'ge-head' }))),
    edgeEls.map((e) => e.g), nodeEls.map((n) => n.g));

  function update(result) {
    const sn = result.scene?.nodes || {}; const se = result.scene?.edges || {};
    for (const n of nodeEls) { const s = sn[n.id] || { s: 'ok' }; n.g.setAttribute('class', `gn ${s.s}`); n.sub.textContent = s.t || ''; }
    for (const e of edgeEls) e.g.setAttribute('class', `ge ${se[e.id] || 'flow'}`);
  }
  return { el, update };
}
