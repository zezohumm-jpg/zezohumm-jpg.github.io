import { CHECKLIST, BEFORE_PAPER } from '../../data/checklist.js';
import { TOPICS } from '../../data/topics.js';

export const XP_CHECK = 15;
export const XP_CHECK_GROUP = 40;
export const XP_CHECK_ALL = 150;
export const XP_CHECK_BEFORE = 25;

export const isExplicit = (state, id) => !!(state.checklist && state.checklist[id] && state.checklist[id].done);
const ITEMS = Object.fromEntries(CHECKLIST.flatMap((g) => g.items.map((i) => [i.id, i])));
// Topics that teach a lecture; a checklist row follows the small "finished" tick of those topics (no XP, nothing stored twice).
export const topicsOfLectures = (lectures = []) => Object.keys(TOPICS).filter((t) => lectures.includes(TOPICS[t].lecture));
export function manualRow(state, id) {
  const item = ITEMS[id];
  if (!item || !item.lectures || !item.lectures.length) return false;
  // A lecture whose stages were all finished is ticked automatically, unless the learner explicitly changed its tick (an entry exists).
  if (item.stages) {
    // A row covering part of a lecture is ticked once all of its stages are finished.
    const [a, b] = item.stages;
    return item.lectures.every((l) => { const d = new Set(state.lectures?.[l]?.stagesDone || []); for (let n = a; n <= b; n += 1) if (!d.has(n)) return false; return true; });
  }
  return item.lectures.every((l) => {
    const ts = topicsOfLectures([l]);
    if (!ts.length) return false;
    const md = state.manualDone || {};
    if (ts.some((t) => md[t] && md[t].on)) return true;
    return ts.every((t) => !md[t]) && !!(state.lectures && state.lectures[l] && state.lectures[l].done);
  });
}
// Ticks the topics of a lecture the moment it is finished (never overrides an explicit tick or untick).
export function autoCheckLecture(progress, lectureId) {
  topicsOfLectures([lectureId]).forEach((t) => { if (!progress.state.manualDone[t]) progress.setTopicDone(t, true); });
}
export const isChecked = (state, id) => isExplicit(state, id) || manualRow(state, id);
// The one next step of the plan: the first unticked checklist row that has a lecture, in checklist order.
export function nextRow(state, groups = CHECKLIST) {
  const rows = groups.flatMap((g) => g.items).filter((i) => i.lectures && i.lectures.length);
  const left = rows.filter((i) => !isChecked(state, i.id));
  return { row: left[0] || null, left: left.length, total: rows.length };
}
// null = ما فيه تاريخ اختبار بعد
export const daysUntil = (iso, now = Date.now()) => (!iso ? null : Math.max(0, Math.ceil((Date.parse(`${iso}T08:00:00+03:00`) - now) / 86400000)));
export const allItemIds = (groups = CHECKLIST) => groups.flatMap((g) => g.items.map((i) => i.id));

export function groupStats(group, state) {
  const done = group.items.filter((i) => isChecked(state, i.id)).length;
  return { id: group.id, done, total: group.items.length, complete: done === group.items.length };
}

export function checklistStats(state, groups = CHECKLIST) {
  const gs = groups.map((g) => groupStats(g, state));
  const done = gs.reduce((a, g) => a + g.done, 0);
  const total = gs.reduce((a, g) => a + g.total, 0);
  return { groups: gs, done, total, pct: total ? done / total : 0, allDone: total > 0 && done === total, completeGroups: gs.filter((g) => g.complete).length };
}

// Progress of the app lectures behind a row: {done, total} of stages, or null when the row has no lecture.
export function rowAppProgress(item, state, lecturesById) {
  let done = 0; let total = 0;
  for (const id of item.lectures) {
    const lec = lecturesById[id];
    if (!lec) continue;
    const st = item.stages ? lec.stages.filter((s) => s.n >= item.stages[0] && s.n <= item.stages[1]) : lec.stages;
    const d = new Set(state.lectures[id]?.stagesDone || []);
    total += st.length;
    done += st.filter((s) => d.has(s.n)).length;
  }
  return total ? { done, total } : null;
}

// Short Arabic cheer that depends on how far along the learner is.
export function cheer(stats) {
  if (stats.allDone) return 'خلصت كل المحاضرات. باقي الاختبار التجريبي وسد الثغرات';
  if (stats.done === 0) return 'ابدأ بأي محاضرة وعلّم عليها لما تخلص مراجعتها';
  const left = stats.total - stats.done;
  if (stats.pct >= 0.75) return `قربت: باقي ${left} فقط`;
  if (stats.pct >= 0.5) return `عدّيت النص. باقي ${left}`;
  if (stats.pct >= 0.25) return `ماشي حلو: ${stats.done} خلصتها وباقي ${left}`;
  return `بداية ممتازة، ${stats.done} خلصتها. كمّل`;
}

export { CHECKLIST, BEFORE_PAPER };
