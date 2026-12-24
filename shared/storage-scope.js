// يعزل مفاتيح التخزين لكل تطبيق: التطبيقات الثلاثة تستعمل بادئة mq_ على نفس النطاق.
(function () {
  var s = document.currentScript;
  var app = s && s.getAttribute('data-app');
  if (!app || !window.Storage) return;
  var P = Storage.prototype, get = P.getItem, set = P.setItem, del = P.removeItem;
  var scoped = function (k) { return /^(__)?mq_/.test(String(k)) ? app + ':' + k : k; };
  P.getItem = function (k) { return get.call(this, scoped(k)); };
  P.setItem = function (k, v) { return set.call(this, scoped(k), v); };
  P.removeItem = function (k) { return del.call(this, scoped(k)); };
})();
