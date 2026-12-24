import { h } from './dom.js';
import { getReturn, clearReturn } from '../core/return-to.js';
import { TOPICS, WORLDS } from '../../data/topics.js';
import { MODULES, DEFAULT_MODULE } from '../../data/modules.js';
import { DICTIONARY } from '../../data/dictionary.js';
import { PRIMERS } from '../../data/primers.js';
import { REGISTRY } from '../../data/registry.js';
import { getUiLang } from './uilang.js';
import { qEn, loadEn, enFor } from './lang.js';
import { getLecture, getStudyLectures, loadBank } from './state.js';
import { doctorTags } from '../core/doctor.js';
import { splitByFinal } from '../core/examtopics.js';
import { minutesOf, blocksOf, sessionPlan, termsIn, neighbours, pretest, cleanPrimerState } from '../core/primer.js';

// التمهيد: صفحة قبل كل محاضرة تعطيك الصورة الكبيرة (ليش، الخريطة، الأساسيات، الفخاخ) وخطة جلسات للمحاضرات الطويلة.
// المحتوى المخصص في data/primers.js، والباقي يُحسب من المحاضرة نفسها. الحالة (قرأت التمهيد، الجلسات المنجزة) في مفتاح مستقل عن تقدمك.
const KEY = 'mq_primer_v1';
let st = cleanPrimerState(null);
try { st = cleanPrimerState(JSON.parse(localStorage.getItem(KEY))); } catch { /* storage unavailable: nothing ticked */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* ignore */ } };
const topicKeyOf = (id) => Object.keys(TOPICS).find((k) => TOPICS[k].lecture === id);
const nf = (n) => String(n);
const sec = (title, ...kids) => h('section', { class: 'pr-sec' }, h('h2', { class: 'pr-h', text: title }), ...kids);

// A reading tick the student can flip; used by the page and listed on the index.
function readButton(id, after) {
  const on = !!st.read[id];
  return h('button', { type: 'button', class: 'btn' + (on ? '' : ' primary'), 'aria-pressed': String(on), onclick: () => { if (st.read[id]) delete st.read[id]; else st.read[id] = Date.now(); save(); after(); } }, on ? 'قرأت التمهيد (اضغط للإلغاء)' : 'علّمته مقروء');
}

function pretestBox(lec) {
  const en = getUiLang() === 'en'; // English text is picked when the page is drawn (the layer is loaded before)
  const qs = pretest(lec).map((q) => { const e = en ? qEn(q.id, lec.id) : null; return e ? { ...q, stem: e.stem || q.stem, options: e.options ? q.order.map((i) => e.options[i]) : q.options, explain: e.explain || q.explain } : q; });
  if (!qs.length) return null;
  return sec('جرّب قبل ما تذاكر',
    h('p', { class: 'hint', text: 'ثلاثة أسئلة من المحاضرة. خمّن حتى لو ما تعرف: التخمين قبل الدراسة يثبّت المعلومة بعدين. بدون درجات وبدون نقاط.' }),
    ...qs.map((q, qi) => {
      const fb = h('p', { class: 'pr-fb', role: 'status' });
      const btns = q.options.map((o, oi) => h('button', { type: 'button', class: 'btn opt', dir: 'auto', onclick: (e) => {
        btns.forEach((b, i) => { b.disabled = true; b.classList.toggle('pr-right', i === q.answer); b.classList.toggle('pr-wrong', i === oi && oi !== q.answer); });
        fb.textContent = (oi === q.answer ? 'صح. ' : 'مو هذا. الصحيح مظلّل. ') + q.explain; e.currentTarget.blur();
      } }, o));
      return h('article', { class: 'st-card' }, h('p', { dir: 'auto', class: 'st-stem', text: `${qi + 1}. ${q.stem}` }), h('div', { class: 'st-opts' }, btns), fb);
    }));
}

function sessionsBox(lec) {
  const plan = sessionPlan(lec); const done = new Set(st.sess[lec.id] || []);
  const title = (n) => lec.stages.find((s) => s.n === n)?.title_ar || '';
  return sec('خطة الجلسات للمحاضرة الطويلة',
    h('p', { class: 'hint', text: 'لا تذاكرها دفعة وحدة. جلسات قصيرة، وكل جلسة لها أربع خطوات ثابتة. علّم الجلسة إذا خلصتها.' }),
    ...plan.map((p, i) => {
      const box = h('input', { type: 'checkbox', checked: done.has(i), 'aria-label': `الجلسة ${i + 1} خلصت`, onchange: (e) => { const s = new Set(st.sess[lec.id] || []); if (e.target.checked) s.add(i); else s.delete(i); st.sess[lec.id] = [...s]; save(); } });
      return h('details', { class: 'pr-sess', open: i === 0 }, h('summary', null, box, h('b', { text: `الجلسة ${nf(i + 1)}` }), h('span', { class: 'hint', text: ` · حوالي ${nf(p.minutes)} دقيقة` })),
        h('ol', { class: 'pr-steps' },
          h('li', null, h('span', { text: 'دقيقتين قبل: اقرأ عناوين مراحل هالجلسة بس، وخمّن وش القصة.' }), h('ul', null, p.stages.map((n) => h('li', null, h('a', { href: `#lecture-${lec.id}-${n}`, text: title(n) }))))),
          h('li', { text: 'ذاكر المراحل بالترتيب. كل ما خلصت مرحلة جاوب أسئلتها قبل ما تنتقل.' }),
          h('li', null, h('span', { text: 'اقفل الشاشة واكتب من ذاكرتك أهم ثلاث نقاط في كل مرحلة. إذا وقفت، هذا هو الجزء اللي تعيده.' }), h('ul', null, p.stages.map((n) => h('li', { text: title(n) }))), h('a', { class: 'btn ghost', href: '#blurt', text: 'كاشف الفجوات' })),
          h('li', null, h('span', { text: 'قبل ما تنهي: افتح أخطاءك من الجلسة وصحّحها.' }), h('a', { class: 'btn ghost', href: '#mistakes', text: 'دفتر الأخطاء' }))));
    }));
}

export async function renderPrimer(id) {
  const lec = await getLecture(id); await loadEn(id); const root = h('div', { class: 'sl pr' });
  if (!lec) { root.append(h('h1', { text: 'التمهيد' }), h('p', { class: 'lead', text: 'هذي المحاضرة مو جاهزة بعد.' }), h('a', { class: 'btn', href: '#primer', text: 'كل التمهيدات' })); return root; }
  const P = PRIMERS[id]; const key = topicKeyOf(id); const nb = neighbours(TOPICS, WORLDS, id); const w = WORLDS[nb.world];
  const bank = (await loadBank()).filter((r) => r.t === key); const past = bank.filter((r) => (r.g || []).includes('past')).length;
  let tagged = 0; lec.stages.forEach((s) => s.blocks.forEach((_, i) => { if (doctorTags(id, s.n, i).includes('exam')) tagged += 1; }));
  const rd = h('div', { class: 'pr-read' }); const paintRead = () => rd.replaceChildren(readButton(id, paintRead)); paintRead();
  const objective = lec.stages[0].blocks.find((b) => /أهداف|لازم تقدر/.test(b.ar || ''));
  const prereqs = (P?.prereq || []).filter((x) => REGISTRY.some((l) => l.id === x && l.ready));

  root.append(
    getReturn() ? h('a', { class: 'btn mp-back', href: getReturn().hash, onclick: () => clearReturn() }, '← رجوع للمحاضرة') : null,
    h('p', { class: 'hint' }, h('a', { href: '#primer', text: 'كل التمهيدات' }), h('span', { text: ' · ' }), h('a', { href: '#modpath', text: 'مسار الموديولات' })),
    h('h1', { text: `تمهيد: ${lec.title_ar}` }),
    h('p', { class: 'lead' }, getUiLang() === 'en' ? null : h('span', { text: lec.title }), getUiLang() === 'en' ? null : h('span', { text: ' · ' }), h('span', { text: lec.doctor }), h('span', { text: ' · ' }), h('b', { text: `~${nf(minutesOf(lec))}` }), h('span', { text: ' دقيقة بالطريقة المقترحة' })),
    h('div', { class: 'row' }, h('a', { class: 'btn primary big', href: `#lecture-${id}`, text: 'ابدأ المحاضرة' }), rd));

  // The big picture: a plain walk through the whole lecture, so that reading it later feels like meeting old friends.
  const big = P?.big || (P?.hook ? [P.hook] : []);
  if (big.length) root.append(sec('الصورة الكبيرة قبل ما تبدأ', ...big.map((x) => h('p', { class: 'pr-hook', dir: 'auto', text: x }))));
  if (P?.flow) root.append(sec('السلسلة كلها بنفس واحد', h('ol', { class: 'pr-flow' }, P.flow.map((x) => h('li', { dir: 'auto', text: x })))));

  // Why memorise it: hand-written reasons first, then numbers that are counted from the site's own data (never guessed).
  const facts = [];
  facts.push(h('li', null, h('b', { text: nf(lec.stages.length) }), h('span', { text: ' مراحل، ' }), h('b', { text: nf(blocksOf(lec)) }), h('span', { text: ' فقرات، ' }), h('b', { text: nf((lec.questionPool || []).length) }), h('span', { text: ' سؤال تدريب.' })));
  if (bank.length) facts.push(h('li', null, h('b', { text: nf(bank.length) }), h('span', { text: ' سؤال في بنك الأسئلة على هالموضوع' + (past ? '، منها ' : '.') }), past ? h('b', { text: nf(past) }) : null, past ? h('span', { text: ' من اختبارات سابقة.' }) : null));
  if (tagged) facts.push(h('li', null, h('b', { text: nf(tagged) }), h('span', { text: ' فقرة أشّر عليها الدكتور في تسجيله إنها مهمة.' })));
  root.append(sec('ليش تحفظها؟', ...(P?.why?.length ? [h('ul', { class: 'pr-why' }, P.why.map((x) => h('li', { dir: 'auto', text: x })))] : []), h('ul', { class: 'pr-facts' }, facts),
    objective ? h('details', null, h('summary', { text: 'أهداف المحاضرة من الدكتور' }), h('p', { dir: 'auto', 'data-nt': '', text: (getUiLang() === 'en' && enFor(lec.id)?.blocks?.[`1.${lec.stages[0].blocks.indexOf(objective)}`]) || objective.ar })) : null));

  root.append(sec('خريطة المحاضرة: كل مرحلة وش فيها وليش هي هنا', h('ol', { class: 'pr-map' }, lec.stages.map((s, i) => h('li', null, h('a', { href: `#lecture-${id}-${s.n}`, text: s.title_ar }), h('small', { text: ` ${nf(s.blocks.length)}` }), P?.stages?.[i] ? h('p', { class: 'pr-sdesc', dir: 'auto', text: P.stages[i] }) : null)))));

  const found = P?.foundations ? null : termsIn(lec, DICTIONARY, 8);
  if (P?.foundations?.length) root.append(sec('المفاهيم اللي بتقابلك: وش هي وليش موجودة', h('dl', { class: 'pr-dl' }, P.foundations.flatMap((f) => [h('dt', { dir: 'auto', text: f.t }), h('dd', { dir: 'auto', text: f.plain }), f.why ? h('dd', { class: 'pr-why1', dir: 'auto', text: f.why }) : null]))));
  if (P?.links?.length) root.append(sec('كيف ترتبط بباقي الموديول', h('ul', { class: 'pr-why' }, P.links.map((x) => h('li', { dir: 'auto', text: x })))));
  else if (found?.length) root.append(sec('مصطلحات بتقابلك', h('p', { class: 'hint', text: 'من القاموس، حسب كثرة ظهورها في المحاضرة.' }), h('dl', { class: 'pr-dl' }, found.flatMap((f) => [h('dt', { dir: 'auto' }, h('span', { text: f.term }), h('span', { class: 'pr-ar', dir: 'auto', text: ` · ${f.ar}` })), h('dd', { dir: 'auto', text: f.def })]))));
  if (P?.confuse?.length) root.append(sec('أشياء تتداخل على الطلاب', h('dl', { class: 'pr-dl' }, P.confuse.flatMap((c) => [h('dt', { dir: 'auto', text: c.a }), h('dd', { dir: 'auto', text: c.diff })]))));

  if (nb.world) root.append(sec('مكانها في المسار', h('p', { class: 'lead' }, h('span', { text: MODULES.find((m) => m.id === (TOPICS[key].module || DEFAULT_MODULE))?.title_ar || '' }), h('span', { text: ' · ' }), h('span', { text: w.title_ar }), h('span', { text: ' · ' }), h('b', { text: `${nf(nb.index)}/${nf(nb.of)}` })),
    h('div', { class: 'row' },
      ...prereqs.map((x) => h('a', { class: 'btn ghost', href: `#primer-${x}`, text: `قبلها: ${TOPICS[topicKeyOf(x)].title_ar}` })),
      nb.prev && !prereqs.includes(nb.prev.id) && REGISTRY.some((l) => l.id === nb.prev.id && l.ready) ? h('a', { class: 'btn ghost', href: `#primer-${nb.prev.id}`, text: `السابقة: ${nb.prev.title_ar}` }) : null,
      nb.next && REGISTRY.some((l) => l.id === nb.next.id && l.ready) ? h('a', { class: 'btn ghost', href: `#primer-${nb.next.id}`, text: `التالية: ${nb.next.title_ar}` }) : null)));

  root.append(pretestBox(lec), sessionsBox(lec));
  return root;
}

export async function renderPrimerIndex() {
  const root = h('div', { class: 'sl pr' });
  root.append(h('h1', { text: 'التمهيد' }), h('p', { class: 'lead', text: 'قبل كل محاضرة: صفحة تعطيك الصورة الكبيرة وليش تحفظها، وأساسيات المصطلحات، وخطة جلسات للمحاضرات الطويلة. مرتبة حسب المادة وترتيب التشك ليست.' }),
    h('p', { class: 'hint', text: 'تمهيد مخصص: مكتوب لهالمحاضرة. تمهيد تلقائي: يُحسب من محتوى المحاضرة نفسها.' }));
  const lecs = await getStudyLectures();
  // Grouped by subject (same order as the side menu); in each subject the final lectures come first in checklist order.
  const row = (l) => h('a', { class: 'pr-row' + (st.read[l.id] ? ' done' : ''), href: `#primer-${l.id}` },
    h('b', { text: l.title_ar }), h('small', { text: `${nf(minutesOf(l))} دقيقة` }), h('small', { class: PRIMERS[l.id] ? 'pr-tag on' : 'pr-tag', text: PRIMERS[l.id] ? 'تمهيد مخصص' : 'تمهيد تلقائي' }), st.read[l.id] ? h('small', { class: 'pr-tag ok', text: 'قرأته' }) : null);
  for (const m of MODULES) {
    const mine = lecs.filter((l) => (TOPICS[topicKeyOf(l.id)]?.module || DEFAULT_MODULE) === m.id);
    if (!mine.length) continue;
    root.append(h('h2', { class: 'pr-h', text: m.title_ar }));
    for (const [wid, W] of Object.entries(WORLDS)) {
      if (W.standalone) continue;
      const [exam, out] = splitByFinal(W.topics.filter((t) => mine.some((l) => topicKeyOf(l.id) === t)));
      if (!exam.length && !out.length) continue;
      const lecOf = (t) => mine.find((l) => topicKeyOf(l.id) === t);
      root.append(h('h3', { class: 'pr-subj', style: { '--world': W.color }, 'data-world': wid }, h('span', { 'aria-hidden': 'true', text: `${W.icon} ` }), h('span', { text: W.title_ar })),
        h('div', { class: 'pr-list' }, exam.map((t) => row(lecOf(t)))),
        out.length ? h('p', { class: 'hint', text: 'خارج الفاينل (للاطلاع فقط)' }) : null,
        out.length ? h('div', { class: 'pr-list lec-out' }, out.map((t) => row(lecOf(t)))) : null);
    }
  }
  return root;
}
