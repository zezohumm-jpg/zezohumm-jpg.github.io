// خطة الفاينل: المواد وعناصرها الافتراضية، مبنية من بيانات الموقع نفسها (التشك لست الرسمي، الأوسبي، الثقافة، الذكاء).
// تقدمك في التطبيقات يعلّم العناصر منجزة تلقائياً (ref)، وتقدر تعلّم يدوياً أيضاً.
import { CHECKLIST } from '../study/data/checklist.js';
import { OSPE_PATH } from '../study/data/ospe.js';
import { SLIDE_COUNTS } from '../study/data/slides/meta.js';
import { filesOf, isOld, sumState } from '../study/data/tahdeed.js';
import { DEFAULT_MODULE } from '../study/data/modules.js';

const item = (id, t, h, ref, en) => ({ id, t, h, done: false, doneAt: null, ...(en ? { en } : {}), ...(ref ? { ref } : {}) });
const SHORT_EN = new Proxy({}, { get: (_, k) => SUBJ_NAME[k]?.[1] });
// English names of the OSPE stations (the station files carry Arabic titles only)
const STATION_EN = {};
// Subject colours (owner rule 2026-12-20): every plan row wears its own subject's colour, the same one the
// MORPH | Study Space app uses, so Micro never looks like Pharma. OSPE stations take the colour of their subject.
export const SUBJECTS = Object.fromEntries([...CHECKLIST.map((g) => [g.id, { color: g.color }]), ['surgery', { color: '#c0c7d4' }]]);
const OSPE_SUBJ = { micro: 'microbiology', pathology: 'pathology', histology: 'histology', surgery: 'surgery' };
export const SUBJ_NAME = {"study-skills":["مهارات المذاكرة","Study skills"]};
const REVIEW_SUBJ = { tr0: 'pathology', tr1: 'microbiology', tr2: 'pharmacology', tr3: 'histology' };
const SHORT = Object.fromEntries(Object.entries(SUBJ_NAME).map(([k, v]) => [k, v[0]]));
const slideHours = (lectures, stages) => {
  if (!lectures.length) return 1.5; // محاضرة لم تُضف بعد: تقدير مؤقت
  // صف يغطي جزءاً من محاضرة (مثل Neoplasia I وII): نصيبه من شرائحها تقريباً (المحاضرة المدموجة 10 مراحل)
  const n = lectures.reduce((a, l) => a + (SLIDE_COUNTS[l] || 20), 0) * (stages ? (stages[1] - stages[0] + 1) / 10 : 1);
  return Math.min(2.5, Math.max(0.5, Math.round(n / 20 * 4) / 4));
};
// تقدير وقت المحاضرة كاملة مثل ما تذاكرها في الموقع، مو بس المراحل:
// المراحل (من عدد الشرائح) + التمهيد 10 دقائق + صفحات التحديد (دقيقة للصفحة، حد 30) + أسئلة ومراجعة الأخطاء 15 دقيقة.
export function estimate(lectures, stages) {
  const lec = slideHours(lectures, stages);
  const share = stages ? (stages[1] - stages[0] + 1) / 10 : 1;
  const td = [...new Set(lectures.flatMap(filesOf))].filter((t) => !isOld(t));
  const pages = td.filter((t) => !sumState(t) || t.ok).reduce((a, t) => a + (t.pages || 0), 0) * share;
  const parts = { lec, primer: lectures.length ? 1 / 6 : 0, tahdeed: Math.min(0.5, pages / 60), qs: lectures.length ? 0.25 : 0 };
  const h = Math.round((parts.lec + parts.primer + parts.tahdeed + parts.qs) * 4) / 4;
  return { h, parts, tahdeed: td.map((t) => t.key) };
}
// Themes: related lectures are studied together, theory next to its OSPE station,
// never random unrelated topics. Lower rank = earlier. Themes that have an OSPE station come first, because
// the OSPE exam is before the theory exam. A lecture id missing here goes to THEME_LAST (tests catch it).
// Keep this list in step with the checklist whenever lectures are added (docs/PLAN.md).
export const THEMES = [];
export const THEME_LAST = 90;
const THEME_OF = new Map(THEMES.flatMap((t, i) => t.lec.map((l, j) => [l, i + j / 100])));
// Rank of a group of lectures: the earliest of them (a row like Neoplasia I/II shares its lecture).
export const themeRank = (lectures) => { const r = (lectures || []).map((l) => THEME_OF.get(l)).filter((x) => x != null); return r.length ? Math.min(...r) : THEME_LAST; };

export const EXAM_NOTES = {};

export function defaultPlan() {
  const theory = CHECKLIST.flatMap((g) => g.items.map((r) => { const e = estimate(r.lectures, r.stages); return ({ ...item(r.id, `${SHORT[g.id] || g.title_ar} · ${r.title_ar}`, e.h, { app: 'study', row: r.id, lectures: r.lectures, stages: r.stages || null, tahdeed: e.tahdeed, parts: e.parts }, `${SHORT_EN[g.id] || g.title || g.id} · ${r.title}`), subj: g.id }); }));
  // related lectures together: theme order, the checklist order inside a theme (stable sort)
  theory.forEach((it, i) => { it.theme = Math.floor(themeRank(it.ref.lectures)); it.rank = themeRank(it.ref.lectures) + i / 1e4; });
  theory.sort((a, b) => a.rank - b.rank); theory.forEach((it) => { delete it.rank; });
  theory.push(item('tr4', 'حل الاختبار التجريبي', 2, null, 'Do the mock exam'), item('tr5', 'مراجعة أخيرة خفيفة', 1.5, null, 'Light final review'));
  const stations = OSPE_PATH.flatMap((g) => g.stations.map((s) => ({ ...s, subj: OSPE_SUBJ[g.id] })));
  const osp = stations.map((s, i) => ({ ...item('o' + i, s.out ? `${s.title_ar} (خارج الاختبار)` : s.title_ar, s.out ? 0 : 0.75, s.lecture ? { app: 'ospe', lec: s.lecture } : null, (STATION_EN[s.lecture] || s.title_ar) + (s.out ? ' (not in the exam)' : '')), subj: s.subj, out: s.out }));
  osp.forEach((it, i) => { it.theme = it.ref ? Math.floor(themeRank([it.ref.lec])) : THEME_LAST; it.rank = (it.out ? 1e3 : 0) + themeRank(it.ref ? [it.ref.lec] : []) + i / 1e4; delete it.out; });
  osp.sort((a, b) => a.rank - b.rank); osp.forEach((it) => { delete it.rank; });
  osp.push(item('orv', 'مراجعة أوسبي سريعة', 0.5, null, 'Quick OSPE review'));
  return {
    v: 3, mod: DEFAULT_MODULE, settings: { wk: 4, we: 7, load: 80, examDay: 1.5, start: '2026-12-25', pace: 'auto', maxDay: 10 }, dayCap: {},
    streams: [
      ...(!stations.length ? [] : [{ id: 'osp', name: 'العملي', color: '#e879f9', exam: '2027-01-24', start: '2026-12-25', after: null, quota: 1.5, follow: 'thy', items: osp }]),
      { id: 'thy', name: 'بانتظار مقرر الترم الثاني', color: '#818cf8', exam: '2027-01-24', start: '2026-12-25', after: null, quota: 2, items: theory },
    ],
  };
}
