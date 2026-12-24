import { h, clear, reducedMotion } from './dom.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { REGISTRY } from '../../data/registry.js';
import { SLIDE_COUNTS } from '../../data/slides/meta.js';
import { ensureSlides, ensureLib, slideSrc, hdSrc, showSharp } from './viewer.js';
import { attachZoom } from './zoombox.js';
import { held } from '../../../shared/hold-repeat.js';
import { debounce } from '../../../shared/speed-kit.js';

// The slide library: every lecture's slides in one free place, with a full-screen reader (zoom, pan, thumbnails).
// Nothing here is bought or unlocked; it is available from the first visit.

const POS_KEY = 'mq_slidepos_v1';
const readPos = () => { try { const o = JSON.parse(localStorage.getItem(POS_KEY)); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
const savePos = (id, n) => { try { localStorage.setItem(POS_KEY, JSON.stringify({ ...readPos(), [id]: n })); } catch { /* storage unavailable: the reader just opens at slide 1 next time */ } };

let closeActive = null;

export async function renderSlideLibrary(openId) {
  closeActive?.();
  const pos = readPos();
  const root = h('div', { class: 'sl' });
  const query = h('input', { type: 'search', class: 'sl-q', placeholder: 'ابحث عن محاضرة', 'aria-label': 'ابحث عن محاضرة' });
  const grid = h('div', { class: 'sl-worlds' });
  const draw = () => {
    const q = query.value.trim().toLowerCase();
    clear(grid);
    for (const [wid, W] of Object.entries(WORLDS)) {
      const items = W.topics.map((t) => REGISTRY.find((l) => l.topic === t && l.ready && SLIDE_COUNTS[l.id])).filter(Boolean)
        .filter((l) => !q || `${l.title_ar} ${l.title}`.toLowerCase().includes(q));
      if (!items.length) continue;
      grid.append(h('section', { class: 'sl-world', style: { '--world': W.color } },
        h('h2', null, h('span', { 'aria-hidden': 'true', text: W.icon }), ` ${W.title_ar}`),
        h('div', { class: 'sl-cards' }, items.map((l) => {
          const n = SLIDE_COUNTS[l.id]; const at = Math.min(pos[l.id] || 0, n);
          return h('a', { class: 'sl-card', href: `#slides-${l.id}` },
            h('b', { text: l.title_ar }), h('small', { text: l.title }),
            h('span', { class: 'sl-meta' }, `${n} سلايد`, at > 1 ? ` · وصلت لـ ${at}` : ''),
            h('span', { class: 'sl-bar', 'aria-hidden': 'true' }, h('i', { style: { width: `${Math.round((at / n) * 100)}%` } })));
        }))));
    }
    if (!grid.children.length) grid.append(h('p', { class: 'lead', text: 'ما لقيت محاضرة بهالاسم.' }));
  };
  query.addEventListener('input', debounce(draw));
  root.append(h('h1', { text: 'مكتبة السلايدات' }),
    h('p', { class: 'lead', text: 'سلايدات كل المحاضرات في مكان واحد، مجانية دايماً. افتح أي محاضرة وكبّر وتنقّل بين الصفحات.' }), query, grid);
  draw();
  if (openId) { const entry = REGISTRY.find((l) => l.id === openId); if (entry) setTimeout(() => openReader(entry), 0); }
  return root;
}

// Opened from inside a lecture: the reader opens on top of the page you are on, and closing it
// (✕, Escape or the phone's back gesture) returns you to that exact spot, never to the library (owner rule 2026-12-20).
export function openSlides(id) {
  const entry = REGISTRY.find((l) => l.id === id);
  if (!entry || !SLIDE_COUNTS[id]) return false;
  openReader(entry, { inPlace: true });
  return true;
}

function openReader(entry, opts = {}) {
  closeActive?.();
  const inPlace = !!opts.inPlace;
  const id = entry.id; const total = SLIDE_COUNTS[id];
  let page = Math.min(Math.max(readPos()[id] || 1, 1), total);
  let strip = innerWidth >= 900;   // thumbnails open by default on wide screens only

  const img = h('img', { class: 'sr-img', alt: '', draggable: 'false' });
  const fail = h('p', { class: 'sr-fail', hidden: true, text: 'تعذّر تحميل هالسلايد. جرّب سلايداً ثانياً أو أعد فتح المكتبة.' });
  const layer = h('div', { class: 'sr-layer' }, img);
  const stage = h('div', { class: 'sr-stage' }, layer, fail);
  const num = h('input', { class: 'sr-num', type: 'number', min: '1', max: String(total), 'aria-label': 'رقم السلايد' });
  const of = h('span', { class: 'sr-of', text: `/ ${total}` });
  const zoomTxt = h('span', { class: 'sr-zoom', 'aria-live': 'polite', text: '100%' });
  const thumbs = h('div', { class: 'sr-thumbs', 'aria-label': 'السلايدات' });
  const loadNote = h('span', { class: 'sr-load', hidden: true, text: 'جاري التحميل…' });

  const show = (n) => {
    page = Math.min(Math.max(n, 1), total);
    fail.hidden = true; img.hidden = false; zoom.reset(false);
    showSharp(img, id, page, fail); img.alt = `السلايد ${page} من ${total}`;
    num.value = String(page); savePos(id, page);
    for (const t of thumbs.children) t.classList.toggle('on', Number(t.dataset.n) === page);
    thumbs.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    for (const k of [page + 1, page - 1]) if (k >= 1 && k <= total) hdSrc(id, k);   // warm the neighbours so turning pages feels instant
  };
  img.onerror = () => { img.hidden = true; fail.hidden = false; };
  const go = (d) => show(page + d);
  // Holding an arrow flips pages at a moderate pace and stops at the first or last page.
  const flip = (d) => () => { if (page + d < 1 || page + d > total) return false; go(d); };

  const zoom = attachZoom(stage, layer, { onSwipe: (d) => go(d), onChange: (z) => { zoomTxt.textContent = `${Math.round(z * 100)}%`; } });

  const onKey = (e) => {
    if (e.target === num) { if (e.key === 'Enter') { show(Number(num.value) || page); num.blur(); } return; }
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1);
    else if (e.key === 'Home') show(1);
    else if (e.key === 'End') show(total);
    else if (e.key === '+' || e.key === '=') zoom.zoomBy(1.25);
    else if (e.key === '-') zoom.zoomBy(0.8);
    else if (e.key === '0') zoom.reset(true);
    else return;
    e.preventDefault();
  };
  const onResize = () => zoom.apply();

  const btn = (label, aria, fn, cls = '') => h('button', { type: 'button', class: `btn sr-btn ${cls}`.trim(), 'aria-label': aria, title: aria, onclick: fn }, label);
  const fsBtn = btn('⛶', 'ملء الشاشة', () => { const el = overlay; if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.(); });
  let closed = false;
  const close = (fromPop) => {
    if (closed) return; closed = true;
    document.removeEventListener('keydown', onKey); removeEventListener('resize', onResize);
    removeEventListener('popstate', onPop); removeEventListener('hashchange', onHash);
    if (document.fullscreenElement) document.exitFullscreen?.();
    overlay.remove(); closeActive = null;
    if (inPlace) { if (fromPop !== true && history.state && history.state.mqSlides) history.back(); return; }   // drop the entry we pushed: you stay on the lecture
    if (/^#slides-/.test(location.hash)) history.replaceState(null, '', '#slides');   // back to the library list without re-opening the reader
  };
  const onPop = () => close(true);
  const onHash = () => close(true);
  const top = h('div', { class: 'sr-top', dir: 'ltr' },
    btn('☰', 'إظهار أو إخفاء الصور المصغّرة', () => { strip = !strip; overlay.classList.toggle('strip', strip); zoom.apply(); }, 'sr-tgl'),
    h('div', { class: 'sr-title', dir: 'auto' }, h('b', { text: entry.title_ar }), h('small', { text: entry.title })),
    h('div', { class: 'sr-nav' }, held(btn('‹', 'السابق', () => go(-1)), flip(-1)), num, of, held(btn('›', 'التالي', () => go(1)), flip(1))),
    h('div', { class: 'sr-zoomgrp' }, btn('−', 'تصغير', () => zoom.zoomBy(0.8)), zoomTxt, btn('+', 'تكبير', () => zoom.zoomBy(1.25)), btn('⤢', 'احتواء الصفحة', () => zoom.reset(true))),
    loadNote, fsBtn, btn('✕', 'إغلاق', () => close(), 'sr-x'));
  const prev = held(btn('‹', 'السابق', () => go(-1), 'sr-side L'), flip(-1)); const next = held(btn('›', 'التالي', () => go(1), 'sr-side R'), flip(1));
  prev.dir = 'ltr'; next.dir = 'ltr';   // the arrows are mirrored characters: keep them pointing the way the slides read
  const overlay = h('div', { class: 'sr' + (strip ? ' strip' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': `سلايدات ${entry.title_ar}` }, top,
    h('div', { class: 'sr-body' }, thumbs, h('div', { class: 'sr-main' }, stage, prev, next)),
    h('p', { class: 'sr-hint', text: 'عجلة الماوس أو الضغط مرتين للتكبير، اسحب للتحريك، الأسهم للتنقّل' }));
  document.body.append(overlay);
  document.addEventListener('keydown', onKey); addEventListener('resize', onResize);
  if (inPlace) { history.pushState({ mqSlides: 1 }, '', location.href); addEventListener('popstate', onPop); }   // the back gesture closes the reader, not the lecture
  addEventListener('hashchange', onHash);
  closeActive = close;

  // The pack of pages without an image file loads once, here; its pages then show like any other.
  loadNote.hidden = false;
  Promise.all([ensureSlides(id), ensureLib(id)]).then(() => {
    loadNote.hidden = true;
    for (let n = 1; n <= total; n++) thumbs.append(h('button', { type: 'button', class: 'sr-th', 'data-n': String(n), 'aria-label': `السلايد ${n}`, onclick: () => show(n) }, h('img', { src: slideSrc(id, n), alt: '', loading: 'lazy', draggable: 'false' }), h('span', { text: String(n) })));
    show(page);
  });
  stage.focus?.();
}
