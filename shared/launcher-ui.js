// زر "القائمة" العائم داخل كل تطبيق: يرجع إلى القائمة الرئيسية بدون أن يعيد توجيهك لشاشة البداية.
(function () {
  if (document.getElementById('launcher-back')) return;
  var a = document.createElement('a');
  a.id = 'launcher-back';
  a.href = '/?menu=1';
  a.setAttribute('aria-label', 'القائمة الرئيسية');
  a.textContent = '☰ القائمة';
  a.style.cssText = 'position:fixed;top:max(8px,env(safe-area-inset-top));left:8px;z-index:2147483000;padding:6px 12px;border-radius:999px;background:rgba(23,16,46,.88);color:#fff;font:600 13px/1.2 system-ui,sans-serif;text-decoration:none;border:1px solid rgba(255,255,255,.25);backdrop-filter:blur(6px)';
  document.body.appendChild(a);
  // follow the app language (the app sets <html lang>)
  var sync = function () {
    var en = document.documentElement.lang === 'en';
    a.textContent = en ? '☰ Menu' : '☰ القائمة';
    a.setAttribute('aria-label', en ? 'Main menu' : 'القائمة الرئيسية');
    a.setAttribute('data-nt', '');
  };
  sync();
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
