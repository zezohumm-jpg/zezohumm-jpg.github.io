// Pure helpers of the combined short-exam file.
export const fileRows = (file, filter) => file
  .map((s) => ({ ...s, lectures: s.lectures.map((l) => ({ ...l, qs: l.qs.filter((q) => filter === 'all' || q.src === filter) })).filter((l) => l.qs.length) }))
  .filter((s) => s.lectures.length);
export const countQuestions = (file) => file.reduce((n, s) => n + s.lectures.reduce((m, l) => m + l.qs.length, 0), 0);
// One colour set per LECTURE.
// Neighbours in this list are far apart on the colour wheel, and the subject is written on every band. Same rule for every study file.
const PALETTES = [
  { deep: '#1d3f72', mid: '#4c84cf', pale: '#e5eefb' }, // blue
  { deep: '#7a3608', mid: '#dd7a2b', pale: '#fdeee0' }, // orange
  { deep: '#1d4d2b', mid: '#4da262', pale: '#e5f5e9' }, // green
  { deep: '#7a1552', mid: '#cf4b97', pale: '#fce8f3' }, // magenta
  { deep: '#5e4700', mid: '#b98f0f', pale: '#fbf3d9' }, // gold
  { deep: '#43247c', mid: '#8a62d6', pale: '#f0eafc' }, // violet
  { deep: '#7d1c1c', mid: '#d65050', pale: '#fdeaea' }, // red
  { deep: '#0d4a4d', mid: '#2fa0a3', pale: '#e0f4f4' }, // teal
  { deep: '#5a3226', mid: '#a9705b', pale: '#f7ece7' }, // brown
  { deep: '#0b4766', mid: '#2f9ccf', pale: '#e2f3fb' }, // sky
  { deep: '#3e5210', mid: '#86a82c', pale: '#f2f7e0' }, // lime
  { deep: '#2c3a47', mid: '#6b8296', pale: '#ebf0f4' }, // slate
];
export const paletteAt = (i) => PALETTES[i % PALETTES.length];
// CSS variables per lecture id, in file order (not in filtered order, so a lecture keeps its colour)
export const lectureTones = (file) => Object.fromEntries(file.flatMap((s) => s.lectures).map((l, i) => { const c = paletteAt(i); return [l.id, { n: i + 1, css: { '--deep': c.deep, '--mid': c.mid, '--pale': c.pale } }]; }));
