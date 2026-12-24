// English layer: translations live in data/en/<lectureId>.js and never change lecture data.
// Shape: { blocks: { 'stage.blockIdx': 'English text' }, q: { <qid>: { stem, vignette?, options?, a?, explain } }, model?: [{q, a:[...]}] }

// Map every Arabic display string of question q to its English twin, so grading keeps working on the Arabic original.
export function questionTable(q, e) {
  const m = new Map();
  if (!e) return m;
  if ((q.type === 'mcq' || q.type === 'case') && e.options) q.options.forEach((o, i) => e.options[i] != null && m.set(o, e.options[i]));
  else if (q.type === 'order' && e.a) q.a.forEach((o, i) => e.a[i] != null && m.set(o, e.a[i]));
  else if (q.type === 'match' && e.a) q.a.forEach((p, i) => { if (e.a[i]) { m.set(p[0], e.a[i][0]); m.set(p[1], e.a[i][1]); } });
  return m;
}

// Why a translation is unusable (or null when fine).
export function checkQuestionEn(q, e) {
  if (!e || !e.stem || !e.explain) return 'stem/explain missing';
  if (q.vignette_ar && !e.vignette) return 'vignette missing';
  if (q.type === 'mcq' || q.type === 'case') {
    if (!e.options || e.options.length !== q.options.length) return 'options length';
    if (new Set(e.options).size !== e.options.length) return 'duplicate english options';
  } else if (q.type === 'order') {
    if (!e.a || e.a.length !== q.a.length) return 'order length';
  } else if (q.type === 'match') {
    if (!e.a || e.a.length !== q.a.length || e.a.some((p) => !Array.isArray(p) || p.length !== 2)) return 'match shape';
  }
  return null;
}

export const enBlock = (en, n, i) => (en && en.blocks && en.blocks[`${n}.${i}`]) || null;
