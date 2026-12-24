// استوديو الأنيميشن: محرّك مشاهد كرتونية ثلاثية الأبعاد يُكتب فيه كل مشهد كـ«ممثلين + أحداث»، ومدة كل مشهد = مدة التعليق الصوتي.
// الزمن داخل المشهد كسر: من -1 إلى 0 = الجملة الافتتاحية، ومن 0 إلى 1 = شرح الخطوة. شرح كامل في docs/STUDIO.md
import { makeKit } from './studio-props.js';
import { fxFor, levelOf, thin } from '../core/sfx-map.js';

// زمن القراءة التقديري لو ما فيه ملف صوت
export const readTime = (t, lang) => Math.max(2.2, String(t).length / (lang === 'en' ? 14.5 : 11.5));
export const stepBeats = (def, lang, i) => { const s = (def.steps[lang] || def.steps.ar)[i]; const hk = def.hooks?.[i]?.[lang === 'en' ? 1 : 0]; return [...(hk ? [hk] : []), ...s.beats]; };

export function studio(def) {
  const out = { ...def, studio: true };
  out.steps = Object.fromEntries(['ar', 'en'].map((l) => [l, def.steps[l].map((s) => ({ ...s, text: s.beats.join(' ') }))]));
  out.scene = (kit) => buildScenes(out, kit);
  return out;
}

class Actor {
  constructor(st, g, o) {
    const { T } = st; this.st = st; this.prop = g; this.g = new T.Group(); this.b = new T.Group(); this.b.add(g); this.g.add(this.b);
    this._s = o.s ?? 1; this._k = o.hide ? 0.0001 : 1; this._op = 1; this.layers = []; this.float = o.float ?? 0; this.ph = st.K.rnd() * 6.28; this.spin = o.spin || 0;
    this.g.position.set(...(o.at || [0, 0, 0])); if (o.rot) this.g.rotation.set(...o.rot); if (o.flip) this.g.scale.x = -1; this.flip = o.flip ? -1 : 1; this.apply();
    this.mats = []; g.traverse((m) => { if (m.material && m.material.uniforms) this.mats.push(m.material); else if (m.material) this.mats.push(m.material); });
    this.ticks = []; g.traverse((m) => { if (m.tick) this.ticks.push(m.tick); });
    if (o.op != null) this.op = o.op;
  }
  apply() { const s = Math.max(0.0001, this._s * this._k); this.g.scale.set(s * this.flip, s, s); this.g.visible = this._k > 0.002 && this._op > 0.01; }
  get k() { return this._k; } set k(v) { this._k = v; this.apply(); }
  get s() { return this._s; } set s(v) { this._s = v; this.apply(); }
  get x() { return this.g.position.x; } set x(v) { this.g.position.x = v; } get y() { return this.g.position.y; } set y(v) { this.g.position.y = v; } get z() { return this.g.position.z; } set z(v) { this.g.position.z = v; }
  get rx() { return this.g.rotation.x; } set rx(v) { this.g.rotation.x = v; } get ry() { return this.g.rotation.y; } set ry(v) { this.g.rotation.y = v; } get rz() { return this.g.rotation.z; } set rz(v) { this.g.rotation.z = v; }
  get op() { return this._op; }
  set op(v) { this._op = v; for (const m of this.mats) { const b = m.userData.op ?? 1; if (m.uniforms) { m.uniforms.op.value = b * v; const tr = m.userData.shell || b * v < 0.995; if (m.transparent !== tr) { m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; } if (m.userData.ink) m.visible = v > 0.97; } else { m.transparent = true; m.opacity = b * v; } } this.apply(); }
  get glow() { return this._gl || 0; } set glow(v) { this._gl = v; for (const m of this.mats) if (m.uniforms && m.uniforms.glow) m.uniforms.glow.value = v; }
  paint() { let c = null, k = 0; for (const l of this.layers) if (l.v > 0.001) { if (!c) { c = l.c.clone(); k = l.v; } else { c.lerp(l.c, l.v); k = Math.max(k, l.v); } } for (const m of this.mats) if (m.uniforms && m.uniforms.tk) { m.uniforms.tk.value = k * 0.86; if (c) m.uniforms.tint.value.copy(c); } }
  part(name) { let r = null; this.prop.traverse((m) => { if (m[name] && !r) r = m[name]; }); return r; }
}

function buildScenes(def, kit) {
  const { T, scene, cam, onFrame, label, lang } = kit; const en = lang === 'en';
  const K = makeKit(T); const V = K.V; const acts = []; const sfx = [];
  const fade = kit.fade || { v: 0 }; const state = { act: 0 };
  def.acts.forEach((fn, i) => {
    const root = new T.Group(); root.visible = false; scene.add(root); K.reseed(11 + i * 97);
    const A = []; const ticks = []; const evs = []; const labels = [];
    const ev = (t, f) => evs.push([t, f]);
    const hit = (at, act, prop, k = 1) => sfx.push([at, fxFor(act, prop), levelOf(act) * k]);
    const mk = (g, o = {}) => { const a = new Actor({ T, K }, g, o); (o.in ? o.in.g : root).add(a.g); A.push(a); return a; };
    const pos = (p) => (p instanceof Actor ? [p.x, p.y, p.z] : p);
    const s = {
      K, T, V, en, kit, root, L: (ar, e) => (en ? e : ar), tick: (f) => ticks.push(f),
      // إضافة ممثل: الاسم من صندوق المجسمات، at المكان، s الحجم، hide مخفي حتى pop
      add: (name, o = {}) => { const { at, s: sc, hide, float, rot, spin, op, flip, in: inn, ...rest } = o; if (!K.P[name]) throw new Error('prop ' + name); const a = mk(K.P[name](rest), { at, s: sc, hide, float: float ?? 0.03, rot, spin, op, flip, in: inn }); a.kind = name; return a; },
      raw: (g, o) => mk(g, o),
      many: (name, n, f) => Array.from({ length: n }, (_, j) => s.add(name, typeof f === 'function' ? f(j) : f)),
      to: (t, a, v, d = 1, ease = 'power2.inOut') => { const q = Array.isArray(v) ? { x: v[0], y: v[1], z: v[2] ?? a.z } : v; ev(t, (tl, at) => tl.to(a, { ...q, duration: d, ease, immediateRender: false }, at)); return s; },
      pop: (t, a, { d = 0.7, st = 0.09, quiet } = {}) => { [].concat(a).forEach((x, j) => ev(t, (tl, at) => tl.to(x, { k: 1, duration: d, ease: 'back.out(2)', immediateRender: false }, at + j * st))); if (!quiet) { const L = [].concat(a); ev(t, (tl, at) => hit(at, 'pop', L[0]?.kind)); } return s; },
      out: (t, a, { d = 0.5, st = 0.05 } = {}) => { [].concat(a).forEach((x, j) => ev(t, (tl, at) => tl.to(x, { k: 0.0001, duration: d, ease: 'back.in(1.6)', immediateRender: false }, at + j * st))); ev(t, (tl, at) => hit(at, 'out')); return s; },
      size: (t, a, v, d = 1, ease = 'power2.inOut') => { const up = v >= (a._to ?? a._s ?? 1); a._to = v; ev(t, (tl, at) => hit(at, up ? 'grow' : 'shrink')); return s.to(t, a, { s: v }, d, ease); },
      op: (t, a, v, d = 0.8) => { [].concat(a).forEach((x) => s.to(t, x, { op: v }, d, 'power1.inOut')); return s; },
      glow: (t, a, v = 0.8, d = 0.6) => { if (v > 0.3) ev(t, (tl, at) => hit(at, 'glow')); [].concat(a).forEach((x) => s.to(t, x, { glow: v }, d)); return s; },
      tint: (t, a, c, d = 1, v = 1) => { [].concat(a).forEach((x) => { const l = { c: new T.Color(c), _v: 0, get v() { return this._v; }, set v(z) { this._v = z; x.paint(); } }; x.layers.push(l); ev(t, (tl, at) => tl.to(l, { v, duration: d, ease: 'power1.inOut', immediateRender: false }, at)); }); return s; },
      // حركة على مسار نقاط
      path: (t, a, pts, d = 2, ease = 'power1.inOut') => { const c = new T.CatmullRomCurve3(pts.map((p) => V(...p))); const o = { _u: 0, get u() { return this._u; }, set u(z) { this._u = z; const p = c.getPoint(Math.min(1, Math.max(0, z))); a.g.position.copy(p); } }; ev(t, (tl, at) => hit(at, 'path')); ev(t, (tl, at) => tl.to(o, { u: 1, duration: d, ease, immediateRender: false }, at)); return s; },
      shake: (t, a, amp = 0.08, d = 0.8) => { ev(t, (tl, at) => hit(at, 'shake')); [].concat(a).forEach((x) => { const o = { _p: 0, get p() { return this._p; }, set p(z) { this._p = z; x.b.position.x = Math.sin(z * 40) * amp * (1 - z); } }; ev(t, (tl, at) => { tl.to(o, { p: 1, duration: d, ease: 'none', immediateRender: false }, at); }); }); return s; },
      punch: (t, a, k = 1.18) => { ev(t, (tl, at) => hit(at, 'punch')); [].concat(a).forEach((x) => ev(t, (tl, at) => tl.to(x, { k, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, at))); return s; },
      set: (t, obj, v, d = 1, ease = 'power2.inOut') => { ev(t, (tl, at) => tl.to(obj, { ...v, duration: d, ease, immediateRender: false }, at)); return s; },
      snd: (t, n) => { ev(t, (tl, at) => hit(at, n)); return s; },
      // اسم على مكان أو ممثل: يظهر من t إلى t2
      lbl: (t, at, ar, e, { c = '#ffd24a', dy = 0, dx = 0, until = 9, big = false } = {}) => { const v = V(); const L = label(en ? (e ?? ar) : ar, () => { if (at instanceof Actor) { at.g.getWorldPosition(v); v.x += dx; v.y += dy; } else v.set(at[0] + dx, at[1] + dy, at[2] ?? 0); return v; }, { color: c, big }); L.op = 0; labels.push(L); ev(t, (tl, a) => tl.to(L, { op: 1, duration: 0.35, immediateRender: false }, a)); if (until < 2) ev(until, (tl, a) => tl.to(L, { op: 0, duration: 0.3, immediateRender: false }, a)); return s; },
      // تيار أجسام صغيرة على مسار: rate السرعة، op الظهور
      flow: ({ pts, n = 14, c = 0xff4655, geo, r = 0.2, spread = 0.35, rate = 0.12, op = 1, closed = false, spinr = 1 }) => {
        const cv = new T.CatmullRomCurve3(pts.map((p) => V(...p)), closed); const gg = geo === 'rbc' ? K.rbcGeo() : geo === 'drop' ? K.sph(1, 12, 10) : (geo || K.sph(1, 16, 12));
        const L = Array.from({ length: n }, (_, j) => ({ u: j / n, a: K.rnd() * 6.28, q: Math.sqrt(K.rnd()) * spread, w: K.rnd() * 6.28, k: 0.8 + K.rnd() * 0.4 })); const im = K.inst(gg, c, L.map(() => ({ p: [0, 0, 0] })), { ink: 0.9 }); im.instanceMatrix.setUsage(T.DynamicDrawUsage); root.add(im);
        const f = { rate, spread: 1, dens: op, size: 1, im, u: 0 }; const d = new T.Object3D(), p = V(), tg = V(), U = V(0, 1, 0), S = V();
        ticks.push((t, dt) => { f.u += dt * f.rate; im.visible = f.dens > 0.01; if (!im.visible) return; L.forEach((q, j) => { const u = ((q.u + f.u * q.k) % 1 + 1) % 1; cv.getPoint(u, p); cv.getTangent(u, tg); S.crossVectors(tg, U).normalize(); d.position.copy(p).addScaledVector(U, Math.sin(q.a) * q.q * f.spread).addScaledVector(S, Math.cos(q.a) * q.q * f.spread); d.rotation.set(q.w + t * spinr * 0.8, q.a + t * spinr * 0.6, 0); const e = closed ? 1 : Math.min(1, u * 9, (1 - u) * 9); d.scale.setScalar(j / n < f.dens ? Math.max(0.0001, r * f.size * e) : 0.0001); d.updateMatrix(); im.setMatrixAt(j, d.matrix); }); im.instanceMatrix.needsUpdate = true; });
        return f;
      },
      // جسيمات من نقطة لنقطة بين زمنين (إشارة، إفراز، تسرب)
      stream: (t0, t1, from, to, { c = 0xffd24a, n = 8, r = 0.1, arc = 0.5, rate = 0.55, spread = 0.2 } = {}) => { const a = pos(from), b = pos(to); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + arc, ((a[2] || 0) + (b[2] || 0)) / 2]; const f = s.flow({ pts: [[a[0], a[1], a[2] || 0], m, [b[0], b[1], b[2] || 0]], n, c, r, spread, rate, op: 0 }); ev(t0, (tl, at) => hit(at, 'stream')); ev(t0, (tl, at) => tl.to(f, { dens: 1, duration: 0.7, ease: 'none', immediateRender: false }, at)); if (t1 < 1) ev(t1, (tl, at) => tl.to(f, { dens: 0, duration: 0.6, ease: 'none', immediateRender: false }, at)); return f; },
      // انفجار جزيئات
      burst: (t, at, { c = 0xffd24a, n = 18, r = 0.12, R = 1.8, d = 1.3, up = 0 } = {}) => { const P0 = pos(at); const D = Array.from({ length: n }, () => { const a = K.rnd() * 6.28, b = Math.acos(2 * K.rnd() - 1); return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a) * 0.6, 0.5 + K.rnd() * 0.5]; }); const im = K.inst(K.sph(1, 12, 10), c, D.map(() => ({ p: [0, 0, 0] })), { ink: 0.8 }); im.visible = false; root.add(im); const o3 = new T.Object3D(); const o = { _p: 0, get p() { return this._p; }, set p(z) { this._p = z; im.visible = z > 0.001 && z < 0.999; D.forEach((q, j) => { const e = 1 - (1 - z) ** 3; o3.position.set(P0[0] + q[0] * R * e * q[3], P0[1] + q[1] * R * e * q[3] + up * z, (P0[2] || 0) + q[2] * R * e * q[3]); o3.scale.setScalar(Math.max(0.0001, r * q[3] * 1.5 * (1 - z * z))); o3.updateMatrix(); im.setMatrixAt(j, o3.matrix); }); im.instanceMatrix.needsUpdate = true; } }; ev(t, (tl, a) => { tl.to(o, { p: 1, duration: d, ease: 'none', immediateRender: false }, a); hit(a, 'burst'); }); return s; },
      // سهم يرسم نفسه
      arrow: (t, pts, { c = 0xffd24a, r = 0.07, d = 0.8, until } = {}) => { const cv = new T.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2] || 0))); const geo = new T.TubeGeometry(cv, 60, r, 10, false); const body = K.mesh(geo, c, {}); const tip = K.mesh(new T.ConeGeometry(r * 3, r * 6.5, 18), c, {}); const g = K.G(body, tip); const a = mk(g, {}); const N = geo.index.count; const up = V(0, 1, 0); const o = { _p: 0, get p() { return this._p; }, set p(z) { this._p = z; g.visible = z > 0.01; geo.setDrawRange(0, Math.floor(N * z / 60) * 60); cv.getPoint(z, tip.position); tip.quaternion.setFromUnitVectors(up, cv.getTangent(Math.min(0.999, z))); } }; o.p = 0; ev(t, (tl, at) => hit(at, 'arrow')); ev(t, (tl, at) => tl.to(o, { p: 1, duration: d, ease: 'power2.out', immediateRender: false }, at)); if (until) s.op(until, a, 0, 0.4); return a; },
      no: (t, at, { s: sc = 0.9, until } = {}) => { const p = pos(at); const a = s.add('cross', { at: [p[0], p[1], (p[2] || 0) + 1], s: sc, hide: true, float: 0 }); s.pop(t, a, { d: 0.5, quiet: true }); s.snd(t, 'no'); if (until) s.out(until, a); return s; },
      yes: (t, at, { s: sc = 0.9, until } = {}) => { const p = pos(at); const a = s.add('check', { at: [p[0], p[1], (p[2] || 0) + 1], s: sc, hide: true, float: 0 }); s.pop(t, a, { d: 0.5, quiet: true }); s.snd(t, 'yes'); if (until) s.out(until, a); return s; },
      // الكاميرا: r البعد، th حول المشهد (0 = أمام)، ph الارتفاع
      cam: (t, { x, y, z, r, th, ph } = {}, d = 1.6) => { const q = {}; if (x != null) q.tx = x; if (y != null) q.ty = y; if (z != null) q.tz = z; if (r != null) q.radius = r; if (th != null) q.theta = Math.PI / 2 - th; if (ph != null) q.phi = Math.PI / 2 - ph; ev(t, (tl, at) => tl.to(cam, { ...q, duration: d, ease: 'power2.inOut', immediateRender: false }, at)); return s; },
      start: {}, // وضع الكاميرا أول المشهد
    };
    fn(s); acts.push({ root, A, ticks, evs, labels, start: { x: 0, y: 0, z: 0, r: 10, th: 0, ph: 0.12, ...s.start } });
  });
  onFrame((dt, t) => {
    const a = acts[state.act]; if (!a) return;
    acts.forEach((q, i) => { q.root.visible = i === state.act; if (i !== state.act) q.labels.forEach((l) => { l.hide = true; }); else q.labels.forEach((l) => { l.hide = false; }); });
    for (const x of a.A) { if (x._k < 0.002) continue; if (x.float) { x.b.position.y = Math.sin(t * 1.6 + x.ph) * x.float; x.b.rotation.z = Math.sin(t * 1.1 + x.ph) * x.float * 0.6; } if (x.spin) x.b.rotation.y += dt * x.spin; for (const f of x.ticks) f(t); }
    for (const f of a.ticks) f(t, dt);
  });
  return {
    sfx,
    // durs[i] = { hook, body } بالثواني
    build(gsap, durs) {
      const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } }); let at = 0; sfx.length = 0;
      acts.forEach((a, i) => {
        const D = durs?.[i] || { hook: 3, body: stepBeats(def, lang, i).slice(1).reduce((n, b) => n + readTime(b, lang), 0) }; const full = D.hook + D.body; const f = (t) => at + (t < 0 ? D.hook * (1 + Math.max(-1, t)) : D.hook + Math.min(1, t) * D.body);
        tl.addLabel('step' + (i + 1), at);
        const c = a.start; const th = Math.PI / 2 - c.th, ph = Math.PI / 2 - c.ph;
        tl.set(state, { act: i, immediateRender: false }, at);
        // دخول بغطسة ثم انجراف بطيء مستمر، وخروج بتقريب داخل المشهد
        tl.set(cam, { tx: c.x, ty: c.y, tz: c.z, radius: c.r * (i ? 0.55 : 1.7), theta: th + (i ? 0.25 : -0.5), phi: ph - 0.12, immediateRender: false }, at);
        tl.to(cam, { radius: c.r, theta: th - 0.12, phi: ph, duration: 1.5, ease: 'power3.out', immediateRender: false }, at + 0.01);
        tl.set(fade, { v: i ? 1 : 0, immediateRender: false }, at); tl.to(fade, { v: 0, duration: 0.55, ease: 'power1.out', immediateRender: false }, at + 0.01);
        tl.to(cam, { sway: (i % 2 ? -1 : 1) * 0.16, duration: full * 0.94, ease: 'sine.inOut', immediateRender: false }, at + 0.02);
        a.evs.slice().sort((x, y) => x[0] - y[0]).forEach(([t, fnn]) => fnn(tl, Math.max(at + 0.02, f(t))));
        if (i) sfx.push([at + 0.02, fxFor('enter'), levelOf('enter')]);
        at += full;
        if (i < acts.length - 1) { tl.to(cam, { radius: '*=0.5', duration: 0.6, ease: 'power2.in', immediateRender: false }, at - 0.6); tl.to(fade, { v: 1, duration: 0.45, ease: 'power1.in', immediateRender: false }, at - 0.46); sfx.push([at - 0.5, fxFor('cut'), levelOf('cut')]); }
      });
      if (tl.duration() < at) tl.to({}, { duration: 0.01 }, at - 0.01);
      const keep = thin(sfx); sfx.length = 0; sfx.push(...keep); tl.total = at; return tl;
    },
  };
}
