import { EN_LOADERS } from '../../data/en/index.js';
// Two independent choices, remembered on this device: explanation language and question language.
const KEY = 'mq_lang_v1';
// Default language: en. Choices saved before the rule are reset once (DEF_KEY).
const D = 'en'; const DEF_KEY = 'mq_lang_default_v2';
let st = { explain: D, quiz: D };
try {
  if (localStorage.getItem(DEF_KEY) !== D) { localStorage.setItem(KEY, JSON.stringify(st)); localStorage.setItem(DEF_KEY, D); }
  const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v) st = { explain: v.explain === 'ar' || v.explain === 'en' ? v.explain : D, quiz: v.quiz === 'ar' || v.quiz === 'en' ? v.quiz : D };
} catch { /* storage unavailable */ }
export const getLang = (k) => st[k];
export function setLang(k, v) { st = { ...st, [k]: v === 'en' ? 'en' : 'ar' }; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* ignore */ } }

const cache = {}; const QEN = {}; const MODEL = {};
export const enFor = (lecId) => cache[lecId] || null;
// lecId (when known) picks the question's own lecture file: some ids repeat across lectures.
export const qEn = (qid, lecId) => (lecId && cache[lecId] ? (cache[lecId].q || {})[qid] || null : QEN[qid] || null);
export function loadEn(lecId) {
  if (cache[lecId] || !EN_LOADERS[lecId]) return Promise.resolve(cache[lecId] || null);
  return EN_LOADERS[lecId]().then((m) => { cache[lecId] = m.default; Object.assign(QEN, m.default.q || {}); return m.default; }).catch(() => null);
}
export const loadAllEn = () => Promise.all(Object.keys(EN_LOADERS).map(loadEn));
export const hasEnQuestions = () => Object.keys(EN_LOADERS).length > 0;
