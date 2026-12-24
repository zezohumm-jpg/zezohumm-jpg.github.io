import { DOCTOR } from '../../data/doctor.js';

// What the doctor stressed in the recorded explanation. Applied on top of the lectures (lecture data is not changed).
// Only blocks that come from the approved summary/slides can carry these tags; nothing is added from the recording itself.
export const DOCTOR_TAGS = {
  exam: { icon: '⭐', ar: 'مهم عند الدكتور' },
  rep: { icon: '🔁', ar: 'كرّرها الدكتور' },
  trap: { icon: '⚠️', ar: 'تنبيه من الدكتور' },
  skip: { icon: '🚫', ar: 'قال الدكتور: مو للحفظ' },
};
export const DOCTOR_ORDER = ['exam', 'rep', 'trap', 'skip'];

export function doctorTags(lecId, n, i) {
  const v = DOCTOR[lecId]?.stages?.[n]?.[i];
  return Array.isArray(v) ? v : [];
}
export const doctorStage = (lecId, n) => Object.keys(DOCTOR[lecId]?.stages?.[n] || {}).length > 0;
// 'skip' means the doctor said not to memorise it, so it never counts as a highlight for the "doctor only" filter.
export const doctorFocus = (lecId, n, i) => doctorTags(lecId, n, i).some((k) => k !== 'skip');
