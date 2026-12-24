// Where a floating round button sits, kept as fractions of the free screen area so it stays in the same
// corner after a resize or rotation. Pure: no DOM.
export const DRAG_START = 6;   // px a finger or mouse must travel before a press becomes a drag

// Pixel position (left, top) of a button of `size` from saved fractions, kept fully on screen.
export function placeFab(pos, size, vw, vh, margin = 8) {
  const maxX = Math.max(margin, vw - size - margin); const maxY = Math.max(margin, vh - size - margin);
  const cl = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  return { left: cl(margin + pos.x * (maxX - margin), margin, maxX), top: cl(margin + pos.y * (maxY - margin), margin, maxY) };
}

// Saved fractions from a pixel position (the inverse of placeFab), each between 0 and 1.
export function fabFractions(left, top, size, vw, vh, margin = 8) {
  const spanX = Math.max(1, vw - size - 2 * margin); const spanY = Math.max(1, vh - size - 2 * margin);
  const cl = (v) => Math.min(1, Math.max(0, v));
  return { x: cl((left - margin) / spanX), y: cl((top - margin) / spanY) };
}

export function readFabPos(raw) {
  try { const v = JSON.parse(raw || 'null'); if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return { x: Math.min(1, Math.max(0, v.x)), y: Math.min(1, Math.max(0, v.y)) }; } catch { /* bad value */ }
  return null;
}
