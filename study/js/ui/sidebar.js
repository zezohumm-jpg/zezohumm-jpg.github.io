import { h, clear } from './dom.js';
import { art, playerCard } from './menuart.js';
import { WORLDS, TOPICS, isStandalone } from '../../data/topics.js';
import { IS_OSPE } from '../core/appmode.js';
import { splitByFinal, finalRows } from '../core/examtopics.js';
import { cleanPrefs, orderList, moveTo, setOrder, isHidden, toggleHidden, toggleOpen, activeIds, filterMatch, NEWS, cleanSeen, unseenFor, unseenForWorld, markSeen, cleanRecent, pushRecent } from '../core/sidebar.js';
import { debounce } from '../../../shared/speed-kit.js';

// Side menu: quick access to every section, with the option to hide what you don't use.
// Wide screens show it beside the page; phones and tablets open the same menu as a sheet from the tab bar. Preferences live in this browser.
const KEY = 'mq_sidebar_v1';
const PAGES = [IS_OSPE ? ['page:ospe', 'ospe', 'محطات الأوسبي', '⚗'] : ['page:home', 'home', 'الرئيسية', '◐'], ['page:shop', 'shop', 'المتجر', '◈'], ['page:bag', 'bag', 'الحقيبة', '▣'], ['page:review', 'review', 'المراجعة', '✦'], ['page:more', 'more', 'الإعدادات', '≡']];
// Study tools, in the order a student uses them: the plan first, then studying, then review. Rarely used extras fold under one row.
const TOOLS = [['page:checklist', 'checklist', 'التشك ليست', '✅'], ['page:highyield', 'highyield', 'الهاي ييلد', '🔥'], ['page:primer', 'primer', 'التمهيد', '⟡'], ['page:slides', 'slides', 'مكتبة السلايدات', '🖼'], ['page:mistakes', 'mistakes', 'دفتر الأخطاء', '📓'], ['page:cards', 'cards', 'بطاقات المراجعة', '🗂'], ['page:starred', 'starred', 'منجّماتي', '⭐'], ['page:exam', 'exam', 'الاختبار التجريبي', '📝'], ['page:planner', 'planner', 'مخطط الاختبار', '📅'], ['page:modpath', 'modpath', 'مسار الموديولات', '◈'], ['page:achievements', 'achievements', 'الإنجازات', '🏆'], ['page:focus', 'focus', 'مؤقت التركيز', '⏱'], ['page:blurt', 'blurt', 'كاشف الفجوات', '🕳️']];
const EXTRA_TOOLS = new Set(['page:planner', 'page:shortfile', 'page:modpath', 'page:labs', 'page:achievements', 'page:focus', 'page:mnemo']);
let extrasOpen = false;

const OSPE_TOOLS = new Set(['highyield', 'blurt', 'starred', 'mistakes', 'cards', 'slides', 'focus']);
const TOOLS_HERE = IS_OSPE ? TOOLS.filter(([, r]) => OSPE_TOOLS.has(r)) : TOOLS;
let prefs = cleanPrefs(null);
try { prefs = cleanPrefs(JSON.parse(localStorage.getItem(KEY))); } catch { /* storage unavailable: defaults */ }
const SEEN_KEY = 'mq_newseen_v1';
let seen = [];
try { seen = cleanSeen(JSON.parse(localStorage.getItem(SEEN_KEY))); } catch { /* storage unavailable: nothing seen */ }
const saveSeen = () => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* ignore */ } };
// Small red number on an item: how many new things are waiting there. Hover shows what.
const badge = (list) => (list.length ? h('span', { class: 'sd-badge', title: list.map((n) => n.ar).join(' · '), 'aria-label': `${list.length} جديد` }, String(list.length)) : null);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* ignore */ } };

// Phone menu: places opened lately, and whether the menu button was ever used (it carries a dot until then).
const RECENT_KEY = 'mq_recent_v1'; const USED_KEY = 'mq_menu_used_v1';
let recent = []; let used = false;
try { recent = cleanRecent(JSON.parse(localStorage.getItem(RECENT_KEY))); used = localStorage.getItem(USED_KEY) === '1'; } catch { /* storage unavailable */ }
const keep_ = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const unseenAll = () => NEWS.filter((n) => !seen.includes(n.id));

// Subjects the student folded while viewing one of their lectures: stay folded (this visit only) instead of being forced open.
const shut = new Set();
let editing = false; let query = ''; let lastRoute = { name: 'home' };
const side = h('aside', { class: 'side', 'aria-label': 'قائمة الأقسام' });

function link(id, href, label, icon, act, extra = {}) {
  const hid = isHidden(prefs, id, extra.parent);
  const a = h('a', { href, class: 'sd-link' + (act.item === id ? ' on' : '') + (hid ? ' is-hidden' : ''), 'aria-current': act.item === id ? 'page' : null }, h('span', { class: 'sd-ico', 'aria-hidden': 'true', text: icon }), h('span', { class: 'sd-txt', text: label }), badge(unseenFor(seen, id)));
  if (!editing) return a;
  const eye = h('button', { type: 'button', class: 'sd-eye', 'aria-pressed': String(!hid), 'aria-label': hid ? `أظهر ${label}` : `أخفِ ${label}`, title: hid ? 'أظهر' : 'أخفِ', onclick: () => { prefs = toggleHidden(prefs, id); save(); paint(); } }, hid ? '🙈' : '👁');
  return h('div', { class: 'sd-row', 'data-id': id }, dragHandle(id, label, extra.group), a, eye);
}

// ---- reorder: drag the handle (works with a finger) or press the arrow keys on it. The order is saved the moment you let go. ----
function dragHandle(id, label, group) {
  if (!group) return null;
  return h('button', { type: 'button', class: 'sd-drag', 'aria-label': `حرّك ${label}: اسحب أو استعمل السهمين فوق وتحت`, title: 'اسحب لتغيير الترتيب',
    onpointerdown: (e) => startDrag(e, e.currentTarget.closest('[data-id]'), group),
    onkeydown: (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); nudge(id, group, e.key === 'ArrowUp' ? -1 : 1, e.currentTarget.closest('[data-id]').parentElement); } } }, '⠿');
}
function nudge(id, group, by, box) {
  const ids = [...box.querySelectorAll(':scope > [data-id]')].map((x) => x.dataset.id); const i = ids.indexOf(id); const to = i + by;
  if (i < 0 || to < 0 || to >= ids.length) return;
  prefs = setOrder(prefs, group, moveTo(ids, ids, id, to)); save(); paint();
  side.querySelector(`[data-id="${CSS.escape(id)}"] .sd-drag`)?.focus();
}
function startDrag(e, row, group) {
  if (!row || (e.button != null && e.button > 0)) return;
  e.preventDefault();
  const box = row.parentElement; const nav = side.querySelector('.sd-nav');
  row.classList.add('sd-dragging'); document.body.classList.add('sd-reordering');
  const kids = () => [...box.querySelectorAll(':scope > [data-id]')];
  const move = (ev) => {
    const after = kids().filter((x) => x !== row).find((x) => { const r = x.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; });
    if (after) { if (row.nextElementSibling !== after) box.insertBefore(row, after); } else if (kids().pop() !== row) box.append(row);
    const nb = nav.getBoundingClientRect(); // keep the list scrolling while the finger sits near an edge
    if (ev.clientY < nb.top + 36) nav.scrollTop -= 14; else if (ev.clientY > nb.bottom - 36) nav.scrollTop += 14;
  };
  const end = (ev) => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    document.body.classList.remove('sd-reordering'); row.classList.remove('sd-dragging');
    if (ev.type === 'pointercancel') { paint(); return; }
    prefs = setOrder(prefs, group, kids().map((x) => x.dataset.id)); save(); paint();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}

// The name, address and icon behind a menu id, for the "recently opened" shortcuts.
function entry(id) {
  const page = [...PAGES, ...TOOLS].find((x) => x[0] === id);
  if (page) return [`#${page[1]}`, page[2], page[3]];
  const [kind, key] = id.split(':');
  if (kind === 'world' && WORLDS[key]) return [`#world-${key}`, WORLDS[key].title_ar, WORLDS[key].icon];
  if (kind === 'topic' && TOPICS[key]) return [`#topic-${key}`, TOPICS[key].title_ar, WORLDS[TOPICS[key].world]?.icon || '•'];
  return null;
}

function recentRow(act) {
  if (query || editing) return null;
  const items = recent.filter((id) => id !== act.item && !isHidden(prefs, id) && entry(id)).slice(0, 4);
  if (!items.length) return null;
  return h('div', { class: 'sd-recent' }, h('b', { class: 'sd-sub', text: 'آخر ما فتحت' }), items.map((id) => link(id, ...entry(id), act)));
}

const repaintSearch = debounce(() => { const cur = side.querySelector('.sd-search'); const pos = cur ? cur.selectionStart : 0; paint(); const i = side.querySelector('.sd-search'); i.focus(); i.setSelectionRange(pos, pos); });   // paint once typing pauses (speed rule)
function paint() {
  // The list is rebuilt on every change; keep the scroll position so hiding an item does not jump back to the top.
  const keep = side.querySelector('.sd-nav')?.scrollTop || 0;
  const keepSide = side.scrollTop;
  const act = activeIds(lastRoute, TOPICS);
  const show = (id, parent, ...names) => (editing || !isHidden(prefs, id, parent)) && filterMatch(query, ...names);
  const sorted = (list, key) => { const by = Object.fromEntries(list.map((x) => [x[0], x])); return orderList(list.map((x) => x[0]), prefs.order[key]).map((id) => by[id]); };
  const pages = (list, key) => sorted(list, key).filter(([id, , label]) => show(id, null, label)).map(([id, r, label, ico]) => link(id, `#${r}`, label, ico, act, editing ? { group: key } : {}));

  const worlds = IS_OSPE ? [] : orderList(Object.keys(WORLDS).filter((w) => !isStandalone(w)).map((w) => `world:${w}`), prefs.order.worlds).map((x) => x.slice(6)).map((w) => {
    const W = WORLDS[w]; const wid = `world:${w}`;
    // Lectures on the official final checklist come first, in checklist order; the rest sit below, dimmed, under their own label.
    const base = splitByFinal(W.topics.filter((t) => TOPICS[t])).flat();
    const [examT, outT] = splitByFinal(orderList(base.map((t) => `topic:${t}`), prefs.order[`kids:${w}`]).map((x) => x.slice(6)).filter((t) => show(`topic:${t}`, wid, TOPICS[t].title_ar, TOPICS[t].title)));
    const topics = [...examT, ...outT];
    const selfMatch = filterMatch(query, W.title_ar);
    if (!editing && isHidden(prefs, wid)) return null;
    if (query && !selfMatch && !topics.length) return null;
    if (!editing && !topics.length && !selfMatch) return null;
    const open = !!query || (!shut.has(wid) && (prefs.open.includes(wid) || act.world === w));
    const head = h('div', { class: 'sd-whead' },
      h('button', { type: 'button', class: 'sd-caret', 'aria-expanded': String(open), 'aria-label': `${open ? 'اطوِ' : 'افتح'} ${W.title_ar}`, onclick: () => { const want = !open; if (want) { shut.delete(wid); if (!prefs.open.includes(wid)) prefs = toggleOpen(prefs, wid); } else { prefs = { ...prefs, open: prefs.open.filter((x) => x !== wid) }; if (act.world === w) shut.add(wid); } save(); paint(); } }, open ? '▾' : '◂'),
      editing ? dragHandle(wid, W.title_ar, 'worlds') : null,
      link(wid, `#world-${w}`, W.title_ar, W.icon, act),
      open ? null : badge(unseenForWorld(seen, w, W.topics)));
    const kid = (t, out) => { const el = link(`topic:${t}`, `#topic-${t}`, TOPICS[t].title_ar, out ? '○' : '•', act, { parent: wid, group: editing ? `kids:${w}` : null }); const a = el.matches('a') ? el : el.querySelector('a'); a.title = out ? 'ليست في التشك ليست الرسمية للفاينل (للاطلاع فقط)' : `في التشك ليست: ${finalRows(t).join(' + ')}`; if (out) el.classList.add('sd-out'); return el; };
    const kids = open ? h('div', { class: 'sd-kids' }, examT.map((t) => kid(t, false)), outT.length ? h('b', { class: 'sd-sub sd-outhead', text: 'خارج الفاينل' }) : null, outT.map((t) => kid(t, true))) : null;
    return h('div', { class: 'sd-world' + (isHidden(prefs, wid) ? ' is-hidden' : ''), style: { '--world': W.color }, 'data-id': wid }, head, kids);
  }).filter(Boolean);

  const pagesTop = pages(PAGES, 'pages');
  // Main tools stay in view; the extras sit under one "more tools" row (always shown while searching or customizing).
  const flat = !!query || editing || IS_OSPE;
  const toolList = sorted(TOOLS_HERE, 'tools').filter(([id, , label]) => show(id, null, label));
  const toolLink = ([id, r, label, ico]) => link(id, `#${r}`, label, ico, act, editing ? { group: 'tools' } : {});
  const mainT = toolList.filter(([id]) => flat || !EXTRA_TOOLS.has(id)); const extraT = flat ? [] : toolList.filter(([id]) => EXTRA_TOOLS.has(id));
  const extraOn = extrasOpen || extraT.some(([id]) => act.item === id);
  const toolRows = [...mainT.map(toolLink), ...(extraT.length ? [h('button', { type: 'button', class: 'sd-link sd-more', 'aria-expanded': String(extraOn), onclick: () => { extrasOpen = !extraOn; paint(); } }, h('span', { class: 'sd-ico', 'aria-hidden': 'true', text: extraOn ? '▾' : '◂' }), h('span', { class: 'sd-txt', text: `أدوات إضافية (${extraT.length})` })), ...(extraOn ? extraT.map(toolLink) : [])] : [])];
  const empty = !pagesTop.length && !worlds.length && !toolRows.length;
  // The two long lists (subjects, study tools) can swap places: arrows on their titles while customizing.
  const gOrder = orderList(['worlds', 'tools'], prefs.order.groups);
  const gHead = (key, text) => h('div', { class: 'sd-ghead' }, h('b', { class: 'sd-sub', text }),
    editing ? h('span', { class: 'sd-gmove' }, [['▲', -1, 'فوق'], ['▼', 1, 'تحت']].map(([g, by, w]) => h('button', { type: 'button', class: 'sd-eye', 'aria-label': `انقل ${text} ${w}`, disabled: gOrder.indexOf(key) + by < 0 || gOrder.indexOf(key) + by >= gOrder.length, onclick: () => { prefs = setOrder(prefs, 'groups', moveTo(gOrder, gOrder, key, gOrder.indexOf(key) + by)); save(); paint(); } }, g))) : null);
  const blocks = {
    worlds: worlds.length ? h('div', { class: 'sd-group', 'data-group': 'worlds' }, gHead('worlds', 'المواد'), worlds) : null,
    tools: toolRows.length ? h('div', { class: 'sd-group sd-tools', 'data-group': 'tools' }, gHead('tools', 'أدوات الدراسة'), toolRows) : null };
  side.classList.toggle('is-filtering', !!query || editing);
  clear(side).append(
    h('div', { class: 'sd-grab', 'aria-hidden': 'true' }),
    h('div', { class: 'sd-top' },
      h('b', { class: 'sd-title', text: 'الأقسام' }),
      h('button', { type: 'button', class: 'btn ghost sd-edit' + (editing ? ' on' : ''), 'aria-pressed': String(editing), onclick: () => { editing = !editing; paint(); } }, editing ? 'تم' : 'تخصيص'),
      h('a', { class: 'sd-gear', href: '#more', 'aria-label': 'الإعدادات', title: 'الإعدادات' }, art('gear')),
      h('button', { type: 'button', class: 'sd-close', 'aria-label': 'إغلاق', onclick: () => closeMenu() }, art('close'))),
    h('input', { type: 'search', class: 'sd-search', placeholder: 'ابحث عن قسم', 'aria-label': 'ابحث في الأقسام', value: query, oninput: (e) => { query = e.target.value; repaintSearch(); } }),
    editing ? h('p', { class: 'sd-help', text: 'اضغط العين لإخفاء قسم أو إظهاره. اسحب ⠿ لترتيب الأقسام بالشكل اللي يناسبك (أو السهمين فوق وتحت من الكيبورد)، والترتيب يتحفظ لحاله. كل هذا من هذي القائمة فقط وما يحذف أي شيء.' }) : null,
    h('nav', { class: 'sd-nav' },
      query || editing ? null : playerCard(),
      recentRow(act),
      h('div', { class: 'sd-group sd-pages' }, pagesTop),
      ...gOrder.map((k) => blocks[k]),
      empty ? h('p', { class: 'sd-empty', text: query ? 'ما لقيت قسم بهذا الاسم.' : 'كل الأقسام مخفية. اضغط «تخصيص» وأظهر ما تحتاجه.' }) : null),
    h('div', { class: 'sd-foot' },
      h('button', { type: 'button', class: 'btn ghost', onclick: () => { prefs = { ...prefs, collapsed: true }; save(); apply(); } }, 'إخفاء القائمة')));
  const nav = side.querySelector('.sd-nav'); if (nav) nav.scrollTop = keep;
  side.scrollTop = keepSide;
}

const opener = h('button', { type: 'button', class: 'sd-open', 'aria-label': 'أظهر قائمة الأقسام', onclick: () => { prefs = { ...prefs, collapsed: false }; save(); apply(); } }, '☰ الأقسام');
const paintOpener = () => { opener.querySelector('.sd-badge')?.remove(); const n = NEWS.filter((x) => !seen.includes(x.id)); const b = badge(n); if (b) opener.append(b); };
function apply() { document.body.classList.toggle('side-off', prefs.collapsed); paintOpener(); }

// ---- phone and tablet: the menu as a sheet ----
const veil = h('div', { class: 'sd-veil', onclick: () => closeMenu() });
const wide = matchMedia('(min-width: 1100px)');
const behind = () => [document.querySelector('.app'), document.querySelector('.dict-fab'), document.querySelector('.lang-fab')].filter(Boolean);
let cameFrom = null;
let timers = [];
const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };
const calm = () => { const m = document.documentElement.dataset.motion; return m === 'off' || (m !== 'on' && matchMedia('(prefers-reduced-motion: reduce)').matches); };
export const isMenuOpen = () => side.classList.contains('sheet-open') && !side.classList.contains('closing');
// Gone for good: called after the slide-down, or at once when there is nothing to animate.
function dropSheet() {
  stopTimers();
  document.body.classList.remove('menu-open', 'menu-closing');
  side.classList.remove('sheet-open', 'closing', 'entering'); side.style.transform = '';
  side.removeAttribute('role'); side.removeAttribute('aria-modal'); side.setAttribute('aria-label', 'قائمة الأقسام');
}
// Pull the handle or the title downwards to close.
function swipeToClose() {
  let from = null;
  side.addEventListener('pointerdown', (e) => { if (isMenuOpen() && e.target.closest('.sd-grab, .sd-top') && !e.target.closest('a, button')) { from = e.clientY; side.setPointerCapture(e.pointerId); } });
  side.addEventListener('pointermove', (e) => { if (from != null) side.style.transform = `translateY(${Math.max(0, e.clientY - from)}px)`; });
  const end = (e) => { if (from == null) return; const d = e.clientY - from; from = null; if (d > 90) closeMenu(); else side.style.transform = ''; };
  side.addEventListener('pointerup', end); side.addEventListener('pointercancel', end);
}
export function openMenu() {
  if (wide.matches || isMenuOpen()) return;
  dropSheet(); // a sheet still sliding away
  cameFrom = document.activeElement;
  used = true; keep_(USED_KEY, '1'); document.querySelector('.tab-menu')?.classList.remove('fresh');
  query = ''; editing = false; paint();
  side.classList.add('sheet-open'); side.setAttribute('role', 'dialog'); side.setAttribute('aria-modal', 'true'); side.setAttribute('aria-label', 'أقسام الموقع');
  document.body.classList.add('menu-open');
  side.classList.add('entering');
  side.querySelectorAll('.sd-hero, .sd-recent, .sd-tools a, .sd-world').forEach((el) => el.style.setProperty('--i', String(el.matches('.sd-hero') ? 0 : el.matches('.sd-recent') ? 1 : [...el.parentElement.children].indexOf(el) + 1)));
  timers.push(setTimeout(() => side.classList.remove('entering'), 1100));
  behind().forEach((el) => { el.inert = true; });
  side.scrollTop = 0; side.querySelector('.sd-nav').scrollTop = 0;
  side.querySelector('.sd-close').focus({ preventScroll: true }); // not the search box: that would pop the keyboard over the list
}
export function closeMenu({ now = false } = {}) {
  if (!isMenuOpen()) return;
  behind().forEach((el) => { el.inert = false; });
  stopTimers(); side.classList.remove('entering');
  if (now === true || calm()) dropSheet();
  else { side.classList.add('closing'); document.body.classList.add('menu-closing'); timers.push(setTimeout(dropSheet, 230)); }
  if (cameFrom?.isConnected) cameFrom.focus({ preventScroll: true });
}
// The "Sections" button for the bottom tab bar, with the same "what's new" counter as the side menu.
export function menuTab(on = false) {
  return h('button', { type: 'button', class: 'tab-i tab-menu' + (on ? ' on' : '') + (used ? '' : ' fresh'), 'aria-haspopup': 'dialog', title: 'افتح قائمة كل الأقسام', onclick: openMenu },
    h('span', { class: 'orb' }, art('compass')), h('span', { text: 'استكشف' }), badge(unseenAll()));
}

export function mountSidebar(parent) {
  parent.append(veil, side, opener); apply(); paint();
  // Any link closes the sheet, including the page you are already on (no route change fires for that one).
  side.addEventListener('click', (e) => { if (e.target.closest('a[href]')) closeMenu(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  addEventListener('hashchange', () => closeMenu());
  wide.addEventListener('change', () => { closeMenu({ now: true }); dropSheet(); });
  swipeToClose();
}
export function updateSidebar(route) { const cur = activeIds(route, TOPICS).item; if (cur && NEWS.some((n) => n.item === cur && !seen.includes(n.id))) { seen = markSeen(seen, cur); saveSeen(); } if (activeIds(route, TOPICS).world !== activeIds(lastRoute, TOPICS).world) shut.clear(); lastRoute = route; recent = pushRecent(recent, cur); keep_(RECENT_KEY, JSON.stringify(recent)); paint(); paintOpener(); }
