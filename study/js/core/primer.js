// Pure logic for the lecture primer (التمهيد): size estimate, session plan, key terms found in the lecture, neighbours in the module path,
// and the three pre-test questions. Nothing here invents content: everything is computed from the lecture's own data.
export const MIN_PER_BLOCK = 1;        // reading one block with understanding
export const MIN_PER_QUESTION = 0.4;   // answering one practice question
export const SESSION_MIN = 25;         // one focused sitting

export const blocksOf = (lec) => lec.stages.reduce((a, s) => a + s.blocks.length, 0);
export const minutesOf = (lec) => Math.max(5, Math.round(blocksOf(lec) * MIN_PER_BLOCK + (lec.questionPool || []).length * MIN_PER_QUESTION));

// Cut the lecture into sittings of about SESSION_MIN minutes along stage borders, so no stage is ever split in half.
export function sessionPlan(lec, target = SESSION_MIN) {
  const out = []; let cur = null;
  const perQ = (lec.questionPool || []).length / Math.max(1, lec.stages.length);
  for (const s of lec.stages) {
    const m = s.blocks.length * MIN_PER_BLOCK + perQ * MIN_PER_QUESTION;
    if (!cur || (cur.minutes > 0 && cur.minutes + m > target * 1.25)) { cur = { stages: [], minutes: 0 }; out.push(cur); }
    cur.stages.push(s.n); cur.minutes += m;
  }
  return out.map((x) => ({ stages: x.stages, minutes: Math.round(x.minutes) }));
}

// Dictionary terms that appear in the lecture text, most frequent first. Short terms are skipped (too many false hits) except a few well known ones.
const SHORT_OK = new Set(['ATP', 'DNA', 'RNA', 'ROS', 'TNF', 'PCR']);
export function termsIn(lec, dictionary, limit = 8) {
  const text = lec.stages.flatMap((s) => s.blocks.map((b) => b.ar || '')).join(' \n ').toLowerCase();
  const rows = [];
  for (const d of dictionary) {
    const term = d[0]; if (!/^[A-Za-z]/.test(term) || (term.length < 4 && !SHORT_OK.has(term))) continue;
    const re = new RegExp(`(^|[^a-z0-9])${term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`, 'g');
    const n = (text.match(re) || []).length; if (n) rows.push({ term, ar: d[1], def: d[2], n });
  }
  return rows.sort((a, b) => b.n - a.n || a.term.localeCompare(b.term)).slice(0, limit);
}

// Where the lecture sits in the module path: the one before and the one after in its subject (a world).
export function neighbours(topics, worlds, lecId) {
  const key = Object.keys(topics).find((k) => topics[k].lecture === lecId); if (!key) return { prev: null, next: null, world: null };
  const w = topics[key].world; const list = (worlds[w]?.topics || []).filter((t) => topics[t]?.lecture);
  const i = list.indexOf(key);
  const pick = (k) => (k ? { id: topics[k].lecture, title_ar: topics[k].title_ar } : null);
  return { world: w, prev: pick(list[i - 1]), next: pick(list[i + 1]), index: i + 1, of: list.length };
}

// Three multiple-choice questions to try BEFORE studying (the guess itself helps memory). No score, no XP.
export function pretest(lec, rng = Math.random, n = 3) {
  const pool = (lec.questionPool || []).filter((q) => q.type === 'mcq' && Array.isArray(q.options) && q.options.length >= 2);
  const picks = [...pool].sort(() => rng() - 0.5).slice(0, n);
  return picks.map((q) => {
    const order = q.options.map((_, i) => i).sort(() => rng() - 0.5);
    return { id: q.id, stem: q.stem_ar, options: order.map((i) => q.options[i]), answer: order.indexOf(q.a), explain: q.explain_ar || '', order };
  });
}

// Reading tick and finished sittings, kept in their own key so progress backups are never touched.
export const freshPrimerState = () => ({ read: {}, sess: {} });
export function cleanPrimerState(raw) {
  const s = freshPrimerState(); if (!raw || typeof raw !== 'object') return s;
  for (const [k, v] of Object.entries(raw.read || {})) if (typeof v === 'number') s.read[k] = v;
  for (const [k, v] of Object.entries(raw.sess || {})) if (Array.isArray(v)) s.sess[k] = [...new Set(v.filter((x) => Number.isInteger(x) && x >= 0))];
  return s;
}
