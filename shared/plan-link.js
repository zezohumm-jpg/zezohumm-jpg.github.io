// خطة الفاينل مربوطة بالتطبيقات بالاتجاهين: العلامة في الخطة تنكتب في تقدم التطبيق نفسه، وتقدم التطبيق يعلّم الخطة.
// مصدر الحقيقة لكل عنصر مربوط (ref) هو حفظ تطبيقه `<app>:mq_save_v1`، فما فيه علامتين تختلفان.
// القواعد نفس التطبيق حرفياً:
// - MORPH | Study Space (النظري): صف التشك ليست = isChecked (علامة صريحة، أو محاضرته مخلصة، أو «اعتبرتها منتهية»).
// - الأوسبي والذكاء والثقافة: المحطة/المحاضرة = «اعتبرتها منتهية» (manualDone) إذا موجودة، وإلا انتهاء المحاضرة.
// كل كتابة تحمل وقتها (at)، والمزامنة بين الأجهزة تأخذ الأحدث، ولا يُمسح أي تقدم آخر (المراحل والأسئلة والنقاط ما تنلمس).
import { isChecked, manualRow, topicsOfLectures } from '../study/js/core/checklist.js';

const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
export const topicOf = (topics, lec) => Object.keys(topics).find((k) => topics[k].lecture === lec) || null;
const view = (st) => ({ lectures: obj(st?.lectures), manualDone: obj(st?.manualDone), checklist: obj(st?.checklist) });

export function appDone(st, ref, topics) {
  if (!st || !ref) return false;
  const v = view(st);
  if (ref.app === 'study') return !!(ref.row && isChecked(v, ref.row));
  const t = topicOf(topics, ref.lec);
  const md = t ? v.manualDone[t] : null;
  if (md && typeof md === 'object') return !!md.on;
  return !!v.lectures[ref.lec]?.done;
}

// يغيّر حفظ التطبيق (نسخة جديدة) ليصير العنصر منجز أو لا. يرجع { st, ok } و ok=false إذا ما يقدر يلغيه
// (مثال: صف خلّصت كل مراحله في MORPH | Study Space، وهذا يُلغى من داخل المحاضرة نفسها).
export function setAppDone(st0, ref, on, topics, now) {
  const st = JSON.parse(JSON.stringify(st0 || {}));
  st.checklist = obj(st.checklist); st.manualDone = obj(st.manualDone); st.lectures = obj(st.lectures);
  if (typeof st.v !== 'number') st.v = 1;
  if (ref.app === 'study') {
    const cur = st.checklist[ref.row] || { done: false, at: 0, paid: false };
    st.checklist[ref.row] = { ...cur, done: !!on, at: now };
    if (!on && manualRow(view(st), ref.row)) {
      // ألغيت صف تعلّم من «اعتبرتها منتهية» أو من انتهاء المحاضرة: نلغيه من نفس المكان مثل التطبيق.
      for (const t of topicsOfLectures(ref.lectures || [])) st.manualDone[t] = { on: false, at: now };
    }
  } else {
    const t = topicOf(topics, ref.lec);
    if (!t) return { st: st0, ok: false };
    st.manualDone[t] = { on: !!on, at: now };
  }
  return { st, ok: appDone(st, ref, topics) === !!on };
}
