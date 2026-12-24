import { h } from './dom.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { bankQuestion } from '../core/bank.js';
import { buildQuestionIndex, groupMarked } from '../core/marks.js';
import { hasItem } from '../core/economy.js';
import { renderQuestionTree, lockedScreen } from './qtree.js';

// Mistake notebook: every question whose latest answer is wrong, by subject and lesson.
export function renderMistakes(lectures, bank, progress) {
  if (!hasItem(progress, 'mistake-notebook')) return lockedScreen('دفتر الأخطاء', 'دفتر الأخطاء', 'هنا تتجمع كل الأسئلة اللي أخطأت فيها مرتبة بالمادة والدرس.');
  const index = buildQuestionIndex({ lectures, bank, topics: TOPICS, bankQuestion });
  const wrong = Object.entries(progress.state.answered).filter(([, a]) => a && !a.correct).map(([id]) => id);
  const groups = groupMarked(wrong, index, TOPICS, WORLDS);
  const total = groups.reduce((a, g) => a + g.count, 0);
  return h('div', { class: 'starred' }, h('h1', { text: 'دفتر الأخطاء' }),
    h('p', { class: 'lead', text: total ? `${total} سؤال أخطأت فيه. افتح السؤال وجاوبه من جديد: لو صح ينشال من الدفتر (يختفي لما تفتح الصفحة مرة ثانية).` : 'الدفتر فاضي. ما عندك أي سؤال أخطأت فيه حاليًا، كمّل.' }),
    ...renderQuestionTree(groups, progress));
}
