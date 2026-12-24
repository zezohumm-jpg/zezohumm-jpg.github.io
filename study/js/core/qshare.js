// Plain-text report of marked questions, for sending to the site
// Pure: no DOM. Items are { id, q, topic, source, stage?, pool? } from buildQuestionIndex().
const LETTERS = 'ABCDEFGHIJ';
const letter = (i) => LETTERS[i] || String(i + 1);

const stamp = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  .format(now).replace(',', '');

function sourceLine(it) {
  if (it.source === 'bank') return 'تجميعات';
  if (it.stage) return `المرحلة ${it.stage.n}: ${it.stage.title_ar}`;
  return 'بنك أسئلة المحاضرة';
}

function answerLines(q) {
  if (q.type === 'order') return ['الترتيب المعتمد:', ...q.a.map((x, i) => `${i + 1}. ${x}`)];
  if (q.type === 'match') return ['التوصيل المعتمد:', ...q.a.map(([l, r]) => `${l} ← ${r}`)];
  const options = q.options || [];
  return [...options.map((o, i) => `${letter(i)}) ${o}`), `الإجابة المعتمدة: ${letter(q.a)}) ${options[q.a] ?? ''}`];
}

function bankLines(b) {
  if (!b) return [];
  const out = [`الأهمية: ${'★'.repeat(b.importance)}`];
  if (b.cohorts?.length) out.push(`الدفعات: ${b.cohorts.join(', ')}`);
  if (b.unverified) out.push('تنبيه: غير مؤكد (ما له أصل واضح في السلايدات)');
  if (b.flags?.includes('conflict')) out.push('تنبيه: تضارب في الإجابة بين نسخ البنك');
  return out;
}

export function buildQuestionReport(items, { kind = 'flag', note = '', now = new Date(), topics, worlds, site = 'الموقع', flagged, doubtful } = {}) {
  const head = [
    `${kind === 'flag' ? 'أسئلة مُبلّغ عنها' : 'أسئلة منجّمة'} في ${site} — تحتاج مراجعة`,
    `العدد: ${items.length}`,
    `التاريخ: ${stamp(now)} (توقيت الرياض)`,
  ];
  if (note.trim()) head.push('', 'ملاحظة المرسل:', note.trim());
  const blocks = items.map((it, i) => {
    const t = topics[it.topic];
    const reasons = [flagged?.has(it.id) && 'بلّغ عنه المستخدم', doubtful?.has(it.id) && 'إجابة مشكوك فيها'].filter(Boolean);
    return [
      `——— سؤال ${i + 1} من ${items.length} ———`,
      `المعرّف: ${it.id}`,
      `المادة: ${worlds[t?.world]?.title_ar || 'غير مصنف'}`,
      `المحاضرة: ${t?.title_ar || 'غير مصنف'}`,
      `المصدر: ${sourceLine(it)}`,
      ...(reasons.length ? [`السبب: ${reasons.join(' + ')}`] : []),
      ...bankLines(it.q.bank),
      '',
      ...(it.q.vignette_ar ? [`الحالة: ${it.q.vignette_ar}`] : []),
      it.q.stem_ar,
      ...answerLines(it.q),
    ].join('\n');
  });
  return `${[head.join('\n'), ...blocks].join('\n\n')}\n`;
}
