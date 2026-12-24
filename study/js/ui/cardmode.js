import { cleanCardMode } from '../core/marks.js';
// How the flashcards screen treats stars. Saved on this device only; never touches progress.
const KEY = 'mq_cardmode_v1';
export const getCardMode = () => { try { return cleanCardMode(localStorage.getItem(KEY)); } catch { return 'split'; } };
export const setCardMode = (m) => { try { localStorage.setItem(KEY, cleanCardMode(m)); } catch { /* storage unavailable: stays split */ } };
