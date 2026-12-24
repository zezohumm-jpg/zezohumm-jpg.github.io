// فحص المزامنة من القائمة الرئيسية: يعرض تقدم كل تطبيق على هذا الجهاز وفي السحابة، ويدمجهما الآن (اتحاد بدون أي فقدان).
// يستعمل نفس createSync الذي تستعمله التطبيقات، على نسخة في الذاكرة، ثم يكتب النتيجة المدموجة في تقدم هذا الجهاز.
import { getDbApi } from '/shared/firebase.js';
import { createSync, isEmptySave } from '/shared/sync-core.js';

export const PANEL_APPS = [['study', 'MORPH | Study Space'], ['ospe', 'الأوسبي']];
const engineOf = (app) => (app === 'ospe' ? 'study' : app);

export function digest(json) {
  try {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    if (!s) return null;
    const lec = Object.values(s.lectures || {});
    return {
      xp: s.xp | 0,
      answered: Object.keys(s.answered || {}).length,
      lecturesDone: lec.filter((l) => l && l.done).length,
      ticks: Object.values(s.manualDone || {}).filter((m) => m && m.on).length + Object.values(s.checklist || {}).filter((c) => c && c.done).length,
    };
  } catch { return null; }
}
export const fmt = (d) => (d ? `XP ${d.xp} · أسئلة ${d.answered} · محاضرات ${d.lecturesDone} · علامات ${d.ticks}` : 'لا يوجد');

export async function syncAllNow(user, onRow = () => {}) {
  const { sdk, db } = await getDbApi();
  const out = [];
  for (const [app, label] of PANEL_APPS) {
    const row = { app, label };
    try {
      const key = `${app}:mq_save_v1`;
      const localRaw = localStorage.getItem(key);
      row.local = digest(localRaw);
      const snap = await sdk.getDoc(sdk.doc(db, 'users', user.uid, 'progress', app));
      row.cloud = snap.exists() ? digest(snap.data().save) : null;
      const [{ createProgress }, { createStorage }] = await Promise.all([import(`/${engineOf(app)}/js/core/progress.js`), import(`/${engineOf(app)}/js/core/storage.js`)]);
      const m = new Map(); if (localRaw) m.set('mq_save_v1', localRaw);
      const progress = createProgress(createStorage({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)) }));
      const sync = createSync({ sdk, db, uid: user.uid, appId: app, progress, debounceMs: 0 });
      await sync.start(); await sync.flush(); sync.stop();
      const merged = progress.exportJSON();
      if (!isEmptySave(merged) && merged !== localRaw) localStorage.setItem(key, merged);
      row.after = digest(merged);
      row.ok = true;
    } catch (e) { row.ok = false; row.error = String((e && e.code) || (e && e.message) || e); }
    out.push(row); onRow(row);
  }
  return out;
}
