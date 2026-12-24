import { h } from './dom.js';
import { renderSession } from './session.js';
import { bankQuestion, pickSession, topicStats } from '../core/bank.js';

const LEN = [10, 15, 25, 'all'];  // 'all' = every question of this bank in one session
const STAR = { 3: '★★★', 2: '★★', 1: '★' };

// Practice panel for a set of bank rows: importance breakdown + short focused sessions.
// `host` is the element that session views replace (so the page can return afterwards).
export function renderPracticePanel(rows, { progress, label, onDone }) {
  const st = topicStats(rows, progress.state.answered);
  let len = 15;
  const root = h('section', { class: 'panel practice-panel' });

  function start(mode, title) {
    const picked = pickSession(rows, progress.state.answered, { mode, limit: len === 'all' ? rows.length : len, everything: len === 'all' });
    if (!picked.length) return;
    root.replaceChildren(renderSession(picked.map(bankQuestion), { progress, title, onDone }));
    root.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  const wrongCount = rows.filter((r) => progress.state.answered[r.id] && !progress.state.answered[r.id].correct).length;
  const lens = h('div', { class: 'seg', role: 'group', 'aria-label': 'عدد الأسئلة في الجلسة' }, LEN.map((n) => h('button', { type: 'button', class: 'seg-i' + (n === len ? ' on' : ''), 'aria-pressed': String(n === len), onclick: (e) => {
    len = n; lens.querySelectorAll('.seg-i').forEach((b) => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  } }, n === 'all' ? `الكل (${st.total})` : `${n} سؤال`)));

  root.append(
    h('h2', { text: label || 'بنك الأسئلة' }),
    h('p', { class: 'hint', text: `أسئلة من بنوك الطلاب وميدات السنوات السابقة، فيها نجوم الأهمية والدفعات اللي تكررت فيها. ${st.total} سؤال بعد حذف المكرر${st.unverified ? ` (غير محسوب: ${st.unverified} سؤال غير مؤكد بتاج أحمر)` : ''}. أجبت على ${st.answered} وأصبت ${st.correct}.` }),
    h('div', { class: 'imp-row' }, [3, 2, 1].map((i) => h('div', { class: `imp t${i}` },
      h('b', { text: STAR[i] }), h('span', { text: `${st.byImportance[i].correct} / ${st.byImportance[i].total}` })))),
    lens,
    h('div', { class: 'cta-row' },
      h('button', { type: 'button', class: 'btn primary big', onclick: () => start('focus', 'الأهم أولاً') }, 'ابدأ بالأهم أولاً'),
      wrongCount ? h('button', { type: 'button', class: 'btn big', onclick: () => start('weak', 'أسئلة أخطأت فيها') }, `راجع أخطائي (${wrongCount})`) : null,
      h('button', { type: 'button', class: 'btn big', onclick: () => start('all', 'منوّع عشوائي') }, 'منوّع عشوائي')));
  return root;
}
