// Site focus tags (bank / practice / likely) for MORPH | Study Space. Logic in shared/qhits-core.js. NOT doctor tags.
// Bank pages come from the slide numbers written in BANK_WHY ("سلايد N و M"); rows without them are matched by shared words.
import { BANK } from '../../data/bank.js';
import { BANK_WHY } from '../../data/banks/notes.js';
import { doctorTags } from './doctor.js';
import { computeHits, questionStars } from '../../../shared/qhits-core.js';

export const pagesOf = (r) => {
  const m = ((BANK_WHY[r.id] || [])[0] || '').match(/سلايد\s*([\d\s،,و]+)/);
  return m ? (m[1].match(/\d+/g) || []).map(Number) : [];
};
const cache = new Map();
export function blockHits(lec) {
  if (!cache.has(lec.id)) cache.set(lec.id, computeHits(lec, BANK.filter((r) => r.t === lec.id).map((r) => ({ ...r, pages: pagesOf(r) })), (n, i) => doctorTags(lec.id, n, i)));
  return cache.get(lec.id);
}
export const hitFor = (lec, n, i) => blockHits(lec)[`${n}.${i}`] || null;

// Expected-question stars of every question of a lecture (lecture checks, pool, bank rows). Built ahead into data/qstars.js by tools/build-qstars.mjs.
export const lectureStars = (lec) => questionStars(lec, BANK.filter((r) => r.t === lec.id).map((r) => ({ ...r, pages: pagesOf(r) })), (n, i) => doctorTags(lec.id, n, i));
