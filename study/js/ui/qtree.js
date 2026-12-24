import { tidy } from '../core/text.js';
import { h, nf } from './dom.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { renderQuestion } from './question.js';


function questionRow(item, progress) {
  const det = h('details', { class: 'st-q' }, h('summary', null,
    h('span', { class: 'st-stem', dir: 'auto', text: tidy(item.q.stem_ar) }),
    h('em', { class: 'st-src', text: item.source === 'bank' ? 'تجميعات' : 'محاضرة' })));
  let filled = false;
  det.addEventListener('toggle', () => {
    if (!det.open || filled) return;
    filled = true;
    det.append(renderQuestion(item.q, { progress }));
  });
  return det;
}

// Collapsed tree: subject -> lesson -> question. `groups` comes from groupMarked().
export function renderQuestionTree(groups, progress) {
  return groups.map((g) => h('details', { class: 'st-world', style: { '--world': WORLDS[g.world].color }, open: groups.length === 1 ? '' : null },
    h('summary', null, h('b', { text: WORLDS[g.world].title_ar }), h('em', { text: nf(g.count) })),
    g.lessons.map((l) => h('details', { class: 'st-lesson' },
      h('summary', null, h('span', { text: TOPICS[l.topic].title_ar }), h('em', { text: nf(l.items.length) })),
      l.items.map((it) => questionRow(it, progress))))));
}

export function lockedScreen(title, itemName, why) {
  return h('div', { class: 'review' }, h('h1', { text: title }),
    h('p', { class: 'lead', text: `${why} تفتحها مرة وحدة من المتجر (${itemName}).` }),
    h('a', { class: 'btn primary big', href: '#shop' }, 'افتحها من المتجر'));
}
