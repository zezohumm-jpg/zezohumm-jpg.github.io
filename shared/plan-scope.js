// How well each final lecture is narrowed (التحديد), so the plan can warn before you study blind
// "any problem, tell me; don't let me study at random thinking I studied right").
// Sources, strongest first: the doctor's own تحديد file (tahdeed.js kind "تحديد", not a student's copy),
// an unapproved one never counts as a tahdeed; one the doctor approved does. Nothing is invented here:
// a lecture with none of them is reported as "no tahdeed found", so you look for it in the batch groups.
import { DOCTOR } from '../study/data/doctor.js';
import { filesOf, isOld, sumState } from '../study/data/tahdeed.js';

const STUDENT = /طالب/;
export const SCOPE_LEVELS = {
  ok: { icon: '✅', ar: 'التحديد موجود' },
  part: { icon: '🟡', ar: 'تحديد ناقص أو غير رسمي' },
  none: { icon: '⚠️', ar: 'ما أضفت له تركيز الدكتور' },
};
export const SCOPE_TIPS = {
  ok: 'ملف تحديد الدكتور موجود، والمحدد معلّم في المراحل. ذاكر من الموقع وأنت مطمّن.',
  part: 'ما فيه ملف تحديد رسمي للمحاضرة. اعتمد على المراحل، وتأكد من التحديد في قروب الملخصات والتحديد أو اسأل الدفعة.',
  none: 'ما فيه تركيز من الدكتور مضاف لها، فذاكرها كاملة.',
  pending: 'فيه ملخص قيد الاعتماد: إذا اعتمده الدكتور يصير هو المرجع وأحدّث المحاضرة منه.',
};
export const SCOPE_SRC = { file: 'ملف تحديد الدكتور', student: 'تحديد طالب', rec: 'تأكيدات الدكتور ⭐', approved: 'ملخص معتمد من الدكتور' };
export const SCOPE_SUMS = { ok: 'ملخص معتمد', wait: 'ملخص قيد الاعتماد', un: 'ملخص ما ثبت اعتماده', no: 'ملخص غير معتمد' };

// lectures: lecture ids of one checklist row; stages: [from, to] when the row is part of a lecture (Neoplasia I/II).
export function scopeOf(lectures, stages) {
  const ls = lectures || [];
  let tags = 0;
  for (const l of ls) {
    for (const [n, o] of Object.entries(DOCTOR[l]?.stages || {})) {
      if (stages && (Number(n) < stages[0] || Number(n) > stages[1])) continue;
      tags += Object.values(o).filter((v) => Array.isArray(v) && v.some((k) => k !== 'skip')).length;
    }
  }
  const files = [...new Set(ls.flatMap(filesOf))].filter((t) => !isOld(t));
  const src = new Set(); const sums = {};
  for (const t of files) {
    const st = sumState(t);
    if (!st) { src.add(STUDENT.test(t.ar) ? 'student' : 'file'); continue; }
    sums[st] = (sums[st] || 0) + 1;
    if (st === 'ok') src.add('approved');
  }
  if (tags) src.add('rec');
  const level = src.has('file') || src.has('approved') ? 'ok' : src.size ? 'part' : 'none';
  return { level, src: ['file', 'approved', 'rec', 'student'].filter((k) => src.has(k)), sums, tags };
}
