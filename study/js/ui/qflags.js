import { getAuthApi, getDbApi } from '/shared/firebase.js';
import { whenIdle } from '/shared/auth.js';
import { markedIds } from '../core/marks.js';
import { planSync, othersCount } from '../core/qflags-core.js';
import { loadReports, changeReport } from '../core/qflags-store.js';

// A question one learner flags is flagged for everyone. Counts live in Firestore (qflags/{app__question}); each learner's own
// report record (qflagusers/...) makes sure one person counts once and stays private. Best effort: with no network the question
// simply shows its local flag, and the next visit reconciles. Never touches progress.
const APP = 'study';
const counts = new Map();
let mine = new Set();
let uid = null; let loaded = false; let busy = false; let again = false;
const subs = new Set();
const notify = () => subs.forEach((f) => { try { f(); } catch { /* a listener must not break the others */ } });

export const reportsByOthers = (qid) => othersCount(counts.get(qid), mine.has(qid));
export const onReports = (fn) => { subs.add(fn); return () => subs.delete(fn); };

async function load(sdk, db) {
  counts.clear(); mine = new Set();
  if (!uid) { notify(); return; }
  const r = await loadReports(sdk, db, uid, APP);
  r.counts.forEach((n, q) => counts.set(q, n)); mine = r.mine;
  loaded = true; notify();
}

async function change(sdk, db, q, add) {
  await changeReport(sdk, db, uid, APP, q, add);
  if (add) { mine.add(q); counts.set(q, (counts.get(q) || 0) + 1); } else { mine.delete(q); counts.set(q, Math.max(0, (counts.get(q) || 1) - 1)); }
}

export function startQFlags(progress) {
  let api = null;
  const sync = async () => {
    if (!loaded || !uid || !api) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const st = progress.state;
      const { add, remove } = planSync({ local: new Set(markedIds(st, 'flag')), touched: new Set(Object.keys(st.marks || {})), mine });
      for (const q of add.slice(0, 200)) { try { await change(api.sdk, api.db, q, true); } catch { /* offline or refused: retry next time */ } }
      for (const q of remove.slice(0, 200)) { try { await change(api.sdk, api.db, q, false); } catch { /* retry next time */ } }
      if (add.length || remove.length) notify();
    } finally { busy = false; if (again) { again = false; setTimeout(sync, 300); } }
  };
  whenIdle(async () => {
    try {
      const { sdk: A, auth } = await getAuthApi();
      api = await getDbApi();
      const setUser = async (u) => { const next = u ? u.uid : null; if (next === uid && loaded) return; uid = next; loaded = false; try { await load(api.sdk, api.db); await sync(); } catch { /* no shared reports this time */ } };
      A.onAuthStateChanged(auth, setUser);
      progress.subscribe(() => { setTimeout(sync, 800); });
    } catch { /* the site works without shared reports */ }
  }, 6000);
}

// Test / preview hook: show given counts without Firestore (used by the browser checks).
export function seedReports(map, myIds = []) { counts.clear(); map.forEach((n, q) => counts.set(q, n)); mine = new Set(myIds); notify(); }
