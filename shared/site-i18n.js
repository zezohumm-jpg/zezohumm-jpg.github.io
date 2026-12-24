// Site pages outside the apps (main menu /, final plan /plan/) in English or Arabic.
// The pages are written in Arabic; this translates every text node, placeholder, title and aria-label
// through a table of [arabic, english] pairs (same engine as the apps, "{}" = a value filled in at runtime),
// and keeps translating whatever the page renders later (MutationObserver). A small button switches.
import { createTranslator, hasArabic } from '/study/js/core/uilang.js';
import { SITE_EN } from './site-en.js';

const KEY = 'launcher:site_lang';
const DEF_KEY = 'launcher:site_lang_default_v2';
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };

export function siteLang() {
  if (ls.get(DEF_KEY) !== 'en') { ls.set(KEY, 'en'); ls.set(DEF_KEY, 'en'); }
  return ls.get(KEY) === 'ar' ? 'ar' : 'en';
}
export function setSiteLang(l) { ls.set(KEY, l === 'ar' ? 'ar' : 'en'); location.reload(); }

let tr = createTranslator(SITE_EN);
const extra = [];
// Pages add their own runtime pairs (e.g. plan item titles) before or after start.
export function addPairs(pairs) { extra.push(...pairs); tr = createTranslator([...extra, ...SITE_EN]); }
export const t = (s) => (siteLang() === 'en' ? tr(s) : s);

const ATTRS = ['placeholder', 'title', 'aria-label'];
const SRC = new WeakMap();
function fixNode(n) {
  const v0 = n.nodeValue;
  if (!v0 || !hasArabic(v0)) return;
  const v = v0.replace(/[\u2066-\u2069]/g, '');   // bidi isolates added by isolateTree
  const out = tr(v);
  if (out !== v) { SRC.set(n, v0); n.nodeValue = out; }
}
function fixEl(el) {
  for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v && hasArabic(v)) { const o = tr(v.replace(/[\u2066-\u2069]/g, '')); if (o !== v) el.setAttribute(a, o); } }
}
export function translateTree(root) {
  if (!root) return;
  if (root.nodeType === 3) { fixNode(root); return; }
  if (root.nodeType !== 1) return;
  if (root.closest && root.closest('script,style,textarea,[data-no-tr]')) return;
  fixEl(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => (n.nodeType === 1 && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.tagName)) || (n.nodeType === 1 && n.hasAttribute('data-no-tr')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  let n; while ((n = w.nextNode())) { if (n.nodeType === 3) fixNode(n); else fixEl(n); }
}

function button(lang) {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'site-lang';
  b.textContent = lang === 'en' ? 'ع' : 'EN';
  b.setAttribute('aria-label', lang === 'en' ? 'عربي' : 'English');
  b.setAttribute('data-no-tr', '');
  b.style.cssText = 'position:fixed;z-index:60;top:calc(10px + env(safe-area-inset-top));inset-inline-end:12px;min-width:40px;height:34px;border-radius:99px;border:1px solid rgba(255,255,255,.3);background:rgba(42,31,77,.85);color:#fff;font:700 14px system-ui;cursor:pointer';
  b.addEventListener('click', () => setSiteLang(lang === 'en' ? 'ar' : 'en'));
  document.body.appendChild(b);
}

export function startSiteI18n() {
  const lang = siteLang();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
  if (document.body) button(lang);
  if (lang !== 'en') return;
  document.title = tr(document.title);
  translateTree(document.body);
  let busy = false;
  new MutationObserver((ms) => {
    if (busy) return; busy = true;
    try { for (const m of ms) { if (m.type === 'characterData') fixNode(m.target); else if (m.type === 'attributes') fixEl(m.target); else m.addedNodes.forEach(translateTree); } } finally { busy = false; }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
