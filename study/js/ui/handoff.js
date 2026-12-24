import { makeSender } from '../core/sendfile.js';
// Lecture handoff: one popup that gathers everything about a lecture (progress, key points per stage, the doctor's focus,
// the questions you missed). It is always written in TWO languages: an English handoff first, then a cover page that
// introduces the Arabic version, then the Arabic handoff. It can be exported as PDF, as a picture, or as text, and works for
// any lecture of any subject: it only reads the lecture data, the English layer (data/en) and the student's progress.
// The picture is painted straight on a canvas (no libraries, no foreignObject, so it also works in iOS Safari); the PDF is
// those pictures cut into A4 pages and wrapped in a tiny PDF file. Section order is fixed: English, cover page, Arabic.
import { tidy, whole } from '../core/text.js';
import { listify } from '../core/listify.js';
import { richBlock } from './richlist.js';
import { h, svg } from './dom.js';
import { toast } from './celebrate.js';
import { audio } from './audio.js';
import { doctorTags, doctorFocus, DOCTOR_TAGS } from '../core/doctor.js';
import { BUILT_AT } from '../../data/build.js';
import { loadEn, enFor, qEn } from './lang.js';
import { getUiLang, trEn, TITLES } from './uilang.js';

const NOISE = /(مو ملو|ماو ملو|ملو ملو)/;
const AR_RE = /[؀-ۿ]/;
// What each block says, in stage order; anything that is not lecture text is left empty so a list never swallows it.
const sourceTexts = (s, get) => s.blocks.map((b, i) => (b.kind === 'source' && b.ar && !NOISE.test(b.ar) ? get(b, i) : ''));

// Every word the handoff itself prints, in both languages (the lecture's own text comes from the data). The Arabic here is printed on
// purpose whatever language the interface is in, so this file is skipped by the "Arabic literal needs English" test.
export const LB = {
  ar: {
    stages: 'المراحل', answered: 'أسئلة أجبتها', correct: 'نسبة الصحيح', wrong: 'أخطاء للمراجعة',
    h1: 'خلاصة المراحل', h2: 'ركّز عليها', h3: 'أسئلة أخطأت فيها', right: 'الصحيح:', page: 'ص', none: 'ما فيه نقاط مختصرة لهذه المرحلة.',
    clean: 'ما عندك أخطاء في هذه المحاضرة حتى الآن.', summary: (s) => `المراحل: ${s.done}/${s.total} · أسئلة أجبتها: ${s.answered} · صحيحة: ${s.correct} · أخطاء: ${s.wrong}`,
    foot: (c) => c, part: 'النسخة العربية',
  },
  en: {
    stages: 'Stages', answered: 'Answered', correct: 'Correct', wrong: 'To review',
    h1: 'Stage summary', h2: 'Focus on these', h3: 'Questions you missed', right: 'Correct answer:', page: 'p.', none: 'No short points for this stage.',
    clean: 'You have no mistakes in this lecture so far.', summary: (s) => `Stages: ${s.done}/${s.total} · Answered: ${s.answered} · Correct: ${s.correct} · Mistakes: ${s.wrong}`,
    foot: (c) => c, part: 'English version',
  },
};
const COVER = {
  title_ar: 'النسخة العربية', title_en: 'Arabic version',
  intro_ar: 'الصفحات التالية فيها نفس الهاند أوف بالعربية وبنفس الترتيب، عشان ترجع لمقابل أي مصطلح إنجليزي مرّ عليك.',
  intro_en: 'The pages that follow repeat this handoff in Arabic, in the same order, so you can check the equivalent of any English term you met.',
};
const course = (l) => { const parts = TITLES[l].split('·').map((x) => x.trim()); return l === 'ar' ? parts[0] : (parts.find((p) => !/Interactive Reference/i.test(p)) || parts[0]); };
const dateOf = (l) => new Intl.DateTimeFormat(l === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', { dateStyle: 'long', timeZone: 'Asia/Riyadh' }).format(new Date());
const english = (s) => { const v = trEn(s); return AR_RE.test(v) ? '' : v; };   // '' when there is no English for it yet

export function buildHandoff(lec, progress) {
  const st = progress.state; const total = lec.stages.length;
  const done = new Set(st.lectures[lec.id]?.stagesDone || []);
  const qs = [...(lec.questionPool || []), ...lec.stages.flatMap((s) => s.check || [])];
  const ans = qs.filter((q) => st.answered[q.id]);
  const wrong = qs.filter((q) => st.answered[q.id] && !st.answered[q.id].correct);
  const EN = enFor(lec.id);
  // The same points are picked for both languages, so the two sections line up one to one.
  const picks = lec.stages.map((s) => {
    const pts = s.blocks.map((b, i) => ({ b, i })).filter(({ b }) => b.kind === 'source' && b.ar && !NOISE.test(b.ar) && b.ar.length > 30)
      .map(({ b, i }) => ({ b, i, page: b.page, tags: doctorTags(lec.id, s.n, i).filter((k) => k !== 'skip'), focus: !!(b.tag || doctorFocus(lec.id, s.n, i)) }));
    pts.sort((a, b) => Number(b.focus) - Number(a.focus));
    return { s, pts: pts.slice(0, 4).sort((a, b) => (a.page || 0) - (b.page || 0)) };
  });
  const stats = { total, done: done.size, pool: qs.length, answered: ans.length, correct: ans.length - wrong.length, wrong: wrong.length };
  const enTitle = !AR_RE.test(lec.title || '') && lec.title ? lec.title : (english(lec.title_ar) || lec.title_ar);
  const make = (l) => {
    const ar = l === 'ar';
    const stages = picks.map(({ s, pts }) => ({
      n: s.n, title: ar ? s.title_ar : (english(s.title_ar) || s.title_ar), done: done.has(s.n),
      points: pts.map((p) => ({ page: p.page, tags: p.tags, focus: p.focus, text: whole(sourceTexts(s, (b, i) => (ar ? b.ar : EN?.blocks?.[`${s.n}.${i}`] || b.ar)), p.i) })).filter((p, k, all) => !all.some((o, j) => j !== k && o.text.length > p.text.length && o.text.includes(p.text))),
    }));
    const focus = stages.flatMap((s) => s.points.filter((p) => p.focus).map((p) => ({ ...p, stage: s.title })));
    const doc = ar ? lec.doctor : english(lec.doctor);
    return {
      l, lb: LB[l], rtl: ar, course: course(l), date: dateOf(l), built: BUILT_AT, stats,
      title: ar ? lec.title_ar : enTitle,
      sub: ar ? [lec.title && lec.title !== lec.title_ar && !AR_RE.test(lec.title) ? lec.title : '', lec.doctor].filter(Boolean).join(' · ') : doc,
      stages, focus: focus.slice(0, 6),
      wrong: wrong.slice(0, 12).map((q) => {
        const e = qEn(q.id); const opt = (o) => (q.options && Number.isInteger(q.a) ? o?.[q.a] : '');
        return ar ? { q: tidy(q.stem_ar), right: tidy(opt(q.options)), page: q.page } : { q: tidy(e?.stem || q.stem_ar), right: tidy(opt(e?.options) || opt(q.options)), page: q.page };
      }),
    };
  };
  return { stats, ar: make('ar'), en: make('en'), title_en: enTitle, title_ar: lec.title_ar };
}

const tagIcons = (p) => p.tags.map((k) => DOCTOR_TAGS[k].icon).join('');
const pg = (m, p) => (p.page ? `${m.rtl ? '' : ' '}(${m.lb.page}${m.rtl ? '' : ' '}${p.page})` : '');

// `personal` is true for the copy the student keeps. What is sent or copied to others leaves out everything about the
// student: the numbers, the finished marks and the missed questions.
function sectionText(m, personal) {
  const L = [`# ${m.title}`, m.sub, `${m.course} · ${m.date}`, '', ...(personal ? [m.lb.summary(m.stats), ''] : [])];
  m.stages.forEach((s) => { L.push(`## ${s.n}. ${s.title}${personal && s.done ? ' ✓' : ''}`); s.points.forEach((p) => L.push(`- ${tagIcons(p)} ${p.text}${pg(m, p)}`)); L.push(''); });
  if (m.focus.length) { L.push(`## ${m.lb.h2}`); m.focus.forEach((p) => L.push(`- ${p.text}${pg(m, p)}`)); L.push(''); }
  if (personal && m.wrong.length) { L.push(`## ${m.lb.h3}`); m.wrong.forEach((w) => L.push(`- ${w.q} → ${w.right}${pg(m, w)}`)); L.push(''); }
  return L.join('\n');
}
// English first, then a divider, then Arabic.
export function handoffText(b, { personal = true } = {}) {
  return `${sectionText(b.en, personal)}\n${'─'.repeat(28)}\n${COVER.title_ar} · ${COVER.title_en}\n${'─'.repeat(28)}\n\n${sectionText(b.ar, personal)}`;
}

// ---------- canvas painter ----------
const W = 1080; const PAD = 56; const FONT = '"Readex Pro","Segoe UI",Tahoma,sans-serif'; const PH = Math.round(W * 1.414);
const f = (w, px) => `${w} ${px}px ${FONT}`;

function paint(m, pal, personal = true) {
  const rtl = m.rtl; const dir = rtl ? 'rtl' : 'ltr'; const align = rtl ? 'right' : 'left';
  const sx = (off = 0) => (rtl ? W - PAD - off : PAD + off);   // x position `off` px in from the start edge of the line
  const sc = document.createElement('canvas').getContext('2d');
  const ops = []; const breaks = []; let y = 0;
  function wrap(text, font, maxW) {
    sc.font = font; sc.direction = dir;
    const words = String(text).split(/\s+/); const lines = []; let cur = '';
    for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (sc.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }
  const rect = (x, yy, w, hh, fill, r = 20, stroke) => ops.push({ k: 'r', x, y: yy, w, h: hh, fill, r, stroke });
  const text = (s, x, yy, font, color, al = align) => ops.push({ k: 't', s, x, y: yy, font, color, align: al, dir });
  const lb = m.lb;

  // A point that holds a list is drawn as one: numbered circles joined by a line (steps) or numbered tiles (kinds).
  function rowsOf(str, maxW, page = '') {
    const parts = listify(str); const isList = parts.some((p) => p.type === 'list');
    // Plain text keeps the page number at its end; after a list it gets its own small line.
    if (!isList) return [{ lines: wrap(`${str}${page}`, f(400, 24), maxW) }];
    return [...parts.flatMap((part) => (part.type === 'p'
      ? [{ lines: wrap(part.text, f(400, 24), maxW) }]
      : [{ lines: wrap(part.lead, f(600, 24), maxW), lead: true }, ...part.items.map((t, i) => ({ lines: wrap(t, f(400, 23), maxW - 76), n: i + 1, path: part.kind === 'path', last: i === part.items.length - 1 }))])), ...(page ? [{ lines: [page.trim()] }] : [])];
  }
  function rowsHeight(rows) { return rows.reduce((a, r) => a + (r.n ? r.lines.length * 36 + 26 : r.lines.length * 38), 0); }
  function paintRows(rows, top, maxW) {
    let yy = top;
    rows.forEach((r) => {
      if (!r.n) { r.lines.forEach((ln, i) => text(ln, sx(28), yy + 24 + i * 38, f(r.lead ? 600 : 400, 24), r.lead ? pal.ink : pal.mut)); yy += r.lines.length * 38; return; }
      const hh = r.lines.length * 36 + 18; const col = [pal.eosin, pal.gold, pal.mint, pal.coral][(r.n - 1) % 4];
      if (r.path) { if (!r.last) rect(sx(50) - 2, yy + 22, 4, hh + 4, pal.line, 2); } else rect(rtl ? W - PAD - 28 - maxW : PAD + 28, yy + 2, maxW, hh, pal.raise, 14);
      ops.push({ k: 'num', x: sx(50), y: yy + 22, n: r.n, c: col });
      r.lines.forEach((ln, i) => text(ln, sx(80), yy + 31 + i * 36, f(400, 23), pal.ink));
      yy += hh + 8; breaks.push(yy);
    });
  }

  // header
  const titleLines = wrap(m.title, f(700, 50), W - PAD * 2);
  const HH = Math.max(270, 150 + titleLines.length * 62 + 70);
  ops.push({ k: 'hdr', h: HH, sx: rtl ? 120 : W - 120 });
  text(m.course, sx(), 66, f(500, 24), pal.gold);
  titleLines.forEach((ln, i) => text(ln, sx(), 128 + i * 62, f(700, 50), pal.ink));
  wrap(m.sub || ' ', f(400, 24), W - PAD * 2).slice(0, 2).forEach((ln, i) => text(ln, sx(), 128 + titleLines.length * 62 + 10 + i * 32, f(400, 24), pal.mut));
  text(m.date, sx(), HH - 28, f(500, 22), pal.mut);
  y = HH + 36;

  // stats (the student's own copy only)
  if (personal) {
    const pct = m.stats.answered ? Math.round((m.stats.correct / m.stats.answered) * 100) : 0;
    const tiles = [[`${m.stats.done}/${m.stats.total}`, lb.stages], [`${m.stats.answered}`, lb.answered], [`${pct}%`, lb.correct], [`${m.stats.wrong}`, lb.wrong]];
    const gap = 16; const tw = (W - PAD * 2 - gap * 3) / 4;
    tiles.forEach(([v, l], i) => { const x = rtl ? W - PAD - (i + 1) * tw - i * gap : PAD + i * (tw + gap); rect(x, y, tw, 118, pal.surf, 22, pal.line); text(v, x + tw / 2, y + 62, f(700, 40), i === 3 ? pal.coral : pal.gold, 'center'); text(l, x + tw / 2, y + 98, f(400, 20), pal.mut, 'center'); });
    y += 118 + 34; breaks.push(y);
  } else breaks.push(y);

  // stages
  const heading = (s) => { text(s, sx(), y + 30, f(700, 30), pal.gold); y += 56; };
  heading(lb.h1);
  m.stages.forEach((s) => {
    const inner = W - PAD * 2 - 44; const blocks = s.points.map((p) => ({ p, rows: rowsOf(`${tagIcons(p)} ${p.text}`, inner - 24, pg(m, p)) }));
    const body = blocks.reduce((a, b) => a + rowsHeight(b.rows) + 12, 0);
    const head = wrap(s.title, f(600, 28), W - PAD * 2 - 130); const extra = (head.length - 1) * 38;
    const ch = 78 + extra + body + 8;
    rect(PAD, y, W - PAD * 2, ch, pal.surf, 24, pal.line);
    ops.push({ k: 'badge', x: sx(50), y: y + 40, n: s.n, done: personal && s.done });
    head.forEach((ln, i) => text(ln, sx(96), y + 50 + i * 38, f(600, 28), pal.ink));
    let yy = y + 96 + extra;
    blocks.forEach(({ rows }) => { ops.push({ k: 'dot', x: sx(14), y: yy + 14, c: pal.eosin }); paintRows(rows, yy, inner - 24); yy += rowsHeight(rows) + 12; breaks.push(yy); });   // a long card may continue on the next page, between points
    y += ch + 20; breaks.push(y);
  });

  if (m.focus.length) {
    y += 14; heading(lb.h2);
    m.focus.forEach((p) => { const inner = W - PAD * 2 - 56; const rows = rowsOf(`${tagIcons(p)} ${p.text}`, inner, pg(m, p)); const ch = rowsHeight(rows) + 34; rect(PAD, y, W - PAD * 2, ch, pal.surf, 20, pal.gold); paintRows(rows, y + 16, inner); y += ch + 14; breaks.push(y); });
  }
  if (personal && m.wrong.length) {
    y += 14; heading(lb.h3);
    m.wrong.forEach((w) => { const a = wrap(w.q, f(500, 24), W - PAD * 2 - 56); const b = wrap(`${lb.right} ${w.right}${pg(m, w)}`, f(400, 22), W - PAD * 2 - 56); const ch = (a.length * 36) + (b.length * 34) + 38; rect(PAD, y, W - PAD * 2, ch, pal.surf, 20, pal.coral); a.forEach((t, i) => text(t, sx(24), y + 38 + i * 36, f(500, 24), pal.ink)); b.forEach((t, i) => text(t, sx(24), y + 38 + a.length * 36 + i * 34, f(400, 22), pal.mint)); y += ch + 14; breaks.push(y); });
  }
  y += 24; text(lb.foot(TITLES[m.l]), W / 2, y + 20, f(400, 20), pal.mut, 'center'); y += 56; breaks.push(y);
  const H = Math.ceil(y);
  return { H, breaks, render: (ctx) => renderOps(ctx, ops, pal) };
}

function rr(ctx, x, yy, w, hh, r) { ctx.beginPath(); ctx.moveTo(x + r, yy); ctx.arcTo(x + w, yy, x + w, yy + hh, r); ctx.arcTo(x + w, yy + hh, x, yy + hh, r); ctx.arcTo(x, yy + hh, x, yy, r); ctx.arcTo(x, yy, x + w, yy, r); ctx.closePath(); }
function star(ctx, cx, cy, R, col, a) { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = col; for (let k = 0; k < 2; k += 1) { ctx.beginPath(); for (let i = 0; i < 4; i += 1) { const t = (i * Math.PI) / 2 + (k * Math.PI) / 4; const px = cx + R * Math.cos(t); const py = cy + R * Math.sin(t); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); ctx.fill(); } ctx.restore(); }
function renderOps(ctx, ops, pal) {
  for (const o of ops) {
    if (o.k === 'r') { rr(ctx, o.x, o.y, o.w, o.h, o.r); ctx.fillStyle = o.fill; ctx.fill(); if (o.stroke) { ctx.lineWidth = 2; ctx.strokeStyle = o.stroke; ctx.globalAlpha = 0.55; ctx.stroke(); ctx.globalAlpha = 1; } }
    else if (o.k === 'hdr') { const g = ctx.createLinearGradient(0, 0, W, o.h); g.addColorStop(0, pal.bg2); g.addColorStop(1, pal.raise); ctx.fillStyle = g; ctx.fillRect(0, 0, W, o.h); ctx.fillStyle = pal.eosin; ctx.fillRect(0, o.h - 6, W, 6); star(ctx, o.sx, 110, 150, pal.eosin, 0.1); star(ctx, o.sx, 110, 100, pal.gold, 0.12); }
    else if (o.k === 'badge') { ctx.beginPath(); ctx.arc(o.x, o.y, 28, 0, 7); ctx.fillStyle = o.done ? pal.mint : pal.eosin; ctx.fill(); ctx.fillStyle = '#10201a'; ctx.font = f(700, 26); ctx.textAlign = 'center'; ctx.direction = 'ltr'; ctx.fillText(o.done ? '✓' : String(o.n), o.x, o.y + 9); }
    else if (o.k === 'num') { ctx.beginPath(); ctx.arc(o.x, o.y, 17, 0, 7); ctx.fillStyle = o.c; ctx.fill(); ctx.fillStyle = '#10201a'; ctx.font = f(700, 18); ctx.textAlign = 'center'; ctx.direction = 'ltr'; ctx.fillText(String(o.n), o.x, o.y + 6); }
    else if (o.k === 'dot') { ctx.beginPath(); ctx.arc(o.x, o.y, 5, 0, 7); ctx.fillStyle = o.c; ctx.fill(); }
    else { ctx.font = o.font; ctx.fillStyle = o.color; ctx.textAlign = o.align; ctx.direction = o.dir; ctx.fillText(o.s, o.x, o.y); }
  }
}

// The cover page that introduces the Arabic version: a full A4 page, so the PDF turns to a fresh page before and after it.
function paintCover(b, pal) {
  const c = document.createElement('canvas'); c.width = W; c.height = PH; const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, PH); g.addColorStop(0, pal.bg); g.addColorStop(0.55, pal.bg2); g.addColorStop(1, pal.raise);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, PH);
  ctx.save(); ctx.translate(W / 2, PH * 0.36); ctx.strokeStyle = pal.gold; ctx.lineWidth = 2;
  [330, 270, 210].forEach((r, i) => { ctx.globalAlpha = 0.12 + i * 0.05; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); });
  ctx.restore(); star(ctx, W / 2, PH * 0.36, 300, pal.eosin, 0.1); star(ctx, W / 2, PH * 0.36, 190, pal.gold, 0.16); star(ctx, W / 2, PH * 0.36, 90, pal.gold, 0.5);
  ctx.fillStyle = pal.eosin; ctx.fillRect(PAD, 96, 120, 6); ctx.fillRect(W - PAD - 120, PH - 102, 120, 6);
  const put = (s, x, yy, font, color, al = 'center', dir = 'ltr') => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = al; ctx.direction = dir; ctx.fillText(s, x, yy); };
  const wrapC = (s, font, maxW, dir) => { ctx.font = font; ctx.direction = dir; const out = []; let cur = ''; for (const w of String(s).split(/\s+/)) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; };
  put(b.en.course, W / 2, 150, f(500, 26), pal.gold);
  put('ع', W / 2, PH * 0.36 + 36, f(700, 120), pal.bg, 'center', 'rtl');
  put(COVER.title_ar, W / 2, PH * 0.6, f(700, 84), pal.ink, 'center', 'rtl');
  put(COVER.title_en, W / 2, PH * 0.6 + 66, f(500, 40), pal.gold);
  ctx.fillStyle = pal.gold; ctx.globalAlpha = 0.5; ctx.fillRect(W / 2 - 60, PH * 0.6 + 104, 120, 3); ctx.globalAlpha = 1;
  const intoAr = COVER.intro_ar; const intoEn = COVER.intro_en;
  let yy = PH * 0.6 + 168;
  wrapC(intoAr, f(400, 30), W - PAD * 2 - 120, 'rtl').forEach((ln) => { put(ln, W / 2, yy, f(400, 30), pal.ink, 'center', 'rtl'); yy += 46; });
  yy += 14;
  wrapC(intoEn, f(400, 25), W - PAD * 2 - 120, 'ltr').forEach((ln) => { put(ln, W / 2, yy, f(400, 25), pal.mut); yy += 38; });
  put(`${b.en.title}`, W / 2, PH - 170, f(600, 30), pal.gold);
  put(b.ar.title, W / 2, PH - 124, f(600, 30), pal.ink, 'center', 'rtl');
  return c;
}

function palette(el) {
  const cs = getComputedStyle(el); const g = (n, d) => (cs.getPropertyValue(n).trim() || d);
  return { bg: g('--bg', '#0c1a14'), bg2: g('--bg2', '#10231a'), surf: g('--surf', '#173126'), raise: g('--raise', '#20402f'), line: g('--line', '#35604a'), ink: g('--ink', '#f7f1dc'), mut: g('--mut', '#bfcfbc'), eosin: g('--eosin', '#d4a537'), gold: g('--gold', '#e8c76a'), mint: g('--mint', '#62e3b4'), coral: g('--coral', '#e0645a') };
}

// One canvas per part, in reading order: English, the cover page, Arabic.
async function toParts(b, el, personal = true) {
  try { await document.fonts.load('600 24px "Readex Pro"'); await document.fonts.ready; } catch { /* system font is fine */ }
  const pal = palette(el);
  const part = (m) => { const p = paint(m, pal, personal); const c = document.createElement('canvas'); c.width = W; c.height = p.H; const ctx = c.getContext('2d'); ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, p.H); p.render(ctx); return { c, breaks: p.breaks, H: p.H }; };
  const cover = paintCover(b, pal);
  return { pal, parts: [part(b.en), { c: cover, breaks: [], H: PH }, part(b.ar)] };
}
const blobOf = (c, type, q) => new Promise((res, rej) => c.toBlob((bl) => (bl ? res(bl) : rej(new Error('toBlob'))), type, q));

// All parts stacked into one tall picture.
function stacked({ parts, pal }) {
  const H = parts.reduce((a, p) => a + p.H, 0); const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H); let y = 0; for (const p of parts) { ctx.drawImage(p.c, 0, y); y += p.H; } return c;
}

// Minimal PDF writer: each page is one JPEG. Page breaks fall between cards, never through one, and every part starts on a fresh page.
async function pdfFrom({ parts, pal }) {
  const pages = [];
  for (const p of parts) {
    let start = 0;
    while (start < p.H) {
      const lim = start + PH; let end = p.H;
      if (p.H > lim) { const ok = p.breaks.filter((b) => b > start + PH * 0.55 && b <= lim); end = ok.length ? ok[ok.length - 1] : lim; }
      pages.push({ c: p.c, a: start, b: end }); start = end;
    }
  }
  const enc = new TextEncoder(); const out = []; const offs = []; let len = 0;
  const push = (x) => { const bytes = typeof x === 'string' ? enc.encode(x) : x; out.push(bytes); len += bytes.length; };
  const obj = (id, fn) => { offs[id] = len; push(`${id} 0 obj\n`); fn(); push('\nendobj\n'); };
  push('%PDF-1.4\n');
  const n = pages.length; const PW = 595; const PHP = Math.round(PW * 1.414);
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push(`<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`));
  for (let i = 0; i < n; i += 1) {
    const { c, a, b } = pages[i]; const pc = document.createElement('canvas'); pc.width = W; pc.height = PH; const x = pc.getContext('2d');
    x.fillStyle = pal.bg; x.fillRect(0, 0, W, PH); x.drawImage(c, 0, a, W, b - a, 0, 0, W, b - a);
    const jpg = new Uint8Array(await (await blobOf(pc, 'image/jpeg', 0.9)).arrayBuffer());
    const pid = 3 + i * 3; const iid = pid + 1; const cid = pid + 2; const content = `q ${PW} 0 0 ${PHP} 0 0 cm /Im0 Do Q`;
    obj(pid, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PHP}] /Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>`));
    obj(iid, () => { push(`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${PH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); push(jpg); push('\nendstream'); });
    obj(cid, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  }
  const xref = len; const total = 3 + n * 3;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i += 1) push(`${String(offs[i]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(out, { type: 'application/pdf' });
}

export async function saveBlob(blob, filename, done = 'تم الحفظ') {
  try {
    const dl = await window.claude?.use?.('downloads');
    if (dl) { await dl.save({ filename, data: blob }); toast(done, 'ok'); return true; }
  } catch (e) { if (e && e.code === 'declined') return false; if (e && e.code === 'host_unavailable') { toast('الحفظ غير متاح هنا. جرّب «انسخ صورة» أو «انسخ نص»، أو افتح الموقع من متصفح', 'warn'); return false; } }
  toast('الحفظ غير متاح هنا. استخدم «انسخ نص»', 'warn'); return false;
}

export async function openHandoff(lec, { progress }) {
  await loadEn(lec.id);                       // the English text of the points and questions
  const b = buildHandoff(lec, progress);
  const slug = lec.id; const day = new Date().toISOString().slice(0, 10);
  let view = getUiLang() === 'en' ? 'en' : 'ar';
  const close = () => { clearTimeout(prep); overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const pct = b.stats.total ? Math.round((b.stats.done / b.stats.total) * 100) : 0;
  const R = 34; const C = 2 * Math.PI * R;
  const ring = svg('svg', { class: 'ho-ring', viewBox: '0 0 80 80', width: '84', height: '84', 'aria-hidden': 'true' });
  ring.innerHTML = `<circle cx="40" cy="40" r="${R}" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="7"/><circle class="ho-arc" cx="40" cy="40" r="${R}" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 40 40)" style="--to:${C * (1 - pct / 100)}"/>`;
  const busy = (btn, fn) => async () => { btn.disabled = true; btn.classList.add('busy'); try { await fn(); } catch (e) { toast('تعذّر إنشاء الملف', 'warn'); } btn.disabled = false; btn.classList.remove('busy'); };
  const mk = (icon, label, cls = '') => h('button', { type: 'button', class: `btn ho-b ${cls}`.trim() }, h('i', { 'aria-hidden': 'true', text: icon }), h('span', { text: label }));
  const sPdf = mk('📄', 'PDF', 'primary'); const sImg = mk('🖼', 'صورة'); const sTxt = mk('📝', 'نص');
  const cPdf = mk('📤', 'أرسل PDF', 'primary'); const cImg = mk('🖼', 'صورة'); const cTxt = mk('📝', 'نص');
  const hd = h('div', { class: 'ho-hd', 'data-nt': '' });
  const stats = h('div', { class: 'ho-stats', 'data-nt': '' });
  const body = h('div', { class: 'ho-body', 'data-nt': '' });
  const sw = h('div', { class: 'ho-lang', role: 'group', 'aria-label': 'لغة العرض' });
  const panel = h('div', { class: 'ho-panel', role: 'document' });
  const overlay = h('div', { class: 'viewer ho', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'هاند أوف المحاضرة', onclick: (e) => { if (e.target === overlay) close(); } }, panel);
  // The PDF is prepared in the background once the sheet is open, so a tap on "send" can hand it over at once
  // (phones only open the share sheet while the tap that asked for it is still fresh).
  let pdfP = null;
  const getShared = () => (pdfP ||= (async () => pdfFrom(await toParts(b, panel, false)))().catch((e) => { pdfP = null; throw e; }));
  const prep = setTimeout(() => { getShared().catch(() => {}); }, 900);
  const stamp = `handoff-${slug}-${day}`;
  sPdf.onclick = busy(sPdf, async () => saveBlob(await pdfFrom(await toParts(b, panel)), `${stamp}.pdf`));
  sImg.onclick = busy(sImg, async () => { const r = await toParts(b, panel); await saveBlob(await blobOf(stacked(r), 'image/png'), `${stamp}.png`); });
  sTxt.onclick = busy(sTxt, async () => saveBlob(new Blob([handoffText(b)], { type: 'text/plain' }), `${stamp}.txt`));
  // Send the PDF straight to a chat from the share sheet (copy-then-paste does not work for a PDF made by a web page).
  const deliver = makeSender((file) => saveBlob(file, file.name, 'حفظت الملف. أرفقه الآن في محادثتك'));
  cPdf.onclick = busy(cPdf, async () => {
    const file = new File([await getShared()], `${stamp}.pdf`, { type: 'application/pdf' });
    if ((await deliver(file)) === 'again') toast('الملف جاهز. اضغط «أرسل PDF» مرة ثانية', 'info');
  });
  // Copy as a picture you can paste into any chat. The picture is handed over as a promise: Safari only accepts that inside the tap that asked for it.
  cImg.onclick = busy(cImg, async () => {
    if (!window.ClipboardItem || !navigator.clipboard?.write) { toast('نسخ الصور غير متاح هنا. استخدم «انسخ نص» أو احفظ صورة', 'warn'); return; }
    const png = (async () => { const r = await toParts(b, panel, false); return blobOf(stacked(r), 'image/png'); })();
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); toast('نسخت الهاند أوف كصورة، الصقه في أي محادثة', 'ok'); }
    catch { toast('المتصفح ما سمح بنسخ الصورة هنا. استخدم «انسخ نص» أو احفظ صورة', 'warn'); }
  });
  cTxt.onclick = async () => { const t = handoffText(b, { personal: false }); try { await navigator.clipboard.writeText(t); toast('نسخت الهاند أوف كنص', 'ok'); } catch { await saveBlob(new Blob([t], { type: 'text/plain' }), `${stamp}.txt`); } };

  function draw() {
    const m = b[view]; const lb = m.lb; const ltr = !m.rtl;
    panel.setAttribute('dir', ltr ? 'ltr' : 'rtl');
    hd.replaceChildren(h('small', { text: m.course }), h('h2', { text: m.title }), m.sub ? h('p', { text: m.sub }) : null);
    stats.replaceChildren(...[[`${m.stats.done}/${m.stats.total}`, lb.stages], [String(m.stats.answered), lb.answered], [m.stats.answered ? `${Math.round((m.stats.correct / m.stats.answered) * 100)}%` : '—', lb.correct], [String(m.stats.wrong), lb.wrong]].map(([v, l], i) => h('div', { class: 'ho-stat', style: { '--i': i } }, h('b', { text: v }), h('span', { text: l }))));
    body.replaceChildren(
      h('h3', { text: lb.h1 }),
      ...m.stages.map((s, i) => h('details', { class: 'ho-stage' + (s.done ? ' done' : ''), style: { '--i': i }, ...(i === 0 ? { open: '' } : {}) },
        h('summary', null, h('i', { text: s.done ? '✓' : String(s.n) }), h('span', { text: s.title })),
        h('ul', null, s.points.length ? s.points.map((p) => h('li', null, h('span', { class: 'ho-tags', text: tagIcons(p) }), richBlock(p.text), p.page ? h('em', { text: `${lb.page}${ltr ? ' ' : ''}${p.page}` }) : null)) : [h('li', null, h('span', { text: lb.none }))]))),
      m.focus.length ? h('h3', { text: lb.h2 }) : null,
      ...m.focus.map((p) => h('div', { class: 'ho-focus' }, h('span', { class: 'ho-tags', text: tagIcons(p) }), richBlock(p.text), p.page ? h('em', { text: `${lb.page}${ltr ? ' ' : ''}${p.page}` }) : null)),
      m.wrong.length ? h('h3', { text: lb.h3 }) : null,
      ...m.wrong.map((w) => h('div', { class: 'ho-wrong' }, h('b', { text: w.q }), h('span', { text: `${lb.right} ${w.right}${pg(m, w)}` }))),
      !m.wrong.length && m.stats.answered ? h('p', { class: 'hint', text: lb.clean }) : null);
    sw.replaceChildren(...[['en', 'English'], ['ar', 'العربية']].map(([k, label]) => h('button', { type: 'button', class: 'chip' + (view === k ? ' on' : ''), 'aria-pressed': String(view === k), 'data-nt': '', onclick: () => { view = k; audio.play('tick'); draw(); } }, label)));
  }

  panel.append(
    h('div', { class: 'ho-hero' }, hd, h('div', { class: 'ho-prog' }, ring, h('b', { text: `${pct}%` })), h('button', { type: 'button', class: 'ho-x', 'aria-label': 'إغلاق', onclick: close }, '✕')),
    sw, stats, body,
    h('div', { class: 'ho-bar' },
      h('div', { class: 'ho-grp' }, h('b', { class: 'ho-gl' }, h('i', { 'aria-hidden': 'true', text: '💾' }), h('span', { text: 'احفظ على جهازي' })), sPdf, sImg, sTxt),
      h('div', { class: 'ho-grp' }, h('b', { class: 'ho-gl' }, h('i', { 'aria-hidden': 'true', text: '📋' }), h('span', { text: 'أرسل أو انسخ' })), cPdf, cImg, cTxt),
      h('p', { class: 'hint ho-note', text: 'الملف فيه الإنجليزي ثم العربي. «احفظ على جهازي» فيها أرقامك وأخطاؤك. «أرسل أو انسخ» فيها شرح المحاضرة فقط بدون أي شي عنك. «أرسل PDF» يفتح قائمة المشاركة، وإذا كانت ممنوعة هنا يحفظ الملف عشان ترفقه بنفسك.' })));
  draw();
  document.body.append(overlay); document.addEventListener('keydown', onKey); audio.play('tick');
  panel.querySelector('.ho-x')?.focus();
  return close;
}
