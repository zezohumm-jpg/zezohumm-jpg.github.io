// التحديد: ملفات المحاضرات المحددة (ما حدده الدكتور) كصور صفحات، من قروب «الملخصات والتحديد».
// الصور: assets/tahdeed/<key>/p-<n>.jpg (n من 1). kind: «تحديد» ملف التحديد نفسه، «ملخص» ملخص أو مراجعة للمحاضرة.
// ok (للملخصات فقط): true اعتمده الدكتور، false الدكتور ما اعتمده، غير موجود = ما ثبت اعتماده. لا تكتب true إلا برسالة اعتماد صريحة في القناة.
// replaces (إجباري مع ok: true): true = مراحل الموقع انبنت من هذا الملخص بدل المحاضرة الأصلية، false = لسه ما انبنت. منها تتحدث نصيحة المذاكرة (shared/study-advice.js).
// covers: محاضرات يغطيها الملف لو كان لأكثر من محاضرة.
// lecture: رقم المحاضرة في الموقع لزر الانتقال (null إذا الملف يغطي عدة محاضرات).
export const TAHDEED_SUBJECTS = {
  "pharma": "الفارماكولوجي",
  "patho": "الباثولوجي",
  "physio": "الفسيولوجي",
  "genetics": "الجينتكس",
  "biochem": "الكيمياء الحيوية",
  "micro": "الأحياء الدقيقة"
};
// آخر مرة انفحصت فيها القنوات والمصادر. حدّثه مع كل فحص حتى لو ما لقيت جديد (يظهر في بطاقة «كيف أذاكرها»).
export const SOURCES_CHECKED = '2026-12-23';
export const TAHDEED = [];

// حالة الملخص: ok معتمد من الدكتور، no ما اعتمده، wait قيد الاعتماد، un ما ثبت اعتماده. للتحديد نفسه ترجع null.
export const sumState = (t) => (t.kind !== 'ملخص' ? null : t.ok === true ? 'ok' : t.ok === false ? 'no' : /قيد الاعتماد/.test(t.ar) ? 'wait' : 'un');
// الترتيب بالأهمية: التحديد أولاً، ثم الملخص المعتمد، ثم البقية.
const RANK = { ok: 1, wait: 2, un: 3, no: 4 };
export const byWeight = (a, b) => (RANK[sumState(a)] || 0) - (RANK[sumState(b)] || 0);
// ملفات محاضرة: ملفها المباشر + ملفات تغطي أكثر من محاضرة.
export const filesOf = (lec) => TAHDEED.filter((t) => t.lecture === lec || (t.covers || []).includes(lec));
// ملف قديم: المحاضرة صار لها ملخص معتمد حل محلها، فأي ملف ثاني لها ما عاد هو المرجع.
export const isOld = (t) => !!t.lecture && t.ok !== true && TAHDEED.some((x) => x.lecture === t.lecture && x.ok === true && x.replaces === true);
