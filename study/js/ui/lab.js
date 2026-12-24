import { h, clear, nf, setText } from './dom.js';
import { audio } from './audio.js';
import { createGraphScene } from './labscenes/graph.js';
import { WORLDS, TOPICS } from '../../data/topics.js';
import { LABS } from '../../data/labs/index.js';
import { worldArt } from './worldart.js';

const SCENES = { 'cell-injury': () => import('./labscenes/cell-injury.js'), 'pedigree-mutation-tutorial': () => import('./labscenes/pedigree.js') };
const SCENARIOS = {
  // lab-specific quick scenarios can be added by data: lab.scenarios = [[label, values]]
  'cell-injury': [
    ['أعد الدم عند 25 دقيقة', { minutes: 25, reperfuse: true, antiox: false }],
    ['الدم تأخر لـ 45 دقيقة', { minutes: 45, reperfuse: true, antiox: false }],
    ['بدون علاج لـ 60 دقيقة', { minutes: 60, reperfuse: false, antiox: false }],
  ],
};

// Generic lab view: controls -> pure simulate() -> scene + meters + cited notes.
// Labs are optional: nothing here touches progress or XP.
export async function renderLab(lab, onGo) {
  const scene = lab.scene ? createGraphScene(lab.scene) : (await SCENES[lab.id]()).createScene();
  const values = Object.fromEntries(lab.controls.map((c) => [c.id, c.value]));
  const verdict = h('div', { class: 'lab-verdict', role: 'status', 'aria-live': 'polite' });
  const meters = h('div', { class: 'meters' });
  const notes = h('ul', { class: 'lab-notes' });
  const ctrls = h('div', { class: 'lab-controls' });

  function paint() {
    const r = lab.simulate(values);
    scene.update(r, values);
    verdict.className = `lab-verdict ${r.verdict.tone}`;
    setText(verdict, r.verdict.label_ar);
    clear(meters).append(...r.meters.map((m) => h('div', { class: 'meter' + (m.good ? ' good' : '') },
      h('span', { class: 'm-l', text: m.label_ar }),
      h('div', { class: 'bar' }, h('i', { style: { width: `${Math.round(m.value * 100)}%` } })))));
    clear(notes).append(...r.notes.map((n) => h('li', null, n.ar, ' ',
      onGo ? h('button', { type: 'button', class: 'src', onclick: () => onGo(n.page) }, `ص${n.page}`) : null)));
  }

  function drawControls() {
    clear(ctrls).append(...lab.controls.map((c) => {
      if (c.type === 'range') {
        const out = h('b', { class: 'val', text: String(values[c.id]) });
        return h('label', { class: 'ctl' }, h('span', { text: c.label_ar }), out,
          h('input', { type: 'range', min: String(c.min), max: String(c.max), step: String(c.step), value: String(values[c.id]), oninput: (e) => { values[c.id] = Number(e.target.value); out.textContent = e.target.value; paint(); } }));
      }
      if (c.type === 'choice') return h('div', { class: 'ctl-choice' }, h('span', { class: 'ctl-l', text: c.label_ar }),
        h('div', { class: 'seg wrap', role: 'group', 'aria-label': c.label_ar }, c.options.map((o) => h('button', { type: 'button', class: 'seg-i' + (values[c.id] === o.value ? ' on' : ''), 'aria-pressed': String(values[c.id] === o.value), onclick: () => { values[c.id] = o.value; audio.play('select'); drawControls(); paint(); } }, o.label_ar))));
      return h('button', { type: 'button', class: 'toggle' + (values[c.id] ? ' on' : ''), 'aria-pressed': String(!!values[c.id]), onclick: () => { values[c.id] = !values[c.id]; audio.play('select'); drawControls(); paint(); } }, c.label_ar);
    }));
  }

  const sc = (lab.scenarios || SCENARIOS[lab.id] || []).map(([label, v]) => h('button', { type: 'button', class: 'btn', onclick: () => { Object.assign(values, v); audio.play('reveal'); drawControls(); paint(); } }, label));
  // "Play the time": sweeps the first slider from its start to its end, so the whole story unfolds on its own.
  const rc = lab.controls.find((c) => c.type === 'range');
  let timer = null;
  const playBtn = rc ? h('button', { type: 'button', class: 'btn primary', onclick: () => togglePlay() }, '▶ شغّل القصة') : null;
  function stopPlay() { clearInterval(timer); timer = null; if (playBtn) playBtn.textContent = '▶ شغّل القصة'; }
  function togglePlay() {
    if (timer) { stopPlay(); return; }
    const frames = 48; let i = 0;
    playBtn.textContent = '⏹ وقّف';
    audio.play('reveal');
    timer = setInterval(() => {
      if (!playBtn.isConnected) { stopPlay(); return; }
      i += 1;
      const raw = rc.min + ((rc.max - rc.min) * i) / frames;
      values[rc.id] = Math.min(rc.max, Math.round(raw / rc.step) * rc.step);
      drawControls(); paint();
      if (i >= frames) stopPlay();
    }, 170);
  }
  drawControls(); paint();
  return h('section', { class: 'lab' },
    h('h2', { text: lab.title_ar }), h('p', { class: 'lead', text: lab.intro_ar }),
    h('div', { class: 'lab-grid' }, h('div', { class: 'lab-stage' }, scene.el, verdict), h('div', { class: 'lab-side' }, ctrls, h('div', { class: 'row' }, playBtn, sc), meters)),
    h('h3', { text: 'إيش يحصل الآن' }), notes,
    h('p', { class: 'sub', text: lab.caution_ar }));
}

// "The Lab" hub: every lab in one place, grouped by subject, each tied to its lecture. Labs stay optional: this page
// never touches XP or progress. Only a small "tried it" list is kept in this browser.
const SEEN_KEY = 'mq_labseen_v1';
const readSeen = () => { try { const v = JSON.parse(localStorage.getItem(SEEN_KEY)); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); } };
const writeSeen = (set) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...set])); } catch { /* storage unavailable: skip */ } };

// Plain list used by the page (and tests): [{ world, color, labs: [{ lecture, topic, title_ar, lecture_ar, lecture_en }] }].
export function labsByWorld() {
  return Object.entries(WORLDS).map(([id, w]) => ({
    world: id, title_ar: w.title_ar, color: w.color,
    labs: w.topics.filter((t) => TOPICS[t]?.lecture && LABS[TOPICS[t].lecture]).map((t) => ({
      lecture: TOPICS[t].lecture, topic: t, title_ar: LABS[TOPICS[t].lecture].title_ar, lecture_ar: TOPICS[t].title_ar, lecture_en: TOPICS[t].title,
    })),
  })).filter((g) => g.labs.length);
}

export function renderLabsHub() {
  const seen = readSeen();
  const groups = labsByWorld();
  const all = groups.flatMap((g) => g.labs);
  let only = null;
  const body = h('div', { class: 'labs-body' });
  const chips = h('div', { class: 'labs-chips', role: 'group', 'aria-label': 'تصفية حسب المادة' });

  const open = (l) => { seen.add(l.lecture); writeSeen(seen); location.hash = `#lecture-${l.lecture}-lab`; };
  const card = (l, color, i) => h('a', { class: 'lab-card' + (seen.has(l.lecture) ? ' seen' : ''), href: `#lecture-${l.lecture}-lab`, style: { '--world': color, '--i': String(i) }, onclick: () => { seen.add(l.lecture); writeSeen(seen); } },
    h('span', { class: 'lc-flask', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('b', { text: l.title_ar }),
    h('span', { class: 'lc-lec' }, h('span', { text: l.lecture_ar }), h('small', { dir: 'ltr', text: l.lecture_en })),
    h('span', { class: 'lc-go', text: seen.has(l.lecture) ? '✓ جرّبته' : 'جرّب الحين' }));

  function paint() {
    clear(body).append(...groups.filter((g) => !only || g.world === only).map((g) => h('section', { class: 'labs-world', style: { '--world': g.color } },
      h('div', { class: 'lw-head' }, h('span', { class: 'lw-art', 'aria-hidden': 'true' }, worldArt(g.world)), h('h2', { text: g.title_ar }), h('small', { text: `${nf(g.labs.filter((l) => seen.has(l.lecture)).length)} / ${nf(g.labs.length)}` })),
      h('div', { class: 'labs-grid' }, g.labs.map((l, i) => card(l, g.color, i))))));
    clear(chips).append(
      h('button', { type: 'button', class: 'chip' + (only === null ? ' on' : ''), 'aria-pressed': String(only === null), onclick: () => { only = null; paint(); } }, 'الكل'),
      ...groups.map((g) => h('button', { type: 'button', class: 'chip' + (only === g.world ? ' on' : ''), style: { '--world': g.color }, 'aria-pressed': String(only === g.world), onclick: () => { only = g.world; paint(); } }, g.title_ar)));
  }
  paint();

  const surprise = () => { const pool = all.filter((l) => !seen.has(l.lecture)); const pick = (pool.length ? pool : all)[Math.floor(Math.random() * (pool.length || all.length))]; open(pick); };
  return h('div', { class: 'labs' },
    h('div', { class: 'labs-hero' },
      h('div', { class: 'lh-bubbles', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i'), h('i')),
      h('h1', { text: 'المعمل' }),
      h('p', { class: 'lead', text: 'جرّب بنفسك: حرّك المتغيرات وشوف وش يصير قبل ما تحفظ. كل معمل مربوط بمحاضرته، وما يغيّر نقاطك.' }),
      h('div', { class: 'lh-stats' }, h('span', { text: `${nf(all.length)} معمل` }), h('span', { text: `${nf(groups.length)} مواد` }), h('span', { text: `${nf(all.filter((l) => seen.has(l.lecture)).length)} جرّبتها` })),
      h('button', { type: 'button', class: 'btn primary big', onclick: surprise }, '🎲 جرّب معمل عشوائي')),
    chips, body);
}
