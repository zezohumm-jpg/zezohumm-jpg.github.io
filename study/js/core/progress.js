import { SAME_AS } from '../../data/banks/same-as.js';
import { SEASON } from '../../data/modules.js';
import { XP_CHECK, XP_CHECK_GROUP, XP_CHECK_ALL } from './checklist.js';
export const XP_ANSWER = 10;
export const XP_STAGE = 20;
export const XP_LECTURE = 100;
export { SEASON };
const SAVE_KEY = 'mq_save_v1';
const preKey = (season) => `mq_save_pre_${season}_backup`; // نسخة من تقدمك قبل كل موسم، تُؤخذ مرة وحدة
const CORRUPT_KEY = 'mq_save_corrupt_backup';

export const levelForXp = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;

const fresh = () => ({
  v: 1, xp: 0, level: 1, tokens: 0, boostUntil: 0,
  streak: { count: 0, lastDay: null },
  lectures: {}, answered: {}, achievements: [], inventory: {},
  checklist: {}, checklistBonus: {}, marks: {}, manualDone: {},
  equipped: {}, focus: { sessions: 0, minutes: 0, lastId: null },
  player: { name: '', at: 0, code: '' },
  base: {}, seasons: {},
  tools: {}, // study tools: { bucket: { key: { at, ...fields } } }, merged entry by entry on import
});

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);


// Season counters: achievements are measured from where the current season (module) started, so a new module never opens as finished.
const num0 = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
export function seasonCounts(st) {
  const s = isObj(st) ? st : {};
  const ans = isObj(s.answered) ? Object.values(s.answered) : [];
  const lec = isObj(s.lectures) ? Object.values(s.lectures) : [];
  return {
    xp: num0(s.xp),
    correct: ans.filter((a) => a && a.correct).length,
    stages: lec.reduce((n, l) => n + ((l && Array.isArray(l.stagesDone)) ? l.stagesDone.length : 0), 0),
    lectures: lec.filter((l) => l && l.done).length,
    stars: isObj(s.marks) ? Object.values(s.marks).filter((m) => m && m.star).length : 0,
    focusN: isObj(s.focus) ? num0(s.focus.sessions) : 0,
    focusMin: isObj(s.focus) ? num0(s.focus.minutes) : 0,
    streak: isObj(s.streak) ? num0(s.streak.count) : 0,
    items: isObj(s.inventory) ? Object.values(s.inventory).reduce((n, v) => n + num0(v), 0) : 0,
  };
}
// Old-season save (before the Final module): archive its achievements in the profile, then start the new season from the current numbers.
// XP, level, tokens, inventory, streak and every answer stay; only the achievements start again.
function startSeason(state, rawBackup, storage, nowMs) {
  if (state.season === SEASON) return false;
  if (rawBackup !== null && storage.read(preKey(SEASON)) === null) storage.write(preKey(SEASON), rawBackup);
  const counts = seasonCounts(state);
  const seasons = isObj(state.seasons) ? state.seasons : {};
  seasons[state.season || 'mid'] = { achievements: Array.isArray(state.achievements) ? state.achievements.slice() : [], at: nowMs, counts };
  state.seasons = seasons;
  state.base = counts;
  state.achievements = [];
  state.season = SEASON;
  return true;
}

// Repeated bank questions were merged (2026-12-23). An answer or star on the removed copy shows on the one that stayed.
// Only fills gaps: nothing is overwritten or deleted, and un-starring the kept question sticks.
export function carryMerged(st, map = SAME_AS) {
  for (const [old, kept] of Object.entries(map)) {
    if (st.answered[old] && !st.answered[kept]) st.answered[kept] = { ...st.answered[old] };
    const m = st.marks[old];
    if (m && (m.star || m.cstar) && !st.marks[kept]) st.marks[kept] = { star: !!m.star, flag: false, cstar: !!m.cstar, at: m.at || 0 };
  }
}

export function createProgress(storage, now = () => new Date()) {
  const listeners = new Set();
  let state = fresh();

  const raw = storage.read(SAVE_KEY);
  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw);
      if (!isObj(parsed) || typeof parsed.v !== 'number') throw new Error('shape');
      state = { ...fresh(), ...parsed };
      // Saves from before the checklist existed have no such keys; guard odd shapes too.
      if (!isObj(state.checklist)) state.checklist = {};
      if (!isObj(state.checklistBonus)) state.checklistBonus = {};
      if (!isObj(state.marks)) state.marks = {};
      if (!isObj(state.manualDone)) state.manualDone = {};
      if (!isObj(state.equipped)) state.equipped = {};
      if (!isObj(state.focus)) state.focus = { sessions: 0, minutes: 0, lastId: null };
      if (!isObj(state.tools)) state.tools = {};
      if (!isObj(state.player)) state.player = { name: '', at: 0, code: '' };
      if (typeof state.player.code !== 'string') state.player.code = '';
      if (!isObj(state.base)) state.base = {};
      if (!isObj(state.seasons)) state.seasons = {};
      if (!state.season) state.season = 'mid';
      if (startSeason(state, raw, storage, now().getTime())) storage.write(SAVE_KEY, JSON.stringify(state));
    } catch {
      storage.write(CORRUPT_KEY, raw);
      state = fresh();
    }
  }

  // A brand-new (or unreadable) save starts directly in the current season; an older save is migrated above.
  if (!state.season) state.season = SEASON;
  carryMerged(state);

  const api = {
    get state() { return state; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  const commit = () => {
    state.level = levelForXp(state.xp);
    storage.write(SAVE_KEY, JSON.stringify(state));
    listeners.forEach((fn) => fn(state));
  };
  const gain = (base) => {
    const mult = (state.boostUntil > now().getTime() || api.perks?.doubleXp) ? 2 : 1;
    const xp = base * mult;
    const tokens = Math.floor(xp / 3);
    state.xp += xp;
    state.tokens += tokens;
    return { xp, tokens };
  };

  api.recordAnswer = (qid, correct) => {
    const prev = state.answered[qid];
    if (prev && prev.correct) return { xp: 0, tokens: 0, first: false };
    state.answered[qid] = { correct: !!correct, at: now().getTime() };
    const g = correct ? gain(XP_ANSWER) : { xp: 0, tokens: 0 };
    commit();
    return { ...g, first: !!correct };
  };

  api.completeStage = (lectureId, stage, totalStages = 0) => {
    const lec = (state.lectures[lectureId] ||= { stagesDone: [], best: 0 });
    if (lec.stagesDone.includes(stage)) return 0;
    lec.stagesDone.push(stage);
    let base = XP_STAGE;
    if (totalStages && lec.stagesDone.length === totalStages) { base += XP_LECTURE; lec.done = true; }
    const g = gain(base);
    commit();
    return g.xp;
  };

  // Starts or continues the daily streak. A streak shield (if owned) covers exactly one missed day.
  api.touchDay = () => {
    const t = now();
    const today = dayKey(t);
    const s = state.streak;
    if (s.lastDay === today) return { shielded: false };
    const back = (n) => dayKey(new Date(t.getFullYear(), t.getMonth(), t.getDate() - n));
    let shielded = false;
    if (s.lastDay === back(1)) s.count += 1;
    else if (s.lastDay === back(2) && (state.inventory['streak-shield'] || 0) > 0) { state.inventory['streak-shield'] -= 1; s.count += 1; shielded = true; }
    else if (api.perks?.streakSafe && s.count > 0) s.count += 1;
    else { if (s.count > 1) s.prev = s.count; s.count = 1; }
    s.lastDay = today;
    commit();
    return { shielded };
  };

  api.equip = (slot, id) => { if (!slot) return false; if (id) state.equipped[slot] = id; else delete state.equipped[slot]; commit(); return true; };

  // Focus timer: one reward per finished session id, so reloading can never pay it twice.
  api.recordFocus = (minutes, sessionId, rate = 1.2) => {
    if (!(minutes > 0) || !sessionId || state.focus.lastId === sessionId) return { ok: false, xp: 0 };
    state.focus.lastId = sessionId;
    state.focus.sessions += 1;
    state.focus.minutes += Math.round(minutes);
    const g = gain(Math.round(minutes * rate));
    commit();
    return { ok: true, xp: g.xp, tokens: g.tokens };
  };

  // Study tools keep their own small records here so backups and restores carry them too.
  api.toolBucket = (bucket) => (isObj(state.tools[bucket]) ? state.tools[bucket] : {});
  api.toolPut = (bucket, key, fields, keep = 0) => {
    const b = (state.tools[bucket] = isObj(state.tools[bucket]) ? state.tools[bucket] : {});
    b[key] = { ...fields, at: now().getTime() };
    if (keep > 0) { const ks = Object.keys(b).sort((x, y) => b[y].at - b[x].at); for (const k of ks.slice(keep)) delete b[k]; }
    commit();
  };
  // One reward per id, so reopening a finished result can never pay twice.
  api.rewardOnce = (id, base) => {
    if (!id || !(base > 0) || api.toolBucket('paid')[id]) return { ok: false, xp: 0, tokens: 0 };
    api.toolPut('paid', id, { p: 1 }, 400);
    const g = gain(Math.round(base)); commit();
    return { ok: true, xp: g.xp, tokens: g.tokens };
  };

  api.spend = (n) => {
    if (!(n > 0) || state.tokens < n) return false;
    state.tokens -= n;
    commit();
    return true;
  };
  // Gift: set the token balance to an exact number (other progress is untouched).
  api.setTokens = (n) => { if (!Number.isFinite(n) || n < 0) return false; state.tokens = Math.floor(n); commit(); return true; };
  // Display name shown in titles and the header. Newest change wins when backups are merged.
  api.setName = (name) => { const n = String(name || '').trim().slice(0, 24); if (!n) return false; state.player = { ...state.player, name: n, at: now().getTime() }; commit(); return true; };
  // The stable code the. Kept in backups so it follows the person to another device.
  api.setCode = (c) => { const v = String(c || '').trim(); if (!/^[A-Za-z0-9_-]{4,64}$/.test(v)) return false; state.player = { ...state.player, code: v }; commit(); return true; };
  //
  api.addTokens = (n) => { if (!Number.isFinite(n)) return false; state.tokens = Math.max(0, state.tokens + Math.trunc(n)); commit(); return true; };
  api.addXp = (n) => { if (!Number.isFinite(n)) return false; state.xp = Math.max(0, state.xp + Math.trunc(n)); commit(); return true; };
  api.addItem = (id, n = 1) => { state.inventory[id] = (state.inventory[id] || 0) + n; commit(); };
  api.takeItem = (id) => {
    if ((state.inventory[id] || 0) < 1) return false;
    state.inventory[id] -= 1;
    commit();
    return true;
  };
  api.now = () => now();
  api.setBoost = (until) => { state.boostUntil = until; commit(); };
  api.addStreak = (n) => { if (!(n > 0)) return false; state.streak.count += Math.floor(n); state.streak.lastDay = state.streak.lastDay || dayKey(now()); commit(); return true; };
  // The streak protection can arrive just after the day check on startup; if today's check reset a streak, give it back.
  api.restoreStreak = () => { const s = state.streak; if (api.perks?.streakSafe && s.prev > 1 && s.count === 1 && s.lastDay === dayKey(now())) { s.count = s.prev + 1; s.prev = 0; commit(); return true; } return false; };
  api.unlock = (id) => {
    if (state.achievements.includes(id)) return false;
    state.achievements.push(id);
    commit();
    return true;
  };

  // Checklist: tick or untick one row. XP is paid once per row (ticking again never pays twice),
  // plus one-time bonuses when ctx.groupIds / ctx.allIds are all ticked.
  api.setChecked = (id, done, ctx = {}) => {
    const cur = state.checklist[id] || { done: false, at: 0, paid: false };
    const was = cur.done;
    cur.done = !!done;
    if (cur.done !== was) cur.at = now().getTime();
    state.checklist[id] = cur;
    const out = { xp: 0, tokens: 0, first: false, groupBonus: 0, allBonus: 0 };
    const add = (g) => { out.xp += g.xp; out.tokens += g.tokens; };
    if (cur.done && !cur.paid) { cur.paid = true; out.first = true; add(gain(ctx.xp ?? XP_CHECK)); }
    const every = (ids) => Array.isArray(ids) && ids.length > 0 && ids.every((i) => state.checklist[i]?.done);
    if (cur.done && ctx.groupId && !state.checklistBonus[ctx.groupId] && every(ctx.groupIds)) {
      state.checklistBonus[ctx.groupId] = true;
      const g = gain(XP_CHECK_GROUP); out.groupBonus = g.xp; add(g);
    }
    if (cur.done && !state.checklistBonus.all && every(ctx.allIds)) {
      state.checklistBonus.all = true;
      const g = gain(XP_CHECK_ALL); out.allBonus = g.xp; add(g);
    }
    commit();
    return out;
  };

  // Star / flag on a question. Marks never touch XP, tokens or answers.
  // "Count this topic as finished" by hand (e.g. most of its bank questions are unverified). No XP, no tokens,
  // and answers/stages are untouched. Kept with a timestamp so the latest choice wins when backups are merged.
  api.setTopicDone = (topicId, on) => {
    state.manualDone[topicId] = { on: !!on, at: now().getTime() };
    commit();
  };
  api.isTopicDone = (topicId) => !!state.manualDone[topicId]?.on;

  api.setMark = (qid, kind, on) => {
    if (kind !== 'star' && kind !== 'flag' && kind !== 'cstar') return false;
    const m = state.marks[qid] || { star: false, flag: false, cstar: false, at: 0 };
    if (m[kind] === !!on) return false;
    m[kind] = !!on; m.at = now().getTime();
    state.marks[qid] = m; // kept even when both are off, so the removal also wins when backups are merged
    commit();
    return true;
  };

  api.exportJSON = () => JSON.stringify(state);

  // Merge, never lower: max of numbers, union of sets.
  api.importJSON = (text, opts = {}) => {
    let inc;
    try { inc = JSON.parse(text); } catch { return { ok: false, error: 'not-json' }; }
    if (!isObj(inc) || typeof inc.v !== 'number') return { ok: false, error: 'bad-shape' };
    const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
    state.xp = Math.max(state.xp, num(inc.xp));
    state.tokens = Math.max(state.tokens, num(inc.tokens));
    state.boostUntil = Math.max(state.boostUntil, num(inc.boostUntil));
    if (isObj(inc.streak) && (inc.streak.lastDay || '') > (state.streak.lastDay || '')) state.streak = { count: num(inc.streak.count), lastDay: inc.streak.lastDay };
    else if (isObj(inc.streak) && inc.streak.lastDay === state.streak.lastDay) state.streak.count = Math.max(state.streak.count, num(inc.streak.count));
    if (isObj(inc.lectures)) for (const [id, l] of Object.entries(inc.lectures)) {
      const cur = (state.lectures[id] ||= { stagesDone: [], best: 0 });
      cur.stagesDone = [...new Set([...cur.stagesDone, ...(Array.isArray(l.stagesDone) ? l.stagesDone : [])])];
      cur.best = Math.max(cur.best, num(l.best));
      // A lecture finished on another device stays finished here (the checklist row follows this flag).
      if (l.done === true) cur.done = true;
    }
    if (isObj(inc.answered)) for (const [q, a] of Object.entries(inc.answered)) {
      const cur = state.answered[q];
      if (!cur || (!cur.correct && a && a.correct)) state.answered[q] = { correct: !!(a && a.correct), at: num(a && a.at) };
    }
    // Checklist: the most recent change wins for ticked/unticked; "paid" and bonuses never go back.
    if (isObj(inc.checklist)) for (const [id, c] of Object.entries(inc.checklist)) {
      if (!isObj(c)) continue;
      const cur = (state.checklist[id] ||= { done: false, at: 0, paid: false });
      if (num(c.at) > cur.at) { cur.done = !!c.done; cur.at = num(c.at); }
      cur.paid = cur.paid || !!c.paid;
    }
    // Marks: the question's most recent change wins (so un-starring on one device sticks after sync).
    if (isObj(inc.marks)) for (const [id, m] of Object.entries(inc.marks)) {
      if (!isObj(m) || !(num(m.at) > (state.marks[id]?.at || 0))) continue;
      state.marks[id] = { star: !!m.star, flag: !!m.flag, cstar: m.cstar === undefined ? !!state.marks[id]?.cstar : !!m.cstar, at: num(m.at) };
    }
    if (isObj(inc.manualDone)) for (const [id, m] of Object.entries(inc.manualDone)) {
      if (!isObj(m) || !(num(m.at) > (state.manualDone[id]?.at || 0))) continue;
      state.manualDone[id] = { on: !!m.on, at: num(m.at) };
    }
    if (isObj(inc.equipped)) for (const [k, v] of Object.entries(inc.equipped)) if (typeof v === 'string' && !state.equipped[k]) state.equipped[k] = v;
    if (isObj(inc.focus)) {
      state.focus.sessions = Math.max(state.focus.sessions, num(inc.focus.sessions));
      state.focus.minutes = Math.max(state.focus.minutes, num(inc.focus.minutes));
      if (!state.focus.lastId && typeof inc.focus.lastId === 'string') state.focus.lastId = inc.focus.lastId;
    }
    if (isObj(inc.tools)) for (const [bk, b] of Object.entries(inc.tools)) {
      if (!isObj(b)) continue;
      const mine = (state.tools[bk] = isObj(state.tools[bk]) ? state.tools[bk] : {});
      for (const [k, e] of Object.entries(b)) if (isObj(e) && num(e.at) > (mine[k]?.at || 0)) mine[k] = e;
    }
    if (isObj(inc.player) && typeof inc.player.name === 'string' && inc.player.name && num(inc.player.at) > (state.player.at || 0)) state.player = { ...state.player, name: inc.player.name.slice(0, 24), at: num(inc.player.at) };
    if (isObj(inc.player) && typeof inc.player.code === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(inc.player.code) && (opts.adoptCode || !state.player.code)) state.player = { ...state.player, code: inc.player.code };
    if (isObj(inc.checklistBonus)) for (const [k, v] of Object.entries(inc.checklistBonus)) if (v === true) state.checklistBonus[k] = true;
    // Achievements belong to a season. A backup from an older season goes to the profile archive and counts as already earned progress,
    // so restoring it can never reopen the new module as finished.
    const strs = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []);
    const keep = (season, list) => { const a = (state.seasons[season] ||= { achievements: [], at: now().getTime(), counts: {} }); a.achievements = [...new Set([...strs(a.achievements), ...strs(list)])]; };
    if (inc.season === SEASON) {
      state.achievements = [...new Set([...state.achievements, ...strs(inc.achievements)])];
      if (isObj(inc.base)) for (const [k, v] of Object.entries(inc.base)) state.base[k] = Math.max(num0(state.base[k]), num0(v));
    } else {
      keep(typeof inc.season === 'string' && inc.season ? inc.season : 'mid', inc.achievements);
      const c = seasonCounts(inc);
      for (const [k, v] of Object.entries(c)) state.base[k] = Math.max(num0(state.base[k]), v);
    }
    if (isObj(inc.seasons)) for (const [k, v] of Object.entries(inc.seasons)) if (isObj(v) && k !== SEASON && !['__proto__', 'constructor', 'prototype'].includes(k)) keep(k, v.achievements);
    if (isObj(inc.inventory)) for (const [k, n] of Object.entries(inc.inventory)) state.inventory[k] = Math.max(state.inventory[k] || 0, num(n));
    carryMerged(state);
    commit();
    return { ok: true };
  };

  return api;
}
