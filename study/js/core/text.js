// Lecture text is always shown whole. A line is never shortened with three dots: it reads as if it broke off.
const tidyRaw = (t) => String(t || '').replace(/\s+/g, ' ').trim();
export const tidy = (t) => tidyRaw(t).replace(/\s*[,،;؛]$/, '.');
// A line that only introduces a list ("…ما يلي:") brings what follows it.
export function whole(texts, i) {
  let out = tidy(texts[i]);
  for (let j = i + 1; /[:：]$/.test(out) && texts[j]; j += 1) out = `${out} ${tidy(texts[j])}`;
  return out.replace(/[:：]$/, '.');
}

// A sentence or clause ends here. A dot that belongs to "..." does not count.
const END = /(?<!\.)[.؟!؛](?!\.)(?=\s|$)/g;
const ends = (t) => [...t.matchAll(END)].map((m) => m.index + 1);

// Some sources (a textbook split by page) cut sentences between blocks. units() joins them and hands back whole sentences,
// each at least `min` letters long, with the page it starts on and the blocks it covers.
export function units(blocks, min = 120) {
  let all = ''; const at = [];
  for (const b of blocks) { const t = tidyRaw(b.text); if (!t) continue; if (all) all += ' '; at.push({ start: all.length, i: b.i, page: b.page }); all += t; }
  const blockAt = (pos) => at.filter((a) => a.start <= pos).pop();
  const out = []; let from = 0;
  for (const e of [...ends(all), all.length]) {
    if (e <= from || (e - from < min && e < all.length)) continue;
    const text = tidy(all.slice(from, e));
    if (text) { const a = blockAt(from + (all[from] === ' ' ? 1 : 0)); out.push({ text, page: a.page, from: a.i, to: blockAt(e - 1).i }); }
    from = e;
  }
  return out;
}

export function sentenceAround(all, part) {
  const i = all.indexOf(part);
  if (i === -1) return null;
  const marks = ends(all);
  const from = marks.filter((m) => m <= i).pop() || 0;
  const to = marks.find((m) => m >= i + part.length) || all.length;
  return all.slice(from, to).trim().replace(/[.؛]$/, '');
}
