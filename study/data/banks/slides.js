import { MOCKMID_SLIDES } from './mockmid.js';
// Closest source slides for bank questions. Matched automatically by comparing each question and its
// answer with the text of the lecture slides (own lecture first), so these are the closest slides,
// not a guarantee. Questions with no slide here either have no lecture slides yet or no confident match.
export const BANK_SLIDES = {};
Object.assign(BANK_SLIDES, MOCKMID_SLIDES);
