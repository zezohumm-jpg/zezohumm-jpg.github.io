import { h, nf } from './dom.js';
import { BANK_ISSUES } from '../../data/banks/issues.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { REGISTRY } from '../../data/registry.js';
import { LABS } from '../../data/labs/index.js';
import { renderPracticePanel } from './practice.js';
import { topicAccent } from './theme.js';
import { worldArt } from './worldart.js';
import { shortInfo } from '../core/short.js';

export function renderTopic(id, rows, progress, rerender, lec = null) {
  const t = TOPICS[id]; const w = WORLDS[t.world];
  const entry = t.lecture ? REGISTRY.find((l) => l.id === t.lecture) : null;
  const ready = !!(entry && entry.ready);
  const nChecks = lec ? (lec.stages || []).reduce((a, s) => a + (s.check || []).length, 0) : 0;
  const done = ready ? (progress.state.lectures[entry.id]?.stagesDone.length || 0) : 0;

  const lecture = h('section', { class: 'panel lec-panel' },
    h('h2', { text: 'المحاضرة' }),
    ready
      ? [h('p', { class: 'hint', text: done ? `أنهيت ${nf(done)} مراحل. كمّل من حيث وقفت.` : 'رحلة بمراحل: شرح من الصفر بجانب الشرائح الأصلية، وتدريب بعد كل مرحلة.' }),
        h('div', { class: 'cta-row' },
          h('a', { class: 'btn primary big', href: `#lecture-${entry.id}` }, done ? 'كمّل المحاضرة' : 'ابدأ المحاضرة'),
          LABS[entry.id] ? h('a', { class: 'btn big', href: `#lecture-${entry.id}-lab` }, 'المختبر (اختياري)') : null)]
      : h('p', { class: 'hint', text: t.lecture ? 'محاضرة هذا الموضوع قيد التجهيز. بنك الأسئلة جاهز للتدريب الآن.' : 'هذا الموضوع بدون محاضرة مستقلة، المتوفر له بنك أسئلة فقط.' }));

  // Small tick next to the title: marks the topic finished without touching points or answers.
  const doneToggle = () => {
    const on = progress.isTopicDone(id);
    return h('button', { type: 'button', class: 'done-tick' + (on ? ' on' : ''), 'aria-pressed': String(on), title: on ? 'إلغاء الاعتبار' : '✓ اعتبرها منتهية', 'aria-label': on ? 'إلغاء الاعتبار' : '✓ اعتبرها منتهية',
      onclick: (e) => { progress.setTopicDone(id, !on); const el = e.currentTarget; rerender(); if (el.isConnected) { el.classList.toggle('on', progress.isTopicDone(id)); el.setAttribute('aria-pressed', String(progress.isTopicDone(id))); } } }, '✓');
  };
  const root = h('div', { class: 'topic', style: { '--world': w.color } },
    h('a', { class: 'back', href: `#world-${t.world}` }, `← ${w.title_ar}`),
    h('div', { class: 'world-hero' }, h('div', null, h('div', { class: 'h1-row' }, h('h1', { text: t.title_ar }), doneToggle()), h('p', { class: 'lead', dir: 'ltr', text: t.title })), worldArt(t.world)),
    shortInfo(t.lecture) ? h('div', { class: 'short-banner' }, h('b', { text: `⚡ ${shortInfo(t.lecture).label_ar}` }), h('span', { text: shortInfo(t.lecture).hint_ar })) : null,
    t.badge_ar ? h('div', { class: 'short-banner' }, h('b', { text: `⭐ ${t.badge_ar}` }), h('span', { text: 'هذا الملف سيكون معنا في الاختبار حسب ما قال الدكتور، وأكّد على التركيز على الـPedigree والـMutation.' })) : null,
    lecture,
    issuesPanel(id),
    rows.length ? renderPracticePanel(rows, { progress, label: 'بنك التجميعات', onDone: rerender }) : h('section', { class: 'panel' }, h('p', { class: 'hint', text: nChecks ? `بنك التجميعات ما فيه أسئلة لهذا الموضوع، لكن المحاضرة فيها ${nf(nChecks)} سؤال تدريب بعد المراحل.` : 'لا توجد أسئلة لهذا الموضوع بعد.' }),
      nChecks && ready ? h('a', { class: 'btn primary', href: `#lecture-${entry.id}` }, 'افتح أسئلة المحاضرة') : null));
  return root;
}

// Questions that cannot be graded stay out of practice, but are listed here with the exact problem.
function issuesPanel(topicId) {
  const list = BANK_ISSUES.filter((r) => r.t === topicId);
  if (!list.length) return null;
  return h('details', { class: 'panel issues' },
    h('summary', { text: `⚠️ أسئلة فيها مشكلة (${list.length}): خارج التدريب` }),
    list.map((r) => h('div', { class: 'issue' },
      h('span', { class: `tag ${r.k === 'noanswer' ? 'warn' : 'cool'}`, text: r.k === 'noanswer' ? 'بدون مفتاح إجابة' : 'سؤال ناقص' }),
      h('p', { class: 'stem', dir: 'auto', text: r.q }),
      h('ul', { dir: 'auto' }, r.o.map((o) => h('li', { text: o }))),
      h('p', { class: 'sub', text: r.p }))));
}
