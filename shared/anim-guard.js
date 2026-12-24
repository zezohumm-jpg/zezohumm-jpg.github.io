/* Anim guard: endless decorative CSS animations cost CPU/battery on every frame
 * even when nobody can see them. This pauses every infinite animation that is
 * (a) outside the screen (closed sidebar, scrolled away), (b) in a hidden tab,
 * or (c) after IDLE ms without any touch/scroll/key, and resumes it at once on
 * the next input or when it scrolls back into view. Loading spinners are never
 * idle-paused, so a long load never looks frozen. Rules: docs/PERFORMANCE.md. */
(function () {
  'use strict';
  if (window.__animGuard || typeof document.getAnimations !== 'function') return;
  window.__animGuard = true;
  var IDLE = 15000;
  var SPINNER = /spin|load|busy/i;
  var SPINNER_KEEP = /^(orb-spin|he-rot)$/; /* decorative, not loaders */
  var idle = false;
  var vis = new WeakMap();
  var watched = new WeakSet();
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { vis.set(e.target, e.isIntersecting); });
    schedule();
  }, { rootMargin: '40px' }) : null;

  function boxOf(el) {
    /* SVG children: watch the whole <svg>, fewer observers and works everywhere */
    var svg = el.ownerSVGElement || (el.closest && el.closest('svg'));
    return svg || el;
  }
  function isLoader(a) {
    var n = a.animationName || '';
    return SPINNER.test(n) && !SPINNER_KEEP.test(n);
  }
  function apply() {
    timer = 0;
    var hidden = document.hidden;
    var list = document.getAnimations();
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      var eff = a.effect;
      if (!eff || !eff.target || !eff.getTiming) continue;
      if (eff.getTiming().iterations !== Infinity) continue;
      var box = boxOf(eff.target);
      if (io && !watched.has(box)) { watched.add(box); io.observe(box); }
      var on = !hidden && vis.get(box) !== false && (!idle || isLoader(a));
      if (!on && a.playState === 'running') { a.pause(); a.__mqg = 1; }
      else if (on && a.__mqg && a.playState === 'paused') { a.play(); a.__mqg = 0; }
    }
  }
  var timer = 0;
  function schedule() { if (!timer) timer = setTimeout(apply, 120); }

  var idleT = 0;
  function wake() {
    clearTimeout(idleT);
    idleT = setTimeout(function () { idle = true; apply(); }, IDLE);
    if (idle) { idle = false; apply(); }
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) {
    window.addEventListener(t, wake, { passive: true, capture: true });
  });
  window.addEventListener('scroll', wake, { passive: true, capture: true });
  document.addEventListener('visibilitychange', apply);
  window.addEventListener('hashchange', schedule);

  function start() {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-state', 'hidden'] });
    wake();
    schedule();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
