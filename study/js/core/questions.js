// Answers live under `a` in data and never reach the UI: publicQuestion strips them.
// MCQ/case answers are submitted as option TEXT, so hints can filter options safely.

const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

// Deterministic shuffle; guaranteed to differ from input when length > 1.
function shuffled(arr, seed) {
  const a = [...arr];
  let h = Math.abs(hash(seed)) || 1;
  for (let i = a.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1103515245) + 12345) & 0x7fffffff;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (a.length > 1 && a.every((x, i) => x === arr[i])) a.push(a.shift());
  return a;
}

const strip = ({ a, explain_ar, ...rest }) => rest;

// Lecture questions are authored with the right answer first, so their options are mixed before showing:
// the same way on every visit, "all/none of the above" stays at the end, and lettered combinations
// ("A and B") are left alone. Bank questions keep the order of their source.
const PINNED = /^\s*(كل ما سبق|جميع ما سبق|لا شيء مما سبق|كل ما ذكر|all of the above|none of the above|كلها\s*$)/i;
const LETTERED = /^\s*[A-D]\s*(و|and|&)\s*[A-D]/;
export function arrangeOptions(q) {
  if (q.bank || !Array.isArray(q.options) || q.options.some((o) => LETTERED.test(o))) return q.options;
  const free = q.options.filter((o) => !PINNED.test(o));
  let seed = hash(`mix:${q.id}`) >>> 0;
  for (let i = free.length - 1; i > 0; i -= 1) {
    // mulberry32 step: well mixed even for ids that differ in one character
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const j = ((t ^ (t >>> 14)) >>> 0) % (i + 1);
    [free[i], free[j]] = [free[j], free[i]];
  }
  return [...free, ...q.options.filter((o) => PINNED.test(o))];
}

export function publicQuestion(q) {
  const base = strip(q);
  if (q.type === 'order') return { ...base, items: shuffled(q.a, q.id) };
  if (q.type === 'match') return { ...base, left: q.a.map((p) => p[0]), right: shuffled(q.a.map((p) => p[1]), q.id) };
  return { ...base, options: arrangeOptions(q) }; // mcq, case
}

// Rows written as «X» and «X (مثال آخر)» ask for two examples of the same thing, so their answers can swap.
const sameRow = (l) => String(l).replace(/\s*\((مثال آخر|another example)\)\s*$/i, '').trim();

export function matchGroups(q) {
  const groups = new Map();
  for (const [l, r] of q.a) groups.set(sameRow(l), [...(groups.get(sameRow(l)) || []), r]);
  return [...groups];
}

// One true/false per row; each accepted answer counts once.
export function matchMarks(q, answer) {
  const left = new Map(matchGroups(q).map(([l, rs]) => [l, [...rs]]));
  return q.a.map(([l], i) => {
    const pool = left.get(sameRow(l));
    const at = pool.indexOf(answer?.[i]);
    if (at < 0) return false;
    pool.splice(at, 1);
    return true;
  });
}

export function gradeAnswer(q, answer) {
  let correct = false;
  if (q.type === 'order') correct = Array.isArray(answer) && answer.length === q.a.length && answer.every((x, i) => x === q.a[i]);
  else if (q.type === 'match') correct = Array.isArray(answer) && answer.length === q.a.length && matchMarks(q, answer).every(Boolean);
  else correct = answer === q.options[q.a];
  return { correct, explain_ar: q.explain_ar };
}

// Takes the FULL question (needs the answer to know what to keep); returns public form.
export function applyHint(q) {
  const pq = publicQuestion(q);
  if ((q.type !== 'mcq' && q.type !== 'case') || q.options.length <= 2) return pq;
  const right = q.options[q.a];
  const wrong = q.options.filter((o) => o !== right);
  const keepWrong = shuffled(wrong, q.id + 'hint')[0];
  return { ...pq, options: q.options.filter((o) => o === right || o === keepWrong) };
}
