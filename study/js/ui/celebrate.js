import { h, reducedMotion } from './dom.js';
import { progress } from './state.js';
import { equippedItem } from '../core/economy.js';
import { audio } from './audio.js';
import { TIERS } from '../../data/achievements.js';
import { planAnnouncements } from '../core/achievements.js';

let toastHost;
const host = () => {
  if (!toastHost) { toastHost = h('div', { class: 'toasts', 'aria-live': 'polite' }); document.body.append(toastHost); }
  return toastHost;
};

export function toast(text, kind = 'info', ms = 2600) {
  const t = h('div', { class: `toast ${kind}`, text });
  host().append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
}

const COLORS = ['#ff7b9c', '#ffc15e', '#62e3b4', '#8f7bff', '#ffffff'];
const GOLD = ['#ffc15e', '#ffd98a', '#fff1c2', '#ffb02e', '#ffffff'];
export function confetti(count = 36) {
  if (reducedMotion()) return;
  const palette = equippedItem(progress, 'fx')?.id === 'fx-gold' ? GOLD : COLORS;
  const layer = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) {
    const p = h('i', { style: {
      left: `${Math.random() * 100}%`, background: palette[i % palette.length],
      animationDelay: `${Math.random() * 0.25}s`, animationDuration: `${1.1 + Math.random() * 0.9}s`,
      transform: `rotate(${Math.random() * 360}deg)`,
    } });
    layer.append(p);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 2400);
}

export function banner(title, sub) {
  const b = h('div', { class: 'banner', role: 'status' }, h('strong', { text: title }), sub ? h('span', { text: sub }) : null);
  document.body.append(b);
  setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 400); }, 2600);
}

export function floatXp(anchor, text) {
  if (reducedMotion() || !anchor) return;
  const r = anchor.getBoundingClientRect();
  const f = h('div', { class: 'float-xp', text, style: { left: `${r.left + r.width / 2}px`, top: `${r.top}px` } });
  document.body.append(f);
  setTimeout(() => f.remove(), 1200);
}

// PlayStation-style trophy pop-up: slides in from the side with a bell, one at a time, then slides away.
// Gold and platinum also throw confetti. Sound only plays if the learner turned sound on.
let trophyHost = null;
const trophyQueue = [];
let trophyRunning = false;

const ensureTrophies = () => {
  if (!trophyHost) { trophyHost = h('div', { class: 'trophies', 'aria-live': 'polite', 'aria-atomic': 'false' }); document.body.append(trophyHost); }
  return trophyHost;
};

function showTrophy(a) {
  return new Promise((done) => {
    const t = TIERS[a.tier] || TIERS.bronze;
    const el = h('button', { type: 'button', class: `trophy t-${a.tier}`, style: { '--tc': t.color }, 'aria-label': a.name_ar, onclick: () => { location.hash = '#achievements'; leave(); } },
      h('span', { class: 'tr-ring', 'aria-hidden': 'true' }, h('span', { class: 'tr-ico', text: a.icon })),
      h('span', { class: 'tr-txt' },
        h('small', { text: `إنجاز جديد · ${t.label_ar}` }),
        h('b', { text: a.name_ar }),
        a.desc_ar ? h('em', { text: a.desc_ar }) : null));
    ensureTrophies().append(el);
    audio.play(`trophy-${a.tier}`);
    if (a.tier === 'gold') confetti(34); else if (a.tier === 'platinum') confetti(90);
    let gone = false;
    function leave() {
      if (gone) return; gone = true;
      el.classList.add('out');
      setTimeout(() => { el.remove(); done(); }, reducedMotion() ? 0 : 380);
    }
    setTimeout(leave, a.tier === 'platinum' ? 11000 : 8000); // long enough to read the name and description
  });
}

async function runTrophies() {
  if (trophyRunning) return;
  trophyRunning = true;
  while (trophyQueue.length) await showTrophy(trophyQueue.shift());
  trophyRunning = false;
}

// Pass the ids returned by evaluateAchievements(). Many at once (old progress catching up) shows a few, then one summary card.
export function announceAchievements(ids) {
  if (!ids || !ids.length) return;
  const { show, more } = planAnnouncements(ids, 3);
  for (const a of show) trophyQueue.push(a);
  if (more) trophyQueue.push({ id: 'more', tier: 'silver', icon: '🏅', name_ar: `+${more} إنجازات أخرى`, desc_ar: 'شوفها كلها في صفحة الإنجازات' });
  runTrophies();
}

// ---------------------------------------------------------------------------------------------
// Gift arrival: a full-screen reveal timed to the 7-second "stage clear" clip.
// 0.0s box drops · 0.5s impact (first beat) · 0.75s lid blasts off (loudest beat) · 2.0 / 2.5 / 3.0s glow beats ·
// the card leaves at 6.55s and everything is gone at 7.0s, when the sound ends.
// Sound only plays if the learner turned sound on. Tap anywhere (or Esc) to dismiss early.
// ---------------------------------------------------------------------------------------------
const GIFT_MS = 7000;
const giftQueue = [];
let giftBusy = false;

const BOX_SVG = `<svg viewBox="0 0 160 170" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="gfB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb,var(--violet) 88%,#fff)"/><stop offset="1" style="stop-color:color-mix(in srgb,var(--violet) 70%,#000)"/></linearGradient>
<linearGradient id="gfL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb,var(--eosin) 90%,#fff)"/><stop offset="1" style="stop-color:var(--eosin-d)"/></linearGradient>
<linearGradient id="gfR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:#ffd98a"/><stop offset=".5" style="stop-color:#fff1c2"/><stop offset="1" style="stop-color:#ffb02e"/></linearGradient>
</defs>
<ellipse cx="80" cy="158" rx="58" ry="8" fill="rgba(0,0,0,.35)"/>
<rect x="20" y="78" width="120" height="78" rx="10" fill="url(#gfB)"/>
<rect x="20" y="78" width="120" height="16" rx="8" fill="rgba(255,255,255,.14)"/>
<rect x="71" y="78" width="18" height="78" fill="url(#gfR)"/>
<g class="gfx-lid">
<rect x="12" y="54" width="136" height="30" rx="9" fill="url(#gfL)"/>
<rect x="12" y="54" width="136" height="9" rx="5" fill="rgba(255,255,255,.28)"/>
<rect x="71" y="54" width="18" height="30" fill="url(#gfR)"/>
<path d="M80 54 C48 14 18 30 40 50 C52 59 70 57 80 54Z" fill="url(#gfR)" stroke="#e29a1f" stroke-width="2"/>
<path d="M80 54 C112 14 142 30 120 50 C108 59 90 57 80 54Z" fill="url(#gfR)" stroke="#e29a1f" stroke-width="2"/>
<circle cx="80" cy="52" r="9" fill="url(#gfR)" stroke="#e29a1f" stroke-width="2"/>
</g></svg>`;
const STAR_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2l2.6 6.4L21 9.3l-4.9 4.3 1.5 6.6L12 16.9 6.4 20.2l1.5-6.6L3 9.3l6.4-.9z" fill="currentColor"/></svg>`;
const html = (s) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstChild; };

function burst(canvas, stop) {
  const ctx = canvas.getContext('2d'); if (!ctx) return { fire() {}, end() {} };
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let W = 0, H = 0;
  const size = () => { W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size();
  const cols = ['#ffc15e', '#ffd98a', '#fff1c2', '#ff7b9c', '#62e3b4', '#8f7bff', '#ffffff'];
  const scale = W < 520 ? 0.7 : 1;
  let ps = [], raf = 0, alive = true;
  const add = (x, y, vx, vy, extra = {}) => ps.push({ x, y, vx, vy, r: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.4,
    s: 5 + Math.random() * 7, c: cols[(Math.random() * cols.length) | 0], k: ['rect', 'coin', 'star', 'rect'][(Math.random() * 4) | 0], life: 0, max: 150 + Math.random() * 90, ...extra });
  const star = (s) => { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, d = i % 2 ? s * 0.4 : s; ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } ctx.closePath(); ctx.fill(); };
  const frame = () => {
    if (!alive) return;
    ctx.clearRect(0, 0, W, H);
    ps = ps.filter((p) => p.life < p.max && p.y < H + 40);
    for (const p of ps) {
      p.life++; p.vy += 0.3; p.vx *= 0.987; p.vy *= 0.992; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      const fade = Math.min(1, (p.max - p.life) / 40);
      ctx.save(); ctx.globalAlpha = Math.max(0, fade); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      if (p.k === 'rect') ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      else if (p.k === 'coin') { ctx.scale(Math.abs(Math.cos(p.life * 0.18)) + 0.15, 1); ctx.beginPath(); ctx.arc(0, 0, p.s / 1.6, 0, 7); ctx.fill(); }
      else star(p.s * 0.9);
      ctx.restore();
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    // everything flies out of the opened box
    pop() { const x = W / 2, y = H / 2; for (let i = 0; i < 110 * scale; i++) { const a = Math.random() * Math.PI * 2, v = 5 + Math.random() * 13; add(x, y, Math.cos(a) * v, Math.sin(a) * v - 5, { max: 170 + Math.random() * 90 }); } },
    // two party-popper streams from the lower corners
    poppers() { for (let i = 0; i < 38 * scale; i++) { const v = 11 + Math.random() * 9; add(0, H * 0.95, v * (0.45 + Math.random() * 0.5), -v * (0.9 + Math.random() * 0.6)); add(W, H * 0.95, -v * (0.45 + Math.random() * 0.5), -v * (0.9 + Math.random() * 0.6)); } },
    // gentle shower from the top
    shower() { for (let i = 0; i < 70 * scale; i++) add(Math.random() * W, -20 - Math.random() * H * 0.5, (Math.random() - 0.5) * 2, 1 + Math.random() * 2.5, { max: 260 }); },
    end() { alive = false; cancelAnimationFrame(raf); },
  };
}

function runGift(items, done) {
  const calm = reducedMotion();
  const shown = items.slice(0, 5);
  const more = items.length - shown.length;
  const canvas = calm ? null : h('canvas', { class: 'gfx-cv', 'aria-hidden': 'true' });
  const list = h('ul', { class: 'gfx-items' }, ...shown.map((t, i) => h('li', { style: { '--i': i } }, h('i', null, html(STAR_SVG)), h('span', { text: t }))),
    more > 0 ? h('li', { class: 'more', style: { '--i': shown.length } }, h('span', { text: `+${more}` })) : null);
  const ok = h('button', { type: 'button', class: 'gfx-ok', text: 'تمام' });
  const el = h('div', { class: 'gfx', role: 'status', 'aria-live': 'assertive' },
    h('div', { class: 'gfx-dim' }),
    h('div', { class: 'gfx-rays', 'aria-hidden': 'true' }),
    canvas,
    h('div', { class: 'gfx-flash', 'aria-hidden': 'true' }),
    h('div', { class: 'gfx-ring', 'aria-hidden': 'true' }),
    h('div', { class: 'gfx-box', 'aria-hidden': 'true' }),
    h('div', { class: 'gfx-card' },
      h('div', { class: 'gfx-glow', 'aria-hidden': 'true' }),
      h('div', { class: 'gfx-badge', 'aria-hidden': 'true' }, html(STAR_SVG)),
      h('h2', { class: 'gfx-title', text: 'وصلتك عطية' }),
      h('p', { class: 'gfx-sub', text: 'أُضيفت إلى حسابك الآن' }),
      list, ok,
      h('div', { class: 'gfx-time', 'aria-hidden': 'true' }, h('i'))));
  el.querySelector('.gfx-box').append(html(BOX_SVG));
  if (!calm) {
    const sp = h('div', { class: 'gfx-sparks', 'aria-hidden': 'true' });
    for (let i = 0; i < 16; i++) sp.append(h('i', { style: { left: `${6 + Math.random() * 88}%`, top: `${4 + Math.random() * 92}%`, '--d': `${1.4 + Math.random() * 3.6}s`, '--z': `${6 + Math.random() * 9}px` } }));
    el.querySelector('.gfx-card').prepend(sp);
  }
  document.body.append(el);
  audio.play('gift');
  try { navigator.vibrate && navigator.vibrate([20, 60, 40]); } catch { /* not supported */ }

  const fx = canvas ? burst(canvas) : null;
  const timers = [];
  if (fx) { timers.push(setTimeout(() => fx.pop(), 750), setTimeout(() => fx.poppers(), 2000), setTimeout(() => fx.shower(), 3000)); }
  let ended = false;
  const finish = (fast) => {
    if (ended) return; ended = true;
    timers.forEach(clearTimeout); document.removeEventListener('keydown', onKey);
    audio.stop('gift');
    if (fast) el.classList.add('bye');
    setTimeout(() => { fx && fx.end(); el.remove(); done(); }, fast && !calm ? 260 : 0);
  };
  const onKey = (e) => { if (e.key === 'Escape') finish(true); };
  document.addEventListener('keydown', onKey);
  el.addEventListener('pointerdown', () => finish(true));
  ok.addEventListener('click', (e) => { e.stopPropagation(); finish(true); });
  timers.push(setTimeout(() => finish(false), GIFT_MS + 80));
}

export function giftArrived(items) {
  const list = (Array.isArray(items) ? items : [items]).map((x) => String(x)).filter(Boolean);
  if (!list.length) return;
  giftQueue.push(list);
  if (giftBusy) return;
  giftBusy = true;
  const next = () => { const l = giftQueue.shift(); if (!l) { giftBusy = false; return; } runGift(l, next); };
  next();
}
