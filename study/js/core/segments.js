// «مقاطع الموضوع»: فئات ثابتة تظهر تحت كل محاضرة في مسار الموديولات (مأخوذة من «خريطتي الطبية»).
// تراكمية: تُضاف فئات ولا تُحذف (tests/modulepath.test.js). كل فئة بحث يوتيوب جاهز، مو مقطع محدد.
export const SEGMENTS = [
  { id: 'theory', ar: 'نظري', en: 'Theory', q: (t, c) => `${t} ${c} lecture` },
  { id: 'clinical', ar: 'تطبيقي وسريري', en: 'Clinical application', q: (t) => `${t} clinical case correlation` },
  { id: 'animation', ar: 'أنيميشن', en: 'Animation', q: (t) => `${t} animation` },
  { id: 'memory', ar: 'حفظ', en: 'Memorise', q: (t) => `${t} mnemonic` },
  { id: 'arabic', ar: 'بالعربي', en: 'In Arabic', q: (t) => `${t} شرح بالعربي` },
  { id: 'quick', ar: 'مراجعة سريعة', en: 'Quick review', q: (t) => `${t} high yield review` },
  { id: 'mcq', ar: 'أسئلة', en: 'Questions', q: (t) => `${t} MCQ` },
];
// قناة مقترحة لكل مادة (تدخل في بحث «نظري»).
export const CHANNEL = { pathology: 'Pathoma', histology: 'Dr Iman Nabil', microbiology: 'Sketchy Dirty Medicine', pharmacology: 'Sketchy Pharm' };
export const cleanTitle = (t) => String(t || '').replace(/\(.*?\)/g, '').replace(/[•:&]/g, ' ').replace(/\s+/g, ' ').trim();
export const searchUrl = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
export function segmentLinks(title, world) {
  const t = cleanTitle(title); const c = CHANNEL[world] || '';
  return SEGMENTS.map((s) => ({ id: s.id, ar: s.ar, en: s.en, url: searchUrl(s.q(t, c).replace(/\s+/g, ' ').trim()) }));
}
