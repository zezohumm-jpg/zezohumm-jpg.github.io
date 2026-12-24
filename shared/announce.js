// إعلان من المالك لكل من يفتح الموقع + وضع الصيانة. يقرأ مستنداً واحداً (config/site) بعد أول رسم ويخزّنه 5 دقائق لتوفير القراءات.
// الأدمن لا تُقفل عليه الصفحة أبداً. أي خطأ في القراءة يعني: لا إعلان ولا قفل (الموقع يكمل عادي).
import { getAuthApi, getDbApi } from '/shared/firebase.js';
import { whenIdle } from '/shared/auth.js';

const ADMIN_EMAIL = '';
const KEY = 'site:config', SEEN = 'site:ann-seen';
const TTL = 5 * 60 * 1000;
const el = (tag, css, text) => { const n = document.createElement(tag); if (css) n.style.cssText = css; if (text != null) n.textContent = text; return n; };

function banner(a) {
  try { if (localStorage.getItem(SEEN) === a.id) return; } catch { /* ok */ }
  const colors = { info: ['#243a6b', '#cfe0ff'], warn: ['#6b4a12', '#ffe9b8'], success: ['#1c5a3d', '#c9f5de'] };
  const [bg, fg] = colors[a.level] || colors.info;
  const bar = el('div', `position:fixed;inset:auto 0 0 0;z-index:99999;display:flex;gap:10px;align-items:center;justify-content:space-between;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:${bg};color:${fg};font:600 15px/1.5 system-ui,Tahoma,sans-serif;box-shadow:0 -6px 24px rgba(0,0,0,.35);direction:rtl`);
  bar.setAttribute('role', 'status');
  const t = el('span', 'flex:1', a.text);
  const x = el('button', `background:transparent;border:1px solid ${fg};color:${fg};border-radius:10px;padding:6px 12px;font:inherit;cursor:pointer`, 'تمام');
  x.onclick = () => { try { localStorage.setItem(SEEN, a.id); } catch { /* ok */ } bar.remove(); };
  bar.append(t, x); document.body.append(bar);
}

function maintenance(msg) {
  const o = el('div', 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;background:#17102e;color:#f4f0ff;font:600 18px/1.8 system-ui,Tahoma,sans-serif;direction:rtl');
  const box = el('div', 'max-width:420px');
  box.append(el('div', 'font-size:56px', '🛠️'), el('div', 'font-size:22px;margin:8px 0', 'الموقع تحت الصيانة'), el('div', 'font-weight:400;color:#c9bff0', msg || 'نرجع لك بعد قليل. تقدمك محفوظ ولا شيء ضاع.'));
  o.append(box); document.body.append(o);
}

function apply(cfg, user) {
  if (!cfg) return;
  const isAdmin = !!user && !user.isAnonymous && user.emailVerified && String(user.email || '').toLowerCase() === ADMIN_EMAIL;
  if (cfg.maintenance && cfg.maintenance.on && !isAdmin) { maintenance(cfg.maintenance.msg); return; }
  const a = cfg.announce;
  if (a && a.active && a.text && a.id) banner(a);
}

async function run() {
  try {
    const { sdk: A, auth } = await getAuthApi();
    if (typeof auth.authStateReady === 'function') await auth.authStateReady();
    let user = auth.currentUser;
    // ضيف جديد: تسجيله يتم بعد أول رسم، ننتظره قليلاً.
    if (!user) user = await new Promise((res) => { const off = A.onAuthStateChanged(auth, (u) => { if (u) { off(); res(u); } }); setTimeout(() => { off(); res(null); }, 15000); });
    let cfg = null;
    try { const c = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.at < TTL) cfg = c.cfg; } catch { /* ok */ }
    if (!cfg && user) {
      const { sdk, db } = await getDbApi();
      const s = await sdk.getDoc(sdk.doc(db, 'config', 'site'));
      cfg = s.exists() ? s.data() : {};
      try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), cfg })); } catch { /* ok */ }
    }
    apply(cfg, user);
  } catch { /* لا إعلان */ }
}
whenIdle(run, 6000);
