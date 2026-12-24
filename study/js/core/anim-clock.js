// حساب أزمنة الأنيميشن (بدون DOM حتى يُختبر): كل خطوة = جملة افتتاحية + جمل الشرح، ومدتها = مدة التعليق الصوتي.
// cues لكل خطوة: بداية كل جملة بالثواني ثم النهاية. لو ما فيه صوت نقدّر زمن القراءة.
export function cuesFor(beats, narr, readTime, lang) {
  if (Array.isArray(narr) && narr.length === beats.length + 1) return narr.slice();
  const out = [0]; beats.forEach((b) => out.push(+(out[out.length - 1] + readTime(b, lang)).toFixed(2)));
  return out;
}
export const dursOf = (cues) => cues.map((c) => ({ hook: c[1], body: Math.max(0.1, c[c.length - 1] - c[1]) }));
export function makeTimes(cues) {
  const start = []; let at = 0;
  cues.forEach((c) => { start.push(at); at += c[c.length - 1]; });
  const N = cues.length; const total = at;
  const stepAt = (t) => { let k = 0; for (let i = 0; i < N; i++) if (t >= start[i] - 0.001) k = i; return k; };
  const beatAt = (t) => { const k = stepAt(t), x = t - start[k], c = cues[k]; let b = 0; for (let i = 0; i < c.length - 1; i++) if (x >= c[i] - 0.001) b = i; return b; };
  return { start, total, stepAt, beatAt, len: (k) => cues[k][cues[k].length - 1], end: (k) => (k < N - 1 ? start[k + 1] : total) };
}
// وين يودّي زر «السابق»: أول الخطوة الحالية لو مرّ عليها ثانيتين، وإلا الخطوة اللي قبل
export const prevStep = (T, t) => { const k = T.stepAt(t); return t - T.start[k] > 2 ? k : Math.max(0, k - 1); };
// زر السرعة يلف على القيم بالترتيب
export const nextRate = (list, v) => list[(list.indexOf(v) + 1) % list.length] ?? 1;
