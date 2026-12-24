import { h, clear } from './dom.js';
import { watchSave } from '/shared/save-watch.js';
import { progress, loadSettings, saveSettings, getAllReady, getStudyLectures, getLecture, loadBank, bankFor } from './state.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { renderWorld } from './world.js';
import { renderTopic } from './topic.js';
import { applyTheme, worldOfRoute } from './theme.js';
import { REGISTRY } from '../../data/registry.js';
import { parseRoute } from './router.js';
import { READY_IDS } from '../../data/registry.js';
import { renderHud } from './hud.js';
import { renderHome } from './home.js';
import { renderLecture } from './lecture.js';
import { renderShop, renderBag } from './shop.js';
import { renderReview } from './review.js';
import { renderMore } from './more.js';
import { renderStarred } from './starred.js';
import { takeJump } from './starx.js';
import { renderMistakes } from './mistakes.js';
import { renderCards } from './cards.js';
import { renderFocus } from './focus.js';
import { renderShortFile } from './shortfile.js';
import { renderHighYield } from './highyield.js';
import { renderDictionary, mountDictionaryDock } from './dictionary.js';
import { mountSidebar, updateSidebar, menuTab } from './sidebar.js';
import { renderSlideLibrary } from './slides.js';
import { renderTahdeed } from './tahdeed.js';
import { renderModulePath } from './modpath.js';
import { renderPrimer, renderPrimerIndex } from './primer.js';
import { renderOspe } from './ospe.js';
import { IS_OSPE } from '../core/appmode.js';
import { setUiLang, startUiLang, getUiLang } from './uilang.js';
import { createKeeper } from '../core/keepview.js';
import { audio } from './audio.js';
import { startSync } from './sync.js';
import { startQFlags } from './qflags.js';
import { startAccess, refreshMine, recheckAccess, access } from './sync.js';
import { ensureName, fillName } from './sync.js';
import { SHOP } from '../../data/shop.js';
import { toast, announceAchievements, giftArrived } from './celebrate.js';
import { evaluateAchievements } from '../core/achievements.js';
import { renderLabsHub } from './lab.js';
import { renderMnemoTrainer, renderPlanner, renderMockExam } from './studytools.js';
import { renderGapFinder } from './gapfinder.js';
import { skeleton } from '../../../shared/speed-kit.js';

const saved = loadSettings();
audio.load(saved);
const settings = {
  theme: ['focus', 'ocean', 'forest', 'ember', 'royal', 'neon'].includes(saved.theme) ? saved.theme : 'default',
  setTheme(t) { this.theme = t; document.documentElement.dataset.theme = t; this.save(); render({ keepScroll: true }); },
  setLang(l) { setUiLang(l); render({ keepScroll: true }); },
  save() { saveSettings({ sound: audio.enabled, soundChosen: audio.chosen, volume: audio.volume, theme: this.theme }); },
};
document.documentElement.dataset.theme = settings.theme;

const KNOWN = { worlds: Object.keys(WORLDS), topics: Object.keys(TOPICS) };
const TABS = [IS_OSPE ? ['ospe', 'الأوسبي', '⚗'] : ['home', 'الرئيسية', '◐'], ['shop', 'المتجر', '◈'], ['bag', 'الحقيبة', '▣'], ['review', 'المراجعة', '✦'], ['more', 'الإعدادات', '≡']];
const main = h('main', { class: 'view', id: 'main', tabindex: '-1' });
const tabbar = h('nav', { class: 'tabbar', 'aria-label': 'التنقل' });

function paintTabs(route) {
  const active = IS_OSPE && ['lecture', 'world', 'topic', 'ospe', 'home'].includes(route.name) ? 'ospe' : ['lecture', 'world', 'topic', 'starred', 'checklist', 'achievements', 'labs', 'shortfile', 'highyield'].includes(route.name) ? 'home' : ['mistakes', 'cards', 'focus', 'dictionary', 'mnemo', 'blurt', 'planner', 'exam', 'slides', 'tahdeed', 'modpath'].includes(route.name) ? 'bag' : route.name;
  // Settings lives inside the compass menu; the compass sits in the middle, under the thumb.
  const tabs = TABS.filter(([k]) => k !== 'more').map(([k, label, ico]) => h('a', { href: `#${k}`, class: 'tab-i' + (active === k ? ' on' : ''), 'aria-current': active === k ? 'page' : null }, h('span', { class: 'ti', 'aria-hidden': 'true', text: ico }), h('span', { text: label })));
  tabs.splice(2, 0, menuTab(active === 'more'));
  clear(tabbar).append(...tabs);
}

let token = 0;
// Leaving a page with work in progress keeps it; coming back shows it as it was (see core/keepview.js).
const keeper = createKeeper();
let shown = null;
async function render({ keepScroll = false } = {}) {
  const keepY = keepScroll ? window.scrollY : 0, keepH = keepScroll ? main.offsetHeight : 0; // settings changes must not move the page
  const route = parseRoute(location.hash, READY_IDS, KNOWN);
  // Two parallel apps: MORPH | Study Space has no OSPE page (it lives at /ospe/), and /ospe/ opens on its own stations.
  if (!IS_OSPE && (route.name === 'ospe' || (route.name === 'world' && route.id === 'ospe'))) { location.replace('/ospe/'); return; }
  if (IS_OSPE && ['home', 'checklist', 'achievements', 'world'].includes(route.name)) { location.replace('#ospe'); return; }
  const my = ++token;
  // Catch-up: trophies earned before this check existed (or by an action that skipped it) are granted now.
  announceAchievements(evaluateAchievements(progress));
  updateSidebar(route);
  paintTabs(route);
  applyTheme(worldOfRoute(route, REGISTRY, TOPICS), { focus: settings.theme !== 'default' });
  if (shown) { keeper.leave(shown.hash, shown.node, shown.name, window.scrollY, shown.lang); shown = null; }
  const hash = location.hash || '#home';
  const name = route.name === 'lecture' && (route.stage || route.tab) ? 'lecture-at' : route.name;
  const jumpTo = takeJump();
  const kept = jumpTo ? null : keeper.take(hash, getUiLang());
  if (kept) {
    clear(main).append(kept.node);
    kept.node.querySelectorAll('[data-sync]').forEach((el) => el.sync?.()); // stars may have changed elsewhere
    shown = { hash, node: kept.node, name, lang: kept.lang };
    main.style.minHeight = '';
    window.scrollTo(0, keepScroll ? keepY : kept.y);
    return;
  }
  if (keepScroll) main.style.minHeight = keepH + 'px';
  clear(main).append(skeleton());
  let view;
  try {
    if (route.name === 'lecture') {
      const lec = await getLecture(route.id, { slides: false });   // slide pictures fill in after the page opens (lecture.js slideThumb)
      view = renderLecture(lec, { progress, stage: route.stage, tab: route.tab, anchor: jumpTo });
    } else if (route.name === 'world' && route.id !== 'ospe') view = renderWorld(route.id, await loadBank(), progress);
    else if (route.name === 'topic') {
      const te = TOPICS[route.id].lecture && REGISTRY.find((l) => l.id === TOPICS[route.id].lecture && l.ready);
      view = renderTopic(route.id, await bankFor(route.id), progress, () => render(), te ? await getLecture(te.id) : null);
    } else if (route.name === 'home' || route.name === 'checklist' || route.name === 'achievements') view = renderHome(await getStudyLectures(), progress, await loadBank(), () => render());
    else if (route.name === 'starred') view = renderStarred(await getAllReady(), await loadBank(), progress);
    else if (route.name === 'mistakes') view = renderMistakes(await getAllReady(), await loadBank(), progress);
    else if (route.name === 'cards') view = renderCards(await getAllReady(), await loadBank(), progress);
    else if (route.name === 'labs') view = renderLabsHub();
    else if (route.name === 'slides') view = await renderSlideLibrary(route.id);
    else if (route.name === 'shortfile') view = renderShortFile();
    else if (route.name === 'highyield') view = renderHighYield();
    else if (route.name === 'tahdeed') view = renderTahdeed(route.id);
    else if (route.name === 'modpath') view = renderModulePath();
    else if (route.name === 'ospe' || (route.name === 'world' && route.id === 'ospe')) view = await renderOspe();
    else if (route.name === 'primer') view = route.id ? await renderPrimer(route.id) : await renderPrimerIndex();
    else if (route.name === 'focus') view = renderFocus(progress);
    else if (route.name === 'dictionary') view = renderDictionary(progress);
    else if (route.name === 'mnemo') view = await renderMnemoTrainer(progress);
    else if (route.name === 'blurt') view = await renderGapFinder(progress);
    else if (route.name === 'planner') view = await renderPlanner(progress);
    else if (route.name === 'exam') view = await renderMockExam(progress);
    else if (route.name === 'shop') view = renderShop(progress);
    else if (route.name === 'bag') view = renderBag(progress, settings);
    else if (route.name === 'review') view = renderReview(await getStudyLectures(), progress);
    else view = renderMore(progress, settings);
  } catch (e) {
    view = h('div', { class: 'err' }, h('h2', { text: 'ما قدرنا نفتح هالصفحة' }), h('p', { text: 'جرّب ترجع للرئيسية. تقدمك محفوظ ولم يتأثر.' }), h('a', { class: 'btn primary', href: '#home' }, 'الرئيسية'));
    console.error(e);
  }
  if (my !== token) return; // a newer navigation won
  clear(main).append(view);
  shown = { hash, node: view, name, lang: getUiLang() };
  const ck = route.name === 'checklist' || route.name === 'achievements' ? document.getElementById(route.name) : null;
  main.style.minHeight = '';
  if (keepScroll) window.scrollTo(0, keepY);
  else if (ck) ck.scrollIntoView({ block: 'start' }); else window.scrollTo({ top: 0 });
  const target = jumpTo && main.querySelector(`[data-anchor="${jumpTo}"]`);
  if (target) { target.scrollIntoView({ block: 'center' }); target.classList.add('jumped'); }
}

document.body.append(h('div', { class: 'app' }, renderHud(progress), main, tabbar));
mountSidebar(document.body);
mountDictionaryDock(progress);
startUiLang();
startQFlags(progress);
addEventListener('hashchange', () => { audio.play('nav'); render(); });
document.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('button, .opt, .chip')) audio.play('tap'); });
if (progress.touchDay().shielded) toast('درع السلسلة حمى أيامك المتتالية 🛡️', 'gold', 3600);
render();
// علامة من خطة الفاينل (أو تبويب ثاني) تدخل تقدمك هنا؛ ما نعيد رسم المحاضرة المفتوحة عشان ما تضيع مكانك.
watchSave(progress, () => { if (!/^#lecture-/.test(location.hash)) render(); });
const itemName = (id) => { const it = SHOP.find((x) => x.id === id); return it ? fillName(it.name_ar, progress) : id; };
window.addEventListener('mq-gifts', (e) => giftArrived(e.detail));
const accessReady = startAccess(progress, itemName).then(() => { if (access.applied.length) giftArrived(access.applied); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && access.ready) (access.hasUser ? Promise.resolve() : recheckAccess()).then(() => refreshMine(progress, itemName)).then((a) => { if (a.length) giftArrived(a); }); });
// تسجيل دخول أو خروج في نفس الصفحة: نعيد التعرف على الحساب (الأدمن والصلاحيات) بدون تحديث.
import('/shared/auth.js').then((m) => m.getAuth()).then((a) => { let last; a.onChange((u) => { const id = u ? u.uid : ''; if (last !== undefined && id !== last && access.ready) recheckAccess().then(() => refreshMine(progress, itemName)); last = id; }); }).catch(() => {});
const syncReady = startSync().then(() => {
  if (parseRoute(location.hash, READY_IDS, KNOWN).name !== 'lecture') render();
  if (progress.state.streak.count > 1 && !sessionStorageSafe()) toast(`${progress.state.streak.count} أيام متتالية، كمّل`, 'gold');
});
// the name question waits until we know who is here and whether a saved name exists on their account
Promise.all([accessReady, syncReady]).then(() => { ensureName(progress); });

function sessionStorageSafe() { try { if (sessionStorage.getItem('mq_greeted')) return true; sessionStorage.setItem('mq_greeted', '1'); return false; } catch { return true; } }
