// المصادر: ملفات التحديد والملخصات وحالة اعتمادها (tahdeed.js)، تأكيدات الدكتور (doctor.js)، مواضيع الشورت، القائمة الرسمية، ومسار الأوسبي.
// أي معطى جديد يدخل هناك (ملخص انعتمد، تحديد وصل، محاضرة طلعت من الاختبار) يغير النصيحة هنا وفي الخطة والمساعد مع بعض.
import { scopeOf } from './plan-scope.js';
import { filesOf, isOld, sumState, byWeight, SOURCES_CHECKED } from '../study/data/tahdeed.js';
import { SHORT_ANNOUNCED } from '../study/data/short-announced.js';
import { CHECKLIST } from '../study/data/checklist.js';
import { OSPE_PATH } from '../study/data/ospe.js';

const IN_FINAL = new Set(CHECKLIST.flatMap((g) => g.items).flatMap((r) => r.lectures || []));
const OUT_LABS = new Set(OSPE_PATH.flatMap((g) => g.stations).filter((s) => s.out).map((s) => s.lecture));
const T = (ar, en) => ({ ar, en });
const HEAD = {
  out: [T('لا تذاكرها الآن: خارج الاختبار', 'Skip it for now: not in the exam'), T('المحاضرة مو في القائمة الرسمية الحالية. وقتك أولى فيه غيرها.', 'It is not on the current official list. Spend the time on the others.')],
  outlab: [T('لا تذاكره الآن: خارج اختبار العملي', 'Skip it for now: not in the practical exam'), T('طلع من قائمة اللابات حسب الفريق العملي.', 'It left the lab list, per the practical team.')],
  lab: [T('ذاكره كصور: وش تشوف ووش التشخيص', 'Study it as pictures: what you see and the diagnosis'), T('الاختبار محطات صور، دقيقتين لكل محطة.', 'The exam is picture stations, two minutes each.')],
  sum: [T('ذاكر الملخص المعتمد، مو المحاضرة الأصلية', 'Study the approved summary, not the original lecture'), T('مراحل الموقع هنا مبنية من الملخص المعتمد نفسه، فاللي تقراه هو المطلوب.', 'The stages here are built from the approved summary itself, so what you read is what is needed.')],
  sumnew: [T('ذاكر الملخص المعتمد من مكتبة التحديد', 'Study the approved summary in the Highlights library'), T('الدكتور اعتمد ملخص، ومراحل الموقع لسه من المحاضرة الأصلية. خل الملخص مرجعك والمراحل للتوضيح.', 'The doctor approved a summary and the stages here still follow the original lecture. Use the summary as your reference and the stages to clarify.')],
  file: [T('ابدأ باللي حدده الدكتور', 'Start with what the doctor highlighted'), T('ملف تحديد الدكتور موجود، والمحدد معلّم في المراحل.', 'The doctor\'s highlight file is here and its parts are marked in the stages.')],
  rec: [T('اعتمد على نجوم الدكتور ⭐ ثم كمّل الباقي', 'Go by the doctor\'s stars ⭐, then read the rest'), T('ما فيه ملف تحديد رسمي، لكن عندنا تأكيداته في الشرح.', 'There is no official highlight file, but we have the points the doctor stressed.')],
  student: [T('ذاكرها كاملة، وتحديد الطلاب للترتيب فقط', 'Study all of it, students\' highlights only help you order it'), T('ما وصلنا تحديد من الدكتور نفسه.', 'No highlights came from the doctor.')],
  none: [T('ذاكرها كاملة', 'Study all of it'), T('ما فيه تركيز من الدكتور مضاف لها.', 'No emphasis from the doctor was added for it.')],
};

export const ADVICE_PAIRS = Object.values(HEAD).flat().map((x) => [x.ar, x.en]);

// info: { bank, anim } عدد أسئلة البنك ووجود أنيميشن، تعطيها صفحة المحاضرة لو تعرفها.
export function adviceFor(lec, info = {}) {
  const lab = lec.startsWith('ospe-'); const files = filesOf(lec); const live = files.filter((t) => !isOld(t)).sort(byWeight);
  const sc = scopeOf([lec]); const ok = live.find((t) => sumState(t) === 'ok'); const short = SHORT_ANNOUNCED.includes(lec);
  const kind = lab ? (OUT_LABS.has(lec) ? 'outlab' : 'lab') : !IN_FINAL.has(lec) ? 'out' : ok ? (ok.replaces ? 'sum' : 'sumnew')
    : sc.src.includes('file') ? 'file' : sc.src.includes('rec') ? 'rec' : sc.src.includes('student') ? 'student' : 'none';
  const steps = [], notes = []; const out = kind === 'out' || kind === 'outlab';
  if (!out) {
    if (lab) steps.push(T('راجع نظري الموضوع أولاً، بعده اللاب أسهل.', 'Revise the theory first, the lab is easier after it.'), T('افتح صور السلايدات، وقل التشخيص ووصف قصير قبل ما تقرا.', 'Open the slide pictures and say the diagnosis and a short description before you read.'));
    else {
      steps.push(T('التمهيد أول (10 دقايق) عشان تفهم الصورة العامة.', 'Primer first (10 minutes) to get the big picture.'));
      if (kind === 'sum') steps.push(T('اقرا المراحل هنا، وراجع بصفحات الملخص المعتمد.', 'Read the stages here, then revise with the approved summary pages.'));
      else if (kind === 'sumnew') steps.push(T('اقرا الملخص المعتمد أولاً، وارجع للمراحل في اللي ما فهمته.', 'Read the approved summary first and use the stages for anything unclear.'));
      else if (kind === 'file' && sc.src.includes('rec')) steps.push(T('اضغط «أعرض ما حدده الدكتور فقط» في كل مرحلة وثبّته، بعدها مر على الباقي قراءة سريعة.', 'Tap the doctor\'s-highlights filter in each stage and master it, then skim the rest.'));
      else if (kind === 'file') steps.push(T('افتح ملف التحديد وثبّت المحدد، واستعمل المراحل للشرح.', 'Open the highlight file, master what is marked, and use the stages for the explanation.'));
      else if (kind === 'rec') steps.push(T('ثبّت الفقرات اللي عليها ⭐ أول، وبعدها اقرا المحاضرة كاملة.', 'Master the ⭐ blocks first, then read the whole lecture.'));
      else steps.push(T('اقرا كل المراحل بالترتيب ولا تتخطى شي.', 'Read every stage in order and skip nothing.'));
    }
    if (info.anim) steps.push(T('شغّل الأنيميشن للي صعب تتخيله.', 'Play the animation for anything hard to picture.'));
    steps.push(info.bank ? T(`حل أسئلة البنك (${info.bank} سؤال)، وراجع أخطاءك فقط.`, `Do the bank questions (${info.bank}) and review only your mistakes.`) : T('حل أسئلة المحاضرة، وراجع أخطاءك فقط.', 'Do the lecture questions and review only your mistakes.'));
    if (short) steps.push(T('موضوعها معلن للشورت: اكتب أجوبة ملف الشورت بيدك.', 'It is an announced short topic: write the Short file answers by hand.'));
  }
  if (!out && live.some((t) => sumState(t) === 'wait')) notes.push(T('فيه ملخص ينتظر اعتماد الدكتور. إذا انعتمد تتغير النصيحة هنا.', 'A summary is waiting for the doctor\'s approval. If it is approved, this advice changes.'));
  if (live.some((t) => sumState(t) === 'no')) notes.push(T('فيه ملخص ما اعتمده الدكتور: لا تعتمد عليه.', 'One summary was not approved by the doctor: do not rely on it.'));
  if (files.some(isOld)) notes.push(T('الملفات القديمة لهالمحاضرة نزلت تحت بعلامة «قديم».', 'Older files for this lecture are marked "Old".'));
  const refs = out ? [] : live.filter((t) => !sumState(t) || sumState(t) === 'ok').map((t) => ({ key: t.key, ar: t.ar, en: t.en }));
  const [head, why] = HEAD[kind];
  // sig: يتغير فقط إذا تغير أساس النصيحة، ومنه علامة «تحدثت».
  const sig = [kind, short ? 's' : '', ...live.map((t) => t.key + (sumState(t) || '')).sort()].join('|');
  return { kind, head, why, steps, notes, refs, sig, checked: SOURCES_CHECKED };
}
