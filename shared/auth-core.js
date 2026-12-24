// منطق تسجيل الدخول: الضيف (مجهول) أولاً، ثم الترقية إلى Google أو إيميل بـ linkWithCredential بدون فقدان تقدمه.
// يأخذ وحدة SDK ونسخة auth كمعاملات حتى يُختبر بدون شبكة.
const MSG = {
  'auth/popup-closed-by-user': 'أُغلقت نافذة الدخول قبل ما تكتمل',
  'auth/cancelled-popup-request': 'أُغلقت نافذة الدخول قبل ما تكتمل',
  'auth/popup-blocked': 'المتصفح منع نافذة الدخول، اسمح بالنوافذ المنبثقة وأعد المحاولة',
  'auth/unauthorized-domain': 'هذا النطاق غير مضاف في Firebase (Authorized domains)',
  'auth/email-already-in-use': 'هذا الإيميل مسجّل من قبل، اضغط دخول',
  'auth/weak-password': 'كلمة المرور ضعيفة، استخدم 6 أحرف على الأقل',
  'auth/invalid-credential': 'الإيميل أو كلمة المرور غير صحيحة',
  'auth/wrong-password': 'الإيميل أو كلمة المرور غير صحيحة',
  'auth/user-not-found': 'الإيميل أو كلمة المرور غير صحيحة',
  'auth/invalid-email': 'الإيميل غير صالح',
  'auth/missing-password': 'اكتب كلمة المرور',
  'auth/network-request-failed': 'ما في اتصال بالإنترنت',
  'auth/too-many-requests': 'محاولات كثيرة، انتظر شوي وأعد المحاولة',
  'auth/operation-not-allowed': 'هذه الطريقة غير مفعّلة في Firebase بعد',
  'auth/admin-restricted-operation': 'الدخول كضيف غير مفعّل في Firebase بعد',
};
export const messageFor = (e) => MSG[e && e.code] || `تعذر تنفيذ العملية (${(e && e.code) || 'unknown'})`;
const fail = (e) => ({ ok: false, code: (e && e.code) || 'unknown', message: messageFor(e) });

export function createAuthCore(sdk, auth) {
  const isGuest = () => !auth.currentUser || auth.currentUser.isAnonymous;

  async function ensureGuest() {
    // لازم ننتظر استعادة الجلسة المحفوظة؛ وإلا يبان currentUser فارغاً فنسجّل ضيفاً جديداً فوق حساب جوجل عند كل تحديث للصفحة.
    try { if (typeof auth.authStateReady === 'function') await auth.authStateReady(); } catch { /* نكمل */ }
    if (auth.currentUser) return { ok: true, user: auth.currentUser };
    try { return { ok: true, user: (await sdk.signInAnonymously(auth)).user }; } catch (e) { return fail(e); }
  }

  // switched=true يعني أن المستخدم انتقل إلى حساب موجود (تقدم الضيف المحلي يُدمج في السحابة بدون حذف شيء).
  async function google() {
    const provider = new sdk.GoogleAuthProvider();
    try {
      if (auth.currentUser && auth.currentUser.isAnonymous) {
        try { return { ok: true, switched: false, user: (await sdk.linkWithPopup(auth.currentUser, provider)).user }; } catch (e) {
          if (e && e.code === 'auth/credential-already-in-use') {
            const cred = sdk.GoogleAuthProvider.credentialFromError(e);
            if (cred) return { ok: true, switched: true, user: (await sdk.signInWithCredential(auth, cred)).user };
          }
          throw e;
        }
      }
      return { ok: true, switched: false, user: (await sdk.signInWithPopup(auth, provider)).user };
    } catch (e) { return fail(e); }
  }

  async function emailSignUp(email, password) {
    try {
      if (auth.currentUser && auth.currentUser.isAnonymous) {
        const cred = sdk.EmailAuthProvider.credential(email, password);
        return { ok: true, switched: false, user: (await sdk.linkWithCredential(auth.currentUser, cred)).user };
      }
      return { ok: true, switched: false, user: (await sdk.createUserWithEmailAndPassword(auth, email, password)).user };
    } catch (e) { return fail(e); }
  }

  async function emailSignIn(email, password) {
    try {
      const wasGuest = isGuest();
      const user = (await sdk.signInWithEmailAndPassword(auth, email, password)).user;
      return { ok: true, switched: wasGuest, user };
    } catch (e) { return fail(e); }
  }

  async function reset(email) {
    try { await sdk.sendPasswordResetEmail(auth, email); return { ok: true }; } catch (e) { return fail(e); }
  }

  // الخروج لا يحذف تقدمك المحلي أبداً.
  async function logout() {
    try { await sdk.signOut(auth); return { ok: true }; } catch (e) { return fail(e); }
  }

  const onChange = (fn) => sdk.onAuthStateChanged(auth, fn);
  const describe = (user) => (!user ? { kind: 'none', label: 'غير متصل' } : user.isAnonymous ? { kind: 'guest', label: 'ضيف' } : { kind: 'account', label: user.email || user.displayName || 'حساب' });

  const current = () => auth.currentUser;
  return { current, ensureGuest, google, emailSignUp, emailSignIn, reset, logout, onChange, describe, isGuest };
}
