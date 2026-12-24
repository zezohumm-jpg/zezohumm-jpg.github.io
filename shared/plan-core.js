// خطة الفاينل: منطق صرف (بدون DOM) لتوزيع الساعات على الأيام. يُستعمل من /plan/ ومن الاختبارات.
// الفكرة: كل مادة (stream) لها موعد اختبار وقائمة عناصر بساعات. كل يوم له سعة (ساعات مذاكرة صافية)، والحِمل المستهدف نسبة منها.
// يُعاد الحساب من اليوم كل مرة، فكل شيء متأخر أو غير منجز ينتقل تلقائياً للأيام القادمة.
export const DAY_MS = 864e5;
const U = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const K = (ms) => new Date(ms).toISOString().slice(0, 10);
export const add = (k, n) => K(U(k) + n * DAY_MS);
export const dow = (k) => new Date(U(k)).getUTCDay();
export const daysBetween = (a, b) => Math.round((U(b) - U(a)) / DAY_MS);
export const range = (a, b) => { const o = []; for (let d = a; d <= b; d = add(d, 1)) o.push(d); return o; };
export const r1 = (x) => Math.round(x * 100) / 100;
export function todayKey(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

// منجز = علّمته يدوياً، أو التطبيق يقول إنه منجز (auto). المنجز يدوياً اليوم يُحسب من ساعات اليوم، والتلقائي يُعد قديماً.
export const isDone = (it) => !!(it.done || it.auto);
// عنصر مربوط بتطبيق: يُحسب من اليوم إذا صار منجز اليوم (seenAt من الخطة).
export const manualToday = (it, T) => !!((it.done && it.doneAt === T && !it.auto) || (it.auto && it.seenAt === T));

export function rawCap(S, d) {
  const ov = S.dayCap[d]; if (ov != null) return ov;
  if (S.streams.some((s) => s.exam === d)) return S.settings.examDay;
  return [5, 6].includes(dow(d)) ? S.settings.we : S.settings.wk;
}
export const streamHours = (s) => s.items.filter((i) => !isDone(i)).reduce((a, b) => a + b.h, 0);

// Auto pace: the plan always fits what is LEFT into the days that are left, from today.
// If you skip a day (no tick), tomorrow's plan is recomputed and the rest is spread over the remaining days,
// so you never have to move anything yourself. The daily hours become at least the pace needed to finish every
// subject one day before its exam (exam days keep their small cap), never more than settings.maxDay.
export function autoPace(S, T) {
  const st = S.settings; const first = T > st.start ? T : st.start;
  let need = 0;
  for (const e of [...new Set(S.streams.map((s) => s.exam))].sort()) {
    if (e <= first) continue;
    const h = S.streams.filter((s) => s.exam <= e).reduce((a, s) => a + s.items.filter((i) => !isDone(i) && !manualToday(i, T)).reduce((x, y) => x + y.h, 0), 0);
    let fixed = 0; let free = 0;
    for (const d of range(first, add(e, -1))) { if (S.dayCap[d] != null) fixed += S.dayCap[d]; else if (S.streams.some((s) => s.exam === d)) fixed += st.examDay; else free += 1; }
    if (free) need = Math.max(need, (h - fixed) / free);
  }
  return Math.min(st.maxDay || 10, Math.ceil(Math.max(0, need) * 4) / 4);
}
function sim(S, load, T) {
  const st = S.settings; const ex = S.streams.map((s) => s.exam).sort();
  const first = T > st.start ? T : st.start; const last = ex[ex.length - 1];
  const pace = st.pace === 'auto' ? autoPace(S, T) : 0;
  const alloc = {}; const fin = {}; const rem = {}; const q = {};
  S.streams.forEach((s) => { q[s.id] = s.items.filter((i) => !isDone(i)).map((i) => ({ it: i, left: i.h })); rem[s.id] = q[s.id].reduce((a, b) => a + b.left, 0); if (rem[s.id] <= 0) fin[s.id] = '0000-00-00'; });
  const order = [...S.streams].sort((a, b) => (a.exam < b.exam ? -1 : 1));
  if (first <= last) for (const d of range(first, last)) {
    const raw = rawCap(S, d); const ov = S.dayCap[d];
    const exDay = S.streams.some((s) => s.exam === d);
    const eff = ov != null ? ov : exDay ? (pace ? raw : raw * load / 100) : Math.max(raw * load / 100, pace);
    const dtH = {}; let dt = 0;
    if (d === T) S.streams.forEach((s) => { const h = s.items.filter((i) => manualToday(i, T)).reduce((a, b) => a + b.h, 0); dtH[s.id] = h; dt += h; });
    let left = Math.max(0, eff - dt);
    // A stream that follows another (OSPE follows theory) first takes the items of the themes theory studies
    // today, so the station sits next to its lectures; the rest keep their theme order.
    for (const s of order) if (s.follow && q[s.follow] && q[s.id].length > 1) {
      const head = new Set(); let hh = 0;
      for (const c of q[s.follow]) { if (hh >= Math.max(1, left)) break; if (c.it.theme != null) head.add(c.it.theme); hh += c.left; }
      const pri = (c) => (head.has(c.it.theme) ? 0 : 1);
      q[s.id] = q[s.id].map((c, i) => [c, i]).sort((a, b) => pri(a[0]) - pri(b[0]) || (c0(a[0]) - c0(b[0])) || a[1] - b[1]).map((x) => x[0]);
    }
    // two passes: each subject's daily quota first (so all get time), then any hours left go to the
    // nearest exam first (quota is a fair share, not a ceiling that makes the plan late).
    // pass 1 gives each subject up to its own needed pace (hours left / study days left before its exam),
    // so the extra hours are shared, and pass 2 gives anything still free to the nearest exam.
    const own = {};
    for (const s of order) { let n = 0; for (let x = d; x < s.exam; x = add(x, 1)) if (!S.streams.some((y) => y.exam === x)) n += 1; own[s.id] = n ? rem[s.id] / n : rem[s.id]; }
    for (const pass of [0, 1, 2]) for (const s of order) {
      if (rem[s.id] <= 0.001 || left <= 0.001) continue;
      if (d < s.start || d > add(s.exam, -1)) continue;
      if (s.after) { const f = fin[s.after]; if (!f || f >= d) continue; }
      const got = (alloc[d]?.[s.id]?.h || 0) + (dtH[s.id] || 0);
      const quota = pass === 0 ? (s.quota > 0 ? s.quota - got : Infinity) : pass === 1 ? Math.ceil(own[s.id] * 4) / 4 - got : Infinity;
      const take = Math.min(quota, left, rem[s.id]);
      if (take <= 0.001) continue;
      let need = take; const segs = alloc[d]?.[s.id]?.segs || [];
      while (need > 0.001 && q[s.id].length) {
        const c = q[s.id][0]; const u = Math.min(need, c.left);
        const prev = segs.find((g) => g.it === c.it);
        if (prev) prev.h += u; else segs.push({ it: c.it, h: u, part: false });
        c.left -= u; need -= u; if (c.left <= 0.001) q[s.id].shift();
      }
      segs.forEach((g) => { g.part = g.h < g.it.h - 0.001; });
      rem[s.id] -= take; left -= take;
      (alloc[d] = alloc[d] || {})[s.id] = { h: (alloc[d][s.id]?.h || 0) + take, segs };
      if (rem[s.id] <= 0.001) fin[s.id] = d;
    }
  }
  const late = {}; let lt = 0;
  S.streams.forEach((s) => { if (rem[s.id] > 0.05) { late[s.id] = rem[s.id]; lt += rem[s.id]; } });
  return { alloc, fin, late, lt, load, pace };
}
const c0 = (c) => (c.it.theme != null ? c.it.theme : 99);
// الخطة: بحِمل هدفك أولاً، وإذا ما كفى الوقت نرفع الحِمل إلى 100% من السعة (ونقول لك).
export function plan(S, T) {
  const a = sim(S, S.settings.load, T); a.relaxed = false;
  if (a.lt > 0.05 && S.settings.load < 100) { const b = sim(S, 100, T); if (b.lt < a.lt) { b.relaxed = true; return b; } }
  return a;
}
// نصيحة لكل مادة ما تكفي: كم ساعة زيادة يومياً أو كم يوم تحتاج.
export function advice(S, P, T) {
  const out = [];
  for (const s of S.streams) {
    const late = P.late[s.id]; if (!late) continue;
    const days = Math.max(1, daysBetween(T > s.start ? T : s.start, s.exam));
    out.push({ id: s.id, name: s.name, late, perDay: r1(late / days) });
  }
  return out;
}
export function pastHours(S, d, sid) { const s = S.streams.find((x) => x.id === sid); return s.items.filter((i) => i.done && !i.auto && i.doneAt === d).reduce((a, b) => a + b.h, 0); }

// ضغط الأسبوع: الساعات المطلوبة مقابل السعة المتاحة حتى أقرب اختبار.
// Hours a day really has: your hours, or with auto pace at least the pace (exam days and your own day overrides stay).
export function effCap(S, d, pace) {
  if (S.dayCap[d] != null || !pace || S.streams.some((s) => s.exam === d)) return rawCap(S, d);
  return Math.max(rawCap(S, d), pace);
}
export function pressure(S, T) {
  const next = S.streams.map((s) => s.exam).filter((e) => e >= T).sort()[0]; if (!next) return null;
  const sids = S.streams.filter((s) => s.exam === next).map((s) => s.id);
  const need = S.streams.filter((s) => s.exam <= next).reduce((a, s) => a + streamHours(s), 0);
  const pace = S.settings.pace === 'auto' ? autoPace(S, T) : 0;
  let cap = 0; for (const d of range(T, add(next, -1))) cap += effCap(S, d, pace);
  return { next, need: r1(need), cap: r1(cap), ratio: cap > 0 ? need / cap : (need > 0 ? 9 : 0), sids };
}
// أزرار الحالة السريعة لليوم.
export const dayMood = { tired: (c) => Math.round(c) / 2, off: () => 0, boost: (c) => Math.min(14, c + 2) };

// مواعيد افتراضية قديمة تغيّرت رسمياً (الطب النظري صار 31 ديسمبر بدل 30).
const MOVED_EXAMS = { thy: '2026-12-30' };
export function mergeSaved(defaults, saved) {
  // يحافظ على مواعيدك وساعاتك وتعليماتك اليدوية، ويضيف أي عنصر جديد من الخطة الافتراضية.
  const S = JSON.parse(JSON.stringify(defaults));
  S.seen = {}; S.cele = {}; S.linkInit = false;   // تبدأ فاضية حتى لخطة جديدة (بدون حفظ)
  if (!saved || !saved.streams) return focusFinal(S);
  S.settings = Object.assign(S.settings, saved.settings || {}); S.dayCap = saved.dayCap || {};
  // خطة موديول قديم: نحتفظ بإعداداتك وموادك الخاصة، والمواعيد والعناصر تبدأ من الموديول الجديد (نسخة من القديمة محفوظة في /plan/)
  if (S.mod && (saved.mod || 'm1') !== S.mod) { delete S.settings.start; S.settings.start = defaults.settings.start; S.dayCap = {}; S.focusV2 = true; S.streams.forEach((s) => { const o = saved.streams.find((x) => x.id === s.id); if (o && s.id === 'ai') { s.hidden = !!o.hidden; for (const it of o.items || []) { const m = s.items.find((x) => x.id === it.id); if (m) { m.done = !!it.done; m.doneAt = it.doneAt || null; } } } }); return S; }
  S.seen = saved.seen || {}; S.cele = saved.cele || {}; S.linkInit = !!saved.linkInit;
  S.focusV2 = !!saved.focusV2;
  for (const ss of saved.streams) {
    const t = S.streams.find((x) => x.id === ss.id); if (!t) { if (ss.custom) S.streams.push(ss); continue; }
    for (const k of ['exam', 'start', 'after', 'quota', 'hidden']) if (ss[k] !== undefined) t[k] = ss[k];
    if (MOVED_EXAMS[ss.id] && ss.exam === MOVED_EXAMS[ss.id]) t.exam = defaults.streams.find((x) => x.id === ss.id).exam; // موعد قديم لم يعدله المستخدم يتحدث للموعد الجديد
    for (const it of ss.items || []) {
      const m = t.items.find((x) => x.id === it.id);
      // الساعات: نحتفظ بساعاتك إذا عدلتها بنفسك (hEdited)، وإلا نأخذ التقدير الجديد.
      if (m) { m.done = !!it.done; m.doneAt = it.doneAt || null; if (it.hEdited) { m.h = it.h; m.hEdited = true; } if (it.t && it.custom) m.t = it.t; }
      else if (it.custom) t.items.push(it);
    }
  }
  focusFinal(S);
  return S;
}
// Done once per plan (focusV2): both are archived (their ticks stay; the archive button brings them back).
export const FOCUS_ARCHIVE = ['ai'];
export function focusFinal(S) {
  if (S.focusV2) return S;
  S.streams.forEach((s) => { if (FOCUS_ARCHIVE.includes(s.id)) s.hidden = true; });
  S.focusV2 = true; return S;
}

// ---- v4: archive, progress, streak, milestones (pure helpers used by /plan/) ----
// A subject you finished or no longer study (archived) leaves the schedule, the countdown and the map; its ticks stay.
export const activeView = (S) => ({ ...S, streams: S.streams.filter((s) => !s.hidden) });
export function streamPct(s) {
  const tot = s.items.reduce((a, b) => a + b.h, 0);
  return tot ? s.items.filter(isDone).reduce((a, b) => a + b.h, 0) / tot : 0;
}
export function overallPct(streams) {
  const tot = streams.reduce((a, s) => a + s.items.reduce((x, y) => x + y.h, 0), 0);
  const dn = streams.reduce((a, s) => a + s.items.filter(isDone).reduce((x, y) => x + y.h, 0), 0);
  return tot ? dn / tot : 0;
}
// The day each item was finished: your own tick (doneAt) or the first day the plan saw the app report it done (seen).
export function doneDays(S) {
  const by = {};
  for (const s of S.streams) for (const i of s.items) {
    const d = i.done && i.doneAt ? i.doneAt : (i.auto ? S.seen?.[`${s.id}|${i.id}`] : null);
    if (d && /^\d{4}-/.test(d)) by[d] = (by[d] || 0) + i.h;
  }
  return by;
}
// Days in a row with something finished, ending today (or yesterday, so the streak is not lost before you study today).
export function streak(by, T) {
  let d = by[T] ? T : add(T, -1); let n = 0;
  while (by[d]) { n += 1; d = add(d, -1); }
  return n;
}
export const MILESTONES = [25, 50, 75, 100];
// Milestones newly reached (not celebrated before): returns their keys like "thy:50".
export function newMilestones(S, cele = {}) {
  const out = [];
  for (const s of S.streams) { const p = streamPct(s) * 100; for (const m of MILESTONES) if (p >= m - 0.01 && !cele[`${s.id}:${m}`]) out.push(`${s.id}:${m}`); }
  return out;
}
