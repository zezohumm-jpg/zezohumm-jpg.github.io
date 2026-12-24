// مشغّل الأنيميشن: مشهد الاستوديو + تعليق صوتي ومؤثرات وخلفية + نص متزامن جنب المشهد. الصوت هو الساعة، والمشهد يتبعه.
// كل زر خطوة أو جملة أو جزء من الشريط يشغّل من مكانه مباشرة. مواصفات الملفات والأسلوب في docs/STUDIO.md.
import { h } from './dom.js';
import { audio } from './audio.js';
import { holdRepeat } from '../../../shared/hold-repeat.js';
import { getUiLang } from './uilang.js';
import { createStage } from './anim3d-kit.js';
import { stepBeats, readTime } from './studio.js';
import { animSound, primeSound, voiceEl, voiceGain } from './anim-sound.js';
import { cuesFor, dursOf, makeTimes, prevStep, nextRate } from '../core/anim-clock.js';
import { NARR, NARR_V } from '../../data/narr.js';

let gsapP;
function loadGsap() {
  if (window.gsap) return Promise.resolve(window.gsap);
  return (gsapP ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = '/shared/vendor/gsap.min.js'; s.onload = () => res(window.gsap); s.onerror = () => { gsapP = null; rej(new Error('gsap')); };
    document.head.append(s);
  }));
}

// يعزل المصطلحات اللاتينية داخل النص العربي حتى لا يختلط ترتيب الاتجاهين.
const WORD = String.raw`[A-Za-z0-9\u0370-\u03FF]+(?:[-+/.'][A-Za-z0-9\u0370-\u03FF]+)*`;
const LAT = new RegExp(String.raw`(${WORD}(?:[ \u00A0]+${WORD})*)`, 'g');
export function bidi(text, lang) {
  const f = document.createDocumentFragment();
  if (lang === 'en') { f.append(text); return f; }
  String(text).split(LAT).forEach((part, i) => {
    if (i % 2) { const b = document.createElement('bdi'); b.dir = 'ltr'; b.textContent = part; f.append(b); } else if (part) f.append(part);
  });
  return f;
}

const PREF = 'mq_anim_v1';
const DEF = { voice: true, fx: true, bed: true, mute: false, rate: 1, mix: 0.6, vox: 0.4, text: 1, loop: false };
const loadPref = () => { try { return { ...DEF, mute: audio.chosen && !audio.enabled, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch { return { ...DEF }; } };
const savePref = (p) => { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch { /* storage unavailable */ } };
const RATES = [0.75, 1, 1.25, 1.5, 2];
const spots = new Map(); // آخر مكان وقفت عنده بكل أنيميشن (لين تقفل الصفحة)

const SVG = 'http://www.w3.org/2000/svg';
const icon = (d) => { const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); s.append(p); return s; };
const I = {
  play: 'M8 5.3v13.4c0 .8.9 1.3 1.6.9l10.6-6.7c.6-.4.6-1.4 0-1.8L9.6 4.4C8.9 4 8 4.5 8 5.3z', pause: 'M7 4.5h2.5c.6 0 1 .4 1 1v13c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1v-13c0-.6.4-1 1-1zM14.5 4.5H17c.6 0 1 .4 1 1v13c0 .6-.4 1-1 1h-2.500c-.6 0-1-.4-1-1v-13c0-.6.4-1 1-1z',
  again: 'M12 5V1.800L7 6.500l5 4.700V8a5.500 5.500 0 1 1-5.500 5.500H4A8 8 0 1 0 12 5z', next: 'M5 5.500v13c0 .8.900 1.200 1.500.7L15 13v5.500c0 .6.4 1 1 1h1.500c.6 0 1-.4 1-1v-13c0-.6-.4-1-1-1H16c-.6 0-1 .4-1 1V11L6.500 4.800C5.900 4.300 5 4.700 5 5.500z', prev: 'M19 5.500v13c0 .8-.900 1.200-1.500.7L9 13v5.500c0 .6-.4 1-1 1H6.500c-.6 0-1-.4-1-1v-13c0-.6.4-1 1-1H8c.6 0 1 .4 1 1V11l8.500-6.200c.6-.5 1.500-.1 1.500.7z',
  full: 'M4 9V5c0-.6.4-1 1-1h4v2H6v3zM15 4h4c.6 0 1 .4 1 1v4h-2V6h-3zM4 15h2v3h3v2H5c-.6 0-1-.4-1-1zM18 15h2v4c0 .6-.4 1-1 1h-4v-2h3z', small: 'M9 4v4c0 .6-.4 1-1 1H4V7h3V4zM15 4h2v3h3v2h-4c-.6 0-1-.4-1-1zM4 15h4c.6 0 1 .4 1 1v4H7v-3H4zM16 15h4v2h-3v3h-2v-4c0-.6.4-1 1-1z',
  sound: 'M4 9.500v5c0 .3.200.5.500.5H8l4.700 4c.5.4 1.300.1 1.300-.6V5.600c0-.7-.8-1-1.300-.6L8 9H4.500c-.3 0-.5.200-.5.500zM16 8.500a4.500 4.500 0 0 1 0 7v-2.300a2.500 2.500 0 0 0 0-2.400zM16 5.200a7.500 7.500 0 0 1 0 13.600v-2a5.600 5.600 0 0 0 0-9.600z', mute: 'M4 9.500v5c0 .3.200.5.500.5H8l4.700 4c.5.4 1.300.1 1.300-.6V5.600c0-.7-.8-1-1.300-.6L8 9H4.500c-.3 0-.5.200-.5.500zM16.300 9.200l1.300-1.300 2 2 2-2 1.300 1.300-2 2 2 2-1.300 1.300-2-2-2 2-1.300-1.300 2-2z',
  gear: 'M4 7h9a3 3 0 0 1 5.800 0H20v2h-1.200A3 3 0 0 1 13 9H4zM4 15h1.200a3 3 0 0 1 5.800 0h9v2h-9a3 3 0 0 1-5.800 0H4z', plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z', minus: 'M5 11h14v2H5z',
};

export async function renderAnim(def, onGo, { onQuiz } = {}) {
  const lang = getUiLang() === 'en' ? 'en' : 'ar';
  const pick = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? (o[lang] ?? o.ar) : o);
  const gsap = await loadGsap();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pref = loadPref();
  const root = h('div', { class: 'anim', dir: lang === 'en' ? 'ltr' : 'rtl', lang, 'data-text': String(pref.text) });
  const stage = h('div', { class: 'anim-stage', role: 'img', 'aria-label': pick(def.title) });
  root.append(stage);
  document.body.append(root); // يلزم أبعاد حقيقية قبل إنشاء WebGL
  root.style.position = 'absolute'; root.style.visibility = 'hidden'; root.style.width = Math.min(innerWidth, 760) + 'px';
  const kit = await createStage(stage, { hue: def.hue }); kit.lang = lang;
  const scene = await def.scene(kit);
  root.remove(); root.removeAttribute('style');

  const steps = def.steps[lang] || def.steps.ar; const N = steps.length;
  const beats = steps.map((_, i) => stepBeats(def, lang, i));
  const narr = NARR[def.key]?.[lang]; const cues = beats.map((b, i) => cuesFor(b, narr?.[i], readTime, lang));
  const T = makeTimes(cues); const tl = scene.build(gsap, dursOf(cues)); tl.pause(0);
  const url = (k) => `/study/assets/narr/${lang}/${def.key}-${k + 1}.mp3?v=${NARR_V}`;

  // الساعة: t الزمن الكلي. لو الصوت شغال نتبع مكانه، وإلا نمشي بزمن الشاشة.
  const spotKey = def.key + lang;
  let t = Math.min(spots.get(spotKey) || 0, T.total), playing = false, last = 0, step = -1, beat = -1, loaded = -1, raf = 0, fxAt = 0, warmed = -1, waitT = 0, lock = null, gone = false;
  const voice = narr ? voiceEl() : null; if (voice) voice.muted = false;
  const voiceOn = () => !!voice && pref.voice && !pref.mute;
  const levels = () => { const g = voiceGain(pref.vox); const k = pref.mute ? 0 : voiceOn() ? Math.max(0.35, Math.min(1, g)) : 1; animSound.voice(g); animSound.levels(k * (pref.fx ? 0.25 + pref.mix * 0.55 : 0), k * (0.06 + pref.mix * 0.24) * (voiceOn() ? 1 : 1.6)); };
  const bedOn = () => pref.bed && !pref.mute;
  function sayFrom(time) {
    if (!voiceOn()) { voice && voice.pause(); return; }
    const k = T.stepAt(time), at = Math.min(time - T.start[k], T.len(k) - 0.05);
    if (loaded !== k) { voice.src = url(k); loaded = k; }
    voice.defaultPlaybackRate = pref.rate; voice.playbackRate = pref.rate;
    const seek = () => { try { voice.currentTime = at; } catch { /* قبل تحميل المقطع */ } };
    if (voice.readyState >= 1) seek(); else voice.addEventListener('loadedmetadata', () => { if (loaded === k && at > 0.05) seek(); }, { once: true });
    const p = voice.play();
    // المتصفح يمنع الصوت قبل أول ضغطة: نوقف ونطلع زر التشغيل الكبير بدل ما يمشي المشهد ساكت
    if (p && p.catch) p.catch((e) => { if (e && e.name === 'NotAllowedError') pause(); });
  }
  const wake = async (on) => { try { if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener?.('release', () => { lock = null; }); if (!playing) wake(false); } else if (!on && lock) { const l = lock; lock = null; await l.release(); } } catch { lock = null; } };
  function play(from = t) { if (from >= T.total - 0.05) from = 0; t = from; fxAt = t; playing = true; last = performance.now(); levels(); animSound.start(def.hue, bedOn()); sayFrom(t); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); kit.idle = false; wake(true); paint(); }
  function pause() { playing = false; if (voice) voice.pause(); animSound.stop(); cancelAnimationFrame(raf); kit.idle = true; root.classList.remove('wait'); wake(false); spots.set(spotKey, t >= T.total - 0.05 ? 0 : t); paint(); }
  const toggle = () => (playing ? pause() : play());
  const goto = (time) => play(Math.max(0, Math.min(T.total - 0.1, time)));
  const jump = (k) => { goto(T.start[k]); // على الجوال: لو المشهد طلع من الشاشة نرجعه، فما تحتاج تطلع بنفسك
    const b = stage.getBoundingClientRect(); if (b.top < 40 || b.bottom > innerHeight) stage.parentNode.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }); };

  function loop(now) {
    if (!playing) return;
    const dt = Math.min(0.25, (now - last) / 1000) * pref.rate; last = now; const k = T.stepAt(t);
    if (voiceOn() && loaded === k && !voice.error) {
      const ready = voice.ended || (voice.readyState >= 2 && !voice.seeking);
      if (voice.ended) t = T.end(k); // خلص مقطع الخطوة
      else if (ready) { const a = T.start[k] + voice.currentTime; t = Math.abs(a - t) > 0.3 ? a : t + dt + (a - t) * 0.12; t = Math.min(t, T.end(k) - 0.002); }
      // لسا يحمّل: المشهد ينتظر الصوت، وبعد ثلث ثانية تطلع علامة التحميل
      waitT = ready ? 0 : waitT + dt; root.classList.toggle('wait', waitT > 0.35);
    } else { t += dt; root.classList.remove('wait'); }
    if (pref.loop && T.stepAt(t) !== k) { goto(T.start[k]); return; } // كرّر الخطوة
    if (t >= T.total - 0.01) { t = T.total; if (pref.loop) { goto(T.start[N - 1]); return; } pause(); animSound.fx('end', 0.7); return; }
    const nk = T.stepAt(t); if (nk !== k && voiceOn()) sayFrom(T.start[nk]);
    if (warmed !== nk && nk < N - 1 && voiceOn() && t - T.start[nk] > T.len(nk) * 0.3) { warmed = nk; fetch(url(nk + 1)).catch(() => {}); }
    paint(); raf = requestAnimationFrame(loop);
  }
  const btn = (label, d, fn, cls = '') => h('button', { type: 'button', class: 'anim-b ' + cls, 'aria-label': label, title: label, onclick: fn }, d ? icon(d) : null);
  const mm = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;

  // النص المتزامن
  const capNo = h('span', { class: 'anim-no' }); const capTitle = h('b'); const list = h('div', { class: 'anim-beats' });
  const panel = h('div', { class: 'anim-side' }, h('div', { class: 'anim-cap-h' }, capNo, capTitle), list);
  // فوق المشهد: زر كبير وقت الوقوف، وعلامة سريعة وقت الضغط
  const big = h('button', { type: 'button', class: 'anim-big', 'aria-label': 'تشغيل', onclick: () => play() }, icon(I.play));
  const quiz = onQuiz ? h('button', { type: 'button', class: 'btn primary anim-quiz', onclick: () => onQuiz() }, 'اختبر نفسك') : null;
  const flash = h('div', { class: 'anim-flash', 'aria-hidden': 'true' }); const spin = h('div', { class: 'anim-spin', 'aria-hidden': 'true' });
  const blink = (d, text, side = '') => { flash.className = 'anim-flash ' + side; flash.replaceChildren(d ? icon(d) : '', text ? h('b', { dir: 'ltr' }, text) : ''); void flash.offsetWidth; flash.classList.add('go'); };
  // الشريط: جزء لكل خطوة، يُسحب أو يُضغط بأي مكان
  const segs = steps.map((s, i) => h('i', { style: `flex-grow:${T.len(i).toFixed(2)}` }, h('u')));
  const knob = h('span', { class: 'anim-knob' }); const tip = h('span', { class: 'anim-tipb' });
  const bar = h('div', { class: 'anim-seek', dir: 'ltr', role: 'slider', tabindex: '0', 'aria-label': 'شريط التقدّم', 'aria-valuemin': '0', 'aria-valuemax': String(Math.round(T.total)) }, segs, knob, tip);
  const nowT = h('span', { class: 'anim-clock', dir: 'ltr' }), endT = h('span', { class: 'anim-clock', dir: 'ltr' }, mm(T.total));
  const playBtn = btn('تشغيل أو إيقاف', I.play, toggle, 'main');
  const chips = steps.map((s, i) => h('button', { type: 'button', class: 'anim-chip', onclick: () => jump(i) }, h('em', {}, String(i + 1)), h('span', {}, bidi(s.label, lang)), h('i', {})));
  const chipRow = h('div', { class: 'anim-chips', role: 'group', 'aria-label': 'خطوات الأنيميشن' }, chips);

  let shown = null, dragging = false, atEnd = null;
  function paint() {
    // المؤثرات الصوتية بين آخر لحظة والحالية فقط، فما تطلع كلها عند القفز
    if (playing && pref.fx && t > fxAt && t - fxAt < 0.6) for (const [x, n, g] of scene.sfx) if (x > fxAt && x <= t) animSound.fx(n, g);
    fxAt = t; tl.time(Math.min(t, tl.duration()));
    const k = T.stepAt(t), b = T.beatAt(t);
    if (k !== step) {
      step = k; beat = -1; capNo.textContent = `${k + 1}/${N}`; capTitle.replaceChildren(bidi(steps[k].label, lang));
      list.replaceChildren(...beats[k].map((x, i) => h('button', { type: 'button', class: 'anim-beat' + (i ? '' : ' hook'), onclick: () => goto(T.start[k] + cues[k][i]) }, bidi(x, lang)))); list.scrollTop = 0;
      chips.forEach((c, i) => { c.classList.toggle('on', i === k); c.classList.toggle('done', i < k); if (i === k) c.setAttribute('aria-current', 'step'); else c.removeAttribute('aria-current'); });
      segs.forEach((s, i) => { s.classList.toggle('on', i === k); if (i !== k) s.firstChild.style.transform = `scaleX(${i < k ? 1 : 0})`; });
      if (chipRow.scrollWidth > chipRow.clientWidth + 4) { const c = chips[k].getBoundingClientRect(), r = chipRow.getBoundingClientRect(); chipRow.scrollBy({ left: c.left + c.width / 2 - r.left - r.width / 2, behavior: reduce ? 'auto' : 'smooth' }); }
    }
    if (b !== beat) { beat = b; [...list.children].forEach((c, i) => { c.classList.toggle('on', i === b); c.classList.toggle('past', i < b); }); const on = list.children[b]; if (on && list.scrollHeight > list.clientHeight + 4) list.scrollTo({ top: on.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2, behavior: 'smooth' }); }
    const u = Math.min(1, (t - T.start[k]) / T.len(k)).toFixed(4); segs[k].firstChild.style.transform = `scaleX(${u})`; chips[k].lastChild.style.transform = `scaleX(${u})`;
    knob.style.left = ((t / T.total) * 100).toFixed(3) + '%';
    const c = mm(t); if (nowT.textContent !== c) { nowT.textContent = c; bar.setAttribute('aria-valuenow', String(Math.round(t))); bar.setAttribute('aria-valuetext', `${c} / ${mm(T.total)}`); }
    const end = !playing && t >= T.total - 0.05;
    if (shown !== playing || atEnd !== end) { shown = playing; atEnd = end; playBtn.replaceChildren(icon(playing ? I.pause : end ? I.again : I.play)); big.replaceChildren(icon(end ? I.again : I.play)); root.classList.toggle('playing', playing); root.classList.toggle('ended', end); }
  }
  // السحب: المشهد يتحرك معك ساكت، ولو كان شغال يكمل من المكان الجديد
  const seekTo = (e) => { const r = bar.getBoundingClientRect(), p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); t = Math.min(p * T.total, T.total - 0.1); paint(); tip.replaceChildren(h('b', {}, mm(t)), ' ', bidi(steps[T.stepAt(t)].label, lang)); const w = tip.offsetWidth / 2; tip.style.transform = `translateX(${Math.max(w, Math.min(r.width - w, p * r.width)).toFixed(1)}px) translateX(-50%)`; };
  bar.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); bar.focus({ preventScroll: true }); bar.setPointerCapture(e.pointerId); dragging = playing ? 'play' : 'stop'; if (playing) pause(); bar.classList.add('drag'); seekTo(e); });
  bar.addEventListener('pointermove', (e) => { if (dragging) seekTo(e); });
  const drop = (e) => { if (!dragging) return; dragging = false; bar.classList.remove('drag'); if (e.type === 'pointerup') play(); };
  bar.addEventListener('pointerup', drop); bar.addEventListener('pointercancel', drop);

  // المشهد: ضغطة = تشغيل أو إيقاف، ضغطتين على الجنب = 5 ثواني
  let moved = false, px = 0, py = 0, tapAt = 0, tapSide = 0;
  const skip = (s) => { goto(t + s); blink('', s > 0 ? '+5' : '−5', s > 0 ? 'r' : 'l'); };
  stage.addEventListener('click', (e) => {
    if (e.target.tagName !== 'CANVAS' || moved) return;
    const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, side = x > 0.65 ? 1 : x < 0.35 ? -1 : 0;
    if (side && side === tapSide && e.timeStamp - tapAt < 320) { tapAt = 0; skip(side * 5); return; }
    tapAt = e.timeStamp; tapSide = side; toggle(); blink(playing ? I.play : I.pause);
  });
  stage.addEventListener('pointerdown', (e) => { moved = false; px = e.clientX; py = e.clientY; }, true); stage.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - px, e.clientY - py) > 8) moved = true; }, true);

  // الصوت: الزر يفتح لوحة فيها مستوى صوت الشرح ومستوى المؤثرات وكتم الكل، والتفاصيل في الإعدادات
  const change = (k, v) => { pref[k] = v; savePref(pref); refresh(); levels(); if (playing) { animSound.start(def.hue, bedOn()); if (k === 'voice' || k === 'mute') { loaded = -1; sayFrom(t); } } };
  const muteBtn = btn('الصوت', I.sound, () => openVol(volBox.hidden));
  const rateBtn = h('button', { type: 'button', class: 'anim-b anim-ratebtn', 'aria-label': 'السرعة', title: 'السرعة', dir: 'ltr', onclick: () => setRate(nextRate(RATES, pref.rate)) });
  const setRate = (v) => { pref.rate = v; savePref(pref); if (voice) voice.playbackRate = voice.defaultPlaybackRate = v; refresh(); };
  const row = (label, node) => h('div', { class: 'anim-row' }, h('span', {}, label), node);
  const sw = {}; const swRow = (label, key) => { sw[key] = h('button', { type: 'button', class: 'anim-sw', role: 'switch', 'aria-label': label, onclick: () => change(key, !pref[key]) }, h('i')); return row(label, sw[key]); };
  // شريط مستوى برقم حي. تحريكه وهو مكتوم يرجّع الصوت.
  const fader = (label, key, done) => { const num = h('output', { class: 'anim-pct', dir: 'ltr' }); const el = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(pref[key] * 100)), class: 'anim-mix', 'aria-label': label, dir: 'ltr' });
    const show = () => { num.textContent = el.value + '%'; el.style.setProperty('--p', el.value + '%'); }; show();
    el.addEventListener('input', () => { pref[key] = el.value / 100; if (pref.mute) change('mute', false); show(); levels(); }); el.addEventListener('change', () => { savePref(pref); done && done(); });
    return h('div', { class: 'anim-fade', dir: 'ltr' }, el, num); };
  const volBox = h('div', { class: 'anim-set anim-vol', hidden: true, role: 'dialog', 'aria-label': 'مستوى الصوت' },
    voice ? row('مستوى صوت الشرح', fader('مستوى صوت الشرح', 'vox')) : null, row('قوة المؤثرات والخلفية', fader('قوة المؤثرات والخلفية', 'mix', () => { if (!pref.mute && pref.fx) animSound.fx('pop1'); })), swRow('كتم كل الأصوات', 'mute'));
  const openVol = (on) => { if (on) { sheet.hidden = true; gear.setAttribute('aria-expanded', 'false'); } volBox.hidden = !on; muteBtn.setAttribute('aria-expanded', String(on)); if (on) volBox.querySelector('input').focus({ preventScroll: true }); else muteBtn.focus({ preventScroll: true }); };
  const rates = RATES.map((v) => h('button', { type: 'button', class: 'anim-o', dir: 'ltr', onclick: () => setRate(v) }, v + '×'));
  const sizes = [0, 1, 2].map((v) => h('button', { type: 'button', class: 'anim-o s' + v, 'aria-label': ['خط صغير', 'خط وسط', 'خط كبير'][v], onclick: () => { change('text', v); root.dataset.text = String(v); } }, lang === 'en' ? 'A' : 'أ'));
  const zin = btn('تكبير', I.plus, () => kit.zoom(0.85)), zout = btn('تصغير', I.minus, () => kit.zoom(1.18));
  holdRepeat(zin, () => { kit.zoom(0.92); }); holdRepeat(zout, () => { kit.zoom(1.09); });
  const sheet = h('div', { class: 'anim-set', hidden: true, role: 'dialog', 'aria-label': 'إعدادات المشغّل' },
    h('div', { class: 'anim-set-h' }, h('b', {}, 'إعدادات المشغّل'), h('button', { type: 'button', class: 'anim-o', onclick: () => openSet(false) }, 'تم')),
    voice ? swRow('التعليق الصوتي', 'voice') : null, swRow('مؤثرات المشهد', 'fx'), swRow('خلفية هادية', 'bed'),
    row('السرعة', h('div', { class: 'anim-os', dir: 'ltr' }, rates)), row('حجم النص', h('div', { class: 'anim-os' }, sizes)), swRow('كرّر الخطوة الحالية', 'loop'),
    row('قرب المشهد', h('div', { class: 'anim-os' }, zout, zin, h('button', { type: 'button', class: 'anim-o', onclick: () => kit.reset() }, 'الوضع الأصلي'))));
  const gear = btn('إعدادات المشغّل', I.gear, () => openSet(sheet.hidden));
  function openSet(on) { if (on) { volBox.hidden = true; muteBtn.setAttribute('aria-expanded', 'false'); } sheet.hidden = !on; gear.setAttribute('aria-expanded', String(on)); if (on) sheet.querySelector('button').focus({ preventScroll: true }); else gear.focus({ preventScroll: true }); }
  function refresh() {
    for (const k in sw) sw[k].setAttribute('aria-checked', String(!!pref[k]));
    muteBtn.replaceChildren(icon(pref.mute ? I.mute : I.sound)); muteBtn.setAttribute('aria-pressed', String(pref.mute));
    rateBtn.textContent = pref.rate + '×'; rates.forEach((b, i) => b.classList.toggle('on', RATES[i] === pref.rate)); sizes.forEach((b, i) => b.classList.toggle('on', i === pref.text));
  }
  const prev = btn('الخطوة السابقة', I.prev, () => jump(prevStep(T, t))); const next = btn('الخطوة التالية', I.next, () => jump(Math.min(N - 1, T.stepAt(t) + 1)));
  // ملء الشاشة: كلاس ثابت (يشتغل على الآيفون) + ملء الشاشة الحقيقي لو المتصفح يدعمه
  const setFull = (on) => { root.classList.toggle('full', on); document.documentElement.classList.toggle('anim-lock', on); kit.renderer.domElement.style.touchAction = on ? 'none' : 'pan-y'; full.replaceChildren(icon(on ? I.small : I.full)); if (on && root.requestFullscreen) root.requestFullscreen().catch(() => {}); if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  const full = btn('ملء الشاشة', I.full, () => setFull(!root.classList.contains('full')));
  kit.renderer.domElement.style.touchAction = 'pan-y'; // السحب لفوق وتحت ينزّل الصفحة، ويمين ويسار يدوّر المشهد
  const onFs = () => { if (!document.fullscreenElement && root.classList.contains('full') && root.requestFullscreen) setFull(false); };
  const onVis = () => { if (document.hidden && playing) pause(); };
  const onDoc = (e) => { if (!sheet.hidden && !sheet.contains(e.target) && !gear.contains(e.target)) { sheet.hidden = true; gear.setAttribute('aria-expanded', 'false'); } if (!volBox.hidden && !volBox.contains(e.target) && !muteBtn.contains(e.target)) { volBox.hidden = true; muteBtn.setAttribute('aria-expanded', 'false'); } };
  const onKey = (e) => {
    if (!root.isConnected || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { if (!volBox.hidden) openVol(false); else if (!sheet.hidden) openSet(false); else if (root.classList.contains('full')) setFull(false); return; }
    if (e.target !== bar && /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); toggle(); } else if (e.key === 'ArrowRight') { e.preventDefault(); goto(t + 5); } else if (e.key === 'ArrowLeft') { e.preventDefault(); goto(t - 5); } else if (e.code === 'KeyM') change('mute', !pref.mute); else if (e.code === 'KeyF') setFull(!root.classList.contains('full'));
  };
  document.addEventListener('fullscreenchange', onFs); document.addEventListener('visibilitychange', onVis); document.addEventListener('keydown', onKey); document.addEventListener('pointerdown', onDoc, true);

  stage.append(big, flash, spin); if (quiz) stage.append(quiz);
  root.append(h('div', { class: 'anim-hd' }, h('h2', {}, bidi(pick(def.title), lang)), h('p', { class: 'hint' }, bidi(pick(def.intro) || '', lang))),
    h('div', { class: 'anim-main' }, h('div', { class: 'anim-left' }, stage,
      h('div', { class: 'anim-time', dir: 'ltr' }, nowT, bar, endT),
      h('div', { class: 'anim-dock', dir: 'ltr' }, h('div', { class: 'anim-grp' }, muteBtn, rateBtn), h('div', { class: 'anim-grp mid' }, prev, playBtn, next), h('div', { class: 'anim-grp end' }, gear, full), sheet, volBox)), panel),
    chipRow,
    h('p', { class: 'hint anim-tip' }, 'اضغط أي خطوة أو جملة ويشتغل منها مباشرة. ضغطتين على جنب المشهد تقدّم أو ترجّع 5 ثواني، والسحب يمين ويسار يدوّره.'),
    def.caution ? h('p', { class: 'hint' }, bidi(pick(def.caution), lang)) : null,
    def.page ? h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn ghost', onclick: () => onGo && onGo(def.page) }, `افتح الشريحة ${def.page}`)) : null);
  for (const x of [sheet, volBox]) x.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
  refresh(); levels(); paint(); kit.idle = true;
  if (!reduce) setTimeout(() => { if (root.isConnected && !playing && !gone && root.dataset.touched !== '1') play(); }, 450);
  root.addEventListener('pointerdown', () => { root.dataset.touched = '1'; }, { capture: true }); root.addEventListener('click', () => primeSound(), { capture: true });
  const watcher = new MutationObserver(() => {
    if (root.isConnected) return;
    gone = true; pause(); animSound.dispose();
    document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('visibilitychange', onVis); document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDoc, true); document.documentElement.classList.remove('anim-lock');
    tl.kill(); kit.dispose(); watcher.disconnect();
  });
  setTimeout(() => watcher.observe(document.body, { childList: true, subtree: true }), 800);
  return root;
}
