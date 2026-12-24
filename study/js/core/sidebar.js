// Side menu preferences. Pure logic, no DOM. Ids look like "page:shop", "world:pathology", "topic:cell-injury".
// Hiding a world also hides its topics; the menu only ever hides entries, it never deletes anything.
// order: the student's own order, saved per list ("pages", "worlds", "tools", "groups", "kids:<world>"). Ids missing from a saved order keep their default place at the end.
export const freshPrefs = () => ({ hidden: [], open: [], collapsed: false, order: {} });

export function cleanPrefs(raw) {
  const p = freshPrefs();
  if (!raw || typeof raw !== 'object') return p;
  const strs = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string'))] : []);
  const order = {};
  if (raw.order && typeof raw.order === 'object') for (const [k, v] of Object.entries(raw.order)) if (/^[a-z]+(:[a-z0-9-]+)?$/.test(k)) order[k] = strs(v);
  return { hidden: strs(raw.hidden), open: strs(raw.open), collapsed: raw.collapsed === true, order };
}

// Put ids in the saved order; ids the order does not know stay in their default order after it, ids it lists that no longer exist are dropped.
export function orderList(ids, saved) {
  const have = new Set(ids); const first = (Array.isArray(saved) ? saved : []).filter((x, i, a) => have.has(x) && a.indexOf(x) === i);
  const seen = new Set(first);
  return [...first, ...ids.filter((x) => !seen.has(x))];
}
// Move one id to a new place (index in the list as currently shown) and return the full order to save.
export function moveTo(ids, saved, id, index) {
  const cur = orderList(ids, saved).filter((x) => x !== id);
  if (!ids.includes(id)) return cur;
  cur.splice(Math.max(0, Math.min(cur.length, index)), 0, id);
  return cur;
}
export const setOrder = (prefs, key, list) => ({ ...prefs, order: { ...prefs.order, [key]: [...list] } });

export const isHidden = (prefs, id, parentId = null) => prefs.hidden.includes(id) || (parentId != null && prefs.hidden.includes(parentId));

export function toggleHidden(prefs, id) {
  const hidden = prefs.hidden.includes(id) ? prefs.hidden.filter((x) => x !== id) : [...prefs.hidden, id];
  return { ...prefs, hidden };
}
export function toggleOpen(prefs, id) {
  return { ...prefs, open: prefs.open.includes(id) ? prefs.open.filter((x) => x !== id) : [...prefs.open, id] };
}

// Which sidebar entry matches the current route, so it can be highlighted and its world opened.
export function activeIds(route, topics) {
  const ospe = (w) => w === 'ospe'; // the practical (OSPE) section has its own menu entry, not a subject
  if (route.name === 'world' && ospe(route.id)) return { item: 'page:ospe', world: null };
  if (route.name === 'topic' && ospe(topics[route.id]?.world)) return { item: 'page:ospe', world: null };
  if (route.name === 'lecture') { const k = Object.keys(topics).find((x) => topics[x].lecture === route.id); if (k && ospe(topics[k].world)) return { item: 'page:ospe', world: null }; }
  if (route.name === 'world') return { item: `world:${route.id}`, world: route.id };
  if (route.name === 'topic') return { item: `topic:${route.id}`, world: topics[route.id]?.world || null };
  if (route.name === 'lecture') {
    const t = Object.keys(topics).find((k) => topics[k].lecture === route.id);
    return t ? { item: `topic:${t}`, world: topics[t].world } : { item: null, world: null };
  }
  return { item: `page:${route.name}`, world: null };
}

// Case-insensitive filter over Arabic and English names; a world stays if it or any topic matches.
export function filterMatch(query, ...names) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  return names.some((n) => String(n || '').toLowerCase().includes(q));
}

// "What's new" markers. Each entry belongs to one sidebar item (a page, a subject or a topic). A number appears on that
// item until the student opens it; add an entry whenever a feature or lecture is added. Seen ids live in this browser.
export const NEWS = [
  { id: 'primer-1', item: 'page:primer', ar: 'جديد: التمهيد، صفحة قبل كل محاضرة فيها الصورة الكبيرة وخطة جلسات، وترتيب الأقسام بالسحب' },
  { id: 'modpath-1', item: 'page:modpath', ar: 'جديد: مسار الموديولات، ولكل محاضرة «مقاطع الموضوع»' },
  { id: 'tahdeed-1', item: 'page:tahdeed', ar: 'جديد: التحديد، ملفات تحديد كل المحاضرات حسب المادة' },
  { id: 'short-file', item: 'page:shortfile', ar: 'ملف الشورت للفاينل' },
  { id: 'starred-boxes', item: 'page:starred', ar: 'جديد: نجّم صندوق الشرح وارجع له من «الشروحات»' },
  { id: 'slide-library', item: 'page:slides', ar: 'مكتبة جديدة: سلايدات كل المحاضرات مع تكبير وتنقّل' },
  { id: 'labs-hub', item: 'page:labs', ar: 'صفحة جديدة تجمع كل المعامل حسب المادة' },
  { id: 'trophies', item: 'page:achievements', ar: 'إنجازات جديدة بأربعة مستويات وإشعار جانبي' },
  { id: 'cards-export', item: 'page:cards', ar: 'تصدير البطاقات لـAnki وQuizlet' },
  { id: 'ck-sync', item: 'page:checklist', ar: 'تتزامن الآن مع علامة ✓ في كل موضوع' },
  { id: 'info-antimicrobial', item: 'topic:antimicrobial-therapy', ar: 'زر ⓘ في كل فقرة: شرح موسّع مع أنيميشن' },
];
export const cleanSeen = (raw) => (Array.isArray(raw) ? [...new Set(raw.filter((x) => typeof x === 'string'))] : []);
export const unseenFor = (seen, item, news = NEWS) => news.filter((n) => n.item === item && !seen.includes(n.id));
// A subject also counts what is new in its topics.
export const unseenForWorld = (seen, worldId, topicIds, news = NEWS) => news.filter((n) => !seen.includes(n.id) && (n.item === `world:${worldId}` || topicIds.some((t) => n.item === `topic:${t}`)));
export const markSeen = (seen, item, news = NEWS) => cleanSeen([...seen, ...news.filter((n) => n.item === item).map((n) => n.id)]);

// Last places opened (shown in the phone menu). Home is always one tap away, so it is not listed.
// Five are kept: the menu shows four, leaving out the page you are on.
export const cleanRecent = (raw) => cleanSeen(raw).slice(0, 5);
export const pushRecent = (list, id) => (!id || id === 'page:home' ? list : cleanRecent([id, ...list.filter((x) => x !== id)]));

// Progress inside the current level, for the phone menu header. Level L starts at 50·(L−1)² XP (the inverse of levelForXp).
export function levelSpan(xp, level) {
  const lo = 50 * (level - 1) ** 2; const hi = 50 * level ** 2;
  return { part: Math.max(0, (xp - lo) / (hi - lo)), left: hi - xp };
}
