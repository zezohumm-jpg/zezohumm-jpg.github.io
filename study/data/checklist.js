export const SESSION_TYPES = {
  lecture: 'محاضرة',
  ilecture: 'محاضرة تفاعلية',
  idlecture: 'محاضرة مشتركة',
  sdl: 'تعلّم ذاتي',
  cbl: 'تعلّم بالحالات',
  tbl: 'تعلّم بالفريق',
  tutorial: 'توتوريال',
};

// (file "Study Checklist - Final WE", updated 17 December 2026 — it replaces the earlier 29-lecture list). Exam: MCQ + MEQ, 31 December 2026 (moved from 30 Dec by the.
// `week` = when it was taught (only known for sessions already in the app). A row with no lecture ids is on the official list but its lecture is not added to the app yet (shown as such).
// 2026-12-20.
// and II (stages 5-7; III = stages 8-10 is reading only).
// `stages: [from, to]` limits a row to those stage numbers of its lecture.
// Dropped from the list (their lectures stay in the app): granulomatous seminar, infection prevention, apoptosis case, stewardship cases.
export const WEEKS = { pre: 'قبل الميد', w3: 'الأسبوع الثالث', w4: 'الأسبوع الرابع', w5: 'الأسبوع الخامس' };
// Theory final date (also in shared/plan-data.js stream 'thy'): the home page counts down to it.
// السطر تحت عنوان التشك ليست: اسم الموديول وتاريخ آخر نسخة رسمية.
export const CHECKLIST_NOTE = "بانتظار مقرر الترم الثاني";
export const FINAL_DATE = "";
export const CHECKLIST = [{"id":"study-skills","title":"Study skills","title_ar":"مهارات المذاكرة","color":"#4fc3f7","icon":"🧠","items":[{"id":"r-memory-basics","title":"How information sticks","title_ar":"كيف تثبت المعلومة","type":"lecture","lectures":["memory-basics"]}]}];

// "Before the paper": the two checks the learner ticks.
export const BEFORE_PAPER = [
  { id: 'bp-mock', title_ar: 'حليت اختبار تجريبي مرة وحدة بوقت محدد' },
  { id: 'bp-gaps', title_ar: 'سديت الثغرات اللي طلعت من الاختبار التجريبي' },
];
