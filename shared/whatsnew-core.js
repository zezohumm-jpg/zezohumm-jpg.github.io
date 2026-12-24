// منطق قائمة الإضافات الجديدة (دوال نقية قابلة للاختبار). التوقيت: السعودية، نظام 12 ساعة ص/م.
export const TZ = 'Asia/Riyadh';
const pad = (n) => String(n).padStart(2, '0');
// يحوّل وقت UTC إلى أجزاء بتوقيت السعودية (UTC+3 ثابت، بلا توقيت صيفي).
export function parts(iso) {
  const d = new Date(new Date(iso).getTime() + 3 * 3600 * 1000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), dow: d.getUTCDay() };
}
export function time12(iso, lang = 'ar') {
  const p = parts(iso);
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  const pm = p.h >= 12;
  return `${h12}:${pad(p.mi)} ${lang === 'en' ? (pm ? 'PM' : 'AM') : (pm ? 'م' : 'ص')}`;
}
// نهار أو ليل: 5ص-5م نهار.
export function dayPart(iso, lang = 'ar') {
  const h = parts(iso).h;
  const day = h >= 5 && h < 17;
  return lang === 'en' ? (day ? 'day' : 'night') : (day ? 'نهار' : 'ليل');
}
export const dayKey = (iso) => { const p = parts(iso); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; };
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const AR_MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const EN_MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// عنوان اليوم مثل واتساب: اليوم / أمس / اسم اليوم (خلال أسبوع) / التاريخ.
export function dayLabel(iso, nowIso, lang = 'ar') {
  const a = dayKey(iso), n = dayKey(nowIso);
  const diff = Math.round((Date.parse(n + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  const p = parts(iso);
  if (diff === 0) return lang === 'en' ? 'Today' : 'اليوم';
  if (diff === 1) return lang === 'en' ? 'Yesterday' : 'أمس';
  if (diff > 1 && diff < 7) return lang === 'en' ? EN_DAYS[p.dow] : AR_DAYS[p.dow];
  return lang === 'en' ? `${EN_MON[p.m - 1]} ${p.d}, ${p.y}` : `${p.d} ${AR_MON[p.m - 1]} ${p.y}`;
}
export const forModule = (entries, moduleId) => entries.filter((e) => e.module === moduleId);
export const currentModule = (modules) => (modules.find((m) => m.current) || modules[modules.length - 1]).id;
// يرتّب الأحدث أولاً ويجمع حسب اليوم: [{key, iso, items}].
export function groupByDay(entries) {
  const sorted = [...entries].sort((x, y) => Date.parse(y.t) - Date.parse(x.t));
  const out = [];
  for (const e of sorted) {
    const k = dayKey(e.t);
    const last = out[out.length - 1];
    if (last && last.key === k) last.items.push(e); else out.push({ key: k, iso: e.t, items: [e] });
  }
  return out;
}
// عدد الإضافات التي لم يرها المستخدم (بعد آخر زيارة) في الموديول الحالي.
export const unseenCount = (entries, moduleId, lastSeenIso) => forModule(entries, moduleId).filter((e) => !lastSeenIso || Date.parse(e.t) > Date.parse(lastSeenIso)).length;
