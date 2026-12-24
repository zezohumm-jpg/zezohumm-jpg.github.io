import { svg } from '../dom.js';

const lerp = (a, b, t) => Math.round(a + (b - a) * t);
const mix = (c1, c2, t) => `rgb(${c1.map((v, i) => lerp(v, c2[i], t)).join(',')})`;
const PINK = [255, 140, 170]; const PALE = [244, 214, 226]; const GREY = [120, 112, 128];
const MITO_OK = [98, 227, 180]; const MITO_BAD = [70, 52, 58];
const CA = Array.from({ length: 14 }, (_, i) => [100 + ((i * 37) % 100), 118 + ((i * 53) % 64)]);
const BLEB = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2 + 0.4);

// Scene for the cell-injury lab: build once, then update() from each simulation result.
export function createScene() {
  const vessel = svg('rect', { x: 20, y: 14, width: 260, height: 26, rx: 13, class: 'ls-vessel' });
  const flow = svg('rect', { x: 28, y: 22, width: 244, height: 10, rx: 5, class: 'ls-flow' });
  const clot = svg('ellipse', { cx: 150, cy: 27, rx: 20, ry: 13, class: 'ls-clot' });
  const cell = svg('ellipse', { cx: 150, cy: 148, rx: 70, ry: 55, class: 'ls-cell' });
  const nuc = svg('circle', { cx: 150, cy: 148, r: 16, class: 'ls-nuc' });
  const mitos = [[112, 158], [188, 140], [150, 182]].map(([x, y]) => svg('ellipse', { cx: x, cy: y, rx: 15, ry: 8, class: 'ls-mito' }));
  const ca = CA.map(([x, y]) => svg('circle', { cx: x, cy: y, r: 3.2, class: 'ls-ca' }));
  const blebs = BLEB.map(() => svg('circle', { r: 9, class: 'ls-bleb' }));
  const ros = [[96, 120], [206, 112], [120, 194], [196, 186], [150, 100]].map(([x, y]) => svg('path', { d: `M${x} ${y - 6}l2 4 4 2-4 2-2 4-2-4-4-2 4-2z`, class: 'ls-ros' }));
  const el = svg('svg', { viewBox: '0 0 300 240', class: 'lab-scene', role: 'img', 'aria-label': 'خلية عضلة قلب تتغير حسب مدة انسداد الشريان' },
    vessel, flow, clot, cell, nuc, mitos, ca, blebs, ros);

  function update(result, values) {
    const get = (id) => result.meters.find((m) => m.id === id).value;
    const sw = get('swelling'); const mito = get('mito'); const cal = get('calcium'); const mem = get('membrane'); const rs = get('ros');
    const dead = result.state.late && !result.state.saved;
    const open = values.minutes === 0 || values.reperfuse;
    const rx = 70 * (1 + 0.35 * sw); const ry = 55 * (1 + 0.35 * sw);
    cell.setAttribute('rx', rx.toFixed(1)); cell.setAttribute('ry', ry.toFixed(1));
    cell.style.fill = dead ? mix(GREY, GREY, 0) : mix(PINK, PALE, Math.min(1, sw * 1.2));
    cell.classList.toggle('dead', dead);
    nuc.style.opacity = dead ? 0.55 : 1;
    mitos.forEach((m) => { m.style.fill = mix(MITO_OK, MITO_BAD, mito); });
    ca.forEach((c, i) => { c.style.opacity = i < Math.round(cal * ca.length) ? 1 : 0; });
    blebs.forEach((b, i) => {
      b.setAttribute('cx', (150 + Math.cos(BLEB[i]) * (rx + 4)).toFixed(1));
      b.setAttribute('cy', (148 + Math.sin(BLEB[i]) * (ry + 4)).toFixed(1));
      b.style.opacity = i < Math.round(mem * BLEB.length) ? 0.9 : 0;
    });
    ros.forEach((r, i) => { r.style.opacity = i < Math.round(rs * ros.length) ? 1 : 0; });
    flow.classList.toggle('on', open);
    clot.style.opacity = open ? 0 : 1;
  }
  return { el, update };
}
