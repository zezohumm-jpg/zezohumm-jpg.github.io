// Small speed helpers shared by the three apps:
//  1. debounce      : a search box never redraws a list on every keystroke.
//  2. renderChunked : a long list draws its first screen at once and the rest as you scroll (never 1000+ nodes in one go).
//  3. skeleton      : placeholder blocks (CSS .sk) shown while a page loads, instead of an empty screen.
// Pure logic with injectable timers so it is testable without a DOM.

export const SEARCH_DELAY = 150;

export function debounce(fn, ms = SEARCH_DELAY, timers = { set: (f, t) => setTimeout(f, t), clear: (id) => clearTimeout(id) }) {
  let id = 0, last = null;
  const run = () => { id = 0; const a = last; last = null; fn(...a); };
  const d = (...args) => { last = args; if (id) timers.clear(id); id = timers.set(run, ms); };
  d.flush = () => { if (id) { timers.clear(id); run(); } };   // run now (Enter key, leaving the page)
  d.cancel = () => { if (id) timers.clear(id); id = 0; last = null; };
  return d;
}

// Fills `container` with makeNode(item) for the first `size` items, then `size` more each time the end sentinel
// scrolls into view. Without IntersectionObserver everything is drawn at once. Returns a dispose function.
export function renderChunked(container, items, makeNode, { size = 80, root = null } = {}) {
  let n = 0, io = null;
  const sentinel = document.createElement('div'); sentinel.className = 'chunk-end'; sentinel.setAttribute('aria-hidden', 'true');
  const more = () => {
    const end = Math.min(items.length, n + size);
    const frag = document.createDocumentFragment();
    for (; n < end; n++) frag.append(makeNode(items[n]));
    container.insertBefore(frag, sentinel);
    if (n >= items.length) { io?.disconnect(); sentinel.remove(); }
  };
  container.replaceChildren(sentinel);
  if (typeof IntersectionObserver === 'undefined') { size = items.length || 1; more(); return () => {}; }
  more();
  if (n < items.length) { io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) more(); }, { root, rootMargin: '600px 0px' }); io.observe(sentinel); }
  return () => io?.disconnect();
}

// Placeholder blocks for a page that is loading. Returns an element; `rows` bars of varied width.
export function skeleton(rows = 5) {
  const w = ['72%', '95%', '60%', '88%', '78%', '66%'];
  const el = document.createElement('div'); el.className = 'loading sk'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'جاري التحميل');
  for (let i = 0; i < rows; i++) { const b = document.createElement('div'); b.className = i === 0 ? 'sk-bar sk-title' : 'sk-bar'; b.style.width = w[i % w.length]; el.append(b); }
  return el;
}
