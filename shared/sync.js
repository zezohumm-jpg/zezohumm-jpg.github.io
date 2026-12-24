// تشغيل المزامنة داخل كل تطبيق: ينتظر أول رسم، يجهّز الضيف، ثم يزامن تقدم هذا التطبيق مع حساب المستخدم.
import { startAuth, whenIdle } from '/shared/auth.js';
import { getDbApi } from '/shared/firebase.js';
import { APP_IDS, createSync } from '/shared/sync-core.js';

const appId = location.pathname.split('/')[1];

// ملخص صغير يقرؤه الأدمن في لوحة التحكم دون تحميل التقدم كاملاً. لا يحتوي محتوى المذاكرة، أرقام فقط.
export function summarize(json) {
  try {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    const ans = Object.values((s && s.answered) || {});
    return { xp: s.xp | 0, level: s.level | 0, tokens: s.tokens | 0, streak: (s.streak && s.streak.count) | 0, answered: ans.length, correct: ans.filter((a) => a && a.correct).length, lectures: Object.keys(s.lectures || {}).length, ach: (s.achievements || []).length, at: Date.now() };
  } catch { return null; }
}
const STAT_EVERY = 5 * 60 * 1000;
async function writeProfile(sdk, db, user, progress) {
  const ref = sdk.doc(db, 'users', user.uid);
  const now = Date.now();
  const base = { name: user.displayName || '', email: user.email || '', lastSeen: now, updatedAt: now };
  try {
    const cur = await sdk.getDoc(ref);
    if (!cur.exists() || !cur.data().firstSeen) base.firstSeen = now;
  } catch { /* نكمل بدونها */ }
  const put = () => { const st = summarize(progress.exportJSON()); const d = { ...base, lastSeen: Date.now(), updatedAt: Date.now() }; if (st) d.stats = { [appId]: st }; return sdk.setDoc(ref, d, { merge: true }).catch(() => {}); };
  await put(); delete base.firstSeen;
  setInterval(() => { if (!document.hidden) put(); }, STAT_EVERY);
}
export const syncState = { status: 'local', uid: null };
const setStatus = (s) => { syncState.status = s; document.documentElement.setAttribute('data-sync', s); document.dispatchEvent(new CustomEvent('mq:sync-status', { detail: s })); };

if (APP_IDS.includes(appId)) {
  whenIdle(async () => {
    try {
      const { progress } = await import(`/${appId === 'ospe' ? 'study' : appId}/js/ui/state.js`);
      const { sdk, db } = await getDbApi();
      let cur = null;
      await startAuth((user) => {
        if (!user || (cur && cur.uid === user.uid)) return;
        if (cur) cur.sync.stop();
        const sync = createSync({ sdk, db, uid: user.uid, appId, progress, onStatus: setStatus });
        cur = { uid: user.uid, sync };
        syncState.uid = user.uid;
        // سجل المستخدم المسجّل (يظهر للأدمن). الضيوف المجهولون لا يُسجَّلون.
        if (!user.isAnonymous) writeProfile(sdk, db, user, progress);
        sync.start();
      });
    } catch { setStatus('local'); }
  }, 5000);
}
