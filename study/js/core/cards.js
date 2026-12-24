// Turns a question into a flashcard. Only questions with one clear answer qualify
// (multiple choice and case); match and order questions are skipped.
export function cardFrom(q, lecId = null, bankSlides = {}) {
  if (!q || (q.type !== 'mcq' && q.type !== 'case') || !Array.isArray(q.options) || !Number.isInteger(q.a) || !q.options[q.a]) return null;
  // The slide the question points at, so the back of the card can show the picture.
  let slide = null;
  const bs = q.bank && bankSlides[q.id];
  if (bs && bs[1]?.length) slide = { lec: bs[0], pages: bs[1], exact: false };
  else if (q.page && (q.slideLec || lecId)) slide = { lec: q.slideLec || lecId, pages: [q.page], exact: true };
  return { id: q.id, a: q.a, front: q.stem_ar, back: q.options[q.a], explain: q.explain_ar || '', slide };
}

export function shuffled(a, rng = Math.random) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}

// The English version of a card, when the question has one in the English layer; otherwise the card unchanged.
export function localizeCard(c, e) {
  if (!e || !e.stem || !Array.isArray(e.options) || !e.options[c.a]) return c;
  return { ...c, front: e.stem, back: e.options[c.a], explain: e.explain || '' };
}

// ---------- Export (Anki / Quizlet / CSV) ----------
// Deck tree: MORPH | Study Space::Subject::Lecture. One note per card; the guid is stable, so importing again after new
// lectures are added updates existing cards instead of duplicating them.
export const SUBJECT_NAMES = {
  pathology: ['الباثولوجي', 'Pathology'], genetics: ['الوراثة', 'Genetics'], biochemistry: ['الكيمياء الحيوية', 'Biochemistry'],
  histology: ['الهستولوجي', 'Histology'], physiology: ['الفسيولوجي', 'Physiology'], microbiology: ['الميكروبيولوجي', 'Microbiology'], pharmacology: ['الفارماكولوجي', 'Pharmacology'],
};
const clean = (s) => String(s ?? '').replace(/[\t\r\n]+/g, ' ').replace(/::/g, ':').replace(/\s+/g, ' ').trim();
const esc = (s) => clean(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const deckPath = (root, subject, lecture) => [root, subject, lecture].map(clean).filter(Boolean).join('::');
const slug = (s) => clean(s).toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, '-').replace(/^-|-$/g, '');

// decks: [{ id, title, subject, cards }]. Returns flat rows { guid, deck, front, back, tags, plainFront, plainBack }.
export function exportRows(decks, { root = 'MORPH | Study Space', lang = 'ar' } = {}) {
  const rows = [];
  for (const d of decks) {
    for (const c of d.cards) {
      const ref = c.slide ? (lang === 'en' ? ` · Slide ${c.slide.pages[0]}` : ` · سلايد ${c.slide.pages[0]}`) : '';
      // Light panels with dark text, so the card stays readable in Anki's dark mode.
      const dir = lang === 'en' ? 'ltr' : 'rtl';
      const front = `<div dir="${dir}" style="background:#fffdf7;color:#1b1236;padding:12px 14px;border-radius:10px;font-size:1.05em;line-height:1.7;text-align:start">${esc(c.front)}</div>`;
      const back = `<div dir="${dir}" style="background:#eefbf3;color:#10281f;padding:12px 14px;border-radius:10px;line-height:1.7;text-align:start"><b>${esc(c.back)}</b>`
        + (c.explain ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #b9dcc6;color:#2d3b36;font-size:.95em">${esc(c.explain)}</div>` : '')
        + (ref ? `<div style="margin-top:6px;color:#5a6b64;font-size:.8em">${esc(ref.replace(/^ · /, ''))}</div>` : '') + '</div>';
      rows.push({ guid: `mq-${c.id}`, deck: deckPath(root, d.subject, d.title), front, back,
        tags: ['MORPH | Study Space', slug(d.subject), slug(d.title)].filter(Boolean).join(' ').replace(/\s+/g, ' '),
        plainFront: clean(c.front), plainBack: clean(c.back) + (c.explain ? ` — ${clean(c.explain)}` : '') });
    }
  }
  return rows;
}
const q = (s) => (/["\t\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
// Anki "Import file" format (Anki 2.1.54+): header lines tell it which column is the deck, note type and tags.
export function ankiText(rows) {
  const head = ['#separator:tab', '#html:true', '#guid column:1', '#notetype column:2', '#deck column:3', '#tags column:6'];
  return `${head.join('\n')}\n${rows.map((r) => [r.guid, 'Basic', r.deck, r.front, r.back, r.tags].map(q).join('\t')).join('\n')}\n`;
}
// Quizlet and most other apps: term TAB definition, one card per line.
export const plainText = (rows) => `${rows.map((r) => `${r.plainFront}\t${r.plainBack}`).join('\n')}\n`;
// Generic CSV (opens in Excel/Sheets); the BOM keeps Arabic readable.
export const csvText = (rows) => `﻿front,back,deck,tags\n${rows.map((r) => [r.plainFront, r.plainBack, r.deck, r.tags].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n')}\n`;

// Study plan for a module that lasts `days` days with `n` cards. Anki cannot read deck options from a text file,
// so these are the numbers to type once into the parent deck's options.
export function schedulePlan(n, days) {
  const D = Math.max(3, Math.min(365, Math.round(Number(days) || 0) || 28));
  const maxInterval = Math.max(2, Math.min(D, Math.round(D / 3)));
  const firstPassDays = Math.max(1, Math.ceil(D * 0.4));
  // How many times one card is seen if studied on day 1: steps 1d, 3d, then doubling up to the cap.
  let t = 0; let gap = 1; let seen = 1; const days_ = [];
  while (true) { t += gap; if (t > D) break; seen += 1; days_.push(t); gap = Math.min(maxInterval, gap === 1 ? 3 : gap * 2); }
  return {
    days: D, cards: n, maxInterval, firstPassDays, perDay: Math.ceil(n / firstPassDays), seen, reviewDays: days_.slice(0, 8),
    options: { newPerDay: 9999, reviewsPerDay: 9999, learningSteps: D >= 14 ? '10m 1d' : '10m', graduatingInterval: 1, easyInterval: D >= 14 ? 3 : 2, maximumInterval: maxInterval },
  };
}
