// An explanation paragraph with its key words wrapped in <b class="kw">. English runs keep their own direction.
import { h, splitBidi, latinLine } from './dom.js';
import { makeFinder } from '../core/keywords.js';
import { DICTIONARY } from '../../data/dictionary.js';
import { KEYTERMS, KEYABBR } from '../../data/keyterms.js';

let find = null;
export function keyParagraph(text, props = {}) {
  const str = latinLine(text);
  find ||= makeFinder([...DICTIONARY, ...KEYTERMS.map((t) => [t, '', '', 'term']), ...KEYABBR.map((t) => [t, '', '', 'abbr'])]);
  const marks = find(str);
  // Arabic text keeps its own direction when the page around it is English.
  const p = h('p', { ...(/[\u0600-\u06FF]/.test(str) ? { dir: 'rtl' } : {}), ...props, 'data-nt': '' });
  let pos = 0;
  // English-only text (no Arabic) is one left-to-right run, so a leading or trailing bracket stays in place.
  const whole = /[A-Za-z]/.test(str) && !/[\u0600-\u06FF]/.test(str);
  for (const part of (whole ? null : splitBidi(str)) || [{ t: str, ltr: whole }]) {
    const end = pos + part.t.length;
    const box = part.ltr ? h('bdi', { dir: 'ltr' }) : p;
    let at = pos;
    for (const [a, b] of marks) {
      const from = Math.max(a, at); const to = Math.min(b, end);
      if (from >= to) continue;
      if (from > at) box.append(str.slice(at, from));
      const kw = document.createElement('b'); kw.className = 'kw'; kw.textContent = str.slice(from, to);
      box.append(kw); at = to;
    }
    if (at < end) box.append(str.slice(at, end));
    if (part.ltr) p.append(part.gb ? ' ' : '', box, part.ga ? ' ' : '');
    pos = end;
  }
  return p;
}
