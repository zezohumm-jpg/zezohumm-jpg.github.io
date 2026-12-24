// Pages with work in progress (a question session, a mock exam, a card deck, an open lecture) are kept
// as they are when the reader goes elsewhere, and shown again on return instead of being rebuilt.
const has = (view, selector) => !!view.querySelector(selector);

function working(view, name) {
  if (name === 'starred' && has(view, '.st-xp')) return false; // rebuilt each visit so it never shows a removed star
  if (has(view, '.session') && !has(view, '.session .summary')) return true;
  if (has(view, '.st-timer') || has(view, '.st-card') || has(view, '.cd-card')) return true;
  return (name === 'starred' || name === 'mistakes') && has(view, 'details[open]');
}
export const isLive = (view, name) => name === 'lecture' || working(view, name);

export function createKeeper() {
  const kept = new Map();
  return {
    leave(hash, node, name, y, lang) {
      if (isLive(node, name)) kept.set(hash, { node, y, lang, busy: working(node, name) }); else kept.delete(hash);
    },
    take(hash, lang) {
      const k = kept.get(hash);
      if (!k) return null;
      if (!k.busy && k.lang !== lang) { kept.delete(hash); return null; }
      return k;
    },
  };
}
