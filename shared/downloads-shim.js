// في الأرتيفاكت كان الحفظ يمر عبر window.claude.use('downloads'). على الموقع الحقيقي نوفّر نفس الواجهة بتنزيل ملف عادي،
// فتشتغل كل أزرار الحفظ (النسخة الاحتياطية، بطاقات Anki، الهاند أوت) بدون تعديل كود التطبيقات.
(function () {
  if (window.claude && window.claude.use) return;
  var save = function (opts) {
    var data = opts && opts.data;
    var blob = data instanceof Blob ? data : new Blob([String(data == null ? '' : data)], { type: (opts && opts.mime) || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = (opts && opts.filename) || 'download'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return Promise.resolve({ ok: true });
  };
  // user و db: نفس واجهة منصة الأرتيفاكت لكن فوق Firebase (انظر platform-shim.js). لو تعذّر التحميل يرجع undefined والتطبيق يكمل كضيف.
  var platform;
  var load = function () { return (platform = platform || import('/shared/platform-shim.js')); };
  window.claude = { use: function (name) {
    if (name === 'downloads') return Promise.resolve({ save: save });
    if (name === 'user') return load().then(function (m) { return m.makeUser(); }).catch(function () { return undefined; });
    if (name === 'db') return load().then(function (m) { return m.makeDb(); }).catch(function () { return undefined; });
    return Promise.resolve(undefined);
  } };
})();
