// مرحلة ثلاثية الأبعاد خفيفة: Three.js محلي (بدون إنترنت) + كاميرا مدارية (سحب للتدوير، عجلة أو قرصة للتقريب).
// الكاميرا حالتها في كائن cam، والجدول الزمني (GSAP) يحرّك الهدف والمسافة، وسحب المستخدم يضيف إزاحة فوقها.
// لونا الخلفية (تحت، فوق) لكل مادة
const BACK = { path: [0x1a0818, 0x7a2140], micro: [0x04141c, 0x0f6a63], pharma: [0x140b2e, 0x5a35a8], genetics: [0x0a0f30, 0x3447b8], histo: [0x1c0a24, 0x8a3580], physio: [0x1a0a14, 0x9a3a34], biochem: [0x06182a, 0x1f6fa0], nutrition: [0x1c1208, 0xa0622a], default: [0x0a0f2a, 0x34469a] };
let threeP;
export const loadThree = () => (threeP ||= import('/shared/vendor/three/three.module.min.js'));

export async function createStage(host, { hue = 'default' } = {}) {
  const T = await loadThree();
  const w = Math.max(host.clientWidth, 320), hh = Math.max(host.clientHeight, 240);
  const mobile = Math.min(innerWidth, innerHeight) < 700; const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2);
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, hh, false);
  renderer.toneMapping = T.NoToneMapping;
  renderer.domElement.className = 'anim-canvas';
  host.append(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(42, w / hh, 0.1, 300);
  // خلفية: تدرّج بلون المادة مع بقع ضوء ناعمة تتحرك ببطء
  const [c1, c2] = BACK[hue] || BACK.default;
  const back = new T.Mesh(new T.SphereGeometry(120, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { a: { value: new T.Color(c1) }, b: { value: new T.Color(c2) }, t: { value: 0 } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); vec4 q = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position = q.xyww; }',
    fragmentShader: `uniform vec3 a; uniform vec3 b; uniform float t; varying vec3 p;
      float blob(vec3 c, float r){ return smoothstep(r, 0.0, distance(normalize(p), normalize(c))); }
      void main(){ vec3 c = mix(a, b, smoothstep(-0.55, 0.75, p.y)); float k = 0.0;
        k += blob(vec3(sin(t*.05)*.8, .25, -1.0), .75)*.55; k += blob(vec3(-1.0+.2*sin(t*.07), -.2, -.6), .6)*.4; k += blob(vec3(1.0, .1+.2*cos(t*.06), -.5), .55)*.4; k += blob(vec3(.2, .5, 1.0), .8)*.3;
        c += b*k*.9; gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` })); back.renderOrder = -10; back.frustumCulled = false; scene.add(back);
  // فقاعات بعيدة خارج التركيز
  const bn = 26, bp = new Float32Array(bn * 3); for (let i = 0; i < bn; i++) { const a = Math.random() * 6.283, r = 16 + Math.random() * 14; bp.set([Math.cos(a) * r, (Math.random() - 0.5) * 22, Math.sin(a) * r], i * 3); }
  const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(bp, 3));
  const bokeh = new T.Points(bg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color(c2).lerp(new T.Color(0xffffff), 0.35) } }, vertexShader: `void main(){ vec4 m = modelViewMatrix*vec4(position,1.0); gl_PointSize = ${(dpr * 900).toFixed(1)}/max(4.0,-m.z); gl_Position = projectionMatrix*m; }`, fragmentShader: 'uniform vec3 c; void main(){ float d = length(gl_PointCoord-.5); float e = smoothstep(.5,.44,d)*.10 + smoothstep(.5,.0,d)*.05; gl_FragColor = vec4(c, e);\n#include <colorspace_fragment>\n}' })); bokeh.renderOrder = -9; scene.add(bokeh);
  const veil = document.createElement('div'); veil.className = 'anim-veil'; host.append(veil);
  const fade = { _v: 0, get v() { return this._v; }, set v(x) { this._v = x; veil.style.opacity = String(x); } };

  const cam = { theta: 0.5, phi: 1.3, radius: 9, tx: 0, ty: 0, tz: 0, dTheta: 0, dPhi: 0, zoom: 1, spin: false, sway: 0 };
  const frames = new Set();
  let drag = null, idleAt = 0, alive = true, last = performance.now();
  const pts = new Map();
  const labels = [];
  // وسم HTML فوق نقطة في المشهد (يتبع الكاميرا). النص لاتيني قصير (30S, PBPs) فلا يحتاج ترجمة.
  function label(text, at, { color = '#6aa8ff', big = false } = {}) {
    const el = document.createElement('div'); el.className = big ? 'anim-lbl big' : 'anim-lbl'; el.dir = 'auto'; el.textContent = text; el.style.setProperty('--lc', color); host.append(el);
    const o = { el, at, op: 1, w: 0, h: 0 }; labels.push(o); return o;
  }
  const _v = new T.Vector3();
  const el = renderer.domElement;
  el.style.touchAction = 'none';
  const touch = () => { idleAt = performance.now(); };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag = { dT: cam.dTheta, dP: cam.dPhi, x: e.clientX, y: e.clientY, d: pinch() }; touch(); });
  const pinch = () => { const a = [...pts.values()]; return a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; };
  el.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size > 1) { const d = pinch(); if (drag && drag.d) { cam.zoom = Math.min(2.5, Math.max(0.35, cam.zoom * (drag.d / d))); drag.d = d; } touch(); return; }
    if (!drag) return;
    cam.dTheta = drag.dT + (e.clientX - drag.x) * 0.008; cam.dPhi = Math.max(-1.1, Math.min(1.1, drag.dP - (e.clientY - drag.y) * 0.006)); touch();
  });
  const up = (e) => { pts.delete(e.pointerId); drag = pts.size ? drag : null; touch(); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { e.preventDefault(); cam.zoom = Math.min(2.5, Math.max(0.35, cam.zoom * (e.deltaY > 0 ? 1.1 : 0.91))); touch(); }, { passive: false });

  let fit = 1; const size = { W: w, H: hh };
  const resize = () => { const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; size.W = W; size.H = H; host.classList.toggle('sm', W < 520); labels.forEach((o) => { o.w = 0; }); renderer.setSize(W, H, false); fit = Math.max(1, Math.min(1.9, 1.55 / (W / H))); camera.aspect = W / H; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  let seen = true, skip = false, slow = 16, heavy = 0, ratio = dpr;
  const io = new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; }); io.observe(host);
  function frame(now) {
    if (!alive) return;
    if (!host.isConnected) { dispose(); return; }
    // ما نرسم شي ما ينشاف، ووقت الوقوف نص السرعة يكفي (بطارية الجوال)
    if (!seen || (api.idle && !pts.size && now - idleAt > 1200 && (skip = !skip))) { if (!seen) last = now; requestAnimationFrame(frame); return; }
    const raw = now - last; const dt = Math.min(0.05, raw / 1000); last = now;
    // جهاز ضعيف: لو الفريمات ثقيلة ننزّل الدقة درجة بدل ما يقطّع
    if (!api.idle && raw < 400) { slow = slow * 0.95 + raw * 0.05; if (slow > 30 && ratio > 1 && ++heavy > 45) { ratio = Math.max(1, ratio * 0.78); renderer.setPixelRatio(ratio); resize(); heavy = 0; slow = 16; } else if (slow <= 30) heavy = 0; }
    if (cam.spin && !drag && now - idleAt > 2500) cam.dTheta += dt * 0.12;
    const th = cam.theta + cam.dTheta + cam.sway, ph = Math.max(0.2, Math.min(Math.PI - 0.2, cam.phi + cam.dPhi)), r = cam.radius * cam.zoom * fit;
    camera.position.set(cam.tx + r * Math.sin(ph) * Math.cos(th), cam.ty + r * Math.cos(ph), cam.tz + r * Math.sin(ph) * Math.sin(th));
    camera.lookAt(cam.tx, cam.ty, cam.tz);
    frames.forEach((f) => f(dt, now / 1000));
    camera.updateMatrixWorld();
    back.material.uniforms.t.value = now / 1000; bokeh.rotation.y += dt * 0.012;
    // أسماء الأجزاء: تتبع مكانها، وتبعد عن بعض، وما تطلع من الإطار
    const placed = [];
    for (const o of labels) {
      if (o.op < 0.02 || o.hide) { if (o.on !== 0) { o.el.style.opacity = '0'; o.on = 0; } continue; }
      if (o.at.isObject3D) o.at.getWorldPosition(_v); else _v.copy(typeof o.at === 'function' ? o.at() : o.at);
      _v.project(camera); if (_v.z >= 1) { o.el.style.opacity = '0'; o.on = 0; continue; }
      if (!o.w) { o.w = o.el.offsetWidth; o.h = o.el.offsetHeight; }
      let x = (_v.x * 0.5 + 0.5) * size.W, y = (-_v.y * 0.5 + 0.5) * size.H; x = Math.max(o.w / 2 + 6, Math.min(size.W - o.w / 2 - 6, x)); y = Math.max(o.h / 2 + 6, Math.min(size.H - o.h / 2 - 8, y));
      for (let k = 0; k < 6; k++) { const hit = placed.find((p) => Math.abs(p.x - x) < (p.w + o.w) / 2 + 4 && Math.abs(p.y - y) < (p.h + o.h) / 2 + 3); if (!hit) break; y = hit.y + (y >= hit.y && hit.y + hit.h * 2 < size.H ? 1 : -1) * ((hit.h + o.h) / 2 + 4); }
      placed.push({ x, y, w: o.w, h: o.h }); o.el.style.opacity = String(o.op); o.on = 1;
      o.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(0.6 + 0.4 * o.op).toFixed(2)})`;
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function dispose() {
    alive = false; ro.disconnect(); io.disconnect();
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
    renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss();
  }
  const api = {
    idle: false, T, scene, camera, cam, renderer, dispose, label, host, fade, onFrame: (f) => frames.add(f),
    zoom: (f) => { cam.zoom = Math.min(2.5, Math.max(0.35, cam.zoom * f)); touch(); },
    reset: () => { cam.dTheta = 0; cam.dPhi = 0; cam.zoom = 1; touch(); },
    setSpin: (on) => { cam.spin = on; },
  };
  requestAnimationFrame(frame);
  return api;
}
