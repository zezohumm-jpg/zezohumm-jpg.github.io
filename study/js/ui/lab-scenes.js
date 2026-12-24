// قالب مختصر لأنيميشن لابات الأوسبي: كل خطوة = اسم + جملة افتتاحية + جمل الشرح + المشهد، مع أدوات متكررة (أطباق، مستعمرات، أنابيب، حقل مجهر).
import { studio } from './studio.js';

export const ospe = ({ id, hue, page, title, src, steps }) => studio({
  id, key: id, hue, page,
  title: { ar: 'أنيميشن 3D: ' + title[0], en: '3D animation: ' + title[1] },
  intro: { ar: 'وش تشوف، وش يعني، وكيف تفرّق. اسحب للتدوير.', en: 'What you see, what it means, how to tell them apart. Drag to orbit.' },
  caution: { ar: `رسم تعليمي مبسط (غير مقياس رسم). المرجع: شرائح اللاب ${src}. راجع الصور الأصلية قبل الاختبار.`, en: `A simplified teaching model (not to scale). Source: lab slides ${src}. Review the original pictures before the exam.` },
  steps: Object.fromEntries(['ar', 'en'].map((l, k) => [l, steps.map((s) => ({ label: s.l[k], beats: s.b.map((b) => b[k]) }))])),
  hooks: steps.map((s) => s.h),
  acts: steps.map((s) => s.act),
});

// نقاط موزعة طبيعياً داخل دائرة
export const spread = (n, R, x = 0, y = 0, z = 0, turn = 0) => Array.from({ length: n }, (_, i) => { const a = i * 2.4 + turn, q = R * Math.sqrt((i + 0.5) / n); return [x + Math.cos(a) * q, y + Math.sin(a) * q, z]; });
// طبق ومستعمراته: ترجع { d, c }
export const dish = (s, x, y, { agar, r = 1.4, n = 9, hide = true, ...col } = {}) => ({
  d: s.add('dish', { agar, r, at: [x, y, 0], hide, float: 0 }),
  c: spread(n, r * 0.72, x, y, 0.17).map((at) => s.add('colony', { ...col, at, hide: true, float: 0 })),
});
// أنبوب وسائله: لوّن السائل بـ s.tint(t, v.f, c)
export const vial = (s, x, y, { c = 0xffd24a, h = 2.2, lv = 0.62, hide = true, slant } = {}) => ({
  g: s.add('vial', { h, at: [x, y, 0], hide, float: 0 }),
  f: s.add('fill', { c, h: h * lv, slant, at: [x, y - h * (1 - lv) / 2 - 0.02, 0], hide, float: 0 }),
});
export const showV = (s, t, v) => [].concat(v).forEach((q, i) => { s.pop(t + i * 0.02, [q.g, q.f], { st: 0.05 }); });
