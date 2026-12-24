// Draws the lists of the study text: a numbered path for steps, numbered colour cards for kinds, and, for the short-exam
// material, covered rows the student recalls and then taps. The words come from core/listify.js unchanged.
import { h } from './dom.js';
import { keyParagraph } from './keytext.js';
import { listify } from '../core/listify.js';
import { audio } from './audio.js';

const KEY = 'study.recall';   // a per-viewer preference only, never progress
export const recallOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setRecall = (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* keeps the default */ } };

export function listBox(items, { kind = 'cards', recall = false, dir = null, textClass = 'xl-t' } = {}) {
  const rows = []; dir ||= items.some((t) => /[\u0600-\u06FF]/.test(t)) ? 'rtl' : null;   // the numbers sit on the reading side even on an English page
  const count = recall ? h('b', { class: 'xl-count', dir: 'ltr', 'data-nt': '' }) : null;
  const tally = () => { if (count) count.textContent = `${rows.filter((r) => !r.li.classList.contains('veil')).length} / ${rows.length}`; };
  const show = (r, on) => { r.li.classList.toggle('veil', !on); if (r.btn) r.btn.hidden = on; tally(); };
  const list = h('ol', { class: 'xl-items' }, items.map((t, i) => {
    const li = h('li', { class: `c${i % 4}${recall ? ' veil' : ''}`, style: { '--i': Math.min(i, 8) } }, h('span', { class: 'xl-n', 'aria-hidden': 'true', 'data-nt': '', text: String(i + 1) }), h('div', { class: 'xl-in' }, keyParagraph(t, { class: textClass })));
    const row = { li };
    if (recall) { row.btn = h('button', { type: 'button', class: 'xl-veil', onclick: () => { show(row, true); audio.play('tick'); } }, 'تذكّر ثم اضغط للكشف'); li.append(row.btn); }
    rows.push(row); return li;
  }));
  const box = h('div', { class: `xl xl-${kind}${recall ? ' xl-recall' : ''}`, dir }, recall ? h('div', { class: 'xl-top' }, h('span', { text: '🧠 تذكّر ثم اكشف' }), count) : null, list);
  box.setAll = (on) => rows.forEach((r) => show(r, on || !recall));
  tally();
  return box;
}

// A paragraph of study text; sentences that hold a list are drawn as one.
export function richBlock(text, { recall = false, dir = null, class: cls = '' } = {}) {
  const parts = listify(text);
  const props = { ...(dir ? { dir } : {}), ...(cls ? { class: cls } : {}) };
  if (parts.every((p) => p.type === 'p')) return keyParagraph(text, props);
  return h('div', { class: 'rtx', ...(dir ? { dir } : {}) }, parts.map((p) => (p.type === 'p' ? keyParagraph(p.text, props)
    : [keyParagraph(p.lead, { ...props, class: `${cls} xl-lead`.trim() }), listBox(p.items, { kind: p.kind, recall, dir, textClass: cls || 'xl-t' })])).flat());
}

// The short model answer: always covered first.
export const answerList = (lines, { question = '', dir = null } = {}) => listBox(lines, { kind: /(خطوات|مراحل|تسلسل|بالترتيب|\b(steps?|stages?|sequence|order)\b)/i.test(question) ? 'path' : 'cards', recall: true, dir });
