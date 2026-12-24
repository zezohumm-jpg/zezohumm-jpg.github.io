import { getUiLang } from './uilang.js';
import { countStars } from '../core/xstar.js';
import { SHORT } from '../../data/short.js';
import { h, nf } from './dom.js';
import { WORLDS, TOPICS, isStandalone, isStandaloneTopic } from '../../data/topics.js';
import { REGISTRY } from '../../data/registry.js';
import { ACHIEVEMENTS } from '../../data/achievements.js';
import { groupByTier, achievementProgress } from '../core/achievements.js';
import { renderPracticePanel } from './practice.js';
import { topicStats } from '../core/bank.js';
import { worldArt } from './worldart.js';
import { renderChecklist } from './checklist.js';
import { markedIds } from '../core/marks.js';
import { nextRow, daysUntil } from '../core/checklist.js';
import { FINAL_DATE } from '../../data/checklist.js';

export function renderHome(lectures, progress, bank, rerender) {
  const byId = Object.fromEntries(lectures.map((l) => [l.id, l]));
  const stat = (id) => ({ d: progress.state.lectures[id]?.stagesDone.length || 0, total: byId[id] ? byId[id].stages.length : 0 });
  const readyEntries = REGISTRY.filter((l) => l.ready && !isStandaloneTopic(l.topic));
  const next = readyEntries.find((l) => !progress.isTopicDone(l.topic) && stat(l.id).d < stat(l.id).total) || readyEntries[0];
  const totals = readyEntries.reduce((a, l) => { const s = stat(l.id); return { d: a.d + s.d, total: a.total + s.total }; }, { d: 0, total: 0 });
  const pct = totals.total ? totals.d / totals.total : 0;
  const R = 54; const C = 2 * Math.PI * R;

  const ns = 'http://www.w3.org/2000/svg';
  const ring = document.createElementNS(ns, 'svg');
  ring.setAttribute('viewBox', '0 0 120 120'); ring.setAttribute('class', 'ring'); ring.setAttribute('aria-hidden', 'true');
  ring.innerHTML = `<circle class="track" cx="60" cy="60" r="${R}"/><circle class="prog" cx="60" cy="60" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" transform="rotate(-90 60 60)"/>`;

  const hero = h('section', { class: 'hero' },
    h('div', { class: 'lens', style: { '--heal': String(pct) } }, ring,
      h('div', { class: 'cell', 'aria-hidden': 'true' }, h('i', { class: 'nuc' }), h('i', { class: 'org o1' }), h('i', { class: 'org o2' }), h('i', { class: 'org o3' }), h('i', { class: 'org o4' })),
      h('div', { class: 'reticle', 'aria-hidden': 'true' })),
    h('div', { class: 'hero-copy' },
      h('h1', { text: 'المرجع التفاعلي' }),
      h('p', { class: 'lead', text: 'كل موادك في مكان واحد: محاضرات تُشرح من الصفر، ومختبرات تجرّب فيها بنفسك، وبنك أسئلة مرتب بالأهمية.' }),
      ...planStep(progress, next)));

  const worlds = h('section', { class: 'cards' }, h('h2', { class: 'sect', text: 'المواد' }),
    h('div', { class: 'world-grid' }, Object.entries(WORLDS).filter(([id]) => !isStandalone(id)).map(([id, w]) => {
      const rows = bank.filter((r) => w.topics.includes(r.t));
      const st = topicStats(rows, progress.state.answered);
      const lectures = w.topics.filter((t) => TOPICS[t].lecture).length;
      const ready = w.topics.filter((t) => REGISTRY.find((l) => l.id === TOPICS[t].lecture && l.ready)).length;
      return h('a', { class: 'world-card', href: `#world-${id}`, style: { '--world': w.color } },
        h('span', { class: 'w-ico', 'aria-hidden': 'true' }, worldArt(id)),
        h('b', { text: w.title_ar }), h('span', { class: 'w-sub', text: w.subtitle_ar }),
        h('div', { class: 'bar' }, h('i', { style: { width: `${st.total ? (st.correct / st.total) * 100 : 0}%` } })),
        h('em', { text: `${nf(st.total)} سؤال · ${nf(ready)} من ${nf(lectures)} محاضرات جاهزة` }));
    })));

  const focusLinks = [
    ...Object.entries(TOPICS).filter(([, t]) => t.featured).map(([id, t]) => ({ id, title: t.title_ar, tag: '⭐ ' + (t.badge_ar || 'مهم'), cls: 'star' })),
    ...Object.keys(SHORT).map((lec) => { const tid = Object.keys(TOPICS).find((k) => TOPICS[k].lecture === lec); return tid ? { id: tid, title: TOPICS[tid].title_ar, tag: '⚡ ' + SHORT[lec].label_ar, cls: 'short' } : null; }).filter(Boolean),
  ];
  const focus = h('section', { class: 'cards focus-strip' }, h('h2', { class: 'sect', text: 'مهم للاختبار' }),
    h('div', { class: 'focus-grid' }, focusLinks.map((f) => h('a', { class: `focus-card ${f.cls}`, href: `#topic-${f.id}` }, h('b', { text: f.title }), h('span', { text: f.tag })))));

  const quick = renderPracticePanel(bank, { progress, label: 'تدريب شامل على كل المواد', onDone: rerender });

  const nStar = markedIds(progress.state, 'star').length; const nBox = countStars(progress); const nFlag = markedIds(progress.state, 'flag').length;
  const starred = h('a', { class: 'star-strip', href: '#starred' },
    h('span', { class: 'ss-ico', 'aria-hidden': 'true', text: '⭐' }),
    h('div', null, h('b', { text: 'منجّماتي' }), h('span', { text: nStar || nFlag || nBox ? `${nf(nStar)} سؤال · ${nf(nBox)} شرح${nFlag ? ` · ${nf(nFlag)} تحت المراجعة 🚨` : ''}` : 'اضغط ☆ على أي سؤال أو شرح وبتلقاه هنا' })),
    h('em', { 'aria-hidden': 'true', text: '‹' }));

  const ach = renderAchievements(progress);

  // One clear plan: the next lecture, then the checklist right under it; everything else follows.
  return h('div', { class: 'home' }, hero, renderChecklist(lectures, progress), worlds, quick, starred, focusLinks.length ? focus : null, ach);
}

// Achievements board: grouped by tier (small to big), each card shows its goal and how close you are.
export function renderAchievements(progress) {
  const state = progress.state;
  const have = new Set(state.achievements);
  const groups = groupByTier(state);
  const card = (a, color) => {
    const on = have.has(a.id);
    const hidden = a.secret && !on;
    const pr = !on && !hidden ? achievementProgress(a, state) : null;
    return h('div', { class: 'ach-i' + (on ? ' on' : '') + (hidden ? ' secret' : ''), style: { '--tc': color } },
      h('span', { class: 'ico', 'aria-hidden': 'true', text: hidden ? '❔' : a.icon }),
      h('span', { class: 'ach-t' },
        h('b', { text: hidden ? 'إنجاز سري' : a.name_ar }),
        h('em', { text: hidden ? 'يظهر لما تفتحه' : a.desc_ar }),
        pr && pr.target > 1 ? h('span', { class: 'ach-p' }, h('i', { style: { width: `${(pr.cur / pr.target) * 100}%` } }), h('small', { text: `${nf(pr.cur)} / ${nf(pr.target)}` })) : null));
  };
  return h('section', { class: 'ach', id: 'achievements' },
    h('h2', { class: 'sect', text: `الإنجازات (${nf(have.size)}/${nf(ACHIEVEMENTS.length)})` }),
    groups.map((g) => h('div', { class: 'ach-group', style: { '--tc': g.color } },
      h('h3', { class: 'ach-h' }, h('span', { class: 'ach-dot', 'aria-hidden': 'true' }), `${g.label_ar}`, h('small', { text: `${nf(g.have)} / ${nf(g.total)}` })),
      h('div', { class: 'ach-grid' }, g.items.map((a) => card(a, g.color))))));
}

// "Continue where you stopped": the last lecture and stage read on this device, when it differs from the next step.
function resumeLink(nextHref) {
  let last = null;
  try { last = JSON.parse(localStorage.getItem('mq_last_v1') || 'null'); } catch { /* ignore */ }
  if (!last || !REGISTRY.some((l) => l.id === last.id && l.ready)) return null;
  const href = `#lecture-${last.id}-${Number(last.stage) || 1}`;
  if (href === nextHref || `#lecture-${last.id}` === nextHref) return null;
  return h('a', { class: 'btn resume', href }, h('span', { text: '↩ كمّل من حيث وقفت' }),
    h('small', { 'data-nt': '', text: getUiLang() === 'en' ? last.en : last.ar }));
}

// The hero's single next step: the first unticked row of the official checklist, with how much is left and the days to the exam.
function planStep(progress, next) {
  const { row, left, total } = nextRow(progress.state);
  const days = daysUntil(FINAL_DATE), exam = days == null ? '' : ` · باقي ${nf(days)} يوم على الفاينل`;
  if (!row && !next) return [h('p', { class: 'sub', text: `محاضرات الموديول الجديد تنزل هنا أول ما تجهز${exam}` })];
  if (!row) return next ? [h('a', { class: 'btn primary big', href: `#lecture-${next.id}` }, 'راجع المحاضرات'), h('p', { class: 'sub', text: `خلصت كل التشك ليست ✅${exam}` })] : [];
  const lid = row.lectures[0];
  const href = row.stages ? `#lecture-${lid}-${row.stages[0]}` : `#lecture-${lid}`;
  return [h('a', { class: 'btn primary big', href }, `الخطوة التالية: ${row.title_ar}`), resumeLink(href),
    h('p', { class: 'sub', text: `باقي ${nf(left)} من ${nf(total)} في التشك ليست${exam}` })];
}
