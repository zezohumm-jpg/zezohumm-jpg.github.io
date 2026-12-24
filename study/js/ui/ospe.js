import { h, nf } from './dom.js';
import { OSPE_PATH, OSPE_EXAM } from '../../data/ospe.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { getLecture, progress } from './state.js';
import { worldArt } from './worldart.js';

// علامة «خلصت المحطة»: نفس قاعدة خطة الفاينل (shared/plan-link.js): «اعتبرتها منتهية» إن وجدت، وإلا انتهاء المحاضرة.
// العلامة هنا تظهر في خطة الفاينل، وعلامة الخطة تظهر هنا.
const topicOfLec = (lec) => Object.keys(TOPICS).find((k) => TOPICS[k].lecture === lec);
function stationDone(lec) { const t = topicOfLec(lec); const md = t && progress.state.manualDone[t]; return md ? !!md.on : !!progress.state.lectures[lec]?.done; }
function tickBtn(s) {
  const on = stationDone(s.lecture);
  return h('button', { type: 'button', class: 'os-tick' + (on ? ' on' : ''), role: 'checkbox', 'aria-checked': String(on), 'aria-label': `${on ? 'إلغاء: خلصت' : 'خلصت'} ${s.title_ar}`, title: on ? 'خلصتها (تظهر في خطة الفاينل)' : 'علّمها خلصت',
    onclick: (e) => { const t = topicOfLec(s.lecture); if (!t) return; progress.setTopicDone(t, !on); const card = e.currentTarget.closest('.os-card'); const nowOn = stationDone(s.lecture); card.classList.toggle('is-done', nowOn); e.currentTarget.classList.toggle('on', nowOn); e.currentTarget.setAttribute('aria-checked', String(nowOn)); e.currentTarget.textContent = nowOn ? '✓' : ''; } }, on ? '✓' : '');
}

// الأوسبي: قسم مستقل بمساره الخاص (12 محطة رسمية). تقدمه هنا فقط، وما يدخل في التشك ليست ولا نسبة الرئيسية.
export async function renderOspe() {
  const w = WORLDS.ospe;
  const stat = async (id) => { const l = await getLecture(id, { slides: false }); return { d: progress.state.lectures[id]?.stagesDone.length || 0, total: l ? l.stages.length : 0 }; };
  const groups = [];
  let done = 0; let total = 0; let ready = 0; let all = 0;
  const extra = []; // محطات خرجت من الاختبار: تبقى للفائدة تحت، بدون ما تنحسب
  for (const g of OSPE_PATH) {
    const rows = [];
    for (const s of g.stations) {
      if (s.out) { extra.push({ s, st: await stat(s.lecture) }); continue; }
      all += 1; const st = s.lecture ? await stat(s.lecture) : null;
      if (st) { ready += 1; done += st.d; total += st.total; }
      rows.push({ s, st });
    }
    groups.push({ g, rows });
  }
  const pct = total ? Math.round((done / total) * 100) : 0;
  const root = h('div', { class: 'os', style: { '--world': w.color } },
    h('div', { class: 'world-hero' }, h('div', null, h('h1', { text: 'الأوسبي (العملي)' }), h('p', { class: 'lead', text: 'تطبيق مستقل لمحطات الاختبار العملي، موازي لـMORPH | Study Space النظري: محتواه وأسئلته وتقدمه لحاله. كل محطة: مراحل بنقاط مفتاحية وأسئلة على صور السلايدات.' })), worldArt('ospe')),
    h('div', { class: 'os-sum' },
      h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': String(pct), 'aria-valuemax': '100' }, h('i', { style: { width: `${pct}%` } })),
      h('p', { class: 'sub' }, h('b', { text: nf(ready) }), h('span', { text: ' من ' }), h('b', { text: nf(all) }), h('span', { text: ' محطات جاهزة · إنجاز المراحل ' }), h('b', { text: `${nf(pct)}٪` }))));
  // Official exam format (faculty final-exam instructions, Dec 2026).
  if (OSPE_EXAM) root.append(h('section', { class: 'mm-card os-exam' }, h('b', { text: OSPE_EXAM.title }), h('p', { class: 'lead', text: OSPE_EXAM.lead }), h('ul', { class: 'hint' }, OSPE_EXAM.points.map((t) => h('li', { text: t })))));
  const cardOf = ({ s, st }) => st
        ? h('div', { class: 'os-card os-tickable' + (stationDone(s.lecture) ? ' is-done' : '') },
          h('a', { class: 'os-link', href: `#lecture-${s.lecture}` }, h('b', { text: s.title_ar }), h('span', { class: 'hint' }, h('b', { text: nf(st.d) }), h('span', { text: ' من ' }), h('b', { text: nf(st.total) }), h('span', { text: ' مراحل' })), h('div', { class: 'bar' }, h('i', { style: { width: `${st.total ? (st.d / st.total) * 100 : 0}%` } }))),
          tickBtn(s))
        : h('div', { class: 'os-card soon' }, h('b', { text: s.title_ar }), h('span', { class: 'hint', text: 'قيد التجهيز: ننتظر مصدر المحطة من الدكتور' }));
  for (const { g, rows } of groups) {
    root.append(h('section', { class: 'os-grp' }, h('h2', { class: 'sect', text: g.title_ar }),
      h('div', { class: 'os-list' }, rows.map(cardOf))));
  }
  if (extra.length) root.append(h('section', { class: 'os-grp os-extra' }, h('h2', { class: 'sect', text: 'خارج الاختبار' }),
    h('p', { class: 'hint', text: 'خارج اختبار العملي. باقية للفائدة وتقدمك فيها محفوظ.' }), h('div', { class: 'os-list' }, extra.map(cardOf))));
  root.append(h('p', { class: 'hint', text: 'المحطات مبنية من ملفات العملي.' }));
  return root;
}
