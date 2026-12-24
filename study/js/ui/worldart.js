import { svg } from './dom.js';
import { WORLDS } from '../../data/topics.js';

// One animated emblem per subject, drawn in SVG. Colour comes from CSS (--world).
const wave = (y, amp, n) => Array.from({ length: n + 1 }, (_, i) => `${i ? 'L' : 'M'}${(i / n) * 240} ${y + Math.sin(i * 0.9) * amp}`).join('');
const ART = {
  pathology: () => [svg('ellipse', { cx: 120, cy: 60, rx: 52, ry: 40, class: 'wa-fill' }), svg('path', { d: 'M96 30l14 22-10 8 16 20', class: 'wa-line wa-crack' }), svg('circle', { cx: 120, cy: 56, r: 12, class: 'wa-solid' }), ...[70, 170, 195].map((x, i) => svg('circle', { cx: x, cy: 96, r: 4 + i, class: 'wa-drop', style: `animation-delay:${i * 0.5}s` }))],
  genetics: () => [svg('path', { d: wave(60, 24, 24), class: 'wa-line wa-helix' }), svg('path', { d: wave(60, -24, 24), class: 'wa-line wa-helix2' }), ...Array.from({ length: 12 }, (_, i) => svg('line', { x1: 10 + i * 20, y1: 60 + Math.sin(i * 1.8) * 24, x2: 10 + i * 20, y2: 60 - Math.sin(i * 1.8) * 24, class: 'wa-rung' }))],
  biochemistry: () => [[90, 60], [120, 44], [150, 60], [150, 88], [120, 104], [90, 88]].map(([x, y], i) => svg('circle', { cx: x, cy: y, r: 9, class: 'wa-solid', style: `animation-delay:${i * 0.2}s` })).concat([svg('path', { d: 'M90 60L120 44L150 60L150 88L120 104L90 88Z', class: 'wa-line' }), svg('path', { d: 'M150 60L190 48M90 88L52 100', class: 'wa-line' })]),
  histology: () => [[90, 50, 24], [140, 70, 28], [180, 45, 18], [120, 100, 16], [60, 85, 14]].map(([x, y, r], i) => svg('g', { class: 'wa-cell', style: `animation-delay:${i * 0.4}s` }, svg('circle', { cx: x, cy: y, r, class: 'wa-fill' }), svg('circle', { cx: x + 2, cy: y, r: r / 2.6, class: 'wa-solid' }))),
  physiology: () => [svg('path', { d: 'M0 70H70L84 30L104 108L122 52L134 70H240', class: 'wa-line wa-ecg' }), svg('path', { d: 'M120 112c-26-18-40-30-40-46 0-12 9-20 19-20 8 0 17 5 21 14 4-9 13-14 21-14 10 0 19 8 19 20 0 16-14 28-40 46z', class: 'wa-fill wa-beat', transform: 'translate(0 -6) scale(1)' })],
  microbiology: () => [[70, 40], [96, 52], [122, 40], [148, 52], [174, 40]].map(([x, y], i) => svg('circle', { cx: x, cy: y, r: 11, class: 'wa-fill wa-bob', style: `animation-delay:${i * 0.25}s` })).concat([[80, 98], [130, 90], [180, 100]].map(([x, y], i) => svg('rect', { x: x - 20, y: y - 8, width: 40, height: 16, rx: 8, class: 'wa-solid wa-bob', style: `animation-delay:${i * 0.3}s` }))),
  ospe: () => [svg('rect', { x: 100, y: 96, width: 60, height: 8, rx: 3, class: 'wa-solid' }), svg('path', { d: 'M130 96V70M118 40l22 40', class: 'wa-line' }), svg('circle', { cx: 130, cy: 38, r: 12, class: 'wa-fill wa-bob' }), ...[70, 190].map((x, i) => svg('circle', { cx: x, cy: 90 - i * 30, r: 7, class: 'wa-drop', style: `animation-delay:${i * 0.5}s` }))],
  pharmacology: () => [svg('g', { class: 'wa-pill' }, svg('rect', { x: 80, y: 40, width: 80, height: 36, rx: 18, class: 'wa-fill' }), svg('rect', { x: 120, y: 40, width: 40, height: 36, rx: 18, class: 'wa-solid' })), ...[60, 190].map((x, i) => svg('circle', { cx: x, cy: 96 - i * 40, r: 8, class: 'wa-drop', style: `animation-delay:${i * 0.6}s` }))],
};

// The emblem carries its own subject colour: a page cannot be relied on to set --world (a shop theme removes it).
export function worldArt(id) {
  return svg('svg', { viewBox: '0 0 240 120', class: 'world-art', 'aria-hidden': 'true', focusable: 'false', style: WORLDS[id] ? `--world:${WORLDS[id].color}` : '' }, (ART[WORLDS[id]?.look || id] || (() => []))());
}
