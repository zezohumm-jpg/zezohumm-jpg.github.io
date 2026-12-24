import { checklistStats } from '../js/core/checklist.js';
import { levelForXp } from '../js/core/progress.js';

// Trophy tiers (PlayStation style): small ones come fast, big ones take real study.
export const TIERS = {
  bronze:   { label_ar: 'صغير',   color: '#d9904f', order: 1 },
  silver:   { label_ar: 'متوسط',  color: '#cfd8e6', order: 2 },
  gold:     { label_ar: 'كبير',   color: '#ffc15e', order: 3 },
  platinum: { label_ar: 'أسطوري', color: '#7fe3ff', order: 4 },
};

// Counters read straight from the saved progress, so adding an achievement is one line.
// Everything is counted from the start of the current season (see seasonCounts in progress.js), so a new module starts at zero.
const base = (s, k) => (s.base && s.base[k]) || 0;
const since = (v, s, k) => Math.max(0, v - base(s, k));
const correct = (s) => since(Object.values(s.answered).filter((a) => a.correct).length, s, 'correct');
const stages = (s) => since(Object.values(s.lectures).reduce((n, l) => n + (l.stagesDone?.length || 0), 0), s, 'stages');
const lectures = (s) => since(Object.values(s.lectures).filter((l) => l.done).length, s, 'lectures');
const stars = (s) => since(Object.values(s.marks || {}).filter((m) => m.star).length, s, 'stars');
const focusN = (s) => since(s.focus?.sessions || 0, s, 'focusN');
const focusMin = (s) => since(s.focus?.minutes || 0, s, 'focusMin');
const streak = (s) => { const c = s.streak?.count || 0; const b = base(s, 'streak'); return c >= b ? c - b : c; };
const seasonXp = (s) => since(s.xp || 0, s, 'xp');
const seasonLevel = (s) => levelForXp(seasonXp(s));
const items = (s) => Math.max(0, Object.values(s.inventory || {}).reduce((n, v) => n + v, 0) - base(s, 'items'));

// A counted achievement: unlocks at `n` and reports progress toward it.
const count = (id, tier, icon, name_ar, desc_ar, n, fn, extra = {}) => ({
  id, tier, icon, name_ar, desc_ar, test: (s) => fn(s) >= n, progress: (s) => ({ cur: Math.min(fn(s), n), target: n }), ...extra,
});

const BASE = [
  { id: 'first-correct', tier: 'bronze', icon: '🎯', name_ar: 'أول إجابة صحيحة', desc_ar: 'أجب عن أي سؤال إجابة صحيحة', test: (s) => correct(s) >= 1 },
  count('ten-correct', 'bronze', '🔟', '10 إجابات صحيحة', 'اجمع عشر إجابات صحيحة', 10, correct),
  { id: 'first-stage', tier: 'bronze', icon: '🚩', name_ar: 'أول مرحلة منتهية', desc_ar: 'أنهِ أول مرحلة في أي محاضرة', test: (s) => stages(s) >= 1 },
  count('streak-3', 'bronze', '🔥', 'ثلاثة أيام متتالية', 'ادرس ثلاثة أيام ورا بعض', 3, streak),
  { id: 'first-purchase', tier: 'bronze', icon: '🛒', name_ar: 'أول شراء', desc_ar: 'اشترِ أي شيء من المتجر', test: (s) => items(s) >= 1 },
  { id: 'check-first', tier: 'bronze', icon: '✅', name_ar: 'أول محاضرة في التشك ليست', desc_ar: 'علّم محاضرة في التشك ليست', test: (s) => checklistStats(s).done >= 1 },
  count('first-star', 'bronze', '⭐', 'أول نجمة', 'نجّم سؤالاً لتراجعه لاحقاً', 1, stars),
  count('first-focus', 'bronze', '⏱', 'أول جلسة تركيز', 'أكمل جلسة في مؤقت التركيز', 1, focusN),
  count('stages-5', 'bronze', '🧭', '5 مراحل', 'أنهِ خمس مراحل في المحاضرات', 5, stages),

  count('correct-50', 'silver', '💡', '50 إجابة صحيحة', 'اجمع خمسين إجابة صحيحة', 50, correct),
  count('correct-100', 'silver', '💯', 'مئة إجابة صحيحة', 'اجمع مئة إجابة صحيحة', 100, correct),
  count('stages-15', 'silver', '🗺', '15 مرحلة', 'أنهِ خمس عشرة مرحلة', 15, stages),
  count('lecture-1', 'silver', '📘', 'أول محاضرة كاملة', 'أنهِ كل مراحل محاضرة واحدة', 1, lectures),
  count('streak-7', 'silver', '🔥', 'أسبوع كامل', 'ادرس سبعة أيام متتالية', 7, streak),
  count('level-5', 'silver', '⭐', 'المستوى 5', 'وصّل مستواك إلى 5', 5, seasonLevel),
  count('xp-1000', 'silver', '⚡', '1000 نقطة خبرة', 'اجمع ألف نقطة XP', 1000, seasonXp),
  count('focus-10', 'silver', '🧘', '10 جلسات تركيز', 'أكمل عشر جلسات تركيز', 10, focusN),
  count('stars-10', 'silver', '🌠', 'عشر نجوم', 'نجّم عشرة أسئلة للمراجعة', 10, stars),
  { id: 'check-subject', tier: 'silver', icon: '🏅', name_ar: 'خلصت مادة كاملة في التشك ليست', desc_ar: 'أكمل كل محاضرات مادة في التشك ليست', test: (s) => checklistStats(s).completeGroups >= 1 },

  count('correct-250', 'gold', '🧠', '250 إجابة صحيحة', 'اجمع مئتين وخمسين إجابة صحيحة', 250, correct),
  count('correct-500', 'gold', '🎓', '500 إجابة صحيحة', 'اجمع خمسمئة إجابة صحيحة', 500, correct),
  count('stages-30', 'gold', '🏔', '30 مرحلة', 'أنهِ ثلاثين مرحلة', 30, stages),
  count('lecture-5', 'gold', '📚', 'خمس محاضرات كاملة', 'أنهِ كل مراحل خمس محاضرات', 5, lectures),
  count('streak-14', 'gold', '🔥', 'أسبوعان متتاليان', 'ادرس أربعة عشر يوماً متتالية', 14, streak),
  count('level-10', 'gold', '🌟', 'المستوى 10', 'وصّل مستواك إلى 10', 10, seasonLevel),
  count('xp-5000', 'gold', '🚀', '5000 نقطة خبرة', 'اجمع خمسة آلاف نقطة XP', 5000, seasonXp),
  count('focus-minutes-120', 'gold', '⏳', 'ساعتان من التركيز', 'اجمع مئة وعشرين دقيقة في مؤقت التركيز', 120, focusMin),
  { id: 'check-all', tier: 'gold', icon: '🏆', name_ar: 'خلصت التشك ليست كاملة', desc_ar: 'علّم كل محاضرات التشك ليست', test: (s) => checklistStats(s).allDone },
  count('secret-devoted', 'gold', '🕯', 'المثابر', 'إنجاز سري: استمر أسبوعاً وارتقِ للمستوى 10', 1, (s) => (streak(s) >= 7 && seasonLevel(s) >= 10 ? 1 : 0), { secret: true }),

  count('streak-30', 'platinum', '🔥', 'شهر بلا انقطاع', 'ادرس ثلاثين يوماً متتالية', 30, streak),
  count('correct-1000', 'platinum', '🌌', 'ألف إجابة صحيحة', 'اجمع ألف إجابة صحيحة', 1000, correct),
];

// The last one: every other achievement, secret ones included.
const PLATINUM = {
  id: 'platinum', tier: 'platinum', icon: '💎', name_ar: 'كل الإنجازات', desc_ar: 'افتح كل الإنجازات الأخرى',
  test: (s) => BASE.every((a) => s.achievements.includes(a.id)),
  progress: (s) => ({ cur: BASE.filter((a) => s.achievements.includes(a.id)).length, target: BASE.length }),
};

export const ACHIEVEMENTS = [...BASE, PLATINUM];
