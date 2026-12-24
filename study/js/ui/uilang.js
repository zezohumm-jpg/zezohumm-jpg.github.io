import { UI_EN } from '../../data/ui-en.js';
import { CONTENT_EN } from '../../data/ui-en-content.js';
import { LECTURE_EN, LAB_EN, APP_EN } from '../../data/ui-en-lectures.js';
import { PRIMER_EN } from '../../data/ui-en-primer.js';
import { OSPE_EN } from '../../data/ui-en-ospe.js';
import { TAHDEED } from '../../data/tahdeed.js';
import { TOPICS } from '../../data/topics.js';
import { CHECKLIST } from '../../data/checklist.js';
import { createTranslator, autoPairs, hasArabic } from '../core/uilang.js';
import { setLang } from './lang.js';

// Whole-interface language: Arabic (default) or English. The app is written in Arabic, so English is
// applied to what is on screen by translating its text and labels; switching back restores the original.
const KEY = 'mq_ui_lang_v1';
const tr = createTranslator([...autoPairs({ topics: TOPICS, checklist: CHECKLIST }), ...UI_EN, ...CONTENT_EN, ...LECTURE_EN, ...LAB_EN, ...APP_EN, ...PRIMER_EN, ...OSPE_EN, ...TAHDEED.map((x) => [x.ar, x.en])]);
const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
const TITLE = { ar: 'MORPH | Study Space', en: 'MORPH | Study Space · Interactive Reference' };

//: the default language is English. A saved choice wins,
// except that a choice saved before this rule is reset to the default once (DEF_KEY).
const DEFAULT_LANG = 'en';
const DEF_KEY = 'mq_ui_lang_default_v2';
let lang = DEFAULT_LANG;
try {
  if (localStorage.getItem(DEF_KEY) !== DEFAULT_LANG) { localStorage.setItem(KEY, DEFAULT_LANG); localStorage.setItem(DEF_KEY, DEFAULT_LANG); }
  const v = localStorage.getItem(KEY); lang = v === 'en' || v === 'ar' ? v : DEFAULT_LANG;
} catch { /* storage unavailable */ }

export const getUiLang = () => lang;
export const keepName = (name) => tr.keepName(name);
export const uiLocale = () => (lang === 'en' ? 'en-GB' : 'ar-SA-u-nu-latn');
export const t = (s) => (lang === 'en' ? tr(s) : s);
// Always English, whatever the interface language (used by the bilingual handoff). TITLES holds the site name in both languages.
export const trEn = (s) => tr(s);
export const TITLES = TITLE;

const textRec = new WeakMap();   // Text node -> { src, shown }
const attrRec = new WeakMap();   // Element -> Map(attr -> { src, shown })
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);

function fixText(n) {
  if (n.parentElement && n.parentElement.closest('[data-nt]')) return;   // data-nt = "do not translate": a block that shows both languages on purpose
  const cur = n.data;
  let r = textRec.get(n);
  if (!r && !hasArabic(cur)) return;
  if (!r || cur !== r.shown) r = { src: cur, shown: cur };
  const want = lang === 'en' ? tr(r.src) : r.src;
  if (want !== cur) n.data = want;
  r.shown = want;
  textRec.set(n, r);
  // Arabic left over in English mode (a name, an official Arabic note): its own leaf element takes the direction of
  // its first letter, so the Arabic reads right to left and its brackets and numbers stay in place.
  const pe = n.parentElement;
  if (lang === 'en' && pe && !pe.hasAttribute('dir') && pe.childElementCount === 0 && hasArabic(want)) pe.setAttribute('dir', 'auto');
}
function fixAttr(el, a) {
  if (el.closest('[data-nt]')) return;
  const cur = el.getAttribute(a);
  if (cur == null) return;
  let m = attrRec.get(el);
  let r = m && m.get(a);
  if (!r && !hasArabic(cur)) return;
  if (!r || cur !== r.shown) r = { src: cur, shown: cur };
  const want = lang === 'en' ? tr(r.src) : r.src;
  if (want !== cur) el.setAttribute(a, want);
  r.shown = want;
  if (!m) attrRec.set(el, (m = new Map()));
  m.set(a, r);
}
function walk(node) {
  if (node.nodeType === 3) { fixText(node); return; }
  if (node.nodeType !== 1) return;
  for (const a of ATTRS) if (node.hasAttribute(a)) fixAttr(node, a);   // a textarea's label and placeholder are translated too
  if (SKIP.has(node.tagName)) return;
  for (let c = node.firstChild; c; c = c.nextSibling) walk(c);
}

function applyAll() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
  document.title = TITLE[lang];
  walk(document.body);
}

let started = false;
export function startUiLang() {
  if (started) return; started = true;
  applyAll();
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') fixText(m.target);
      else if (m.type === 'attributes') fixAttr(m.target, m.attributeName);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

// Switching also moves the lecture explanations and the questions to the same language where English exists.
export function setUiLang(next) {
  lang = next === 'en' ? 'en' : 'ar';
  try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
  setLang('explain', lang); setLang('quiz', lang);
  applyAll();
}
