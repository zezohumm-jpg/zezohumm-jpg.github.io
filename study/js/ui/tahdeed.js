import { h } from './dom.js';
import { TAHDEED, TAHDEED_SUBJECTS, sumState, byWeight, isOld } from '../../data/tahdeed.js';
import { REGISTRY } from '../../data/registry.js';
import { debounce } from '../../../shared/speed-kit.js';

// التحديد: صفحات ملفات التحديد لكل محاضرة (صور). القائمة حسب المادة، ثم قارئ يعرض الصفحات متتابعة.
// الصور تُحمَّل كسولاً. الضغط على صفحة يفتحها كاملة للتكبير.

export const tahdeedSrc = (key, n) => `/study/assets/tahdeed/${key}/p-${n}.jpg`;

export function renderTahdeed(key) {
  const item = key && TAHDEED.find((t) => t.key === key);
  return item ? renderReader(item) : renderList();
}

const SUM_STATE = { ok: '✓ معتمد من الدكتور', wait: 'قيد الاعتماد', un: 'ما ثبت اعتماده', no: 'غير معتمد' };
const badge = (t) => { const st = sumState(t); if (isOld(t)) return h('span', { class: 'td-kind td-no', text: 'قديم: المرجع الملخص المعتمد' }); return h('span', { class: `td-kind td-${st || 'a'}`, text: st ? SUM_STATE[st] : 'تحديد' }); };
const cardOf = (t) => h('a', { class: 'sl-card', href: `#tahdeed-${t.key}` },
  h('b', { text: t.ar }), h('small', { text: t.en }), h('span', { class: 'sl-meta' }, badge(t), ` · ${t.pages} صفحة`));

function renderList() {
  const root = h('div', { class: 'sl td' });
  const query = h('input', { type: 'search', class: 'sl-q', placeholder: 'ابحث عن محاضرة', 'aria-label': 'ابحث عن محاضرة' });
  const body = h('div');
  const part = (cls, title, note, all) => all.length ? h('section', { class: `td-part ${cls}` },
    h('h2', { class: 'td-h' }, h('span', { text: title }), h('span', { class: 'td-count', text: String(all.length) })), h('p', { class: 'td-note', text: note }),
    h('div', { class: 'sl-worlds' }, Object.entries(TAHDEED_SUBJECTS).map(([sid, name]) => {
      const items = all.filter((t) => t.subject === sid).sort(byWeight);
      return items.length ? h('section', { class: 'sl-world' }, h('h3', { text: name }), h('div', { class: 'sl-cards' }, items.map(cardOf))) : null;
    }))) : null;
  const draw = () => {
    const q = query.value.trim().toLowerCase();
    const hit = TAHDEED.filter((t) => !q || `${t.ar} ${t.en}`.toLowerCase().includes(q));
    const parts = [
      part('td-main', '🎯 التحديد', 'اللي حدده الدكتور نفسه. ابدأ من هنا.', hit.filter((t) => t.kind === 'تحديد' && !isOld(t))),
      part('td-side', '📄 الملخصات', 'مساعدة فقط، وأغلبها ملخصات طلاب. إذا اختلف شي مع التحديد، الأولوية للتحديد.', hit.filter((t) => t.kind !== 'تحديد' || isOld(t))),
    ].filter(Boolean);
    body.replaceChildren(...(parts.length ? parts : [h('p', { class: 'lead', text: 'ما لقيت محاضرة بهالاسم.' })]));
  };
  query.addEventListener('input', debounce(draw));
  root.append(h('h1', { text: 'التحديد' }),
    h('p', { class: 'lead', text: 'ملفات التحديد لمحاضرات الفاينل فوق، والملخصات في قسم لحالها تحت.' }),
    h('p', { class: 'td-note', text: 'مصدرها قروب الملخصات والتحديد. إذا اختلف شي مع كلام الدكتور في التسجيل، الأولوية لكلام الدكتور.' }),
    query, body);
  draw();
  return root;
}

function renderReader(t) {
  const lec = t.lecture && REGISTRY.find((l) => l.id === t.lecture && l.ready);
  const pages = h('div', { class: 'td-pages' });
  for (let n = 1; n <= t.pages; n++) {
    const img = h('img', { class: 'td-img', src: tahdeedSrc(t.key, n), alt: `${t.ar}، صفحة ${n} من ${t.pages}`, loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { img.replaceWith(h('p', { class: 'sr-fail', text: `تعذّر تحميل الصفحة ${n}.` })); });
    pages.append(h('a', { class: 'td-pg', href: tahdeedSrc(t.key, n), target: '_blank', rel: 'noopener', title: 'افتح الصفحة كاملة للتكبير' }, img, h('span', { class: 'td-n', text: `${n} / ${t.pages}` })));
  }
  return h('div', { class: 'sl td' },
    h('a', { class: 'td-back', href: '#tahdeed', text: '← كل ملفات التحديد' }),
    h('h1', { text: t.ar }), h('p', { class: 'lead', dir: 'ltr', text: t.en }),
    h('p', { class: 'td-meta' }, badge(t), ` · ${t.pages} صفحة · الضغط على الصفحة يفتحها كاملة`,
      lec ? h('a', { class: 'btn td-go', href: `#lecture-${lec.id}`, text: 'افتح المحاضرة' }) : ''),
    pages);
}
