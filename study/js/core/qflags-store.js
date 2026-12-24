// Firestore side of the shared question reports, written against an injected SDK so the emulator tests run the real code.
import { flagDocId, userDocId } from './qflags-core.js';

// -> { counts: Map(question -> reports), mine: Set(question) }
export async function loadReports(sdk, db, uid, app) {
  const counts = new Map(); const mine = new Set();
  const all = await sdk.getDocs(sdk.query(sdk.collection(db, 'qflags'), sdk.where('app', '==', app)));
  all.forEach((d) => { const x = d.data(); if (x && typeof x.n === 'number' && x.n > 0) counts.set(x.q, x.n); });
  const own = await sdk.getDocs(sdk.query(sdk.collection(db, 'qflagusers'), sdk.where('uid', '==', uid), sdk.where('app', '==', app)));
  own.forEach((d) => { const x = d.data(); if (x && x.q) mine.add(x.q); });
  return { counts, mine };
}

// One report added or taken back, counter and the learner's own record in a single transaction (the rules require both).
export async function changeReport(sdk, db, uid, app, q, add, at = Date.now()) {
  const fref = sdk.doc(db, 'qflags', flagDocId(app, q));
  const uref = sdk.doc(db, 'qflagusers', userDocId(uid, app, q));
  await sdk.runTransaction(db, async (tx) => {
    const s = await tx.get(fref);
    const n = s.exists() ? (s.data().n || 0) : 0;
    if (add) {
      tx.set(uref, { uid, app, q, at });
      if (s.exists()) tx.update(fref, { n: n + 1, at, app, q }); else tx.set(fref, { n: 1, at, app, q });
    } else {
      tx.delete(uref);
      if (s.exists() && n > 0) tx.update(fref, { n: n - 1, at, app, q });
    }
  });
}
