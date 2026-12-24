import { soundEvents } from '../core/sound.js';

// Sound is on by default; it stays on unless the learner turns it off (that choice is remembered).
let ctx = null; let bus = null;
let state = { last: -1 };
const settings = { sound: true, volume: 0.5, chosen: false };
const ALIAS = { tick: 'tap' };

function graph() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (!bus) {
    // warm tone: soften the highs, add a tiny echo for air
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    const dry = ctx.createGain(); const wet = ctx.createGain(); wet.gain.value = 0.22;
    const dl = ctx.createDelay(0.5); dl.delayTime.value = 0.13;
    const fb = ctx.createGain(); fb.gain.value = 0.28;
    lp.connect(dry).connect(ctx.destination);
    lp.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(ctx.destination);
    bus = lp;
  }
  return bus;
}

// Custom clip chosen by the learner for finishing a stage: the original file played 1.25x faster without changing pitch handling.
let clip = null;
function playClip() {
  try {
    clip ||= new Audio('/study/assets/audio/stage-clear.mp3');
    clip.preservesPitch = false; clip.mozPreservesPitch = false; clip.webkitPreservesPitch = false; clip.playbackRate = 1.25;
    clip.volume = Math.max(0, Math.min(1, settings.volume));
    clip.currentTime = 0;
    const p = clip.play(); if (p && p.catch) p.catch(() => {});
  } catch { /* audio unavailable: stay silent */ }
}

// Gift arrival: the full original clip (about 7 seconds) at normal speed. The gift reveal is timed to it.
let gift = null;
function stopGift(fade = 0.25) {
  const a = gift; gift = null; if (!a) return;
  const t0 = performance.now(), v0 = a.volume;
  const step = () => { const k = Math.min(1, (performance.now() - t0) / (fade * 1000)); a.volume = Math.max(0, v0 * (1 - k)); if (k < 1) requestAnimationFrame(step); else a.pause(); };
  step();
}
function playGift() {
  try {
    stopGift(0.05);
    const a = new Audio('/study/assets/audio/stage-clear.mp3');
    a.preservesPitch = false; a.mozPreservesPitch = false; a.webkitPreservesPitch = false;
    a.volume = Math.max(0, Math.min(1, settings.volume));
    gift = a;
    const p = a.play(); if (p && p.catch) p.catch(() => {});
  } catch { /* audio unavailable: stay silent */ }
}

export const audio = {
  get enabled() { return settings.sound; },
  get volume() { return settings.volume; },
  get chosen() { return settings.chosen; },
  load(saved) { if (saved) { settings.chosen = !!saved.soundChosen; settings.sound = settings.chosen ? !!saved.sound : true; settings.volume = typeof saved.volume === 'number' ? saved.volume : 0.5; } },
  setEnabled(on) { settings.chosen = true; settings.sound = !!on; if (on) this.play('reveal'); },
  setVolume(v) { settings.volume = Math.max(0, Math.min(1, v)); },
  stop(name) { if (name === 'gift') stopGift(); },
  play(name) {
    if (!settings.sound || settings.volume === 0) return;
    if (name === 'stage') { playClip(); return; }
    if (name === 'gift') { playGift(); return; }
    try {
      const out = graph();
      if (ctx.state === 'suspended') ctx.resume();
      const r = soundEvents(ALIAS[name] || name, state);
      state = r.state;
      const t0 = ctx.currentTime + 0.005;
      for (const e of r.events) {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = e.type; o.frequency.value = e.f; o.detune.value = (Math.random() - 0.5) * 8;
        const peak = e.g * settings.volume * 1.4;
        g.gain.setValueAtTime(0.0001, t0 + e.t);
        g.gain.exponentialRampToValueAtTime(peak, t0 + e.t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + e.t + e.d);
        o.connect(g).connect(out);
        o.start(t0 + e.t); o.stop(t0 + e.t + e.d + 0.03);
      }
    } catch { /* audio unavailable: stay silent */ }
  },
};
