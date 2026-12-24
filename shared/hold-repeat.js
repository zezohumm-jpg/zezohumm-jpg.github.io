// Press-and-hold repeat for buttons, shared by all apps. A quick tap still works as before (the button's own click).
// A hold starts repeating after `delay` ms, then every `every` ms, at most `max` times, until the finger lifts or step()
// returns false. The click that follows a hold that repeated is swallowed, so nothing runs one extra time.
// Moderate on purpose: not so fast that it burns tokens, not so slow that it is annoying.
export const HOLD_DEFAULTS = { delay: 450, every: 280, max: 40 };

// Pure core with injectable timers, so it is testable without a DOM.
export function makeHold(step, opts = {}, timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id) }) {
  const o = { ...HOLD_DEFAULTS, ...opts };
  let id = 0, n = 0, on = false;
  const stop = () => { on = false; if (id) timers.clear(id); id = 0; };
  const tick = () => {
    if (!on) return;
    if (n >= o.max || step(n) === false) { stop(); return; }
    n += 1;
    id = timers.set(tick, o.every);
  };
  return {
    start() { stop(); n = 0; on = true; id = timers.set(tick, o.delay); },
    stop,
    get repeated() { return n; },
    get running() { return on; },
  };
}

// Bind to an element. The loop does not depend on the element staying in the page (a shop button is rebuilt after each
// buy), and it stops on release anywhere in the window.
export function holdRepeat(el, step, opts = {}) {
  const hold = makeHold(step, opts);
  let swallow = false;
  el.style.touchAction = 'manipulation'; el.style.webkitTouchCallout = 'none'; el.style.userSelect = 'none';
  // onEnd(count) runs once when a hold that repeated is released (or ran out by itself and is then released).
  const end = () => { const n = hold.repeated; swallow = n > 0; hold.stop(); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (n > 0) opts.onEnd?.(n); };
  el.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || el.disabled) return;
    swallow = false; hold.start();
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('click', (e) => { if (swallow) { swallow = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  return hold;
}

// Same as holdRepeat but returns the element, so it can wrap an h(...) call.
export const held = (el, step, opts) => { holdRepeat(el, step, opts); return el; };
