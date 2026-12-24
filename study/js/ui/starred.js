import { h, nf } from './dom.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { bankQuestion } from '../core/bank.js';
import { buildQuestionIndex, groupMarked, markedIds } from '../core/marks.js';
import { renderQuestionTree } from './qtree.js';
import { buildQuestionReport } from '../core/qshare.js';
import { toast } from './celebrate.js';
import { renderStarredBoxes } from './starx.js';
import { countStars } from '../core/xstar.js';
import { TITLES } from './uilang.js';

// "My starred questions": subject -> lesson -> question, everything collapsed until tapped.
let lastKind = 'star';
export function renderStarred(lectures, bank, progress) {
  const index = buildQuestionIndex({ lectures, bank, topics: TOPICS, bankQuestion });
  let kind = lastKind;
  const root = h('div', { class: 'starred' });
  const body = h('div', { class: 'st-body' });

  // Share the open tab as one text block. The note and the text box are kept per tab while the screen is open.
  const notes = { star: '', flag: '' };
  function shareBar(k) {
    const area = h('textarea', { class: 'code st-out', rows: '8', dir: 'auto', readonly: '', hidden: '', 'aria-label': 'نص قائمة الأسئلة' });
    const note = h('textarea', { class: 'code st-note', rows: '2', dir: 'auto', 'aria-label': 'ملاحظة مع القائمة', placeholder: 'ملاحظة للمستلم (اختياري): وش المشكلة؟', oninput: () => { notes[k] = note.value; area.hidden = true; } });
    note.value = notes[k];
    // Built at tap time, so a mark removed a moment ago is not sent.
    const build = () => {
      const items = markedIds(progress.state, k).filter((id) => index.has(id)).map((id) => ({ id, ...index.get(id) }));
      if (!items.length) { toast('القائمة فاضية، ما فيه شي للمشاركة', 'warn'); return null; }
      const text = buildQuestionReport(items, { kind: k, note: notes[k], topics: TOPICS, worlds: WORLDS, site: TITLES.ar });
      area.value = text; area.hidden = false;
      return text;
    };
    const copy = async (text) => {
      try { await navigator.clipboard.writeText(text); toast('نسخت القائمة، الصقها وأرسلها', 'ok'); }
      catch { area.focus(); area.select(); toast('القائمة ظهرت في الصندوق، حدّدها وانسخها', 'info'); }
    };
    const share = typeof navigator.share === 'function' ? h('button', { type: 'button', class: 'btn', onclick: async () => {
      const text = build(); if (!text) return;
      try { await navigator.share({ text }); } catch (e) { if (e?.name !== 'AbortError') await copy(text); }
    } }, '📤 شارك') : null;
    return h('div', { class: 'st-share' }, note,
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', onclick: () => { const text = build(); if (text) copy(text); } }, '📋 انسخ القائمة'), share),
      area);
  }

  function draw() {
    const groups = groupMarked(markedIds(progress.state, kind), index, TOPICS, WORLDS);
    const tabs = h('div', { class: 'ck-chips', role: 'tablist' }, [['star', '⭐ الأسئلة'], ['xp', '📘 الشروحات'], ['flag', '🚨 تحت المراجعة']].map(([k, label]) => h('button', {
      type: 'button', role: 'tab', 'aria-selected': String(kind === k), class: 'ck-chip' + (kind === k ? ' on' : ''), style: { '--ckc': k === 'flag' ? 'var(--coral)' : 'var(--gold)' },
      onclick: () => { kind = k; lastKind = k; draw(); } }, label, h('em', { text: nf(k === 'xp' ? countStars(progress) : markedIds(progress.state, k).length) }))));
    if (kind === 'xp') { body.replaceChildren(tabs, renderStarredBoxes(lectures, progress)); return; }
    const list = groups.length ? renderQuestionTree(groups, progress)
      : [h('p', { class: 'hint st-empty', text: kind === 'star' ? 'ما عندك أسئلة منجّمة. اضغط «☆ نجمة» فوق أي سؤال (تدريب، تجميعات، أو داخل المحاضرة) وبتجمع هنا.' : 'ما علّمت أي سؤال بمشكلة. زر «🚨 بلّغ عن مشكلة» فوق السؤال يحطه هنا.' })];
    body.replaceChildren(tabs, ...(groups.length ? [shareBar(kind)] : []), ...list);
  }
  draw();
  root.append(h('a', { class: 'back', href: '#home' }, '← الرئيسية'), h('h1', { text: 'منجّماتي' }),
    h('p', { class: 'lead', text: 'أسئلتك وشروحاتك المحفوظة. اختر المادة ثم المحاضرة. بطاقاتك المنجّمة في «بطاقات المراجعة».' }), body);
  return root;
}
