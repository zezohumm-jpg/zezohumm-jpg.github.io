// Arabic + English in the same line (shared pages: what's new, plan, menu).
// Same rule as each app's ui/dom.js isolateBidi: every English run is wrapped in an invisible left-to-right
// isolate (U+2066..U+2069), so brackets, numbers and spaces around it follow the Arabic line and never jump.
// English-only text with spaces, digits or brackets is isolated as one run ("50 XP" never shows as "XP 50").
const AR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const WORD = '[A-Za-z\\u00C0-\\u024F\\u0370-\\u03FF][A-Za-z0-9\\u00C0-\\u024F\\u0370-\\u03FF]*';
const NUM = '\\d+(?:[.,]\\d+)?%?';
const JOIN = '(?:[ ]+|[ ]?[.\\-\\u2013\\/\'\\u2019+:,][ ]?)';
const RUN = new RegExp(`${WORD}(?:${JOIN}(?:${WORD}|${NUM}))*`, 'g');
const MARK = /[\u2066-\u2069]/;

export function isolate(str) {
  if (typeof str !== 'string' || MARK.test(str) || !/[A-Za-z]/.test(str)) return str;
  if (!AR.test(str)) return /\s|[()[\]]|\d/.test(str) ? `\u2066${str}\u2069` : str;
  return str.replace(RUN, (m) => `\u2066${m}\u2069`);
}

// Walk every text node under root and isolate its English runs (for pages built with innerHTML templates).
export function isolateTree(root) {
  if (!root || typeof document === 'undefined') return root;
  const w = document.createTreeWalker(root, 4);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const p = n.parentNode && n.parentNode.nodeName;
    if (p === 'SCRIPT' || p === 'STYLE' || p === 'TEXTAREA') continue;
    const v = isolate(n.nodeValue);
    if (v !== n.nodeValue) n.nodeValue = v;
  }
  return root;
}
