// What's new list. Written by tools/build.py from content/course.json (news).
export const MODULES = [{"id":"m1","ar":"بانتظار مقرر الترم الثاني","en":"Semester 2 course pending","current":true}];
export const APPS = {
  site: { ar: 'الموقع', en: 'Site' },
  study: { ar: 'MORPH | Study Space', en: 'MORPH | Study Space' },
  ospe: { ar: 'الأوسبي', en: 'OSPE' },
};
export const KINDS = { new: { ar: 'إضافة', en: 'Added' }, improve: { ar: 'تحسين', en: 'Improved' }, fix: { ar: 'إصلاح', en: 'Fixed' } };
const E = (id, t, app, kind, ar, en, d_ar = '', d_en = '') => ({ id, t, app, kind, module: MODULES.find((m) => t >= (m.from || ''))?.id || MODULES[MODULES.length - 1].id, ar, en, d_ar, d_en }); // الموديول من تاريخ الإضافة
export const ENTRIES = [].map((e) => E(...e));
