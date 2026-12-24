// الأوسبي تطبيق مستقل (/ospe/) يشغّل نفس المحرك بمحتواه وتقدمه واختباراته الخاصة، موازياً لـ MORPH | Study Space (النظري).
export const IS_OSPE = typeof location !== 'undefined' && /^\/ospe(\/|$)/.test(location.pathname);
