// Pure logic for the study tools: spaced mnemonic cards, the exam planner, the mock exam and recall scoring.
export const DAY = 86400000;
// Leitner boxes: how long a card rests after a good answer. Box 0 comes back in the same session.
export const BOX_MS = [10 * 60000, DAY, 3 * DAY, 7 * DAY, 14 * DAY];
export const nextBox = (box, rating) => (rating === 'good' ? Math.min((box || 0) + 1, BOX_MS.length - 1) : rating === 'ok' ? Math.max(box || 0, 1) : 0);

// Cards: every mnemonic hook of the chosen lecture(s). A card with no record is due now.
export function mnemoDeck(packs, records, now, { lecture = null, limit = 12 } = {}) {
  const cards = [];
  for (const [lec, pack] of Object.entries(packs)) {
    if (lecture && lec !== lecture) continue;
    for (const [k, e] of Object.entries(pack.m)) {
      const id = `${lec}|${k}`; const r = records[id];
      cards.push({ id, lec, k, e, saga: pack.saga, box: r ? r.box : 0, due: r ? r.due : 0, seen: !!r });
    }
  }
  const due = cards.filter((c) => c.due <= now).sort((a, b) => a.due - b.due || a.box - b.box);
  return { cards: due.slice(0, limit), dueCount: due.length, total: cards.length, mastered: cards.filter((c) => c.box >= 3).length };
}

// Exam planner: spread the unfinished stages over the days left, and keep the last day for review.
export function dayStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function parseDay(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
export function makePlan(lectures, done, today, examDay) {
  const t = dayStart(today); const e = dayStart(examDay);
  const daysLeft = Math.round((e - t) / DAY);
  const tasks = [];
  for (const l of lectures) for (const s of l.stages) if (!(done[l.id] || []).includes(s.n)) tasks.push({ lec: l.id, n: s.n, title: s.title_ar });
  const total = lectures.reduce((a, l) => a + l.stages.length, 0);
  if (daysLeft <= 0) return { daysLeft, remaining: tasks.length, total, days: [], past: true };
  const review = daysLeft >= 2; const studyDays = review ? daysLeft - 1 : 1;
  const per = tasks.length ? Math.ceil(tasks.length / studyDays) : 0;
  const days = [];
  for (let i = 0; i < daysLeft; i++) {
    const date = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i);
    const isReview = review && i === daysLeft - 1;
    days.push({ date, review: isReview, exam: false, tasks: isReview ? [] : tasks.slice(i * per, (i + 1) * per) });
  }
  return { daysLeft, remaining: tasks.length, total, per, days };
}

// Mock exam: a balanced sample, so no single lecture floods the paper.
export function buildExam(pools, count, rng = Math.random) {
  const shuffled = pools.map((p) => ({ topic: p.topic, items: [...p.items].sort(() => rng() - 0.5) }));
  const out = [];
  while (out.length < count && shuffled.some((p) => p.items.length)) {
    for (const p of shuffled) { if (out.length >= count) break; const q = p.items.pop(); if (q) out.push({ topic: p.topic, q }); }
  }
  return out.sort(() => rng() - 0.5);
}
export function scoreExam(paper, answers) {
  const byTopic = {}; const wrong = [];
  let correct = 0;
  paper.forEach((it, i) => {
    const t = (byTopic[it.topic] ||= { c: 0, t: 0 }); t.t += 1;
    if (answers[i] === it.q.a) { correct += 1; t.c += 1; } else wrong.push(i);
  });
  return { correct, total: paper.length, byTopic, wrong };
}

// Free recall: which of the lecture's key English terms did the learner write down?
export const termsOf = (b) => (b && b.en ? b.en.split(' · ').map((t) => t.trim()).filter(Boolean) : []);
export function recallCoverage(text, blocks) {
  const low = String(text || '').toLowerCase();
  const per = blocks.map((b) => { const ts = termsOf(b); return { terms: ts, found: ts.filter((t) => low.includes(t.toLowerCase())) }; });
  const all = per.reduce((a, p) => a + p.terms.length, 0); const got = per.reduce((a, p) => a + p.found.length, 0);
  return { per, all, got, pct: all ? Math.round((got / all) * 100) : 0 };
}
