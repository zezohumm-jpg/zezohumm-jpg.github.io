import { h } from './dom.js';
import { getReturn, clearReturn } from '../core/return-to.js';
import { TOPICS, WORLDS, isStandalone } from '../../data/topics.js';
import { MODULES, DEFAULT_MODULE } from '../../data/modules.js';
import { segmentLinks } from '../core/segments.js';
import { REGISTRY } from '../../data/registry.js';
import { inFinal } from '../core/examtopics.js';

// مسار الموديولات: لكل موديول محاضراته حسب المادة، وتحت كل محاضرة «مقاطع الموضوع» (روابط بحث يوتيوب جاهزة).
export const topicsOfModule = (id) => Object.entries(TOPICS).filter(([, t]) => (t.module || DEFAULT_MODULE) === id);

export function renderModulePath() {
  const root = h('div', { class: 'sl mp' });
  const back = getReturn();
  if (back) root.append(h('a', { class: 'btn mp-back', href: back.hash, onclick: () => clearReturn() }, '← رجوع للمحاضرة'));
  root.append(h('h1', { text: 'مسار الموديولات' }),
    h('p', { class: 'lead', text: 'كل محاضرة تحتها «مقاطع الموضوع»: نظري، تطبيقي وسريري، أنيميشن، حفظ، بالعربي، مراجعة سريعة، أسئلة. هي روابط بحث يوتيوب جاهزة، مو مقاطع محددة، فاختر أفضل نتيجة بنفسك.' }));
  for (const m of [...MODULES].sort((a, b) => (b.id === DEFAULT_MODULE) - (a.id === DEFAULT_MODULE))) {
    // Lectures that are not in the final any more stay in the data (and in the sidebar under "Not in the final") but are not listed here.
    // Lectures of an older module (archived) keep their names and search links here; their content is gone.
    const mine = topicsOfModule(m.id).filter(([key, t]) => t.archived || inFinal(key));
    const box = h('section', { class: 'mp-mod' }, h('h2', { class: 'mp-h' }, m.title_ar, h('small', { dir: 'ltr', text: ` ${m.title} · ${m.code}` }), h('span', { class: 'mp-n', text: ` ${mine.length} محاضرة` })));
    for (const [wid, w] of Object.entries(WORLDS).filter(([k]) => !isStandalone(k))) {
      const rows = mine.filter(([, t]) => t.world === wid);
      if (!rows.length) continue;
      box.append(h('h3', { class: 'mp-w', style: `color:${w.color}`, text: w.title_ar }),
        ...rows.map(([key, t]) => {
          const ready = REGISTRY.some((l) => l.id === t.lecture && l.ready);
          return h('div', { class: 'mp-lec' + (back && back.id === t.lecture ? ' mp-here' : ''), id: `mp-${t.lecture}` },
            h('div', { class: 'mp-t' }, ready ? h('a', { href: `#lecture-${t.lecture}`, text: t.title_ar }) : h('b', { text: t.title_ar }), ready ? h('a', { class: 'mp-primer', href: `#primer-${t.lecture}`, text: 'تمهيد' }) : null, h('small', { dir: 'ltr', text: t.title })),
            h('details', { class: 'mp-seg' }, h('summary', { text: 'مقاطع الموضوع' }),
              h('div', { class: 'mp-chips' }, segmentLinks(t.title, wid).map((s) => h('a', { href: s.url, target: '_blank', rel: 'noopener', text: s.ar })))));
        }));
    }
    root.append(box);
  }
  if (back) setTimeout(() => document.getElementById(`mp-${back.id}`)?.scrollIntoView({ block: 'center' }), 60);
  return root;
}
