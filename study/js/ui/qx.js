// Per-option explanations ("why this option is right / wrong") and the Arabic text of bank questions,
// loaded on demand from data/qx (one file per lecture or bank topic).
import { QX_LOADERS, QX_IDS } from '../../data/qx/index.js';

let where = null; const cache = {}; const pending = {};
const fileOf = (qid) => {
  if (!where) { where = {}; for (const [f, s] of Object.entries(QX_IDS)) for (const id of s.split(',')) if (id) where[id] = f; }
  return where[qid] || null;
};
const sets = {};
const has = (f, qid) => !!QX_IDS[f] && (sets[f] ||= new Set(QX_IDS[f].split(','))).has(qid);
// q is the question object (or a bare id). Its own lecture or bank topic wins: some ids repeat across lectures.
const fileFor = (q) => {
  if (typeof q === 'string') return fileOf(q);
  const own = (q.bank && q.bank.topic) || q.lec;
  if (own) return has(own, q.id) ? own : null;
  return fileOf(q.id);
};
const idOf = (q) => (typeof q === 'string' ? q : q.id);
export const qxFor = (q) => { const f = fileFor(q); return f && cache[f] ? cache[f][idOf(q)] || null : null; };
// Loads the file of a whole lecture or bank topic ahead of its questions.
export function warmQx(f) { return QX_LOADERS[f] && !cache[f] ? (pending[f] ||= QX_LOADERS[f]().then((m) => { cache[f] = m.default; return true; }).catch(() => false)) : Promise.resolve(!!cache[f]); }
// Resolves true once the question's file is loaded (false when it has none).
export function ensureQx(q) {
  const f = fileFor(q);
  if (!f || !QX_LOADERS[f]) return Promise.resolve(false);
  if (cache[f]) return Promise.resolve(true);
  pending[f] ||= QX_LOADERS[f]().then((m) => { cache[f] = m.default; return true; }).catch(() => false);
  return pending[f];
}
