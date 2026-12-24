// صندوق مجسمات الاستوديو: كل شيء كرتوني بحواف حبر، مرسوم بالكود (بدون ملفات خارجية).
// كل مجسم = دالة (K, خيارات) ترجع Group، وقد يحمل tick(t) لحركته الذاتية وparts لأجزائه.
const INK = 0x140a1e;

const VERT = `
varying vec3 vN; varying vec3 vV; varying vec3 vC;
void main(){
  vec4 p = vec4(position,1.0); vec3 n = normal; vC = vec3(1.0);
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vC = instanceColor;
  #endif
  vec4 mv = modelViewMatrix * p; vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform vec3 col; uniform float op; uniform float glow; uniform float shell; uniform vec3 tint; uniform float tk;
varying vec3 vN; varying vec3 vV; varying vec3 vC;
void main(){
  vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N; vec3 V = normalize(vV);
  vec3 L = normalize(vec3(0.45,0.85,0.62)); float d = dot(N,L)*0.5+0.5; float nv = max(dot(N,V),0.0);
  vec3 c = mix(col*vC, tint, tk);
  vec3 dark = c*vec3(0.50,0.42,0.66);
  vec3 o = mix(dark, c*vec3(0.80,0.76,0.90), smoothstep(0.34,0.38,d));
  o = mix(o, c, smoothstep(0.60,0.64,d));
  o = mix(o, min(c*1.12+0.10, vec3(1.0)), smoothstep(0.86,0.89,d));
  float sp = pow(max(dot(N,normalize(L+V)),0.0), 60.0); o += vec3(0.55)*smoothstep(0.45,0.55,sp);
  o = mix(o, c*1.15+0.08, glow);
  o += c*0.22*smoothstep(0.62,0.74,1.0-nv)*(1.0-shell);
  float a = op;
  if(shell > 0.5){
    float r = 1.0-nv; a = op*mix(0.20,0.95,smoothstep(0.45,0.80,r));
    o = mix(o, vec3(0.08,0.04,0.12), smoothstep(0.86,0.90,r)*0.85);
    a = max(a, op*smoothstep(0.45,0.55,sp)*0.9);
  }
  gl_FragColor = vec4(o, a);
  #include <colorspace_fragment>
}`;
const OVERT = `
uniform float w;
void main(){
  vec4 p = vec4(position,1.0); vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  vec4 mv = modelViewMatrix * p; vec3 vn = normalize(normalMatrix * n);
  mv.xyz += vn * w * clamp(-mv.z, 2.0, 30.0) * 0.0042;
  gl_Position = projectionMatrix * mv;
}`;
const OFRAG = `uniform vec3 col; uniform float op; void main(){ gl_FragColor = vec4(col, op);
  #include <colorspace_fragment>
}`;

export function makeKit(T) {
  const K = { T, INK };
  const V = K.V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  K.mat = (c, { op = 1, glow = 0, shell = false, side } = {}) => {
    const m = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: side ?? (shell ? T.FrontSide : T.DoubleSide), transparent: shell || op < 1, depthWrite: !shell && op >= 1,
      uniforms: { col: { value: new T.Color(c) }, op: { value: op }, glow: { value: glow }, shell: { value: shell ? 1 : 0 }, tint: { value: new T.Color(0xffffff) }, tk: { value: 0 } } });
    m.userData = { op, shell }; return m;
  };
  K.ink = (w = 1) => { const m = new T.ShaderMaterial({ vertexShader: OVERT, fragmentShader: OFRAG, side: T.BackSide, uniforms: { col: { value: new T.Color(INK) }, op: { value: 1 }, w: { value: w } } }); m.userData = { op: 1, ink: true }; return m; };
  // جسم + حافة حبر
  K.mesh = (geo, c, o = {}) => {
    const m = new T.Mesh(geo, K.mat(c, o));
    if (!o.shell && o.ink !== 0 && !(o.op < 1)) { const e = new T.Mesh(geo, K.ink(o.ink ?? 1)); m.add(e); }
    if (o.shell) m.renderOrder = 2;
    if (o.p) m.position.set(...o.p); if (o.s) (Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s)); if (o.rot) m.rotation.set(...o.rot);
    return m;
  };
  K.inst = (geo, c, list, o = {}) => {
    const M = K.mat(c, o); const im = new T.InstancedMesh(geo, M, list.length); const d = new T.Object3D(); im.frustumCulled = false;
    list.forEach((q, i) => { d.position.set(...q.p); d.rotation.set(...(q.rot || [0, 0, 0])); Array.isArray(q.s) ? d.scale.set(...q.s) : d.scale.setScalar(q.s ?? 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    if (o.ink !== 0 && !o.shell) { const e = new T.InstancedMesh(geo, K.ink(o.ink ?? 1), list.length); e.instanceMatrix = im.instanceMatrix; e.frustumCulled = false; im.add(e); }
    return im;
  };
  const G = (...a) => { const g = new T.Group(); a.flat().forEach((x) => x && g.add(x)); return g; };
  K.G = G;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; K.rnd = rnd; K.reseed = (n) => { seed = n; };
  // أشكال أساسية
  const sph = (r = 1, w = 32, h = 22) => new T.SphereGeometry(r, w, h);
  const cap = (r, l, n = 20) => new T.CapsuleGeometry(r, l, 8, n);
  const cyl = (a, b, h, n = 28, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open);
  const tor = (r, t, a = Math.PI * 2) => new T.TorusGeometry(r, t, 14, 48, a);
  const tube = (pts, r, seg) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => (Array.isArray(p) ? V(...p) : p))), seg || Math.max(20, pts.length * 12), r, 12, false);
  const rbox = (w, h, d, r = 0.12) => {
    const n = 8; const g = new T.BoxGeometry(w, h, d, n, n, n); const p = g.attributes.position, nn = g.attributes.normal; const v = V(), c = V(); r = Math.min(r, w / 2, h / 2, d / 2);
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r; const q = (x, m, i) => { const k = Math.abs(x) / m; return Math.sign(x) * (k > 0.7 ? i + (k - 0.75) * 4 * r : k / 0.75 * i); };
    for (let i = 0; i < p.count; i++) { v.set(q(p.getX(i), w / 2, hw), q(p.getY(i), h / 2, hh), q(p.getZ(i), d / 2, hd)); c.set(Math.max(-hw, Math.min(hw, v.x)), Math.max(-hh, Math.min(hh, v.y)), Math.max(-hd, Math.min(hd, v.z))); v.sub(c); if (v.lengthSq() < 1e-9) v.set(nn.getX(i), nn.getY(i), nn.getZ(i)); v.normalize(); nn.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); }
    return g;
  };
  // كرة عضوية ناعمة (بدون تكسّر)
  const org = (r, amp = 0.08, sd = 1, sc = [1, 1, 1], w = 40, h = 28) => {
    const g = sph(r, w, h), p = g.attributes.position, v = V();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = v.clone().divideScalar(r); const n = Math.sin(a.x * 3.1 + sd) * Math.cos(a.y * 2.7 + sd * 1.7) + Math.sin(a.z * 3.3 + sd * 0.6) * 0.6; v.multiplyScalar(1 + amp * n); p.setXYZ(i, v.x * sc[0], v.y * sc[1], v.z * sc[2]); }
    g.computeVertexNormals(); return g;
  };
  const extr = (pts, d = 0.4, b = 0.08) => { const s = new T.Shape(); s.moveTo(...pts[0]); if (pts[0].length === 2 && pts[1].length === 2) pts.slice(1).forEach((p) => s.lineTo(...p)); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 24 }); g.translate(0, 0, -d / 2); return g; };
  Object.assign(K, { sph, cap, cyl, tor, tube, rbox, org, extr });
  const M = K.mesh;
  const P = K.P = {};

  // وجه كرتوني: mood = calm | angry | dead | happy
  const face = K.face = (r = 1, { mood = 'calm', y = 0.15, k = 1 } = {}) => {
    const g = G(); const ez = r * 0.93; const ex = r * 0.3, es = r * 0.15 * k;
    [-1, 1].forEach((s) => {
      if (mood === 'dead') { [0.8, -0.8].forEach((a) => g.add(M(rbox(es * 2, es * 0.5, es * 0.4, es * 0.15), 0x1a1026, { ink: 0, p: [s * ex, r * y, ez], rot: [0, 0, a] }))); return; }
      g.add(M(sph(es, 16, 12), 0xffffff, { p: [s * ex, r * y, ez], ink: 0.7, s: [1, 1.15, 0.55] }), M(sph(es * 0.55, 12, 10), 0x1a1026, { ink: 0, p: [s * ex, r * y - es * 0.05, ez + es * 0.45] }), M(sph(es * 0.18, 8, 6), 0xffffff, { ink: 0, glow: 1, p: [s * ex + es * 0.2, r * y + es * 0.25, ez + es * 0.95] }));
      if (mood === 'angry') g.add(M(rbox(es * 2.2, es * 0.5, es * 0.5, es * 0.2), 0x1a1026, { ink: 0, p: [s * ex, r * y + es * 1.3, ez + es * 0.3], rot: [0, 0, s * 0.45] }));
    });
    const sm = mood === 'happy' || mood === 'calm'; g.add(M(tor(r * 0.13, r * 0.028, Math.PI), 0x1a1026, { ink: 0, p: [0, r * y - r * (sm ? 0.24 : 0.36), ez + r * 0.04], rot: [0, 0, sm ? Math.PI : 0] }));
    return g;
  };
  const nuc = (c, list) => list.map(([x, y, z, r]) => M(sph(r, 22, 16), c, { p: [x, y, z], ink: 0.8 }));

  /* ===== خلايا ===== */
  P.cell = ({ c = 0xf4a6c0, r = 1, n = 0x7a3fb0, nr = 0.38, nx = 0, ny = 0, mood, amp = 0.04, sd = 1, dots = 0, solid = false, sc } = {}) => {
    const g = G(M(org(r, amp, sd, sc), c, { shell: !solid }));
    if (!solid) g.add(M(org(r * 0.97, amp, sd, sc, 24, 16), c, { op: 0.32, ink: 0 }));
    if (nr) { const u = M(sph(r * nr, 24, 18), n, { p: [r * nx, r * ny, 0] }); g.add(u); g.nucleus = u; u.add(M(sph(r * nr * 0.28, 12, 10), 0xffffff, { op: 0.5, ink: 0, p: [r * nr * 0.35, r * nr * 0.3, r * nr * 0.75] })); }
    if (dots) g.add(K.inst(sph(r * 0.07, 10, 8), n, Array.from({ length: dots }, () => { const a = rnd() * 6.28, b = rnd() * 3.14, q = r * (0.55 + rnd() * 0.25); return { p: [q * Math.sin(b) * Math.cos(a), q * Math.cos(b), q * Math.sin(b) * Math.sin(a)], s: 0.7 + rnd() * 0.7 }; }), { ink: 0.6 }));
    if (mood) { const f = face(r, { mood, y: nr ? -0.3 : 0.1 }); g.add(f); }
    return g;
  };
  P.neutro = ({ mood = 'angry', r = 1 } = {}) => { const g = G(M(org(r, 0.05, 3), 0xffe3ec, { shell: true }), M(org(r * 0.96, 0.05, 3, undefined, 24, 16), 0xffd3e2, { op: 0.4, ink: 0 }), nuc(0x7d4bd6, [[-0.38 * r, 0.25 * r, 0.1, 0.27 * r], [0.05 * r, 0.42 * r, 0.1, 0.27 * r], [0.42 * r, 0.18 * r, 0.1, 0.25 * r]])); g.add(face(r, { mood, y: -0.18, k: 0.9 })); return g; };
  P.macro = ({ mood = 'happy', r = 1, c = 0xffb25e } = {}) => {
    const g = G(); const b = M(org(r, 0.13, 5), c, { solid: true }); g.add(b); const arms = [];
    [[-1, 0.35, 0.5], [1, 0.45, -0.4], [-0.85, -0.6, 2.3], [0.9, -0.55, -2.2], [0, 1, 0]].forEach(([x, y, a], i) => { const m = M(org(r * 0.34, 0.12, i + 2, [1, 1.5, 1], 20, 14), c, { p: [x * r * 0.85, y * r * 0.85, 0], rot: [0, 0, a] }); arms.push(m); g.add(m); });
    g.add(face(r * 1.05, { mood, y: 0.12, k: 1.15 })); g.tick = (t) => arms.forEach((m, i) => { m.scale.y = 1 + Math.sin(t * 2.2 + i * 1.7) * 0.16; }); return g;
  };
  P.mono = (o = {}) => P.cell({ c: 0xbcd0ff, n: 0x4a5fd0, nr: 0.5, nx: 0.12, ny: 0.15, mood: 'calm', ...o });
  P.lympho = (o = {}) => P.cell({ c: 0x8fd8ff, n: 0x3a4fc4, nr: 0.62, ny: 0.15, mood: 'calm', ...o });
  P.plasma = (o = {}) => P.cell({ c: 0xc79bff, n: 0x5a2f9e, nr: 0.36, nx: -0.4, ny: 0.2, sc: [1.25, 1, 1], mood: 'happy', ...o });
  P.mast = (o = {}) => P.cell({ c: 0xffc46b, n: 0x6b3fa0, nr: 0.34, ny: 0.25, dots: 34, mood: 'calm', ...o });
  P.tumor = ({ r = 1, mood = 'angry' } = {}) => { const g = G(M(org(r, 0.16, 9), 0xe8465e), nuc(0x7a1236, [[-0.55 * r, 0.55 * r, 0.55 * r, 0.3 * r]])); for (let i = 0; i < 9; i++) { const a = i * 2.4, b = 0.5 + (i % 3) * 0.75; g.add(M(sph(r * 0.26, 16, 12), 0xff6f7f, { p: [Math.sin(b) * Math.cos(a) * r * 0.95, Math.cos(b) * r * 0.95 * (i % 2 ? 1 : -1), Math.sin(b) * Math.sin(a) * r * 0.75] })); } g.add(face(r * 1.12, { mood, y: 0.0, k: 1.1 })); return g; };
  P.tcell = ({ r = 0.3 } = {}) => { const g = G(M(org(r, 0.14, 4, undefined, 18, 14), 0xf0596d)); g.add(M(sph(r * 0.42, 12, 10), 0x7a1236, { p: [0, 0, r * 0.72], ink: 0 })); return g; };
  const rbcGeo = () => new T.LatheGeometry([[0.001, 0.09], [0.25, 0.1], [0.5, 0.2], [0.78, 0.26], [0.97, 0.16], [1, 0], [0.97, -0.16], [0.78, -0.26], [0.5, -0.2], [0.25, -0.1], [0.001, -0.09]].map(([x, y]) => new T.Vector2(x, y)), 26);
  K.rbcGeo = rbcGeo;
  P.rbc = ({ r = 0.4, c = 0xff4655 } = {}) => { const m = M(rbcGeo(), c, { s: r }); return G(m); };
  P.plate = ({ r = 0.3, c = 0xfff0c9, active = false } = {}) => { const g = G(M(org(r, 0.12, 6, [1.1, 0.55, 1.1], 20, 14), c)); if (active) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; g.add(M(cap(r * 0.11, r * 0.6, 8), c, { p: [Math.cos(a) * r * 1.25, 0, Math.sin(a) * r * 1.25], rot: [0, -a, Math.PI / 2], ink: 0.7 })); } return g; };
  P.fibro = ({ c = 0x8fe0b8 } = {}) => G(M(org(0.42, 0.05, 2, [3, 0.7, 0.8]), c), nuc(0x2f8f6a, [[0, 0, 0.26, 0.17]]));
  P.epi = ({ n = 6, c = 0xffb7a8, w = 0.8, h = 0.9 } = {}) => { const g = G(); for (let i = 0; i < n; i++) g.add(M(rbox(w * 0.96, h, 0.9, 0.18), c, { p: [(i - (n - 1) / 2) * w, 0, 0] }), M(sph(0.17, 14, 10), 0x8a3f8f, { p: [(i - (n - 1) / 2) * w, -0.05, 0.42] })); return g; };
  P.giant = ({ mode = 'langhans', r = 1.5 } = {}) => {
    const g = G(M(org(r, 0.07, 8), 0xf3a9c4, { shell: true }), M(org(r * 0.97, 0.07, 8), 0xf3a9c4, { op: 0.5, ink: 0 })); const L = [];
    if (mode === 'langhans') for (let i = 0; i < 11; i++) { const a = -0.45 + i / 10 * (Math.PI + 0.9); L.push([Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74, 0.35, r * 0.14]); }
    else for (let i = 0; i < 11; i++) { const a = i * 2.4, q = r * 0.1 * Math.sqrt(i + 0.5) * 1.5; L.push([Math.cos(a) * q, Math.sin(a) * q, 0.35, r * 0.14]); }
    g.add(...nuc(0x4b3fc0, L)); return g;
  };
  P.neuron = ({ c = 0xa9c4ff } = {}) => { const g = G(M(org(0.6, 0.1, 3), c)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.3; g.add(M(tube([[Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0], [Math.cos(a) * 0.95, Math.sin(a) * 0.95 + 0.1, 0.1], [Math.cos(a + 0.2) * 1.35, Math.sin(a + 0.2) * 1.35, 0]], 0.07), c)); } g.add(face(0.66, { mood: 'calm' })); return g; };
  P.muscle = ({ c = 0xe86a6a, l = 2.4 } = {}) => { const g = G(); for (let i = 0; i < 3; i++) g.add(M(org(0.32, 0.03, i, [l / 0.64, 1, 1]), c, { p: [0, (i - 1) * 0.52, 0] }), M(sph(0.14, 12, 10), 0x8a2f4f, { p: [0, (i - 1) * 0.52, 0.27] })); return g; };

  /* ===== ميكروبات ===== */
  P.bact = ({ c = 0x6fd98a, len = 1.1, r = 0.45, flag = true, mood = 'calm', shell = false } = {}) => {
    const g = G(M(cap(r, len), c, { rot: [0, 0, Math.PI / 2], shell })); if (shell) g.add(M(cap(r * 0.95, len, 14), c, { rot: [0, 0, Math.PI / 2], op: 0.28, ink: 0 }));
    const F = []; if (flag) [-0.18, 0.05, 0.25].forEach((y, i) => { const m = M(tube([[0, 0, 0], [-0.35, 0.14, 0], [-0.7, -0.14, 0], [-1.05, 0.12, 0], [-1.4, -0.05, 0]], 0.035), c, { p: [-len / 2 - r * 0.85, y, 0] }); F.push(m); g.add(m); });
    if (mood) { const f = face(r, { mood, k: 1.15 }); f.position.set(len * 0.32, 0, 0.02); g.add(f); }
    g.tick = (t) => F.forEach((m, i) => { m.rotation.x = t * 7 + i * 2; }); return g;
  };
  P.coccus = ({ c = 0xb58cff, r = 0.36, mood } = {}) => { const g = G(M(sph(r), c)); if (mood) g.add(face(r, { mood, k: 1.2 })); return g; };
  P.cluster = ({ c = 0xb58cff, n = 7, r = 0.3 } = {}) => { const g = G(); for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * 1.05 * Math.sqrt(i) * 1.05; g.add(M(sph(r), c, { p: [Math.cos(a) * q, Math.sin(a) * q, (i % 2) * 0.2] })); } return g; };
  P.virus = ({ c = 0xff7a59, r = 0.5, spikes = 26, mood, env = true } = {}) => {
    const g = G(M(env ? org(r, 0.02, 1) : new T.IcosahedronGeometry(r, 0), c)); const L = []; for (let i = 0; i < spikes; i++) { const y = 1 - 2 * (i + 0.5) / spikes, a = i * 2.39996, q = Math.sqrt(1 - y * y); const n = V(q * Math.cos(a), y, q * Math.sin(a)); const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); L.push({ p: n.clone().multiplyScalar(r * 1.16).toArray(), rot: [e.x, e.y, e.z], n }); }
    if (spikes) { g.add(K.inst(cyl(r * 0.045, r * 0.045, r * 0.34, 8), 0xffd7a8, L, { ink: 0.7 }), K.inst(sph(r * 0.1, 10, 8), 0xffe9b0, L.map((q) => ({ p: q.n.clone().multiplyScalar(r * 1.36).toArray() })), { ink: 0.8 })); }
    if (mood) g.add(face(r, { mood, k: 1.2 })); return g;
  };
  P.capsid = ({ c = 0xffa45e, r = 0.6 } = {}) => { const g = G(M(new T.IcosahedronGeometry(r, 0), c, { op: 0.45, ink: 0 }), new T.LineSegments(new T.EdgesGeometry(new T.IcosahedronGeometry(r, 0)), new T.LineBasicMaterial({ color: 0xfff1d0 }))); return g; };
  P.yeast = ({ c = 0xffe08a, bud = true, mood = 'calm', r = 0.6 } = {}) => { const g = G(M(org(r, 0.03, 2, [1, 1.15, 1]), c)); if (bud) { const b = M(org(r * 0.5, 0.03, 3), c, { p: [r * 0.75, r * 0.95, 0] }); g.add(b); g.bud = b; } if (mood) g.add(face(r, { mood })); return g; };
  // خيوط فطرية: زاوية تفرّع وفواصل
  P.hypha = ({ c = 0x8fe3a0, ang = 0.4, septa = true, w = 0.13, depth = 3, len = 1.25, wob = 0 } = {}) => {
    const g = G(); const go = (x, y, a, d, l) => { const x2 = x + Math.sin(a) * l, y2 = y + Math.cos(a) * l; const mx = (x + x2) / 2 + wob * 0.18, my = (y + y2) / 2; g.add(M(tube([[x, y, 0], [mx, my, d % 2 * 0.1], [x2, y2, 0]], w * (wob ? 0.85 + 0.3 * (d % 2) : 1)), c)); if (septa) [0.33, 0.66].forEach((k) => g.add(M(cyl(w * 1.12, w * 1.12, 0.05, 16), 0x2f7a4a, { p: [x + (x2 - x) * k, y + (y2 - y) * k, 0], rot: [0, 0, -a], ink: 0.6 }))); g.add(M(sph(w * 1.05, 14, 10), c, { p: [x2, y2, 0] })); if (d > 0) { go(x2, y2, a - ang, d - 1, l * 0.8); go(x2, y2, a + ang, d - 1, l * 0.8); } };
    go(0, 0, 0, depth - 1, len); return g;
  };
  P.conidia = () => { const g = G(M(cyl(0.09, 0.09, 1.2, 12), 0x8fe3a0, { p: [0, -0.7, 0] }), M(sph(0.32), 0x8fe3a0)); const L = []; for (let i = 0; i < 46; i++) { const y = 1 - i / 46 * 1.35, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - y * y)); L.push({ p: [q * Math.cos(a) * 0.5, y * 0.5, q * Math.sin(a) * 0.5], s: 1 }); } g.add(K.inst(sph(0.085, 10, 8), 0x4fbf7a, L, { ink: 0.7 })); return g; };
  P.worm = ({ c = 0xffd0a0, len = 2.4, r = 0.13 } = {}) => { const N = 18; const g = G(); const seg = []; for (let i = 0; i < N; i++) { const m = M(sph(r * (1 - Math.abs(i / (N - 1) - 0.45) * 0.55), 14, 10), c, { ink: 0.9 }); m.position.x = (i / (N - 1) - 0.5) * len; seg.push(m); g.add(m); } g.tick = (t) => seg.forEach((m, i) => { m.position.y = Math.sin(t * 3 + i * 0.55) * r * 1.9; }); g.add(M(sph(r * 0.3, 8, 6), 0x1a1026, { ink: 0, p: [len * 0.46, r * 0.6, r * 0.7] })); return g; };
  P.mosq = () => { const D = 0x4a4066; const g = G(M(org(0.3, 0.03, 1, [1, 1, 1]), D, { p: [0.45, 0.1, 0] }), M(sph(0.24), D, { p: [0, 0, 0], s: [1.2, 1.1, 1] }), M(org(0.24, 0.02, 2, [2.6, 0.9, 0.9]), 0x9a5f7f, { p: [-0.7, -0.12, 0], rot: [0, 0, 0.25] }), M(cyl(0.035, 0.02, 0.9, 8), 0x2a2038, { p: [0.72, -0.35, 0], rot: [0, 0, 0.4] })); [-1, 1].forEach((s) => g.add(M(sph(0.1, 12, 10), 0xffffff, { p: [0.56, 0.2, s * 0.17], ink: 0.6 }), M(sph(0.05, 8, 6), 0x1a1026, { ink: 0, p: [0.63, 0.2, s * 0.21] }))); const W = [-1, 1].map((s) => { const m = M(org(0.5, 0, 1, [1.5, 0.05, 0.55]), 0xcfe8ff, { op: 0.6, ink: 0, p: [-0.35, 0.4, s * 0.35] }); g.add(m); return m; }); for (let i = 0; i < 3; i++) [-1, 1].forEach((s) => g.add(M(tube([[0, -0.1, s * 0.15], [(i - 1) * 0.35, 0.1, s * 0.6], [(i - 1) * 0.55, -0.75, s * 0.75]], 0.025), 0x2a2038, { ink: 0.5 }))); g.tick = (t) => W.forEach((m, i) => { m.rotation.x = (i ? 1 : -1) * (0.3 + Math.sin(t * 40) * 0.5); }); return g; };
  P.tropho = () => { const g = G(M(org(0.6, 0.05, 2, [0.8, 1.2, 0.45]), 0x9be8c0), nuc(0x2f7a5a, [[-0.2, 0.25, 0.3, 0.13], [0.2, 0.25, 0.3, 0.13]])); const F = []; [-0.3, -0.1, 0.1, 0.3].forEach((x) => { const m = M(tube([[0, 0, 0], [0.08, -0.3, 0], [-0.08, -0.6, 0], [0.06, -0.9, 0]], 0.025), 0x9be8c0, { p: [x, -0.6, 0], ink: 0.6 }); F.push(m); g.add(m); }); g.tick = (t) => F.forEach((m, i) => { m.rotation.z = Math.sin(t * 6 + i) * 0.35; }); return g; };
  P.cyst = () => G(M(org(0.5, 0.01, 1, [0.85, 1.1, 0.85]), 0xc8f0a8, { shell: true }), M(org(0.42, 0.01, 1, [0.8, 1.1, 0.8]), 0x9bd880, { op: 0.6, ink: 0 }), nuc(0x2f7a3a, [[-0.13, 0.2, 0.2, 0.09], [0.13, 0.2, 0.2, 0.09], [-0.12, -0.12, 0.2, 0.09], [0.13, -0.1, 0.2, 0.09]]));

  /* ===== جزيئات ===== */
  P.pill = ({ c = 0xff9f43, c2 = 0xffffff, s = 1 } = {}) => { const r = 0.2 * s, l = 0.42 * s; const g = G(M(cap(r, l), c2, { rot: [0, 0, Math.PI / 2] }), M(cyl(r * 1.06, r * 1.06, l * 0.62, 22), c, { rot: [0, 0, Math.PI / 2], p: [-l * 0.3, 0, 0] }), M(sph(r * 1.06, 22, 14), c, { p: [-l * 0.6, 0, 0] })); return g; };
  P.mol = ({ c = 0xffd24a, r = 0.2 } = {}) => G(M(sph(r, 18, 14), c));
  P.prot = ({ c = 0x7fb0ff, r = 0.6, mood, sd = 3, amp = 0.16 } = {}) => { const g = G(M(org(r, amp, sd), c)); if (mood) g.add(face(r * 1.08, { mood })); return g; };
  // إنزيم بفم يقضم
  P.enz = ({ c = 0xb58cff, r = 0.6, mood = 'happy', chomp = true } = {}) => { const g = G(); const up = M(new T.SphereGeometry(r, 28, 14, 0, 6.283, 0, 1.57), c), dn = M(new T.SphereGeometry(r, 28, 14, 0, 6.283, 0, 1.57), c, { rot: [Math.PI, 0, 0] }); const ma = () => M(new T.CircleGeometry(r * 0.98, 28), 0x6a1f3f, { ink: 0, rot: [Math.PI / 2, 0, 0] }); const U = G(up, ma()), D = G(dn, ma()); g.add(U, D); const e = G(); [-1, 1].forEach((s) => e.add(M(sph(r * 0.17, 14, 10), 0xffffff, { p: [r * 0.5, r * 0.62, s * r * 0.36 + 0.02], ink: 0.7 }), M(sph(r * 0.09, 10, 8), 0x1a1026, { ink: 0, p: [r * 0.62, r * 0.64, s * r * 0.42] }))); e.rotation.y = -0.5; U.add(e); g.rotation.y = -0.35; g.k = 1; g.tick = (t) => { const a = chomp ? (0.12 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6))) * g.k : 0.25 * g.k; U.rotation.z = a; D.rotation.z = -a; }; const o = G(g); o.tick = g.tick; o.jaw = g; return o; };
  P.recep = ({ c = 0x62c8ff, h = 1.1 } = {}) => G(M(cyl(0.11, 0.11, h, 14), c, { p: [0, -h / 2, 0] }), M(tor(0.3, 0.1, Math.PI), c, { p: [0, 0.3, 0], rot: [0, 0, Math.PI] }), M(sph(0.12, 14, 10), c, { p: [-0.3, 0.3, 0] }), M(sph(0.12, 14, 10), c, { p: [0.3, 0.3, 0] }));
  P.ab = ({ c = 0x9be36a, s = 1 } = {}) => G(M(cap(0.09 * s, 0.5 * s, 12), c, { p: [0, -0.35 * s, 0] }), M(cap(0.09 * s, 0.42 * s, 12), c, { p: [-0.24 * s, 0.22 * s, 0], rot: [0, 0, 0.75] }), M(cap(0.09 * s, 0.42 * s, 12), c, { p: [0.24 * s, 0.22 * s, 0], rot: [0, 0, -0.75] }));
  P.pore = ({ c = 0x62e3d0, r = 0.45, h = 0.7 } = {}) => { const g = G(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.add(M(cap(r * 0.38, h * 0.55, 12), c, { p: [Math.cos(a) * r, 0, Math.sin(a) * r] })); } return g; };
  P.mem = ({ w = 9, d = 2.4, gap = 0, c = 0xffb86b, c2 = 0xffe0b0, erg } = {}) => {
    const H = [], TL = [], E = []; const st = 0.42; for (let x = -w / 2; x <= w / 2; x += st) for (let z = -d / 2; z <= d / 2; z += st) { if (gap && Math.hypot(x, z) < gap) continue; H.push({ p: [x, 0.42, z] }, { p: [x, -0.42, z] }); TL.push({ p: [x - 0.06, 0.2, z] }, { p: [x + 0.06, 0.2, z] }, { p: [x - 0.06, -0.2, z] }, { p: [x + 0.06, -0.2, z] }); if (erg && rnd() < 0.16) E.push({ p: [x + 0.2, 0.18, z] }); }
    const g = G(K.inst(sph(0.19, 14, 10), c, H), K.inst(cyl(0.035, 0.035, 0.4, 6), c2, TL, { ink: 0 })); if (E.length) g.add(K.inst(cap(0.09, 0.35, 10), erg, E, { ink: 0.7 })); return g;
  };
  P.dna = ({ turns = 2.2, h = 4, r = 0.5, a = 0xffd24a, b = 0x62e3b4, n = 30, one = false } = {}) => { const A = [], B = [], R = []; for (let i = 0; i < n; i++) { const t = i / (n - 1), g = t * turns * 6.283, y = (t - 0.5) * h; A.push([Math.cos(g) * r, y, Math.sin(g) * r]); B.push([-Math.cos(g) * r, y, -Math.sin(g) * r]); if (i % 2 === 0) R.push({ p: [Math.cos(g) * r / 2, y, Math.sin(g) * r / 2], rot: [0, -g, Math.PI / 2] }); } const g = G(M(tube(A, 0.09, 120), a), K.inst(cyl(0.05, 0.05, r, 8), 0xff8fb0, R, { ink: 0.6 })); if (!one) g.add(M(tube(B, 0.09, 120), b), K.inst(cyl(0.05, 0.05, r, 8), 0x8fb8ff, R.map((q) => ({ p: [-q.p[0], q.p[1], -q.p[2]], rot: q.rot })), { ink: 0.6 })); const o = G(g); o.tick = (t) => { g.rotation.y = t * 0.5; }; return o; };
  P.rna = ({ len = 4, c = 0xff7a6b, n = 14, amp = 0.18 } = {}) => { const pt = Array.from({ length: n }, (_, i) => [(i / (n - 1) - 0.5) * len, Math.sin(i * 0.9) * amp, 0]); return G(M(tube(pt, 0.06, 90), c), K.inst(cap(0.05, 0.16, 8), 0xffd9a0, pt.map((p) => ({ p: [p[0], p[1] + 0.19, 0] })), { ink: 0.6 })); };
  P.helixbar = ({ c = 0xffc56b, len = 1.4 } = {}) => { const pt = Array.from({ length: 40 }, (_, i) => [(i / 39 - 0.5) * len, Math.cos(i * 0.75) * 0.13, Math.sin(i * 0.75) * 0.13]); return G(M(tube(pt, 0.055, 100), c)); };
  P.sheet = ({ c = 0xffa45e, n = 5, len = 3.2 } = {}) => { const g = G(); for (let i = 0; i < n; i++) { const pt = Array.from({ length: 9 }, (_, k) => [(k / 8 - 0.5) * len, (k % 2) * 0.22, 0]); const m = M(tube(pt, 0.1, 90), i % 2 ? 0xffc98a : c, { p: [0, (i - (n - 1) / 2) * 0.44, 0] }); g.add(m, M(new T.ConeGeometry(0.22, 0.4, 16), i % 2 ? 0xffc98a : c, { p: [(i % 2 ? -1 : 1) * (len / 2 + 0.12), (i - (n - 1) / 2) * 0.44, 0], rot: [0, 0, i % 2 ? Math.PI / 2 : -Math.PI / 2] })); } return g; };
  P.fibril = ({ c = 0xffa45e, len = 1.8 } = {}) => { const g = G(); [0, Math.PI].forEach((o) => g.add(M(tube(Array.from({ length: 14 }, (_, i) => [(i / 13 - 0.5) * len, Math.cos(i * 0.9 + o) * 0.09, Math.sin(i * 0.9 + o) * 0.09]), 0.075, 60), o ? 0xffc98a : c))); return g; };
  P.chromo = ({ c = 0x62c8ff, h = 2.6, cen = 0.5, w = 0.26, sat = false, split = 0.17, bands = 0, telo } = {}) => {
    const g = G(); const yc = h * (cen - 0.5); g.arms = [];
    [-1, 1].forEach((s) => { const S = G(); [[yc + (h / 2 - yc) / 2, h / 2 - yc, 1], [yc - (h / 2 + yc) / 2, h / 2 + yc, -1]].forEach(([y, l, d]) => { const lean = s * split * (l > 0.5 ? 1 : 0.6); S.add(M(tube([[s * 0.06, yc, 0], [s * (w * 0.75) + lean * 0.4, yc + d * l * 0.4, 0], [s * w + lean, yc + d * l, 0]], w), c), M(sph(w, 18, 14), telo || c, { p: [s * w + lean, yc + d * l, 0], s: telo ? 1.12 : 1 })); if (sat && d > 0) S.add(M(cyl(0.04, 0.04, 0.4, 8), 0xfff1d0, { p: [s * w + lean, yc + l + 0.38, 0] }), M(sph(0.14, 12, 10), 0xffd24a, { p: [s * w + lean, yc + l + 0.62, 0] })); }); g.add(S); g.arms.push(S); });
    if (bands) for (let i = 0; i < bands; i++) { const y = -h / 2 + (i + 0.6) * h / bands; if (Math.abs(y - yc) < 0.2) continue; const k = Math.abs(y - yc) / (y > yc ? h / 2 - yc : h / 2 + yc); [-1, 1].forEach((s) => g.add(M(cyl(w * 1.07, w * 1.07, h / bands * 0.36, 18), 0x2d3f8f, { p: [s * (w * (0.35 + 0.65 * k) + split * k * 0.9), y, 0], ink: 0.5, rot: [0, 0, -s * split * 0.5 * Math.sign(y - yc)] }))); }
    const cn = M(sph(w * 0.85, 18, 14), 0xffd24a, { p: [0, yc, 0.05] }); g.add(cn); g.cen = cn; return g;
  };
  P.rod = ({ c = 0x62c8ff, h = 1, cen = 0.5, w = 0.13 } = {}) => { const y = h * (cen - 0.5); return G([-1, 1].map((s) => M(cap(w, h - w * 2, 12), c, { p: [s * w * 1.05, 0, 0] })), M(sph(w * 1.3, 12, 10), 0xffd24a, { p: [0, y, 0.05], ink: 0.7 })); };
  P.mito = ({ c = 0xff9a5e } = {}) => { const g = G(M(cap(0.62, 1.3), c, { shell: true, rot: [0, 0, Math.PI / 2] }), M(cap(0.6, 1.3), c, { op: 0.35, ink: 0, rot: [0, 0, Math.PI / 2] })); const p = []; for (let i = 0; i < 13; i++) p.push([-0.95 + i * 0.16, (i % 2 ? 0.36 : -0.36), 0]); g.add(M(tube(p, 0.085, 140), 0xffe0a0)); return g; };
  P.ribo = ({ big = true, small = true } = {}) => { const g = G(); if (big) { g.big = M(org(1.25, 0.09, 4, [1.15, 0.95, 0.9]), 0x5f8dff, { shell: true, p: [0, 0.98, 0] }); g.big.add(M(org(1.2, 0.09, 4, [1.15, 0.95, 0.9], 28, 20), 0x5f8dff, { op: 0.42, ink: 0 })); g.add(g.big); } if (small) { g.small = M(org(0.85, 0.07, 6, [1.45, 0.72, 0.9]), 0x3fd0a4, { p: [0, -0.88, 0] }); g.add(g.small); } return g; };
  P.trna = ({ c = 0xffd24a, aa = 0xff8fd0 } = {}) => G(M(cap(0.1, 0.8, 12), c), M(cap(0.09, 0.3, 12), c, { rot: [0, 0, Math.PI / 2], p: [0, 0.05, 0] }), M(sph(0.2, 16, 12), aa, { p: [0, 0.68, 0] }));

  /* ===== أوعية وأنسجة ===== */
  // وعاء أفقي مقصوص من الأمام نشوف داخله
  P.vessel = ({ len = 10, r = 1.1, c = 0xe85a6a, inn = 0xffb3a8, th = 0.16, cut = 0.42, layers } = {}) => {
    const g = G(); const mk = (R, col, o = {}) => { const geo = new T.CylinderGeometry(R, R, len, 44, 1, true, 0, 6.283 * (1 - cut)); geo.rotateZ(Math.PI / 2); geo.rotateX(o.rx ?? 0); return M(geo, col, o); };
    const rx = -6.283 * cut / 2; const L = layers || [[r, inn], [r + th, c]];
    L.forEach(([R, col], i) => { const m = mk(R, col, { ink: 0, rx }); g.add(m); });
    // حافتا المقطع: شريط سميك يبيّن طبقات الجدار
    const R0 = L[0][0], R1 = L[L.length - 1][0]; const a0 = 6.283 * cut / 2;
    [1, -1].forEach((s) => { for (let i = 0; i < L.length; i++) { const ra = i ? L[i - 1][0] : R0 - 0.05, rb = i ? L[i][0] : R0 + 0.01; const rm = (ra + rb) / 2; g.add(M(rbox(len, Math.max(0.05, rb - ra), 0.09, 0.03), L[i][1], { p: [0, s * Math.sin(a0) * rm, Math.cos(a0) * rm], rot: [s * (Math.PI / 2 - a0), 0, 0], ink: i === L.length - 1 ? 1 : 0.4 })); } });
    return g;
  };
  P.tissue = ({ w = 9, h = 1, d = 2.4, c = 0xf2a08e } = {}) => G(M(rbox(w, h, d, 0.18), c));
  P.collagen = ({ n = 10, w = 3, h = 1.4, c = 0xfff0c0, neat = false } = {}) => { const g = G(); for (let i = 0; i < n; i++) { const a = neat ? 0.05 * (i % 3 - 1) : (rnd() - 0.5) * 1.5, x = neat ? 0 : (rnd() - 0.5) * w, y = neat ? (i / (n - 1) - 0.5) * h : (rnd() - 0.5) * h, l = neat ? w : 1.3; g.add(M(tube([[-l / 2, 0, 0], [-l / 6, 0.08, 0], [l / 6, -0.08, 0], [l / 2, 0, 0]], 0.055), c, { p: [x, y, (i % 3) * 0.12], rot: [0, 0, a], ink: 0.8 })); } return g; };
  P.fibrin = ({ w = 2.4, h = 1.6, n = 14, c = 0xffe9a8 } = {}) => { const g = G(); for (let i = 0; i < n; i++) { const a = rnd() * 3.14, l = 1 + rnd() * 1.2; g.add(M(cyl(0.035, 0.035, l, 8), c, { p: [(rnd() - 0.5) * w * 0.7, (rnd() - 0.5) * h * 0.7, (rnd() - 0.5) * 0.9 + 0.3], rot: [rnd() * 0.6, 0, a], ink: 0.6 })); } return g; };
  P.clot = ({ r = 0.7, c = 0xa3162c } = {}) => { const g = G(M(org(r, 0.16, 5), c)); for (let i = 0; i < 7; i++) { const a = i * 2.4; g.add(M(rbcGeo(), 0xd92f45, { s: r * 0.28, p: [Math.cos(a) * r * 0.5, Math.sin(a * 1.3) * r * 0.5, r * 0.82], rot: [1.2 + a * 0.2, a * 0.3, 0], ink: 0.8 })); } return g; };
  P.node = ({ c = 0x8fe0a0, r = 0.7 } = {}) => { const g = G(M(org(r, 0.04, 3, [1, 0.8, 0.7]), c)); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; g.add(M(sph(r * 0.2, 14, 10), 0x4fae70, { p: [Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.42, r * 0.5] })); } return g; };

  /* ===== أعضاء ===== */
  P.heart = ({ c = 0xf0465a, beat = 1 } = {}) => { const b = G(M(org(0.95, 0.06, 2, [1, 1.1, 0.85]), c, { p: [0.1, -0.2, 0], rot: [0, 0, 0.35] }), M(org(0.55, 0.05, 3), 0xff7a82, { p: [-0.5, 0.5, 0.1] }), M(org(0.5, 0.05, 4), 0xff7a82, { p: [0.5, 0.6, 0] }), M(tube([[0, 0.5, 0.1], [0.05, 1.25, 0], [0.55, 1.5, -0.1], [0.95, 1.05, -0.1]], 0.2), 0xff5a5a), M(tube([[-0.55, 0.7, -0.1], [-0.6, 1.5, -0.1]], 0.17), 0x5a7dff)); const o = G(b); o.beat = beat; let ph = 0, lt = 0; o.tick = (t) => { ph += Math.max(0, Math.min(0.1, t - lt)) * o.beat; lt = t; const k = (ph * 1.25) % 1; b.scale.setScalar(1 + 0.1 * Math.exp(-k * 9) + 0.06 * Math.exp(-Math.pow((k - 0.28) * 14, 2))); }; return o; };
  P.lungs = ({ c = 0xffa0ae } = {}) => { const g = G(M(cyl(0.15, 0.15, 1.2, 16), 0xffe0d0, { p: [0, 1.25, 0] }), M(tube([[0, 0.7, 0], [-0.35, 0.4, 0], [-0.7, 0.2, 0]], 0.11), 0xffe0d0), M(tube([[0, 0.7, 0], [0.35, 0.4, 0], [0.7, 0.2, 0]], 0.11), 0xffe0d0)); g.L = M(org(0.8, 0.06, 2, [0.75, 1.45, 0.7]), c, { p: [-0.95, -0.1, 0], rot: [0, 0, -0.12] }); g.R = M(org(0.8, 0.06, 6, [0.8, 1.5, 0.7]), c, { p: [0.95, -0.1, 0], rot: [0, 0, 0.12] }); g.add(g.L, g.R); g.tick = (t) => { const k = 1 + Math.sin(t * 1.7) * 0.035; g.L.scale.setScalar(k); g.R.scale.setScalar(k); }; return g; };
  P.liver = ({ c = 0xb8483e } = {}) => G(M(org(1, 0.05, 3, [1.7, 0.85, 0.75]), c, { p: [-0.2, 0, 0], rot: [0, 0, -0.18] }), M(org(0.6, 0.05, 5, [1.4, 0.7, 0.7]), c, { p: [1.15, 0.2, 0], rot: [0, 0, 0.1] }), M(org(0.24, 0.02, 1, [0.8, 1.4, 0.8]), 0x7fc46a, { p: [0.15, -0.75, 0.4] }));
  P.kidney = ({ c = 0xc9565a } = {}) => { const g = G(); const s = new T.Shape(); s.absellipse(0, 0, 0.75, 1.15, 0, 6.283); const geo = org(1, 0.03, 2, [0.78, 1.15, 0.6]); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); if (x > 0) p.setX(i, x * (1 - 0.62 * Math.exp(-y * y * 5))); } geo.computeVertexNormals(); g.add(M(geo, c), M(tube([[0.35, 0, 0], [0.75, -0.1, 0], [0.85, -0.9, 0], [0.8, -1.6, 0]], 0.1), 0xffd59a)); return g; };
  P.brain = ({ c = 0xffa6c4 } = {}) => { const g = G(M(org(1.1, 0.05, 2, [1.15, 0.92, 0.95]), c), M(org(0.45, 0.05, 3, [1.2, 0.8, 1]), 0xf28fb2, { p: [0.75, -0.8, 0] }), M(cyl(0.18, 0.14, 0.8, 16), 0xffd0c0, { p: [0.25, -1.15, 0], rot: [0, 0, 0.1] })); for (let i = 0; i < 6; i++) { const y = 0.75 - i * 0.28, q = Math.sqrt(Math.max(0.05, 1 - (y / 1.02) ** 2)); g.add(M(tube(Array.from({ length: 9 }, (_, k) => { const a = (k / 8 - 0.5) * 2.5 * q + 1.57; return [Math.cos(a) * 1.27 * q, y + (k % 2 ? 0.09 : -0.09), Math.sin(a) * 1.06 * q]; }), 0.05), 0xd9648f, { ink: 0 })); } return g; };
  P.append = ({ c = 0xff9f9a } = {}) => { const g = G(M(org(1.25, 0.08, 4, [1, 1.05, 0.9]), 0xffb9a0, { p: [-2.2, 0.9, 0] }), M(tube([[-2.6, 2, 0], [-2.5, 3.2, 0]], 0.75), 0xffb9a0)); g.ap = M(tube([[-1.3, 0.2, 0.2], [-0.4, -0.5, 0.3], [0.8, -0.6, 0.3], [2, -0.1, 0.3]], 0.46), c); g.add(g.ap, M(sph(0.46), c, { p: [2, -0.1, 0.3] })); return g; };
  P.bladder = ({ c = 0xffb0a0, fill = 0xffe066 } = {}) => G(M(org(0.85, 0.03, 2, [1.05, 0.95, 0.9]), c, { shell: true }), M(org(0.78, 0.03, 2, [1.05, 0.9, 0.9]), fill, { op: 0.6, ink: 0 }), M(cyl(0.14, 0.12, 0.5, 14), c, { p: [0, -0.95, 0] }));
  P.bone = ({ c = 0xfff3dc } = {}) => G(M(cyl(0.3, 0.3, 2.2, 20), c), [[-0.26, 1.2], [0.26, 1.2], [-0.26, -1.2], [0.26, -1.2]].map(([x, y]) => M(sph(0.38), c, { p: [x, y, 0] })));
  P.stomach = ({ c = 0xff9e8a } = {}) => G(M(tube([[-0.3, 1.5, 0], [-0.2, 0.9, 0]], 0.18), c), M(org(0.8, 0.05, 2, [0.95, 1.25, 0.8]), c, { rot: [0, 0, -0.45] }), M(tube([[0.35, -0.7, 0], [0.9, -0.75, 0], [1.25, -0.4, 0]], 0.24), c));
  P.airway = ({ c = 0xffb0a0 } = {}) => { const g = G(M(tor(1, 0.34), c), M(tor(1.34, 0.12), 0xd9606a)); return g; };
  P.person = ({ c = 0x5fb8ff, skin = 0xffc9a0, w = 1, belly = 0, mood = 'happy', legs = 1, sad = false, arm = 1, legw = 1 } = {}) => {
    const g = G(M(org(0.55, 0.02, 1), skin, { p: [0, 1.5, 0] }), M(org(0.56, 0.02, 1, [1.02, 0.62, 1.02]), 0x4a3328, { p: [0, 1.78, -0.08] }));
    const f = face(0.55, { mood: sad ? 'sad' : mood, y: 0.02, k: 1.1 }); f.position.set(0, 1.45, 0.02); g.add(f);
    g.add(M(cap(0.42 * w, 0.75, 22), c, { p: [0, 0.35, 0] })); if (belly) { g.belly = M(sph(0.42 * (1 + belly)), c, { p: [0, 0.18, 0.18 * belly + 0.05] }); g.add(g.belly); }
    [-1, 1].forEach((s) => g.add(M(tube([[s * 0.4 * w, 0.75, 0], [s * (0.72 * w + 0.05), 0.3, 0.05], [s * (0.74 * w + 0.05), -0.12, 0.1]], 0.12 * arm), skin), M(cap(0.17 * legw, 0.62, 14), 0x3f4f8f, { p: [s * 0.21 * Math.max(w, legw * 0.9), -0.72, 0] }), M(org(0.2 * legw, 0, 1, [1, 0.6, 1.5], 16, 12), 0x2a2a44, { p: [s * 0.21 * Math.max(w, legw * 0.9), -1.2, 0.08] })));
    return g;
  };
  P.animal = ({ c = 0xc98f5a } = {}) => { const g = G(M(cap(0.42, 0.95, 20), c, { rot: [0, 0, 1.57], p: [-0.1, 0, 0] }), M(org(0.42, 0.02, 1), c, { p: [0.85, 0.6, 0] }), M(org(0.2, 0, 1, [1.2, 0.8, 0.9]), 0xffe0c0, { p: [1.22, 0.5, 0] }), M(sph(0.08, 10, 8), 0x1a1026, { ink: 0, p: [1.44, 0.56, 0] })); [-1, 1].forEach((s) => { g.add(M(org(0.17, 0, 1, [0.8, 1.7, 0.5]), 0x8a5a34, { p: [0.72, 0.85, s * 0.33] }), M(sph(0.09, 12, 10), 0xffffff, { p: [1.12, 0.74, s * 0.2], ink: 0.6 }), M(sph(0.05, 8, 6), 0x1a1026, { ink: 0, p: [1.18, 0.75, s * 0.22] })); [-0.65, 0.4].forEach((x) => g.add(M(cap(0.12, 0.45, 12), c, { p: [x, -0.65, s * 0.2] }))); }); const tl = M(tube([[-0.95, 0.15, 0], [-1.3, 0.5, 0], [-1.35, 0.85, 0]], 0.09), c); g.add(tl); g.rotation.y = -0.35; g.tick = (t) => { tl.rotation.x = Math.sin(t * 7) * 0.25; }; return G(g); };
  P.leg = ({ c = 0xffc9a0 } = {}) => G(M(tube([[0, 2.2, 0], [0.05, 1, 0.05], [0, 0, 0.12], [-0.02, -1, 0], [0, -2, 0]], 0.5), c, { shell: true }), M(tube([[0, 2.2, 0], [0.05, 1, 0.05], [0, 0, 0.12], [-0.02, -1, 0], [0, -2, 0]], 0.48), c, { op: 0.3, ink: 0 }), M(org(0.45, 0.02, 1, [1, 0.6, 1.8]), c, { p: [0, -2.2, 0.35] }));
  P.hand = ({ c = 0xffc9a0 } = {}) => G(M(rbox(0.8, 0.85, 0.3, 0.14), c), [-0.3, -0.1, 0.1, 0.3].map((x, i) => M(cap(0.1, [0.42, 0.55, 0.58, 0.45][i], 12), c, { p: [x, 0.72, 0] })), M(cap(0.11, 0.35, 12), c, { p: [0.52, 0.05, 0], rot: [0, 0, -0.8] }));

  /* ===== المختبر (الأوسبي) ===== */
  // طبق مزرعة مواجه للمشاهد، وبقعة مستعمرات بهالة، وحقل مجهر، وأنبوب مع سائله (السائل ممثل مستقل حتى يتغير لونه)
  P.dish = ({ agar = 0xb3202e, r = 1.4 } = {}) => G(M(cyl(r, r, 0.22, 56), 0xe6f2ff, { rot: [Math.PI / 2, 0, 0] }), M(cyl(r * 0.92, r * 0.92, 0.1, 56), agar, { rot: [Math.PI / 2, 0, 0], p: [0, 0, 0.1], ink: 0 }), M(tor(r * 0.96, r * 0.045), 0xffffff, { p: [0, 0, 0.14], ink: 0.6 }));
  P.colony = ({ c = 0xfff0c9, r = 0.16, halo, hr = 2, core } = {}) => { const g = G(M(sph(r, 20, 14), c, { s: [1, 1, 0.55], p: [0, 0, 0.08], ink: 0.7 })); if (halo != null) g.add(M(cyl(r * hr, r * hr, 0.03, 30), halo, { rot: [Math.PI / 2, 0, 0], ink: 0 })); if (core != null) g.add(M(sph(r * 0.5, 14, 10), core, { p: [0, 0, 0.15], ink: 0 })); return g; };
  P.field = ({ c = 0xffeef4, r = 2.4 } = {}) => G(M(cyl(r, r, 0.12, 64), c, { rot: [Math.PI / 2, 0, 0], ink: 0 }), M(tor(r, r * 0.05), 0x2a2140, { p: [0, 0, 0.06], ink: 0 }));
  P.vial = ({ h = 2.2, r = 0.36 } = {}) => G(M(cyl(r, r, h, 28, true), 0xdff0ff, { shell: true }), M(new T.SphereGeometry(r, 26, 12, 0, 6.283, Math.PI / 2, Math.PI / 2), 0xdff0ff, { shell: true, p: [0, -h / 2, 0] }), M(tor(r * 1.06, 0.05), 0xffffff, { p: [0, h / 2, 0], rot: [Math.PI / 2, 0, 0], ink: 0.6 }));
  P.fill = ({ c = 0xffd24a, h = 1.2, r = 0.31, slant = 0 } = {}) => { const geo = cyl(r, r, h, 28), q = geo.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) q.setY(i, q.getY(i) + q.getX(i) / r * slant); geo.computeVertexNormals(); return G(M(geo, c, { ink: 0 })); };
  P.slab = ({ w = 3, h = 1.1, c = 0xeaf4ff } = {}) => G(M(rbox(w, h, 0.12, 0.05), c));

  /* ===== أدوات وأشياء ===== */
  P.box = ({ w = 1, h = 1, d = 1, c = 0x8fb8ff, r = 0.12 } = {}) => G(M(rbox(w, h, d, r), c));
  P.ball = ({ r = 0.4, c = 0xffd24a, glow = 0, mood } = {}) => { const g = G(M(sph(r), c, { glow })); if (mood) g.add(face(r, { mood })); return g; };
  P.ring = ({ r = 1, t = 0.12, c = 0xffd24a, a } = {}) => G(M(tor(r, t, a), c));
  P.cone = ({ r = 0.5, h = 1, c = 0xffd24a } = {}) => G(M(new T.ConeGeometry(r, h, 28), c));
  P.disc = ({ r = 1, h = 0.2, c = 0x8fb8ff } = {}) => G(M(cyl(r, r, h, 40), c));
  P.floor = ({ r = 4, c = 0x3a3f7a } = {}) => G(M(cyl(r, r * 1.04, 0.22, 56), c, { p: [0, -0.11, 0] }));
  P.poly = ({ pts, d = 0.5, c = 0xffd24a, b = 0.08 } = {}) => G(M(extr(pts, d, b), c));
  P.tubeOf = ({ pts, r = 0.1, c = 0xffd24a, shell = false, op } = {}) => { const g = G(M(tube(pts, r), c, { shell })); if (shell) g.add(M(tube(pts, r * 0.96), c, { op: op ?? 0.3, ink: 0 })); return g; };
  P.arrowUp = ({ c = 0xff5a6a, h = 1.4 } = {}) => G(M(cyl(0.16, 0.16, h * 0.6, 18), c, { p: [0, -h * 0.2, 0] }), M(new T.ConeGeometry(0.38, h * 0.45, 24), c, { p: [0, h * 0.3, 0] }));
  P.cross = ({ s = 1, c = 0xff3b4e } = {}) => G(M(rbox(1.5 * s, 0.32 * s, 0.32 * s, 0.1 * s), c, { rot: [0, 0, 0.785], ink: 1.6 }), M(rbox(1.5 * s, 0.32 * s, 0.32 * s, 0.1 * s), c, { rot: [0, 0, -0.785], ink: 1.6 }));
  P.check = ({ s = 1, c = 0x4be08a } = {}) => G(M(rbox(0.65 * s, 0.28 * s, 0.3 * s, 0.1 * s), c, { p: [-0.36 * s, -0.12 * s, 0], rot: [0, 0, -0.785], ink: 1.6 }), M(rbox(1.25 * s, 0.28 * s, 0.3 * s, 0.1 * s), c, { p: [0.22 * s, 0.1 * s, 0], rot: [0, 0, 0.85], ink: 1.6 }));
  P.shield = ({ c = 0x5fb8ff, s = 1 } = {}) => { const sh = new T.Shape(); sh.moveTo(0, 1.05); sh.quadraticCurveTo(0.5, 0.85, 0.9, 0.8); sh.quadraticCurveTo(0.95, -0.4, 0, -1.1); sh.quadraticCurveTo(-0.95, -0.4, -0.9, 0.8); sh.quadraticCurveTo(-0.5, 0.85, 0, 1.05); const geo = new T.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 3, curveSegments: 20 }); return G(M(geo, c, { s }), M(rbox(0.22, 0.95, 0.12, 0.05), 0xffffff, { p: [0, 0, 0.36 * s], s, ink: 0.7 }), M(rbox(0.95, 0.22, 0.12, 0.05), 0xffffff, { p: [0, 0.05, 0.36 * s], s, ink: 0.7 })); };
  P.lock = ({ c = 0xffc24a } = {}) => { const g = G(M(rbox(1, 0.85, 0.45, 0.15), c), M(sph(0.12, 14, 10), 0x3a2410, { p: [0, 0.05, 0.24], ink: 0 }), M(rbox(0.09, 0.26, 0.05, 0.02), 0x3a2410, { p: [0, -0.13, 0.24], ink: 0 })); g.sh = M(tor(0.32, 0.09, Math.PI), 0xd8dff0, { p: [0, 0.42, 0] }); g.add(g.sh); return g; };
  P.flask = ({ c = 0x6fe0c0, h = 1.6 } = {}) => { const o = G(M(cyl(0.34, 0.34, h, 28, true), 0xdff0ff, { shell: true }), M(sph(0.34, 26, 14), 0xdff0ff, { shell: true, p: [0, -h / 2, 0] }), M(tor(0.36, 0.05), 0xffffff, { p: [0, h / 2, 0], rot: [Math.PI / 2, 0, 0] })); o.liq = G(M(cap(0.29, h * 0.45), c, { ink: 0 })); o.liq.position.y = -h * 0.2; o.add(o.liq); return o; };
  P.syringe = ({ c = 0xffd24a } = {}) => G(M(cyl(0.24, 0.24, 1.3, 24, true), 0xe6f2ff, { shell: true }), M(cyl(0.21, 0.21, 0.8, 20), c, { p: [0, -0.2, 0], ink: 0 }), M(cyl(0.035, 0.012, 0.8, 8), 0xdfe6f5, { p: [0, -1.05, 0] }), M(cyl(0.05, 0.05, 0.8, 10), 0xdfe6f5, { p: [0, 0.85, 0] }), M(cyl(0.24, 0.24, 0.08, 20), 0xdfe6f5, { p: [0, 1.25, 0] }));
  P.scope = () => { const D = 0x5a6bb0; return G(M(rbox(1.7, 0.25, 1.1, 0.1), D, { p: [0, -1.3, 0] }), M(tube([[0.6, -1.2, 0], [0.95, -0.2, 0], [0.6, 0.9, 0]], 0.17), D), M(cyl(0.24, 0.24, 1.3, 22), 0xe8eeff, { p: [-0.05, 0.6, 0], rot: [0, 0, 0.35] }), M(cyl(0.3, 0.3, 0.25, 22), 0x2a3060, { p: [-0.3, 1.27, 0], rot: [0, 0, 0.35] }), M(cyl(0.11, 0.09, 0.4, 16), 0xffc24a, { p: [0.24, -0.2, 0], rot: [0, 0, 0.35] }), M(rbox(1.2, 0.1, 0.8, 0.04), 0x2a3060, { p: [0, -0.55, 0] })); };
  P.clock = ({ c = 0xffffff, sp = 1 } = {}) => { const g = G(M(cyl(1, 1, 0.22, 44), 0xffc24a, { rot: [Math.PI / 2, 0, 0] }), M(cyl(0.84, 0.84, 0.26, 44), c, { rot: [Math.PI / 2, 0, 0], ink: 0.5 })); const h1 = G(M(rbox(0.09, 0.55, 0.06, 0.03), 0x1a1026, { p: [0, 0.26, 0.18], ink: 0 })), h2 = G(M(rbox(0.06, 0.72, 0.06, 0.03), 0xff4a5e, { p: [0, 0.34, 0.2], ink: 0 })); g.add(h1, h2); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.add(M(sph(0.04, 8, 6), 0x1a1026, { ink: 0, p: [Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0.15] })); } g.sp = sp; g.tick = (t) => { h2.rotation.z = -t * 2 * g.sp; h1.rotation.z = -t * 0.2 * g.sp; }; return g; };
  P.gauge = ({ v = 0.5 } = {}) => { const g = G(M(cyl(1, 1, 0.2, 44), 0x3a4378, { rot: [Math.PI / 2, 0, 0] })); [[0, 0x4be08a], [1, 0xffd24a], [2, 0xff4a5e]].forEach(([i, c]) => g.add(M(new T.TorusGeometry(0.76, 0.11, 10, 20, 1.02), c, { p: [0, -0.1, 0.12], rot: [0, 0, 3.14 - (i + 1) * 1.045], ink: 0.6 }))); const nd = G(M(rbox(0.09, 0.8, 0.07, 0.03), 0xffffff, { p: [0, 0.36, 0], ink: 0.7 }), M(sph(0.14), 0xffffff)); nd.position.set(0, -0.15, 0.24); g.add(nd); g.v = v; g.tick = (t) => { nd.rotation.z = 1.4 - 2.8 * g.v + Math.sin(t * 9) * 0.03; }; return g; };
  P.sun = () => { const g = G(M(sph(0.8), 0xffd23f, { glow: 0.6 }), face(0.8, { mood: 'happy' })); const R = G(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; R.add(M(new T.ConeGeometry(0.15, 0.42, 12), 0xffa52f, { p: [Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0], rot: [0, 0, a - 1.57], glow: 0.4 })); } g.add(R); g.tick = (t) => { R.rotation.z = t * 0.4; }; return g; };
  P.link = ({ c = 0xffc24a } = {}) => G(M(new T.TorusGeometry(0.42, 0.13, 14, 40), c, { s: [1.25, 0.85, 1] }));
  P.scissors = ({ c = 0xdfe6f5 } = {}) => { const g = G(); const A = [-1, 1].map((s) => { const q = G(M(rbox(0.16, 1.2, 0.07, 0.03), c, { p: [0, 0.62, s * 0.05] }), M(tor(0.24, 0.07), 0xff5a7a, { p: [s * -0.18, -0.42, 0] }), M(rbox(0.12, 0.4, 0.07, 0.03), c, { p: [s * -0.06, -0.12, 0] })); g.add(q); return q; }); g.add(M(sph(0.09, 12, 8), 0x3a4378, { p: [0, 0, 0.1] })); g.tick = (t) => { const a = 0.12 + 0.3 * Math.abs(Math.sin(t * 4)); A[0].rotation.z = a; A[1].rotation.z = -a; }; return g; };
  P.switchB = () => { const g = G(M(rbox(1.1, 1.8, 0.35, 0.15), 0xe8eeff)); g.lev = G(M(rbox(0.62, 0.8, 0.4, 0.1), 0x4be08a, { p: [0, 0.3, 0.15] })); g.add(g.lev); return g; };
  P.light = () => { const g = G(M(rbox(0.9, 2.3, 0.5, 0.2), 0x2a3060)); g.lamps = [[0.7, 0xff4a5e], [0, 0xffd24a], [-0.7, 0x4be08a]].map(([y, c]) => { const m = M(sph(0.27), c, { p: [0, y, 0.22], ink: 0.8 }); g.add(m); return m; }); g.on = 0; g.tick = () => g.lamps.forEach((m, i) => { const o = Math.round(g.on) === i; m.material.uniforms.glow.value = o ? 1 : 0; m.material.uniforms.tint.value.set(0x20243f); m.material.uniforms.tk.value = o ? 0 : 0.72; }); return g; };
  P.car = () => { const g = G(M(rbox(2, 0.55, 0.95, 0.2), 0xff5a6a), M(rbox(1.1, 0.5, 0.85, 0.2), 0xbfe4ff, { p: [-0.1, 0.45, 0] })); const W = [[-0.6, 0.48], [0.6, 0.48], [-0.6, -0.48], [0.6, -0.48]].map(([x, z]) => { const m = M(cyl(0.25, 0.25, 0.16, 20), 0x2a2a44, { p: [x, -0.32, z], rot: [Math.PI / 2, 0, 0] }); g.add(m); return m; }); g.tick = (t) => W.forEach((m) => { m.rotation.y = -t * 6; }); return g; };
  P.soap = () => { const g = G(M(rbox(1, 0.5, 0.65, 0.18), 0x8fe8ff)); g.add(K.inst(sph(0.14, 12, 10), 0xffffff, Array.from({ length: 12 }, () => ({ p: [(rnd() - 0.5) * 1.1, 0.25 + rnd() * 0.45, (rnd() - 0.5) * 0.7], s: 0.5 + rnd() })), { ink: 0.6 })); return g; };
  P.target = () => G([[1, 0xff4a5e], [0.7, 0xffffff], [0.4, 0xff4a5e]].map(([r, c], i) => M(cyl(r, r, 0.12, 40), c, { rot: [Math.PI / 2, 0, 0], p: [0, 0, i * 0.05], ink: i ? 0.4 : 1 })));
  P.pump = ({ c = 0xff8f5e } = {}) => { const g = G(M(cyl(0.42, 0.42, 1.4, 26, true), c), M(tor(0.42, 0.1), c, { p: [0, 0.7, 0], rot: [Math.PI / 2, 0, 0] }), M(tor(0.42, 0.1), c, { p: [0, -0.7, 0], rot: [Math.PI / 2, 0, 0] })); return g; };
  P.house = ({ c = 0xffc9a0, roof = 0xff6b81 } = {}) => G(M(rbox(1.5, 1.2, 1, 0.08), c), M(extr([[-1, 0], [1, 0], [0, 0.85]], 1, 0.05), roof, { p: [0, 0.6, 0] }), M(rbox(0.4, 0.65, 0.1, 0.05), 0x8a4f2f, { p: [0, -0.27, 0.5] }));
  P.plug = ({ c = 0x9aa4c8, r = 0.5 } = {}) => G(M(cyl(r, r * 0.86, 0.6, 26), c, { rot: [0, 0, Math.PI / 2] }), M(tor(r * 0.5, 0.07), 0xdfe6f5, { p: [0.45, 0, 0], rot: [0, 0, 0] }));
  P.spring = ({ c = 0xdfe6f5, h = 1.4 } = {}) => G(M(tube(Array.from({ length: 50 }, (_, i) => [Math.cos(i * 0.8) * 0.3, (i / 49 - 0.5) * h, Math.sin(i * 0.8) * 0.3]), 0.055, 160), c));
  // نص كبير داخل المشهد
  P.txt = ({ t = 'GTP', c = '#ffffff', s = 1, bg = null } = {}) => {
    const cv = document.createElement('canvas'); const x = cv.getContext('2d'); const f = 'italic 900 120px system-ui, "Segoe UI", Arial, sans-serif'.replace('italic ', ''); x.font = f; const w = Math.ceil(x.measureText(t).width) + 70; cv.width = w; cv.height = 170; x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect ? x.roundRect(4, 4, w - 8, 162, 50) : x.rect(4, 4, w - 8, 162); x.fill(); }
    x.lineWidth = 22; x.strokeStyle = '#140a1e'; x.strokeText(t, w / 2, 90); x.fillStyle = c; x.fillText(t, w / 2, 90);
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const m = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); m.scale.set(0.6 * s * w / 170, 0.6 * s, 1); m.material.userData = { op: 1 }; m.renderOrder = 5; return G(m);
  };
  return K;
}
