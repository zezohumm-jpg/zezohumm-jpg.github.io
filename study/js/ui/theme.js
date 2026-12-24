import { THEMES } from '../../data/themes.js';
import { WORLDS } from '../../data/topics.js';
import { svg } from './dom.js';

const VARS = ['--bg', '--bg2', '--surf', '--raise', '--line', '--ink', '--mut', '--eosin', '--eosin-d', '--violet', '--a1', '--a2', '--a3', '--a4', '--r', '--font-head'];

// One tile of decorative pattern per subject, drawn in the subject's accent colour.
const T = (id, w, h, kids, rot = 0) => svg('pattern', { id, width: w, height: h, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${rot})` }, kids);
const MOTIFS = {
  cells: () => T('mp', 150, 150, [svg('circle', { cx: 40, cy: 42, r: 24 }), svg('circle', { cx: 46, cy: 38, r: 8 }), svg('circle', { cx: 112, cy: 100, r: 18 }), svg('circle', { cx: 108, cy: 104, r: 6 }), svg('circle', { cx: 120, cy: 28, r: 4 })]),
  helix: () => T('mp', 120, 170, [svg('path', { d: 'M20 0 C80 42 -40 128 20 170' }), svg('path', { d: 'M100 0 C40 42 160 128 100 170' }), ...[20, 55, 85, 118, 150].map((y) => svg('path', { d: `M${28 + (y % 3) * 4} ${y} H${92 - (y % 3) * 4}` }))], 18),
  hex: () => T('mp', 104, 90, [svg('path', { d: 'M26 2 L78 2 L104 45 L78 88 L26 88 L0 45 Z' }), svg('path', { d: 'M52 45 L78 2 M52 45 L78 88 M52 45 L0 45' })]),
  stain: () => T('mp', 170, 170, [svg('path', { d: 'M30 50 C20 20 70 12 84 40 C96 66 52 84 30 50 Z' }), svg('path', { d: 'M110 110 C98 90 140 80 152 104 C160 128 124 140 110 110 Z' }), svg('circle', { cx: 130, cy: 36, r: 7 }), svg('circle', { cx: 44, cy: 130, r: 10 }), svg('circle', { cx: 90, cy: 150, r: 4 })]),
  wave: () => T('mp', 200, 90, [svg('path', { d: 'M0 46 H60 L72 18 L88 76 L102 46 H200' })]),
  rods: () => T('mp', 150, 130, [svg('rect', { x: 14, y: 20, width: 46, height: 16, rx: 8, transform: 'rotate(24 37 28)' }), svg('rect', { x: 86, y: 78, width: 40, height: 14, rx: 7, transform: 'rotate(-30 106 85)' }), svg('circle', { cx: 100, cy: 26, r: 9 }), svg('circle', { cx: 116, cy: 34, r: 9 }), svg('circle', { cx: 34, cy: 98, r: 7 })]),
  capsule: () => T('mp', 140, 140, [svg('rect', { x: 18, y: 26, width: 60, height: 24, rx: 12, transform: 'rotate(-35 48 38)' }), svg('path', { d: 'M48 38 L33 59', stroke: 'none' }), svg('rect', { x: 84, y: 88, width: 44, height: 18, rx: 9, transform: 'rotate(40 106 97)' }), svg('circle', { cx: 100, cy: 30, r: 9 })]),
};

let motifEl = null;
function setMotif(kind) {
  motifEl?.remove(); motifEl = null;
  if (!kind || !MOTIFS[kind]) return;
  motifEl = svg('svg', { class: 'motif', 'aria-hidden': 'true', focusable: 'false' }, svg('defs', null, MOTIFS[kind]()), svg('rect', { width: '100%', height: '100%', fill: 'url(#mp)' }));
  document.body.prepend(motifEl);
}

export function worldOfRoute(route, registry, topics) {
  if (route.name === 'world') return route.id;
  if (route.name === 'topic') return topics[route.id]?.world || null;
  if (route.name === 'lecture') return registry.find((l) => l.id === route.id)?.world || null;
  return null;
}

// Gives each subject its own colours, heading font, corner shape and background pattern.
// The purchasable "focus" theme stays neutral on purpose, so it overrides subject looks.
export function applyTheme(worldId, { focus = false } = {}) {
  const root = document.documentElement;
  for (const v of VARS) root.style.removeProperty(v);
  delete root.dataset.world;
  const t = !focus && worldId ? THEMES[worldId] : null;
  setMotif(t ? t.motif : null);
  if (!t) return;
  root.dataset.world = worldId;
  const set = (k, v) => root.style.setProperty(k, v);
  set('--bg', t.bg); set('--bg2', t.bg2); set('--surf', t.surf); set('--raise', t.raise); set('--line', t.line); set('--ink', t.ink); set('--mut', t.mut);
  set('--eosin', t.accents[0]); set('--eosin-d', t.accentDeep[0]); set('--violet', t.accents[1]);
  t.accents.forEach((a, i) => set(`--a${i + 1}`, a));
  set('--r', t.radius); set('--font-head', `${t.font}, var(--font)`);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg);
}

export const topicAccent = (worldId, topicId) => `var(--a${((WORLDS[worldId]?.topics.indexOf(topicId) ?? 0) % 4) + 1})`;
