// طبقة المزامنة: يدمج تقدم التطبيق مع نسخة Firestore بدون أي فقدان.
// القواعد: لا نكتب فوق تقدم غير فارغ بتقدم فارغ. الدمج دائماً بالأخذ بالأكبر أو الاتحاد (progress.importJSON).
// نسخة احتياطية قبل أي دمج يغيّر شيئاً. الكتابة بعد 2 ثانية من آخر تغيير (debounce).
export const APP_IDS = ['study', 'ospe'];
export const MAX_BACKUPS = 10;

export function isEmptySave(json) {
  try {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    const n = (o) => (o && typeof o === 'object' ? Object.keys(o).length : 0);
    return !s || (!s.xp && !s.tokens && !n(s.answered) && !n(s.lectures) && !(s.achievements && s.achievements.length) && !n(s.inventory) && !(s.streak && s.streak.count) && !n(s.marks) && !n(s.checklist));
  } catch { return false; }
}

export function createSync({ sdk, db, uid, appId, progress, now = () => Date.now(), debounceMs = 2000, onStatus = () => {}, setTimer = setTimeout, clearTimer = clearTimeout }) {
  if (!APP_IDS.includes(appId)) throw new Error('unknown app ' + appId);
  const ref = sdk.doc(db, 'users', uid, 'progress', appId);
  let lastWritten = null, remoteJson = null, rev = 0, timer = null, unsubSnap = null, unsubProg = null, stopped = false, started = false;

  async function backup(json, reason) {
    try {
      const at = now();
      await sdk.setDoc(sdk.doc(db, 'users', uid, 'backups', `${appId}_${at}`), { appId, at, save: json, reason });
      const all = await sdk.getDocs(sdk.query(sdk.collection(db, 'users', uid, 'backups'), sdk.where('appId', '==', appId)));
      const rows = all.docs.map((d) => ({ id: d.id, at: d.data().at || 0 })).sort((a, b) => b.at - a.at);
      await Promise.all(rows.slice(MAX_BACKUPS).map((r) => sdk.deleteDoc(sdk.doc(db, 'users', uid, 'backups', r.id))));
    } catch { /* النسخة الاحتياطية المحلية موجودة؛ لا نوقف المزامنة */ }
  }

  function flush() {
    clearTimer(timer); timer = null;
    if (stopped) return Promise.resolve();
    const json = progress.exportJSON();
    const skip = () => { onStatus('synced'); return Promise.resolve(); };
    if (json === lastWritten || json === remoteJson) return skip();
    // حماية صريحة: لا نكتب تقدماً فارغاً فوق تقدم غير فارغ.
    if (isEmptySave(json) && remoteJson && !isEmptySave(remoteJson)) return skip();
    if (isEmptySave(json) && !remoteJson) return skip();
    lastWritten = json;
    onStatus('syncing');
    return sdk.setDoc(ref, { save: json, updatedAt: now(), rev: rev + 1 }).then(
      () => { rev += 1; remoteJson = json; onStatus('synced'); },
      (e) => { lastWritten = null; onStatus(e && e.code === 'permission-denied' ? 'error' : 'offline'); },
    );
  }
  const schedule = () => { clearTimer(timer); timer = setTimer(flush, debounceMs); };

  function take(data) {
    if (!data || typeof data.save !== 'string') return;
    remoteJson = data.save;
    if (typeof data.rev === 'number') rev = Math.max(rev, data.rev);
    progress.importJSON(data.save);
  }

  async function start() {
    if (started) return; started = true;
    onStatus('syncing');
    let snap = null;
    try { snap = await sdk.getDoc(ref); } catch { onStatus('offline'); }
    const local0 = progress.exportJSON();
    if (snap && snap.exists()) {
      const remote = snap.data();
      if (typeof remote.save === 'string' && remote.save !== local0 && !isEmptySave(local0)) await backup(local0, 'pre-merge');
      take(remote);
    }
    await flush();
    unsubProg = progress.subscribe(schedule);
    unsubSnap = sdk.onSnapshot(ref, (s) => {
      if (stopped || s.metadata.hasPendingWrites || !s.exists()) return;
      const d = s.data();
      if (d.save === remoteJson || d.save === lastWritten) return;
      take(d);
    }, () => onStatus('offline'));
  }

  function stop() { stopped = true; clearTimer(timer); if (unsubSnap) unsubSnap(); if (unsubProg) unsubProg(); }
  return { start, stop, flush, backup };
}
