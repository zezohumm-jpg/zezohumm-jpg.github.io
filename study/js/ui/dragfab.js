// Lets a floating round button be dragged anywhere on the screen with a finger or the mouse.
// A press that moves less than DRAG_START px is still a normal tap; the place is saved on this device.
import { DRAG_START, placeFab, fabFractions, readFabPos } from '../core/fabpos.js';

export function makeDraggable(btn, key) {
  const size = () => btn.offsetWidth || 52;
  const apply = (pos) => {
    if (!pos) { btn.style.left = btn.style.top = btn.style.right = btn.style.bottom = ''; btn.classList.remove('moved'); return; }
    const p = placeFab(pos, size(), window.innerWidth, window.innerHeight);
    // Physical left/top only: a logical inset (inline-start) would map to left in English pages and wipe the horizontal position.
    Object.assign(btn.style, { left: `${p.left}px`, top: `${p.top}px`, right: 'auto', bottom: 'auto' });
    btn.classList.add('moved');
  };
  let saved = null;
  try { saved = readFabPos(localStorage.getItem(key)); } catch { /* storage unavailable */ }
  requestAnimationFrame(() => apply(saved));
  window.addEventListener('resize', () => apply(saved));

  let start = null; let dragged = false;
  btn.style.touchAction = 'none';
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const r = btn.getBoundingClientRect();
    start = { x: e.clientX, y: e.clientY, left: r.left, top: r.top, id: e.pointerId }; dragged = false;
    btn.setPointerCapture?.(e.pointerId);   // keep receiving moves even when a fast drag leaves the button
  });
  btn.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x; const dy = e.clientY - start.y;
    if (!dragged && Math.hypot(dx, dy) < DRAG_START) return;
    if (!dragged) { dragged = true; btn.classList.add('dragging'); }
    saved = fabFractions(start.left + dx, start.top + dy, size(), window.innerWidth, window.innerHeight);
    apply(saved);
  });
  const end = () => {
    if (!start) return;
    start = null; btn.classList.remove('dragging');
    if (dragged) { try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* ignore */ } }
  };
  btn.addEventListener('pointerup', end); btn.addEventListener('pointercancel', end);
  // The click that ends a drag only drops the button; it does not open the sheet.
  btn.addEventListener('click', (e) => { if (dragged) { e.stopImmediatePropagation(); e.preventDefault(); dragged = false; } }, true);
}
