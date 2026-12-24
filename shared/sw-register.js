// يسجّل الـ Service Worker بعد اكتمال الصفحة (لا يؤثر على أول رسم).
// تحديث تلقائي: نقارن رقم النشر (version.json) مع الذي فتحنا به الصفحة. إذا تغيّر نمسح الكاش، ونحدّث الصفحة تلقائياً
// أول ما تكون الشاشة مخفية أو يرجع المستخدم لها، وإذا كان يذاكر الحين نعرض شريط صغير بزر "حدّث الآن" (لا نقطع عليه).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').catch(function () {});
    var cur = null, pending = false;
    function wipe() {
      return Promise.all([
        navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (g) { return g.unregister(); })); }),
        caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }),
      ]).catch(function () {});
    }
    function banner() {
      if (document.getElementById('mq-upd')) return;
      var d = document.createElement('div'); d.id = 'mq-upd'; d.setAttribute('role', 'status');
      d.style.cssText = 'position:fixed;inset:auto 12px 76px;z-index:9999;display:flex;gap:10px;align-items:center;justify-content:center;padding:10px 14px;border-radius:14px;background:#1d1635;color:#fff;border:1px solid #ffc15e;box-shadow:0 10px 30px rgba(0,0,0,.5);font:600 .95rem system-ui,Tahoma,sans-serif;max-width:420px;margin:0 auto';
      var t = document.createElement('span'); t.textContent = 'فيه تحديث جديد للموقع · New update';
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'حدّث الآن · Update';
      b.style.cssText = 'background:#ffc15e;color:#2a1f4d;border:0;border-radius:10px;padding:8px 12px;font:700 .9rem system-ui,Tahoma,sans-serif;cursor:pointer;min-height:38px';
      b.onclick = function () { location.reload(); };
      d.append(t, b); document.body.append(d);
    }
    function found() {
      if (pending) return; pending = true;
      wipe().then(function () {
        if (document.hidden) { location.reload(); return; }
        banner();
        document.addEventListener('visibilitychange', function () { if (document.hidden) location.reload(); });
      });
    }
    function check() {
      fetch('/version.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
        if (!v || !v.sha) return;
        var seen = null; try { seen = localStorage.getItem('site-build'); localStorage.setItem('site-build', v.sha); } catch (e) { /* no storage */ }
        if (cur === null) { cur = v.sha; if (seen && seen !== v.sha) found(); return; }
        if (v.sha !== cur) found();
      }).catch(function () {});
    }
    check();
    setInterval(check, 180000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
  });
}
