import { createStorage } from '../core/storage.js';
import { createProgress } from '../core/progress.js';
import { REGISTRY } from '../../data/registry.js';
import { isStandaloneTopic } from '../../data/topics.js';
import { IS_OSPE } from '../core/appmode.js';

// localStorage may be missing or throw (sandboxed frames): fall back to memory.
function pickBackend() {
  try { const k = '__mq_probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch { /* fall through */ }
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)) };
}

export const storage = createStorage(pickBackend());
export const progress = createProgress(storage);

const SETTINGS_KEY = 'mq_settings_v1';
export function loadSettings() {
  try { return JSON.parse(storage.read(SETTINGS_KEY)) || {}; } catch { return {}; }
}
export function saveSettings(s) { storage.write(SETTINGS_KEY, JSON.stringify(s)); }

import { ensureSlides } from './viewer.js';
import { withAutoInfo } from '../core/autoinfo.js';
import { loadEn } from './lang.js';
const cache = new Map();
// Slide pictures (packs of several MB per lecture) load only where pictures are shown: the lecture page itself
// (getLecture default) or on demand (openViewer, cards). List pages ask for { slides: false } so they open at once.
const pending = new Map();
export async function getLecture(id, { slides = true } = {}) {
  if (!cache.has(id)) {
    if (!pending.has(id)) pending.set(id, loadLecture(id).finally(() => pending.delete(id)));
    const lec = await pending.get(id);
    if (!lec) return null;
  }
  if (slides) await ensureSlides(id);
  return cache.get(id);
}
async function loadLecture(id) {
  if (cache.has(id)) return cache.get(id);
  const entry = REGISTRY.find((l) => l.id === id && l.ready);
  if (!entry) return null;
  const lec = (await entry.load()).default;
  // Question ids repeat across some lectures (e.g. fungal-pathology / fungal-pathogenesis): stamp the
  // per-lecture layers (English text, per-option why) are looked up in the right file.
  for (const q of [...(lec.stages || []).flatMap((st) => st.check || []), ...(lec.questionPool || [])]) if (q && !q.lec) q.lec = id;
  if (!lec.mn) { try { lec.mn = (await import('../../data/mnemonics/packs.js')).PACKS[id]; } catch (e) { /* mnemonics are optional */ } }
  if (!lec.autoInfo) { const en = await loadEn(id).catch(() => null); withAutoInfo(lec, en && en.blocks); lec.autoInfo = true; }
  cache.set(id, lec);
  return lec;
}
// Lectures of the normal study path: the OSPE section (its own world) is left out of today, planner, mock exam, review and home progress.
export async function getStudyLectures() { return getAllReady(); }
// Two parallel apps: MORPH | Study Space (theory) never sees OSPE stations and /ospe/ sees only them: separate content, questions and progress.
export const inThisApp = (topic) => !!isStandaloneTopic(topic) === IS_OSPE;
export async function getAllReady() {
  // In parallel and without slide packs: this feeds home, review, starred, mistakes, today and the planner.
  return Promise.all(REGISTRY.filter((l) => l.ready && inThisApp(l.topic)).map((l) => getLecture(l.id, { slides: false })));
}

// The question bank is large, so it loads only when a practice screen needs it.
let bankPromise = null;
export const loadBank = () => (bankPromise ||= Promise.all([import('../../data/bank.js'), import('../../data/banks/mockmid.js')]).then(([b, m]) => [...b.BANK, ...m.MOCKMID].filter((r) => inThisApp(r.t))));
export async function bankFor(topic) { return (await loadBank()).filter((r) => r.t === topic); }
