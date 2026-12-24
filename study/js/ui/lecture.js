import { doctorTags, doctorFocus, DOCTOR_TAGS, DOCTOR_ORDER } from '../core/doctor.js';
import { getUiLang } from './uilang.js';
import { setReturn } from '../core/return-to.js';
import { hitFor } from '../core/qhits.js';
import { shortInfo, shortStage, shortBlock, shortQuestion, shortModel } from '../core/short.js';
import { h, clear } from './dom.js';
import { autoCheckLecture } from '../core/checklist.js';
import { renderQuestion } from './question.js';
import { renderSession, pickRandom } from './session.js';
import { renderMindmap } from './mindmap.js';
import { audio } from './audio.js';
import { evaluateAchievements } from '../core/achievements.js';
import { toast, confetti, banner, announceAchievements } from './celebrate.js';
import { LABS } from '../../data/labs/index.js';
import { hasAnim, loadAnim } from '../../data/anims/index.js';
import { renderAnim } from './anim.js';
import { primeSound } from './anim-sound.js';
import { REGISTRY } from '../../data/registry.js';
import { renderLab } from './lab.js';
import { worldArt } from './worldart.js';
import { richBlock, answerList, recallOn, setRecall } from './richlist.js';
import { starButton } from './starx.js';
import { adviceButton } from './advice.js';
import { setGapStart } from '../../../shared/gap-ui.js';
import { loadDeep } from '../../data/deep/index.js';
import { getLang, setLang, loadEn, enFor } from './lang.js';
import { enBlock } from '../core/i18n.js';
import { TOPICS } from '../../data/topics.js';

import { openViewer, pad, slideSrc, openInfo, ensureSlides } from './viewer.js';
import { openSlides } from './slides.js';

// Stage thumbnails: the page opens at once and the pictures fill in when the lecture's slide pack has arrived.
function slideThumb(id, n) {
  const img = h('img', { alt: `السلايد ${n}`, loading: 'lazy', onerror: (e) => { e.currentTarget.replaceWith(h('span', { class: 'noimg', text: `ص${n}` })); } });
  ensureSlides(id).then(() => { img.src = slideSrc(id, n); });
  return img;
}
import { SLIDE_COUNTS } from '../../data/slides/meta.js';
import { renderPracticePanel } from './practice.js';
import { openHandoff } from './handoff.js';
import { BANK } from '../../data/bank.js';
import { MOCKMID } from '../../data/banks/mockmid.js';

const DOC_TAGS = { hl: '🖍 من تحديد الدكتور', note: '✍️ ملاحظة بخط الدكتور', vimp: '⭐ مهم جداً حسب الدكتور' };
let onlyDoc = false;
let onlyShort = false;

function focusChips(lec, n, i) {
  const x = hitFor(lec, n, i); if (!x) return [];
  const c = [];
  if (x.predict) c.push(h('span', { class: 'dchip fx-predict', title: 'توقع من الموقع (مو من الدكتور): من تركيز الدكتور وأسئلة البنك والتدريب', text: '🎯 متوقع' }));
  if (x.bank) c.push(h('span', { class: 'dchip fx-bank', title: 'ورد عليها سؤال في بنك الأسئلة' }, '🏦 ورد بالبنك', x.bank > 1 ? ' ×' + x.bank : ''));
  if (x.drill) c.push(h('span', { class: 'dchip fx-drill', title: 'ورد عليها سؤال في تدريب المحاضرة' }, '📝 تدريب', ' ×' + x.drill));
  return c;
}
export function renderLecture(lec, { progress, stage: startStage, tab: startTab, anchor = null }) {
  if (anchor) { onlyDoc = false; onlyShort = false; }   // a box opened from the starred list must not be filtered away
  const topicId = REGISTRY.find((l) => l.id === lec.id)?.topic;
  const total = lec.stages.length;
  const done = () => new Set(progress.state.lectures[lec.id]?.stagesDone || []);
  let tab = startTab === 'lab' && LABS[lec.id] ? 'lab' : startTab === 'anim' && hasAnim(lec) ? 'anim' : 'learn';
  let cur = startStage && startStage >= 1 && startStage <= total ? startStage : (lec.stages.find((s) => !done().has(s.n)) || lec.stages[0]).n;

  const root = h('div', { class: 'lecture' });
  const head = h('div', { class: 'lec-head' });
  const body = h('div', { class: 'lec-body' });
  root.append(head, body);
  const go = (page) => openViewer(lec.id, [page], 0);
  // Explanation language: one tap flips every block of this lecture (English text lives in data/en/).
  let xl = getLang('explain'); let EN = enFor(lec.id);
  loadEn(lec.id).then((d) => { EN = d; if (xl === 'en') draw(); });

  // Flip the explanation language without losing the reader's place: remember the first visible block, redraw, then scroll it back to the same spot.
  function toggleLang() {
    const spot = [...body.querySelectorAll('[data-anchor]')].find((el) => el.getBoundingClientRect().bottom > 70);
    const key = spot && spot.dataset.anchor; const top = spot ? spot.getBoundingClientRect().top : 0; const y0 = window.scrollY;
    xl = xl === 'en' ? 'ar' : 'en'; setLang('explain', xl); audio.play('tick'); draw();
    const again = key && body.querySelector(`[data-anchor="${key}"]`);
    window.scrollTo({ top: again ? Math.max(0, window.scrollY + again.getBoundingClientRect().top - top) : y0 });
  }
  // A small floating switch that stays on screen while you read, so you never scroll up just to change language.
  const fab = h('button', { type: 'button', class: 'lang-fab', 'aria-label': 'غيّر لغة الشرح بين العربي والإنجليزي', onclick: toggleLang });
  function drawFab() {
    fab.setAttribute('aria-pressed', String(xl === 'en'));
    fab.replaceChildren(h('span', { class: xl === 'ar' ? 'on' : '', text: 'ع' }), h('span', { class: xl === 'en' ? 'on' : '', text: 'EN' }));
  }
  root.append(fab);
  // The same switch beside every stage title, so it is seen before reading starts.
  const langSwitch = () => h('button', { type: 'button', class: 'lang-top', 'aria-label': 'غيّر لغة الشرح بين العربي والإنجليزي', 'aria-pressed': String(xl === 'en'), onclick: toggleLang }, h('span', { class: xl === 'ar' ? 'on' : '', text: 'ع' }), h('span', { class: xl === 'en' ? 'on' : '', text: 'EN' }));
  // Always on screen: it used to hide while scrolling down and stayed hidden, so the switch looked deleted.
  if (startTab === 'lab' || startTab === 'anim') setTimeout(() => head.querySelector('.tabs')?.scrollIntoView({ block: 'start' }), 80);

  function drawHead() {
    const d = done().size;
    clear(head).append(
      h('a', { class: 'back', href: topicId ? `#topic-${topicId}` : '#home' }, '← صفحة الموضوع'),
      h('div', { class: 'world-hero' }, h('div', null, h('h1', { text: lec.title_ar }), h('p', { class: 'sub', text: getUiLang() === 'en' ? lec.doctor : `${lec.title} · ${lec.doctor}` }), SLIDE_COUNTS[lec.id] ? h('a', { class: 'btn sl-open', href: `#slides-${lec.id}`, onclick: (e) => { if (openSlides(lec.id)) e.preventDefault(); } }, '🖼 كل سلايدات المحاضرة') : null, h('a', { class: 'btn sl-open', href: `#primer-${lec.id}`, onclick: () => setReturn(`#lecture-${lec.id}`, lec.id) }, 'تمهيد المحاضرة'), h('a', { class: 'btn sl-open', href: '#modpath', onclick: () => setReturn(`#lecture-${lec.id}`, lec.id) }, '🧭 مسار الموديول'), h('a', { class: 'btn sl-open', href: '#blurt', onclick: () => setGapStart(lec.id) }, '🕳️ اكشف فجواتك'), adviceButton(lec.id)), topicId ? worldArt(TOPICS[topicId].world) : null),
      h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': String(d), 'aria-valuemax': String(total) }, h('i', { style: { width: `${(d / total) * 100}%` } })),
      h('p', { class: 'sub', text: `${d} من ${total} مراحل` }),
      h('button', { type: 'button', class: 'btn ho-open', onclick: () => openHandoff(lec, { progress }) }, '📋 هاند أوف المحاضرة'),
      shortInfo(lec.id) ? h('div', { class: 'short-banner' }, h('b', { text: `⚡ ${shortInfo(lec.id).label_ar}` }), h('span', { text: shortInfo(lec.id).hint_ar })) : null,
      h('nav', { class: 'tabs', role: 'tablist' }, [['learn', 'الشرح'], ['map', 'الخريطة الذهنية'], ['practice', 'بنك الأسئلة'], ...(shortModel(lec.id).length ? [['model', '⚡ جواب الشورت']] : []), ...(hasAnim(lec) ? [['anim', 'أنيميشن']] : []), ...(LABS[lec.id] ? [['lab', 'المختبر (اختياري)']] : [])].map(([k, label]) =>
        h('button', { type: 'button', role: 'tab', class: 'tab' + (tab === k ? ' on' : ''), 'aria-selected': String(tab === k), onclick: () => { tab = k; audio.play('tick'); if (k === 'anim') primeSound(); draw(); } }, label))));
  }

  function stageView() {
    const s = lec.stages.find((x) => x.n === cur);
    const isDone = done().has(s.n);
    const wrap = h('div', { class: 'stage', style: { '--sa': `var(--a${((s.n - 1) % 4) + 1}, var(--eosin))` } });
    wrap.append(h('div', { class: 'rail', role: 'tablist', 'aria-label': 'المراحل' }, lec.stages.map((x) =>
      h('button', { type: 'button', style: { '--sa': `var(--a${((x.n - 1) % 4) + 1}, var(--eosin))` }, class: 'rail-i' + (x.n === cur ? ' on' : '') + (done().has(x.n) ? ' done' : ''), onclick: () => { cur = x.n; draw(); window.scrollTo({ top: 0 }); } },
        h('b', { text: done().has(x.n) ? '✓' : String(x.n) }), h('span', { text: x.title_ar + (shortStage(lec.id, x.n) ? ' ⚡' : '') })))));

    wrap.append(h('div', { class: 'stage-top' }, h('h2', { class: 'stage-title', text: s.title_ar }), langSwitch()));
    wrap.append(h('p', { class: 'fx-legend', text: '⭐ من الدكتور. 🎯 🏦 📝 تحليل من الموقع للأسئلة (مو من الدكتور).' }));
    const hasShort = shortStage(lec.id, s.n);
    if (hasShort) wrap.append(h('button', { type: 'button', class: 'btn shortfilter' + (onlyShort ? ' on' : ''), 'aria-pressed': String(onlyShort), onclick: () => { onlyShort = !onlyShort; draw(); } }, onlyShort ? '⚡ أعرض كل الشرح' : '⚡ أعرض الشورت فقط'));
    if (hasShort) wrap.append(h('button', { type: 'button', class: 'btn recallfilter' + (recallOn() ? ' on' : ''), 'aria-pressed': String(recallOn()), onclick: () => { setRecall(!recallOn()); audio.play('tick'); draw(); } }, recallOn() ? '🧠 تذكّر ثم اكشف: شغّال' : '🧠 تذكّر ثم اكشف: متوقف'));
    const hasDoc = s.blocks.some((b, bi) => b.tag || doctorFocus(lec.id, s.n, bi));
    if (hasDoc) wrap.append(h('button', { type: 'button', class: 'btn docfilter' + (onlyDoc ? ' on' : ''), 'aria-pressed': String(onlyDoc), onclick: () => { onlyDoc = !onlyDoc; draw(); } }, onlyDoc ? '⭐ أعرض كل الشرح' : '⭐ أعرض ما حدده الدكتور فقط'));
    s.blocks.forEach((b) => {
      if (onlyDoc && hasDoc && !b.tag && !doctorFocus(lec.id, s.n, s.blocks.indexOf(b))) return;
      const isShort = shortBlock(lec.id, s.n, s.blocks.indexOf(b));
      if (onlyShort && hasShort && !isShort) return;
      const card = h('article', { class: `blk ${b.kind}${b.tag ? ' doc doc-' + b.tag : ''}${isShort ? ' shortb' : ''}`, 'data-anchor': `b${s.n}.${s.blocks.indexOf(b)}` },
        h('div', { class: 'tag' }, b.kind === 'source' ? `من المحاضرة · ص${b.page}` : 'شرح إضافي',
          h('span', { class: 'dgroup' },
          b.tag ? h('span', { class: `dchip ${b.tag}`, text: DOC_TAGS[b.tag] }) : null,
          ...DOCTOR_ORDER.filter((k) => doctorTags(lec.id, s.n, s.blocks.indexOf(b)).includes(k)).map((k) => h('span', { class: `dchip dt-${k}`, title: DOCTOR_TAGS[k].ar, text: `${DOCTOR_TAGS[k].icon} ${DOCTOR_TAGS[k].ar}` })),
          isShort ? h('span', { class: 'dchip short', text: '⚡ شورت' }) : null,
          ...focusChips(lec, s.n, s.blocks.indexOf(b)))),
        xl === 'en' && enBlock(EN, s.n, s.blocks.indexOf(b)) ? richBlock(enBlock(EN, s.n, s.blocks.indexOf(b)), { dir: 'ltr', recall: isShort && recallOn() }) : richBlock(b.ar, { recall: isShort && recallOn() }));
      if (xl === 'en' && !enBlock(EN, s.n, s.blocks.indexOf(b))) card.append(h('small', { class: 'noen', text: 'الترجمة الإنجليزية لهذا الجزء لم تُضف بعد، فعرضته بالعربي.' }));
      else if (xl === 'en') card.classList.add('en-text');
      if (b.en) card.append(h('div', { class: 'terms', dir: 'ltr' }, b.en.split(' · ').map((t) => h('span', { text: t }))));
      const bi = s.blocks.indexOf(b); const inf = lec.info && lec.info[`${s.n}.${bi}`]; const mnI = lec.mn && lec.mn.m[`${s.n}.${bi}`];
      if (inf || mnI) {
        card.classList.add('has-i');
        const ib = h('button', { type: 'button', class: 'blk-i', 'aria-label': 'شرح موسّع لهذه الفقرة', title: 'شرح موسّع', onclick: async () => { audio.play('tick'); const deep = (await loadDeep(lec.id).catch(() => null))?.[`${s.n}.${bi}`]; openInfo({ info: inf || { ar: '', en: '' }, deep, mn: mnI, saga: lec.mn && lec.mn.saga, lang: xl, labels: lec.infoL || {}, quote: xl === 'en' && enBlock(EN, s.n, bi) ? enBlock(EN, s.n, bi) : b.ar, onClose: () => ib.focus() }); } }, mnI ? '🧠 نيمونيك' : 'i');
        if (mnI) { ib.classList.add('mn'); ib.setAttribute('aria-label', 'نيمونيك للحفظ وشرح موسّع'); }
        card.append(ib);
      }
      card.querySelector('.dgroup').before(starButton(progress, lec, s.n, bi));
      if (b.kind === 'source') card.querySelector('.dgroup').before(h('button', { type: 'button', class: 'src', onclick: () => go(b.page), 'aria-label': `افتح السلايد ${b.page}` }, 'السلايد'));
      wrap.append(card);
    });

    if (s.slides && s.slides.length) {
      wrap.append(h('h3', { class: 'sect', text: 'سلايدات هالمرحلة' }),
        h('div', { class: 'slides' }, s.slides.map((n, idx) =>
          h('button', { type: 'button', class: 'thumb', onclick: () => openViewer(lec.id, s.slides, idx), 'aria-label': `السلايد ${n}` },
            slideThumb(lec.id, n),
            h('span', { text: `ص${n}` })))));
    }

    const checks = s.check || [];
    const box = h('section', { class: 'checks' }, h('h3', { class: 'sect', text: 'اختبر فهمك' }));
    let ci = Math.max(0, checks.findIndex((q) => !progress.state.answered[q.id]));
    if (ci === -1) ci = 0;
    const slot = h('div');
    const allAnswered = () => checks.every((q) => progress.state.answered[q.id]);
    const finishBtn = h('button', { type: 'button', class: 'btn primary big', onclick: finish }, isDone ? 'مرحلة منتهية، المرحلة التالية' : 'أنهِ المرحلة');

    function drawCheck(follow = true) { // follow=false on a plain redraw (opening, language switch): never drag the reader down to the question
      // Swapping question -> next question empties the slot for a moment, and iPad Safari clamps the scroll position to the shorter page and leaves the reader above the new question.
      // Hold the old height while swapping, then bring the new question into view if it is not.
      slot.style.minHeight = slot.offsetHeight + 'px';
      const y0 = window.scrollY;
      drawCheckInner();
      window.scrollTo(0, y0);
      requestAnimationFrame(() => {
        slot.style.minHeight = '';
        if (!follow) return;
        const r = slot.getBoundingClientRect();
        if (r.top < 60 || r.top > window.innerHeight * 0.6) window.scrollTo({ top: Math.max(0, window.scrollY + r.top - 76), behavior: 'smooth' });
      });
    }
    function drawCheckInner() {
      clear(slot);
      if (ci >= checks.length) {
        slot.append(h('p', { class: 'hint', text: 'خلّصت أسئلة المرحلة.' }));
        return;
      }
      slot.append(h('div', { class: 'sess-count', text: `سؤال ${ci + 1} من ${checks.length}` }),
        renderQuestion(checks[ci], { progress, onGo: go, pos: `${ci + 1}/${checks.length}`, onPrev: ci > 0 ? () => { ci -= 1; drawCheck(); sync(); } : null, onFwd: ci < checks.length - 1 ? () => { ci += 1; drawCheck(); sync(); } : null, nextLabel: ci === checks.length - 1 ? 'تمام' : 'السؤال التالي', onNext: () => { ci += 1; drawCheck(); sync(); } }));
    }
    function sync() { finishBtn.hidden = !(allAnswered() || isDone) || ci < checks.length && !isDone; }
    function finish() {
      const before = done().size;
      const xp = progress.completeStage(lec.id, s.n, total);
      if (xp) { audio.play('stage'); toast(`أنهيت المرحلة ${s.n}: +${xp} XP`, 'gold'); }
      if (done().size === total && before < total) { autoCheckLecture(progress, lec.id); confetti(80); banner('خلّصت المحاضرة كاملة', lec.title_ar); }
      announceAchievements(evaluateAchievements(progress));
      const next = lec.stages.find((x) => x.n > s.n) || lec.stages.find((x) => !done().has(x.n));
      if (next && next.n !== s.n) cur = next.n;
      draw(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    drawCheck(false); sync();
    box.append(slot, finishBtn);
    wrap.append(box);
    return wrap;
  }

  // Model answers for the short exam: the learner tries first, then reveals the short answer.
  function modelView() {
    const wrap = h('div', { class: 'modelv' });
    wrap.append(h('p', { class: 'lead', text: 'أجوبة نموذجية قصيرة بصيغة جواب الطالب. جاوب في بالك أولاً، ثم اكشف الجواب وقارن.' }));
    wrap.append(h('a', { class: 'sf-banner', href: '#shortfile' }, h('b', { text: '⚡ ملف الشورت للفاينل' }), h('span', { text: 'أسئلة المواضيع المعلنة للشورت' })));
    shortModel(lec.id).forEach((m, i) => {
      const useEn = xl === 'en' && m.a_en;
      const tbl = m.table_ar && (useEn ? m.table_en : m.table_ar);
      const note = m.note_ar && (useEn ? m.note_en : m.note_ar);
      const lines = useEn ? m.a_en : m.a;
      // The answer's points show as covered numbered rows: recall each one, then tap it. A table or note stays behind the button.
      const list = lines.length ? answerList(lines, { question: useEn && m.q_en ? m.q_en : m.q, dir: useEn ? 'ltr' : null }) : null;
      const extra = tbl || note ? h('div', { class: 'mans' + (useEn ? ' en' : ''), dir: useEn ? 'ltr' : null, hidden: '' },
        tbl ? h('table', { class: 'mmtable' }, h('thead', null, h('tr', null, tbl.cols.map((c) => h('th', { text: c })))), h('tbody', null, tbl.rows.map((r) => h('tr', null, r.map((c, ci) => (ci === 0 ? h('th', { scope: 'row', text: c }) : h('td', { text: c })))))) ) : null,
        note ? h('p', { class: 'hint', text: note }) : null) : null;
      const btn = h('button', { type: 'button', class: 'btn', 'aria-expanded': 'false' }, list ? 'اكشف الكل' : 'اكشف الجواب');
      let open = false;
      btn.onclick = () => { open = !open; list?.setAll(open); if (extra) extra.hidden = !open; btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'أخفِ الجواب' : list ? 'اكشف الكل' : 'اكشف الجواب'; audio.play('tick'); };
      const read = h('button', { type: 'button', class: 'btn linkish' }, 'اقرأ الشرح');
      read.onclick = () => { tab = 'learn'; cur = m.st; draw(); window.scrollTo({ top: 0 }); };
      wrap.append(h('article', { class: 'mcard' }, m.mm ? h('span', { class: 'tag hot', text: 'Mock Mid Question' }) : null, h('b', { class: 'mq' + (xl === 'en' && m.q_en ? ' en' : ''), dir: m.mm ? 'auto' : (xl === 'en' && m.q_en ? 'ltr' : null), text: `${i + 1}. ${xl === 'en' && m.q_en ? m.q_en : m.q}` }), list, extra, h('div', { class: 'cta-row' }, btn, read)));
    });
    return wrap;
  }

  let running = null;
  function practiceView() {
    if (running && running.querySelector('.session') && !running.querySelector('.session .summary')) return running;
    const wrap = h('div', { class: 'practice' });
    running = wrap;
    const start = (qs, title) => { clear(wrap).append(renderSession(qs, { progress, onGo: go, title, onDone: () => { draw(); } })); };
    const ans = progress.state.answered;
    const wrong = lec.questionPool.filter((q) => ans[q.id] && !ans[q.id].correct);
    const fresh = lec.questionPool.filter((q) => !ans[q.id]);
    // New questions first; then missed ones; then correct ones, oldest first. Never the same ones again while others are unseen.
    const pickTen = () => {
      const rest = lec.questionPool.filter((q) => ans[q.id]).sort((a, b) => (ans[a.id].correct - ans[b.id].correct) || (ans[a.id].at - ans[b.id].at));
      return [...pickRandom(fresh, 10), ...rest].slice(0, 10);
    };
    // Every question of the lecture in one session: new ones first (shuffled), then the ones you have answered, weakest and oldest first.
    const pickAllQs = () => [...pickRandom(fresh, fresh.length), ...lec.questionPool.filter((q) => ans[q.id]).sort((a, b) => (ans[a.id].correct - ans[b.id].correct) || (ans[a.id].at - ans[b.id].at))];
    const shortQs = shortInfo(lec.id) ? lec.questionPool.filter((q) => shortQuestion(lec.id, q, lec)) : [];
    wrap.append(
      h('p', { class: 'lead', text: `أسئلة المحاضرة (${lec.questionPool.length} سؤال): أنا كتبتها من سلايدات الدكتور بعد الشرح. تبدأ لك بالأسئلة الجديدة اللي ما جاوبتها، وما تعيد سؤالاً إلا إذا خلصت الباقي. كل إجابة صحيحة من أول مرة تعطيك XP وتوكنز.` }),
      h('div', { class: 'cta-row' },
        h('button', { type: 'button', class: 'btn primary big', onclick: () => start(pickTen(), 'جلسة تدريب') }, 'ابدأ جلسة من 10 أسئلة'),
        lec.questionPool.length > 10 ? h('button', { type: 'button', class: 'btn big', onclick: () => start(pickAllQs(), 'كل أسئلة المحاضرة') }, `الكل (${lec.questionPool.length})`) : null,
        shortQs.length ? h('button', { type: 'button', class: 'btn big shortfilter on', onclick: () => start(pickRandom(shortQs, Math.min(10, shortQs.length)), 'جلسة الشورت') }, `⚡ جلسة الشورت (${shortQs.length} سؤال)`) : null,
        wrong.length ? h('button', { type: 'button', class: 'btn big', onclick: () => start(wrong, 'أسئلة أخطأت فيها') }, `راجع أخطائي (${wrong.length})`) : null),
      h('p', { class: 'sub', text: `أجبت على ${Object.keys(progress.state.answered).filter((id) => lec.questionPool.some((q) => q.id === id)).length} من ${lec.questionPool.length}${fresh.length ? ` · باقي ${fresh.length} جديد` : ' · خلصت كل الأسئلة الجديدة'}` }));
    const bankRows = [...BANK, ...MOCKMID].filter((r) => r.t === lec.id);
    if (bankRows.length) wrap.append(renderPracticePanel(bankRows, { progress, label: 'بنك التجميعات', onDone: () => draw() }));
    return wrap;
  }

  function draw() {
    // remember the reading spot so the home page can offer to continue (device only, not progress data)
    try { localStorage.setItem('mq_last_v1', JSON.stringify({ id: lec.id, stage: cur, en: lec.title, ar: lec.title_ar })); } catch { /* storage unavailable */ }
    drawHead(); drawFab();
    if (tab === 'anim') {
      clear(body).append(h('div', { class: 'anim-skel', role: 'status' }, h('i', { }), h('span', { text: 'جاري تجهيز الأنيميشن…' })));
      const mine = tab;
      loadAnim(lec).then((def) => renderAnim(def, go, { onQuiz: () => { tab = 'practice'; draw(); head.scrollIntoView({ block: 'start' }); } })).then((v) => { if (tab === mine) clear(body).append(v); })
        .catch(() => { if (tab === mine) clear(body).append(h('p', { class: 'hint', text: 'تعذّر تحميل الأنيميشن. بقية المحاضرة تعمل طبيعي.' })); });
      return;
    }
    if (tab === 'lab') {
      clear(body).append(h('div', { class: 'loading', text: 'جاري تجهيز المختبر…' }));
      const mine = tab;
      LABS[lec.id].load().then((m) => renderLab(m.default, go)).then((v) => { if (tab === mine) clear(body).append(v); })
        .catch(() => { if (tab === mine) clear(body).append(h('p', { class: 'hint', text: 'تعذّر تحميل المختبر. بقية المحاضرة تعمل طبيعي.' })); });
      return;
    }
    clear(body).append(tab === 'learn' ? stageView() : tab === 'map' ? renderMindmap(lec.mindmap) : tab === 'model' ? modelView() : practiceView());
  }
  draw();
  return root;
}
