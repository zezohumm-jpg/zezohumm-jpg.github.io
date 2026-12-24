import { h, reducedMotion, richText } from './dom.js';
import { SLIDE_LIBS } from '../../data/slides/meta.js';
import { parseDeep, abbrevTail } from '../core/deep.js';
import { keyParagraph } from './keytext.js';
import { richBlock, listBox } from './richlist.js';
import { HD, HD_PER } from '../../data/slides/hd-meta.js';
import { chunkOf } from '../core/hdslides.js';
import { attachZoom } from './zoombox.js';
import { held } from '../../../shared/hold-repeat.js';

export const pad = (n) => String(n).padStart(3, '0');
// Lectures whose slide images are packed in one module instead of one file per slide.
const SLIDE_BUNDLES = {
  'adaptation-cbl': () => import('../../data/slides/adaptation-cbl.js'),
  'mediators-of-inflammation': () => import('../../data/slides/adaptation-cbl.js').then((m) => ({ default: m.MEDIATORS })),
};
const bundles = {};
// Pages with no image file (the site is limited to 512 files) are packed per lecture in data/slides/lib-<id>.js.
// A lecture's pack loads with the lecture: question slide buttons, thumbnails and cards all need those pages, not only the library.
const libLoaded = {};
export async function ensureLib(id) {
  if (!SLIDE_LIBS.includes(id) || libLoaded[id]) return;
  try { bundles[id] = { ...(bundles[id] || {}), ...(await import(`../../data/slides/lib-${id}.js`)).default }; libLoaded[id] = true; } catch { /* the page shows its "could not load" message */ }
}
export const ensureSlides = async (id) => {
  if (SLIDE_BUNDLES[id] && !bundles[id]) { try { bundles[id] = (await SLIDE_BUNDLES[id]()).default; } catch { bundles[id] = {}; } }
  await ensureLib(id);
  // Lectures with sharp slides: small pictures load with the lecture (lists), the sharp page loads when it is opened.
  if (HD.includes(id) && !bundles[id]) { try { bundles[id] = (await import(`../../data/slides/hd/${id}-th.js`)).default; } catch { /* shows "could not load" */ } }
};
export async function hdSrc(id, n) {
  if (!HD.includes(id)) return null;
  try { return (await import(`../../data/slides/hd/${id}-${chunkOf(n, HD_PER)}.js`)).default[n] || null; } catch { return null; }
}
// Show the small picture at once, then swap in the sharp one (unless the reader moved to another page meanwhile).
export function showSharp(img, id, n, fail) {
  const key = `${id}:${n}`; img.dataset.key = key; img.src = slideSrc(id, n);
  hdSrc(id, n).then((u) => { if (!u || img.dataset.key !== key) return; img.src = u; img.hidden = false; if (fail) fail.hidden = true; });
}
// true when page n of lecture id is available (a file, or a packed page once the pack is loaded)
export const hasSlide = (id, n) => !!(bundles[id] && bundles[id][n]);
export const slideSrc = (id, n) => (bundles[id] && bundles[id][n]) || `/study/assets/slides/${id}/p-${pad(n)}.jpg`;

// ---- slide viewer (modal) ----

export async function openViewer(id, pages, start = 0) {
  await ensureSlides(id);
  let i = start;
  const img = h('img', { alt: '' });
  const cap = h('span', { class: 'v-cap' });
  const fail = h('p', { class: 'v-fail', hidden: true, text: 'تعذّر تحميل صورة السلايد. ما يأثر على الشرح المكتوب.' });
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  // Holding an arrow walks through the slides but stops at the ends instead of wrapping round.
  const stepBy = (d) => { const k = i + d; if (k < 0 || k >= pages.length) return false; show(k); };
  const show = (k) => {
    i = (k + pages.length) % pages.length;
    fail.hidden = true; img.hidden = false;
    zoom.reset(false); showSharp(img, id, pages[i], fail); img.alt = `السلايد ${pages[i]}`;
    cap.textContent = `السلايد ${pages[i]}${pages.length > 1 ? ` · ${i + 1}/${pages.length}` : ''}`;
  };
  img.onerror = () => { img.hidden = true; fail.hidden = false; };
  img.draggable = false;
  const frame = h('div', { class: 'v-stage' }, img);
  const zoom = attachZoom(frame, img, { onSwipe: (d) => { if (pages.length > 1) show(i + d); } });
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); };   // slides read left to right: right = next, left = back
  const overlay = h('div', { class: 'viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'عارض السلايدات', onclick: (e) => { if (e.target === overlay) close(); } },
    h('div', { class: 'v-box' }, frame, fail,
      h('p', { class: 'v-hint', text: 'قرّب بإصبعين أو بالضغط مرتين' }),
      h('div', { class: 'v-bar', dir: 'ltr' },   // always left-to-right, so the back arrow is on the left and the next arrow points right
        pages.length > 1 ? held(h('button', { type: 'button', class: 'btn v-arrow', onclick: () => show(i - 1), 'aria-label': 'السابق' }, '‹'), () => stepBy(-1)) : null,
        cap,
        pages.length > 1 ? held(h('button', { type: 'button', class: 'btn v-arrow', onclick: () => show(i + 1), 'aria-label': 'التالي' }, '›'), () => stepBy(1)) : null,
        h('button', { type: 'button', class: 'btn primary', onclick: close }, 'إغلاق'))));
  document.body.append(overlay);
  document.addEventListener('keydown', onKey);
  show(i);
}



// ---------- Extended explanations: the "i" popup with a small animation ----------
// A block's info = { ar, en, a: { t, ... } }. The text is Claude's own supplementary explanation (never lecture text);
// the animation draws the exact part the block talks about. Labels come from the lecture's own info.L dictionary.
const NS = 'http://www.w3.org/2000/svg';
const S = (tag, attrs = {}, ...kids) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v); el.append(...kids.filter((x) => x != null)); return el; };
const T = (x, y, text, cls = '', anchor = 'middle') => S('text', { x, y, class: `an-t ${cls}`.trim(), 'text-anchor': anchor }, text);
const pill = (x, y, cls = 'p1', go = null, delay = 0) => { const g = S('g', { transform: `translate(${x} ${y})` }); const b = S('g', { class: `an-pill ${cls}`.trim(), style: `${go ? `--tx:${go[0] - x}px;--ty:${go[1] - y}px;` : ''}animation-delay:${delay}s` }, S('rect', { x: -13, y: -6, width: 26, height: 12, rx: 6 }), S('line', { x1: 0, y1: -6, x2: 0, y2: 6 })); g.append(b); return g; };

function animBug(a, L) {
  const mode = a.mode || 'targets'; const hi = a.hi || 'all';
  const svg = S('svg', { viewBox: '0 0 360 220', class: 'an', role: 'img', 'aria-label': L('bacterium') });
  const dim = (k) => (mode === 'targets' && hi !== 'all' && hi !== k ? ' dim' : '');
  const on = (k) => (mode === 'targets' && (hi === 'all' || hi === k) ? ' hit' : '');
  const d = (i) => `animation-delay:${i * 0.7}s`;
  svg.append(S('rect', { x: 70, y: 70, width: 220, height: 90, rx: 45, class: `an-wall${dim('wall')}${on('wall')}${mode === 'uptake' ? ' crack' : ''}`, style: d(0) }));
  svg.append(S('rect', { x: 80, y: 80, width: 200, height: 70, rx: 35, class: 'an-mem' }));
  svg.append(S('g', { class: `an-ribo${dim('protein')}${on('protein')}`, style: d(1) }, S('circle', { cx: 120, cy: 102, r: 7 }), S('circle', { cx: 142, cy: 124, r: 7 }), S('circle', { cx: 112, cy: 128, r: 7 })));
  svg.append(S('path', { d: 'M170 106 q10 -16 20 0 t20 0 t20 0 t20 0', class: `an-dna${dim('dna')}${on('dna')}`, style: d(3) }));
  svg.append(S('g', { class: `an-fol${dim('folate')}${on('folate')}`, style: d(2) }, S('circle', { cx: 180, cy: 138, r: 6 }), S('circle', { cx: 210, cy: 138, r: 6 }), S('circle', { cx: 240, cy: 138, r: 6 }), S('path', { d: 'M187 138 h16 M217 138 h16' })));
  const lab = (k, x, y, anc, tx, ty) => svg.append(S('line', { x1: x + (anc === 'start' ? 4 : -4), y1: y - 4, x2: tx, y2: ty, class: 'an-lead' }), T(x, y, L(k), 'an-lbl', anc));
  if (mode === 'targets') { lab('wall', 8, 52, 'start', 78, 80); lab('protein', 8, 190, 'start', 118, 132); lab('dna', 352, 52, 'end', 250, 106); lab('folate', 352, 190, 'end', 225, 142); }
  const go = { wall: [64, 115], protein: [128, 113], folate: [210, 150], dna: [215, 100] };
  if (mode === 'targets' && hi !== 'all') svg.append(pill(24, 24, 'p1', go[hi] || go.wall));
  if (mode === 'enzyme') {
    svg.append(S('path', { d: 'M118 100 l16 15 l-16 15 z', class: 'an-enz' }), T(126, 182, L('enzyme'), 'an-lbl'));
    svg.append(pill(24, 40, 'p1 split', [92, 115]), T(40, 20, L('betalactam'), 'an-lbl', 'start'));
  }
  if (mode === 'altered') {
    svg.append(S('path', { d: 'M150 100 h24 v30 h-24 v-10 h10 v-10 h-10 z', class: 'an-site' }), T(162, 182, L('pbp'), 'an-lbl'));
    svg.append(pill(24, 115, 'p1 bounce', [128, 115]), T(40, 20, L('betalactam'), 'an-lbl', 'start'));
  }
  if (mode === 'efflux') {
    svg.append(S('rect', { x: 62, y: 100, width: 22, height: 30, rx: 4, class: 'an-pump' }), T(40, 150, L('pump'), 'an-lbl'));
    svg.append(pill(160, 115, 'p1 out', [10, 115]), T(180, 62, L('inside'), 'an-lbl'));
  }
  if (mode === 'porin') {
    svg.append(S('rect', { x: 62, y: 100, width: 16, height: 30, rx: 3, class: 'an-gate' }), S('path', { d: 'M54 104 l32 22 M86 104 l-32 22', class: 'an-x' }), T(40, 150, L('porin'), 'an-lbl'));
    svg.append(pill(8, 115, 'p1 stop', [38, 115]));
  }
  if (mode === 'uptake') {
    svg.append(T(180, 58, L('crack'), 'an-lbl'));
    [0, 1, 2].forEach((i) => svg.append(pill(28, 96 + i * 18, 'p2 in', [110 + i * 14, 104 + i * 14], i * 0.8)));
  }
  if (mode === 'shield') {
    svg.append(S('path', { d: 'M118 100 l16 15 l-16 15 z', class: 'an-enz' }), S('path', { d: 'M104 96 q-12 19 0 38', class: 'an-shield' }), T(112, 182, L('shield'), 'an-lbl'));
    svg.append(S('path', { d: 'M168 100 h24 v30 h-24 z', class: 'an-site' }), T(180, 198, L('pbp'), 'an-lbl'));
    svg.append(pill(24, 40, 'p1', [150, 115]), T(40, 20, L('betalactam'), 'an-lbl', 'start'));
  }
  return svg;
}

function animTubes(a, L) {
  const svg = S('svg', { viewBox: '0 0 360 252', class: 'an', role: 'img', 'aria-label': L('tubes') });
  const conc = ['0.25', '0.5', '1', '2', '4', '8']; const hi = a.hi || 'all';
  const grow = [1, 1, 1, 0, 0, 0]; const regrow = [null, null, null, null, 1, 0];
  conc.forEach((c, i) => {
    const x = 28 + i * 54;
    svg.append(S('rect', { x, y: 40, width: 30, height: 80, rx: 8, class: `an-tube${grow[i] ? ' turbid' : ''}` }));
    if (grow[i]) [0, 1, 2, 3, 4].forEach((k) => svg.append(S('circle', { cx: x + 8 + (k % 3) * 7, cy: 62 + k * 10, r: 3, class: 'an-bac', style: `animation-delay:${k * 0.3}s` })));
    svg.append(T(x + 15, 138, c, 'an-n'));
    if (regrow[i] != null) {
      svg.append(S('circle', { cx: x + 15, cy: 180, r: 20, class: 'an-plate' }));
      if (regrow[i]) [[-7, -4], [3, 5], [8, -6], [-3, 8]].forEach((q, k) => svg.append(S('circle', { cx: x + 15 + q[0], cy: 180 + q[1], r: 3.4, class: 'an-col', style: `animation-delay:${k * 0.25}s` })));
    }
  });
  svg.append(T(180, 24, L('tubesTop'), 'an-lbl'), T(180, 224, L('plates'), 'an-lbl'));
  if (hi === 'all' || hi === 'mic' || hi === 'ratio') { svg.append(S('rect', { x: 28 + 3 * 54 - 6, y: 34, width: 42, height: 92, rx: 12, class: 'an-ring' }), T(28 + 3 * 54 + 15, 156, 'MIC', 'an-tag')); }
  if (hi === 'all' || hi === 'regrow') svg.append(S('circle', { cx: 28 + 4 * 54 + 15, cy: 180, r: 26, class: 'an-ring' }));
  if (hi === 'all' || hi === 'mbc' || hi === 'ratio') { svg.append(S('circle', { cx: 28 + 5 * 54 + 15, cy: 180, r: 26, class: 'an-ring' }), T(28 + 5 * 54 + 15, 156, 'MBC', 'an-tag')); }
  if (hi === 'ratio') svg.append(T(180, 246, '8 ÷ 2 = 4  ≤ 4', 'an-big'));
  return svg;
}

function animPk(a, L) {
  const svg = S('svg', { viewBox: '0 0 360 220', class: 'an', role: 'img', 'aria-label': L('pk') });
  svg.append(S('path', { d: 'M40 20 V180 H340', class: 'an-axis' }), T(24, 100, L('conc'), 'an-lbl', 'middle'), T(340, 200, L('time'), 'an-lbl', 'end'));
  svg.append(S('line', { x1: 40, y1: 120, x2: 340, y2: 120, class: 'an-mic' }), T(336, 114, 'MIC', 'an-tag', 'end'));
  const mode = a.mode || 'peak';
  if (mode === 'peak') {
    svg.append(S('path', { d: 'M40 180 L70 34 C100 80 130 140 175 160 C230 176 290 178 340 180', class: 'an-curve', pathLength: 100 }));
    svg.append(T(82, 28, 'Cmax', 'an-tag', 'start'));
    svg.append(S('rect', { x: 150, y: 124, width: 150, height: 52, rx: 8, class: 'an-pae' }), T(225, 152, L('pae'), 'an-lbl'));
  } else {
    svg.append(S('path', { d: 'M40 180 L58 70 L112 118 L130 70 L184 118 L202 70 L256 118 L340 150', class: 'an-curve', pathLength: 100 }));
    svg.append(S('path', { d: 'M58 70 L112 118 H130 L184 118 H202 L256 118 L202 70 L184 70 L130 70 L112 70 Z', class: 'an-above' }));
    svg.append(T(190, 58, L('above'), 'an-lbl'));
    if (a.hi === 'cmax') svg.append(S('circle', { cx: 58, cy: 70, r: 9, class: 'an-ring' }), T(66, 56, 'Cmax', 'an-tag', 'start'));
  }
  return svg;
}

function animPath(a, L) {
  const svg = S('svg', { viewBox: '0 0 360 200', class: 'an', role: 'img', 'aria-label': L('folatePath') });
  const nodes = [['PABA', 40], ['DHF', 180], ['THF', 320]];
  nodes.forEach(([n, x]) => svg.append(S('rect', { x: x - 34, y: 60, width: 68, height: 34, rx: 17, class: 'an-node' }), T(x, 82, n, 'an-n')));
  [[74, 146], [214, 286]].forEach(([x1, x2], i) => { svg.append(S('line', { x1, y1: 77, x2, y2: 77, class: 'an-arrow', style: `animation-delay:${i * 0.8}s` })); svg.append(S('rect', { x: (x1 + x2) / 2 - 7, y: 100, width: 14, height: 34, rx: 4, class: 'an-block', style: `animation-delay:${i * 0.8}s` }), T((x1 + x2) / 2, 156, i ? 'Trimethoprim' : 'Sulfamethoxazole', 'an-tag')); });
  svg.append(T(180, 30, L('seq'), 'an-lbl'));
  return svg;
}

function animTag(a, L) {
  const lb = Array.isArray(a.label) ? a.label[L.en ? 1 : 0] : L(a.label || 'tag');
  const svg = S('svg', { viewBox: '0 0 360 200', class: 'an', role: 'img', 'aria-label': lb });
  svg.append(S('circle', { cx: 180, cy: 90, r: 52, class: `an-badge ${a.tone || 'warn'}` }), S('circle', { cx: 180, cy: 90, r: 52, class: 'an-pulse' }));
  svg.append(S('text', { x: 180, y: 106, class: 'an-emoji', 'text-anchor': 'middle' }, a.icon || '💊'), T(180, 172, lb, 'an-lbl'));
  return svg;
}


// ---- generic animations: author supplies the words as [ar, en] pairs (or keys of the lecture's infoL) ----
const TX = (v, L) => (Array.isArray(v) ? v[L.en ? 1 : 0] : (v == null ? '' : String(v)));
const isHi = (hi, i) => hi === 'all' || hi == null || (Array.isArray(hi) ? hi.includes(i) : hi === i);
const wrapTxt = (svg, x, y, text, cls, max = 14, maxPx = 0) => { const w = String(text).split(' '); const lines = []; let cur = ''; w.forEach((t) => { if ((cur + ' ' + t).trim().length > max && cur) { lines.push(cur); cur = t; } else cur = (cur + ' ' + t).trim(); }); if (cur) lines.push(cur); const t = S('text', { x, y: y - (lines.length - 1) * 7, class: `an-t ${cls}`, 'text-anchor': 'middle' }); if (maxPx) { const per = cls.includes('an-n') ? 7.8 : 6.8; const est = Math.max(...lines.map((l) => l.length)) * per; if (est > maxPx) t.style.fontSize = Math.max(8, (cls.includes('an-n') ? 13 : 11.5) * maxPx / est).toFixed(1) + 'px'; } lines.slice(0, 3).forEach((ln, i) => t.append(S('tspan', { x, dy: i ? 14 : 0 }, ln))); svg.append(t); };

function animFlow(a, L) {
  const nodes = a.n || []; const n = nodes.length; const labels = nodes.map((v) => TX(v, L));
  const vert = n > 3 || labels.some((t) => t.length > 22); const rtl = !L.en;
  const H = vert ? 34 + n * 50 : 150; const svg = S('svg', { viewBox: `0 0 360 ${H}`, class: 'an', role: 'img', 'aria-label': TX(a.title || 'flow', L) });
  svg.append(S('defs', {}, S('marker', { id: 'ah', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, S('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#59b8ff' }))));
  if (a.title) svg.append(T(180, 16, TX(a.title, L), 'an-lbl'));
  nodes.forEach((v, i) => {
    const hit = isHi(a.hi, i); const cls = `an-nd${a.hi != null && a.hi !== 'all' ? (hit ? ' hit' : ' dim') : ''}`;
    if (vert) {
      const y = 28 + i * 50; svg.append(S('rect', { x: 40, y, width: 280, height: 38, rx: 14, class: cls })); wrapTxt(svg, 180, y + 23, labels[i], 'an-n', 34);
      if (i < n - 1) svg.append(S('path', { d: `M180 ${y + 38} v11`, class: 'an-arrow', 'marker-end': 'url(#ah)', style: `animation-delay:${i * 0.25}s` }));
    } else {
      const w = 360 / n; const k = rtl ? n - 1 - i : i; const x = k * w + 8; svg.append(S('rect', { x, y: 52, width: w - 16, height: 50, rx: 14, class: cls }));
      wrapTxt(svg, x + (w - 16) / 2, 80, labels[i], 'an-n', Math.max(7, Math.floor((w - 20) / 7)));
      if (i < n - 1) { const x1 = rtl ? x : x + w - 16; const x2 = rtl ? x - 16 : x + w; svg.append(S('path', { d: `M${x1} 77 H${x2}`, class: 'an-arrow', 'marker-end': 'url(#ah)', style: `animation-delay:${i * 0.25}s` })); }
    }
  });
  if (a.note) svg.append(T(180, H - 8, TX(a.note, L), 'an-tag'));
  return svg;
}

function animCmp(a, L) {
  // Boxes grow with the text: long headers and cell texts wrap onto up to 3 lines instead of spilling over their neighbours.
  const cols = a.cols || []; const n = cols.length; const w = 360 / n; const bw = w - 12;
  const per = (bw - 8) / 6.6; const hper = (bw - 8) / 7.6;
  const lines = (t, max) => { let cur = ''; let k = 0; String(t).split(' ').forEach((x) => { if ((cur + ' ' + x).trim().length > max && cur) { k += 1; cur = x; } else cur = (cur + ' ' + x).trim(); }); return Math.min(3, k + (cur ? 1 : 0)) || 1; };
  const rows = Math.max(...cols.map((c) => (c.i || []).length), 1);
  const hh = 16 + 14 * Math.max(...cols.map((c) => lines(TX(c.h, L), Math.floor(hper))), 1);
  const rh = []; for (let r = 0; r < rows; r += 1) rh.push(18 + 13 * Math.max(...cols.map((c) => (c.i && c.i[r] != null ? lines(TX(c.i[r], L), Math.floor(per)) : 1)), 1));
  const top = a.title ? 24 : 6; const H = top + hh + 8 + rh.reduce((x, y) => x + y + 6, 0) + 6;
  const svg = S('svg', { viewBox: `0 0 360 ${H}`, class: 'an', role: 'img', 'aria-label': 'comparison' });
  if (a.title) svg.append(T(180, 14, TX(a.title, L), 'an-lbl'));
  cols.forEach((c, k) => {
    const hit = isHi(a.hi, k); const x = (L.en ? k : n - 1 - k) * w + 6; const g = S('g', { class: a.hi != null && a.hi !== 'all' ? (hit ? 'hit' : 'dim') : '' });
    g.append(S('rect', { x, y: top, width: bw, height: hh, rx: 10, class: 'an-nd' })); wrapTxt(g, x + bw / 2, top + hh / 2 + 4, TX(c.h, L), 'an-n', Math.floor(hper), bw - 8);
    let y = top + hh + 8;
    (c.i || []).forEach((it, r) => { g.append(S('rect', { x, y, width: bw, height: rh[r], rx: 8, class: 'an-cell-i' })); wrapTxt(g, x + bw / 2, y + rh[r] / 2 + 4, TX(it, L), 'an-lbl', Math.floor(per), bw - 8); y += rh[r] + 6; });
    svg.append(g);
  });
  return svg;
}

function animCycle(a, L) {
  const nodes = a.n || []; const n = nodes.length; const cx = 180; const cy = 112; const r = 74;
  const svg = S('svg', { viewBox: '0 0 360 235', class: 'an', role: 'img', 'aria-label': TX(a.title || 'cycle', L) });
  svg.append(S('circle', { cx, cy, r, class: 'an-orbit' }));
  const P = (i) => [cx + r * Math.sin((2 * Math.PI * i) / n), cy - r * Math.cos((2 * Math.PI * i) / n)];
  nodes.forEach((v, i) => { const [x, y] = P(i); const hit = isHi(a.hi, i); svg.append(S('circle', { cx: x, cy: y, r: 19, class: `an-nd${a.hi != null && a.hi !== 'all' ? (hit ? ' hit' : ' dim') : ''}` })); wrapTxt(svg, x, y + 4, TX(v, L), 'an-lbl', 7); });
  if (a.c) wrapTxt(svg, cx, cy + 4, TX(a.c, L), 'an-n', 12);
  const dot = S('circle', { r: 5, class: 'an-dot' }); const am = S('animateMotion', { dur: '6s', repeatCount: 'indefinite', path: `M${cx} ${cy - r} A${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}` });
  if (!reducedMotion()) { dot.append(am); svg.append(dot); }
  return svg;
}

function animCell(a, L) {
  const svg = S('svg', { viewBox: '0 0 360 230', class: 'an', role: 'img', 'aria-label': 'cell' });
  const st = a.s || 'normal'; const hi = a.hi || 'all';
  const d = (k) => (hi !== 'all' && hi !== k ? ' dim' : (hi === k ? ' hit' : ''));
  const big = st === 'swell' ? 1.12 : st === 'shrink' ? 0.82 : 1;
  const g = S('g', { transform: `translate(180 115) scale(${big}) translate(-180 -115)` });
  g.append(S('ellipse', { cx: 180, cy: 115, rx: 130, ry: 88, class: `an-cmem${d('membrane')}${st === 'bleb' ? ' bleb' : ''}` }));
  if (st === 'bleb') [[62, 70], [300, 80], [90, 190], [275, 175]].forEach(([x, y], i) => g.append(S('circle', { cx: x, cy: y, r: 13, class: 'an-bl', style: `animation-delay:${i * 0.3}s` })));
  g.append(S('ellipse', { cx: 170, cy: 108, rx: 40, ry: 32, class: `an-nuc${d('nucleus')}${st === 'pyk' ? ' pyk' : ''}` }));
  [[250, 100], [235, 160]].forEach(([x, y], i) => g.append(S('ellipse', { cx: x, cy: y, rx: 22, ry: 11, class: `an-mito${d('mito')}${st === 'swell' ? ' sw' : ''}`, style: `animation-delay:${i * 0.4}s` })));
  g.append(S('path', { d: 'M95 150 q14 -14 28 0 t28 0 t28 0', class: `an-er${d('er')}` }));
  if (st === 'fat') [[110, 100], [128, 82], [208, 150], [190, 168]].forEach(([x, y], i) => g.append(S('circle', { cx: x, cy: y, r: 9, class: 'an-fatd', style: `animation-delay:${i * 0.3}s` })));
  if (st === 'swell') [[105, 100], [200, 160]].forEach(([x, y]) => g.append(S('ellipse', { cx: x, cy: y, rx: 12, ry: 8, class: 'an-vac' })));
  svg.append(g);
  const nm = { membrane: ['الغشاء الخلوي', 'Cell membrane'], nucleus: ['النواة', 'Nucleus'], mito: ['الميتوكوندريا', 'Mitochondria'], er: ['الشبكة الإندوبلازمية', 'ER'] };
  const k = hi === 'all' ? null : hi; if (k && nm[k]) svg.append(T(180, 224, a.lab ? TX(a.lab, L) : TX(nm[k], L), 'an-tag'));
  else if (a.lab) svg.append(T(180, 224, TX(a.lab, L), 'an-tag'));
  if (st !== 'normal') svg.append(T(180, 14, TX(a.t2 || ({ swell: ['تورّم الخلية', 'Cell swelling'], shrink: ['انكماش الخلية', 'Shrinkage'], bleb: ['فقاعات الغشاء', 'Blebs'], fat: ['قطرات دهنية', 'Fat droplets'], pyk: ['نواة منكمشة', 'Pyknosis'] }[st] || ''), L), 'an-lbl'));
  return svg;
}

const ANIMS = { bug: animBug, tubes: animTubes, pk: animPk, path: animPath, tag: animTag, flow: animFlow, cmp: animCmp, cycle: animCycle, cell: animCell };

function mnCard(mn, saga, en) {
  return h('section', { class: 'mn-card', 'aria-label': 'نيمونيك للحفظ' },
    h('div', { class: 'mn-top' }, h('span', { class: 'mn-badge', text: '🧠 نيمونيك' }), h('b', { class: 'mn-title' }, richText(mn.n))),
    h('p', { class: 'mn-line' }, richText(mn.ar)),
    mn.k && mn.k.length ? h('ol', { class: 'mn-keys' }, mn.k.map(([a, b]) => h('li', {}, h('span', { class: 'mn-key', dir: 'auto' }, richText(a, 'rt k')), h('span', { class: 'mn-val' }, richText(b))))) : null,
    mn.th ? h('p', { class: 'mn-thread' }, h('b', { text: `🧵 ${saga ? saga.n : 'الحكاية'}: ` }), richText(mn.th)) : null,
    h('small', { class: 'mn-note', text: 'للحفظ فقط، مو من نص المحاضرة.' }),
    en ? h('small', { class: 'mn-note', text: 'النيمونيك مكتوب بالعربي (مع رموز إنجليزية)، لأن الجناس والقافية ما يترجمون.' }) : null);
}

// The one-line takeaway under the explanation: the note to remember from this paragraph.
function takeBox(deep, en) {
  const t = deep && deep.take && (en ? deep.take[1] : deep.take[0]);
  if (!t) return null;
  return h('aside', { class: 'ip-take', 'aria-label': en ? 'Takeaway' : 'الخلاصة' }, h('b', { class: 'ip-take-h', 'data-nt': '', text: en ? '📌 Takeaway' : '📌 الخلاصة' }), richBlock(t, { class: 'ip-text' }));
}

// With a long explanation: titled cards (steps, bullets) and the abbreviations line; without one: the short text.
function infoBody(short, long) {
  if (!long) return short.split('\n\n').filter(Boolean).map((t) => richBlock(t, { class: 'ip-text' }));
  const cards = parseDeep(long).map((s, i) => h('section', { class: `ip-sec s${i % 4}`, style: `animation-delay:${Math.min(i, 6) * 70}ms` },
    s.h ? h('h4', { class: 'ip-h', 'data-nt': '', text: s.h }) : null,
    s.kind === 'p' ? richBlock(s.text, { class: 'ip-text' }) : listBox(s.items, { kind: s.kind === 'ol' ? 'path' : 'cards', textClass: 'ip-text' })));
  const tail = abbrevTail(short);
  return tail ? [...cards, keyParagraph(tail, { class: 'ip-text ip-abbr' })] : cards;
}

export function openInfo({ info, deep, mn, saga, lang = 'ar', labels = {}, quote = '', onClose }) {
  const en = lang === 'en';
  const L = (k) => { const v = labels[k]; return v ? v[en ? 1 : 0] : k; }; L.en = en;
  const stage = h('div', { class: 'ip-stage' });
  // A small player under the picture: pause, replay, and slow motion so each step can be followed.
  let rate = 1, paused = false;
  const applyPlayer = () => {
    const svgEl = stage.querySelector('svg');
    stage.getAnimations?.({ subtree: true }).forEach((a) => { a.playbackRate = rate; if (paused) a.pause(); else a.play(); });
    if (svgEl && svgEl.pauseAnimations) { if (paused) svgEl.pauseAnimations(); else svgEl.unpauseAnimations(); }
  };
  const play = () => { stage.replaceChildren(); const f = ANIMS[info.a && info.a.t]; if (f) stage.append(f(info.a, L)); paused = false; pauseBtn.textContent = '⏸ وقّف'; applyPlayer(); };
  const pauseBtn = h('button', { type: 'button', class: 'btn', onclick: () => { paused = !paused; pauseBtn.textContent = paused ? '▶ كمّل' : '⏸ وقّف'; applyPlayer(); } }, '⏸ وقّف');
  const speedBtns = [[0.5, 'بطيء'], [1, 'عادي'], [2, 'سريع']].map(([r, label]) => h('button', { type: 'button', class: 'btn' + (r === 1 ? ' primary' : ''), 'aria-pressed': String(r === 1), onclick: (e) => { rate = r; speedBtns.forEach((b) => { b.classList.remove('primary'); b.setAttribute('aria-pressed', 'false'); }); e.currentTarget.classList.add('primary'); e.currentTarget.setAttribute('aria-pressed', 'true'); applyPlayer(); } }, label));
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); if (onClose) onClose(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const text = (en ? info.en : info.ar) || info.ar;
  const overlay = h('div', { class: 'viewer ip', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'شرح موسّع', onclick: (e) => { if (e.target === overlay) close(); } },
    h('div', { class: 'ip-panel', dir: en ? 'ltr' : 'rtl' },
      h('div', { class: 'ip-head' }, h('b', { text: 'شرح موسّع' }), h('span', { class: 'ip-note', text: 'توضيح إضافي، مو من نص المحاضرة' }), h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'إغلاق', onclick: close }, '✕')),
      quote ? h('blockquote', { class: 'ip-quote', text: quote }) : null,
      ...(mn ? [mnCard(mn, saga, en)] : []),
      ...infoBody(text, deep && (en ? deep.en : deep.ar)),
      takeBox(deep, en),
      info.a ? h('div', { class: 'ip-anim' }, stage, h('div', { class: 'ip-player row', role: 'group', 'aria-label': 'تحكم بالحركة' }, pauseBtn, h('button', { type: 'button', class: 'btn', onclick: play }, '↻ أعد التشغيل'), ...speedBtns)) : null));
  document.body.append(overlay); document.addEventListener('keydown', onKey); play();
  overlay.querySelector('button')?.focus();
  return close;
}
