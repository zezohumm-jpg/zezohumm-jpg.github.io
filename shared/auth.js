// نقطة الدخول للتطبيقات: يحمّل Firebase بعد أول رسم ويجهّز الضيف، ثم يعيد واجهة الحساب.
import { getAuthApi } from './firebase.js';
import { createAuthCore } from './auth-core.js';

let corePromise;
export function getAuth() {
  return (corePromise ||= getAuthApi().then(({ sdk, auth }) => createAuthCore(sdk, auth)));
}

// ينتظر خمول المتصفح حتى لا يؤثر على سرعة الصفحة.
export function whenIdle(fn, timeout = 4000) {
  if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout }); else setTimeout(fn, 1500);
}

export async function startAuth(onUser) {
  const a = await getAuth();
  a.onChange(onUser);
  await a.ensureGuest();
  return a;
}
