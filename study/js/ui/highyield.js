// High Yield page: the most exam-worthy content of every final lecture (theory app) or OSPE station (OSPE app), in one file.
// Each point is the lecture's own text; the choice is the site's analysis (doctor tags, tahdeed, bank, stars), not the doctor's words.
// Expected questions keep their answer covered until tapped.
import { getUiLang } from './uilang.js';
import { h } from './dom.js';
import { HY_THEORY, HY_OSPE } from '../../data/highyield.js';
import { lectureTones } from '../core/shortfile.js';
import { IS_OSPE } from '../core/appmode.js';
import { audio } from './audio.js';

let lang = null; // follows the UI language until the reader picks one here
const WHY = { doctor: '⭐ الدكتور', predict: '🎯 متوقع', drill: '📝 عليه تدريبات' };
const TONES = lectureTones(IS_OSPE ? HY_OSPE : HY_THEORY);
const tones = (id) => TONES[id].css; const no = (id) => TONES[id].n;
export const PDF_URL = IS_OSPE ? '/study/assets/highyield/HighYield-OSPE.pdf' : '/study/assets/highyield/HighYield-Final.pdf';

function whyChips(why) {
  return h('span', { class: 'hy-why' }, why.map((w) => {
    if (w.startsWith('bank:')) return h('span', { class: 'hy-chip b' }, '🏦 بالبنك', ` ×${w.slice(5)}`);
    return h('span', { class: `hy-chip ${w[0]}` }, WHY[w] || w);
  }));
}

function question(q0, i) {
  const q = getUiLang() === 'en' && q0.qe ? { ...q0, q: q0.qe, a: q0.ae || q0.a } : q0;
  const ans = h('p', { class: 'hy-ans veil', tabindex: '0', dir: 'auto', 'data-nt': '' }, h('span', { text: q.a }));
  const open = () => { if (ans.classList.contains('veil')) { ans.classList.remove('veil'); audio.play('tick'); } };
  ans.onclick = open; ans.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  return h('li', { class: `hy-q k${q.k}` },
    h('div', { class: 'hy-qh' }, h('b', { class: 'sh-num', text: `Q${i + 1}` }), h('span', { class: 'hy-stars', 'aria-label': `${q.k} نجوم`, text: '⭐'.repeat(q.k) }),
      q.c.length ? h('small', { class: 'hy-co', 'data-nt': '', text: q.c.join(' · ') }) : null),
    h('p', { class: 'hy-stem', dir: 'auto', 'data-nt': '', text: q.q }),
    ans);
}

function sheet(s, l) {
  const ar = (lang || getUiLang()) === 'ar';
  const stages = [];
  for (const p of l.points) {
    let st = stages[stages.length - 1];
    if (!st || st.n !== p.n) { st = { n: p.n, title: ar ? p.stage : (p.stage_en || p.stage), keep: ar || !!p.stage_en, items: [] }; stages.push(st); }
    st.items.push(p);
  }
  return h('section', { class: 'sheet hy-sheet', 'data-lec': l.id, style: tones(l.id) },
    h('header', { class: 'sh-band', 'data-nt': '' }, h('span', { class: 'sh-no', 'aria-hidden': 'true', text: String(no(l.id)) }), h('span', { class: 'sh-side', 'aria-hidden': 'true', text: s.subject }),
      h('h2', { dir: 'auto', text: ar ? l.title_ar : l.title }), h('small', { text: `${s.subject} · High yield` })),
    h('div', { class: 'sh-bar', 'data-nt': '', text: 'High yield' }),
    l.fallback ? h('p', { class: 'hy-note', text: 'ما فيه تاقات دكتور ولا أسئلة بنك لهذي المحاضرة، فاخترت الأجزاء اللي عليها أكثر تدريبات.' }) : null,
    stages.map((st) => h('div', { class: 'hy-stage' },
      h('h3', { dir: 'auto', ...(st.keep ? { 'data-nt': '' } : {}), text: st.title }), // no English title in the data: let the UI translator do it
      st.items.map((p) => h('div', { class: 'hy-pt' },
        h('p', { dir: ar ? 'rtl' : 'ltr', 'data-nt': '', text: ar ? p.ar : (p.en || p.ar) }),
        h('div', { class: 'hy-meta' }, whyChips(p.why), p.page ? h('span', { class: 'hy-pg' }, h('span', null, 'شريحة'), ' ', String(p.page)) : null))))),
    l.qs.length ? h('div', { class: 'hy-qs' }, h('h3', { text: '🔥 أسئلة متوقعة (اضغط تكشف الجواب)' }), h('ol', null, l.qs.map(question))) : null,
    h('div', { class: 'sh-act' }, h('a', { href: `#lecture-${l.id}` }, 'افتح المحاضرة كاملة')),
    h('footer', { class: 'sh-foot', 'data-nt': '', text: `MORPH | Study Space · High yield · ${l.title}` }));
}

export function renderHighYield() {
  const data = IS_OSPE ? HY_OSPE : HY_THEORY;
  const root = h('div', { class: 'shortfile highyield' });
  const seg = (label, value, options, set) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, options.map(([k, text]) =>
    h('button', { type: 'button', class: 'seg-i' + (k === value ? ' on' : ''), 'aria-pressed': String(k === value), 'data-nt': '', onclick: () => { set(k); audio.play('tick'); draw(); } }, text)));
  function draw() {
    const all = data.flatMap((s) => s.lectures.map((l) => [s, l]));
    if (!all.length) { root.replaceChildren(h('header', { class: 'sf-hero' }, h('h1', { text: '🔥 الهاي ييلد' }), h('p', { class: 'lead', text: 'ما فيه محطات جاهزة إلى الآن.' }))); return; }
    const pts = all.reduce((n, [, l]) => n + l.points.length, 0); const qs = all.reduce((n, [, l]) => n + l.qs.length, 0);
    root.replaceChildren(
      h('header', { class: 'sf-hero' },
        h('h1', { text: IS_OSPE ? '🔥 الهاي ييلد للأوسبي' : '🔥 الهاي ييلد للفاينل' }),
        h('p', { class: 'lead', text: 'إذا ما عندك وقت للمحاضرة كاملة، ذاكر هذا على الأقل: أهم أجزاء كل محاضرة بشرحها، وتحتها الأسئلة المتوقعة.' }),
        h('p', { class: 'hint', text: 'الاختيار تحليل من الموقع (تاقات الدكتور والتحديد وتكرار البنك والتدريبات)، مو كلام الدكتور. الشرح نفسه من محاضرتك.' }),
        null),
      h('div', { class: 'sf-controls' },
        h('span', { class: 'hint' }, String(all.length), ' ', h('span', null, 'محاضرة'), ' · ', String(pts), ' ', h('span', null, 'نقطة'), ' · ', String(qs), ' ', h('span', null, 'سؤال')),
        seg('لغة الشرح', lang || getUiLang(), [['ar', 'العربية'], ['en', 'English']], (k) => { lang = k; })),
      h('nav', { class: 'sf-toc', dir: 'ltr', 'aria-label': 'محاضرات الملف' }, all.map(([s, l]) =>
        h('button', { type: 'button', class: 'sf-tile', style: tones(l.id), 'data-nt': '', onclick: () => root.querySelector(`[data-lec="${l.id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }) },
          h('span', { dir: 'auto', text: (lang || getUiLang()) === 'ar' ? l.title_ar : l.title }), h('small', { text: `${no(l.id)} · ${s.subject} · ${l.points.length}` })))),
      ...all.map(([s, l]) => sheet(s, l)));
  }
  draw();
  return root;
}
