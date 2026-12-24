import { SHORT } from '../../data/short.js';
import { MOCKMID_MEQ } from '../../data/banks/mockmid.js';

export const shortInfo = (lecId) => SHORT[lecId] || null;
export function shortStage(lecId, n) { const c = SHORT[lecId]; return !!(c && c.stages[n]); }
export function shortBlock(lecId, n, i) {
  const c = SHORT[lecId]; const v = c && c.stages[n];
  return v === 'all' ? true : Array.isArray(v) ? v.includes(i) : false;
}
// A question is "short" if it sits in a short stage's check, or (pool) its text matches the topic regex.
export function shortQuestion(lecId, q, lec) {
  const c = SHORT[lecId]; if (!c) return false;
  if (c.all) return true;
  const st = lec.stages.find((s) => (s.check || []).some((x) => x.id === q.id));
  if (st && c.stages[st.n] === 'all') return true;
  return !!(c.qrx && c.qrx.test(`${q.stem_ar} ${q.explain_ar}`));
}
// Written Mock Mid questions of a lecture join its short model answers (tagged, with a comparison table when they have one).
const mmEntry = (m) => ({ mm: true, q: m.q, q_en: m.q, a: m.a_ar || [], a_en: m.a_en || [], st: 3, page: m.page, table_ar: m.table_ar, table_en: m.table_en, note_ar: m.note_ar, note_en: m.note_en });
export const shortModel = (lecId) => (SHORT[lecId] ? [...(SHORT[lecId].model || []), ...MOCKMID_MEQ.filter((m) => m.t === lecId).map(mmEntry)] : []);
