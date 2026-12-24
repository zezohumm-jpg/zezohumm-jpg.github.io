// The combined short-exam file: every expected short question by subject and lecture. The student answers in their head,
// then taps to uncover, row by row.
import { h } from './dom.js';
import { SHORTFILE, SRC } from '../../data/shortfile.js';
import { fileRows, countQuestions, lectureTones } from '../core/shortfile.js';
import { audio } from './audio.js';

let filter = 'all';
let lang = 'en';   // the exam's short questions are in English

const TONES = lectureTones(SHORTFILE);
const tones = (id) => TONES[id].css; const no = (id) => TONES[id].n;

function card(q, n, lecId) {
  const ar = lang === 'ar'; const dir = ar ? 'rtl' : 'ltr';
  const rows = [];
  const t = q.table && (ar ? q.table_ar : q.table);
  const note = q.note ? h('p', { class: 'sf-note', dir, 'data-nt': '', hidden: true, text: ar ? q.note_ar : q.note }) : null;
  const all = h('button', { type: 'button', class: 'btn', 'aria-expanded': 'false' }, 'اكشف الكل');
  function sync() {
    const open = rows.every((r) => !r.classList.contains('veil'));
    if (note) note.hidden = !open;
    all.textContent = open ? 'أخفِ الجواب' : 'اكشف الكل'; all.setAttribute('aria-expanded', String(open));
  }
  const show = (r, on) => { r.classList.toggle('veil', !on); sync(); };
  // A row of the sheet stays blank until it is tapped (or reached by keyboard and pressed).
  const row = (tag, ...kids) => {
    const el = h(tag, { class: 'sf-row veil', tabindex: '0' }, kids);
    const open = () => { if (el.classList.contains('veil')) { show(el, true); audio.play('tick'); } };
    el.onclick = open;
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    rows.push(el); return el;
  };
  const body = t
    ? h('table', { class: `sh-table cols${t.cols.length}`, dir, 'data-nt': '' },
      h('colgroup', null, t.cols.map((c, i) => h('col', { class: i ? '' : 'sh-crit' }))),
      h('thead', null, h('tr', null, t.cols.map((c) => h('th', { scope: 'col', text: c })))),
      h('tbody', null, t.rows.map((r) => row('tr', h('th', { scope: 'row', text: r[0] }), r.slice(1).map((c) => h('td', null, h('span', { text: c })))))))
    : h('ul', { class: 'sh-lines', dir, 'data-nt': '' }, (ar ? q.a_ar : q.a).map((x) => row('li', h('span', { text: x }))));
  all.onclick = () => { const on = rows.some((r) => r.classList.contains('veil')); rows.forEach((r) => show(r, on)); audio.play('tick'); };
  return h('article', { class: 'sf-card' },
    h('p', { class: 'sh-q', dir, 'data-nt': '' }, h('b', { class: 'sh-num', text: `Q${n}` }), h('span', { text: ar ? q.q_ar : q.q })),
    h('div', { class: 'sh-meta' }, h('span', { class: `sf-src s-${q.src}`, text: SRC[q.src].ar }), h('span', { text: `شريحة ${q.page}` })),
    body, note,
    h('div', { class: 'sh-act' }, all, h('a', { href: `#lecture-${lecId}` }, 'افتح المحاضرة')));
}

export function renderShortFile() {
  const root = h('div', { class: 'shortfile' });
  const seg = (label, value, options, set) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, options.map(([k, text, nt]) =>
    h('button', { type: 'button', class: 'seg-i' + (k === value ? ' on' : ''), 'aria-pressed': String(k === value), ...(nt ? { 'data-nt': '' } : {}), onclick: () => { set(k); audio.play('tick'); draw(); } }, text)));

  function draw() {
    if (!SHORTFILE.length) {
      root.replaceChildren(h('header', { class: 'sf-hero' }, h('h1', { text: '⚡ ملف الشورت للفاينل' }),
        h('p', { class: 'lead', text: 'لم يتم اعتماد الشورت إلى الآن.' }),
        h('p', { class: 'hint', text: 'لما تُعتمد المحاضرات اللي فيها شورت، تظهر أسئلتها هنا بنفس الستايل، لكل مادة لونها.' })));
      return;
    }
    const view = fileRows(SHORTFILE, filter);
    const name = (x, en, ar) => (lang === 'ar' ? x[ar] : x[en]);
    root.replaceChildren(
      h('header', { class: 'sf-hero' },
        h('h1', { text: '⚡ ملف الشورت للفاينل' }),
        h('p', { class: 'lead', text: '8 مواضيع معلنة للشورت. جاوب في بالك أولاً، ثم اضغط على كل سطر تكشفه.' }),
        h('p', { class: 'hint', text: 'المواضيع من إعلان الدفعة. صياغة الأسئلة من الموقع والأجوبة من محاضراتك، وليست أسئلة الدكاترة.' }),
        h('div', { class: 'cta-row' }, h('a', { class: 'btn', href: 'assets/short/Short-Final.pdf', target: '_blank', rel: 'noopener' }, '⬇ ملف PDF'))),
      h('div', { class: 'sf-controls' },
        h('span', { class: 'hint', text: `${countQuestions(SHORTFILE)} سؤال` }),
        seg('لغة الأسئلة', lang, [['en', 'English', true], ['ar', 'العربية', true]], (k) => { lang = k; })),
      h('nav', { class: 'sf-toc', dir: 'ltr', 'aria-label': 'محاضرات الملف' }, view.flatMap((s) => s.lectures.map((l) =>
        h('button', { type: 'button', class: 'sf-tile', style: tones(l.id), 'data-nt': '', onclick: () => root.querySelector(`[data-lec="${l.id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }) },
          h('span', { dir: 'auto', text: name(l, 'title', 'title_ar') }), h('small', { text: `${no(l.id)} · ${s.subject} · ${l.qs.length}` }))))),
      ...view.flatMap((s) => s.lectures.map((l) => h('section', { class: 'sheet', 'data-lec': l.id, style: tones(l.id) },
        h('header', { class: 'sh-band', 'data-nt': '' }, h('span', { class: 'sh-no', 'aria-hidden': 'true', text: String(no(l.id)) }), h('span', { class: 'sh-side', 'aria-hidden': 'true', text: s.subject }), h('h2', { dir: 'auto', text: name(l, 'title', 'title_ar') }), h('small', { dir: 'auto', text: `${s.subject} · ${l.doctor}` })),
        l.note ? h('p', { class: 'sf-who', dir: 'rtl', 'data-nt': '', text: l.note }) : null,
        h('div', { class: 'sh-bar', 'data-nt': '', text: 'Short' }),
        l.qs.map((q, i) => card(q, i + 1, l.id)),
        h('footer', { class: 'sh-foot', 'data-nt': '', text: `MORPH | Study Space · ${l.title}` })))));
  }
  draw();
  return root;
}
