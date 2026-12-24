import { h, nf } from './dom.js';
import { hasItem, FOCUS_XP_PER_MIN } from '../core/economy.js';
import { storage } from './state.js';
import { lockedScreen } from './qtree.js';
import { audio } from './audio.js';
import { evaluateAchievements } from '../core/achievements.js';
import { toast, confetti, banner, announceAchievements } from './celebrate.js';

const KEY = 'mq_focus_session';
const DURATIONS = [15, 25, 45];
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const readSession = () => { try { const s = JSON.parse(storage.read(KEY)); return s && s.endAt && s.minutes ? s : null; } catch { return null; } };
const hours = (m) => (m >= 60 ? `${nf(Math.floor(m / 60))} ساعة و${nf(m % 60)} دقيقة` : `${nf(m)} دقيقة`);

// Focus timer: the countdown is computed from the saved end time, so locking the phone or
// leaving the page does not pause it. The XP is paid when this page is open at the end.
export function renderFocus(progress) {
  if (!hasItem(progress, 'focus-timer')) return lockedScreen('مؤقّت التركيز', 'مؤقّت التركيز', 'جلسات مذاكرة بوقت محدد، وكل جلسة تكملها تعطيك XP.');
  let minutes = 25;
  let timer = null;
  const root = h('div', { class: 'focus-page' });

  function finish(s) {
    storage.write(KEY, 'null');
    const r = progress.recordFocus(s.minutes, String(s.endAt), FOCUS_XP_PER_MIN);
    if (r.ok) { audio.play('level'); confetti(50); banner('خلّصت جلسة التركيز 🎯', `+${nf(r.xp)} XP على ${nf(s.minutes)} دقيقة مذاكرة`); }
    if (r.ok) announceAchievements(evaluateAchievements(progress));
    draw();
  }

  function draw() {
    clearInterval(timer);
    const s = readSession();
    const f = progress.state.focus;
    if (s && Date.now() >= s.endAt) { finish(s); return; }
    if (s) {
      const total = s.minutes * 60000;
      const time = h('b', { class: 'fc-time', 'aria-live': 'off' });
      const fill = h('i');
      const tick = () => {
        if (!root.isConnected) { clearInterval(timer); return; }
        const left = s.endAt - Date.now();
        if (left <= 0) { clearInterval(timer); finish(s); return; }
        time.textContent = mmss(left); fill.style.width = `${((total - left) / total) * 100}%`;
      };
      root.replaceChildren(h('h1', { text: 'مؤقّت التركيز' }),
        h('div', { class: 'fc-clock' }, time, h('div', { class: 'bar' }, fill)),
        h('p', { class: 'lead', text: `جلسة ${nf(s.minutes)} دقيقة شغّالة. ركّز على مذاكرتك، وإذا طلعت من الصفحة المؤقّت يكمل.` }),
        h('button', { type: 'button', class: 'btn', onclick: () => { storage.write(KEY, 'null'); toast('أوقفت الجلسة بدون XP', 'info'); draw(); } }, 'أوقف الجلسة'));
      tick(); timer = setInterval(tick, 500);
      return;
    }
    root.replaceChildren(h('h1', { text: 'مؤقّت التركيز' }),
      h('p', { class: 'lead', text: 'اختر مدة الجلسة وابدأ. كل جلسة تكملها تعطيك XP، وتتسجل في إجمالي وقت مذاكرتك.' }),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'مدة الجلسة' }, DURATIONS.map((m) => h('button', { type: 'button', class: 'seg-i' + (m === minutes ? ' on' : ''), 'aria-pressed': String(m === minutes), onclick: () => { minutes = m; draw(); } }, `${nf(m)} دقيقة`))),
      h('p', { class: 'hint', text: `مكافأة هذه الجلسة: ${nf(Math.round(minutes * FOCUS_XP_PER_MIN))} XP` }),
      h('button', { type: 'button', class: 'btn primary big', onclick: () => { const endAt = Date.now() + minutes * 60000; storage.write(KEY, JSON.stringify({ minutes, endAt })); audio.play('select'); draw(); } }, 'ابدأ الجلسة'),
      h('div', { class: 'fc-stats' }, h('div', null, h('b', { text: nf(f.sessions) }), h('span', { text: 'جلسة مكتملة' })), h('div', null, h('b', { text: hours(f.minutes) }), h('span', { text: 'إجمالي وقت التركيز' }))));
  }
  draw();
  return root;
}
