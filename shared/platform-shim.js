// يعيد للتطبيقات واجهة window.claude.use('user') و use('db') التي كانت تأتي من منصة الأرتيفاكت،
// لكن فوق Firebase: المستخدم = حساب الدخول، والأدمن = إيميل المالك الموثّق (القواعد في firestore.rules هي الحارس الحقيقي).
import { getAuth } from '/shared/auth.js';
import { getAuthApi, getDbApi } from '/shared/firebase.js';

export const ADMIN_EMAIL = '';
export const isAdminUser = (u) => !!u && !u.isAnonymous && u.emailVerified === true && String(u.email || '').toLowerCase() === ADMIN_EMAIL;

const ready = async () => {
  const a = await getAuth();
  await a.ensureGuest();
  const { auth } = await getAuthApi();
  return auth;
};
const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);

export async function makeUser() {
  const auth = await timeout(ready(), 10000);
  return {
    id: async () => (auth.currentUser && auth.currentUser.uid) || '',
    isOwner: async () => { try { await auth.currentUser.reload(); } catch { /* offline */ } return isAdminUser(auth.currentUser); },
  };
}

// غير الأدمن يقرأ سجله فقط، فأي grants/x تتحول لسجله هو. الأدمن يستعمل المعرّف كما هو (معرّفات الناس = uid).
export async function makeDb() {
  const auth = await timeout(ready(), 10000);
  const { sdk, db } = await getDbApi();
  const me = () => auth.currentUser;
  const admin = () => isAdminUser(me());
  const snap = (s) => ({ id: s.id, exists: s.exists(), data: () => s.data() });
  const grantsPath = (path) => { const m = /^grants\/([^/]+)$/.exec(path); if (!m) return null; return admin() ? m[1] : me().uid; };
  const dead = (path) => ({ get: () => Promise.reject(new Error('unsupported ' + path)), set: () => Promise.reject(new Error('unsupported ' + path)) });
  return {
    doc(path) {
      const id = grantsPath(path);
      if (!id) return dead(path);
      const ref = sdk.doc(db, 'grants', id);
      return {
        get: async () => snap(await sdk.getDoc(ref)),
        set: (data) => sdk.setDoc(ref, data),
        onSnapshot: (ok, err) => sdk.onSnapshot(ref, (s) => ok(snap(s)), err),
      };
    },
    collection(name) {
      return {
        // قائمة الناس للأدمن: كل من سجّل دخوله (users) مدموجاً مع صلاحياته (grants).
        get: async () => {
          if (name !== 'grants' || !admin()) return { docs: [] };
          const [u, g] = await Promise.all([sdk.getDocs(sdk.collection(db, 'users')), sdk.getDocs(sdk.collection(db, 'grants'))]);
          const map = new Map();
          u.forEach((d) => { const x = d.data() || {}; if (x.email || x.name) map.set(d.id, { label: [x.name, x.email].filter(Boolean).join(' · '), updatedAt: x.lastSeen || 0 }); });
          g.forEach((d) => { const x = d.data() || {}; const base = map.get(d.id) || {}; map.set(d.id, { ...base, ...x, label: x.label || base.label || '', updatedAt: Math.max(x.updatedAt || 0, base.updatedAt || 0) }); });
          return { docs: [...map].map(([id, data]) => ({ id, data: () => data })) };
        },
      };
    },
  };
}
