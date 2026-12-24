// يلتقط تغييرات حفظ التطبيق من صفحة ثانية في نفس المتصفح (مثل علامة في خطة الفاينل)، فما يكتب التطبيق فوقها بنسخته القديمة.
// الدمج عبر importJSON: ما ينقص شيء أبداً، والعلامات (التشك ليست، «اعتبرتها منتهية») يفوز فيها الأحدث.
export function watchSave(progress, onChange) {
  const app = document.querySelector('script[data-app]')?.getAttribute('data-app');
  const KEY = 'mq_save_v1';
  const pull = (raw) => {
    if (!raw || raw === progress.exportJSON()) return;
    const r = progress.importJSON(raw);
    if (r && r.ok && onChange) onChange();
  };
  // حدث storage يجي بالمفتاح الحقيقي (مع بادئة التطبيق)، من صفحة ثانية فقط.
  addEventListener('storage', (e) => { if (e.key === `${app}:${KEY}` || (!app && e.key === KEY)) pull(e.newValue); });
  const again = () => { try { pull(localStorage.getItem(KEY)); } catch { /* storage unavailable */ } };
  addEventListener('pageshow', (e) => { if (e.persisted) again(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
}
