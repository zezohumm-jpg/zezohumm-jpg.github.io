import { tidy } from '../core/text.js';
import { h, nf, clear, richText } from './dom.js';
import { hasItem } from '../core/economy.js';
import { lockedScreen } from './qtree.js';
import { renderMockMid } from './mockmid.js';
import { audio } from './audio.js';
import { toast, confetti, banner } from './celebrate.js';
import { TOPICS } from '../../data/topics.js';
import { REGISTRY } from '../../data/registry.js';
import { getStudyLectures, loadBank } from './state.js';
import { BOX_MS, nextBox, mnemoDeck, makePlan, parseDay, dayKey, buildExam, scoreExam } from '../core/study.js';

const titleOf = (id) => REGISTRY.find((l) => l.id === id)?.title_ar || id;
const pickRow = (label, value, options, set) => h('label', { class: 'st-pick' }, h('span', { text: label }),
  h('select', { onchange: (e) => set(e.target.value) }, options.map(([v, t]) => h('option', { value: v, selected: v === value ? '' : null, text: t }))));

// ── Mnemonic trainer: recall the hook before it is shown, then rate yourself. Rated cards come back on a schedule.
export async function renderMnemoTrainer(progress) {
  if (!hasItem(progress, 'mnemo-trainer')) return lockedScreen('مدرّب النيمونيك', 'مدرّب النيمونيك', 'يختبرك على النيمونيكس بجدول مراجعة ذكي، وتفتحه مرة وحدة.');
  const { PACKS } = await import('../../data/mnemonics/packs.js');
  const root = h('div', { class: 'review st-tool' });
  let lecture = ''; let queue = null; let i = 0; let shown = false; let good = 0;
  const now = () => progress.now().getTime();
  const records = () => progress.toolBucket('mnemo');
  function start() {
    const d = mnemoDeck(PACKS, records(), now(), { lecture: lecture || null, limit: 12 });
    queue = d.cards; i = 0; good = 0; shown = false; draw();
  }
  function rate(card, r) {
    const box = nextBox(card.box, r);
    progress.toolPut('mnemo', card.id, { box, due: now() + BOX_MS[box] }, 900);
    if (r === 'good') { good += 1; const g = progress.rewardOnce(`mn:${card.id}:${box}`, 4); if (g.ok) audio.play('select'); }
    i += 1; shown = false; draw();
  }
  function draw() {
    const d = mnemoDeck(PACKS, records(), now(), { lecture: lecture || null, limit: 12 });
    const head = [h('h1', { text: 'مدرّب النيمونيك 🧠' }),
      h('p', { class: 'lead', text: 'شوف عنوان النيمونيك وحاول تتذكر مفاتيحه كلها قبل ما تقلب البطاقة. بعدها قيّم نفسك بصدق: البطاقة اللي ما حفظتها ترجع لك بسرعة، واللي حفظتها تتأجل أكثر.' }),
      h('div', { class: 'st-stats' }, h('span', { text: `مستحقة الحين: ${nf(d.dueCount)}` }), h('span', { text: `متقنة: ${nf(d.mastered)} من ${nf(d.total)}` })),
      pickRow('المحاضرة', lecture, [['', 'كل المحاضرات'], ...Object.keys(PACKS).map((id) => [id, titleOf(id)])], (v) => { lecture = v; queue = null; draw(); })];
    clear(root).append(...head);
    if (!queue) { root.append(d.dueCount ? h('button', { type: 'button', class: 'btn primary big', onclick: start }, `ابدأ جلسة (${nf(Math.min(12, d.dueCount))} بطاقة)`) : h('p', { class: 'lead', text: 'ما عندك بطاقات مستحقة الحين. ارجع بعدين أو اختر محاضرة ثانية.' })); return; }
    if (i >= queue.length) {
      root.append(h('div', { class: 'prize', role: 'status' }, h('span', { 'aria-hidden': 'true', text: '🎉' }), h('b', { text: `خلّصت الجلسة: ${nf(good)} من ${nf(queue.length)} حفظتها` }), h('button', { type: 'button', class: 'btn ghost', onclick: () => { queue = null; draw(); } }, 'تمام')));
      return;
    }
    const c = queue[i]; const e = c.e;
    root.append(h('article', { class: 'st-card' },
      h('small', { class: 'hint', text: `${titleOf(c.lec)} · بطاقة ${nf(i + 1)} من ${nf(queue.length)}` }),
      h('h2', { dir: 'auto' }, richText(e.n)),
      shown ? h('div', { class: 'st-back' }, h('p', { class: 'mn-line' }, richText(e.ar)),
        h('ul', { class: 'mn-keys' }, (e.k || []).map(([k, v]) => h('li', {}, h('span', { class: 'mn-key', dir: 'auto' }, richText(k, 'rt k')), h('span', { class: 'mn-val' }, richText(v))))),
        e.th ? h('p', { class: 'mn-thread' }, h('b', { text: `🧵 ${c.saga.n}: ` }), richText(e.th)) : null,
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn', onclick: () => rate(c, 'bad') }, 'ما حفظتها'),
          h('button', { type: 'button', class: 'btn', onclick: () => rate(c, 'ok') }, 'تقريباً'),
          h('button', { type: 'button', class: 'btn primary', onclick: () => rate(c, 'good') }, 'حفظتها ✓')))
        : h('div', null, h('p', { class: 'hint', text: 'قبل ما تقلب: قل المفاتيح بصوت عالي أو اكتبها في بالك.' }), h('button', { type: 'button', class: 'btn primary big', onclick: () => { shown = true; draw(); } }, 'اقلب البطاقة'))));
  }
  draw();
  return root;
}

// ── Exam planner
export async function renderPlanner(progress) {
  if (!hasItem(progress, 'exam-planner')) return lockedScreen('مخطط الاختبار', 'مخطط الاختبار', 'تحدد تاريخ الاختبار وهو يوزع لك المراحل المتبقية على الأيام.');
  const lecs = await getStudyLectures();
  const root = h('div', { class: 'review st-tool' });
  const rec = () => progress.toolBucket('planner').exam;
  const done = Object.fromEntries(lecs.map((l) => [l.id, progress.state.lectures[l.id]?.stagesDone || []]));
  function draw() {
    const exam = rec()?.day ? parseDay(rec().day) : null;
    clear(root).append(h('h1', { text: 'مخطط الاختبار 📅' }),
      h('a', { class: 'btn primary', href: '/plan/', text: '🎯 خطة الفاينل الكاملة: كل موادك، ومربوطة بالتشك ليست' }),
      h('p', { class: 'lead', text: 'حدد يوم الاختبار. المخطط يوزع المراحل اللي ما أنهيتها على الأيام، ويترك آخر يوم للمراجعة. وكل ما أنهيت مرحلة يعاد حسابه تلقائياً.' }),
      h('div', { class: 'row' }, h('input', { type: 'date', class: 'code', 'aria-label': 'يوم الاختبار', value: rec()?.day || '', min: dayKey(progress.now()), onchange: (e) => { if (parseDay(e.target.value)) { progress.toolPut('planner', 'exam', { day: e.target.value }); draw(); } } })));
    if (!exam) return;
    const plan = makePlan(lecs, done, progress.now(), exam);
    if (plan.past) { root.append(h('p', { class: 'lead', text: 'يوم الاختبار هذا مضى أو هو اليوم. اختر تاريخاً جديداً.' })); return; }
    root.append(h('div', { class: 'st-stats' }, h('span', { text: `باقي ${nf(plan.daysLeft)} يوم` }), h('span', { text: `مراحل متبقية: ${nf(plan.remaining)} من ${nf(plan.total)}` }), h('span', { text: plan.per ? `حوالي ${nf(plan.per)} مرحلة باليوم` : 'خلّصت كل المراحل 👏' })));
    root.append(...plan.days.slice(0, 21).map((d, k) => h('section', { class: 'st-day' + (k === 0 ? ' today' : '') },
      h('h3', { text: `${k === 0 ? 'اليوم · ' : ''}${d.date.toLocaleDateString(document.documentElement.lang === 'en' ? 'en-GB' : 'ar-SA-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'short' })}` }),
      d.review ? h('p', { text: 'يوم المراجعة: المنجّمات ودفتر الأخطاء والاختبار التجريبي.' }) : d.tasks.length ? h('ul', null, d.tasks.map((t) => h('li', null, h('a', { href: `#lecture-${t.lec}-${t.n}`, text: `${titleOf(t.lec)} · ${t.title}` })))) : h('p', { class: 'hint', text: 'راحة أو متابعة ما فاتك.' }))));
    if (plan.days.length > 21) root.append(h('p', { class: 'hint', text: `نعرض أول 21 يوماً فقط من ${nf(plan.days.length)}.` }));
  }
  draw();
  return root;
}

// ── Timed mock exam: no feedback until the end.
export async function renderMockExam(progress) {
  const mid = renderMockMid(progress);
  if (!hasItem(progress, 'mock-exam')) {
    return h('div', { class: 'review st-tool' }, h('h1', { text: 'الاختبار التجريبي 📝' }),
      h('div', { class: 'mm-card' }, h('b', { text: 'الاختبار التجريبي الكامل 🔒' }), h('p', { class: 'lead', text: 'اختبار بمؤقّت من بنك الأسئلة، بدون تلميحات، ونتيجته مفصّلة بالمواد. تفتحه مرة وحدة من المتجر (الاختبار التجريبي).' }), h('a', { class: 'btn primary', href: '#shop' }, 'افتحه من المتجر')),
      mid);
  }
  const bank = await loadBank();
  const root = h('div', { class: 'review st-tool' });
  let count = 20; let paper = null; let ans = []; let k = 0; let endAt = 0; let tick = null; let res = null;
  const topics = [...new Set(bank.map((r) => r.t))].filter((t) => TOPICS[t]);
  let chosen = new Set(topics);
  const stop = () => { if (tick) clearInterval(tick); tick = null; };
  function begin() {
    const pools = [...chosen].map((t) => ({ topic: t, items: bank.filter((r) => r.t === t && r.o && r.o.length >= 3).map((r) => ({ id: r.id, stem: r.q, o: r.o, a: r.a })) }));
    paper = buildExam(pools, count); if (!paper.length) { toast('اختر مادة وحدة على الأقل', 'warn'); return; }
    ans = new Array(paper.length).fill(null); k = 0; res = null; endAt = progress.now().getTime() + paper.length * 60000;
    tick = setInterval(() => { if (!paper || res) return stop(); const left = endAt - progress.now().getTime(); const el = root.querySelector('.st-timer'); if (el) el.textContent = mm(left); if (left <= 0) finish(); }, 1000);
    draw();
  }
  const mm = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  function finish() {
    stop();
    const items = paper.map((p) => ({ topic: p.topic, q: p.q }));
    res = scoreExam(items, ans);
    const id = `exam:${progress.now().getTime()}`;
    progress.toolPut('exams', id, { c: res.correct, t: res.total }, 30);
    const g = progress.rewardOnce(id, Math.round(res.correct * 3));
    if (g.ok && res.correct) { audio.play('level'); confetti(40); banner('خلّصت الاختبار 📝', `${nf(res.correct)} من ${nf(res.total)} · +${nf(g.xp)} XP`); }
    draw();
  }
  function draw() {
    clear(root).append(h('h1', { text: 'الاختبار التجريبي 📝' }));
    if (res) {
      root.append(h('div', { class: 'prize', role: 'status' }, h('b', { text: `النتيجة: ${nf(res.correct)} من ${nf(res.total)} (${nf(Math.round((res.correct / res.total) * 100))}٪)` })),
        h('h2', { class: 'sect', text: 'حسب المادة' }),
        h('ul', { class: 'st-res' }, Object.entries(res.byTopic).sort((a, b) => a[1].c / a[1].t - b[1].c / b[1].t).map(([t, v]) => h('li', null, h('span', { text: TOPICS[t].title_ar }), h('b', { text: `${nf(v.c)}/${nf(v.t)}` })))),
        res.wrong.length ? h('h2', { class: 'sect', text: 'أخطاؤك' }) : h('p', { class: 'lead', text: 'ما أخطأت ولا سؤال! 🔥' }),
        ...res.wrong.map((w) => { const q = paper[w].q; return h('article', { class: 'st-wrong' }, h('p', { dir: 'auto', text: q.stem }), h('p', { class: 'hint', dir: 'auto', text: `إجابتك: ${ans[w] == null ? 'ما جاوبت' : q.o[ans[w]]}` }), h('p', { class: 'ok', dir: 'auto', text: `الصحيح: ${q.o[q.a]}` })); }),
        h('button', { type: 'button', class: 'btn primary', onclick: () => { paper = null; res = null; draw(); } }, 'اختبار جديد'));
      return;
    }
    if (!paper) {
      const hist = Object.values(progress.toolBucket('exams')).sort((a, b) => b.at - a.at).slice(0, 5);
      root.append(h('p', { class: 'lead', text: 'أسئلة من بنك التجميعات موزعة بين المواد. دقيقة لكل سؤال، تنقل بين الأسئلة وغيّر إجابتك قبل التسليم، والتصحيح يظهر بعد ما تسلّم.' }),
        pickRow('عدد الأسئلة', String(count), [['10', '10'], ['20', '20'], ['30', '30'], ['40', '40'], ['60', '60']], (v) => { count = Number(v); }),
        h('div', { class: 'ck-chips' }, topics.map((t) => h('button', { type: 'button', class: 'ck-chip' + (chosen.has(t) ? ' on' : ''), 'aria-pressed': String(chosen.has(t)), onclick: (e) => { chosen.has(t) ? chosen.delete(t) : chosen.add(t); e.currentTarget.classList.toggle('on', chosen.has(t)); e.currentTarget.setAttribute('aria-pressed', String(chosen.has(t))); } }, TOPICS[t].title_ar))),
        h('button', { type: 'button', class: 'btn primary big', onclick: begin }, 'ابدأ الاختبار'),
        hist.length ? h('p', { class: 'hint', text: `آخر نتائجك: ${hist.map((e) => `${nf(e.c)}/${nf(e.t)}`).join(' · ')}` }) : null);
      return;
    }
    const q = paper[k].q;
    root.append(h('div', { class: 'st-stats' }, h('span', { class: 'st-timer', text: mm(endAt - progress.now().getTime()) }), h('span', { text: `سؤال ${nf(k + 1)} من ${nf(paper.length)}` }), h('span', { text: `أجبت ${nf(ans.filter((a) => a != null).length)}` })),
      h('article', { class: 'st-card' }, h('p', { dir: 'auto', class: 'st-stem', text: q.stem }),
        h('div', { class: 'st-opts' }, q.o.map((o, oi) => h('button', { type: 'button', class: 'btn opt' + (ans[k] === oi ? ' primary' : ''), 'aria-pressed': String(ans[k] === oi), dir: 'auto', onclick: () => { ans[k] = oi; audio.play('select'); draw(); } }, o)))),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', disabled: k === 0, onclick: () => { k -= 1; draw(); } }, 'السابق'),
        k < paper.length - 1 ? h('button', { type: 'button', class: 'btn primary', onclick: () => { k += 1; draw(); } }, 'التالي') : h('button', { type: 'button', class: 'btn primary', onclick: () => { finish(); } }, 'سلّم الاختبار')));
  }
  draw();
  return h('div', null, root, h('div', { class: 'review st-tool' }, mid));
}
