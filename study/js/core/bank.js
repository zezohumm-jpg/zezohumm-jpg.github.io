// Question-bank helpers: turn compact bank rows into engine questions, describe their
// importance tags, and pick short focused sessions. Pure: no DOM.
import { UNVERIFIED } from '../../data/banks/unverified.js';
import { BANK_WHY } from '../../data/banks/notes.js';

export const isUnverified = (id) => UNVERIFIED.has(id);
const LABEL = { 3: 'أولوية قصوى', 2: 'مهم', 1: 'تدريب' };

export function bankQuestion(r) {
  return { id: r.id, type: 'mcq', stem_ar: r.q, options: r.o, a: r.a, explain_ar: (BANK_WHY[r.id] || [])[0] || '', explain_en: (BANK_WHY[r.id] || [])[1] || '',
    bank: { unverified: UNVERIFIED.has(r.id), importance: r.i, tags: r.g, cohorts: r.c, dups: r.d, flags: r.f, topic: r.t } };
}

export function tagChips(b) {
  const out = [{ id: `imp${b.importance}`, label_ar: `${'★'.repeat(b.importance)} ${LABEL[b.importance]}`, tone: `t${b.importance}` }];
  if (b.tags.includes('midterm25')) out.push({ id: 'midterm25', label_ar: 'جاء في اختبار الميد', tone: 'hot' });
  if (b.cohorts.length >= 2) out.push({ id: 'cohorts', label_ar: `تكرر في ${b.cohorts.length} دفعات: ${b.cohorts.join(' · ')}`, tone: 'hot' });
  else if (b.cohorts.length === 1) out.push({ id: 'cohorts', label_ar: `جاء في ${b.cohorts[0]}`, tone: 'warm' });
  if (b.tags.includes('mockmid')) out.push({ id: 'mockmid', label_ar: 'Mock Mid Question', tone: 'hot' });
  if (b.tags.includes('f2bank') && !b.tags.includes('curated')) out.push({ id: 'f2bank', label_ar: 'من بنك الدفعة', tone: 'cool' });
  if (b.tags.includes('batchpractice')) out.push(b.tags.includes('past')
    ? { id: 'batchpractice', label_ar: 'وجاء كمان في ملفات تدريبات الدفعة', tone: 'hot' }
    : { id: 'batchpractice', label_ar: 'من ملفات تدريبات الدفعة (كتبها طلاب، مو من اختبار سابق)', tone: 'cool' });
  if (b.tags.includes('training')) out.push({ id: 'training', label_ar: 'بنك تدريب (مصدره غير مؤكد)', tone: 'cool' });
  if (b.flags.includes('conflict')) out.push({ id: 'conflict', label_ar: 'تضارب: الإجابة اختلفت بين نسخ البنك، تأكد من السلايد', tone: 'warn' });
  if (b.unverified) out.push({ id: 'unverified', label_ar: 'غير مؤكد: ما لقيت أصله في سلايداتك. ما يحسب في تقدمك وتقدر تتخطاه', tone: 'bad' });
  return out;
}

export function topicStats(rows, answered) {
  const s = { total: rows.length, answered: 0, correct: 0, byImportance: { 1: { total: 0, correct: 0 }, 2: { total: 0, correct: 0 }, 3: { total: 0, correct: 0 } } };
  for (const r of rows) {
    if (UNVERIFIED.has(r.id)) { s.unverified = (s.unverified || 0) + 1; s.total -= 1; continue; }
    const a = answered[r.id];
    const bi = s.byImportance[r.i];
    bi.total += 1;
    if (a) { s.answered += 1; if (a.correct) { s.correct += 1; bi.correct += 1; } }
  }
  return s;
}

function shuffle(a, rng) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}

// modes: 'focus' (not mastered yet, most important first), 'weak' (answered wrong), 'all'
export function pickSession(rows, answered, { mode = 'focus', limit = 15, rng = Math.random, everything = false } = {}) {
  let pool = rows;
  if (mode === 'weak') pool = rows.filter((r) => answered[r.id] && !answered[r.id].correct);
  else if (mode === 'focus' && !everything) {
    pool = rows.filter((r) => !answered[r.id]?.correct);
    if (!pool.length) pool = rows;
  }
  if (mode === 'all') return shuffle(pool, rng).slice(0, limit);
  const tiers = [3, 2, 1].map((i) => shuffle(pool.filter((r) => r.i === i), rng));
  return tiers.flat().slice(0, limit);
}
