// واجهة الحساب في القائمة الرئيسية: ضيف ← Google أو إيميل. تُحمَّل بعد اكتمال الصفحة.
import { whenIdle, startAuth, getAuth } from '/shared/auth.js';

const $ = (id) => document.getElementById(id);
const { firebaseConfig } = await import('/shared/firebase.js');
const box = $('account');
if (box && !firebaseConfig) box.innerHTML = '<div>تقدمك محفوظ على هذا الجهاز. لنقله: الإعدادات ثم نسخة احتياطية.</div>';
else if (box) {
  const status = $('acc-status'), msg = $('acc-msg'), dlg = $('acc-dialog');
  const say = (t, bad) => { msg.textContent = t || ''; msg.className = bad ? 'bad' : ''; };
  const render = (user) => {
    const kind = !user ? 'none' : user.isAnonymous ? 'guest' : 'account';
    status.textContent = kind === 'account' ? `مسجّل: ${user.email || user.displayName || 'حساب'}` : kind === 'guest' ? 'ضيف (تقدمك محفوظ على هذا الجهاز)' : 'جارٍ التحقق...';
    $('acc-google').hidden = $('acc-email').hidden = kind === 'account';
    $('acc-out').hidden = kind !== 'account';
    $('acc-sync').hidden = kind !== 'account';
    box.dataset.uid = user ? user.uid : '';
  };
  const done = (r, okText) => {
    if (!r.ok) return say(r.message, true);
    say(okText);
    document.dispatchEvent(new CustomEvent('mq:account-changed', { detail: { switched: !!r.switched, uid: r.user && r.user.uid } }));
  };

  whenIdle(async () => {
    try {
      const a = await startAuth(render);
      const g = await a.ensureGuest();
      if (!g.ok) say(g.message);
      $('acc-google').onclick = async () => { say('...'); done(await a.google(), 'تم تسجيل الدخول'); };
      $('acc-email').onclick = () => { say(''); $('acc-form-msg').textContent = ''; dlg.showModal(); };
      $('acc-out').onclick = async () => { const r = await a.logout(); if (r.ok) await a.ensureGuest(); done(r, 'تم الخروج، تقدمك على الجهاز باقي'); };
      $('acc-sync').onclick = async () => {
        const user = a.current();
        const o = $('acc-sync-out'); o.textContent = '';
        if (!user || user.isAnonymous) { say('سجّل دخول بحسابك أولاً', true); return; }
        say('جارٍ المزامنة...');
        const { syncAllNow, fmt } = await import('/shared/sync-panel.js');
        const line = (r) => { const d = document.createElement('div'); d.textContent = r.ok ? `${r.label}: الجهاز [${fmt(r.local)}] السحابة [${fmt(r.cloud)}] بعد الدمج [${fmt(r.after)}]` : `${r.label}: فشل (${r.error})`; o.appendChild(d); };
        const head = document.createElement('div'); head.textContent = `الحساب: ${user.email || ''} (رمز ${String(user.uid).slice(-4)})`; o.appendChild(head);
        const rows = await syncAllNow(user, line);
        say(rows.every((r) => r.ok) ? 'تمت المزامنة. أعد فتح التطبيق ليظهر التقدم' : 'بعض التطبيقات فشلت، شوف التفاصيل تحت', !rows.every((r) => r.ok));
      };
      const form = $('acc-form');
      const run = async (fn, okText) => {
        const email = form.email.value.trim(), pw = form.password.value;
        $('acc-form-msg').textContent = '...';
        const r = await fn(email, pw);
        if (r.ok) { dlg.close(); done(r, okText); } else $('acc-form-msg').textContent = r.message;
      };
      $('acc-signup').onclick = () => run((e, p) => a.emailSignUp(e, p), 'تم إنشاء الحساب');
      $('acc-signin').onclick = () => run((e, p) => a.emailSignIn(e, p), 'تم تسجيل الدخول');
      $('acc-reset').onclick = async () => {
        const email = form.email.value.trim();
        if (!email) { $('acc-form-msg').textContent = 'اكتب الإيميل أولاً'; return; }
        const r = await a.reset(email);
        $('acc-form-msg').textContent = r.ok ? 'أرسلنا رابط تغيير كلمة المرور على إيميلك' : r.message;
      };
      $('acc-close').onclick = () => dlg.close();
    } catch (e) {
      status.textContent = 'ضيف (تعذر الاتصال بخدمة الحساب)';
      say('تعذر تحميل خدمة الحساب. الموقع يشتغل بدونها وتقدمك محفوظ على جهازك.');
    }
  });
}
export { getAuth };
