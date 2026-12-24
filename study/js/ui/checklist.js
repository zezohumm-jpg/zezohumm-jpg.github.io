import { h, clear, nf, reducedMotion } from './dom.js';
import { CHECKLIST, BEFORE_PAPER, SESSION_TYPES, WEEKS, CHECKLIST_NOTE } from '../../data/checklist.js';
import { checklistStats, isChecked, isExplicit, manualRow, topicsOfLectures, allItemIds, rowAppProgress, cheer, XP_CHECK, XP_CHECK_BEFORE } from '../core/checklist.js';
import { evaluateAchievements } from '../core/achievements.js';
import { toast, confetti, banner, floatXp, announceAchievements } from './celebrate.js';
import { audio } from './audio.js';

const R = 34; const C = 2 * Math.PI * R;
const ns = 'http://www.w3.org/2000/svg';

function tickIcon() {
  const el = document.createElementNS(ns, 'svg');
  el.setAttribute('viewBox', '0 0 24 24'); el.setAttribute('class', 'ck-tick'); el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
  return el;
}

function ringSvg(pct) {
  const el = document.createElementNS(ns, 'svg');
  el.setAttribute('viewBox', '0 0 80 80'); el.setAttribute('class', 'ck-ring'); el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<circle class="track" cx="40" cy="40" r="${R}"/><circle class="prog" cx="40" cy="40" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" transform="rotate(-90 40 40)"/>`;
  return el;
}

// The interactive checklist section for the home screen. `lectures` = ready lectures (for the per-row app progress).
export function renderChecklist(lectures, progress) {
  const byId = Object.fromEntries(lectures.map((l) => [l.id, l]));
  const ids = allItemIds();
  let filter = 'all';
  const root = h('section', { class: 'ck', id: 'checklist' });
  const body = h('div', { class: 'ck-body' });

  function celebrate(res, group, anchor) {
    audio.play('correct');
    if (res.first && anchor) floatXp(anchor, `+${res.xp - res.groupBonus - res.allBonus} XP`);
    announceAchievements(evaluateAchievements(progress));
    if (res.allBonus) { audio.play('stage'); confetti(70); banner('خلصت التشك ليست كاملة 🏆', `+${nf(res.allBonus)} XP مكافأة. باقي الاختبار التجريبي`); }
    else if (res.groupBonus && group) { audio.play('stage'); confetti(44); banner(`خلصت ${group.title_ar} ✅`, `+${nf(res.groupBonus)} XP مكافأة المادة`); }
  }

  function tick(item, group, done, anchor) {
    // A row ticked only through a topic's small "finished" tick is undone there too, so it cannot spring back.
    if (!done && !isExplicit(progress.state, item.id) && manualRow(progress.state, item.id)) {
      item.lectures.forEach((l) => topicsOfLectures([l]).forEach((tp) => progress.setTopicDone(tp, false)));
      draw(item.id); return;
    }
    const res = progress.setChecked(item.id, done, { groupId: group.id, groupIds: group.items.map((i) => i.id), allIds: ids });
    draw(item.id);
    if (done) celebrate(res, group, anchor);
  }

  function row(item, group, st, justId) {
    const on = isChecked(progress.state, item.id);
    const app = rowAppProgress(item, progress.state, byId);
    const box = h('button', {
      type: 'button', class: 'ck-box', role: 'checkbox', 'aria-checked': on ? 'true' : 'false',
      'aria-label': `${on ? 'إلغاء التعليم على' : 'علّم'} ${item.title_ar}`,
      'data-ck': item.id,
      onclick: (e) => tick(item, group, !on, e.currentTarget),
    }, tickIcon());
    const open = item.lectures.map((lid, i) => (byId[lid]
      ? h('a', { class: 'ck-open', href: item.stages ? `#lecture-${lid}-${item.stages[0]}` : `#lecture-${lid}` }, item.lectures.length > 1 ? `افتح ${i + 1}` : item.stages ? `افتح (المراحل ${item.stages[0]}-${item.stages[1]})` : 'افتح المحاضرة')
      : null));
    return h('li', { class: 'ck-row' + (on ? ' on' : '') + (justId === item.id && on && !reducedMotion() ? ' pop' : ''), style: { '--ckc': group.color } },
      box,
      h('div', { class: 'ck-main' },
        h('b', { class: 'ck-title', dir: 'ltr', text: item.title }),
        h('span', { class: 'ck-ar', text: item.title_ar }),
        h('div', { class: 'ck-meta' },
          h('span', { class: 'ck-type', text: SESSION_TYPES[item.type] }),
          WEEKS[item.week] ? h('span', { class: 'ck-type', text: WEEKS[item.week] }) : null,
          item.lectures.length ? null : h('span', { class: 'ck-type', text: 'لم تُضف المحاضرة للتطبيق بعد' }),
          app ? h('span', { class: 'ck-app', title: 'مراحل أنهيتها في التطبيق' }, h('span', { class: 'ck-track' }, h('i', { style: { width: `${(app.done / app.total) * 100}%` } })), h('em', { text: `${nf(app.done)}/${nf(app.total)} مراحل` })) : h('span', { class: 'ck-noapp', text: item.lectures.length ? 'قريبًا بالتطبيق' : 'ما فيه محاضرة بالتطبيق' }),
          ...open)));
  }

  function draw(justId) {
    const st = checklistStats(progress.state);
    const groups = filter === 'all' ? CHECKLIST : CHECKLIST.filter((g) => g.id === filter);
    const chips = h('div', { class: 'ck-chips', role: 'tablist', 'aria-label': 'تصفية حسب المادة' },
      [{ id: 'all', title_ar: 'الكل', color: 'var(--eosin)', done: st.done, total: st.total }, ...CHECKLIST.map((g) => ({ id: g.id, title_ar: g.title_ar, color: g.color, ...st.groups.find((x) => x.id === g.id) }))]
        .map((c) => h('button', { type: 'button', role: 'tab', 'aria-selected': filter === c.id ? 'true' : 'false', class: 'ck-chip' + (filter === c.id ? ' on' : '') + (c.done === c.total ? ' full' : ''), style: { '--ckc': c.color }, onclick: () => { filter = c.id; draw(); } },
          c.title_ar, h('em', { text: `${nf(c.done)}/${nf(c.total)}` }))));

    const head = h('div', { class: 'ck-head' },
      h('div', { class: 'ck-ringbox' }, ringSvg(st.pct), h('b', { text: `${nf(st.done)}/${nf(st.total)}` })),
      h('div', { class: 'ck-headcopy' },
        h('h2', { class: 'sect', text: 'تشك ليست الفاينل' }),
        h('p', { class: 'ck-sub', text: CHECKLIST_NOTE }),
        h('p', { class: 'ck-cheer', 'aria-live': 'polite', text: cheer(st) }),
        h('p', { class: 'ck-hint', text: `كل محاضرة تعلّم عليها أول مرة تعطيك ${nf(XP_CHECK)} XP، وإنهاء مادة كاملة يعطيك مكافأة. تقدمك يتحفظ تلقائيًا.` })));

    const lists = groups.map((g) => {
      const gs = st.groups.find((x) => x.id === g.id);
      return h('section', { class: 'ck-group' + (gs.complete ? ' done' : ''), style: { '--ckc': g.color } },
        h('div', { class: 'ck-ghead' }, h('span', { class: 'ck-gico', 'aria-hidden': 'true', text: g.icon }), h('b', { text: g.title_ar }),
          h('span', { class: 'ck-gbar', 'aria-hidden': 'true' }, h('i', { style: { width: `${(gs.done / gs.total) * 100}%` } })),
          h('em', { text: gs.complete ? 'مكتملة ✓' : `${nf(gs.done)} من ${nf(gs.total)}` })),
        h('ul', { class: 'ck-list' }, g.items.map((it) => row(it, g, gs, justId))));
    });

    // "Before the paper": first check is automatic, the other two are ticked by the learner.
    const bp = h('section', { class: 'ck-before' + (st.allDone ? ' ready' : '') },
      h('b', { text: 'قبل الاختبار: ثلاث خطوات' }),
      h('ul', { class: 'ck-list' },
        h('li', { class: 'ck-row auto' + (st.allDone ? ' on' : ''), style: { '--ckc': 'var(--gold)' } },
          h('span', { class: 'ck-box static', 'aria-hidden': 'true' }, st.allDone ? '✓' : ''), h('div', { class: 'ck-main' }, h('span', { class: 'ck-ar', text: 'كل المربعات أعلاه معلّمة (تتعلّم لحالها)' }))),
        ...BEFORE_PAPER.map((b) => {
          const on = isChecked(progress.state, b.id);
          return h('li', { class: 'ck-row' + (on ? ' on' : ''), style: { '--ckc': 'var(--gold)' } },
            h('button', { type: 'button', class: 'ck-box', role: 'checkbox', 'aria-checked': on ? 'true' : 'false', 'aria-label': b.title_ar, 'data-ck': b.id,
              onclick: (e) => { const res = progress.setChecked(b.id, !on, { xp: XP_CHECK_BEFORE }); draw(b.id); if (!on) celebrate(res, null, e.currentTarget); } },
            tickIcon()),
            h('div', { class: 'ck-main' }, h('span', { class: 'ck-ar', text: b.title_ar })));
        })));

    clear(body).append(head, chips, ...lists, bp);
    // Rebuilding the list drops focus; put it back on the box that was just used (keyboard and screen reader users).
    if (justId) { const b = body.querySelector(`[data-ck="${justId}"]`); if (b) b.focus({ preventScroll: true }); }
  }

  draw();
  root.append(body);
  return root;
}
