// مسار الموديولات. القائمة تراكمية: تُضاف موديولات ولا يُحذف شيء (tests/modulepath.test.js يقارن مع data/modulepath-baseline.json).
// كل موضوع في TOPICS ينتمي لموديول عبر الحقل `module` (الافتراضي f2). موديول جديد = سطر جديد هنا + `module:'<id>'` في مواضيعه.
export const MODULES = [{"id":"m1","code":"","title":"Semester 2 course pending","title_ar":"بانتظار مقرر الترم الثاني"}];
export const DEFAULT_MODULE = "m1";
// الموسم: الإنجازات تبدأ من جديد مع كل موسم، والـXP والتوكنز والحقيبة تبقى. يغيّره tools/new-module.mjs مع كل موديول.
export const SEASON = "m1";
