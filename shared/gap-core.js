// Gap Finder logic (shared by MORPH | Study Space, OSPE and AiQuest). Pure: no DOM, no storage. Rules: docs/GAPFINDER.md.
// An "idea" is one source block of a lecture. Every card tests ideas with the lecture's own material only: its questions,
// its bank rows, the block's one-line takeaway when it reads "X = Y", and dictionary terms the block mentions.
//   level: 'h' hidden gap (sure but wrong) · 'g' gap · 'k' shaky (right but unsure, or right once) · 's' solid · none = not tested yet
import { questionMap } from './qhits-core.js';

export const STALE_DAYS = 4; // a solid idea is asked again after this many days
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NOISE = /lecture|objective|title|path\b|topics?\b|overview|outline|summary|slide|المحاضرة|الأهداف|العنوان|المواضيع/i;
const PLAIN = /^(local|systemic|acute|chronic|primary|secondary|normal|early|late|cell|tissue|gene|drug|dose|data|model)s?$/i; // too general to be a clue
const tidy = (s) => String(s || '').trim().replace(/[.،؛;]+$/, '').trim();

// "X = Y" takeaway -> [X, Y]. Anything longer or less clear is not used as a pair.
export function splitTake(text) {
  const m = /^([^=:]{2,42}?)\s*(?:=|:)\s*([^=]{8,90})$/.exec(tidy(text));
  if (!m || NOISE.test(m[1]) || !/[A-Za-z]/.test(m[1])) return null;
  const [l, r] = [tidy(m[1]), tidy(m[2])];
  return r.toLowerCase().includes(l.toLowerCase()) || /[;؛]/.test(r) ? null : [l, r];
}

const mentions = (text, term) => new RegExp(`(^|[^A-Za-z0-9])${esc(term)}(?![A-Za-z0-9])`, 'i').test(text);
const bare = (term) => term.replace(/\s*\(.*?\)\s*/g, ' ').trim();

// lec: lecture file · deep: { '<n>.<i>': { take: [ar, en] } } · bank: its bank rows · dict: [{ term, ar, en }] · skip(n, i): the doctor said not in the exam
export function buildBoard({ lec, deep = {}, bank = [], dict = [], skip = () => false, pagesOf = null }) {
  const rows = bank.filter((r) => !(r.f || []).length).map((r) => (pagesOf ? { ...r, pages: pagesOf(r) } : r));
  const ideas = []; const by = {};
  for (const s of lec.stages) s.blocks.forEach((b, i) => {
    if (b.kind !== 'source' || skip(s.n, i)) return;
    const key = `${s.n}.${i}`; const take = deep[key]?.take || null;
    const idea = { key, n: s.n, i, page: typeof b.page === 'number' ? b.page : null, name: tidy(String(b.en || '').split(' · ')[0]), ar: b.ar || '', en: b.en || '', take, pairs: [], qs: [] };
    const [ar, en] = take ? take.map(splitTake) : [null, null];
    if (en) idea.pairs.push({ l: en[0], en: en[1], ar: ar ? ar[1] : null });
    ideas.push(idea); by[key] = idea;
  });
  for (const m of questionMap(lec, rows)) if (by[m.key]) by[m.key].qs.push({ q: m.q, src: m.src });
  const used = new Set(ideas.flatMap((x) => x.pairs.map((p) => p.l.toLowerCase())));
  const whole = ideas.map((x) => `${x.ar} ${x.en} ${x.take ? x.take.join(' ') : ''}`);
  const terms = [];
  for (const d of dict) {
    const t = bare(d.term); if (t.length < 4 || PLAIN.test(t) || used.has(t.toLowerCase())) continue;
    // Its home is the block that lists it as a keyword, else the first block that mentions it.
    let at = ideas.findIndex((x) => mentions(x.en, t)); if (at < 0) at = whole.findIndex((w) => mentions(w, t));
    if (at < 0) continue;
    used.add(t.toLowerCase()); terms.push({ term: t, key: ideas[at].key });
    if (d.en && d.en.length <= 130 && !mentions(d.en, t)) ideas[at].pairs.push({ l: t, en: tidy(d.en), ar: d.ar ? tidy(d.ar) : null, dict: true });
  }
  const board = ideas.filter((x) => x.qs.length || x.pairs.length);
  const keep = new Set(board.map((x) => x.key));
  // Words that appear nowhere in this lecture, for the word hunt.
  const all = `${lec.stages.flatMap((s) => s.blocks).map((b) => `${b.ar || ''} ${b.en || ''}`).join(' ')} ${whole.join(' ')} ${JSON.stringify([lec.questionPool, lec.stages.map((s) => s.check), rows.map((r) => [r.q, r.o]), lec.title, lec.mindmap])}`.toLowerCase();
  const outs = dict.map((d) => bare(d.term)).filter((t) => t.length >= 4 && t.length <= 26 && !all.includes(t.toLowerCase().replace(/s$/, '')));
  return { id: lec.id, stages: lec.stages.map((s) => ({ n: s.n, title_ar: s.title_ar })), ideas: board, terms: terms.filter((t) => keep.has(t.key) && t.term.length <= 26), outs };
}

export const levelOf = (map, key, day) => { const v = map?.[key]; if (!v) return ''; return v[0] === 's' && day - v[1] >= STALE_DAYS ? 'k' : v[0]; };

// What one answer does to an idea. kind: 'sure' | 'unsure' | 'none' (said "no idea") | 'pair' | 'repair'
export function nextLevel(prev, kind, ok) {
  if (kind === 'none') return 'g';
  if (!ok) return kind === 'sure' ? 'h' : kind === 'pair' && prev === 's' ? 'k' : prev === 'h' ? 'h' : 'g';
  if (kind === 'sure') return 's';
  if (kind === 'repair') return prev === 's' ? 's' : 'k';
  return prev === 'k' || prev === 's' ? 's' : 'k';
}

export function countLevels(board, map, day) {
  const c = { s: 0, k: 0, g: 0, h: 0, '': 0, all: board.ideas.length };
  for (const x of board.ideas) c[levelOf(map, x.key, day)] += 1;
  c.pct = c.all ? Math.round(((c.s + c.k * 0.5) / c.all) * 100) : 0;
  return c;
}

const shuffle = (a, rng) => { const x = [...a]; for (let i = x.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const WEIGHT = { h: 6, g: 5, '': 3.5, k: 2, s: 0 };
// Dictionary meanings may exist in English only; a bare translation ("Tissue" / "نسيج") would give the answer away, so it is never used as a clue.
const textOf = (p, lang) => (lang === 'ar' ? p.ar || (p.dict ? p.en : null) : p.en);
const isQuiz = (x) => (x.q.type || 'mcq') !== 'match' && x.q.type !== 'order';

// One card for one idea. asked: ids already used in this sitting.
export function cardFor(board, idea, { lang = 'en', rng = Math.random, asked = new Set(), stars = () => 0, avoid = null } = {}) {
  const fresh = idea.qs.filter((x) => x.q.id !== avoid);
  const pool = fresh.filter((x) => !asked.has(x.q.id));
  const list = (pool.length ? pool : fresh).filter((x) => isQuiz(x) || x.q.type === 'order' || x.q.type === 'match');
  if (list.length) {
    const best = shuffle(list, rng).sort((a, b) => stars(b.q.id) - stars(a.q.id) + (rng() - 0.5) * 3)[0];
    asked.add(best.q.id);
    return { t: isQuiz(best) ? 'quiz' : best.q.type, key: idea.key, q: best.q, src: best.src };
  }
  const p = shuffle(idea.pairs.filter((x) => textOf(x, lang)), rng)[0];
  if (p) {
    const seen = new Set([p.l.toLowerCase()]); const wrong = [];
    for (const x of shuffle(board.ideas.flatMap((y) => (y.key === idea.key ? [] : y.pairs)), rng)) if (!seen.has(x.l.toLowerCase())) { seen.add(x.l.toLowerCase()); wrong.push(x.l); if (wrong.length === 3) break; }
    if (wrong.length >= 2) return { t: 'name', key: idea.key, clue: textOf(p, lang), opts: shuffle([p.l, ...wrong], rng), right: p.l };
  }
  const any = idea.qs.find(isQuiz); // only the question just missed is left: ask it again
  return any ? { t: 'quiz', key: idea.key, q: any.q, src: any.src } : null;
}

// A round: weakest ideas first, then untested ones, spread over the stages. Longer rounds open with a word hunt and get one linking board in the middle.
export function makeRound(board, map, { size = 10, day = 0, lang = 'en', only = null, rng = Math.random, asked = new Set(), stars = () => 0, doctor = () => 0 } = {}) {
  const per = {}; const scored = board.ideas.filter((x) => !only || only.has(x.key)).map((x) => ({ x, w: WEIGHT[levelOf(map, x.key, day)] + Math.max(0, ...x.qs.map((q) => stars(q.q.id))) * 0.35 + doctor(x.n, x.i) + rng() * 1.6 }));
  const picked = [];
  while (scored.length && picked.length < size) {
    scored.sort((a, b) => b.w - (per[b.x.n] || 0) * 0.9 - (a.w - (per[a.x.n] || 0) * 0.9));
    const { x } = scored.shift(); per[x.n] = (per[x.n] || 0) + 1; picked.push(x);
  }
  const cards = [];
  for (const x of picked) { const c = cardFor(board, x, { lang, rng, asked, stars }); if (c) cards.push(c); }
  if (size >= 8 && !only) {
    const link = linkCard(board, map, { lang, rng, day, skip: new Set(picked.map((x) => x.key)) });
    if (link) cards.splice(Math.floor(cards.length / 2), 0, link);
    const hunt = huntCard(board, rng); if (hunt) cards.unshift(hunt);
  }
  return cards;
}

export function linkCard(board, map, { lang, rng, day, skip = new Set() }) {
  const rows = []; const seen = new Set();
  const order = shuffle(board.ideas, rng).sort((a, b) => Number(skip.has(a.key)) - Number(skip.has(b.key)) || WEIGHT[levelOf(map, b.key, day)] - WEIGHT[levelOf(map, a.key, day)]);
  for (const x of order) {
    const p = shuffle(x.pairs, rng).find((y) => textOf(y, lang) && textOf(y, lang).length <= 90 && !seen.has(textOf(y, lang)));
    if (p) { rows.push({ l: p.l, r: textOf(p, lang), key: x.key }); seen.add(textOf(p, lang)); }
    if (rows.length === 4) break;
  }
  return rows.length === 4 ? { t: 'link', rows, order: shuffle([0, 1, 2, 3], rng) } : null;
}

export function huntCard(board, rng) {
  const ins = shuffle(board.terms, rng).slice(0, 5); const outs = shuffle(board.outs, rng).slice(0, 4);
  return ins.length === 5 && outs.length === 4 ? { t: 'hunt', words: shuffle([...ins.map((x) => ({ w: x.term, key: x.key })), ...outs.map((w) => ({ w, key: null }))], rng) } : null;
}
