import { h } from './dom.js';
import { publicQuestion, gradeAnswer, applyHint, matchMarks, matchGroups } from '../core/questions.js';
import { useItem } from '../core/economy.js';
import { evaluateAchievements } from '../core/achievements.js';
import { audio } from './audio.js';
import { toast, floatXp, confetti, announceAchievements } from './celebrate.js';
import { tagChips } from '../core/bank.js';
import { questionTable, checkQuestionEn } from '../core/i18n.js';
import { openViewer } from './viewer.js';
import { BANK_NOTES, DEFAULT_NOTE } from '../../data/banks/notes.js';
import { BANK_SLIDES } from '../../data/banks/slides.js';
import { isMarked } from '../core/marks.js';
import { reportsByOthers, onReports } from './qflags.js';
import { getLang, setLang, qEn, loadAllEn, hasEnQuestions } from './lang.js';
import { QSTARS } from '../../data/qstars.js';
import { qxFor, ensureQx } from './qx.js';

// Expected-question stars (site analysis from doctor tags, tahdeed, bank repeats; NOT the doctor's words).
const XS_LABEL = { 4: 'جبّار: متوقع جداً بالاختبار', 3: 'متوقع بقوة', 2: 'متوقع', 1: 'محتمل' };
export const xStars = (id) => QSTARS[id] || 0;

const have = (p, id) => (p.state.inventory[id] || 0) > 0;

// Renders one question. `q` is the FULL question (kept in memory); the DOM only ever
// receives the public form until the learner has answered.
export function renderQuestion(q, { progress, onNext, nextLabel = 'التالي', onGo, onPrev, onFwd, pos }) {
  let pq = publicQuestion(q);
  let answered = false;
  let hinted = false;
  let retried = false;
  const root = h('div', { class: `q q-${q.type}` });

  // local interaction state
  let picked = [];            // order
  let assign = {};            // match: leftIndex -> index in pq.right (by position, so identical answer texts stay separate)
  let sel = null;             // match: selected left index
  let noteOpen = false;       // unverified bank question: short note shown

  // English layer: grading always runs on the Arabic original; only the shown text is swapped.
  let eq = null; let tr = new Map(); let qlang = getLang('quiz');
  const refreshEn = () => { const e = qEn(q.id, q.lec); eq = e && !checkQuestionEn(q, e) ? e : null; tr = questionTable(q, eq); };
  refreshEn();
  const isEn = () => qlang === 'en' && !!eq;
  // Bank questions are written in English; their Arabic text (and every question's per-option "why") lives in data/qx.
  let x = qxFor(q);
  const bankAr = () => !!(q.bank && qlang === 'ar' && x?.ar);
  // The language the learner is reading this question in right now.
  const shownEn = () => (q.bank ? !bankAr() : isEn());
  const arOpt = (s) => { const i = q.options.indexOf(s); return i >= 0 && x.ar.options?.[i] ? x.ar.options[i] : s; };
  const T = (s) => (bankAr() ? arOpt(s) : (isEn() && tr.get(s)) || s);

  function submit(answer, anchor) {
    if (answered) return;
    answered = true;
    const g = gradeAnswer(q, answer);
    const before = progress.state.level;
    // Unverified bank questions never count: no progress, no XP.
    const r = q.bank?.unverified ? { xp: 0 } : progress.recordAnswer(q.id, g.correct);
    audio.play(g.correct ? 'correct' : 'wrong');
    if (r.xp) floatXp(anchor, `+${r.xp} XP`);
    announceAchievements(evaluateAchievements(progress));
    if (progress.state.level > before) { audio.play('level'); confetti(60); toast(`مستوى جديد: ${progress.state.level}`, 'gold', 3200); }
    draw(answer, g);
  }

  function chooseOpt(opt, el) { submit(opt, el); }

  function body(answer, g) {
    const locked = answered;
    if (q.type === 'mcq' || q.type === 'case') {
      const right = q.options[q.a];
      return h('div', { class: 'opts' }, pq.options.map((o) => {
        let cls = 'opt';
        if (locked) { if (o === right) cls += ' right'; else if (o === answer) cls += ' wrong'; else cls += ' dim'; }
        const b = h('button', { class: cls, type: 'button', dir: q.bank && !bankAr() ? 'auto' : null, disabled: locked, onclick: (e) => chooseOpt(o, e.currentTarget) }, h('span', { text: T(o) }));
        return b;
      }));
    }
    if (q.type === 'order') {
      const pool = pq.items.filter((i) => !picked.includes(i));
      return h('div', { class: 'order' },
        h('ol', { class: 'picked' }, picked.length ? picked.map((i, idx) => h('li', null, h('button', { type: 'button', class: 'chip on', disabled: locked, onclick: () => { picked.splice(idx, 1); draw(); } }, T(i)))) : h('li', { class: 'hint', text: 'اضغط العناصر بالترتيب الصحيح' })),
        h('div', { class: 'chips' }, pool.map((i) => h('button', { type: 'button', class: 'chip', disabled: locked, onclick: () => { picked.push(i); audio.play('tick'); draw(); } }, T(i)))),
        locked ? null : h('button', { class: 'btn primary', type: 'button', disabled: picked.length !== pq.items.length, onclick: (e) => submit([...picked], e.currentTarget) }, 'تأكيد الترتيب'),
      );
    }
    // match
    const used = Object.values(assign);
    return h('div', { class: 'match' },
      h('div', { class: 'rows' }, pq.left.map((l, i) => {
        let cls = 'mrow'; if (sel === i && !locked) cls += ' sel';
        if (locked) cls += matchMarks(q, answer)[i] ? ' right' : ' wrong';
        return h('button', { type: 'button', class: cls, disabled: locked, onclick: () => { sel = i; draw(); } },
          h('span', { class: 'l', text: T(l) }), h('span', { class: 'r', text: (i in assign ? T(pq.right[assign[i]]) : '') || (locked ? '' : '…') }));
      })),
      h('div', { class: 'chips' }, pq.right.map((r, ri) => h('button', { type: 'button', class: 'chip' + (used.includes(ri) ? ' used' : ''), disabled: locked || sel === null, onclick: () => {
        for (const k of Object.keys(assign)) if (assign[k] === ri) delete assign[k];
        assign[sel] = ri; audio.play('tick');
        const next = pq.left.findIndex((_, i) => !(i in assign));
        sel = next === -1 ? null : next; draw();
      } }, T(r)))),
      locked ? null : h('button', { class: 'btn primary', type: 'button', disabled: Object.keys(assign).length !== pq.left.length, onclick: (e) => submit(pq.left.map((_, i) => pq.right[assign[i]]), e.currentTarget) }, 'تأكيد المطابقة'),
    );
  }

  function feedback(g) {
    const E = shownEn();
    const kids = [h('strong', { class: 'verdict', text: E ? (g.correct ? 'Correct' : 'Incorrect') : (g.correct ? 'إجابة صحيحة' : 'إجابة غير صحيحة') })];
    if (!g.correct) {
      if (q.type === 'order') kids.push(h('p', { class: 'ans', text: `${E ? 'Correct order' : 'الترتيب الصحيح'}: ${q.a.map(T).join(' → ')}` }));
      if (q.type === 'match') kids.push(h('p', { class: 'ans', text: `${E ? 'Correct matches' : 'المطابقة الصحيحة'}: ${matchGroups(q).map(([l, rs]) => `${T(q.a.find((p) => p[0].startsWith(l))[0])} = ${rs.map(T).join(E ? ', ' : '، ')}`).join(' · ')}` }));
    }
    // A wrong answer always gets the same three things: what you chose, what was right, and why.
    if (!g.correct && (q.type === 'mcq' || q.type === 'case')) {
      kids.push(h('p', { class: 'ans mine', dir: 'auto', text: `${E ? 'Your answer' : 'إجابتك'}: ${T(last.answer)}` }));
      kids.push(h('p', { class: 'ans', dir: 'auto', text: `${E ? 'Correct answer' : 'الإجابة الصحيحة'}: ${T(q.options[q.a])}` }));
    }
    // Per-option explanations: why the right answer is right, and why the option you picked is wrong.
    const w = x?.w && (q.type === 'mcq' || q.type === 'case') ? x.w[E ? 1 : 0] : null;
    const iRight = q.a; const iMine = q.options.indexOf(last.answer);
    if (w && w[iRight]) {
      if (!g.correct && iMine >= 0 && w[iMine]) {
        kids.push(h('strong', { class: 'why why-no', text: E ? 'Why your answer is wrong' : 'ليش اختيارك غلط' }));
        kids.push(h('p', { class: 'why-t', dir: 'auto', text: w[iMine] }));
      }
      kids.push(h('strong', { class: 'why why-ok', text: E ? 'Why the right answer is right' : 'ليش الإجابة الصحيحة صح' }));
      kids.push(h('p', { class: 'why-t', dir: 'auto', text: w[iRight] }));
    } else {
      const why = q.bank ? (E ? (q.explain_en || g.explain_ar) : g.explain_ar) : (E ? eq.explain : g.explain_ar);
      if (why) {
        kids.push(h('strong', { class: 'why', text: g.correct ? (E ? 'Why this is right' : 'ليش هذا صح') : (E ? 'Why your answer is wrong and the right one is right' : 'ليش إجابتك غلط وليش الصحيحة صح') }));
        kids.push(h('p', { class: 'why-t', dir: 'auto', text: why }));
      }
    }
    if (q.bank) {
      kids.push(h('p', { class: 'sub', text: BANK_SLIDES[q.id] ? 'الإجابة حسب مفتاح البنك الطلابي. إذا شككت فيها، اضغط «أقرب سلايد» فوق وراجع (المطابقة تلقائية فقد لا تكون دقيقة).' : 'الإجابة حسب مفتاح البنك الطلابي. ما لقيت لها سلايد مؤكد، رجّع للمحاضرة.' }));
    }
    const actions = [];
    if (!g.correct && !retried && have(progress, 'second-chance')) {
      actions.push(h('button', { type: 'button', class: 'btn', onclick: () => {
        if (!useItem(progress, 'second-chance').ok) return;
        retried = true; answered = false; picked = []; assign = {}; sel = null; draw();
        toast('استخدمت فرصة ثانية', 'info');
      } }, `فرصة ثانية (عندك ${progress.state.inventory['second-chance']})`));
    }
    if (onNext) actions.push(h('button', { type: 'button', class: 'btn primary', onclick: onNext }, nextLabel));
    return h('div', { class: `fb ${g.correct ? 'ok' : 'no'}${E ? ' en' : ''}`, role: 'status', dir: E ? 'ltr' : null }, kids, h('div', { class: 'row' }, actions));
  }

  let last = {};
  let drawn = false;
  function draw(answer, g) {
    // Every tap redraws the question; keep the reader where they were instead of jumping to the top.
    const keepY = window.scrollY; const again = drawn;
    if (g) last = { answer, g };
    root.replaceChildren();
    root.classList.toggle('q-en', shownEn());
    // Free tools, never behind the shop: jump to the source slide, and switch the question language.
    const starred = isMarked(progress.state, q.id, 'star');
    const flagged = isMarked(progress.state, q.id, 'flag');
    root.classList.toggle('q-flagged', flagged);
    // small back / forward arrows (shown only where a list of questions exists) and the "already solved" mark
    const rtl = (document.documentElement.dir || getComputedStyle(document.documentElement).direction) === 'rtl';
    const arrow = (back, fn, label) => h('button', { type: 'button', class: 'qarrow', disabled: !fn, 'aria-label': label, title: label, onclick: () => { audio.play('tick'); fn(); } }, h('span', { 'aria-hidden': 'true', text: back === rtl ? '›' : '‹' }));
    const prior = progress.state.answered[q.id];
    const bar = [];
    if (onPrev || onFwd) bar.push(h('div', { class: 'qnav' }, arrow(true, onPrev, 'السؤال السابق'), pos ? h('span', { class: 'qpos', text: pos }) : null, arrow(false, onFwd, 'السؤال التالي')));
    if (prior && !q.bank?.unverified) bar.push(h('span', { class: 'qdone ' + (prior.correct ? 'ok' : 'bad'), title: prior.correct ? 'جاوبت هذا السؤال صح قبل' : 'جاوبت هذا السؤال وأخطأت' }, prior.correct ? '✓ محلول' : '✗ حليته وأخطأت'));
    bar.push(
      h('button', { type: 'button', class: 'btn qmark qstar' + (starred ? ' on' : ''), 'aria-pressed': String(starred), title: 'احفظ السؤال في قائمة النجوم',
        onclick: () => { progress.setMark(q.id, 'star', !starred); announceAchievements(evaluateAchievements(progress)); audio.play(starred ? 'tick' : 'select'); toast(starred ? 'شلت النجمة' : 'انحفظ في أسئلتي المنجّمة ⭐', 'info', 1800); draw(last.answer, last.g); } }, starred ? '⭐ منجّم' : '☆ نجمة'),
      h('button', { type: 'button', class: 'btn qmark qflag' + (flagged ? ' on' : ''), 'aria-pressed': String(flagged), title: 'بلّغ عن مشكلة في السؤال',
        onclick: () => { progress.setMark(q.id, 'flag', !flagged); if (!flagged) { audio.play('alert'); toast('علّمت السؤال: تحت المراجعة 🚨', 'warn', 2200); } else audio.play('tick'); draw(last.answer, last.g); } }, flagged ? '🚨 تحت المراجعة' : '🚨 بلّغ عن مشكلة'),
    );
    const bs = q.bank && BANK_SLIDES[q.id];
    if (bs) bar.splice(onPrev || onFwd ? 1 : 0, 0, h('button', { type: 'button', class: 'btn qslide', onclick: () => openViewer(bs[0], bs[1], 0) }, `📄 ${isEn() ? 'Closest slide' : 'أقرب سلايد'} (${isEn() ? 'p.' : 'ص'}${bs[1].join(isEn() ? ', ' : '، ')})`));
    if (q.page && (onGo || q.slideLec)) bar.splice(onPrev || onFwd ? 1 : 0, 0, h('button', { type: 'button', class: 'btn qslide', onclick: () => (onGo ? onGo(q.page) : openViewer(q.slideLec, [q.page], 0)) }, `📄 ${isEn() ? 'View slide' : 'عرض السلايد'} (${isEn() ? 'p.' : 'ص'}${q.page})`));
    // One tap switches the question between Arabic and English (the choice is remembered for the next questions).
    if (q.bank ? !!x?.ar : hasEnQuestions()) bar.push(h('button', { type: 'button', class: 'btn qlang', 'aria-pressed': String(shownEn()), title: shownEn() ? 'اعرض السؤال بالعربي' : 'Show the question in English', onclick: async () => {
      const to = shownEn() ? 'ar' : 'en';
      if (to === 'en' && !q.bank) { await loadAllEn(); refreshEn(); if (!eq) { toast('لا توجد ترجمة إنجليزية لهذا السؤال بعد', 'info'); return; } }
      qlang = to; setLang('quiz', to); audio.play('tick'); draw(last.answer, last.g);
    } }, h('span', { 'aria-hidden': 'true', text: '🌐 ' }), h('bdi', { text: shownEn() ? 'عربي' : 'English' })));
    root.append(h('div', { class: 'qbar' }, bar));
    const xs = xStars(q.id);
    if (xs) root.append(h('div', { class: `xstars xs${xs}`, title: 'تقدير الموقع لاحتمال مجيء السؤال (من تاقات الدكتور والتحديد وتكرار البنك)، مو كلام الدكتور' }, h('span', { class: 'xs-stars', 'aria-hidden': 'true' }, '⭐'.repeat(xs)), h('span', { class: 'xs-label' }, XS_LABEL[xs])));
    // Reported by other learners (shared across all users): shown to everyone who reaches the question.
    const others = reportsByOthers(q.id);
    const othersTag = others > 0 ? { label_ar: `🚨 مبلّغ عنه من ${others} مستخدم آخر`, tone: 'bad' } : null;
    root.classList.toggle('q-flagged', flagged || others > 0);
    if (!q.bank && (flagged || othersTag)) root.append(h('div', { class: 'tags' }, flagged ? h('span', { class: 'tag bad', text: '🚨 تحت المراجعة: علّمت أن في السؤال مشكلة' }) : null, othersTag ? h('span', { class: 'tag bad', text: othersTag.label_ar }) : null));
    if (q.vignette_ar) root.append(h('p', { class: 'vignette', dir: isEn() ? 'ltr' : null, text: isEn() && eq.vignette ? eq.vignette : q.vignette_ar }));
    if (q.bank) {
      const chips = (flagged ? [{ label_ar: '🚨 تحت المراجعة: علّمت أن في السؤال مشكلة', tone: 'bad' }] : []).concat(othersTag ? [othersTag] : [], tagChips(q.bank)).map((c) => h('span', { class: `tag ${c.tone}`, text: c.label_ar }));
      if (q.bank.unverified) chips.push(h('button', { type: 'button', class: 'tag bad note-btn', 'aria-expanded': String(noteOpen), onclick: () => { noteOpen = !noteOpen; audio.play('tick'); draw(last.answer, last.g); } }, noteOpen ? '📝 أخفِ الملاحظة' : '📝 ملاحظة على السؤال'));
      root.append(h('div', { class: 'tags' }, chips));
      if (q.bank.unverified && noteOpen) root.append(h('p', { class: 'qnote', dir: 'rtl', text: BANK_NOTES[q.id] || DEFAULT_NOTE }));
    }
    root.append(h('h3', { class: 'stem', dir: q.bank ? (bankAr() ? 'rtl' : 'auto') : (isEn() ? 'ltr' : null), text: bankAr() ? x.ar.stem : isEn() ? eq.stem : q.stem_ar }));
    if (!answered && (q.type === 'mcq' || q.type === 'case') && !hinted && have(progress, 'hint') && pq.options.length > 2) {
      root.append(h('button', { type: 'button', class: 'btn ghost', onclick: () => {
        if (!useItem(progress, 'hint').ok) return;
        pq = applyHint(q); hinted = true; audio.play('tick'); draw();
      } }, `استخدم تلميحاً (عندك ${progress.state.inventory.hint})`));
    }
    root.append(body(answer, g));
    if (!answered && q.bank?.unverified && onNext) root.append(h('button', { type: 'button', class: 'btn ghost', onclick: onNext }, 'تخطّي هذا السؤال (ما يحسب في تقدمك)'));
    if (answered && g) root.append(feedback(g));
    drawn = true;
    if (again) window.scrollTo(0, keepY);
  }

  draw();
  if (!x) ensureQx(q).then((ok) => { if (ok && root.isConnected) { x = qxFor(q); if (x) draw(last.answer, last.g); } });
  // When the shared reports arrive (or change) after the question is on screen, show them without losing the reader's place.
  const offReports = onReports(() => { if (!root.isConnected) { offReports(); return; } draw(last.answer, last.g); });
  return root;
}
