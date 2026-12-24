import { h, nf } from './dom.js';
import { progress } from './state.js';
import { levelForXp } from '../core/progress.js';
import { levelSpan } from '../core/sidebar.js';

// Artwork for the phone menu: the compass on the tab bar, the small header icons and the player card.
const SVG = {
  compass: '<svg viewBox="0 0 32 32" width="32" height="32"><circle cx="16" cy="16" r="12.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 5.500v2.500M16 24v2.500M5.500 16H8M24 16h2.500" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><g class="needle"><path d="M21.500 10.500 18 18l-4-4z" fill="currentColor"/><path d="M10.500 21.500 14 14l4 4z" fill="currentColor" opacity=".45"/></g></svg>',
  gear: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2.800v2.600M12 18.600v2.600M2.800 12h2.600M18.600 12h2.600M5.500 5.500l1.800 1.800M16.700 16.700l1.800 1.800M18.500 5.500l-1.800 1.800M7.300 16.700l-1.800 1.800"/><circle cx="12" cy="12" r="6.600"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};
export function art(name) {
  const el = h('span', { class: `sd-art art-${name}`, 'aria-hidden': 'true' });
  el.innerHTML = SVG[name]; // fixed markup from this file only
  return el;
}

// Level, XP to the next level, tokens and streak: the reason to keep exploring, at the top of the menu.
export function playerCard() {
  const s = progress.state; const level = levelForXp(s.xp); const span = levelSpan(s.xp, level);
  return h('div', { class: 'sd-hero', style: { '--p': String(span.part) } },
    h('div', { class: 'hero-ring' }, h('b', { text: nf(level) })),
    h('div', { class: 'hero-txt' },
      h('b', {}, h('span', { text: 'المستوى' }), ' ', h('span', { text: nf(level) })),
      h('small', {}, h('span', { class: 'hero-left', text: `${nf(span.left)} XP` }), ' ', h('span', { text: 'للمستوى التالي' })),
      h('div', { class: 'hero-bar' }, h('i'))),
    h('div', { class: 'hero-chips' },
      h('span', { title: 'التوكنز' }, '◉ ', nf(s.tokens)),
      h('span', { title: 'أيام متتالية' }, '🔥 ', nf(s.streak.count))));
}
