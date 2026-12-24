import { h, clear, getMotion, setMotion, getKeywords, setKeywords } from './dom.js';
import { audio } from './audio.js';
import { toast } from './celebrate.js';
import { syncStatus } from './sync.js';
import { getUiLang, setUiLang } from './uilang.js';
import { BUILT_AT } from '../../data/build.js';
import { getCardMode, setCardMode } from './cardmode.js';
import { access, recheckAccess, onAccess, loadPeople, addPerson, readPerson, setPerm, setBlock, setSuspended, sendGrant, revokeAll } from './sync.js';
import { PERMS, BLOCKS, GRANT_TYPES, makeGrant, applyGrant } from '../core/economy.js';
import { SHOP } from '../../data/shop.js';
import { askName, playerName, fillName } from './sync.js';

// Same instant for everyone, always shown in Riyadh time.
export function formatBuilt(iso, lang) {
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-SA-u-nu-latn-ca-gregory', { timeZone: 'Asia/Riyadh', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: lang !== 'en' }).format(new Date(iso));
}

export function renderMore(progress, settings) {
  const root = h('div', { class: 'more' }, h('h1', { text: 'الإعدادات' }));

  // language: switches the whole interface (and lecture/question language where English exists)
  const langBtn = (code, label) => h('button', { type: 'button', class: 'btn' + (getUiLang() === code ? ' primary' : ''), 'aria-pressed': String(getUiLang() === code), lang: code, onclick: () => { if (getUiLang() !== code) { settings.setLang(code); audio.play('select'); } } }, label);
  root.append(h('section', { class: 'panel' }, h('h2', { text: 'اللغة · Language' }),
    h('p', { class: 'hint', text: 'يغيّر لغة كل الواجهات. شرح المحاضرات والأسئلة يتحوّل للإنجليزي معها في الأماكن اللي فيها ترجمة.' }),
    h('div', { class: 'row' }, langBtn('ar', 'العربية'), langBtn('en', 'English'))));

  // motion: the device's "reduce animations" switch can silently turn every animation off, so the choice is here
  const motionBtn = (code, label) => h('button', { type: 'button', class: 'btn' + (getMotion() === code ? ' primary' : ''), 'aria-pressed': String(getMotion() === code), onclick: () => { setMotion(code); renderMotion(); audio.play('select'); } }, label);
  const motionRow = h('div', { class: 'row' });
  const renderMotion = () => motionRow.replaceChildren(motionBtn('on', 'كاملة'), motionBtn('auto', 'حسب جهازي'), motionBtn('off', 'بدون حركة'));
  renderMotion();
  root.append(h('section', { class: 'panel' }, h('h2', { text: 'الحركة والأنيميشن' }),
    h('p', { class: 'hint', text: 'كاملة: كل الحركات تشتغل. حسب جهازي: تتبع إعداد «تقليل الحركة» في جهازك، وبعض أجهزة الكمبيوتر تشغّله بدون ما تدري فتوقف كل الأنيميشن. بدون حركة: تهدأ الشاشة لو الحركة تزعجك.' }),
    motionRow));

  // flashcards: one star for questions and cards together (original look), or two separate stars
  const modeBtn = (code, label) => h('button', { type: 'button', class: 'btn' + (getCardMode() === code ? ' primary' : ''), 'aria-pressed': String(getCardMode() === code), onclick: () => { if (getCardMode() !== code) { setCardMode(code); audio.play('select'); toast('تم الحفظ', 'ok'); renderModes(); } } }, label);
  const modeRow = h('div', { class: 'row' });
  const renderModes = () => modeRow.replaceChildren(modeBtn('split', 'نجمتان منفصلتان'), modeBtn('merged', 'نجمة واحدة (الشكل القديم)'));
  renderModes();
  root.append(h('section', { class: 'panel' }, h('h2', { text: 'نجوم بطاقات المراجعة' }),
    h('p', { class: 'hint', text: 'منفصلتان: نجمة للأسئلة ونجمة للبطاقات، ولكل واحدة مجموعتها في البطاقات. نجمة واحدة: الشكل القديم، تجمع النوعين في مجموعة وحدة. ما يضيع شيء من نجومك في الحالتين.' }),
    modeRow));

  // last update, in Riyadh time so every viewer sees the same moment
  root.append(h('section', { class: 'panel' }, h('h2', { text: 'آخر تحديث' }),
    h('p', { class: 'big-time', dir: 'auto', text: `${formatBuilt(BUILT_AT, getUiLang())} (توقيت الرياض)` }),
    h('p', { class: 'hint', text: 'نفس الوقت يظهر لكل من يفتح الرابط، فتقدر تعرف إذا كانت نسختك آخر نسخة.' })));

  // coloured key words in the explanations
  const kwRow = h('div', { class: 'row' });
  const kwBtn = (code, label) => h('button', { type: 'button', class: 'btn' + (getKeywords() === code ? ' primary' : ''), 'aria-pressed': String(getKeywords() === code), onclick: () => { setKeywords(code); renderKw(); } }, label);
  const renderKw = () => kwRow.replaceChildren(kwBtn('on', 'تلوين مفعّل'), kwBtn('off', 'بدون تلوين'));
  renderKw();
  root.append(h('section', { class: 'panel' }, h('h2', { text: 'الكلمات المهمة' }),
    h('p', { class: 'hint', text: 'تظهر المصطلحات المهمة في الشرح بلون واضح وخط عريض، ولكل ثيم لونه. مفعّل افتراضياً.' }),
    kwRow));
  // sound
  const vol = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(audio.volume), 'aria-label': 'مستوى الصوت', oninput: (e) => { audio.setVolume(Number(e.target.value)); settings.save(); }, onchange: () => audio.play('correct') });
  const sw = h('button', { type: 'button', class: 'btn' + (audio.enabled ? ' primary' : ''), 'aria-pressed': String(audio.enabled), onclick: () => { audio.setEnabled(!audio.enabled); settings.save(); sw.textContent = audio.enabled ? 'الصوت شغّال' : 'الصوت مقفل'; sw.classList.toggle('primary', audio.enabled); sw.setAttribute('aria-pressed', String(audio.enabled)); } }, audio.enabled ? 'الصوت شغّال' : 'الصوت مقفل');
  root.append(h('section', { class: 'panel' }, h('h2', { text: 'الصوت' }), h('p', { class: 'hint', text: 'مفعّل افتراضياً، وتقدر تقفله أو توطّيه من هنا.' }), h('div', { class: 'row' }, sw, vol)));

  // save status + backup
  const status = h('p', { class: 'status' });
  const paint = (m) => { status.textContent = m === 'durable' ? 'تقدمك محفوظ في حسابك على الخادم، وفي هذا المتصفح.' : 'تقدمك محفوظ في هذا المتصفح فقط. حمّل نسخة احتياطية من تحت للاحتياط.'; status.className = 'status ' + (m === 'durable' ? 'ok' : 'warn'); };
  paint(syncStatus.mode);
  const fn = (m) => { if (status.isConnected) paint(m); else syncStatus.listeners.delete(fn); };
  syncStatus.listeners.add(fn);

  const area = h('textarea', { class: 'code', rows: '5', placeholder: 'الصق هنا نص نسخة احتياطية سبق وحفظتها', 'aria-label': 'نص النسخة الاحتياطية', dir: 'ltr' });
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', class: 'file', 'aria-label': 'اختر ملف نسخة احتياطية', onchange: async (e) => { const f = e.target.files[0]; if (f) area.value = await f.text(); } });
  const exportBtn = h('button', { type: 'button', class: 'btn primary', onclick: async () => {
    const json = progress.exportJSON();
    const name = `study-backup-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      const dl = await window.claude?.use?.('downloads');
      if (dl) { await dl.save({ filename: name, data: json }); toast('تم حفظ النسخة الاحتياطية', 'ok'); return; }
    } catch (e) { if (e && e.code === 'declined') return; }
    area.value = json;
    try { await navigator.clipboard.writeText(json); toast('نسخت النص، احفظه في مكان آمن', 'ok'); } catch { toast('النص ظهر في الصندوق، انسخه واحفظه', 'info'); }
  } }, 'احفظ نسخة احتياطية');
  const copyBtn = h('button', { type: 'button', class: 'btn', onclick: async () => { const json = progress.exportJSON(); area.value = json; try { await navigator.clipboard.writeText(json); toast('نسخت نص التقدم. الصقه في جهازك الثاني وأضغط «استعد من نسخة».', 'ok'); } catch { toast('النص ظهر في الصندوق، انسخه وانقله لجهازك الثاني', 'info'); } } }, 'انسخ التقدم لجهاز ثاني');
  const importBtn = h('button', { type: 'button', class: 'btn', onclick: () => {
    const r = progress.importJSON(area.value.trim(), { adoptCode: true });
    toast(r.ok ? 'استُعيد تقدمك. ما نقص منه شيء.' : 'النص ما يشبه نسخة احتياطية صحيحة.', r.ok ? 'ok' : 'warn');
    if (r.ok) area.value = '';
  } }, 'استعد من نسخة');
  root.append(h('section', { class: 'panel' }, h('h2', { text: 'تقدمك والنسخة الاحتياطية' }), status,
    h('p', { class: 'hint', text: 'الاستعادة تدمج النسخة مع تقدمك الحالي، وما تنزّل أي رقم عندك. وتنقل معها رمز حسابك، فتصير الأجهزة شخصاً واحداً.' }),
    h('div', { class: 'row' }, exportBtn, copyBtn), fileIn, area, h('div', { class: 'row' }, importBtn)));

  // name: shown in titles and the header
  const nameOut = h('b', { text: playerName(progress) || '—' });
  root.append(h('section', { class: 'panel' }, h('h2', { text: 'اسمك' }),
    h('p', { class: 'hint' }, 'الاسم الظاهر في الألقاب والميداليات: ', nameOut),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: () => askName(progress, { onDone: () => { nameOut.textContent = playerName(progress); toast('تم تغيير الاسم', 'ok'); } }) }, 'غيّر اسمي'))));

  //
  const slot = h('div', { class: 'owner-slot' });
  const s = progress.state;
  function ownerPanel() {
    const ME = '__me';
    const sel = h('select', { class: 'op-in', 'aria-label': 'الشخص' });
    const status = h('div', { class: 'op-status' });
    const newName = h('input', { type: 'text', class: 'share-url', maxlength: '30', placeholder: 'اسمه (لك أنت فقط)', 'aria-label': 'اسم الشخص' });
    const newId = h('input', { type: 'text', class: 'share-url', dir: 'ltr', placeholder: 'رمز حسابه', 'aria-label': 'رمز حساب الشخص' });
    const typeSel = h('select', { class: 'op-in', 'aria-label': 'نوع العطية' }, GRANT_TYPES.map((t) => h('option', { value: t.id, text: t.label_ar })));
    const amount = h('input', { type: 'number', inputmode: 'numeric', min: '0', class: 'op-in', value: '100', 'aria-label': 'الكمية' });
    const items = SHOP.filter((i) => i.kind !== 'prize');
    const itemSel = h('select', { class: 'op-in', 'aria-label': 'الغرض' }, items.map((i) => h('option', { value: i.id, text: fillName(i.name_ar, progress) })));
    const typeHint = h('p', { class: 'hint op-hint' });
    const noteIn = h('input', { type: 'text', class: 'share-url', maxlength: '140', placeholder: 'نص الرسالة', 'aria-label': 'نص الرسالة', hidden: true });
    const out = h('p', { class: 'hint', role: 'status' });
    const target = () => sel.value;
    const nameOf = (id) => access.people.find((p) => p.id === id)?.label || id;
    const fillPeople = () => { const keep = sel.value; sel.replaceChildren(h('option', { value: ME, text: 'أنا (حسابي)' }), ...access.people.map((p) => h('option', { value: p.id, text: `${p.label || '—'} · ${p.id.slice(0, 6)}` }))); if ([...sel.options].some((o) => o.value === keep)) sel.value = keep; };
    const toggleRow = h('div', { class: 'op-perms' });
    async function paintStatus() {
      const t = target(); itemSel.hidden = typeSel.value !== 'item'; const gt = GRANT_TYPES.find((x) => x.id === typeSel.value) || {}; noteIn.hidden = !gt.text; amount.hidden = !!gt.text; noteIn.placeholder = typeSel.value === 'rename' ? 'الاسم الجديد' : 'نص الرسالة'; typeHint.textContent = gt.desc_ar || '';
      toggleRow.replaceChildren(); status.replaceChildren();
      if (t === ME) { status.append(h('p', { class: 'hint', text: 'أنت المالك: كل المزايا مفتوحة لك دائماً، والعطايا هنا تنزل على حسابك مباشرة.' })); return; }
      const doc = await readPerson(t);
      if (!doc) { status.append(h('p', { class: 'hint', text: 'ما قدرت أقرأ بيانات هذا الشخص. تأكد من الرمز.' })); return; }
      let ci = 0;
      // One row per permission: icon, name, what it does, and a switch. The switch answers at once and puts itself back if the save fails.
      const card = ({ icon, title, desc, on, danger, save, say, extra }) => {
        let cur = on;
        const paint = (v) => { el.classList.toggle('on', v); sw.setAttribute('aria-checked', String(v)); };
        const sw = h('button', { type: 'button', class: 'op-sw', role: 'switch', 'aria-checked': String(on), 'aria-label': title, onclick: async () => {
          sw.disabled = true; const next = !cur; paint(next);
          const ok = await save(next); if (ok) cur = next; else paint(cur);
          sw.disabled = false; toast(ok ? say(next) : 'ما انحفظ، جرّب بعد شوي', ok ? 'ok' : 'warn'); if (ok) audio.play('tick');
        } }, h('i'));
        const el = h('div', { class: 'op-card' + (on ? ' on' : '') + (danger ? ' danger' : ''), style: { '--i': ci++ } },
          h('span', { class: 'op-ico', 'aria-hidden': 'true', text: icon }),
          h('span', { class: 'op-txt' }, h('b', { text: title }), desc ? h('small', { text: desc }) : null),
          sw, extra ? h('div', { class: 'op-extra' }, extra) : null);
        return el;
      };
      toggleRow.append(h('h4', { class: 'op-h', text: 'مزايا تعطيها له' }));
      for (const pm of PERMS) toggleRow.append(card({ icon: pm.icon, title: pm.label_ar, desc: pm.desc_ar, on: !!doc.perms?.[pm.id], save: (v) => setPerm(t, pm.id, v), say: (v) => (v ? 'أعطيته الصلاحية' : 'سحبت الصلاحية') }));
      const susp = !!doc.suspended?.on;
      const msgIn = h('input', { type: 'text', class: 'share-url', maxlength: '140', placeholder: 'رسالة القفل (اختيارية)', 'aria-label': 'رسالة التعليق', value: doc.suspended?.msg || '' });
      toggleRow.append(h('h4', { class: 'op-h', text: 'قيود تحطها عليه' }));
      toggleRow.append(card({ icon: '🔒', title: 'تعليق الحساب', desc: susp ? 'حسابه معلّق الآن. تقدمه محفوظ كاملاً.' : 'يقفل عليه الموقع كله، وتقدمه محفوظ كاملاً.', on: susp, danger: true, extra: msgIn, save: (v) => setSuspended(t, v, msgIn.value), say: (v) => (v ? 'علّقت حسابه' : 'فتحت حسابه') }));
      for (const bk of BLOCKS) toggleRow.append(card({ icon: bk.icon, title: bk.label_ar, desc: bk.desc_ar, on: !!doc.blocks?.[bk.id], danger: true, save: (v) => setBlock(t, bk.id, v), say: (v) => (v ? 'قفلته عليه' : 'رجّعته له') }));
      const last = (doc.queue || []).slice(-5).reverse();
      status.append(h('p', { class: 'hint', text: `${nameOf(t)}: آخر عطاياك له` }), last.length ? h('ul', { class: 'gift-ids' }, last.map((g) => h('li', null, h('span', { text: GRANT_TYPES.find((x) => x.id === g.type)?.label_ar || g.type }), g.n ? h('b', { text: String(g.n) }) : null, g.item ? h('em', { text: String(g.item) }) : null))) : h('p', { class: 'hint', text: 'ما أعطيته شيء بعد.' }));
    }
    const quickIn = h('input', { type: 'text', class: 'share-url', maxlength: '140', placeholder: 'اكتب رسالتك له', 'aria-label': 'رسالة سريعة' });
    const quickBtn = h('button', { type: 'button', class: 'btn primary', onclick: async () => {
      const t = target(); const note = quickIn.value.trim();
      if (!note) { out.textContent = 'اكتب الرسالة أول.'; return; }
      if (t === ME) { const g = makeGrant('message', 0, { note }); const msg = g && applyGrant(progress, g); out.textContent = msg ? `تم لحسابك: ${msg}` : ''; return; }
      quickBtn.disabled = true; const g = await sendGrant(t, 'message', 0, { note }); quickBtn.disabled = false;
      out.textContent = g ? `انرسلت رسالتك لـ ${nameOf(t)}.` : 'ما انرسلت، جرّب مرة ثانية.';
      if (g) { quickIn.value = ''; paintStatus(); }
    } }, 'أرسل الرسالة');
    const send = h('button', { type: 'button', class: 'btn primary', onclick: async () => {
      const t = target(); const extra = typeSel.value === 'item' ? { item: itemSel.value } : (GRANT_TYPES.find((x) => x.id === typeSel.value) || {}).text ? { note: noteIn.value } : {};
      const n = Number(amount.value);
      if (t === ME) {
        const g = makeGrant(typeSel.value, n, extra);
        const msg = g && applyGrant(progress, g, (id) => fillName(items.find((i) => i.id === id)?.name_ar || id, progress));
        out.textContent = msg ? `تم لحسابك: ${msg}` : 'تأكد من الكمية.'; if (msg) audio.play('buy'); return;
      }
      const g = await sendGrant(t, typeSel.value, n, extra);
      out.textContent = g ? `انرسلت لـ ${nameOf(t)}. تنزل عنده أول ما يفتح الموقع.` : 'ما انرسلت، تأكد من الكمية والرمز وجرّب مرة ثانية.';
      if (g) paintStatus();
    } }, 'أرسل');
    const revoke = h('button', { type: 'button', class: 'btn ghost', onclick: async () => { const t = target(); if (t === ME) return; const ok = await revokeAll(t); toast(ok ? 'سحبت كل صلاحياته' : 'ما انحفظ', ok ? 'ok' : 'warn'); paintStatus(); } }, 'اسحب كل صلاحياته');
    sel.addEventListener('change', paintStatus); typeSel.addEventListener('change', paintStatus);
    fillPeople(); paintStatus();
    loadPeople().then(() => { fillPeople(); });
    return h('section', { class: 'panel owner-panel' }, h('h2', { text: 'لوحة المالك' }),
      h('p', { class: 'hint', text: 'تظهر لك أنت فقط. اختر شخصاً من اللي أضفتهم (أو حسابك أنت)، وأعطه صلاحية أو مزايا، وتقدر تسحبها في أي وقت.' }),
      h('label', { class: 'op-l', text: 'الشخص' }), sel, status, toggleRow,
      h('details', { class: 'op-add' }, h('summary', { text: 'أضف شخصاً جديداً' }), h('p', { class: 'hint', text: 'خله يفتح «الإعدادات» عنده وينسخ «رمز حسابك» ويرسله لك. اكتب اسمه هنا والصق رمزه.' }), newName, newId, h('button', { type: 'button', class: 'btn', onclick: async () => { const id = newId.value.trim(); if (!id) return; const ok = await addPerson(id, newName.value); if (ok) { newId.value = ''; newName.value = ''; await loadPeople(); fillPeople(); sel.value = id; paintStatus(); toast('انضاف', 'ok'); } else toast('ما انحفظ، تأكد من الرمز', 'warn'); } }, 'أضفه')),
      h('label', { class: 'op-l', text: 'عطية' }), h('div', { class: 'op-row' }, typeSel, amount), typeHint, itemSel, noteIn, h('div', { class: 'row' }, send, revoke), out,
      h('label', { class: 'op-l', text: 'رسالة سريعة له' }), h('div', { class: 'op-row' }, quickIn, quickBtn), h('p', { class: 'hint', text: 'تنرسل له وحدها وتظهر في بطاقة هدية، بدون ما تختار نوع العطية.' }));
  }
  function drawOwner() {
    slot.replaceChildren();
    if (access.can('gift')) {
      const giftOut = h('p', { class: 'hint', text: `رصيدك الآن: ${progress.state.tokens} توكن.` });
      const giftBtn = h('button', { type: 'button', class: 'btn primary', onclick: () => { if (access.owner) progress.addTokens(1150); else progress.setTokens(1150); giftOut.textContent = `تم! رصيدك الآن: ${progress.state.tokens} توكن 🎉`; audio.play('tick'); } }, access.owner ? '🎁 أضف 1,150 توكن' : '🎁 اضبط رصيدي على 1,150 توكن');
      slot.append(h('section', { class: 'panel' }, h('h2', { text: 'هدية' }), h('p', { class: 'hint', text: access.owner ? 'كل ضغطة تزيد رصيدك 1,150 توكن. بقية تقدمك (XP والمستوى والإنجازات) يبقى كما هو.' : 'يضبط التوكنز فقط، وبقية تقدمك (XP والمستوى والإنجازات) يبقى كما هو.' }), h('div', { class: 'row' }, giftBtn), giftOut));
    }
    if (access.owner) slot.append(h('section', { class: 'panel' }, h('h2', { text: 'لوحة التحكم المتقدمة' }),
      h('p', { class: 'hint', text: 'كل المسجّلين، إحصاءات، صلاحيات وقيود وعطايا، إعلانات وصيانة، وسجل عملياتك. تفتح في صفحة مستقلة.' }),
      h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '/admin/', text: 'افتح لوحة التحكم' }))));
    if (!access.owner && access.id) {
      const myId = access.id;
      const warn = access.hasUser ? null : h('p', { class: 'hint', text: 'حسابك ما انربط بالموقع بعد، لكن هذا الرمز يكفي ليتحكم فيك صاحب الموقع. تقدمك محفوظ في هذا المتصفح، فخذ نسخة احتياطية من الأعلى عشان تنقله لجهاز ثاني.' });
      const again = access.hasUser ? null : h('button', { type: 'button', class: 'btn', onclick: async () => { await recheckAccess(); toast(access.hasUser ? 'تم التعرف على حسابك' : 'لسه ما تعرّف عليك. حدّث الصفحة بعد قبول الدعوة.', access.hasUser ? 'ok' : 'info'); } }, 'أعد الفحص');
      slot.append(h('section', { class: 'panel' }, h('h2', { text: 'رمز حسابك' }),
        h('p', { class: 'hint', text: 'أرسله لصاحب الموقع إذا طلبه منك.' }), warn,
        h('div', { class: 'row' }, h('code', { class: 'my-id', dir: 'ltr', text: myId }), h('button', { type: 'button', class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(myId); toast('نسخت الرمز', 'ok'); } catch { toast('حدّد الرمز وانسخه', 'info'); } } }, 'انسخ'), again),
        h('p', { class: 'hint', dir: 'ltr', text: `Connection: user=${access.hasUser ? 'yes' : 'no'} · db=${access.db ? 'yes' : 'no'}` })));
    }
  }
  drawOwner();
  const off = onAccess(() => { if (!slot.isConnected) { off(); return; } drawOwner(); });
  root.append(slot);
  root.append(h('section', { class: 'panel' }, h('h2', { text: 'ملخصك' }),
    h('p', { text: `المستوى ${s.level} · ${s.xp} XP · ${s.tokens} توكنز · ${Object.values(s.answered).filter((a) => a.correct).length} إجابة صحيحة` })));
  return root;
}
