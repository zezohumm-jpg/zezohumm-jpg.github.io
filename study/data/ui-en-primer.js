// English for the primer page: the interface strings of js/ui/primer.js, plus every pair written next to the primers in data/primers.js.
import { PRIMER_PAIRS } from './primers.js';
export const PRIMER_UI = [
  ['التمهيد', 'Primer'], ['تمهيد', 'Primer'], ['تمهيد المحاضرة', 'Lecture primer'], ['🧭 مسار الموديول', '🧭 Module path'], ['← رجوع للمحاضرة', '← Back to the lecture'], ['كل التمهيدات', 'All primers'], ['مسار الموديولات', 'Module path'],
  ['علّمته مقروء', 'Mark as read'], ['قرأت التمهيد (اضغط للإلغاء)', 'Primer read (tap to undo)'], ['ابدأ المحاضرة', 'Start the lecture'], ['الأنيميشن', 'Animation'],
  ['هذي المحاضرة مو جاهزة بعد.', 'This lecture is not ready yet.'], [' دقيقة بالطريقة المقترحة', ' minutes with the suggested method'], [' دقيقة', ' minutes'], ['{} دقيقة', '{} minutes'],
  ['القصة بجملتين', 'The story in two sentences'], ['الصورة الكبيرة قبل ما تبدأ', 'The big picture before you start'], ['خريطة المحاضرة: كل مرحلة وش فيها وليش هي هنا', 'Lecture map: what each stage holds and why it is here'], ['المفاهيم اللي بتقابلك: وش هي وليش موجودة', 'The concepts you will meet: what they are and why they exist'], ['كيف ترتبط بباقي الموديول', 'How it connects to the rest of the module'], ['السلسلة كلها بنفس واحد', 'The whole chain in one breath'], ['ليش تحفظها؟', 'Why memorise it?'],
  [' مراحل، ', ' stages, '], [' فقرات، ', ' blocks, '], [' سؤال تدريب.', ' practice questions.'],
  [' سؤال في بنك الأسئلة على هالموضوع.', ' questions in the question bank on this topic.'], [' سؤال في بنك الأسئلة على هالموضوع، منها ', ' questions in the question bank on this topic, '], [' من اختبارات سابقة.', ' from past exams.'],
  [' فقرة أشّر عليها الدكتور في تسجيله إنها مهمة.', ' blocks the doctor marked as important in the recording.'],
  ['أهداف المحاضرة من الدكتور', "The doctor's lecture objectives"], ['خريطة المحاضرة', 'Lecture map'], ['أساسيات لازم تعرفها قبل', 'Foundations to know first'],
  ['مصطلحات بتقابلك', 'Terms you will meet'], ['من القاموس، حسب كثرة ظهورها في المحاضرة.', 'From the dictionary, by how often they appear in the lecture.'],
  ['أشياء تتداخل على الطلاب', 'Things students mix up'], ['مكانها في المسار', 'Where it sits in the path'],
  ['قبلها', 'Before it'], ['السابقة', 'Previous'], ['التالية', 'Next'],
  ['جرّب قبل ما تذاكر', 'Try before you study'], ['ثلاثة أسئلة من المحاضرة. خمّن حتى لو ما تعرف: التخمين قبل الدراسة يثبّت المعلومة بعدين. بدون درجات وبدون نقاط.', 'Three questions from the lecture. Guess even if you do not know: guessing before studying helps the facts stick later. No marks, no points.'],
  ['صح. ', 'Correct. '], ['مو هذا. الصحيح مظلّل. ', 'Not this one. The right answer is highlighted. '],
  ['خطة الجلسات للمحاضرة الطويلة', 'Session plan for a long lecture'], ['لا تذاكرها دفعة وحدة. جلسات قصيرة، وكل جلسة لها أربع خطوات ثابتة. علّم الجلسة إذا خلصتها.', 'Do not study it in one go. Short sessions, each with the same four steps. Tick a session when you finish it.'],
  ['الجلسة {}', 'Session {}'], ['الجلسة {} خلصت', 'Session {} finished'], [' · حوالي {} دقيقة', ' · about {} minutes'],
  ['دقيقتين قبل: اقرأ عناوين مراحل هالجلسة بس، وخمّن وش القصة.', 'Two minutes before: read only the stage titles of this session and guess the story.'],
  ['ذاكر المراحل بالترتيب. كل ما خلصت مرحلة جاوب أسئلتها قبل ما تنتقل.', 'Study the stages in order. After each stage answer its questions before moving on.'],
  ['اقفل الشاشة واكتب من ذاكرتك أهم ثلاث نقاط في كل مرحلة. إذا وقفت، هذا هو الجزء اللي تعيده.', 'Close the screen and write the three key points of each stage from memory. Wherever you get stuck is the part to repeat.'],
  ['كاشف الفجوات', 'Gap finder'], ['قبل ما تنهي: افتح أخطاءك من الجلسة وصحّحها.', 'Before you finish: open your mistakes from the session and correct them.'], ['دفتر الأخطاء', 'Mistakes notebook'],
  ['قبل ما تبدأ المحاضرة', 'Before you start the lecture'],
  ['قبل ما تذاكر', 'Before you study'], ['الأطول أول.', 'Longest first.'],
  ['قبل كل محاضرة: صفحة تعطيك الصورة الكبيرة وليش تحفظها، وأساسيات المصطلحات، وخطة جلسات للمحاضرات الطويلة. الأطول أول.', 'Before every lecture: a page with the big picture, why it is worth memorising, the basic terms, and a session plan for long lectures. Longest first.'], ['قبل كل محاضرة: صفحة تعطيك الصورة الكبيرة وليش تحفظها، وأساسيات المصطلحات، وخطة جلسات للمحاضرات الطويلة. مرتبة حسب المادة وترتيب التشك ليست.', 'Before every lecture: a page with the big picture, why it is worth memorising, the basic terms, and a session plan for long lectures. Grouped by subject, in checklist order.'], ['مرتبة حسب المادة وترتيب التشك ليست.', 'Grouped by subject, in checklist order.'],
  ['تمهيد مخصص: مكتوب لهالمحاضرة. تمهيد تلقائي: يُحسب من محتوى المحاضرة نفسها.', 'Custom primer: written for this lecture. Automatic primer: computed from the lecture content itself.'],
  ['تمهيد مخصص', 'Custom primer'], ['تمهيد تلقائي', 'Automatic primer'], ['قرأته', 'Read'],
  ['جديد: التمهيد، صفحة قبل كل محاضرة فيها الصورة الكبيرة وخطة جلسات، وترتيب الأقسام بالسحب', 'New: Primer, a page before every lecture with the big picture and a session plan, and reordering sections by dragging'],
  ['اضغط العين لإخفاء قسم أو إظهاره. اسحب ⠿ لترتيب الأقسام بالشكل اللي يناسبك (أو السهمين فوق وتحت من الكيبورد)، والترتيب يتحفظ لحاله. كل هذا من هذي القائمة فقط وما يحذف أي شيء.', 'Tap the eye to hide or show a section. Drag ⠿ to put the sections in the order that suits you (or use the up and down arrow keys), and the order saves itself. All of this affects this menu only and deletes nothing.'],
  ['حرّك {}: اسحب أو استعمل السهمين فوق وتحت', 'Move {}: drag, or use the up and down arrows'], ['اسحب لتغيير الترتيب', 'Drag to reorder'], ['انقل {} فوق', 'Move {} up'], ['انقل {} تحت', 'Move {} down'],
];
// Subject and week names added after the first English pass (the new Physiology subject and week 5).
export const WORLD_EN = [['مختبر الفسيولوجي', 'Physiology lab'], ['كيف يعمل الجسم: من الإرقاء إلى التخثر', 'How the body works: from haemostasis to clotting'], ['الأسبوع الخامس', 'Week 5'],];
export const PRIMER_EN = [...PRIMER_UI, ...WORLD_EN, ...PRIMER_PAIRS];
