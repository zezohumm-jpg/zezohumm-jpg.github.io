// The long "i" explanations. Plain text: blank line = new part, "## " = part title, "1. " lines = steps, "- " lines = bullets.
export function parseDeep(text) {
  // A "## " line always starts a new part, and a run of "- " or "1. " lines is its own list even without blank lines
  // around it, so "intro line, then bullets" shows as a paragraph followed by a list, never as one run-on paragraph.
  const kind = (l) => (/^\d+\. /.test(l) ? 'ol' : l.startsWith('- ') ? 'ul' : 'p');
  const parts = [];
  for (const block of String(text).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)) {
    let cur = null;
    for (const line of block.split('\n').map((l) => l.trim()).filter(Boolean)) {
      if (line.startsWith('## ')) { cur = { h: line.slice(3).trim(), lines: [] }; parts.push(cur); continue; }
      const k = kind(line);
      if (!cur || (cur.lines.length && cur.k !== k)) { cur = { h: '', lines: [] }; parts.push(cur); }
      cur.k = k; cur.lines.push(line);
    }
  }
  return parts.filter((p) => p.h || p.lines.length).map(({ h, k, lines }) => (k === 'ol' ? { h, kind: 'ol', items: lines.map((l) => l.replace(/^\d+\. /, '')) }
    : k === 'ul' ? { h, kind: 'ul', items: lines.map((l) => l.slice(2)) } : { h, kind: 'p', text: lines.join(' ') }));
}

// The old short text ends with the spelled-out abbreviations: that line stays under the new explanation.
export const abbrevTail = (text) => String(text || '').split('\n\n').find((p) => /^(الاختصارات في هذه الفقرة|Abbreviations in this passage)/.test(p)) || '';
