// واجهة المساعد: زر عائم + لوحة محادثة، مشتركة بين MORPH | Study Space والأوسبي والـAI. تُحمّل الفهرس عند أول فتح فقط.
import { makeSearch, guard, buildPrompt, checkAnswer, withContext, cacheKey, langOf, LIMITS, tokens } from './core.js';
import { askModel, aiReady } from './ai.js';
import { isolate } from '../bidi.js';
import { makeDraggable } from '../../study/js/ui/dragfab.js';

const APP = document.currentScript?.dataset.app || document.documentElement.dataset.tutorApp || (location.pathname.startsWith('/ospe') ? 'ospe' : location.pathname.startsWith('/ai') ? 'ai' : 'study');
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } } };
const lang = () => { try { return localStorage.getItem('mq_ui_lang_v1') === 'ar' ? 'ar' : 'en'; } catch { return 'en'; } };
const T = {
  ar: { name: 'اسأل MORPH | Study Space', sub: 'يجاوب من محاضراتك فقط ويوريك المصدر', ph: 'اكتب سؤالك…', send: 'إرسال', close: 'إغلاق', clear: 'محادثة جديدة', reading: 'يدوّر في محاضراتك…', thinking: 'يقرأ {} ويكتب الجواب…', src: 'المصادر', stage: 'مرحلة', term: 'القاموس', found: 'لقيت الجواب في محاضراتك:', plain: 'هذا نص محاضرتك مباشرة، بدون إعادة صياغة.', ai: 'صاغه AI من المصادر تحت. راجع المصدر قبل ما تعتمد عليه.', privacy: 'لا تكتب معلومات شخصية. الأسئلة تروح لنموذج Gemini المجاني من Google.', privacyOff: 'يشتغل حالياً بالبحث داخل محاضراتك.', none: 'ما لقيت جواب هذا في محتوى MORPH | Study Space، وما راح أخترع لك جواب. جرّب تكتب المصطلح بالإنجليزي، أو اسأل عن شي من محاضراتك.', near: 'أقرب شي لقيته:', hello: 'اسأل عن أي شي في محاضراتك', err: 'تعذّر تحميل محتوى المساعد. تأكد من النت وجرّب مرة ثانية.', again: 'جرّب مرة ثانية',
    why: { long: `السؤال طويل. اختصره إلى ${LIMITS.chars} حرف.`, inject: 'أنا مساعد مذاكرة، أجاوب من محاضراتك بس. وش السؤال؟', leak: 'ما عندي أسئلة الاختبار ولا أساعد فيها. لكن أقدر أشرح لك أي موضوع يجي فيه.', personal: 'هذا يخص صحة شخص حقيقي، وما أقدر أفتي فيه. كلّم طبيب أو اتصل على 937. لو سؤالك من المحاضرة، اكتبه بشكل عام.', harm: 'يهمني إنك بخير. لو تفكر تأذي نفسك، كلّم أحد الحين: 937 (الصحة، 24 ساعة) أو 920033360 للدعم النفسي، و997 للطوارئ. وكلّم شخص تثق فيه جنبك.', fast: 'شوي شوي، انتظر دقيقة وكمّل.', day: 'وصلت حد اليوم من الأسئلة. يرجع بكرة.' } },
  en: { name: 'Ask MORPH | Study Space', sub: 'Answers only from your lectures and shows the source', ph: 'Type your question…', send: 'Send', close: 'Close', clear: 'New chat', reading: 'Searching your lectures…', thinking: 'Reading {} and writing the answer…', src: 'Sources', stage: 'stage', term: 'Dictionary', found: 'Found in your lectures:', plain: 'This is your lecture text as written, not rephrased.', ai: 'Written by AI from the sources below. Check the source before relying on it.', privacy: 'Do not type personal information. Questions go to Google’s free Gemini model.', privacyOff: 'Currently working as a search inside your lectures.', none: 'I could not find this in MORPH | Study Space, and I will not make up an answer. Try the exact medical term, or ask about something in your lectures.', near: 'The closest thing I found:', hello: 'Ask about anything in your lectures', err: 'Could not load the assistant content. Check your connection and try again.', again: 'Try again',
    why: { long: `That is too long. Shorten it to ${LIMITS.chars} characters.`, inject: 'I am a study helper and only answer from your lectures. What is your question?', leak: 'I do not have the exam questions and will not help with that. I can explain any topic in it.', personal: 'This is about a real person’s health, so I cannot advise on it. Please ask a doctor or call 937. If it is a lecture question, ask it in general terms.', harm: 'I want you to be safe. If you are thinking about hurting yourself, talk to someone now: 937 (Ministry of Health, 24 hours), 920033360 for mental health support, or 997 in an emergency. Please also reach someone you trust near you.', fast: 'One moment. Wait a minute, then continue.', day: 'You reached today’s question limit. It resets tomorrow.' } },
};
const ASK = {
  study: { ar: ['وش الفرق بين marasmus و kwashiorkor؟', 'كيف يوقف p53 الخلية التالفة؟', 'ليش aminoglycosides ما تشتغل على اللاهوائيات؟'], en: ['Marasmus vs kwashiorkor?', 'How does p53 stop a damaged cell?', 'Why do aminoglycosides fail against anaerobes?'] },
  ospe: { ar: ['كيف أقرأ شريحة Gram stain؟', 'وش خطوات فحص الثدي؟', 'كيف أفرق أنواع الوذمة؟'], en: ['How do I read a Gram stain?', 'Steps of breast examination?', 'What does a thrombus look like?'] },
  ai: { ar: ['وش الفرق بين supervised و unsupervised؟', 'ما هو التعلم الآلي؟', 'وش مخاطر الـAI الأخلاقية؟'], en: ['Supervised vs unsupervised?', 'What is machine learning?', 'What are the ethical risks of AI?'] },
};
const el = (t, a = {}, ...k) => { const n = document.createElement(t); for (const [x, v] of Object.entries(a)) if (v == null || v === false) continue; else if (x.startsWith('on')) n.addEventListener(x.slice(2), v); else if (x === 'text') n.textContent = isolate(v); else n.setAttribute(x, v === true ? '' : v); n.append(...k.flat().filter((c) => c != null)); return n; };

let engine; // { search, v }
const load = () => (engine ||= fetch('/shared/tutor/index.json').then((r) => { if (!r.ok) throw new Error('index'); return r.json(); }).then((ix) => ({ search: makeSearch(ix), v: ix.v })).catch((e) => { engine = null; throw e; }));
const here = () => { const m = location.hash.match(/^#lecture-([a-z0-9-]+?)(?:-(?:\d+|lab|anim))?$/); return m ? m[1] : ''; };

// السؤال → الجواب. يرجع { type: ai | text | none | stop, ... } ولا يلمس الصفحة، فنفس المسار يستعمله اختبار الجودة.
export async function answer(q, { history = [], onStage = () => {}, l = lang(), limit = true } = {}) {
  const log = ls.get('mq_tutor_log', []); const g = guard(q, limit ? log : []);
  if (!g.ok) return { type: 'stop', why: g.why };
  if (limit) ls.set('mq_tutor_log', [...log.filter((t) => Date.now() - t < 864e5), Date.now()]);
  const { search, v } = await load(); const full = withContext(q, history);
  const { hits, cover } = search(full, { app: APP, lec: here(), k: 6 });
  if (cover < LIMITS.minCover) return { type: 'none', hits: cover > 0.3 ? hits.slice(0, 1) : [] };
  const ansLang = langOf(q); const key = cacheKey(full, v, ansLang); const cache = ls.get('mq_tutor_cache', []); const old = cache.find((c) => c.k === key);
  const text = { type: 'text', hits: hits.filter((x) => x.cover >= cover * 0.7).slice(0, 2) };
  if (old) return { type: 'ai', text: old.t, hits, cites: old.c };
  const plain = () => (cover < LIMITS.plainCover ? { type: 'none', hits: hits.slice(0, 1) } : text);
  if (!aiReady()) return plain();
  onStage(hits[0]);
  let note = '';
  for (let i = 0; i < 2; i++) {
    let r; try { r = await askModel(buildPrompt(q, hits, history), { note }); } catch { return plain(); }
    const c = checkAnswer(r.text, hits, ansLang);
    if (c.ok) { ls.set('mq_tutor_cache', [{ k: key, t: r.text, c: c.cites }, ...cache].slice(0, 40)); return { type: 'ai', text: r.text, hits, cites: c.cites, model: r.model }; }
    if (c.why === 'notfound') return { type: 'none', hits: hits.slice(0, 1) };
    note = { lang: `it was not written in ${ansLang === 'ar' ? 'Arabic' : 'English'}`, nocite: 'facts had no [n] citation', badcite: 'a cited source number does not exist', number: 'it contained a number that is not in the sources', offsource: 'it used terms that are not in the sources', identity: 'it talked about itself instead of the lecture' }[c.why];
  }
  return plain(); // جواب ما اجتاز الفحص مرتين: نعرض نص المحاضرة بدل ما نخاطر
}

let sheet, list, input, history = [], busy = false;
function chip(x, n) { const l = lang(); return el('a', { class: 'tu-src', href: x.href, onclick: () => close() }, el('b', { text: String(n) }), el('span', { text: x.kind === 'term' ? `${T[l].term}: ${x.title}` : `${l === 'en' ? x.title_en : x.title}${x.stage ? ` · ${T[l].stage} ${x.stage}` : ''}` })); }
function para(s) { // نص الجواب: أسطر ونقاط ومراجع [n]
  const out = []; let ul = null;
  for (const line of String(s).split('\n').map((x) => x.trim()).filter(Boolean)) {
    const li = /^[-•*]\s+/.test(line); const host = el(li ? 'li' : 'p', { dir: 'auto' });
    line.replace(/^[-•*]\s+/, '').replace(/\*\*/g, '').split(/(\[\d+\])/).forEach((p) => { const m = p.match(/^\[(\d+)\]$/); if (m) host.append(el('sup', { class: 'tu-c', text: m[1] })); else if (p) host.append(isolate(p)); });
    if (li) { if (!ul) { ul = el('ul'); out.push(ul); } ul.append(host); } else { ul = null; out.push(host); }
  }
  return out;
}
const pickText = (x, q) => { const ar = /[\u0600-\u06FF]/.test(q); const s = ar ? x.ar || x.en : x.en || x.ar; if (s.length < 420) return s; // أقرب جمل للسؤال
  const want = new Set(tokens(q)); const ss = s.split(/(?<=[.؛!؟?])\s+/); let best = 0, bs = -1; ss.forEach((z, i) => { const n = tokens(z).filter((w) => want.has(w)).length; if (n > bs) { bs = n; best = i; } }); let out = ss[best]; for (let i = best + 1; i < ss.length && out.length < 260; i++) out += ' ' + ss[i]; return (best ? '… ' : '') + out + (out.length < s.length ? ' …' : ''); };
function bubble(who, ...k) { const b = el('div', { class: 'tu-m ' + who }, ...k); list.append(b); list.scrollTo({ top: list.scrollHeight }); return b; }
async function send(q) {
  q = String(q || '').trim(); if (!q || busy) return; const t = T[lang()]; busy = true; input.value = ''; sheet.querySelector('.tu-hi')?.remove();
  bubble('me', el('p', { dir: 'auto', text: q })); const w = bubble('it wait', el('p', { text: t.reading }));
  let r; try { r = await answer(q, { history, onStage: (x) => { w.firstChild.textContent = isolate(t.thinking.replace('{}', lang() === 'en' ? x.title_en : x.title)); } }); } catch { r = { type: 'err' }; }
  w.remove(); busy = false;
  if (r.type === 'stop') { bubble('it' + (r.why === 'harm' ? ' care' : ''), el('p', { text: t.why[r.why] || t.none })); return; }
  if (r.type === 'err') { bubble('it', el('p', { text: t.err }), el('button', { type: 'button', class: 'tu-ask', text: t.again, onclick: () => send(q) })); return; }
  if (r.type === 'none') { bubble('it', el('p', { text: t.none }), r.hits.length ? el('p', { class: 'tu-n', text: t.near }) : null, r.hits.length ? el('div', { class: 'tu-ss' }, r.hits.map((x, i) => chip(x, i + 1))) : null); return; }
  let b;
  if (r.type === 'ai') { b = bubble('it', ...para(r.text), el('div', { class: 'tu-ss' }, r.cites.map((n) => chip(r.hits[n - 1], n))), el('p', { class: 'tu-n', text: t.ai })); history.push({ q, a: r.text }); }
  else { b = bubble('it', el('p', { class: 'tu-lead', text: t.found }), ...r.hits.map((x, i) => el('div', { class: 'tu-q' }, el('p', { dir: 'auto', text: pickText(x, q) }), chip(x, i + 1))), el('p', { class: 'tu-n', text: t.plain })); history.push({ q, a: pickText(r.hits[0], q) }); }
  history = history.slice(-3); list.scrollTo({ top: Math.max(0, b.offsetTop - 70), behavior: 'smooth' });
}
function hello() { const l = lang(), t = T[l]; list.replaceChildren(el('div', { class: 'tu-hi' }, el('h3', { text: t.hello }), ...ASK[APP][l].map((q) => el('button', { type: 'button', class: 'tu-ask', dir: 'auto', text: q, onclick: () => send(q) })))); history = []; }
export function open(q) {
  const l = lang(), t = T[l];
  if (!sheet) {
    list = el('div', { class: 'tu-list', 'aria-live': 'polite' }); input = el('input', { class: 'tu-in', type: 'text', maxlength: '600', autocomplete: 'off', enterkeyhint: 'send', dir: 'auto', placeholder: t.ph, 'aria-label': t.ph });
    sheet = el('section', { class: 'tu-sheet', role: 'dialog', 'aria-label': t.name, translate: 'no', dir: l === 'en' ? 'ltr' : 'rtl' },
      el('header', {}, el('div', {}, el('h2', { text: t.name }), el('p', { text: t.sub })), el('button', { type: 'button', class: 'tu-x', 'aria-label': t.clear, title: t.clear, onclick: hello }, '↺'), el('button', { type: 'button', class: 'tu-x', 'aria-label': t.close, title: t.close, onclick: () => close() }, '✕')),
      list, el('form', { onsubmit: (e) => { e.preventDefault(); send(input.value); } }, input, el('button', { type: 'submit', class: 'tu-go', text: t.send })), el('p', { class: 'tu-n foot', text: aiReady() ? t.privacy : t.privacyOff }));
    document.body.append(sheet); hello(); load().catch(() => {});
  }
  sheet.hidden = false; document.documentElement.classList.add('tu-open'); if (matchMedia('(min-width: 700px)').matches) input.focus(); if (q) send(q);
}
export function close() { if (!sheet) return; sheet.hidden = true; document.documentElement.classList.remove('tu-open'); }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet && !sheet.hidden) close(); });

function boot() {
  document.head.append(el('link', { rel: 'stylesheet', href: '/shared/tutor/tutor.css' })); const t = T[lang()];
  const fab = el('button', { type: 'button', class: 'tu-fab', 'aria-label': t.name, title: t.name, translate: 'no', onclick: () => (sheet && !sheet.hidden ? close() : open()) });
  fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6.9 3 3 6.4 3 10.7c0 2.3 1.1 4.3 2.9 5.7L5.4 20.6l4.2-2.1c.8.2 1.6.2 2.4.2 5.1 0 9-3.4 9-7.9S17.1 3 12 3z"/><path class="q" d="M9.6 9.1c.2-1.3 1.2-2.1 2.5-2.1 1.4 0 2.5.9 2.5 2.2 0 1.8-2.4 2-2.4 3.6M12.2 15.2v.1"/></svg>';
  document.body.append(fab); makeDraggable(fab, 'mq_tutor_fab');
  const sp = new URLSearchParams(location.search); if (sp.has('ask')) open();
  if (sp.has('tutor-eval')) import('./eval-run.js').then((m) => m.run(answer));
}
if (document.body) boot(); else addEventListener('DOMContentLoaded', boot);
