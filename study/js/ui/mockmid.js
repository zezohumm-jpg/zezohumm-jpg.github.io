// Mock Mid Question: the college's mock mid-course exam, free inside the Mock Exam page.
// Multiple choice: tap an answer, see the key and the explanation. Written (MEQ): write first, then reveal the model answer.
import { listBox } from './richlist.js';
import { h, nf } from './dom.js';
import { audio } from './audio.js';
import { openViewer } from './viewer.js';
import { getUiLang } from './uilang.js';
import { REGISTRY } from '../../data/registry.js';
import { MOCKMID, MOCKMID_MEQ, MOCKMID_WHY, MOCKMID_SLIDES } from '../../data/banks/mockmid.js';

const titleOf = (id) => REGISTRY.find((l) => l.id === id)?.title_ar || id;
// The paper in the order of the college sheet (items 1 to 17).
export const mockMidItems = () => [...MOCKMID.map((r) => ({ kind: 'mcq', n: Number(r.id.slice(2)), r })), ...MOCKMID_MEQ.map((m) => ({ kind: 'meq', n: m.n, m }))].sort((a, b) => a.n - b.n);

export function renderMockMid(progress) {
  const bucket = () => progress.toolBucket('mockmid');
  const items = mockMidItems();
  const en = () => getUiLang() === 'en';
  const root = h('section', { class: 'mm-section', 'aria-labelledby': 'mm-h' });
  function card(it) {
    const id = it.kind === 'mcq' ? it.r.id : it.m.id; const rec = bucket()[id];
    const lec = it.kind === 'mcq' ? it.r.t : it.m.t;
    const slide = it.kind === 'mcq' ? MOCKMID_SLIDES[id] : [lec, [it.m.page]];
    const wrap = h('article', { class: 'mm-card' + (it.kind === 'meq' ? ' mm-meq' : '') },
      h('div', { class: 'tags' }, h('span', { class: 'tag hot', text: 'Mock Mid Question' }), h('span', { class: 'tag cool', text: `${it.kind === 'meq' ? 'MEQ' : 'MCQ'} · ${nf(it.n)}` }), h('span', { class: 'tag', text: titleOf(lec) })));
    const q = it.kind === 'mcq' ? it.r.q : it.m.q;
    wrap.append(h('h3', { class: 'stem', dir: 'auto', text: q }));
    const slideBtn = () => (slide ? h('button', { type: 'button', class: 'btn qslide', onclick: () => openViewer(slide[0], slide[1], 0) }, `📄 ${en() ? 'View slide' : 'عرض السلايد'} (${en() ? 'p.' : 'ص'}${slide[1].join('، ')})`) : null);
    if (it.kind === 'mcq') {
      const r = it.r; const done = !!rec && rec.pick != null;
      const opts = h('div', { class: 'mm-opts' }, r.o.map((o, oi) => h('button', { type: 'button', class: 'btn opt' + (done && oi === r.a ? ' right' : '') + (done && rec.pick === oi && oi !== r.a ? ' wrong' : ''), dir: 'auto', disabled: done ? '' : null,
        onclick: () => { progress.toolPut('mockmid', r.id, { ok: oi === r.a, pick: oi }); audio.play(oi === r.a ? 'correct' : 'wrong'); redraw(); } }, o)));
      wrap.append(opts);
      if (done) {
        const w = MOCKMID_WHY[r.id] || [];
        wrap.append(h('p', { class: rec.ok ? 'ok' : 'hint', text: rec.ok ? '✓ إجابة صحيحة' : '✗ إجابة غير صحيحة' }), h('p', { class: 'why-t', dir: 'auto', text: (en() ? w[1] : w[0]) || '' }),
          h('div', { class: 'cta-row' }, slideBtn(), h('button', { type: 'button', class: 'btn linkish', onclick: () => { progress.toolPut('mockmid', r.id, null); redraw(); } }, 'جرّب مرة ثانية')));
      }
    } else {
      const m = it.m; const shown = !!rec && !!rec.seen;
      const box = h('textarea', { dir: 'auto', rows: 4, 'aria-label': 'اكتب جوابك قبل ما تشوف الحل', placeholder: 'اكتب جوابك هنا قبل ما تشوف الحل' });
      if (!shown) wrap.append(box);
      const useEn = en(); const lines = useEn ? m.a_en : m.a_ar; const tbl = useEn ? m.table_en : m.table_ar; const note = useEn ? m.note_en : m.note_ar;
      const ans = h('div', { class: 'mans' + (useEn ? ' en' : ''), dir: useEn ? 'ltr' : null },
        lines && lines.length ? listBox(lines, { kind: 'cards', dir: useEn ? 'ltr' : null }) : null,
        tbl ? h('table', { class: 'mmtable' }, h('thead', null, h('tr', null, tbl.cols.map((c) => h('th', { text: c })))), h('tbody', null, tbl.rows.map((r) => h('tr', null, r.map((c, ci) => (ci === 0 ? h('th', { scope: 'row', text: c }) : h('td', { text: c }))))))) : null,
        note ? h('p', { class: 'hint', text: note }) : null);
      if (shown) wrap.append(ans);
      wrap.append(h('div', { class: 'cta-row' },
        h('button', { type: 'button', class: 'btn' + (shown ? '' : ' primary'), onclick: () => { progress.toolPut('mockmid', m.id, shown ? { seen: false } : { seen: true }); audio.play('tick'); redraw(); } }, shown ? 'أخفِ الجواب' : 'اكشف الجواب'), shown ? slideBtn() : null));
    }
    return wrap;
  }
  function redraw() {
    const b = bucket();
    const mcqs = items.filter((x) => x.kind === 'mcq');
    const answered = mcqs.filter((x) => b[x.r.id] && b[x.r.id].pick != null);
    const right = answered.filter((x) => b[x.r.id].ok).length;
    root.replaceChildren(
      h('h2', { id: 'mm-h', class: 'sect' }, 'Mock Mid Question 🎓', h('span', { class: 'mm-free', text: 'مجاني' })),
      h('p', { class: 'lead', text: 'أسئلة اختبار الكلية التدريبي (Mock Mid): 15 سؤال اختيار من متعدد وسؤالين مقاليين. هذا القسم مجاني حتى لو ما اشتريت الاختبار التجريبي. جاوب، ثم شف الحل وسلايده.' }),
      h('div', { class: 'st-stats' }, h('span', { text: `أجبت ${nf(answered.length)} من ${nf(mcqs.length)}` }), h('span', { text: `صحيحة ${nf(right)}` })),
      ...items.map(card));
  }
  redraw();
  return root;
}
