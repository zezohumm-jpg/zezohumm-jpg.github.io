// Finds the lists hiding inside a lecture sentence ("أنواعه ثلاثة: …، …، و…") so they can be drawn as a path or as cards.
// Presentation only: no word is added or dropped (tests/listify.test.js checks every lecture block). When in doubt the
// sentence stays a paragraph.
const CUE = /(اثنين|ثلاث|أربع|خمس|ست[ةه]?(?![ء-ي])|سبع|ثمان|تسع|عشر|أنواع|أسباب|أشكال|أنماط|مراحل|خطوات|آليات|تشمل|تضم|مكونات|مكوّنات|وظائف|أمثلة|علامات|خصائص|صفات|عوامل|مصائر|(?<![ء-ي])هي(?![ء-ي])|\b(two|three|four|five|six|seven|eight|types?|kinds?|causes?|includ\w*|stages?|steps?|functions?|features?|mechanisms?|patterns?|examples?|factors?|are|sequence|order)\b)/i;
const ORDERED = /(خطوات|مراحل|تسلسل|الترتيب|بالترتيب|(?<![ء-ي])آلية(?![ء-ي])|\b(steps?|stages?|sequence|order)\b)/i;
const CLAUSE = /^(و?(لكن|إلا|حيث|لأن|بينما|مما|هذا|هذه|هي |هو |إذا|عندما|لذلك)|(but|which|because|so|while|whereas|if|when)\b)/i;
const NUMBERS = [[/اثنين|اثنتين|\btwo\b/i, 2], [/ثلاث|\bthree\b/i, 3], [/أربع|\bfour\b/i, 4], [/خمس|\bfive\b/i, 5], [/(?<![ء-ي])و?ست[ةه]?(?![ء-ي])|\bsix\b/i, 6], [/سبع|\bseven\b/i, 7], [/ثمان|\beight\b/i, 8], [/تسع|\bnine\b/i, 9], [/عشر|\bten\b/i, 10]];
const stated = (lead) => NUMBERS.find(([re]) => re.test(lead))?.[1];
const WAW_WORD = /^و(جه|راث|ريد|ريدي|عاء|ظيف|ظائف|سط|رم|قت|ذم|زن|حدة|حدات|لاد|فاة|قاي|اسع|احد)/;

// Positions of `re` matches that are not inside brackets.
function outside(text, re) {
  const out = []; let depth = 0; let m; const all = new RegExp(`[()\\[\\]]|${re.source}`, 'g');
  while ((m = all.exec(text))) {
    if (m[0] === '(' || m[0] === '[') depth += 1;
    else if (m[0] === ')' || m[0] === ']') depth = Math.max(0, depth - 1);
    else if (!depth) out.push({ at: m.index, len: m[0].length });
  }
  return out;
}
function cut(text, marks) {
  const parts = []; let from = 0;
  for (const m of marks) { parts.push(text.slice(from, m.at)); from = m.at + m.len; }
  parts.push(text.slice(from)); return parts;
}
// Sentences: a stop followed by a space. Numbered markers "1)" are hidden first so their bracket does not count.
const MARK = /(?<=^|\s)\(?(\d{1,2})\)(?=\s)/g;
const mask = (s) => s.replace(MARK, (m) => '#'.repeat(m.length));
function sentences(text) {
  const marks = outside(mask(text), /(?<=[.!?؟])\s+(?!#)/);
  return cut(text, marks).filter((s) => s.trim());
}
const trimItem = (s) => s.trim().replace(/[\s،؛,;.]+$/, '').replace(/\s+(and|و)$/, '').trim();
const noWaw = (s) => (WAW_WORD.test(s) ? s : s.replace(/^و(?=\S)/, '').trim()).replace(/^and\s+/i, '');

function numbered(s) {
  const marks = []; let m; MARK.lastIndex = 0;
  // "(نمو 1)" is a bracket that ends in a number, not a marker.
  const open = (i) => { const b = mask(s.slice(0, i)); return b.split('(').length > b.split(')').length; };
  while ((m = MARK.exec(s))) if (Number(m[1]) === marks.length + 1 && !open(m.index)) marks.push({ at: m.index, len: m[0].length });
  if (marks.length < 2) return null;
  const [lead, ...rest] = cut(s, marks);
  const items = rest.map((x, i) => (i < rest.length - 1 ? trimItem(x.replace(/[،؛,;]\s*(و|and)\s*$/, '')) : trimItem(x)));
  return items.every(Boolean) ? { lead: lead.trim(), items, kind: ORDERED.test(lead) ? 'path' : 'cards' } : null;
}
function coloned(s) {
  const colon = outside(s, /:(?=\s)/)[0];
  if (!colon) return null;
  const lead = s.slice(0, colon.at + 1).trim(); const rest = s.slice(colon.at + 1).trim().replace(/\.$/, '');
  const arrows = outside(rest, /\s*[→←]\s*/);
  if (arrows.length >= 2) {
    const items = cut(rest, arrows).map(trimItem);
    return items.every((x) => x && x.length <= 90 && !outside(x, /[،؛;]/).length) ? { lead, items, kind: 'path' } : null;
  }
  if (!CUE.test(lead) || /بنظرة/.test(lead)) return null;
  // Semicolons, when present, are the real item borders (the items then keep their own commas).
  const semi = outside(rest, /[؛;]/);
  const items = cut(rest, semi.length ? semi : outside(rest, /،|,(?=\s)/)).map((x, i) => (i ? noWaw(trimItem(x)) : trimItem(x))).filter(Boolean);
  const want = stated(lead);
  if (items.length < (semi.length && want === 2 ? 2 : 3) || (want && want !== items.length)) return null;
  const cap = semi.length ? 260 : 130;
  if (items.some((x) => x.length > cap || CLAUSE.test(x) || /\s(يكون|تكون)\s/.test(x))) return null;
  if (!semi.length && (outside(items[0], /:/).length || items.reduce((n, x) => n + x.length, 0) / items.length > 70)) return null;
  return { lead, items, kind: ORDERED.test(lead) ? 'path' : 'cards' };
}

export function listify(text) {
  const str = String(text || '');
  const out = []; let prose = []; let found = false;
  const flush = () => { if (prose.length) out.push({ type: 'p', text: prose.join(' ').trim() }); prose = []; };
  for (const s of sentences(str)) {
    const list = numbered(s) || coloned(s);
    if (list) { flush(); out.push({ type: 'list', lead: list.lead, kind: list.kind, items: list.items }); found = true; } else prose.push(s);
  }
  flush();
  return found ? out : [{ type: 'p', text: str }];
}
