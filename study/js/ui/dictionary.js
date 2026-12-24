import { h, nf } from './dom.js';
import { hasItem } from '../core/economy.js';
import { searchDictionary, DICTIONARY, DICT_CATEGORIES, DICT_UI } from '../../data/dictionary.js';
import { lockedScreen } from './qtree.js';
import { getUiLang } from './uilang.js';
import { makeDraggable } from './dragfab.js';
import { debounce, renderChunked } from '../../../shared/speed-kit.js';

// Text that comes from the data module (the term list's own names) carries an _en twin, picked by the interface language.
const L = (o, k) => (getUiLang() === 'en' && o[`${k}_en`]) || o[`${k}_ar`];

export const WHO_UMD_URL = 'https://apps.apple.com/app/id1610130885';

// Two-language entries (DICT_UI.dual) show both languages, the reader's interface language first.
// e = [term, name in the other language, explanation, category, explanation in the other language].
function entryCard(e) {
  let [t, o, d1, , d2] = e;
  if (DICT_UI.dual && d2 && getUiLang() === 'en') {
    if (DICT_UI.termLang === 'ar') [t, o] = [o, t];
    [d1, d2] = [d2, d1];
  } else if (DICT_UI.dual && d2 && DICT_UI.termLang === 'en') [t, o] = [o, t];
  return h('article', { class: 'dict-e', ...(DICT_UI.dual ? { 'data-nt': '' } : {}) },
    h('div', { class: 'dict-h' }, h('b', { class: 'dict-t', dir: 'auto', text: t }), h('span', { class: 'dict-ar', dir: 'auto', text: o })),
    h('p', { class: 'dict-d', dir: 'auto', text: d1 }),
    d2 ? h('p', { class: 'dict-d dict-d2', dir: 'auto', text: d2 }) : null);
}

// Search box + results. Shared by the full page and the quick-access sheet.
export function dictionaryPanel({ compact = false } = {}) {
  let category = null;
  let showAll = false;   // one tap lists every term, A to Z, so the whole dictionary can be read straight through
  const input = h('input', { type: 'search', class: 'dict-q', dir: 'auto', enterkeyhint: 'search', placeholder: L(DICT_UI, 'placeholder'), 'aria-label': 'بحث في القاموس', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const count = h('p', { class: 'hint dict-n', 'aria-live': 'polite' });
  const list = h('div', { class: 'dict-list' });
  const chips = h('div', { class: 'dict-cats', role: 'group', 'aria-label': 'التصنيف' });
  const allBtn = h('button', { type: 'button', class: 'btn dict-all', 'aria-pressed': 'false', onclick: () => { showAll = !showAll; paint(); } });
  let disposeList = () => {};
  function paint() {
    const res = searchDictionary(DICTIONARY, input.value, { category, limit: showAll ? DICTIONARY.length : compact ? 25 : 60 });
    disposeList(); if (res.length) disposeList = renderChunked(list, res, entryCard, { root: compact ? list : null }); else list.replaceChildren([h('p', { class: 'lead', text: 'ما لقيت هذا المصطلح. جرّب كلمة أقصر أو اكتبه بلغة ثانية.' })]);
    list.scrollTop = 0;
    count.textContent = `${nf(res.length)} نتيجة من ${nf(DICTIONARY.length)} مصطلح`;
    allBtn.setAttribute('aria-pressed', String(showAll));
    allBtn.textContent = showAll ? 'أخفِ القائمة الكاملة' : `اعرض كل المصطلحات (${nf(DICTIONARY.length)})`;
    chips.replaceChildren(...[{ id: null, title_ar: 'الكل' }, ...DICT_CATEGORIES].map((c) => h('button', { type: 'button', class: 'chip' + (c.id === category ? ' on' : ''), 'aria-pressed': String(c.id === category), onclick: () => { category = c.id; paint(); } }, L(c, 'title'))));
  }
  const paintSoon = debounce(paint);   // typing redraws once the finger pauses, not on every letter
  input.addEventListener('input', paintSoon);
  // Enter (the keyboard's Search key) closes the keyboard so the results are fully visible.
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); paintSoon.flush(); input.blur(); } });
  paint();
  const foot = DICT_UI.foot_link ? h('p', { class: 'hint dict-who' }, L(DICT_UI, 'foot'), h('a', { href: DICT_UI.foot_link[1], target: '_blank', rel: 'noopener' }, DICT_UI.foot_link[0]), '.') : h('p', { class: 'hint dict-who', text: L(DICT_UI, 'foot') });
  return h('div', { class: 'dict' + (compact ? ' compact' : '') }, input, chips, count, allBtn, list, foot);
}

export function renderDictionary(progress) {
  if (!hasItem(progress, 'med-dictionary')) return lockedScreen(L(DICT_UI, 'name'), L(DICT_UI, 'name'), L(DICT_UI, 'shop'));
  return h('div', { class: 'review' }, h('h1', { text: L(DICT_UI, 'name') }),
    h('p', { class: 'lead', text: 'ابحث عن أي مصطلح وشوف معناه. وتقدر تفتحه من أي شاشة بالزر العائم 📖.' }),
    dictionaryPanel());
}

// Floating quick-access button, shown only after the dictionary is bought. Opens a sheet over the current screen,
// so a lecture stays exactly where it was. On iPad/iPhone the on-screen keyboard covers the bottom of the page, so the
// sheet is fitted to the visible area (visualViewport): the search box and the results always stay above the keyboard,
// and the keyboard is not opened by itself on touch screens.
export function mountDictionaryDock(progress) {
  const dock = h('div', { class: 'dict-dock' });
  let sheet = null;
  const vv = window.visualViewport;
  const fit = () => {
    if (!sheet || !vv) return;
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    const open = kb > 80;
    sheet.classList.toggle('kb', open);
    if (open) { sheet.style.top = `${vv.offsetTop + 6}px`; sheet.style.height = `${Math.max(180, vv.height - 12)}px`; } else { sheet.style.top = ''; sheet.style.height = ''; }
  };
  const close = () => { sheet?.remove(); sheet = null; document.removeEventListener('keydown', onKey); vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function open() {
    if (sheet) { close(); return; }
    const panel = dictionaryPanel({ compact: true });
    sheet = h('div', { class: 'dict-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': L(DICT_UI, 'name') },
      h('div', { class: 'dict-bar' }, h('b', { text: `📖 ${L(DICT_UI, 'name')}` }), h('a', { href: '#dictionary', onclick: close }, 'صفحة كاملة'), h('button', { type: 'button', class: 'btn', 'aria-label': 'إغلاق', onclick: close }, '✕')),
      panel);
    document.body.append(sheet);
    document.addEventListener('keydown', onKey);
    vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
    if (!window.matchMedia('(pointer: coarse)').matches) panel.querySelector('input').focus();
  }
  const btn = h('button', { type: 'button', class: 'dict-fab', 'aria-label': `افتح ${L(DICT_UI, 'name')}`, title: L(DICT_UI, 'name'), onclick: open }, '📖');
  makeDraggable(btn, 'mq_dictfab_pos_v1');
  function sync() { const on = hasItem(progress, 'med-dictionary'); dock.replaceChildren(...(on ? [btn] : [])); if (!on) close(); }
  progress.subscribe(sync); sync();
  document.body.append(dock);
}
