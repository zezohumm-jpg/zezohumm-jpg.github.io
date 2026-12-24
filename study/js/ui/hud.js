import { h, nf, setText } from './dom.js';
import { levelForXp } from '../core/progress.js';
import { equippedItem } from '../core/economy.js';
import { fillName, playerName } from './sync.js';
import { keepName } from './uilang.js';
import { IS_OSPE } from '../core/appmode.js';

const xpAt = (level) => 50 * (level - 1) ** 2; // inverse of levelForXp

export function renderHud(progress) {
  const lvl = h('b', { class: 'lvl' });
  const fill = h('i');
  const xpTxt = h('span', { class: 'xp-txt' });
  const tok = h('b');
  const streak = h('b');
  const titleEl = h('span', { class: 'hud-title', hidden: true });
  const boost = h('span', { class: 'boost', hidden: true, text: '⚡ ×2' });

  const root = h('header', { class: 'hud' },
    h('a', { class: 'brand', href: IS_OSPE ? '#ospe' : '#home', 'aria-label': 'الرئيسية' }, h('span', { class: 'mark', 'aria-hidden': 'true' }), h('span', { class: 'brand-name' }, h('span', { text: IS_OSPE ? 'OSPE' : 'MORPH | Study Space' }), titleEl)),
    h('div', { class: 'lvlbox', title: 'المستوى' }, h('span', { class: 'lvl-badge' }, lvl), h('div', { class: 'xpwrap' }, h('div', { class: 'xpbar' }, fill), xpTxt)),
    h('div', { class: 'chipbar' },
      h('span', { class: 'stat tokens', title: 'التوكنز' }, h('span', { class: 'ico', 'aria-hidden': 'true' }, '◉'), tok),
      h('span', { class: 'stat streak', title: 'أيام متتالية' }, h('span', { class: 'ico', 'aria-hidden': 'true' }, '🔥'), streak),
      boost));

  function update(s) {
    const l = levelForXp(s.xp);
    const lo = xpAt(l); const hi = xpAt(l + 1);
    lvl.textContent = nf(l);
    fill.style.width = `${Math.min(100, ((s.xp - lo) / (hi - lo)) * 100)}%`;
    setText(xpTxt, `${nf(s.xp)} XP`);
    tok.textContent = nf(s.tokens);
    streak.textContent = nf(s.streak.count);
    const ti = equippedItem(progress, 'title'); const nm = playerName(progress); keepName(nm); titleEl.hidden = !(ti || nm); titleEl.textContent = ti ? fillName(ti.label_ar, progress) : nm;
    boost.hidden = !(s.boostUntil > progress.now().getTime());
  }
  update(progress.state);
  progress.subscribe(update);
  setInterval(() => update(progress.state), 15000);
  return root;
}
