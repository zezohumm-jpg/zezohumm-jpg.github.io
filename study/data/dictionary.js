// MORPH | Study Space's own study dictionary. Written for this app (not copied from any lecture or app): each entry is
// [term, other-language name, definition, category, optional definition in the other language]. Categories: path, inflam, gen, cycle, micro, histo, word (word parts).
export const DICT_CATEGORIES = [{"id":"study-skills","title_ar":"مهارات المذاكرة"}];
// What the dictionary page says about itself. Other sites replace this block together with DICTIONARY (see HANDOFF).
export const DICT_UI = { name_ar: 'القاموس', shop_ar: 'قاموس لمصطلحات محاضراتك بالإنجليزي والعربي، وتفتحه بضغطة وأنت تذاكر.', placeholder_ar: 'ابحث بالإنجليزي أو العربي', foot_ar: 'القاموس يغطي مصطلحات محاضراتك.', foot_link: null };
export const DICTIONARY = [["Active recall","الاسترجاع النشط","Trying to remember information before seeing the answer","study-skills"],["Spaced review","المراجعة المتباعدة","Revision spread over several days","study-skills"],["Cramming","الحشو","One long session just before the exam","study-skills"]];

// ---- search helper (pure, no DOM) ----
const norm = (s) => String(s).toLowerCase()
  .replace(/[ً-ْـ]/g, '')            // Arabic diacritics and tatweel
  .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
  .replace(/[^a-z0-9؀-ۿ\s]/g, ' ').replace(/\s+/g, ' ').trim();

// Search index (speed rule): every entry is normalised once, not on every keystroke. Cached per entries array.
const INDEX = new WeakMap();
function indexOf(entries) {
  let ix = INDEX.get(entries);
  if (!ix) { ix = { rows: entries.map((e) => ({ e, t: norm(e[0]), ar: norm(e[1]), d: norm(`${e[2]} ${e[4] || ''}`) })), sorted: null }; INDEX.set(entries, ix); }
  return ix;
}
export function searchDictionary(entries, query, { category = null, limit = 40 } = {}) {
  const q = norm(query || '');
  const ix = indexOf(entries);
  const pool = category ? ix.rows.filter((r) => r.e[3] === category) : ix.rows;
  if (!q) {
    if (!category) ix.sorted ||= pool.slice().sort((a, b) => a.e[0].localeCompare(b.e[0]));
    return (category ? pool.slice().sort((a, b) => a.e[0].localeCompare(b.e[0])) : ix.sorted).slice(0, limit).map((r) => r.e);
  }
  const scored = [];
  for (const r of pool) {
    const { t, ar, d } = r;
    let s = 0;
    if (t === q) s = 100; else if (t.startsWith(q)) s = 80; else if (t.split(' ').some((w) => w.startsWith(q))) s = 65;
    else if (t.includes(q)) s = 55; else if (ar === q) s = 90; else if (ar.startsWith(q)) s = 70; else if (ar.includes(q)) s = 45; else if (d.includes(q)) s = 20;
    if (s) scored.push([s, r.e]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1][0].localeCompare(b[1][0])).slice(0, limit).map((x) => x[1]);
}
