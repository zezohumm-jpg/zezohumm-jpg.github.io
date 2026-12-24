import { tidy } from '../core/text.js';
import { h, clear } from './dom.js';
import { hasItem } from '../core/economy.js';
import { renderSession, pickRandom } from './session.js';
import { debounce } from '../../../shared/speed-kit.js';

export function renderReview(lectures, progress) {
  const root = h('div', { class: 'review' }, h('h1', { text: 'غرفة المراجعة' }));
  if (progress.perks?.blockReview) { root.append(h('p', { class: 'lead', text: 'غرفة المراجعة مقفولة على حسابك حالياً.' })); return root; }
  if (!hasItem(progress, 'revision-room')) {
    root.append(
      h('p', { class: 'lead', text: 'الغرفة مقفولة. تجمع فيها أسئلة كل المحاضرات وتبحث داخل الشرح، وتفتحها مرة وحدة من المتجر.' }),
      h('a', { class: 'btn primary big', href: '#shop' }, 'افتحها من المتجر'));
    return root;
  }
  const all = lectures.flatMap((l) => l.questionPool.map((q) => ({ ...q, __lec: l.id })));
  const strip = (qs) => qs.map(({ __lec, ...q }) => (__lec ? { ...q, slideLec: __lec } : q));
  const out = h('div');
  const search = h('input', { type: 'search', class: 'search', placeholder: 'ابحث في الشرح (مثال: caspase أو الكالسيوم)', 'aria-label': 'بحث' });
  const results = h('div', { class: 'results' });

  const wrong = all.filter((q) => progress.state.answered[q.id] && !progress.state.answered[q.id].correct);
  root.append(
    h('div', { class: 'cta-row' },
      h('button', { type: 'button', class: 'btn primary big', onclick: () => clear(out).append(renderSession(strip(pickRandom(all, 10)), { progress, title: 'مراجعة عشوائية', onDone: () => clear(out) })) }, 'مراجعة سريعة (10 أسئلة)'),
      all.length > 10 ? h('button', { type: 'button', class: 'btn big', onclick: () => clear(out).append(renderSession(strip(pickRandom(all, all.length)), { progress, title: 'مراجعة كل الأسئلة', onDone: () => clear(out) })) }, `الكل (${all.length})`) : null,
      wrong.length ? h('button', { type: 'button', class: 'btn big', onclick: () => clear(out).append(renderSession(strip(wrong), { progress, title: 'أخطائي', onDone: () => clear(out) })) }, `أسئلتي الخاطئة (${wrong.length})`) : null),
    out, h('h2', { class: 'sect', text: 'بحث في الشرح' }), search, results);

  search.addEventListener('input', debounce(() => {
    const t = search.value.trim().toLowerCase();
    clear(results);
    if (t.length < 2) return;
    let n = 0;
    for (const l of lectures) for (const s of l.stages) for (const b of s.blocks) {
      if (n >= 20) break;
      const hay = `${b.ar} ${b.en || ''}`.toLowerCase();
      const i = hay.indexOf(t);
      if (i === -1) continue;
      n += 1;
      results.append(h('a', { class: 'res', href: `#lecture-${l.id}-${s.n}` }, h('b', { text: `${l.title_ar} · المرحلة ${s.n}: ${s.title_ar}` }), h('span', { text: tidy(b.ar) })));
    }
    if (!n) results.append(h('p', { class: 'hint', text: 'ما لقيت نتيجة. جرّب كلمة ثانية أو المصطلح بالإنجليزي.' }));
  }));
  return root;
}
