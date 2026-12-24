import { fillName } from './sync.js';
import { h, nf, clear } from './dom.js';
import { SHOP, SHOP_CATEGORIES } from '../../data/shop.js';
import { buy, useItem, hasItem, openLuckyBox, equip, equippedItem, priceFor, shortfall, PER_ANSWER, PER_STAGE } from '../core/economy.js';
import { evaluateAchievements } from '../core/achievements.js';
import { audio } from './audio.js';
import { toast, confetti, announceAchievements } from './celebrate.js';
import { uiLocale } from './uilang.js';
import { holdRepeat } from '../../../shared/hold-repeat.js';

const REASON = { blocked: 'الشراء مقفول على حسابك حالياً', funds: 'توكنزك ما تكفي', owned: 'تملكه من قبل', unknown: 'عنصر غير معروف' };

function achieve(progress) {
  announceAchievements(evaluateAchievements(progress));
}

// Not enough tokens yet: say what is missing and how to earn it, instead of a dead button.
const meter = (s) => h('div', { class: 'need-meter', 'aria-hidden': 'true', style: { '--p': String(s.price ? Math.min(1, s.have / s.price) : 1) } }, h('i'));
function explainShort(progress, it) {
  document.querySelector('.need-veil')?.remove();
  const s = shortfall(progress, it);
  const back = document.activeElement;
  const close = () => { veil.remove(); removeEventListener('hashchange', close); removeEventListener('keydown', onKey); if (back?.isConnected) back.focus({ preventScroll: true }); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const ok = h('button', { type: 'button', class: 'btn ghost', onclick: close }, 'تمام');
  const veil = h('div', { class: 'need-veil', onclick: (e) => { if (e.target === veil) close(); } },
    h('div', { class: 'need-pop', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'التوكنز ما تكفي' },
      h('span', { class: 'need-coin', 'aria-hidden': 'true', text: '◉' }),
      h('h2', { text: `ناقصك ${nf(s.need)} توكنز` }),
      h('p', { text: `سعره ${nf(s.price)} ◉ وعندك ${nf(s.have)} ◉` }),
      meter(s),
      h('b', { class: 'need-how', text: 'كيف تجمع التوكنز؟' }),
      h('ul', null,
        h('li', { text: `أسئلة تجاوبها صح: ${nf(s.answers)} (كل سؤال ${nf(PER_ANSWER)} ◉ أول مرة)` }),
        h('li', { text: `أو مراحل تخلصها: ${nf(s.stages)} (كل مرحلة ${nf(PER_STAGE)} ◉)` })),
      h('div', { class: 'need-row' }, h('a', { class: 'btn primary', href: '#home', onclick: close }, 'اختر محاضرة وابدأ'), ok)));
  addEventListener('hashchange', close); addEventListener('keydown', onKey);
  document.body.append(veil); audio.play('tick'); ok.focus({ preventScroll: true });
}

let previewT = null;
// Try a theme for a few seconds before buying; it always goes back to the saved one.
function preview(theme) {
  return h('button', { type: 'button', class: 'btn ghost', onclick: () => {
    const root = document.documentElement; const back = root.dataset.prevTheme ?? root.dataset.theme ?? '';
    root.dataset.prevTheme = back; root.dataset.theme = theme; clearTimeout(previewT);
    previewT = setTimeout(() => { root.dataset.theme = root.dataset.prevTheme; delete root.dataset.prevTheme; }, 6000);
  } }, 'جرّبه 6 ثوانٍ');
}

export function renderShop(progress) {
  const root = h('div', { class: 'shop' });
  let cat = 'all';
  function card(it) {
    const owned = it.kind === 'permanent' && hasItem(progress, it.id);
    const s = shortfall(progress, it);
    const short = !owned && s.need > 0;
    const btn = h('button', { type: 'button', class: 'btn ' + (short ? 'need-btn' : 'primary'), disabled: owned, onclick: (e) => {
      if (short) { explainShort(progress, it); return; }
      const b = e.currentTarget; if (b.disabled) return; b.disabled = true; // guards double tap
      const r = buy(progress, it.id);
      if (r.ok) { audio.play('buy'); toast(`اشتريت ${fillName(it.name_ar, progress)}${it.kind === 'permanent' ? '. تلقاه في الحقيبة' : ''}`, 'gold'); confetti(24); achieve(progress); }
      else toast(REASON[r.reason] || 'تعذّر الشراء', 'warn');
      draw();
    } }, owned ? 'عندك ✓' : short ? `ناقصك ${nf(s.need)} توكنز ◉ · كيف أجمعها؟` : `اشترِ · ${nf(priceFor(progress, it))} ◉`);
    // Holding the button buys the next one every ~0.6 s, up to 8 in a row, and stops by itself when tokens run out.
    // Items you can only own once never repeat. The first buy happens after the delay; a quick tap is the normal click.
    if (!owned && !short && it.kind !== 'permanent') {
      holdRepeat(btn, () => {
        const r = buy(progress, it.id);
        if (!r.ok) { toast(REASON[r.reason] || 'تعذّر الشراء', 'warn'); return false; }
        audio.play('buy'); achieve(progress); draw();
      }, { delay: 500, every: 600, max: 8, onEnd: (n) => toast(`اشتريت ${nf(n)} ${n === 1 ? 'مرة' : 'مرات'}`, 'gold') });
    }
    const count = it.kind === 'consumable' ? (progress.state.inventory[it.id] || 0) : (it.grants ? (progress.state.inventory[Object.keys(it.grants)[0]] || 0) : null);
    return h('article', { class: 'item' + (owned ? ' owned' : '') },
      h('span', { class: 'ico big', 'aria-hidden': 'true', text: it.icon }),
      h('h3', { text: fillName(it.name_ar, progress) }), h('p', { text: it.description_ar }),
      count ? h('span', { class: 'badge', text: `عندك ${nf(count)}` }) : null, it.theme && !owned ? preview(it.theme) : null,
      short ? h('span', { class: 'need-have', text: `عندك ${nf(s.have)} من ${nf(s.price)} ◉` }) : null, short ? meter(s) : null, btn);
  }
  // اشترِ الكل: العناصر الدائمة التي ما تملكها في القسم. إذا التوكنز ما تكفي ما يشتري شيئاً (لا شراء جزئي مفاجئ).
  function buyAll(c) {
    const left = SHOP.filter((it) => it.category === c.id && it.kind === 'permanent' && !hasItem(progress, it.id));
    if (!left.length) return null;
    const total = left.reduce((n, it) => n + priceFor(progress, it), 0);
    const names = left.map((it) => fillName(it.name_ar, progress)).join('، ');
    let armed = false, timer;
    const label = () => `اشترِ كل ${c.title_ar} · ${nf(total)} ◉`;
    const btn = h('button', { type: 'button', class: 'btn buyall', 'aria-label': `اشترِ كل ${c.title_ar}`, title: names, onclick: (e) => {
      const b = e.currentTarget; if (b.disabled) return;
      if (!armed) { armed = true; b.textContent = `أكّد: ${nf(left.length)} عناصر من ${c.title_ar} · ${nf(total)} ◉`; b.classList.add('armed'); timer = setTimeout(() => { armed = false; b.classList.remove('armed'); b.textContent = label(); }, 5000); return; }
      clearTimeout(timer);
      if (progress.state.tokens < total && !progress.perks?.freeShop) { toast(`تحتاج ${nf(total - progress.state.tokens)} توكنز زيادة لشراء الكل`, 'warn'); armed = false; b.classList.remove('armed'); b.textContent = label(); return; }
      b.disabled = true; let n = 0;
      for (const it of left) { const r = buy(progress, it.id); if (r.ok) n++; else if (r.reason === 'blocked') { toast(REASON.blocked, 'warn'); break; } }
      if (n) { audio.play('buy'); toast(`اشتريت ${nf(n)} عناصر من ${c.title_ar}. تلقاها في الحقيبة`, 'gold'); confetti(40); achieve(progress); }
      draw();
    } }, label());
    return btn;
  }
  function draw() {
    const tabs = h('div', { class: 'ck-chips', role: 'tablist', 'aria-label': 'أقسام المتجر' },
      [{ id: 'all', title_ar: 'الكل', icon: '🛍️' }, ...SHOP_CATEGORIES].map((c) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(cat === c.id), class: 'ck-chip' + (cat === c.id ? ' on' : ''), style: { '--ckc': 'var(--eosin)' }, onclick: () => { cat = c.id; draw(); } }, c.icon, ' ', c.title_ar)));
    const cats = cat === 'all' ? SHOP_CATEGORIES : SHOP_CATEGORIES.filter((c) => c.id === cat);
    clear(root).append(
      h('h1', { text: 'المتجر' }),
      h('p', { class: 'lead', text: `عندك ${nf(progress.state.tokens)} توكنز. كل عنصر هنا يفيد مذاكرتك فعلاً.` }),
      tabs,
      ...cats.map((c) => h('section', { class: 'shop-cat' }, h('div', { class: 'sect-row' }, h('h2', { class: 'sect' }, c.icon, ' ', c.title_ar), buyAll(c)),
        h('div', { class: 'shop-grid' }, SHOP.filter((it) => it.category === c.id).map(card)))));
  }
  draw();
  const un = progress.subscribe(() => { if (!root.isConnected) un(); else draw(); });
  return root;
}

export function renderBag(progress, settings) {
  const root = h('div', { class: 'bag' });
  let prize = null; // result card of the last lucky box
  const link = (href, label) => h('a', { class: 'btn', href }, label);
  function actionFor(it) {
    if (it.id === 'xp-booster' || it.id === 'xp-booster-long') return h('button', { type: 'button', class: 'btn primary', onclick: () => { const r = useItem(progress, it.id); if (r.ok) { audio.play('level'); toast(`معزّز XP شغّال لين ${new Date(r.until).toLocaleTimeString(uiLocale(), { hour: '2-digit', minute: '2-digit' })}`, 'gold'); } } }, 'شغّله الآن');
    if (it.id === 'lucky-box') return h('button', { type: 'button', class: 'btn primary', onclick: () => { const r = openLuckyBox(progress); if (r.ok) { prize = r; audio.play('achievement'); confetti(40); draw(); } } }, 'افتح الصندوق');
    if (it.id === 'mnemo-trainer') return link('#mnemo', 'افتح المدرّب');
    if (it.id === 'gap-finder') return link('#blurt', 'افتح الكاشف');
    if (it.id === 'exam-planner') return link('#planner', 'افتح المخطط');
    if (it.id === 'mock-exam') return link('#exam', 'ابدأ اختباراً');
    if (it.theme) { const on = settings.theme === it.theme; return h('button', { type: 'button', class: 'btn' + (on ? '' : ' primary'), 'aria-pressed': String(on), onclick: () => { settings.setTheme(on ? 'default' : it.theme); draw(); } }, on ? 'أوقف الثيم' : 'فعّل الثيم'); }
    if (it.id === 'focus-theme') return h('button', { type: 'button', class: 'btn', onclick: () => { settings.setTheme(settings.theme === 'focus' ? 'default' : 'focus'); draw(); } }, settings.theme === 'focus' ? 'أوقف الثيم' : 'فعّل الثيم');
    if (it.id === 'revision-room') return link('#review', 'افتح الغرفة');
    if (it.id === 'mistake-notebook') return link('#mistakes', 'افتح الدفتر');
    if (it.id === 'flashcards') return link('#cards', 'افتح البطاقات');
    if (it.id === 'focus-timer') return link('#focus', 'افتح المؤقّت');
    if (it.id === 'med-dictionary') return link('#dictionary', 'افتح القاموس');
    if (it.id === 'streak-shield') return h('p', { class: 'hint', text: 'يشتغل لحاله: لو فاتك يوم وفتحت التطبيق اليوم اللي بعده، ينحسب يومك.' });
    if (it.slot) {
      const on = equippedItem(progress, it.slot)?.id === it.id;
      return h('button', { type: 'button', class: 'btn' + (on ? '' : ' primary'), 'aria-pressed': String(on), onclick: () => { equip(progress, it.id, !on); audio.play('select'); } }, on ? 'أزله' : (it.slot === 'title' ? 'البسه' : 'فعّله'));
    }
    return h('p', { class: 'hint', text: 'يظهر زره داخل السؤال تلقائياً.' });
  }
  function draw() {
    const items = SHOP.filter((it) => (progress.state.inventory[it.id] || 0) > 0);
    clear(root).append(h('h1', { text: 'حقيبتك' }), h('a', { class: 'sl-free', href: '#slides' }, h('span', { 'aria-hidden': 'true', text: '🖼' }), h('span', null, h('b', { text: 'مكتبة السلايدات' }), h('small', { text: 'مجانية لكل المحاضرات، افتحها وكبّر وتنقّل' }))));
    if (prize) root.append(h('div', { class: 'prize', role: 'status' }, h('span', { 'aria-hidden': 'true', text: '🎉' }), h('b', { text: `طلع لك: ${fillName(prize.label_ar, progress)}` }), h('button', { type: 'button', class: 'btn ghost', onclick: () => { prize = null; draw(); } }, 'تمام')));
    if (!items.length) { root.append(h('p', { class: 'lead', text: 'الحقيبة فاضية. اجمع توكنز من الأسئلة وروح المتجر.' }), h('a', { class: 'btn primary', href: '#shop' }, 'اذهب للمتجر')); return; }
    root.append(h('div', { class: 'shop-grid' }, items.map((it) => {
      const n = progress.state.inventory[it.id];
      return h('article', { class: 'item owned' }, h('span', { class: 'ico big', 'aria-hidden': 'true', text: it.icon }), h('h3', { text: fillName(it.name_ar, progress) }), h('p', { text: it.description_ar }),
        it.kind === 'consumable' ? h('span', { class: 'badge', text: `عندك ${nf(n)}` }) : null, actionFor(it));
    })));
  }
  draw();
  const un = progress.subscribe(() => { if (!root.isConnected) un(); else draw(); });
  return root;
}
