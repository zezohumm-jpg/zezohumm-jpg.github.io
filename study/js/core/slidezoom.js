// Zoom maths for the slide reader. Pure functions, no DOM.
// The slide sits centred in its box; the picture is moved by (tx, ty) and scaled by s around the box centre.
export const MIN_SCALE = 1;
export const MAX_SCALE = 6;

export const clampScale = (s) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number.isFinite(s) ? s : 1));

// Zoom to `next` keeping the point under the cursor (px, py; measured from the box centre) where it is.
export function zoomAt({ s, tx, ty }, next, px, py) {
  const ns = clampScale(next);
  const k = ns / s;
  return { s: ns, tx: px - (px - tx) * k, ty: py - (py - ty) * k };
}

// Keep the zoomed picture from being dragged away: at most half of the extra size past the centre.
export function clampPan(s, tx, ty, w, h) {
  if (s <= MIN_SCALE) return { tx: 0, ty: 0 };
  const mx = ((s - 1) * w) / 2; const my = ((s - 1) * h) / 2;
  return { tx: Math.min(mx, Math.max(-mx, tx)), ty: Math.min(my, Math.max(-my, ty)) };
}
