// Tiny DOM builder. Text always goes through text nodes (never innerHTML).
// Mixed Arabic/English text: wrap every Latin run in an LTR isolate so it keeps its own direction and the
// neutral characters around it (spaces, brackets, commas, full stops) are resolved by the Arabic base direction.
const AR = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
const WORD = '[A-Za-z\\u00C0-\\u024F\\u0370-\\u03FF][A-Za-z0-9\\u00C0-\\u024F\\u0370-\\u03FF]*';
const NUM = '\\d+(?:[.,]\\d+)?%?';
const JOIN = '(?:[ ]+|[ ]?[.\\-\\u2013\\/\'\\u2019+:,][ ]?)';
const RUN = new RegExp(`${WORD}(?:${JOIN}(?:${WORD}|${NUM}))*(?:[ ]?\\((?:\\+|-|\\u2212)\\)|[+\\u2212](?![A-Za-z0-9]))?`, 'g');

const AR_END = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]$/;
const AR_START = /^[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

// -> null when nothing needs isolating, else [{ t, ltr }] covering the whole string in order.
// A line with Latin text and no Arabic letters (an Arabic-mode note written only with English terms, joined by Arabic
// commas or the right-to-left flow arrow) reads left to right: Arabic punctuation turns Latin and ← turns →, so the
// words keep their order and the arrow still points from cause to result. Lines with Arabic letters are unchanged.
export function latinLine(str) {
  const s = String(str);
  if (!/[A-Za-z]/.test(s) || /[\u0621-\u064A\u0671-\u06D3]/.test(s)) return s;
  return s.replace(/\s*\u060C\s*/g, ', ').replace(/\s*\u061B\s*/g, '; ').replace(/\u061F/g, '?').replace(/\u2190/g, '\u2192');
}

export function splitBidi(str) {
  if (typeof str !== 'string' || !AR.test(str) || !/[A-Za-z]/.test(str)) return null;
  const out = []; let last = 0; let m;
  RUN.lastIndex = 0;
  while ((m = RUN.exec(str))) {
    if (m.index > last) out.push({ t: str.slice(last, m.index), ltr: false });
    out.push({ t: m[0], ltr: true });
    last = m.index + m[0].length;
  }
  if (!out.length) return null;
  if (last < str.length) out.push({ t: str.slice(last), ltr: false });
  // An Arabic letter touching the English run (e.g. the prefix و) gets a hair of space so the two scripts do not fuse.
  out.forEach((p, i) => { if (p.ltr) { p.gb = !!(out[i - 1] && AR_END.test(out[i - 1].t)); p.ga = !!(out[i + 1] && AR_START.test(out[i + 1].t)); } });
  return out;
}

const PROPS = new Set(['disabled', 'value', 'checked', 'min', 'max', 'step', 'type', 'placeholder']);

// Text with Arabic and English together: each English run gets an invisible LTR isolate (U+2066..U+2069) so the two
// directions never tangle. Kept inside ONE text node so the English-interface translator still sees the whole sentence.
export function isolateBidi(str) {
  // English-only text (a title, "50 XP", a gene name) inside an Arabic element: keep it one left-to-right run, so
  // "50 XP" never shows as "XP 50" and a closing bracket never jumps to the other end.
  if (typeof str === 'string' && /[A-Za-z]/.test(str) && !AR.test(str) && /\s|[()\[\]]|\d/.test(str)) return `\u2066${str}\u2069`;
  const parts = splitBidi(String(str));
  if (!parts) return null;
  return parts.map((p) => (p.ltr ? `${p.gb ? '\u200A' : ''}\u2066${p.t}\u2069${p.ga ? '\u200A' : ''}` : p.t)).join('');
}

// Mnemonic and mixed-language text: every English run becomes its own isolated, left-to-right word-chip
// (so it never flips the Arabic around it), and the Arabic stays in one calm right-to-left flow.
export function richText(str, cls = 'rt') {
  const box = document.createElement('span'); box.className = cls; box.setAttribute('dir', 'auto');
  const parts = splitBidi(String(str ?? ''));
  if (!parts) { box.textContent = String(str ?? ''); return box; }
  parts.forEach((p) => {
    if (p.ltr) { const b = document.createElement('bdi'); b.className = 'lat'; b.setAttribute('dir', 'ltr'); b.textContent = p.t.trim(); box.append(b); if (/\s$/.test(p.t)) box.append(' '); }
    else box.append(document.createTextNode(p.t));
  });
  return box;
}

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = isolateBidi(v) ?? v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') {
      // Custom properties (--x) must go through setProperty; Object.assign silently drops them.
      for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    }
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else if (c instanceof Node) el.append(c);
    else el.append(document.createTextNode(isolateBidi(c) ?? String(c)));
  };
  kids.forEach(add);
  return el;
}

export const setText = (el, str) => { el.textContent = isolateBidi(str) ?? str; return el; };
export const clear = (el) => { el.replaceChildren(); return el; };
// Motion: 'on' (default, full animations), 'auto' (follow the device's reduce-motion setting), 'off'.
// Some computers switch animations off system-wide, which silently killed every animation here; now it is the person's choice.
const MOTION_KEY = 'mq_motion';
export const getMotion = () => { try { const v = localStorage.getItem(MOTION_KEY); return v === 'auto' || v === 'off' ? v : 'on'; } catch { return 'on'; } };
export function setMotion(v) { try { localStorage.setItem(MOTION_KEY, v); } catch { /* private mode */ } if (typeof document !== 'undefined') document.documentElement.dataset.motion = v; }
if (typeof document !== 'undefined') document.documentElement.dataset.motion = getMotion();
export const reducedMotion = () => { const m = getMotion(); return m === 'off' || (m === 'auto' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
export const nf = (n) => new Intl.NumberFormat('ar-SA-u-nu-latn').format(n);

const SVG_NS = 'http://www.w3.org/2000/svg';
export function svg(tag, props, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(props || {})) if (v != null && v !== false) el.setAttribute(k, v === true ? '' : v);
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

// Native append/prepend/replaceChildren turn null into the text "null". Conditional children (cond ? node : null) are common, so skip empty ones.
if (typeof Element !== 'undefined' && !Element.prototype.__mqSafe) {
  for (const m of ['append', 'prepend', 'replaceChildren']) {
    const native = Element.prototype[m];
    Element.prototype[m] = function (...kids) { return native.apply(this, kids.filter((c) => c != null && c !== false)); };
  }
  Element.prototype.__mqSafe = true;
}

// Coloured key words in explanations: on unless the student switches them off. CSS does the rest, so no redraw is needed.
const KW_KEY = 'mq_keywords';
export const getKeywords = () => { try { return localStorage.getItem(KW_KEY) === 'off' ? 'off' : 'on'; } catch { return 'on'; } };
export function setKeywords(v) { try { localStorage.setItem(KW_KEY, v); } catch { /* private mode */ } if (typeof document !== 'undefined') document.documentElement.dataset.kw = v; }
if (typeof document !== 'undefined') document.documentElement.dataset.kw = getKeywords();
