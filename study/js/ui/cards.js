import { h, nf } from './dom.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { bankQuestion } from '../core/bank.js';
import { buildQuestionIndex, markedIds, isMarked, mergedStarIds } from '../core/marks.js';
import { getCardMode } from './cardmode.js';
import { hasItem } from '../core/economy.js';
import { cardFrom, shuffled, localizeCard, exportRows, ankiText, plainText, csvText, schedulePlan, SUBJECT_NAMES } from '../core/cards.js';
import { toast } from './celebrate.js';
import { getUiLang } from './uilang.js';
import { loadAllEn, qEn } from './lang.js';
import { lockedScreen } from './qtree.js';
import { audio } from './audio.js';
import { BANK_SLIDES } from '../../data/banks/slides.js';
import { openViewer, slideSrc, ensureSlides } from './viewer.js';

// Flashcards built from real questions. Nothing here changes XP or answer history.
export function renderCards(lectures, bank, progress) {
  if (!hasItem(progress, 'flashcards')) return lockedScreen('بطاقات المراجعة', 'بطاقات المراجعة', 'تحوّل أسئلة محاضراتك وأسئلتك المنجّمة إلى بطاقات تقلبها وتراجعها.');
  const index = buildQuestionIndex({ lectures, bank, topics: TOPICS, bankQuestion });
  const root = h('div', { class: 'cards-page' });

  const decksFor = () => {
    const decks = [];
    const cardsOf = (ids) => ids.filter((id) => index.has(id)).map((id) => cardFrom(index.get(id).q, null, BANK_SLIDES)).filter(Boolean);
    if (getCardMode() === 'merged') {
      const cards = cardsOf(mergedStarIds(progress.state));
      if (cards.length) decks.push({ id: 'star', title: '⭐ أسئلتي المنجّمة', cards });
    } else {
      const qCards = cardsOf(markedIds(progress.state, 'star'));
      const cCards = cardsOf(markedIds(progress.state, 'cstar'));
      if (qCards.length) decks.push({ id: 'star', title: '⭐ أسئلتي المنجّمة', cards: qCards });
      decks.push({ id: 'cstar', title: '🌟 بطاقاتي المنجّمة', cards: cCards });
    }
    for (const lec of lectures) {
      const qs = [...(lec.questionPool || []), ...(lec.stages || []).flatMap((s) => s.check || [])];
      const seen = new Set();
      const cards = qs.filter((q) => !seen.has(q.id) && seen.add(q.id)).map((q) => cardFrom(q, lec.id, BANK_SLIDES)).filter(Boolean);
      if (cards.length) decks.push({ id: lec.id, title: lec.title_ar || lec.title, title_en: lec.title, world: TOPICS[Object.keys(TOPICS).find((k) => TOPICS[k].lecture === lec.id)]?.world, cards });
    }
    return decks;
  };

  function menu() {
    const decks = decksFor();
    const byWorld = Object.keys(WORLDS).map((w) => ({ w, list: decks.filter((d) => d.world === w) })).filter((x) => x.list.length);
    root.replaceChildren(h('h1', { text: 'بطاقات المراجعة' }),
      h('p', { class: 'lead', text: 'اختر مجموعة. اقرأ السؤال، حاول تتذكر الجواب، ثم اقلب البطاقة. البطاقات اللي ما عرفتها ترجع لك.' }),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', onclick: exportPanel }, '📤 تصدير لـAnki وغيره')),
      ...decks.filter((d) => d.id === 'star' || d.id === 'cstar').map((d) => deckButton(d)),
      ...byWorld.map(({ w, list }) => h('section', { class: 'cd-world', style: { '--world': WORLDS[w].color } }, h('h2', { class: 'sect', text: WORLDS[w].title_ar }), h('div', { class: 'cd-list' }, list.map(deckButton)))));
  }
  const deckButton = (d) => (d.cards.length
    ? h('button', { type: 'button', class: 'btn cd-deck', onclick: () => play(d) }, h('b', { text: d.title }), h('em', { text: `${nf(d.cards.length)} بطاقة` }))
    : h('div', { class: 'btn cd-deck cd-empty', 'aria-disabled': 'true' }, h('b', { text: d.title }), h('em', { text: 'اضغط «☆ نجمة» فوق أي بطاقة وتظهر هنا' })));
  // The star on a card: its own star in split mode; in merged mode it is the question star (and clears both when removed).
  const cardStarred = (id) => (getCardMode() === 'merged' ? isMarked(progress.state, id, 'star') || isMarked(progress.state, id, 'cstar') : isMarked(progress.state, id, 'cstar'));
  const toggleCardStar = (id) => {
    const on = cardStarred(id);
    if (getCardMode() === 'merged') { if (on) { progress.setMark(id, 'star', false); progress.setMark(id, 'cstar', false); } else progress.setMark(id, 'star', true); }
    else progress.setMark(id, 'cstar', !on);
    audio.play(on ? 'tick' : 'select');
  };

  // Picture from the lecture slide the question comes from; tap to enlarge. Shown on the back only, so it never gives the answer away early.
  function slideBlock(c) {
    if (!c.slide) return null;
    const { lec, pages, exact } = c.slide;
    const img = h('img', { alt: `السلايد ${pages[0]}`, loading: 'lazy' });
    ensureSlides(lec).then(() => { img.src = slideSrc(lec, pages[0]); });   // the lecture's slide pack loads only when a card shows it
    const fail = h('p', { class: 'cd-sfail', hidden: true, text: 'تعذّر تحميل صورة السلايد.' });
    img.onerror = () => { img.hidden = true; fail.hidden = false; };
    return h('div', { class: 'cd-slide' },
      h('button', { type: 'button', class: 'cd-thumb', 'aria-label': 'كبّر السلايد', onclick: () => openViewer(lec, pages, 0) }, img), fail,
      h('span', { class: 'cd-scap' }, exact ? 'السلايد' : 'أقرب سلايد', ' · ', 'ص', pages.join('، ')));
  }

  function play(deck) {
    let queue = shuffled(deck.cards);
    const total = queue.length; let known = 0; const missedOnce = new Set();
    let flipped = false;
    function draw() {
      if (!queue.length) {
        root.replaceChildren(h('div', { class: 'summary' }, h('h2', { text: 'خلّصت المجموعة' }),
          h('p', { class: 'big', text: `${nf(total - missedOnce.size)} من ${nf(total)}` }),
          h('p', { text: missedOnce.size ? 'هذا عدد اللي عرفتها من أول مرة. اللي رجعت لك تبي لها مراجعة ثانية.' : 'عرفتها كلها من أول مرة.' }),
          h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', onclick: () => play(deck) }, 'مرة ثانية'), h('button', { type: 'button', class: 'btn', onclick: menu }, 'مجموعات ثانية'))));
        return;
      }
      const c = getUiLang() === 'en' ? localizeCard(queue[0], qEn(queue[0].id)) : queue[0];
      const front = h('div', { class: 'cd-face front', dir: 'auto' }, h('p', { class: 'cd-q', text: c.front }));
      const back = h('div', { class: 'cd-face back', dir: 'auto' }, h('b', { text: 'الجواب' }), h('p', { class: 'cd-a', text: c.back }), c.explain ? h('p', { class: 'cd-x', text: c.explain }) : null, slideBlock(c));
      root.replaceChildren(
        h('div', { class: 'cd-top' }, h('button', { type: 'button', class: 'btn ghost', onclick: menu }, '← المجموعات'), h('span', { text: `${nf(known)} من ${nf(total)} عرفتها` }), h('button', { type: 'button', class: 'btn ghost cd-star' + (cardStarred(c.id) ? ' on' : ''), 'aria-pressed': String(cardStarred(c.id)), onclick: () => { toggleCardStar(c.id); draw(); } }, cardStarred(c.id) ? '⭐ منجّمة' : '☆ نجمة'), h('div', { class: 'bar' }, h('i', { style: { width: `${(known / total) * 100}%` } }))),
        h('div', { class: 'cd-card' + (flipped ? ' flipped' : '') }, flipped ? back : front),
        flipped
          ? h('div', { class: 'row cd-act' },
            h('button', { type: 'button', class: 'btn primary big', onclick: () => { queue.shift(); known += 1; flipped = false; audio.play('correct'); draw(); } }, 'عرفتها ✓'),
            h('button', { type: 'button', class: 'btn big', onclick: () => { const cur = queue.shift(); queue.splice(Math.min(queue.length, 3), 0, cur); missedOnce.add(c.id); flipped = false; audio.play('tick'); draw(); } }, 'أراجعها ↺'))
          : h('button', { type: 'button', class: 'btn primary big', onclick: () => { flipped = true; audio.play('select'); draw(); } }, 'اقلب البطاقة'));
    }
    draw();
    window.scrollTo({ top: 0 });
  }
  // Export: one deck tree (MORPH | Study Space > subject > lecture) for Anki, plus plain files for Quizlet and other apps.
  function exportPanel() {
    const MOD_KEY = 'mq_modlen_v1';
    let days = 28; try { days = Number(localStorage.getItem(MOD_KEY)) || 28; } catch { /* default */ }
    let scope = 'all';
    const lectureDecks = decksFor().filter((d) => d.world);
    const en = getUiLang() === 'en';
    const subj = (w) => (SUBJECT_NAMES[w] || [WORLDS[w]?.title_ar, WORLDS[w]?.title_ar])[en ? 1 : 0];
    const chosen = () => lectureDecks.filter((d) => scope === 'all' || scope === `w:${d.world}` || scope === `l:${d.id}`);
    const out = h('div', { class: 'ex-out' });
    const input = h('input', { type: 'number', min: '3', max: '365', value: String(days), class: 'ex-days', 'aria-label': 'طول الموديول بالأيام', oninput: (e) => { days = Math.max(3, Math.min(365, Number(e.target.value) || 28)); try { localStorage.setItem(MOD_KEY, String(days)); } catch { /* ignore */ } paint(); } });
    const sel = h('select', { class: 'ex-scope', 'aria-label': 'ماذا تصدّر', onchange: (e) => { scope = e.target.value; paint(); } },
      h('option', { value: 'all', text: 'كل المحاضرات' }),
      ...[...new Set(lectureDecks.map((d) => d.world))].map((w) => h('optgroup', { label: subj(w) }, h('option', { value: `w:${w}`, text: `كل ${subj(w)}` }), ...lectureDecks.filter((d) => d.world === w).map((d) => h('option', { value: `l:${d.id}`, text: en && d.title_en ? d.title_en : d.title })))));
    async function build() {
      if (en) await loadAllEn();
      const decks = chosen().map((d) => ({ id: d.id, title: en && d.title_en ? d.title_en : d.title, subject: subj(d.world), cards: en ? d.cards.map((c) => localizeCard(c, qEn(c.id))) : d.cards }));
      return exportRows(decks, { root: 'MORPH | Study Space', lang: en ? 'en' : 'ar' });
    }
    async function save(kind) {
      const rows = await build();
      if (!rows.length) { toast('ما فيه بطاقات في هذا الاختيار', 'warn'); return; }
      const day = new Date().toISOString().slice(0, 10);
      const f = { anki: [`study-anki-${day}.txt`, ankiText(rows)], plain: [`study-quizlet-${day}.txt`, plainText(rows)], csv: [`study-cards-${day}.csv`, csvText(rows)] }[kind];
      try {
        const dl = await window.claude?.use?.('downloads');
        if (dl) { await dl.save({ filename: f[0], data: f[1] }); toast(`تم حفظ ${nf(rows.length)} بطاقة`, 'ok'); return; }
      } catch (e) { if (e && e.code === 'declined') return; }
      try { await navigator.clipboard.writeText(f[1]); toast('نسخت المحتوى، الصقه في ملف نصي واحفظه', 'ok'); } catch { toast('تعذّر الحفظ من هذا المتصفح', 'warn'); }
    }
    function paint() {
      const n = chosen().reduce((a, d) => a + d.cards.length, 0);
      const pl = schedulePlan(n, days);
      const o = pl.options;
      out.replaceChildren(
        h('p', { class: 'hint', text: `${nf(n)} بطاقة من ${nf(chosen().length)} محاضرة.` }),
        h('div', { class: 'panel' }, h('h3', { text: 'إعدادات Anki المناسبة لطول موديولك' }),
          h('ul', { class: 'ex-opts' },
            h('li', { text: `البطاقات الجديدة يوميًا: ${nf(o.newPerDay)} (بلا حد). لو تبي وتيرة منتظمة: ${nf(pl.perDay)} بطاقة يوميًا تخلّص أول مرور في ${nf(pl.firstPassDays)} يوم.` }),
            h('li', { text: `المراجعات يوميًا: ${nf(o.reviewsPerDay)} (بلا حد). راجع الكمية اللي تبيها وقت ما تبي.` }),
            h('li', { text: `خطوات التعلم: ${o.learningSteps}. الفاصل بعد التخرج: ${nf(o.graduatingInterval)} يوم. فاصل «سهلة»: ${nf(o.easyInterval)} أيام.` }),
            h('li', { text: `أقصى فاصل: ${nf(o.maximumInterval)} أيام، عشان ترجع لك البطاقة كذا مرة قبل نهاية الموديول.` })),
          h('p', { class: 'hint', text: `البطاقة اللي تبدأها اليوم الأول تُراجَع تقريبًا ${nf(pl.seen)} مرات خلال ${nf(pl.days)} يوم (في الأيام ${pl.reviewDays.map(nf).join('، ')}).` })));
    }
    // The full Anki package (.apkg: deck tree, designed cards, slide pictures, review options) cannot be made inside a web page,
    // so Claude builds it. This copies the exact request, with the module length, to paste into the chat.
    const askClaude = async () => {
      const msg = `ابنِ لي ملف Anki كامل (.apkg) لـMORPH | Study Space بالعربي والإنجليزي، وطول الموديول ${days} يوم.`;
      try { await navigator.clipboard.writeText(msg); toast('نسخت الطلب، الصقه في محادثة مساعدك', 'ok'); } catch { toast(msg, 'info'); }
    };
    const btns = h('div', { class: 'row ex-btns' },
      h('button', { type: 'button', class: 'btn primary big', onclick: askClaude }, '📋 انسخ طلب ملف Anki الكامل'),
      h('button', { type: 'button', class: 'btn big', onclick: () => save('plain') }, 'Quizlet وغيره'),
      h('button', { type: 'button', class: 'btn big', onclick: () => save('csv') }, 'CSV'));
    paint();
    root.replaceChildren(
      h('button', { type: 'button', class: 'btn ghost', onclick: menu }, '← المجموعات'),
      h('h1', { text: 'تصدير البطاقات' }),
      h('p', { class: 'lead', text: 'ملف Anki الكامل (الشجرة، البطاقات المصممة، صور السلايدات، إعدادات المراجعة) يبنيه مساعدك (مثل ChatGPT) لك لأن المتصفح ما يقدر يصنعه. حدد طول الموديول ثم انسخ الطلب والصقه في المحادثة.' }),
      h('div', { class: 'panel' }, h('label', { class: 'ex-row' }, h('span', { text: 'طول الموديول (بالأيام)' }), input),
        h('div', { class: 'ex-chips' }, [14, 21, 28, 42, 56].map((d) => h('button', { type: 'button', class: 'chip', onclick: () => { input.value = String(d); input.dispatchEvent(new Event('input')); } }, `${nf(d)}`))),
        h('label', { class: 'ex-row' }, h('span', { text: 'ماذا تصدّر' }), sel)),
      out, btns,
      h('details', { class: 'panel' }, h('summary', { text: 'كيف أستورد في Anki؟' }),
        h('ol', { class: 'ex-steps' },
          h('li', { text: 'في Anki اختر File ثم Import وحدد ملف الـapkg اللي يرسله لك Claude.' }),
          h('li', { text: 'فعّل «Import any deck presets» عشان تنتقل إعدادات المراجعة معه.' }),
          h('li', { text: 'عند إضافة محاضرات جديدة اطلب ملف جديد واستورده: البطاقات الموجودة تتحدث ولا تتكرر.' })),
        h('p', { class: 'hint', text: 'ملاحظة: زر Quizlet وغيره يعطيك ملف نصي بسيط (سؤال وجواب بدون صور). Quizlet يستورد مجموعة وحدة في كل مرة: اختر محاضرة واحدة، والصق المحتوى.' })));
  }
  menu();
  // English text is loaded lazily; refresh the deck list once it is there.
  if (getUiLang() === 'en') loadAllEn().then(() => { if (root.querySelector('.cd-world, .cd-deck')) menu(); });
  return root;
}
