// Stars on explanation boxes. Pure: no DOM. Kept in the progress "tools" store (bucket 'xstar'), so they are saved,
// backed up and synced like the rest; a removal is stored as on:false so that it also wins when backups are merged.
// A star is filed under lecture:stage:block, with the start of the text so it follows the box if a lecture is edited.
const BUCKET = 'xstar';
const print = (b) => String(b?.ar || '').replace(/\s+/g, ' ').trim().slice(0, 80);
const entries = (progress, lecId) => Object.entries(progress.toolBucket(BUCKET)).filter(([k, v]) => v && v.on && k.split(':')[0] === lecId);

// "stage.block" -> stored key, for every star of this lecture, pointing at where each box is now.
export function starredAt(progress, lec) {
  const out = new Map();
  for (const [key, rec] of entries(progress, lec.id)) {
    const [, s, i] = key.split(':').map((x, n) => (n ? Number(x) : x));
    const blocksOf = (n) => lec.stages.find((x) => x.n === n)?.blocks || [];
    let at = print(blocksOf(s)[i]) === rec.t ? `${s}.${i}` : null;
    if (!at) for (const st of [lec.stages.find((x) => x.n === s), ...lec.stages].filter(Boolean)) {
      const j = st.blocks.findIndex((b) => print(b) === rec.t);
      if (j >= 0) { at = `${st.n}.${j}`; break; }
    }
    if (!at && blocksOf(s)[i]) at = `${s}.${i}`;   // the wording was corrected in place
    if (at && !out.has(at)) out.set(at, key);
  }
  return out;
}

// Returns the new state of the box: true = starred.
export function toggleStar(progress, lec, stage, i) {
  const held = starredAt(progress, lec).get(`${stage}.${i}`);
  if (held) { progress.toolPut(BUCKET, held, { on: false, t: progress.toolBucket(BUCKET)[held].t }); return false; }
  const block = lec.stages.find((x) => x.n === stage).blocks[i];
  progress.toolPut(BUCKET, `${lec.id}:${stage}:${i}`, { on: true, t: print(block) });
  return true;
}

export const countStars = (progress) => Object.values(progress.toolBucket(BUCKET)).filter((v) => v && v.on).length;

// Subject -> lecture -> starred boxes in reading order. Only subjects and lectures that hold a star appear.
export function groupStars(progress, lectures, topics, worlds) {
  const topicOf = Object.fromEntries(Object.entries(topics).filter(([, t]) => t.lecture).map(([id, t]) => [t.lecture, id]));
  return Object.keys(worlds).map((wid) => {
    const list = worlds[wid].topics.map((tid) => lectures.find((l) => l.id === topics[tid]?.lecture)).filter(Boolean)
      .concat(lectures.filter((l) => !topicOf[l.id] && l.world === wid))
      .map((lec) => {
        const at = starredAt(progress, lec);
        const items = lec.stages.flatMap((s) => s.blocks.map((block, i) => ({ stage: s.n, stageTitle: s.title_ar, i, block }))).filter((x) => at.has(`${x.stage}.${x.i}`));
        return { lecture: lec, topic: topicOf[lec.id] || null, items };
      }).filter((x) => x.items.length);
    return { world: wid, count: list.reduce((a, l) => a + l.items.length, 0), lectures: list };
  }).filter((g) => g.count);
}
