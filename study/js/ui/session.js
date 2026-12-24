import { h } from './dom.js';
import { renderQuestion } from './question.js';

// A run of questions, one at a time, with a score at the end.
export function renderSession(questions, { progress, onGo, onDone, title }) {
  const root = h('section', { class: 'session' });
  let i = 0; let right = 0;
  const seen = new Set();

  function step() {
    root.replaceChildren();
    if (i >= questions.length) {
      root.append(h('div', { class: 'summary' },
        h('h2', { text: 'خلّصت الجلسة' }),
        h('p', { class: 'big', text: `${right} من ${questions.length}` }),
        h('p', { text: right === questions.length ? 'ممتاز، كل إجاباتك صحيحة من أول محاولة.' : 'راجع الأسئلة اللي أخطأت فيها من صفحات المحاضرة المذكورة في كل تفسير.' }),
        h('button', { class: 'btn primary', type: 'button', onclick: () => onDone && onDone() }, 'تمام')));
      return;
    }
    const q = questions[i];
    const before = progress.state.answered[q.id]?.correct;
    root.append(h('div', { class: 'sess-head' },
      title ? h('span', { class: 'sess-title', text: title }) : null,
      h('span', { class: 'sess-count', text: `${i + 1} / ${questions.length}` }),
      h('button', { type: 'button', class: 'btn ghost sess-quit', onclick: () => { root.remove(); if (onDone) onDone(); } }, '✕ إنهاء الجلسة'),
      h('div', { class: 'bar' }, h('i', { style: { width: `${(i / questions.length) * 100}%` } }))));
    const back = () => { if (i > 0) { i -= 1; step(); root.scrollIntoView({ block: 'start', behavior: 'smooth' }); } };
    const fwd = () => { if (i < questions.length - 1) { i += 1; step(); root.scrollIntoView({ block: 'start', behavior: 'smooth' }); } };
    root.append(renderQuestion(q, {
      progress, onGo, pos: `${i + 1}/${questions.length}`, onPrev: i > 0 ? back : null, onFwd: i < questions.length - 1 ? fwd : null,
      nextLabel: i === questions.length - 1 ? 'شوف النتيجة' : 'السؤال التالي',
      onNext: () => {
        const a = progress.state.answered[q.id];
        if (a && a.correct && !seen.has(q.id)) right += 1;
        seen.add(q.id);
        i += 1; step();
        root.scrollIntoView({ block: 'start', behavior: 'smooth' });
      },
    }));
  }
  step();
  return root;
}

export function pickRandom(list, n) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}
