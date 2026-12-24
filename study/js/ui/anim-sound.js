// صوت الأنيميشن: عنصر واحد للتعليق + مؤثرات المشهد + خلفية هادية تنخفض وقت الكلام.
// الآيفون: (1) الصوت ما يشتغل إلا من ضغطة، فنفتح العنصر نفسه وقت ضغط تبويب الأنيميشن. (2) زر الصامت يكتم Web Audio، فنطلب جلسة «تشغيل».
import { FX, BED, SFX_V } from '../../data/sfx.js';
import { bedFor } from '../core/sfx-map.js';

const BASE = '/study/assets/sfx/';
let voice = null, voiceSrc = null, voiceBus = null, voiceVol = 0.64, ctx = null, out = null, fxBus = null, bedBus = null, sprite = null, spriteP = null, primed = false;
const beds = new Map(); let bedSrc = null, bedKey = '', bedWant = false;
const level = { fx: 1, bed: 1 };

export function voiceEl() { if (!voice) { voice = new Audio(); voice.preload = 'auto'; } return voice; }
function silent() { // مقطع صامت صغير جداً لفتح الصوت من داخل الضغطة
  const n = 400, b = new Uint8Array(44 + n).fill(128), d = new DataView(b.buffer); const w = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
// مستوى صوت الشرح من شريط 0 إلى 100%: 50% = الصوت الأصلي، تحته يهدأ بنعومة، وفوقه يعلى (مع حد يمنع التشويش).
export const voiceGain = (v) => (v <= 0.5 ? (v / 0.5) ** 2 : 1 + (v - 0.5) * 1.8);
// الآيفون يتجاهل audio.volume، فالصوت يمر من Web Audio. بدونه نرجع لـvolume.
function routeVoice() {
  if (!graph()) { voiceEl().volume = Math.min(1, voiceVol); return; }
  if (!voiceSrc) {
    voiceSrc = ctx.createMediaElementSource(voiceEl()); voiceBus = ctx.createGain(); voiceBus.gain.value = voiceVol;
    const lim = ctx.createDynamicsCompressor(), post = ctx.createGain(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.12;
    post.gain.value = 0.82; // يلغي الرفع التلقائي اللي يضيفه الضاغط
    voiceSrc.connect(voiceBus).connect(lim).connect(post).connect(ctx.destination);
  }
}
const session = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* غير مدعوم */ } };
function graph() {
  if (ctx) return ctx;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  ctx = new C(); out = ctx.createGain(); out.connect(ctx.destination); fxBus = ctx.createGain(); bedBus = ctx.createGain(); bedBus.gain.value = 0; fxBus.connect(out); bedBus.connect(out); return ctx;
}
// تُنادى من داخل ضغطة المستخدم
export function primeSound() {
  try {
    session('playback'); const c = graph(); if (c && c.state !== 'running') c.resume(); routeVoice();
    const v = voiceEl(); if (!primed && !v.src) { const u = silent(); v.src = u; const p = v.play(); primed = true; const done = () => URL.revokeObjectURL(u); if (p && p.then) p.then(done, () => { primed = false; done(); }); }
    loadFx();
  } catch { /* بدون صوت */ }
}
const decode = async (file) => { const r = await fetch(`${BASE}${file}.mp3?v=${SFX_V}`); if (!r.ok) throw new Error(file); const a = await r.arrayBuffer(); return new Promise((ok, no) => { const p = ctx.decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); }); };
const loadFx = () => (spriteP ||= (graph() ? decode('fx').then((b) => { sprite = b; }) : Promise.reject(new Error('audio'))).catch(() => { spriteP = null; }));

export const animSound = {
  // on: يبدأ التشغيل. bed اسم المادة، والخلفية تتبدل لو تغيرت
  start(hue, wantBed) { try { session('playback'); routeVoice(); if (!graph()) return; if (ctx.state !== 'running') ctx.resume(); loadFx(); bedWant = wantBed; if (wantBed) startBed(bedFor(hue)); else fadeBed(0, 0.4); } catch { /* بدون صوت */ } },
  stop() { bedWant = false; fadeBed(0, 0.6); session('auto'); },
  levels(fx, bed) { level.fx = fx; level.bed = bed; if (bedWant) fadeBed(level.bed, 0.2); },
  voice(g) { voiceVol = g; if (voiceBus) voiceBus.gain.setTargetAtTime(g, ctx.currentTime, 0.03); else if (voice) voice.volume = Math.min(1, g); },
  fx(name, g = 1) {
    if (!sprite || !ctx || ctx.state !== 'running' || !FX[name] || level.fx <= 0) return false;
    const [at, d] = FX[name]; const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = sprite; s.playbackRate.value = 0.95 + Math.random() * 0.1; v.gain.value = g * level.fx; s.connect(v).connect(fxBus); s.start(0, at, d); return true;
  },
  dispose() { this.stop(); const s = bedSrc; bedSrc = null; bedKey = ''; if (s) setTimeout(() => { try { s.stop(); } catch { /* توقف */ } }, 700); if (voice) { voice.pause(); voice.removeAttribute('src'); voice.load(); primed = false; } },
  get voiceLevel() { return voiceBus ? voiceBus.gain.value : voiceVol; }, get ready() { return !!sprite; }, get running() { return !!ctx && ctx.state === 'running'; }, get bed() { return bedWant ? bedKey : ''; },
};
function fadeBed(v, d) { if (!ctx) return; const g = bedBus.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, d / 3); }
async function startBed(k) {
  if (bedSrc && bedKey === k) { fadeBed(level.bed, 1.2); return; }
  bedKey = k; if (bedSrc) { try { bedSrc.stop(); } catch { /* توقف */ } bedSrc = null; }
  try { if (!beds.has(k)) beds.set(k, decode('bed-' + k)); const b = await beds.get(k); if (bedKey !== k || bedSrc) return;
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = BED.edge; s.loopEnd = BED.edge + BED.loop; s.connect(bedBus); s.start(0, BED.edge); bedSrc = s; if (bedWant) fadeBed(level.bed, 2); } catch { beds.delete(k); if (bedKey === k) bedKey = ''; }
}
