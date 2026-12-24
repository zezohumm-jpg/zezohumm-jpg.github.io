import { h, nf } from './dom.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { REGISTRY } from '../../data/registry.js';
import { topicStats } from '../core/bank.js';
import { worldArt } from './worldart.js';
import { shortInfo } from '../core/short.js';
import { splitByFinal, inFinal } from '../core/examtopics.js';

export function topicCard(id, rows, progress) {
  const t = TOPICS[id];
  const mine = rows.filter((r) => r.t === id);
  const st = topicStats(mine, progress.state.answered);
  const entry = t.lecture ? REGISTRY.find((l) => l.id === t.lecture) : null;
  const manual = progress.isTopicDone ? progress.isTopicDone(id) : false;
  const pct = manual ? 100 : st.total ? (st.correct / st.total) * 100 : 0;
  return h('a', { class: 'lec-card', href: `#topic-${id}` },
    t.badge_ar ? h('div', { class: 'badge', text: t.badge_ar }) : null,
    inFinal(id) ? null : h('div', { class: 'badge out-badge', text: 'خارج الفاينل' }),
    shortInfo(t.lecture) ? h('div', { class: 'short-badge', text: '⚡ شورت' }) : null,
    h('b', { text: t.title_ar }),
    h('span', { dir: 'ltr', text: t.title }),
    h('div', { class: 'bar' }, h('i', { style: { width: `${pct}%` } })),
    h('em', { text: manual ? '✓ اعتبرتها منتهية' : `${nf(st.correct)} / ${nf(st.total)} أسئلة · ${entry && entry.ready ? 'محاضرة جاهزة' : t.lecture ? 'المحاضرة قريباً' : 'أسئلة فقط'}` }));
}

export function renderWorld(id, rows, progress) {
  const w = WORLDS[id];
  return h('div', { class: 'world', style: { '--world': w.color } },
    h('a', { class: 'back', href: '#home' }, '← كل المواد'),
    h('div', { class: 'world-hero' }, h('div', null, h('h1', { text: w.title_ar }), h('p', { class: 'lead', text: w.subtitle_ar })), worldArt(id)),
    ...(() => { const [exam, out] = splitByFinal(w.topics.filter((t) => TOPICS[t]));
      return [exam.length && out.length ? h('h2', { class: 'sec-h', text: 'في الفاينل (حسب التشك ليست)' }) : null,
        h('div', { class: 'lec-grid' }, exam.map((t) => topicCard(t, rows, progress))),
        out.length ? h('h2', { class: 'sec-h', text: 'خارج الفاينل (للاطلاع فقط)' }) : null,
        out.length ? h('div', { class: 'lec-grid lec-out' }, out.map((t) => topicCard(t, rows, progress))) : null]; })());
}
