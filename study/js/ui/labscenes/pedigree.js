import { svg } from '../dom.js';

// Pedigree reading lab scene: one big symbol (the one you picked) + the tutorial's example family, with the matching people highlighted.
const INK = '#cfe3ff'; const FILL = '#59b8ff'; const GOLD = '#ffc15e';
const S = 16; // half-size of a symbol

function symbol(kind, cx, cy, k = 1) {
  const s = S * k; const g = svg('g', { fill: 'none', stroke: INK, 'stroke-width': 2 });
  const sq = (fill) => svg('rect', { x: cx - s, y: cy - s, width: 2 * s, height: 2 * s, fill: fill || 'none' });
  const ci = (fill) => svg('circle', { cx, cy, r: s, fill: fill || 'none' });
  switch (kind) {
    case 'male': g.append(sq()); break;
    case 'female': g.append(ci()); break;
    case 'affected_m': g.append(sq(FILL)); break;
    case 'affected_f': g.append(ci(FILL)); break;
    case 'deceased': g.append(sq(), svg('line', { x1: cx - s - 6, y1: cy + s + 6, x2: cx + s + 6, y2: cy - s - 6 })); break;
    case 'proband': g.append(sq(FILL), svg('path', { d: `M${cx - s - 20} ${cy + s + 20}L${cx - s - 3} ${cy + s + 3}M${cx - s - 3} ${cy + s + 3}l0 -9M${cx - s - 3} ${cy + s + 3}l-9 0`, fill: 'none' })); break;
    case 'carrier_x': g.append(ci(), svg('circle', { cx, cy, r: 3.5, fill: INK })); break;
    case 'abortion': g.append(svg('path', { d: `M${cx} ${cy - s * 0.7}L${cx + s * 0.8} ${cy + s * 0.7}L${cx - s * 0.8} ${cy + s * 0.7}Z` })); break;
    case 'mating': g.append(svg('rect', { x: cx - 52, y: cy - s * 0.7, width: s * 1.4, height: s * 1.4 }), svg('line', { x1: cx - 52 + s * 1.4, y1: cy, x2: cx + 52 - s * 1.4, y2: cy }), svg('circle', { cx: cx + 52 - s * 0.7, cy, r: s * 0.7 })); break;
    case 'consang': g.append(svg('rect', { x: cx - 52, y: cy - s * 0.7, width: s * 1.4, height: s * 1.4 }), svg('line', { x1: cx - 52 + s * 1.4, y1: cy - 3, x2: cx + 52 - s * 1.4, y2: cy - 3 }), svg('line', { x1: cx - 52 + s * 1.4, y1: cy + 3, x2: cx + 52 - s * 1.4, y2: cy + 3 }), svg('circle', { cx: cx + 52 - s * 0.7, cy, r: s * 0.7 })); break;
    case 'twins_id': g.append(svg('path', { d: `M${cx} ${cy - s}L${cx - s} ${cy + s}M${cx} ${cy - s}L${cx + s} ${cy + s}M${cx - s * 0.5} ${cy}L${cx + s * 0.5} ${cy}` }), svg('circle', { cx: cx - s, cy: cy + s + 4, r: 5 }), svg('circle', { cx: cx + s, cy: cy + s + 4, r: 5 })); break;
    case 'twins_fr': g.append(svg('path', { d: `M${cx} ${cy - s}L${cx - s} ${cy + s}M${cx} ${cy - s}L${cx + s} ${cy + s}` }), svg('circle', { cx: cx - s, cy: cy + s + 4, r: 5 }), svg('rect', { x: cx + s - 5, y: cy + s - 1, width: 10, height: 10 })); break;
    default: break;
  }
  return g;
}

// which example person (id) matches which symbol choice
const MATCH = { male: ['I1', 'II3'], female: ['II1'], affected_f: ['I2'], affected_m: ['II2'], proband: ['II2'], mating: ['M'] };
const P = { I1: [105, 54, 'male'], I2: [215, 54, 'affected_f'], II1: [70, 150, 'female'], II2: [160, 150, 'proband'], II3: [250, 150, 'male'] };

export function createScene() {
  const big = svg('g', { class: 'ped-big' });
  const bigLabel = svg('text', { x: 160, y: 118, 'text-anchor': 'middle', fill: GOLD, 'font-size': 12, 'font-weight': 700 });
  const lines = svg('g', { stroke: INK, 'stroke-width': 2, fill: 'none' },
    svg('line', { x1: 121, y1: 54, x2: 199, y2: 54 }),
    svg('path', { d: 'M160 54V102M70 102H250M70 102V134M160 102V134M250 102V134' }));
  const halos = {}; const people = svg('g', {});
  for (const [id, [x, y, kind]] of Object.entries(P)) {
    halos[id] = svg('circle', { cx: x, cy: y, r: 27, fill: 'none', stroke: GOLD, 'stroke-width': 3, opacity: 0 });
    people.append(halos[id], symbol(kind, x, y));
  }
  halos.M = svg('line', { x1: 121, y1: 54, x2: 199, y2: 54, stroke: GOLD, 'stroke-width': 5, opacity: 0 });
  const nums = svg('g', { fill: INK, 'font-size': 9, 'text-anchor': 'middle' },
    [['I', 20, 58], ['II', 20, 154]].map(([t, x, y]) => svg('text', { x, y, 'font-weight': 700 }, t)),
    [['1', 105, 82], ['2', 215, 82], ['1', 70, 178], ['2', 160, 178], ['3', 250, 178]].map(([t, x, y]) => svg('text', { x, y }, t)));
  const stage = svg('g', { transform: 'translate(0 0)' });
  const demo = svg('g', { transform: 'translate(0 118)' }, lines, halos.M, people, nums);
  const el = svg('svg', { viewBox: '0 0 320 330', class: 'lab-scene', role: 'img', 'aria-label': 'رمز Pedigree كبير ومثال لعائلة من جيلين' },
    svg('rect', { x: 0, y: 0, width: 320, height: 330, rx: 14, fill: '#0e1730', opacity: 0.5 }),
    svg('g', { transform: 'translate(0 8)' }, big, bigLabel), demo);
  stage.remove();

  function update(result, values) {
    big.replaceChildren(symbol(values.symbol, 160, 50, 1.6));
    bigLabel.textContent = '';
    const hit = MATCH[values.symbol] || [];
    for (const [id, halo] of Object.entries(halos)) halo.setAttribute('opacity', hit.includes(id) ? 1 : 0);
    nums.setAttribute('opacity', values.numbers ? 1 : 0);
  }
  return { el, update };
}
