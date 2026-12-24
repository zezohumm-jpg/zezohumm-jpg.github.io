// Zoom and pan for a slide picture: wheel, double tap, pinch, drag, swipe. Used by the slide reader and the slide popup.
import { reducedMotion } from './dom.js';
import { clampScale, zoomAt, clampPan } from '../core/slidezoom.js';

export function attachZoom(stage, layer, { onSwipe, onChange } = {}) {
  let s = 1, tx = 0, ty = 0;
  const apply = (animate = false) => {
    const box = stage.getBoundingClientRect();
    ({ tx, ty } = clampPan(s, tx, ty, box.width, box.height));
    layer.style.transition = animate && !reducedMotion() ? 'transform .18s ease' : 'none';
    layer.style.transform = s > 1.001 ? `translate(${tx}px, ${ty}px) scale(${s})` : '';
    stage.classList.toggle('zoomed', s > 1.001);
    onChange?.(s);
  };
  const reset = (animate) => { s = 1; tx = 0; ty = 0; apply(animate); };
  const zoomTo = (next, px, py, animate = true) => {
    const box = stage.getBoundingClientRect();
    const r = zoomAt({ s, tx, ty }, clampScale(next), px - box.left - box.width / 2, py - box.top - box.height / 2);
    s = r.s; tx = r.tx; ty = r.ty; apply(animate);
  };
  const zoomBy = (factor) => { const b = stage.getBoundingClientRect(); zoomTo(s * factor, b.left + b.width / 2, b.top + b.height / 2); };

  stage.addEventListener('wheel', (e) => { e.preventDefault(); zoomTo(s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY, false); }, { passive: false });
  stage.addEventListener('dblclick', (e) => { if (s > 1.001) reset(true); else zoomTo(2.5, e.clientX, e.clientY); });
  const ptrs = new Map(); let startDist = 0; let startS = 1; let swipeX = null; let moved = false;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    stage.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; startDist = Math.hypot(a.x - b.x, a.y - b.y); startS = s; swipeX = null; } else swipeX = e.clientX;
  });
  stage.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x; const dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 1) moved = true;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; zoomTo(startS * (Math.hypot(a.x - b.x, a.y - b.y) / (startDist || 1)), (a.x + b.x) / 2, (a.y + b.y) / 2, false); return; }
    if (s > 1.001) { tx += dx; ty += dy; apply(); stage.classList.add('drag'); }
  });
  const end = (e) => {
    const was = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); stage.classList.remove('drag');
    if (was && ptrs.size === 0 && swipeX != null && s <= 1.001 && moved) { const d = e.clientX - swipeX; if (Math.abs(d) > 70) onSwipe?.(d < 0 ? 1 : -1); }   // swipe left = next (slides read left to right)
    if (ptrs.size === 0) swipeX = null;
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  return { apply, reset, zoomBy };
}
