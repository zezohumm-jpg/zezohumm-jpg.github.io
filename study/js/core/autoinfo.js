// Builds the ⓘ "extended explanation" for every block that has no hand-written one.
// Everything comes from the block itself (Arabic text, English layer, key terms): nothing is invented.
// Hand-written entries in lec.info always win. tests/info-coverage.test.js fails if any block is left without ⓘ.
const ARROW_AR = /\s*←\s*/;
const ARROW_EN = /\s*(?:←|→|->)\s*/;
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const clip = (s, n) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, '')}…`);

function pieces(text, ar) {
  const t = clean(text);
  const sentences = t.split(ar ? /(?<=[.؟!؛])\s+/ : /(?<=[.?!;])\s+/).map(clean).filter(Boolean);
  if (sentences.length > 1) return sentences;
  const parts = t.split(ar ? /،\s+|\s+\(\d\)\s+/ : /,\s+|\s+\(\d\)\s+/).map(clean).filter((x) => x.length > 8);
  return parts.length > 1 ? parts : [t];
}

function body(text, ar) {
  const ps = pieces(text, ar);
  const head = ar ? 'الفقرة نفسها على خطوات، بالترتيب:' : 'The same paragraph, step by step:';
  if (ps.length === 1) return `${head}\n\n${ps[0]}`;
  return `${head}\n\n${ps.map((p, i) => `${i + 1}) ${p}`).join('\n\n')}`;
}

function chain(ar, en) {
  const find = (t, re) => pieces(t, t === ar).map((s) => s.split(re).map(clean).filter(Boolean)).find((a) => a.length >= 3);
  const a = find(ar, ARROW_AR); const e = en && find(en, ARROW_EN);
  if (!a || !e || a.length !== e.length || a.length > 6) return null;
  return a.map((x, i) => [clip(x, 48), clip(e[i], 48)]);
}

export function autoInfoFor(block, enText) {
  const ar = clean(block.ar);
  const terms = clean(block.en).split(' · ').map(clean).filter(Boolean);
  const en = enText ? body(enText, false) : `The same paragraph, step by step:\n\n${terms.join(' · ') || clip(ar, 120)}`;
  let a;
  const ch = chain(ar, clean(enText));
  if (ch) a = { t: 'flow', n: ch, hi: 'all' };
  else if (terms.length >= 2) a = { t: 'flow', n: terms.slice(0, 6).map((t) => [clip(t, 40), clip(t, 40)]), hi: 'all' };
  else a = { t: 'tag', icon: 'i', tone: 'info', label: [clip(terms[0] || 'فكرة أساسية', 40), clip(terms[0] || 'Key idea', 40)] };
  return { ar: body(ar, true), en, a, auto: true };
}

// Fills lec.info for every block that lacks one. enMap is the lecture's English layer blocks ({'1.0': '...'}), if loaded.
export function withAutoInfo(lec, enMap) {
  const info = { ...(lec.info || {}) };
  for (const s of lec.stages) s.blocks.forEach((b, i) => {
    const k = `${s.n}.${i}`;
    if (!info[k]) info[k] = autoInfoFor(b, enMap && enMap[k]);
  });
  lec.info = info;
  return lec;
}
