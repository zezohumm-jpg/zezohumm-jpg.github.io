// Starred explanation boxes: the star on each box of a lecture, and their list (subject -> lecture -> boxes).
import { h, nf } from './dom.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { starredAt, toggleStar, groupStars } from '../core/xstar.js';
import { shortBlock } from '../core/short.js';
import { richBlock, recallOn } from './richlist.js';
import { openViewer } from './viewer.js';
import { getLang, setLang, loadEn } from './lang.js';
import { enBlock } from '../core/i18n.js';
import { audio } from './audio.js';
import { toast } from './celebrate.js';

// A box the list asked to be shown inside its lecture; the router takes it once.
let jump = null;
export const takeJump = () => { const j = jump; jump = null; return j; };

export function starButton(progress, lec, stage, i) {
  const btn = h('button', { type: 'button', class: 'blk-star', 'data-sync': '' });
  btn.sync = () => {
    const on = starredAt(progress, lec).has(`${stage}.${i}`);
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'شيل النجمة عن هذا الشرح' : 'نجّم هذا الشرح');
    btn.textContent = on ? '★' : '☆';
  };
  btn.onclick = () => {
    const on = toggleStar(progress, lec, stage, i); btn.sync(); audio.play(on ? 'select' : 'tick');
    toast(on ? 'انحفظ في الشروحات المنجّمة ⭐' : 'شلت النجمة', on ? 'gold' : 'info');
  };
  btn.sync();
  return btn;
}

// What was open stays open while moving around the list.
const open = new Set();
const fold = (key, props, ...kids) => {
  const d = h('details', { ...props, open: open.has(key) ? '' : null }, ...kids);
  d.addEventListener('toggle', () => { if (d.open) open.add(key); else open.delete(key); });
  return d;
};

export function renderStarredBoxes(lectures, progress) {
  const root = h('div', { class: 'st-xp' });
  let lang = getLang('explain'); const EN = {};
  const draw = () => {
    const groups = groupStars(progress, lectures, TOPICS, WORLDS);
    if (!groups.length) { root.replaceChildren(h('p', { class: 'hint st-empty', text: 'ما عندك شروحات منجّمة. افتح أي محاضرة واضغط «☆» فوق صندوق الشرح اللي تبي ترجع له.' })); return; }
    const need = lang === 'en' ? groups.flatMap((g) => g.lectures.map((l) => l.lecture.id)).filter((id) => !(id in EN)) : [];
    if (need.length) Promise.all(need.map((id) => loadEn(id).then((d) => { EN[id] = d; }, () => { EN[id] = null; }))).then(draw);
    const box = (lec, x) => {
      const en = lang === 'en' ? enBlock(EN[lec.id], x.stage, x.i) : '';
      const recall = shortBlock(lec.id, x.stage, x.i) && recallOn();
      return h('article', { class: `blk st-box ${x.block.kind}${en ? ' en-text' : ''}` },
        h('div', { class: 'tag' }, h('span', { text: x.stageTitle }),
          h('span', { class: 'dgroup' }, h('span', { class: 'dchip', text: x.block.kind === 'source' ? `من المحاضرة · ص${x.block.page}` : 'شرح إضافي' }))),
        en ? richBlock(en, { dir: 'ltr', recall }) : richBlock(x.block.ar, { recall }),
        h('div', { class: 'cta-row' },
          x.block.kind === 'source' ? h('button', { type: 'button', class: 'src', onclick: () => openViewer(lec.id, [x.block.page], 0) }, 'السلايد') : null,
          h('button', { type: 'button', class: 'src', onclick: () => { jump = `b${x.stage}.${x.i}`; location.hash = `#lecture-${lec.id}-${x.stage}`; } }, 'افتح مكانه في المحاضرة'),
          h('button', { type: 'button', class: 'src', onclick: () => { toggleStar(progress, lec, x.stage, x.i); audio.play('tick'); draw(); } }, '★ شيل النجمة')));
    };
    root.replaceChildren(
      h('div', { class: 'row st-lang' }, [['ar', 'العربية'], ['en', 'English']].map(([k, label]) => h('button', { type: 'button', class: 'chip' + (lang === k ? ' on' : ''), 'aria-pressed': String(lang === k), 'data-nt': '', onclick: () => { lang = k; setLang('explain', k); audio.play('tick'); draw(); } }, label))),
      ...groups.map((g) => fold(g.world, { class: 'st-world', style: { '--world': WORLDS[g.world].color } },
        h('summary', null, h('b', { text: WORLDS[g.world].title_ar }), h('em', { text: nf(g.count) })),
        g.lectures.map((l) => fold(l.lecture.id, { class: 'st-lesson' },
          h('summary', null, h('span', { text: l.lecture.title_ar }), h('em', { text: nf(l.items.length) })),
          l.items.map((x) => box(l.lecture, x)))))));
  };
  draw();
  return root;
}
