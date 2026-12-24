import { h } from './dom.js';
import { getUiLang } from './uilang.js';
import { audio } from './audio.js';
import { adviceFor } from '../../../shared/study-advice.js';
import { hasAnim } from '../../data/anims/index.js';
import { BANK } from '../../data/bank.js';

// بطاقة «كيف أذاكرها؟»: تطلع بمرور الماوس، وبالضغط على الجوال. النص كله من shared/study-advice.js (يتحدث مع البيانات).
const KEY = 'mq_advice_v1'; // آخر نصيحة شافها الطالب لكل محاضرة، على الجهاز فقط
const seen = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const remember = (id, sig) => { try { localStorage.setItem(KEY, JSON.stringify({ ...seen(), [id]: sig })); } catch { /* storage unavailable */ } };
const counts = new Map(); const bankCount = (id) => { if (!counts.size) for (const r of BANK) counts.set(r.t, (counts.get(r.t) || 0) + 1); return counts.get(id) || 0; };

export function adviceButton(lecId) {
  const en = getUiLang() === 'en'; const L = (o) => (en ? o.en : o.ar); const P = (ar, e) => (en ? e : ar);
  const a = adviceFor(lecId, { bank: bankCount(lecId), anim: hasAnim({ id: lecId }) });
  const old = seen()[lecId]; let fresh = !!old && old !== a.sig; const dir = en ? 'ltr' : 'rtl'; const id = `adv-${lecId}`;
  const day = new Date(`${a.checked}T12:00:00`).toLocaleDateString(en ? 'en-GB' : 'ar-u-nu-latn', { day: 'numeric', month: 'long' });
  const card = h('div', { class: `adv-pop k-${a.kind}`, id, role: 'dialog', 'aria-label': P('كيف أذاكرها؟', 'How to study this'), dir, hidden: true },
    h('div', { class: 'adv-h' }, h('b', { text: L(a.head) }), h('button', { type: 'button', class: 'adv-x', 'aria-label': P('إغلاق', 'Close'), onclick: () => show(false, true) }, '×')),
    fresh ? h('p', { class: 'adv-new', text: P('🔄 تغيرت النصيحة من آخر مرة شفتها', '🔄 This advice changed since you last saw it') }) : null,
    h('p', { class: 'adv-why', text: L(a.why) }),
    a.steps.length ? h('ol', { class: 'adv-steps' }, a.steps.map((s) => h('li', { text: L(s) }))) : null,
    a.notes.map((n) => h('p', { class: 'adv-note', text: L(n) })),
    a.refs.length ? h('div', { class: 'adv-refs' }, a.refs.map((r) => h('a', { href: `/study/#tahdeed-${r.key}`, text: `◎ ${L(r)}` }))) : null,
    h('small', { class: 'adv-src', text: P(`آخر فحص للقنوات والمصادر: ${day}`, `Channels and sources last checked: ${day}`) }));
  const dot = h('i', { class: 'adv-dot', hidden: !fresh });
  const btn = h('button', { type: 'button', class: 'btn sl-open adv-btn', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': id }, h('span', { text: P('💡 كيف أذاكرها؟', '💡 How to study this') }), dot);
  const wrap = h('span', { class: 'adv', onkeydown: (e) => { if (e.key === 'Escape' && !card.hidden) { e.stopPropagation(); show(false, true); } } }, btn, card);
  let pinned = false, timer = 0;
  const outside = (e) => { if (!wrap.isConnected) { document.removeEventListener('pointerdown', outside, true); return; } if (!wrap.contains(e.target)) show(false); };
  function show(on, focus) {
    clearTimeout(timer); if (!on) pinned = false; if (card.hidden === !on) return;
    card.hidden = !on; btn.setAttribute('aria-expanded', String(on));
    if (on) { remember(lecId, a.sig); dot.hidden = true; document.addEventListener('pointerdown', outside, true); card.classList.remove('up', 'far'); const r = card.getBoundingClientRect(); if (getComputedStyle(card).position === 'absolute') { card.classList.toggle('far', r.right > innerWidth - 8 || r.left < 8); } }
    else { document.removeEventListener('pointerdown', outside, true); if (focus) btn.focus({ preventScroll: true }); }
  }
  btn.addEventListener('click', () => { audio.play('tick'); if (card.hidden) { pinned = true; show(true); } else if (!pinned) pinned = true; else show(false); });
  // الماوس فقط: على اللمس الضغطة هي اللي تفتح
  wrap.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(() => show(true), 120); } });
  wrap.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pinned) { clearTimeout(timer); timer = setTimeout(() => show(false), 260); } });
  if (!old) remember(lecId, a.sig);
  return wrap;
}
