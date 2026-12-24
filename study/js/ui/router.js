// Hash routes use only ASCII letters, digits and hyphens (artifact hosting rule).
const PLAIN = new Set(['home', 'shop', 'bag', 'review', 'more', 'starred', 'mistakes', 'cards', 'focus', 'dictionary', 'mnemo', 'blurt', 'planner', 'exam', 'checklist', 'achievements', 'labs', 'shortfile', 'highyield', 'tahdeed', 'modpath', 'primer', 'ospe']);

export function parseRoute(hash, readyIds, known = { worlds: [], topics: [] }) {
  const h = String(hash || '').replace(/^#/, '');
  if (PLAIN.has(h)) return { name: h };
  if (/^tahdeed-[a-z0-9-]+$/.test(h)) return { name: 'tahdeed', id: h.slice(8) };
  if (h.startsWith('primer-') && readyIds.includes(h.slice(7))) return { name: 'primer', id: h.slice(7) };
  if (h === 'slides') return { name: 'slides', id: null };
  if (h.startsWith('slides-') && readyIds.includes(h.slice(7))) return { name: 'slides', id: h.slice(7) };
  if (h.startsWith('world-') && known.worlds.includes(h.slice(6))) return { name: 'world', id: h.slice(6) };
  if (h.startsWith('topic-') && known.topics.includes(h.slice(6))) return { name: 'topic', id: h.slice(6) };
  if (h.startsWith('lecture-')) {
    const rest = h.slice('lecture-'.length);
    for (const id of readyIds) {
      if (rest === id) return { name: 'lecture', id, stage: null };
      if (rest.startsWith(id + '-')) {
        const tail = rest.slice(id.length + 1);
        if (tail === 'lab') return { name: 'lecture', id, stage: null, tab: 'lab' };
        if (tail === 'anim') return { name: 'lecture', id, stage: null, tab: 'anim' };
        return { name: 'lecture', id, stage: /^\d+$/.test(tail) ? Number(tail) : null };
      }
    }
  }
  return { name: 'home' };
}

export function hashFor(route) {
  if (route.name === 'lecture') return `#lecture-${route.id}${route.tab === 'lab' ? '-lab' : route.tab === 'anim' ? '-anim' : route.stage ? `-${route.stage}` : ''}`;
  if (route.name === 'primer') return route.id ? `#primer-${route.id}` : '#primer';
  if (route.name === 'tahdeed') return route.id ? `#tahdeed-${route.id}` : '#tahdeed';
  if (route.name === 'slides') return route.id ? `#slides-${route.id}` : '#slides';
  if (route.name === 'world' || route.name === 'topic') return `#${route.name}-${route.id}`;
  return `#${route.name}`;
}
