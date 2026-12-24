// Durable copy of the save in the artifact's private per-viewer database.
// Local save stays the fast path; the remote copy is merged in (never lowers anything).
import { progress } from './state.js';
import { h } from './dom.js';
import { applyQueue, permsOf, makeGrant } from '../core/economy.js';


export const syncStatus = { mode: 'local', listeners: new Set() };
const setMode = (m) => { syncStatus.mode = m; syncStatus.listeners.forEach((f) => f(m)); };

export async function startSync() {
  try {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') return;
    const [user, db] = await Promise.all([c.use('user'), c.use('db')]);
    if (!user || !db) return;
    const id = await user.id();
    if (!id) return;
    const ref = db.doc(`data/users/${id}/progress`);

    const snap = await ref.get();
    if (snap.exists) {
      const remote = snap.data();
      if (remote && typeof remote.save === 'string') progress.importJSON(remote.save);
    }

    let last = null;
    let writing = false;
    let dirty = false;
    const flush = async () => {
      if (writing) { dirty = true; return; }
      const json = progress.exportJSON();
      if (json === last) return;
      writing = true;
      try {
        await ref.set({ save: json, updatedAt: Date.now() });
        last = json;
        setMode('durable');
      } catch { setMode('local'); }
      writing = false;
      if (dirty) { dirty = false; flush(); }
    };
    let timer = null;
    progress.subscribe(() => { clearTimeout(timer); timer = setTimeout(flush, 1500); });
    await flush();
  } catch { setMode('local'); }
}

// ---- who is here:
// Who is looking at the site: the or a guest (study only).
// The page asks the platform, which decides; without the platform everyone is a guest.

export const access = { ready: false, owner: false, id: '', perms: {}, blocks: {}, suspended: { on: false, msg: '' }, db: null, people: [], applied: [] };
access.can = (p) => access.owner || !!access.perms[p];
const listeners = new Set();
export const onAccess = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => { paintState(); listeners.forEach((f) => f(access)); };

// Suspension and restrictions the
function paintState() {
  const off = access.owner;
  const blocked = Object.entries(access.blocks || {}).filter(([, v]) => v).map(([k]) => k);
  document.documentElement.dataset.block = off ? '' : blocked.join(' ');
  let lock = document.querySelector('.lock-screen');
  if (!off && access.suspended?.on) {
    if (!lock) { lock = h('div', { class: 'lock-screen', role: 'alertdialog', 'aria-modal': 'true' }, h('div', { class: 'lock-card' }, h('div', { class: 'lock-ico', 'aria-hidden': 'true', text: '🔒' }), h('h2', { text: 'الحساب موقوف مؤقتاً' }), h('p', { class: 'lock-msg' }), h('p', { class: 'hint', text: 'تقدمك محفوظ كاملاً. يرجع كل شيء لما يفتح لك صاحب الموقع الحساب.' }))); document.body.append(lock); }
    lock.querySelector('.lock-msg').textContent = access.suspended.msg || '';
  } else if (lock) lock.remove();
}
const gref = (id) => access.db.doc(`grants/${id}`);
const rows = (snap) => { const out = []; if (snap && snap.docs) snap.docs.forEach((d) => out.push({ id: d.id, ...(d.data() || {}) })); else if (snap && snap.forEach) snap.forEach((d) => out.push({ id: d.id, ...(d.data() || {}) })); return out; };

let _prog = null, _item = null;
const newCode = () => { const a = new Uint8Array(8); try { crypto.getRandomValues(a); } catch { for (let i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256); } return 'd-' + [...a].map((x) => x.toString(16).padStart(2, '0')).join(''); };

// Works out who is here. The platform may not know this viewer (opened the public link before being invited),
// so the person also carries a code of their own. It is kept in their save and never changes once chosen.
async function resolveAccess(progress, itemName) {
  let platformId = '';
  try {
    const c = window.claude;
    if (c && typeof c.use === 'function') {
      const user = await c.use('user');
      access.hasUser = !!user;
      if (user) {
        access.owner = !!(await user.isOwner?.());
        try { platformId = (await user.id?.()) || ''; } catch { /* needs the declaration */ }
      }
      try { access.db = access.db || await c.use('db'); } catch { access.db = null; }
    }
  } catch { /* guest */ }
  access.platformId = platformId;
  let code = progress.state.player.code;
  if (!code) { code = platformId || newCode(); progress.setCode(code); }
  access.id = code;
  if (access.db && access.id) await refreshMine(progress, itemName);
}

export async function startAccess(progress, itemName) {
  _prog = progress; _item = itemName;
  await resolveAccess(progress, itemName);
  access.ready = true;
  emit();
  goLive(progress, itemName);
  // Several ways to hear about the owner's changes, so one slow path never leaves a person waiting:
  // live subscription (above), a short timer, and a check whenever they touch the page.
  if (access.db && access.id && !access.owner) {
    let busy = false, lastAt = 0, busyAt = 0;
    const pull = async () => {
      if (document.hidden) return;
      if (busy && Date.now() - busyAt < 12000) return;
      busy = true; busyAt = lastAt = Date.now();
      try {
        const got = await refreshMine(progress, itemName);
        if (!access.hasUser) await resolveAccess(progress, itemName);
        if (got.length) window.dispatchEvent(new CustomEvent('mq-gifts', { detail: got }));
      } catch { /* next time */ }
      busy = false;
    };
    setInterval(pull, 60000);
    const touch = () => { if (Date.now() - lastAt > 4000) pull(); };
    ['pointerdown', 'keydown', 'focus', 'online'].forEach((ev) => window.addEventListener(ev, touch, { passive: true }));
  }
}

// "Check again": the platform may recognise the account now (for example after accepting an invitation).
export async function recheckAccess() { if (!_prog) return access; await resolveAccess(_prog, _item); goLive(_prog, _item); emit(); return access; }

// Reads this person's record: permissions, and gifts that arrived since last time.
function applyMine(progress, doc, itemName) {
  access.perms = permsOf(doc);
  access.blocks = (doc && typeof doc.blocks === 'object' && doc.blocks) || {};
  access.suspended = (doc && typeof doc.suspended === 'object' && doc.suspended) || { on: false, msg: '' };
  if (progress) progress.perks = { freeShop: !!access.perms.freeShop, halfShop: !!access.perms.halfShop, streakSafe: !!access.perms.streakSafe, doubleXp: !!access.perms.doubleXp, blockShop: !access.owner && !!access.blocks.shop, blockReview: !access.owner && !!access.blocks.review };
  if (progress && progress.restoreStreak) progress.restoreStreak();
  access.applied = progress ? applyQueue(progress, doc, itemName) : [];
  emit();
  return access.applied;
}

export async function refreshMine(progress, itemName) {
  if (!access.db || !access.id) return [];
  try {
    const snap = await withTimeout(gref(access.id).get());
    return applyMine(progress, snap.exists ? snap.data() : null, itemName);
  } catch { access.applied = []; emit(); return access.applied; }
}

// Live delivery: the owner's change reaches this person within a second or two, no refresh needed.
let liveFor = '';
function goLive(progress, itemName) {
  if (access.owner || !access.db || !access.id || liveFor === access.id) return;
  try {
    const ref = gref(access.id);
    if (typeof ref.onSnapshot !== 'function') return;
    liveFor = access.id;
    ref.onSnapshot((snap) => {
      try {
        const got = applyMine(progress, snap && snap.exists ? snap.data() : null, itemName);
        if (got.length) window.dispatchEvent(new CustomEvent('mq-gifts', { detail: got }));
      } catch { /* the timer below still catches up */ }
    }, () => { liveFor = ''; setTimeout(() => goLive(progress, itemName), 5000); });
  } catch { liveFor = ''; }
}

//.
export async function loadPeople() {
  if (!access.owner || !access.db) return [];
  try { access.people = rows(await access.db.collection('grants').get()).sort((x, y) => (y.updatedAt || 0) - (x.updatedAt || 0)); } catch { access.people = []; }
  return access.people;
}
export const addPerson = (id, label) => update(String(id || '').trim(), () => ({ label: String(label || '').trim().slice(0, 30) }));

// Owner: read one person's record (for showing their current permissions and gift history).
export async function readPerson(id) {
  if (!access.owner || !access.db || !id) return null;
  try { const s = await gref(id).get(); return s.exists ? s.data() : { perms: {}, queue: [] }; } catch { return null; }
}

//
// the second read the list before the first was saved, then wrote it back without the first gift.
const chains = new Map();
const serial = (id, job) => { const run = (chains.get(id) || Promise.resolve()).then(job, job); chains.set(id, run.catch(() => {})); return run; };
export const withTimeout = (p, ms = 9000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
function update(id, fn, check) {
  if (!access.owner || !access.db || !id) return Promise.resolve(false);
  return serial(id, async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const s = await withTimeout(gref(id).get());
        const doc = s.exists ? s.data() : {};
        const next = { label: doc.label || '', suspended: doc.suspended || { on: false, msg: '' }, blocks: doc.blocks || {}, perms: permsOf(doc), queue: Array.isArray(doc.queue) ? doc.queue : [], ...fn({ perms: permsOf(doc), queue: Array.isArray(doc.queue) ? doc.queue : [] }), updatedAt: Date.now() };
        await withTimeout(gref(id).set(next));
        if (!check) return true;
        const v = await withTimeout(gref(id).get());
        if (v.exists && check(v.data())) return true;
      } catch { /* try again */ }
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
    return false;
  });
}
export const setPerm = (id, perm, on) => update(id, (d) => ({ perms: { ...d.perms, [perm]: !!on } }));
export const sendGrant = (id, type, n, extra) => { const g = makeGrant(type, n, extra); return g ? update(id, (d) => ({ queue: [...d.queue, g].slice(-60) }), (doc) => Array.isArray(doc.queue) && doc.queue.some((x) => x && x.gid === g.gid)).then((ok) => (ok ? g : false)) : Promise.resolve(false); };
export const setBlock = (id, k, on) => update(id, (d) => ({ blocks: { ...(d.blocks || {}), [k]: !!on } }));
export const setSuspended = (id, on, msg) => update(id, () => ({ suspended: { on: !!on, msg: String(msg || '').slice(0, 140), at: Date.now() } }));
export const revokeAll = (id) => update(id, () => ({ perms: {}, blocks: {}, suspended: { on: false, msg: '' } }));

// ---- the visitor's display name ----

export const OWNER_NAME = '';
export const playerName = (progress) => progress.state.player?.name || '';
// Shop titles carry {name} so every learner sees their own name, never someone else's.
export const fillName = (text, progress) => String(text || '').replace(/\{name\}/g, playerName(progress) || 'بطل').trim();

// First visit for a guest: ask for a name once. The
export async function ensureName(progress) {
  if (playerName(progress)) return;
  if (access.owner) { progress.setName(OWNER_NAME); return; }
  // مسجّل بحساب (جوجل/إيميل) وله اسم: نستعمله بدون سؤال.
  try {
    const { getAuth } = await import('/shared/auth.js');
    const u = (await getAuth()).current();
    const nm = u && !u.isAnonymous && (u.displayName || '').trim().split(/\s+/)[0];
    if (nm && progress.setName(nm)) return;
  } catch { /* نسأل عادي */ }
  if (!playerName(progress)) askName(progress);
}

export function askName(progress, { onDone } = {}) {
  if (document.querySelector('.name-ask')) return;
  const input = h('input', { type: 'text', class: 'name-in', maxlength: '24', placeholder: 'اكتب اسمك', 'aria-label': 'اسمك', autocomplete: 'nickname', enterkeyhint: 'done', value: playerName(progress) });
  const go = () => { if (!progress.setName(input.value)) { input.focus(); return; } box.remove(); onDone && onDone(); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  const box = h('div', { class: 'name-ask', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'اسمك' },
    h('div', { class: 'name-card' },
      h('h2', { text: 'أهلاً فيك 👋' }),
      h('p', { text: 'وش اسمك؟ يظهر في الميداليات والألقاب وتقدمك محفوظ لك وحدك.' }),
      input,
      h('button', { type: 'button', class: 'btn primary big', onclick: go }, 'ابدأ'),
      h('button', { type: 'button', class: 'btn ghost', onclick: () => { progress.setName('ضيف'); box.remove(); onDone && onDone(); } }, 'تخطّي (أدخل كضيف)')));
  document.body.append(box);
  setTimeout(() => { if (!matchMedia('(pointer: coarse)').matches) input.focus(); }, 50);
}
