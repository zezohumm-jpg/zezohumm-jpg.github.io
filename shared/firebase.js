// Loads Firebase only when needed. Without a config the site is device-only and every caller falls back quietly.
export const firebaseConfig = null; // filled by tools/build.py from content/course.json (docs/CLOUD.md)

const VERSION = '12.19.0';
const load = (f) => (firebaseConfig ? import(`${CDN}/${f}`) : Promise.reject(new Error('no cloud')));
const CDN = `https://www.gstatic.com/firebasejs/${VERSION}`;
let appP, authP, dbP, tutorP;

export function getApp() {
  if (!firebaseConfig) return Promise.reject(new Error('no cloud'));
  return (appP ||= load('firebase-app.js').then((m) => m.initializeApp(firebaseConfig)));
}

// { sdk: وحدة firebase-auth الكاملة, auth: نسخة المصادقة }
export function getAuthApi() {
  return (authP ||= Promise.all([getApp(), load('firebase-auth.js')]).then(([app, sdk]) => ({ sdk, auth: sdk.getAuth(app) })));
}

// Firestore بذاكرة محلية دائمة (يعمل دون اتصال، ويدعم أكثر من تبويب).
export function getDbApi() {
  return (dbP ||= Promise.all([getApp(), load('firebase-firestore.js')]).then(([app, sdk]) => ({
    sdk,
    db: sdk.initializeFirestore(app, { localCache: sdk.persistentLocalCache({ tabManager: sdk.persistentMultipleTabManager() }) }),
  })));
}

// نموذج المساعد (Firebase AI Logic) خلف App Check. يُحمّل عند أول سؤال فقط.
export function getTutorApi(siteKey) {
  return (tutorP ||= Promise.all([getApp(), load('firebase-app-check.js'), load('firebase-ai.js')]).then(([app, check, sdk]) => {
    check.initializeAppCheck(app, { provider: new check.ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: false });
    return { sdk, ai: sdk.getAI(app, { backend: new sdk.GoogleAIBackend() }) };
  }).catch((e) => { tutorP = null; throw e; }));
}
