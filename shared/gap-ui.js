// Gap Finder screens (shared by MORPH | Study Space, OSPE and AiQuest). Logic: gap-core.js. Rules: docs/GAPFINDER.md.
// The learner only taps: bet how sure they are, then answer. Every answer is saved at once in tools.gaps['w:<lecture>'],
// apart from the site's own answers and XP, so playing here never changes them.
// The app gives an adapter A: { h, svg, nf, clear, t (Arabic -> interface language), ui, quiz, setQuiz, explain, audio, confetti, progress,
//   lectures() -> [{ id, title_ar, done }], load(id) -> { lec, deep, bank, dict }, why(q), qEn(q), bankWhy(id), badEn(q, e), arrange(q),
//   stars(id), doctor(lec, n, i) -> tags, slide(lec, page) }
import { buildBoard, makeRound, cardFor, nextLevel, countLevels, levelOf } from './gap-core.js';

const SIZES = [[5, 'سريعة', 'Quick', 2], [10, 'عادية', 'Normal', 4], [20, 'كاملة', 'Full', 8]];
const AUTO_MS = 1700; const REPAIRS = 4;
let startWith = null; let size = 10;
export const setGapStart = (id) => { startWith = id; };

export async function gapScreen(A) {
  const { h, nf, clear, progress } = A;
  const T = (ar, en) => (A.ui() === 'en' ? en : ar);
  const day = () => { const d = progress.now(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); };
  const root = h('section', { class: 'gf', 'data-nt': '' });
  const bucket = () => progress.toolBucket('gaps');
  const saved = (id) => bucket()[`w:${id}`] || {};
  const lecs = await A.lectures();
  if (!lecs.length) return h('p', { class: 'lead', text: T('ما فيه محاضرات جاهزة للحين.', 'No lectures are ready yet.') });
  let id = lecs.some((l) => l.id === startWith) ? startWith : suggest(); startWith = null;
  let board = null; let bank = []; let deep = {}; let timer = 0;
  const title = (l) => A.t(l.title_ar);
  const map = () => saved(id).m || {};
  const say = (name) => A.audio.play(name);

  // Weakest lecture that was already started here, else one the learner is studying, else the first.
  function suggest() {
    const seen = lecs.filter((l) => saved(l.id).at && (saved(l.id).p || 0) < 85).sort((a, b) => saved(b.id).at - saved(a.id).at)[0];
    return (seen || lecs.find((l) => l.done > 0 && !saved(l.id).at) || lecs.find((l) => !saved(l.id).at) || lecs[0]).id;
  }
  function save(changes, end) {
    const old = saved(id); const m = { ...old.m };
    for (const [k, lv] of changes) m[k] = [lv, day()];
    const p = countLevels(board, m, day()).pct;
    progress.toolPut('gaps', `w:${id}`, { m, p, b: Math.max(p, old.b || 0), n: (old.n || 0) + (end ? 1 : 0) }, 300);
  }
  async function open(next) {
    id = next; board = null; home();
    const d = await A.load(id); if (id !== next) return;
    bank = d.bank; deep = d.deep || {};
    board = buildBoard({ lec: d.lec, deep, bank, dict: d.dict, skip: (n, i) => A.doctor(id, n, i).includes('skip'), pagesOf: d.pagesOf });
    if (!root.querySelector('.gf-top')) home();
  }

  // ---------- pieces ----------
  function mole(mood = '', small = false) {
    const s = A.svg; const ink = { stroke: '#2b1c33', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
    const eye = (x) => (mood === 'oops' ? s('path', { d: `M${x - 4} 43 l8 6 m0 -6 l-8 6`, fill: 'none', ...ink }) : mood === 'wow' ? s('path', { d: `M${x - 5} 47 q5 -7 10 0`, fill: 'none', ...ink }) : s('g', null, s('circle', { cx: x, cy: 45, r: 4.5, fill: '#2b1c33' }), s('circle', { cx: x + 1.5, cy: 43.5, r: 1.5, fill: '#fff' })));
    const clip = `gf-c${Math.random().toString(36).slice(2, 7)}`;
    return s('svg', { class: `gf-mole ${mood}${small ? ' sm' : ''}`, viewBox: '0 0 100 100', 'aria-hidden': 'true' },
      s('defs', null, s('clipPath', { id: clip }, s('rect', { x: 0, y: -20, width: 100, height: 104 }))),
      s('ellipse', { cx: 50, cy: 84, rx: 40, ry: 10, fill: '#2b1c33' }),
      s('g', { 'clip-path': `url(#${clip})` }, s('g', { class: 'body' },
        s('path', { d: 'M22 96 V46 a28 28 0 0 1 56 0 V96 Z', fill: '#9a7bd0', ...ink }), s('path', { d: 'M34 96 V74 a16 16 0 0 1 32 0 V96 Z', fill: '#e6d8f7' }),
        s('path', { d: 'M20 40 a30 30 0 0 1 60 0 Z', fill: '#ffc15e', ...ink }), s('path', { d: 'M16 40 H84', ...ink }), s('circle', { cx: 50, cy: 23, r: 7, fill: '#fff6cf', ...ink }),
        eye(38), eye(62), s('ellipse', { cx: 50, cy: 55, rx: 6, ry: 4.5, fill: '#ff8fa3', ...ink }), s('path', { d: mood === 'oops' ? 'M43 67 q7 -6 14 0' : 'M42 63 q8 8 16 0', fill: 'none', ...ink }))),
      s('path', { d: 'M8 86 q14 -8 24 0 t24 0 t24 0 t12 -1 q-6 13 -42 13 T8 86 Z', fill: '#7a4d36', ...ink }));
  }
  const btn = (cls, text, fn, more = {}) => h('button', { type: 'button', class: cls, onclick: fn, ...more }, text);
  const levelName = { s: ['ثابتة', 'Solid'], k: ['مهزوزة', 'Shaky'], g: ['فجوة', 'Gap'], h: ['فجوة مخفية', 'Hidden gap'], '': ['ما انفحصت', 'Not tested'] };
  const key = () => h('div', { class: 'gf-key' }, ['s', 'k', 'g', 'h', ''].map((k) => h('span', null, h('i', { class: `gf-b ${k}` }), T(...levelName[k]))));
  function wall(before = null, onStage = null) {
    const m = map(); let n = 0;
    return h('div', { class: 'gf-wall' }, board.stages.map((s) => {
      const list = board.ideas.filter((x) => x.n === s.n); if (!list.length) return null;
      const solid = list.filter((x) => levelOf(m, x.key, day()) === 's').length;
      return h(onStage ? 'button' : 'div', { class: 'gf-row', ...(onStage ? { type: 'button', onclick: () => onStage(s.n) } : {}) }, h('span', null, h('span', { dir: 'auto' }, `${nf(s.n)}. ${A.t(s.title_ar)}`), h('b', null, `${nf(solid)}/${nf(list.length)}`)),
        h('div', { class: 'gf-bricks' }, list.map((x) => { const lv = levelOf(m, x.key, day()); const isNew = before && levelOf(before, x.key, day()) !== lv; if (isNew) n += 1; return h('i', { class: `gf-b ${lv}${isNew ? ' new' : ''}`, style: isNew ? { '--i': String(n) } : null, title: T(...levelName[lv]) }); })));
    }));
  }

  // ---------- home ----------
  function home() {
    clearTimeout(timer); document.body.classList.remove('gf-on');
    const cur = lecs.find((l) => l.id === id); const c = board && countLevels(board, map(), day()); const holes = c ? c.g + c.h : 0; const fresh = !saved(id).at;
    clear(root).append(
      h('div', { class: 'gf-hero' }, mole(), h('div', null, h('h1', null, T('كاشف الفجوات', 'Gap Finder')), h('p', null, T('كله ضغط، بدون كتابة. قل كم أنت واثق، وجاوب. اللي واثق منه وطلع غلط هو أخطر فجوة.', 'Just taps, no typing. Say how sure you are, then answer. Sure but wrong is the gap that costs you most.')))),
      h('div', { class: 'gf-card' }, h('p', { class: 'gf-sub' }, fresh ? T('ابدأ بهذي', 'Start with this one') : T('كمّل هذي', 'Carry on with this one')), h('h2', { dir: 'auto' }, title(cur)),
        c ? [h('div', { class: 'gf-pct' }, h('span', { class: 'gf-sub' }, T('الثابت من أفكارها', 'Ideas you hold')), h('b', null, `${nf(c.pct)}%`)),
          h('div', { class: 'gf-seg', role: 'group', 'aria-label': T('طول الجولة', 'Round length') }, SIZES.map(([n, ar, en, min]) => btn(size === n ? 'on' : '', [T(ar, en), h('small', null, T(`${nf(n)} أسئلة · ~${nf(min)} د`, `${n} cards · ~${min} min`))], () => { size = n; say('tick'); home(); }, { 'aria-pressed': String(size === n) }))),
          btn('gf-go', T('ابدأ الحفر ⛏️', 'Start digging ⛏️'), () => play({}), { disabled: !board.ideas.length }),
          holes ? h('div', { class: 'gf-acts' }, btn('gf-soft', T(`اردم فجواتي فقط (${nf(holes)})`, `Fill my gaps only (${holes})`), () => play({ only: new Set(board.ideas.filter((x) => 'gh'.includes(levelOf(map(), x.key, day()) || '-')).map((x) => x.key)) }))) : null,
          wall(null, (n) => play({ only: new Set(board.ideas.filter((x) => x.n === n).map((x) => x.key)) })), h('p', { class: 'gf-sub' }, T('كل طوبة فكرة. اضغط مرحلة تلعبها لحالها.', 'Every brick is one idea. Tap a stage to play only that stage.')), key()]
          : h('p', { class: 'gf-sub', role: 'status' }, T('أجهز الأسئلة', 'Getting the cards ready'))),
      h('h2', null, T('محاضرة ثانية', 'Another lecture')),
      h('div', { class: 'gf-list' }, lecs.filter((l) => l.id !== id).map((l) => { const s = saved(l.id); return btn('gf-lec', [h('span', { dir: 'auto' }, title(l)), h('span', { class: 'gf-sub' }, s.at ? `${nf(s.p || 0)}%` : T('جديدة', 'New')), s.at ? h('span', { class: 'gf-bar' }, h('i', { style: { transform: `scaleX(${(s.p || 0) / 100})` } })) : null], () => { say('tick'); window.scrollTo({ top: 0 }); open(l.id); }); })));
  }

  // ---------- a round ----------
  function play({ only = null } = {}) {
    const before = { ...map() }; const asked = new Set(); const rng = Math.random; const lang = A.explain();
    const byKey = Object.fromEntries(board.ideas.map((x) => [x.key, x])); const doc = (n, i) => { const t = A.doctor(id, n, i); return (t.includes('exam') ? 1.5 : 0) + (t.includes('rep') || t.includes('trap') ? 0.7 : 0); };
    const cards = makeRound(board, map(), { size, day: day(), lang, only, rng, asked, stars: A.stars, doctor: doc });
    if (!cards.length) return;
    const main = cards.length; const marks = []; const missed = new Map(); let at = 0; let combo = 0; let best = 0; let right = 0; let filled = 0; let repairs = false;
    document.body.classList.add('gf-on'); say('select'); show();

    function result(card, list, ok) { // list: [[idea key, kind, ok]]
      marks[at] = ok; combo = ok ? combo + 1 : 0; best = Math.max(best, combo); if (ok) right += 1;
      const changes = [];
      for (const [k, kind, good] of list) {
        const lv = nextLevel(levelOf(map(), k, day()), card.fix ? (good ? 'repair' : 'unsure') : kind, good); changes.push([k, lv]);
        if (!good && !card.fix) missed.set(k, { kind, avoid: card.q?.id }); if (good && card.fix) { filled += 1; missed.get(k).fixed = true; }
      }
      if (changes.length) save(changes);
      say(ok ? 'correct' : 'wrong');
    }
    function next() {
      clearTimeout(timer); at += 1;
      if (at >= cards.length && !repairs) {
        repairs = true;
        for (const [k, m] of [...missed].slice(0, REPAIRS)) { const c = cardFor(board, byKey[k], { lang, rng, asked, stars: A.stars, avoid: m.avoid }); if (c) cards.push({ ...c, fix: true }); }
      }
      if (at >= cards.length) finish(); else show();
    }
    function show() {
      const card = cards[at]; const idea = card.key ? byKey[card.key] : null; const st = idea && board.stages.find((s) => s.n === idea.n);
      const body = h('div', { class: 'gf-q' }); const face = h('span', null, mole('', true)); const comboEl = h('span', { class: `gf-combo${combo > 1 ? ' up' : ''}`, 'aria-label': T('على التوالي', 'In a row') }, combo > 1 ? `🔥${nf(combo)}` : '');
      const steps = h('div', { class: 'gf-steps', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(cards.length), 'aria-valuenow': String(at) }, cards.map((_, i) => h('i', { class: i < at ? (marks[i] ? 'ok' : 'no') : i === at ? 'on' : '' })));
      const label = card.fix ? T('نردم الحفرة', 'Fill the hole') : { hunt: T('إحماء: صيد الكلمات', 'Warm-up: word hunt'), link: T('وصّل', 'Connect'), name: T('وش اسمه؟', 'Name it') }[card.t] || (st ? A.t(st.title_ar) : '');
      clear(root).append(h('div', { class: 'gf-top' }, btn('gf-x', '✕', () => { say('tick'); home(); window.scrollTo({ top: 0 }); }, { 'aria-label': T('خروج، واللي جاوبته محفوظ', 'Leave, your answers are saved') }), steps, comboEl, face), body);
      const ctx = { card, idea, body, face,
        tag: (flip) => h('div', { class: 'gf-tag' }, h('b', { dir: 'auto' }, label), flip ? btn('gf-lang', A.quiz() === 'en' ? 'عربي' : 'English', flip) : null),
        done(list, ok, opt = {}) {
          result(card, list, ok); face.replaceChildren(mole(ok ? 'wow' : 'oops', true)); steps.children[at].className = ok ? 'ok' : 'no'; comboEl.textContent = combo > 1 ? `🔥${nf(combo)}` : '';
          body.append(feedback(ctx, ok, opt));
          const f = body.querySelector('.gf-fb'); f.querySelector('.gf-next').focus({ preventScroll: true }); if (f.getBoundingClientRect().bottom > window.innerHeight - 90) f.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } };
      ({ quiz, name, order, match, link, hunt })[card.t](ctx); window.scrollTo({ top: 0 });
    }
    function feedback({ idea, body }, ok, { head, lines = [], auto = false, hidden = false }) {
      const en = lang === 'en'; const take = idea?.take ? idea.take[en ? 1 : 0] || idea.take[0] : null;
      const go = btn(`gf-next${auto ? ' auto' : ''}`, [h('i', { style: { '--t': `${AUTO_MS}ms` } }), at + 1 < cards.length || (!repairs && missed.size) ? T('التالي', 'Next') : T('شف النتيجة', 'See the result')], next);
      const box = h('div', { class: `gf-fb ${ok ? 'ok' : hidden ? 'hid' : 'no'}`, role: 'status' }, h('b', null, head), lines.filter(Boolean).map((x) => h('p', { dir: 'auto' }, x)), take ? h('p', { class: 'gf-take', dir: 'auto' }, `📌 ${take}`) : null,
        h('div', { class: 'gf-acts' }, go, idea?.page && A.hasSlides(id) ? btn('gf-soft', T(`سلايد ${nf(idea.page)}`, `Slide ${idea.page}`), () => { stop(); A.slide(id, idea.page); }) : null));
      const stop = () => { clearTimeout(timer); go.classList.remove('auto'); };
      if (auto) { timer = setTimeout(() => { if (root.isConnected) next(); }, AUTO_MS); body.addEventListener('pointerdown', (e) => { if (!go.contains(e.target)) stop(); }); }
      return box;
    }

    // Question text in the quiz language, options in the order they are shown.
    function view(card) {
      const q = card.q; const bankRow = card.src === 'bank'; const x = A.why(q, bankRow, id); const want = A.quiz();
      if (bankRow) { const ar = want === 'ar' && x?.ar; const w = A.bankWhy(q.id) || []; return { en: !ar, stem: ar ? x.ar.stem : q.q, opts: q.o.map((o, i) => ({ t: (ar && x.ar.options?.[i]) || o, ok: i === q.a, why: x?.w?.[ar ? 0 : 1]?.[i] })), explain: ar ? w[0] : w[1] || w[0] }; }
      const e0 = A.qEn(q, id); const e = want === 'en' && e0 && !A.badEn(q, e0) ? e0 : null; const v = { en: !!e, vig: e ? e.vignette : q.vignette_ar, stem: e ? e.stem : q.stem_ar, explain: e ? e.explain : q.explain_ar };
      if (q.type === 'order') v.items = e ? e.a : q.a; else if (q.type === 'match') v.pairs = e ? e.a : q.a;
      else v.opts = A.arrange(q).map((o) => { const i = q.options.indexOf(o); return { t: e ? e.options[i] : o, ok: i === q.a, why: x?.w?.[e ? 1 : 0]?.[i] }; });
      return v;
    }
    const flipper = (ctx, draw) => () => { A.setQuiz(A.quiz() === 'en' ? 'ar' : 'en'); say('tick'); draw(); };
    const stemOf = (v) => [v.vig ? h('p', { class: 'gf-vig', dir: 'auto' }, v.vig) : null, h('p', { class: 'gf-stem', dir: 'auto' }, v.stem)];

    function quiz(ctx) {
      let bet = null; let over = false;
      function draw() {
        const v = view(ctx.card); clear(ctx.body).append(ctx.tag(over ? null : flipper(ctx, draw)), ...stemOf(v));
        if (!bet) {
          ctx.body.append(h('p', { class: 'gf-ask' }, T('قبل ما تشوف الخيارات: تعرف الجواب؟', 'Before you see the options: do you know it?')), h('div', { class: 'gf-bet' }, [['sure', '😎', T('واثق', 'Sure'), 'var(--s)'], ['unsure', '🤔', T('مو متأكد', 'Not sure'), 'var(--k)'], ['none', '🕳️', T('ما أعرف', 'No idea'), 'var(--g)']].map(([k, icon, text, c]) =>
            btn('', [h('span', { 'aria-hidden': 'true' }, icon), text], () => { bet = k; say('tick'); if (k === 'none') answer(-1); else draw(); }, { style: { '--c': c } }))));
          return;
        }
        ctx.body.append(h('div', { class: 'gf-opts' }, v.opts.map((o, i) => btn('gf-o', h('span', { dir: 'auto' }, o.t), () => answer(i)))));
      }
      function answer(i) {
        if (over) return; over = true; const v = view(ctx.card); const ok = i >= 0 && v.opts[i].ok; const r = v.opts.find((o) => o.ok); clear(ctx.body).append(ctx.tag(null), ...stemOf(v),
          h('div', { class: 'gf-opts' }, v.opts.map((o, k) => btn(`gf-o ${o.ok ? 'ok' : k === i ? 'no' : 'dim'}`, [h('span', { dir: 'auto' }, o.t), !ok && k === i && o.why ? h('small', { dir: 'auto' }, o.why) : null], null, { disabled: true }))));
        const hidden = bet === 'sure' && !ok;
        ctx.done([[ctx.card.key, bet, ok]], ok, { hidden, auto: ok && bet === 'sure', lines: [r.why || v.explain],
          head: ok ? (bet === 'sure' ? T('ثابتة! ثقتك في محلها', 'Solid! You were right to be sure') : T('صح! تعرفها أكثر مما تظن', 'Right! You know it better than you think')) : hidden ? T('فجوة مخفية! كنت واثق وطلعت غير', 'Hidden gap! You were sure, and it is something else') : bet === 'none' ? T('تمام، هذي فكرتها', 'Fine, here is the idea') : T('لقينا فجوة', 'Found a gap') });
      }
      draw();
    }
    function name(ctx) {
      const c = ctx.card; const opts = h('div', { class: 'gf-opts' }); ctx.body.append(ctx.tag(null), h('p', { class: 'gf-stem', dir: 'auto' }, c.clue), opts);
      c.opts.forEach((w) => opts.append(btn('gf-o', h('span', { dir: 'auto' }, w), () => { const ok = w === c.right; [...opts.children].forEach((b, i) => { b.disabled = true; b.classList.add(c.opts[i] === c.right ? 'ok' : c.opts[i] === w ? 'no' : 'dim'); }); ctx.done([[c.key, 'pair', ok]], ok, { auto: ok, head: ok ? T('عرفته!', 'You named it!') : T(`هذا ${c.right}`, `It is ${c.right}`) }); })));
    }
    const shake = (el) => { el.classList.remove('gf-shake'); void el.offsetWidth; el.classList.add('gf-shake'); say('alert'); };
    function order(ctx) {
      const items0 = view(ctx.card).items; const mix = items0.map((_, i) => i).sort(() => rng() - 0.5); if (mix.every((x, i) => x === i)) mix.reverse(); const placed = []; let slips = 0;
      const same = (a, b) => ctx.card.q.a[a] === ctx.card.q.a[b];
      function draw() {
        const v = view(ctx.card); clear(ctx.body).append(ctx.tag(flipper(ctx, draw)), ...stemOf(v), h('p', { class: 'gf-ask' }, T('اضغطها بالترتيب الصحيح', 'Tap them in the right order')),
          h('div', { class: 'gf-opts' }, mix.map((i) => { const n = placed.indexOf(i); return btn(`gf-o${n >= 0 ? ' ok' : ''}`, h('span', { dir: 'auto' }, `${n >= 0 ? `${nf(n + 1)}. ` : ''}${v.items[i]}`), (e) => {
            if (!same(i, placed.length)) { slips += 1; shake(e.currentTarget); return; }
            placed.push(i); say('tick'); draw(); if (placed.length === items0.length) { ctx.body.querySelector('.gf-lang')?.remove(); const ok = slips <= 1; ctx.done([[ctx.card.key, 'pair', ok]], ok, { auto: false, lines: [v.explain], head: slips === 0 ? T('ترتيب كامل بدون غلطة!', 'Perfect order!') : ok ? T('رتبتها، بغلطة وحدة', 'Ordered, with one slip') : T(`رتبتها بعد ${nf(slips)} محاولات غلط`, `Ordered after ${slips} wrong taps`) }); }
          }, { disabled: n >= 0 }); })));
      }
      draw();
    }
    // Two columns: tap one on each side. rows: [{ l, r }]; the same right text may fit more than one row.
    function pairs(ctx, rowsOf, flip, finishPairs) {
      const n = rowsOf().length; const order2 = ctx.card.order || [...Array(n).keys()].sort(() => rng() - 0.5); const done = new Set(); const bad = new Set(); const usedR = new Set(); let selL = null; let selR = null; let slips = 0;
      function draw() {
        const rows = rowsOf(); clear(ctx.body).append(ctx.tag(flip ? flipper(ctx, draw) : null), ...(flip ? stemOf(view(ctx.card)) : []), h('p', { class: 'gf-ask' }, T('اضغط واحد من كل جهة', 'Tap one on each side')),
          h('div', { class: 'gf-pair' }, h('div', null, rows.map((r, i) => btn(`gf-chip${done.has(i) ? ' ok' : selL === i ? ' on' : ''}`, h('span', { dir: 'auto' }, r.l), () => { selL = selL === i ? null : i; tap(); }, { disabled: done.has(i) }))),
            h('div', null, order2.map((i) => btn(`gf-chip${usedR.has(i) ? ' ok' : selR === i ? ' on' : ''}`, h('span', { dir: 'auto' }, rows[i].r), () => { selR = selR === i ? null : i; tap(); }, { disabled: usedR.has(i) })))));
      }
      function tap() {
        if (selL === null || selR === null) { say('tick'); draw(); return; }
        const rows = rowsOf(); const l = selL; const r = selR; selL = null; selR = null; const base = (s) => String(s).replace(/\s*\((مثال آخر|another example)\)\s*$/i, '');
        if (l === r || rows[l].r === rows[r].r || base(rows[l].l) === base(rows[r].l)) { done.add(l); usedR.add(r); say('select'); draw(); if (done.size === n) { ctx.body.querySelector('.gf-lang')?.remove(); finishPairs(bad, slips); } } else { slips += 1; bad.add(l); draw(); shake(ctx.body.querySelector('.gf-pair')); }
      }
      draw();
    }
    const pairHead = (slips) => (slips === 0 ? T('كلها صح من أول مرة!', 'All right first time!') : T(`خلصتها بعد ${nf(slips)} محاولات غلط`, `Done after ${slips} wrong tries`));
    function match(ctx) { pairs(ctx, () => view(ctx.card).pairs.map(([l, r]) => ({ l, r })), true, (bad, slips) => ctx.done([[ctx.card.key, 'pair', slips <= 1]], slips <= 1, { lines: [view(ctx.card).explain], head: pairHead(slips) })); }
    function link(ctx) { const rows = ctx.card.rows; pairs(ctx, () => rows, false, (bad, slips) => ctx.done(rows.map((r, i) => [r.key, 'pair', !bad.has(i)]), slips <= 1, { head: pairHead(slips), lines: [...bad].map((i) => `${rows[i].l}: ${rows[i].r}`) })); }
    function hunt(ctx) {
      const words = ctx.card.words; const on = new Set(); const need = words.filter((w) => w.key).length;
      const chips = h('div', { class: 'gf-chips' }); const go = btn('gf-go', '', check); const label = () => { go.textContent = T(`اخترت ${nf(on.size)} من ${nf(need)}`, `${on.size} of ${need} chosen`); go.disabled = on.size !== need; if (on.size === need) go.textContent = T('شوف', 'Check'); };
      words.forEach((w, i) => chips.append(btn('gf-chip', h('bdi', null, w.w), (e) => { if (on.has(i)) on.delete(i); else if (on.size < need) on.add(i); else { shake(e.currentTarget); return; } e.currentTarget.classList.toggle('on', on.has(i)); say('tick'); label(); })));
      ctx.body.append(ctx.tag(null), h('p', { class: 'gf-stem' }, T(`خمس كلمات من محاضرة «${title(lecs.find((l) => l.id === id))}». طلّعها بدون ما تفكر كثير.`, `Five of these words belong to “${title(lecs.find((l) => l.id === id))}”. Pick them fast.`)), chips, go); label();
      function check() {
        go.remove(); let good = 0; [...chips.children].forEach((b, i) => { b.disabled = true; const mine = on.has(i); const yes = !!words[i].key; b.classList.remove('on'); b.classList.add(mine && yes ? 'ok' : mine ? 'no' : yes ? 'miss' : 'x'); if (mine && yes) good += 1; });
        ctx.done([], good >= 4, { head: good === need ? T('كلها! ذاكرتك صاحية', 'All five! Your memory is awake') : T(`${nf(good)} من ${nf(need)}، والمنقطة هي اللي فاتتك`, `${good} of ${need}. The dashed ones are what you missed`) });
      }
    }

    // ---------- the end ----------
    function finish() {
      save([], true); document.body.classList.remove('gf-on'); const m = map(); const was = countLevels(board, before, day()); const now = countLevels(board, m, day()); let xp = 0;
      const pay = (rid, n) => { const g = progress.rewardOnce(rid, n); if (g.ok) xp += g.xp; };
      for (const s of board.stages) { const list = board.ideas.filter((x) => x.n === s.n); if (list.length && list.filter((x) => levelOf(m, x.key, day()) === 's').length / list.length >= 0.8) pay(`gap:${id}.${s.n}`, 20); }
      pay(`gapday:${day()}`, 10);
      const good = right / cards.length >= 0.7; say(good ? 'level' : 'reveal'); if (good) A.confetti(34);
      const open_ = [...missed].filter(([, x]) => !x.fixed).map(([k]) => byKey[k]); const lefts = board.ideas.filter((x) => 'gh'.includes(levelOf(m, x.key, day()) || '-'));
      const en = lang === 'en';
      clear(root).append(h('div', { class: 'gf-card gf-end' }, mole(good ? 'wow' : ''), h('div', { class: 'gf-score' }, `${nf(now.pct)}% `, h('small', null, now.pct !== was.pct ? T(`كانت ${nf(was.pct)}%`, `was ${was.pct}%`) : T('ثابت', 'held'))), h('p', { class: 'gf-sub', dir: 'auto' }, title(lecs.find((l) => l.id === id))),
        h('div', { class: 'gf-facts' }, h('div', null, h('b', null, `${nf(right)}/${nf(cards.length)}`), T('صح', 'Right')), h('div', null, h('b', null, `${nf(filled)}/${nf(missed.size)}`), T('فجوات انردمت', 'Gaps filled')), h('div', null, h('b', null, `🔥${nf(best)}`), T('أطول سلسلة', 'Best run'))),
        xp ? h('p', { class: 'gf-sub', style: { marginTop: '10px' } }, `+${nf(xp)} XP`) : null,
        btn('gf-go', T('جولة ثانية ⛏️', 'Another round ⛏️'), () => play({ only })), h('div', { class: 'gf-acts' }, lefts.length ? btn('gf-soft', T(`فجواتي فقط (${nf(lefts.length)})`, `My gaps only (${lefts.length})`), () => play({ only: new Set(lefts.map((x) => x.key)) })) : null, btn('gf-soft', T('رجوع', 'Back'), () => { say('tick'); home(); window.scrollTo({ top: 0 }); }))),
        open_.length ? h('div', { class: 'gf-card' }, h('h2', null, T('راجع هذي', 'Review these')), h('p', { class: 'gf-sub' }, T('الضغطة توديك لشرحها.', 'A tap opens the explanation.')), open_.map((x) => h('a', { class: `gf-hole ${levelOf(m, x.key, day())}`, href: `#lecture-${id}-${x.n}` }, h('b', { dir: 'auto' }, (x.take && (x.take[en ? 1 : 0] || x.take[0])) || x.name || x.ar), h('small', { dir: 'auto' }, A.t(board.stages.find((s) => s.n === x.n).title_ar))))) : null,
        h('div', { class: 'gf-card' }, h('h2', null, T('جدار معرفتك', 'Your knowledge wall')), wall(before), key()));
      window.scrollTo({ top: 0 });
    }
  }
  open(id);
  return root;
}
