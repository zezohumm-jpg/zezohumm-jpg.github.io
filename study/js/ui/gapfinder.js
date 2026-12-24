// Gap Finder for this app: gives shared/gap-ui.js what it needs from the site. Rules: docs/GAPFINDER.md.
import { gapScreen } from '../../../shared/gap-ui.js';
import { h, svg, nf, clear } from './dom.js';
import { hasItem } from '../core/economy.js';
import { arrangeOptions } from '../core/questions.js';
import { checkQuestionEn } from '../core/i18n.js';
import { doctorTags } from '../core/doctor.js';
import { isUnverified } from '../core/bank.js';
import { lockedScreen } from './qtree.js';
import { audio } from './audio.js';
import { confetti } from './celebrate.js';
import { getLang, setLang, qEn, loadEn } from './lang.js';
import { getUiLang, t } from './uilang.js';
import { BANK_WHY } from '../../data/banks/notes.js';
import { DICTIONARY } from '../../data/dictionary.js';
import { QSTARS } from '../../data/qstars.js';
import { REGISTRY } from '../../data/registry.js';
import { getLecture, bankFor, inThisApp } from './state.js';
import { openViewer } from './viewer.js';
import { SLIDE_COUNTS } from '../../data/slides/meta.js';
import { loadDeep } from '../../data/deep/index.js';
import { IS_OSPE } from '../core/appmode.js';
import { pagesOf } from '../core/qhits.js';
import { qxFor, warmQx } from './qx.js';

export async function renderGapFinder(progress) {
  if (!IS_OSPE && !hasItem(progress, 'gap-finder')) return lockedScreen('كاشف الفجوات', 'كاشف الفجوات', 'تختار كم أنت واثق وتجاوب بضغطة، ويوريك الأفكار الثابتة عندك والفجوات اللي تحتاج تردمها.');
  return gapScreen({
    h, svg, nf, clear, t, audio, confetti, progress,
    ui: getUiLang, quiz: () => getLang('quiz'), setQuiz: (v) => setLang('quiz', v), explain: () => getLang('explain'),
    lectures: async () => REGISTRY.filter((l) => l.ready && inThisApp(l.topic)).map((l) => ({ id: l.id, title_ar: l.title_ar, done: (progress.state.lectures[l.id]?.stagesDone || []).length })),
    async load(id) {
      const [lec, bank, deep] = await Promise.all([getLecture(id, { slides: false }), bankFor(id), loadDeep(id), loadEn(id), warmQx(id)]);
      return { lec, deep, bank: bank.filter((r) => !isUnverified(r.id)), pagesOf, dict: DICTIONARY.map((r) => ({ term: r[0], ar: null, en: r[2] })) };
    },
    why: (q, bank, id) => qxFor(bank ? { id: q.id, bank: { topic: id } } : q), qEn: (q, id) => qEn(q.id, q.lec || id),
    hasSlides: (id) => SLIDE_COUNTS[id] > 0, slide: (lec, page) => openViewer(lec, [page], 0),
    badEn: checkQuestionEn, bankWhy: (id) => BANK_WHY[id], arrange: arrangeOptions, stars: (id) => QSTARS[id] || 0, doctor: doctorTags,
  });
}
