import { XP_ANSWER, XP_STAGE } from './progress.js';
import { SHOP } from '../../data/shop.js';

const find = (id) => SHOP.find((i) => i.id === id);
const MIN = 60 * 1000;
const BOOST_MS = { 'xp-booster': 20 * MIN, 'xp-booster-long': 60 * MIN };

export const hasItem = (progress, id) => (progress.state.inventory[id] || 0) > 0;

export const PER_ANSWER = Math.floor(XP_ANSWER / 3);
export const PER_STAGE = Math.floor(XP_STAGE / 3);
// What this learner really pays, and what is still missing.
export const priceFor = (progress, item) => (progress.perks?.freeShop ? 0 : progress.perks?.halfShop ? Math.ceil(item.price / 2) : item.price);
export function shortfall(progress, item) {
  const price = priceFor(progress, item); const have = progress.state.tokens; const need = Math.max(0, price - have);
  return { price, have, need, answers: Math.ceil(need / PER_ANSWER), stages: Math.ceil(need / PER_STAGE) };
}

export function buy(progress, itemId) {
  const item = find(itemId);
  if (!item) return { ok: false, reason: 'unknown' };
  if (item.kind === 'permanent' && hasItem(progress, itemId)) return { ok: false, reason: 'owned' };
  if (progress.perks?.blockShop) return { ok: false, reason: 'blocked' };
  const cost = progress.perks?.halfShop ? Math.ceil(item.price / 2) : item.price;
  if (!progress.perks?.freeShop && !progress.spend(cost)) return { ok: false, reason: 'funds' };
  if (item.grants) for (const [id, n] of Object.entries(item.grants)) progress.addItem(id, n);
  else progress.addItem(itemId, 1);
  return { ok: true };
}

export function useItem(progress, itemId) {
  const item = find(itemId);
  if (!item || item.kind !== 'consumable') return { ok: false };
  if (!progress.takeItem(itemId)) return { ok: false };
  if (BOOST_MS[itemId]) {
    // A new booster adds on top of one that is still running, so nothing is wasted.
    const t = progress.now().getTime();
    const until = Math.max(t, progress.state.boostUntil || 0) + BOOST_MS[itemId];
    progress.setBoost(until);
    return { ok: true, effect: 'boost', until };
  }
  return { ok: true, effect: itemId };
}

// Lucky box prizes. Weights sum to 100; the average prize is worth less than the box costs,
// so it is a treat and never a way to farm tokens.
export const LUCKY = [
  { w: 30, tokens: 20 }, { w: 25, tokens: 40 }, { w: 18, tokens: 60 }, { w: 8, tokens: 120 },
  { w: 10, item: 'hint' }, { w: 5, item: 'second-chance' }, { w: 4, item: 'xp-booster' },
];
export function prizeLabel(p) { return p.tokens ? `${p.tokens} توكنز` : find(p.item).name_ar; }

export function openLuckyBox(progress, rng = Math.random) {
  if (!progress.takeItem('lucky-box')) return { ok: false };
  let r = rng() * 100;
  let prize = LUCKY[LUCKY.length - 1];
  for (const p of LUCKY) { if (r < p.w) { prize = p; break; } r -= p.w; }
  if (prize.tokens) progress.setTokens(progress.state.tokens + prize.tokens);
  else progress.addItem(prize.item, 1);
  return { ok: true, prize, label_ar: prizeLabel(prize) };
}

// Cosmetics: one title and one celebration style at a time. Only things you own can be equipped.
export function equip(progress, itemId, on = true) {
  const item = find(itemId);
  if (!item || !item.slot || !hasItem(progress, itemId)) return false;
  progress.equip(item.slot, on ? itemId : null);
  return true;
}
export const equippedItem = (progress, slot) => { const id = progress.state.equipped?.[slot]; return id && hasItem(progress, id) ? find(id) : null; };

export const FOCUS_XP_PER_MIN = 1.2;

// ---- gifts and permissions the
// Gifts and permissions the site
// A person's record lives at grants/<their id>: { perms: { gift: true }, queue: [ { gid, type, n, item, hours, at, note } ] }.
// Each queue entry is applied once on that person's device; the applied ids are remembered in their own save.
export const PERMS = [
  { id: 'gift', label_ar: 'زر ضبط التوكنز في الإعدادات', icon: '🎁', desc_ar: 'يظهر له في الإعدادات زر يضبط به رصيده من التوكنز بنفسه.' },
  { id: 'freeShop', label_ar: 'المتجر مجاني له', icon: '🛍️', desc_ar: 'يشتري أي شيء من المتجر بدون ما يُخصم من رصيده.' },
  { id: 'doubleXp', label_ar: 'XP مضاعف دائماً', icon: '⚡', desc_ar: 'كل XP يكسبه يتضاعف طول ما الصلاحية مفتوحة.' },
  { id: 'halfShop', label_ar: 'المتجر بنصف السعر', icon: '🏷️', desc_ar: 'كل شيء في المتجر عليه بنصف ثمنه (يُقرَّب للأعلى). لو فتحت «المتجر مجاني» يغلب عليه.' },
  { id: 'streakSafe', label_ar: 'السلسلة ما تنكسر', icon: '🛡️', desc_ar: 'لو غاب أياماً ما تنقطع سلسلته، تكمل من حيث وقفت.' },
];
// Restrictions the
export const BLOCKS = [
  { id: 'shop', label_ar: 'الشراء من المتجر', icon: '🛍️', desc_ar: 'ما يقدر يشتري من المتجر.' },
  { id: 'review', label_ar: 'غرفة المراجعة', icon: '🔁', desc_ar: 'غرفة المراجعة تنقفل عليه.' },
  { id: 'dictionary', label_ar: 'القاموس', icon: '📖', desc_ar: 'القاموس ينقفل عليه.' },
  { id: 'handoff', label_ar: 'الهاند أوف', icon: '📄', desc_ar: 'ما يقدر يفتح الهاند أوف.' },
];
export const GRANT_TYPES = [
  { id: 'tokens', label_ar: 'أضف توكنز', icon: '◉', num: true, desc_ar: 'يزيد رصيده بالعدد اللي تكتبه.' },
  { id: 'takeTokens', label_ar: 'اسحب توكنز', icon: '➖', num: true, desc_ar: 'ينقص رصيده بالعدد اللي تكتبه (ما ينزل تحت الصفر).' },
  { id: 'setTokens', label_ar: 'اضبط التوكنز على رقم', icon: '🎯', num: true, desc_ar: 'يجعل رصيده رقماً محدداً مهما كان قبل.' },
  { id: 'xp', label_ar: 'أضف XP', icon: '⭐', num: true, desc_ar: 'يزيد خبرته، وقد يرفع مستواه.' },
  { id: 'item', label_ar: 'أعطه غرضاً من المتجر', icon: '🎁', num: true, item: true, desc_ar: 'يوصله الغرض في مخزونه مباشرة بدون شراء.' },
  { id: 'boost', label_ar: 'مضاعف XP بالساعات', icon: '⚡', num: true, desc_ar: 'يضاعف XP له لعدد الساعات اللي تكتبه (يُضاف على أي مضاعف شغّال).' },
  { id: 'shield', label_ar: 'أعطه درع سلسلة', icon: '🛡️', num: true, desc_ar: 'كل درع يحمي سلسلته من يوم غياب واحد.' },
  { id: 'streak', label_ar: 'أضف أيام سلسلة', icon: '🔥', num: true, desc_ar: 'يزيد عدّاد سلسلته بالأيام اللي تكتبها.' },
  { id: 'pack', label_ar: 'حزمة ترحيب', icon: '🎉', num: true, desc_ar: 'الرقم = عدد التوكنز، ومعها درعان للسلسلة وساعتان XP مضاعف.' },
  { id: 'rename', label_ar: 'غيّر اسمه', icon: '✏️', text: true, desc_ar: 'يتغيّر الاسم اللي يظهر له في الميداليات والألقاب.' },
  { id: 'message', label_ar: 'أرسل له رسالة', icon: '📩', text: true, desc_ar: 'تظهر له في بطاقة هدية أول ما يفتح الموقع أو فوراً لو هو داخل.' },
];

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
export const newGid = () => `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function makeGrant(type, n, extra = {}) {
  const t = GRANT_TYPES.find((x) => x.id === type);
  if (!t) return null;
  const amount = Math.floor(num(n));
  if (t.text && !String(extra.note || '').trim()) return null;
  if (t.num && !(amount > 0 || (type === 'setTokens' && amount >= 0))) return null;
  if (t.item && !extra.item) return null;
  return { gid: newGid(), type, n: amount, item: extra.item || null, at: Date.now(), note: String(extra.note || '').slice(0, 140) };
}

// Applies one grant to a progress object. Returns a short Arabic description or null if it did nothing.
export function applyGrant(progress, g, itemName = (id) => id) {
  if (!g || typeof g !== 'object') return null;
  const n = Math.floor(num(g.n));
  switch (g.type) {
    case 'tokens': return n > 0 && progress.addTokens(n) ? `+${n} توكنز` : null;
    case 'takeTokens': return n > 0 && progress.addTokens(-n) ? `-${n} توكنز` : null;
    case 'setTokens': return progress.setTokens(n) ? `رصيدك صار ${n} توكنز` : null;
    case 'xp': return n > 0 && progress.addXp(n) ? `+${n} XP` : null;
    case 'item': if (n > 0 && typeof g.item === 'string') { progress.addItem(g.item, n); return `${itemName(g.item)} ×${n}`; } return null;
    case 'boost': if (n > 0) { progress.setBoost(Math.max(progress.state.boostUntil, progress.now().getTime()) + n * 3600000); return `مضاعف XP لمدة ${n} ساعة`; } return null;
    case 'shield': if (n > 0) { progress.addItem('streak-shield', n); return `درع سلسلة ×${n}`; } return null;
    case 'streak': if (n > 0 && progress.addStreak(n)) return `+${n} أيام سلسلة`; return null;
    case 'pack': if (n > 0) { progress.addTokens(n); progress.addItem('streak-shield', 2); progress.setBoost(Math.max(progress.state.boostUntil, progress.now().getTime()) + 2 * 3600000); return `حزمة ترحيب: ${n} توكنز + درعان + ساعتا مضاعف`; } return null;
    case 'rename': return g.note && progress.setName(g.note) ? `اسمك صار ${String(g.note).slice(0, 24)}` : null;
    case 'message': return g.note ? `📩 ${String(g.note).slice(0, 120)}` : null;
    default: return null;
  }
}

// Applies every queue entry this device has not seen. Returns the list of descriptions.
export function applyQueue(progress, doc, itemName) {
  const queue = Array.isArray(doc?.queue) ? doc.queue : [];
  const seen = progress.toolBucket('grants');
  const out = [];
  for (const g of queue) {
    if (!g || typeof g.gid !== 'string' || seen[g.gid]) continue;
    const msg = applyGrant(progress, g, itemName);
    progress.toolPut('grants', g.gid, { a: 1 }, 200);
    if (msg) out.push(msg);
  }
  return out;
}

export const permsOf = (doc) => (doc && typeof doc.perms === 'object' && doc.perms ? doc.perms : {});
