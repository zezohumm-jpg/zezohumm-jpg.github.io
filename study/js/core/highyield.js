// High-yield picker: the most exam-worthy blocks and questions of a lecture, chosen by the site (NOT the doctor's words).
// A block's weight: doctor "exam" +3, "rep" +2, "trap" +1 (from recordings / tahdeed), site-predicted (🎯) +2, bank questions on it +1 each (max 3),
// starred practice questions on its slide (3-4 stars) +1 each (max 2). "skip" blocks never count.
// Picked: weight >= 3, at most 40% of the lecture's blocks; then topped up to a quarter of the blocks (at least 3) with the blocks
// that carry the most practice questions, marked 'drill'. fallback = true when nothing but practice questions decided it (e.g. OSPE stations).
export function pickHighYield(lec, { hits = {}, tagsOf = () => [], stars = {}, bank = [] } = {}) {
  const blocks = [];
  for (const s of lec.stages || []) (s.blocks || []).forEach((b, bi) => {
    if (!b.ar && !b.en) return;
    blocks.push({ n: s.n, bi, stage: s.title_ar || '', stage_en: s.title || '', page: typeof b.page === 'number' ? b.page : null, ar: b.ar || '', en: b.en || '' });
  });
  const paged = blocks.filter((b) => b.page != null);
  const byPage = (p) => { let best = null; for (const b of paged) if (b.page <= p && (!best || b.page >= best.page)) best = b; return best; };
  const drills = [...(lec.questionPool || []), ...(lec.stages || []).flatMap((s) => s.check || s.checks || [])];
  const starOn = new Map();
  for (const q of drills) if ((stars[q.id] || 0) >= 3 && typeof q.page === 'number') { const b = byPage(q.page); if (b) starOn.set(b, (starOn.get(b) || 0) + 1); }
  for (const b of blocks) {
    const t = tagsOf(b.n, b.bi) || []; const h = hits[`${b.n}.${b.bi}`] || {};
    b.why = [];
    if (t.includes('skip')) { b.w = -1; continue; }
    if (t.includes('exam') || t.includes('rep')) b.why.push('doctor');
    if (h.predict) b.why.push('predict');
    if (h.bank) b.why.push(`bank:${h.bank}`);
    b.drill = h.drill || 0;
    b.w = (t.includes('exam') ? 3 : 0) + (t.includes('rep') ? 2 : 0) + (t.includes('trap') ? 1 : 0) + (h.predict ? 2 : 0) + Math.min(3, h.bank || 0) + Math.min(2, starOn.get(b) || 0);
  }
  const cap = Math.max(3, Math.ceil(blocks.length * 0.4));
  let chosen = blocks.filter((b) => b.w >= 3).sort((a, b) => b.w - a.w).slice(0, cap);
  if (chosen.length < 3) {
    const more = blocks.filter((b) => b.w > 0 && !chosen.includes(b)).sort((a, b) => b.w - a.w);
    chosen = chosen.concat(more.slice(0, 3 - chosen.length));
  }
  // Top up thin lectures to at least a quarter of their blocks with the blocks that carry the most practice questions.
  const floor = Math.max(3, Math.ceil(blocks.length * 0.25));
  const fallback = chosen.length === 0;
  if (chosen.length < floor) {
    const extra = blocks.filter((b) => b.w >= 0 && !chosen.includes(b) && b.drill > 0).sort((a, b) => b.drill - a.drill || b.w - a.w).slice(0, floor - chosen.length);
    extra.forEach((b) => b.why.push('drill'));
    chosen = chosen.concat(extra);
  }
  const order = (a, b) => a.n - b.n || a.bi - b.bi;
  const points = chosen.sort(order).map((b) => ({ n: b.n, stage: b.stage, stage_en: b.stage_en, page: b.page, ar: b.ar, en: b.en, why: b.why, w: b.w }));
  // Expected questions: bank rows and practice questions with 3-4 stars, strongest first (4 stars, then cohorts).
  const qs = [];
  for (const r of bank) { const k = stars[r.id] || 0; if (k >= 3 && Array.isArray(r.o) && r.o[r.a] != null) qs.push({ id: r.id, k, q: r.q, a: r.o[r.a], c: r.c || [], src: 'bank' }); }
  for (const q of drills) { const k = stars[q.id] || 0; if (k >= 3 && Array.isArray(q.options) && q.options[q.a] != null) qs.push({ id: q.id, k, q: q.stem_ar, a: q.options[q.a], c: [], src: 'lec', page: q.page ?? null }); }
  qs.sort((a, b) => b.k - a.k || b.c.length - a.c.length || (a.src === 'bank' ? -1 : 1));
  return { points, qs: qs.slice(0, 8), fallback, total: blocks.length };
}
