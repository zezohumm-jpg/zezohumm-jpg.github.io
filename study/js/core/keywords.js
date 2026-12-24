// Finds the words worth colouring in an explanation: study-dictionary terms, and every English term written inside Arabic text.
// Everyday words stay plain, and an English name is coloured whole or not at all.
// Pure: gives back [start, end] ranges, so the page decides how to draw them.
const MARKS = '[\\u064B-\\u0652\\u0670]*';
const AR = /[؀-ۿ]/;
const LETTER = '[A-Za-z0-9\\u0621-\\u065F\\u0670-\\u06D3]';
const STOP = new Set(['مثال', 'أمثلة', 'ربط', 'مثلاً', 'مثلا', 'النتيجة', 'ملاحظة', 'يعني', 'منها', 'مثل', 'Example', 'Result', 'Note', 'Then', 'So', 'جيب']);
// Words that sit in the word lists but teach nothing when coloured (compared without harakat and without a leading ال).
const bare = (w) => w.replace(/[\u064B-\u0652\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/^ال(?=..)/, '').trim();
const PLAIN = new Set(['آليات الخمس', 'أبناء', 'أربعة أنظمة', 'إخوة مصابون', 'أطفال', 'إضافة', 'تبادل', 'تحديد', 'جيش دفاع', 'حرارة', 'خلوية', 'رأس السرير', 'سمة', 'عبور', 'عنده الصفة', 'عمودي', 'عظمي', 'فحوصات', 'فوضى جزئية', 'قابلة للإنقاذ', 'كل الأبناء', 'كل البنات', 'كل بنات', 'كل جيل', 'كمية خاطئة', 'متحرك', 'مظلل', 'ملايين القطع معا', 'من البلازما', 'من الخلايا', 'من خلايا', 'نسيج', 'نسيج تالف', 'نسيج سليم', 'بروتين', 'جين', 'جدار', 'كبد', 'كلى', 'نواة', 'أوعية', 'محفز', 'مستقبل', 'إصلاح', 'إصابة', 'نسخ', 'انتقال', 'أمثلته', 'أهداف المحاضرة', 'محاور المحاضرة', 'خلية', 'خلايا'].map(bare));
// English inside Arabic: these runs are not terms.
const EN_PLAIN = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'be', 'can', 'they', 'it', 'its', 'with', 'for', 'from', 'this', 'that', 'than', 'very', 'important', 'figure', 'example', 'note', 'summary', 'ans', 'claude', 'go', 'wait', 'rest', 'stop', 'normal', 'male', 'female', 'children', 'under', 'years', 'above', 'most', 'one', 'enough', 'wotf', 'what', 'which', 'kind', 'can', 'found', 'used', 'occur', 'through', 'case', 'based', 'learning']);
const UNIT = /^(?:n|mm|nm|um|cm|ml|dl|mg|g|kg|kb|mb|bp|h|hr|min|x|q|p|t|i|del|dup|ins|fs|ter|vs|etc)$/i;
const EN_TERM = /(?:\b[A-Z]\. ?)?[A-Za-z0-9\u0370-\u03FF]+(?:(?: |[-–'’]|::|\/(?! )|\.(?=[A-Za-z0-9]))[A-Za-z0-9\u0370-\u03FF]+)*(?:[+⁺²](?![A-Za-z0-9]))?/g;
function englishTerm(w) {
  if (!/[A-Za-z]{2}|[A-Za-z]\d|\d[A-Za-z]{2}/.test(w) || UNIT.test(w)) return false;
  const words = w.split(' ');
  if (words.length > 5) return false;
  if (words.every((x) => EN_PLAIN.has(x.toLowerCase()) || UNIT.test(x) || /^[\d.]+$/.test(x) || x.length < 2)) return false;
  // A phrase that starts or ends on a filler word is a piece of a sentence, not a name.
  return words.length === 1 || !['the', 'a', 'an', 'they', 'it', 'very', 'figure', 'what', 'which', 'most'].includes(words[0].toLowerCase());
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function pattern(term) {
  if (!AR.test(term)) return `${esc(term).replace(/ /g, '[ -]')}(?:es|s)?`;
  const word = (w) => {
    const bare = w.replace(/[ً-ْٰ]/g, '').replace(/^ال(?=..)/, '');
    return `(?:ال)?${[...bare].map((c) => (/[اأإآ]/.test(c) ? '[اأإآ]' : esc(c))).join(MARKS)}${MARKS}`;
  };
  return term.split(' ').map(word).join(' ');
}

export function makeFinder(dictionary) {
  const names = new Set(); const caps = [];
  for (const [a, b, , cat] of dictionary) {
    if (cat === 'word') continue;
    if (cat === 'abbr') { caps.push(a); continue; }
    for (const side of [a, b]) {
      for (const n of String(side || '').split(/[()/]/).map((x) => x.trim())) if (n.length >= 3 && !/^-|-$/.test(n) && !STOP.has(n.replace(/^ال/, '')) && !PLAIN.has(bare(n))) names.add(n);
    }
  }
  // Only the names whose first word is in the paragraph go into its pattern: thousands at once is slow on a phone.
  const plain = (t) => t.toLowerCase().replace(/[\u064B-\u0652\u0670]/g, '').replace(/[أإآ]/g, 'ا');
  const list = [...names].sort((x, y) => y.length - x.length).map((n) => ({ n, probe: plain(n).split(/[ -]/)[0].replace(/^ال(?=..)/, '') }));
  const done = new Map();
  return (text) => {
    if (done.has(text)) return done.get(text);
    const low = plain(text); const some = list.filter((x) => low.includes(x.probe));
    const re = some.length ? new RegExp(`(?<=(?<!${LETTER})(?:[وفبكل]{0,2}|لل))(?:${some.map((x) => `(${pattern(x.n)})`).join('|')})(?!${LETTER})`, 'gi') : null;
    const found = []; const seen = new Set();
    // In Arabic text the English terms are taken first, each one whole.
    if (AR.test(text)) {
      const en = new Set();
      for (const m of text.matchAll(EN_TERM)) {
        const w = m[0]; const key = w.toLowerCase();
        if (!englishTerm(w) || en.has(key)) continue;
        en.add(key); found.push([m.index, m.index + w.length]);
      }
    }
    for (const m of re ? text.matchAll(re) : []) {
      // An attached prefix (و، ب، لل) is only looked behind at, so the colour starts at the term itself.
      const start = m.index; const end = m.index + m[0].length; const key = m.indexOf(m[0], 1);
      if (seen.has(key) || (AR.test(text) && !AR.test(m[0])) || found.some(([a, b]) => start < b && end > a)) continue;
      seen.add(key); found.push([start, end]);
    }
    // Two-letter abbreviations (AD, AR) only count in capitals, as whole words.
    for (const c of caps) {
      const m = new RegExp(`(?<![A-Za-z0-9-])${esc(c)}(?![A-Za-z0-9-])`).exec(text);
      if (!AR.test(text) && m && !found.some(([a, b]) => m.index < b && m.index + c.length > a)) found.push([m.index, m.index + c.length]);
    }
    done.set(text, found.sort((x, y) => x[0] - y[0]));
    return found;
  };
}
