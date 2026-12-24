// Focus tags computed by the site from the questions themselves (shared by MORPH | Study Space and AiQuest). NOT doctor tags.
//   bank    = a bank question covers this block: by its slide page when the app knows it, otherwise by the words it shares with the block
//   drill   = the block is the source of lecture practice questions (stage checks + extra pool), by page, otherwise by shared words
//   predict = the site's own estimate that the block will come in the exam. Score: doctor "exam" +3, doctor "rep"/"trap" +1,
//             each bank question +2 (max 6), two or more practice questions +1; "skip" never predicts. Score >= 4, at most 40% of a lecture's blocks.
const AR_MARKS = /[\u064B-\u0652\u0640]/g;
const norm = (s) => String(s || '').toLowerCase().replace(AR_MARKS, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const STOP = new Set(('the and for are with that this from which what into its their they than then when where who why how not all any can may also more most such each other there these those been have has had was were will would should could does did only some many much very about after before between during under over both either neither true false following '
  + 'من في على الى إلى عن مع هو هي هذا هذه ذلك التي الذي الذين ما ماذا كيف لماذا او أو ثم كل بين عند حتى قد لا لم لن ان أن إن كان كانت يكون تكون غير جميع سبق صح خطأ صحيح خاطئ اي أي').split(' '));
export const tokens = (s) => [...new Set(norm(s).split(/[^a-z0-9\u0621-\u064A]+/).filter((w) => w.length >= 3 && !STOP.has(w)))];

function textMatcher(blocks) {
  const df = new Map();
  for (const b of blocks) for (const w of b.toks) df.set(w, (df.get(w) || 0) + 1);
  const n = blocks.length || 1;
  return (text) => {
    const q = tokens(text);
    if (!q.length) return null;
    let best = null; let bestS = 0; let bestHits = 0; let second = 0;
    for (const b of blocks) {
      let s = 0; let hits = 0;
      for (const w of q) if (b.set.has(w)) { hits++; s += Math.log(1 + n / (df.get(w) || 1)); }
      s *= Math.min(1, b.toks.length / 8); // keyword-list blocks (few words) lose to real explanations
      if (s > bestS) { second = bestS; bestS = s; best = b; bestHits = hits; } else if (s > second) second = s;
    }
    if (!best) return null;
    // At least two shared words covering 30% of the question, and the block clearly ahead of the next one (else it is a guess: no tag).
    return bestHits >= 2 && bestHits / q.length >= 0.3 && bestS >= 1.15 * second ? best : null;
  };
}

// A row that only comes from the batch practice files (tag batchpractice, no past-exam tag).
const isPractice = (r) => (r.g || []).includes('batchpractice') && !(r.g || []).includes('past');

// lec: { id, stages:[{n, blocks:[{page, ar, en}], check|checks}], questionPool }
function prep(lec) {
  const blocks = [];
  for (const s of lec.stages || []) (s.blocks || []).forEach((b, bi) => {
    const toks = tokens(`${b.ar || ''} ${b.en || ''} ${b.text || ''}`);
    blocks.push({ n: s.n, bi, page: typeof b.page === 'number' ? b.page : null, key: `${s.n}.${bi}`, toks, set: new Set(toks) });
  });
  const paged = blocks.filter((b) => b.page != null);
  const byPage = (p) => { let best = null; for (const b of paged) if (b.page <= p && (!best || b.page >= best.page)) best = b; return best || paged[0] || null; };
  const byText = textMatcher(blocks);
  const qText = (q) => `${q.stem_ar || ''} ${q.stem_en || ''} ${q.q || ''} ${Array.isArray(q.options) ? (q.options[q.a] ?? '') : ''} ${Array.isArray(q.o) ? (q.o[q.a] ?? '') : ''}`;
  const drillBlock = (q) => (typeof q.page === 'number' && paged.length ? byPage(q.page) : byText(qText(q)));
  const bankBlocks = (r) => {
    const hit = new Set();
    if (r.pages && r.pages.length && paged.length) for (const p of r.pages) { const b = byPage(p); if (b) hit.add(b); }
    else { const b = byText(qText(r)); if (b) hit.add(b); }
    return [...hit];
  };
  const drills = [...(lec.questionPool || []), ...(lec.stages || []).flatMap((s) => s.check || s.checks || [])];
  return { blocks, drills, drillBlock, bankBlocks };
}

// bank: rows of this lecture [{q, o, a, pages?: number[]}]; tagsOf(n, i) -> doctor tags of block i in stage n
export function computeHits(lec, bank, tagsOf) {
  const { blocks, drills, drillBlock, bankBlocks } = prep(lec);
  const out = {}; const get = (k) => (out[k] ||= { bank: 0, drill: 0, score: 0, predict: false });
  for (const q of drills) { const b = drillBlock(q); if (b) get(b.key).drill++; }
  // Batch practice rows (student-written, not a past exam) count as practice on their block, never as bank coverage.
  for (const r of bank) for (const b of bankBlocks(r)) { if (isPractice(r)) get(b.key).drill++; else get(b.key).bank++; }
  for (const b of blocks) {
    const t = tagsOf(b.n, b.bi) || []; const o = get(b.key);
    if (t.includes('skip')) { o.score = -1; continue; }
    o.score = (t.includes('exam') ? 3 : 0) + (t.includes('rep') ? 1 : 0) + (t.includes('trap') ? 1 : 0) + Math.min(6, o.bank * 2) + (o.drill >= 2 ? 1 : 0);
  }
  const cand = blocks.map((b) => [b.key, out[b.key].score]).filter(([, s]) => s >= 4).sort((a, b) => b[1] - a[1]);
  for (const [k] of cand.slice(0, Math.max(1, Math.ceil(blocks.length * 0.4)))) out[k].predict = true;
  return out;
}

// Expected-question stars (1..4) for every question of a lecture: the site's own estimate, NOT the doctor's words.
// Each question is placed on its block (slide page, else shared words). Score:
//   block doctor "exam" +3, "rep" +2, "trap" +1; block predicted (🎯) +1; block covered by 1-2 bank questions +1, 3+ +2;
//   a bank question itself: its importance (1-3) minus 1, came in 2+ cohorts +2 (1 cohort +1), midterm/mock/past-exam tag +1.
//   A block the doctor marked "skip" gives 0. Stars: score >= 6 -> 4, >= 5 -> 3, >= 4 -> 2, >= 2 -> 1.
//   4 stars stay rare: at most 15% of a lecture's questions (the highest scores); the rest drop to 3.
//   A past bank question that the batch practice files also ask +1. Batch practice questions themselves get only their block's score.
//   A bank question that came in 2+ cohorts (several sources) is always 4, outside the cap.
// bank rows may carry i (importance), c (cohorts), g (tags). Returns { [questionId]: stars } for stars >= 1.
export function questionStars(lec, bank, tagsOf) {
  const { blocks, drills, drillBlock, bankBlocks } = prep(lec);
  const hits = computeHits(lec, bank, tagsOf);
  const blockScore = (b) => {
    if (!b) return 0;
    const t = tagsOf(b.n, b.bi) || [];
    if (t.includes('skip')) return -99;
    const o = hits[b.key] || { bank: 0 };
    return (t.includes('exam') ? 3 : 0) + (t.includes('rep') ? 2 : 0) + (t.includes('trap') ? 1 : 0) + (o.predict ? 1 : 0) + (o.bank >= 3 ? 2 : o.bank >= 1 ? 1 : 0);
  };
  const scored = []; const multi = new Set();
  for (const q of drills) if (q && q.id) scored.push([q.id, blockScore(drillBlock(q))]);
  for (const r of bank) {
    if (!r || !r.id) continue;
    const bs = bankBlocks(r).map(blockScore);
    const base = bs.length ? Math.max(...bs) : 0;
    const coh = (r.c || []).length;
    const own = Math.max(0, (r.i || 1) - 1) + (coh >= 2 ? 2 : coh === 1 ? 1 : 0) + ((r.g || []).some((g) => /midterm|mock|past/.test(g)) ? 1 : 0)
      + (!isPractice(r) && (r.g || []).includes('batchpractice') ? 1 : 0);
    scored.push([r.id, base < 0 ? 0 : base + own]);
    if (base >= 0 && coh >= 2) multi.add(r.id);
  }
  const star = (s) => (s >= 6 ? 4 : s >= 5 ? 3 : s >= 4 ? 2 : s >= 2 ? 1 : 0);
  const out = {};
  const top = scored.filter(([, s]) => star(s) === 4).sort((a, b) => b[1] - a[1]);
  const cap = Math.max(1, Math.floor(scored.length * 0.15));
  const keep4 = new Set(top.slice(0, cap).map(([id]) => id));
  for (const [id, s] of scored) { let k = star(s); if (k === 4 && !keep4.has(id)) k = 3; if (multi.has(id)) k = 4; if (k > 0) out[id] = k; }
  return out;
}

// Every question of a lecture placed on its block, for the Gap Finder: [{ q, key, src: 'lec' | 'bank' }], key = '<stage>.<block>'.
// Questions that match no block are left out rather than guessed.
export function questionMap(lec, bank) {
  const { drills, drillBlock, bankBlocks } = prep(lec);
  return [...drills.map((q) => ({ q, src: 'lec', key: drillBlock(q)?.key })), ...bank.map((r) => ({ q: r, src: 'bank', key: bankBlocks(r)[0]?.key }))].filter((x) => x.key);
}
