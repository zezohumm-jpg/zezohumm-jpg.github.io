import { ACHIEVEMENTS, TIERS } from '../../data/achievements.js';

// Returns ids newly unlocked by this call. Order matters: the platinum one is last, so it can unlock in the same pass.
export function evaluateAchievements(progress) {
  const out = [];
  for (const a of ACHIEVEMENTS) {
    if (!progress.state.achievements.includes(a.id) && a.test(progress.state) && progress.unlock(a.id)) out.push(a.id);
  }
  return out;
}

// Progress toward one achievement as { cur, target } (null when it has no counter).
export function achievementProgress(a, state) {
  try { return typeof a.progress === 'function' ? a.progress(state) : null; } catch { return null; }
}

// Achievements grouped by tier, small to big, with a counter per tier: { tier, color, label_ar, items, have, total }.
export function groupByTier(state, list = ACHIEVEMENTS) {
  const have = new Set(state.achievements);
  return Object.entries(TIERS).sort((a, b) => a[1].order - b[1].order).map(([tier, t]) => {
    const items = list.filter((a) => a.tier === tier);
    return { tier, color: t.color, label_ar: t.label_ar, items, have: items.filter((a) => have.has(a.id)).length, total: items.length };
  }).filter((g) => g.total > 0);
}

// What the popup queue shows: at most `max` trophies, then one line for the rest (so old progress never floods the screen).
export function planAnnouncements(ids, max = 3) {
  const list = ids.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean);
  if (list.length <= max) return { show: list, more: 0 };
  return { show: list.slice(0, max - 1), more: list.length - (max - 1) };
}
