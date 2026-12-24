import { SAME_AS } from '../../data/banks/same-as.js';
// Per-question marks the learner sets by hand: a star (keep for later review) and a flag
// (a problem with the question, shown as a red "under review" alert). Pure: no DOM.
// 'star' = a starred question; 'cstar' = a starred flashcard (kept apart so each can be reviewed on its own).
export const MARK_KINDS = ['star', 'flag', 'cstar'];

export const isMarked = (state, id, kind) => !!(state.marks && state.marks[id] && state.marks[id][kind]);
// A star on a merged copy already sits on the question that stayed, so it is not counted twice.
export const markedIds = (state, kind) => Object.entries(state.marks || {}).filter(([id, m]) => m && m[kind] && (kind === 'flag' || !SAME_AS[id])).map(([id]) => id);

// Index every question the app knows: bank rows and lecture questions (pool + stage checks),
// with the subject (world) and lesson (topic) each belongs to.
export function buildQuestionIndex({ lectures, bank, topics, bankQuestion }) {
  const idx = new Map();
  const topicOfLecture = Object.fromEntries(Object.entries(topics).filter(([, t]) => t.lecture).map(([id, t]) => [t.lecture, id]));
  for (const lec of lectures) {
    const topic = topicOfLecture[lec.id] || null;
    // `where` says which part of the lecture a question sits in: its question pool or a stage check.
    const add = (q, where) => { if (!idx.has(q.id)) idx.set(q.id, { q: { ...q, slideLec: lec.id }, topic, source: 'lecture', ...where }); };
    for (const q of lec.questionPool || []) add(q, { pool: true });
    for (const s of lec.stages || []) for (const q of s.check || []) add(q, { stage: { n: s.n, title_ar: s.title_ar } });
  }
  for (const r of bank) if (!idx.has(r.id)) idx.set(r.id, { q: bankQuestion(r), topic: r.t, source: 'bank' });
  return idx;
}

// Group marked ids: subject -> lesson -> questions. Unknown ids (e.g. deleted questions) are skipped.
export function groupMarked(ids, index, topics, worlds) {
  const byWorld = new Map();
  for (const id of ids) {
    const e = index.get(id);
    if (!e || !e.topic || !topics[e.topic]) continue;
    const wid = topics[e.topic].world;
    const w = byWorld.get(wid) || new Map();
    const list = w.get(e.topic) || [];
    list.push({ id, ...e });
    w.set(e.topic, list);
    byWorld.set(wid, w);
  }
  return Object.keys(worlds).filter((w) => byWorld.has(w)).map((wid) => {
    const topicsMap = byWorld.get(wid);
    const lessons = worlds[wid].topics.filter((t) => topicsMap.has(t)).map((t) => ({ topic: t, items: topicsMap.get(t) }));
    return { world: wid, count: lessons.reduce((a, l) => a + l.items.length, 0), lessons };
  });
}

// Flashcards screen: 'split' keeps the two stars apart (default); 'merged' is the original look, one deck with both.
export const cleanCardMode = (v) => (v === 'merged' ? 'merged' : 'split');

// Ids whose star shows in the merged deck: either kind.
export const mergedStarIds = (state) => [...new Set([...markedIds(state, 'star'), ...markedIds(state, 'cstar')])];
