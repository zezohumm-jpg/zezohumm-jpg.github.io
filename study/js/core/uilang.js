// Interface translation. Pure: no DOM. The app's text is written in Arabic; this maps it to English
// using a table of [arabic, english] pairs. "{}" in a key marks a value filled in at runtime
// (a number, a title, ...) and is carried over; in the English text use {} in the same order or {1} {2}.
const AR = /[؀-ۿ]/;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const hasArabic = (s) => AR.test(s);

export function createTranslator(pairs) {
  const exact = new Map();
  const pats = [];
  for (const [ar0, en0] of pairs) {
    const ar = ar0.trim(); const en = en0.trim();   // surrounding spaces belong to the sentence, not the table: they are carried over from the text
    if (!ar) continue;
    if (!ar.includes('{}')) { exact.set(ar, en); continue; }
    const parts = ar.split('{}');
    const body = parts.map(esc);
    pats.push({ re: new RegExp(`^${body.join('([\\s\\S]*?)')}$`), reG: new RegExp(`^${body.join('([\\s\\S]*)')}$`), en, weight: parts.join('').length });
  }
  pats.sort((a, b) => b.weight - a.weight);          // the most specific pattern wins
  const cache = new Map();
  const names = new Set();   // learners' own names: carried over as written, in any script
  const foreign = (g) => AR.test(g) && !names.has(g);

  const fill = (en, groups) => {
    let i = 0;
    // The default learner name "ضيف" is a word, not a name: it reads "Guest" in English.
    return en.replace(/\{(\d*)\}/g, (_, n) => { const g = (n ? groups[Number(n) - 1] : groups[i++]) ?? ''; return g === 'ضيف' ? 'Guest' : g; });
  };

  function trCore(s) {
    if (typeof s !== 'string' || !AR.test(s)) return s;
    // A bare number with the Arabic percent sign ("40٪") becomes "40%" in English.
    if (/^[\s\d.,()+\u2212-]*\u066A[\s\d.,()]*$/.test(s)) return s.replace(/\u066A/g, '%');
    if (cache.has(s)) return cache.get(s);
    let out = s;
    if (exact.has(s)) out = exact.get(s);
    else {
      const core = s.trim();
      const lead = s.slice(0, s.length - s.trimStart().length);
      const trail = s.slice(s.trimEnd().length);
      if (core && exact.has(core)) out = lead + exact.get(core) + trail;
      else {
        for (const p of pats) {
          // Lazy groups first; if a captured piece is not translatable (a title that itself contains the separator),
          // retry with greedy groups, which splits at the last separator instead of the first.
          let m = core.match(p.re);
          if (m && m.slice(1).some((g) => foreign(g) && trCore(g) === g)) m = core.match(p.reG) || m;
          if (!m) continue;
          // Every captured value must be plain (a number, a code) or itself translatable. A group that is
          // untranslated Arabic means this was lecture text that only looks like the pattern, so leave it alone.
          const groups = m.slice(1).map((g) => (foreign(g) ? trCore(g) : g));
          if (groups.some((g, i) => AR.test(g) && !names.has(m[i + 1]))) continue;
          out = lead + fill(p.en, groups) + trail;
          break;
        }
      }
    }
    // Text wrapped in marker symbols ("⚡ title", "title ⚡", "⭐ text ⭐", "← title"): translate the text inside as a whole,
    // so a title that contains ": " or " · " is not split into pieces first.
    if (out === s) {
      const m = s.match(/^(\s*(?:[⚡⭐✅←] ?)*)([\s\S]*?)((?: ?[⚡⭐✅])*\s*)$/);
      if (m && (m[1] || m[3]) && m[2] && AR.test(m[2])) {
        for (const [lead, body, trail] of [[m[1], m[2] + m[3], ''], [m[1], m[2], m[3]]]) {
          if (!lead && !trail) continue;                       // nothing was peeled: no progress, avoid recursion
          if (body === s.trim()) continue;
          const inner = trCore(body);
          if (!AR.test(inner)) { out = lead + inner + trail; break; }
        }
      }
    }
    // Compound text such as "title · doctor" or "title: detail": translate each piece, only if every piece translates.
    // The coarse separator " · " is tried before the finer ones, so a piece that itself contains ": " stays whole.
    if (out === s) {
      for (const sep of [/( · )/, /(← |: |، | ⚡| ⭐| ✅)/]) {
        const parts = s.trim().split(sep);
        if (parts.length < 2) continue;
        const done = parts.map((x, i) => (i % 2 === 1 || !AR.test(x) ? x : trCore(x)));
        const joined = done.join('');
        if (!AR.test(joined)) { out = s.slice(0, s.length - s.trimStart().length) + joined + s.slice(s.trimEnd().length); break; }
      }
    }
    // Last resort for text a lab or a note builds from several translatable parts ("A: B: C. D: E"): split at one separator,
    // translate both halves as wholes (each may split again), and accept the first split where nothing stays Arabic.
    if (out === s) {
      const t = s.trim();
      const lead = s.slice(0, s.length - s.trimStart().length);
      const trail = s.slice(s.trimEnd().length);
      if (t.endsWith('.') && t.length > 2) {                 // a sentence whose table entry is written without the full stop
        const x = trCore(t.slice(0, -1));
        if (!AR.test(x)) out = lead + x + '.' + trail;
      }
      if (out === s) outer: for (const sep of [' · ', '. ', '← ', ': ', '، ', ' + ']) {
        for (let i = t.indexOf(sep); i > 0; i = t.indexOf(sep, i + 1)) {
          const L = t.slice(0, i); const R = t.slice(i + sep.length);
          if (!R.trim()) continue;
          const b = AR.test(R) ? trCore(R) : R;
          // "first sentence. second sentence": the table may hold the first one with or without its full stop
          const heads = sep === '. ' ? [[L + '.', ' '], [L, '. ']] : [[L, sep === '، ' ? ', ' : sep]];
          for (const [h, glue] of heads) {
            const a = AR.test(h) ? trCore(h) : h;
            if (!AR.test(a + b)) { out = lead + a + glue + b + trail; break outer; }
          }
        }
      }
    }
    cache.set(s, out);
    return out;
  }
  // Text may carry invisible direction marks (see isolateBidi in ui/dom.js); look it up without them, and give the
  // original (marks kept) back when nothing translates.
  const MARKS = /[\u2066\u2069\u200A]/g;
  const translate = (s) => {
    if (typeof s !== 'string' || !MARKS.test(s)) { MARKS.lastIndex = 0; return trCore(s); }
    MARKS.lastIndex = 0;
    const clean = s.replace(MARKS, '');
    const out = trCore(clean);
    return out === clean ? s : out;
  };
  translate.keepName = (name) => { const n = String(name || '').trim(); if (n && !names.has(n)) { names.add(n); cache.clear(); } };
  return translate;
}

// Pairs that come straight from the data (topic and checklist titles already have English names).
export function autoPairs({ topics, checklist }) {
  const out = [];
  for (const t of Object.values(topics)) if (t.title_ar && t.title) out.push([t.title_ar, t.title]);
  for (const g of checklist) for (const i of g.items) if (i.title_ar && i.title) out.push([i.title_ar, i.title]);
  return out;
}
