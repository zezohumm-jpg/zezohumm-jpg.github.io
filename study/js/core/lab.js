// Lab definitions are data. validateLab checks them the same way validateLecture checks lectures.
const TONES = new Set(['ok', 'warn', 'bad']);
const NODE_STATES = new Set(['ok', 'high', 'low', 'off']);
const EDGE_STATES = new Set(['flow', 'blocked', 'slow', 'off']);

export function validateLab(lab, pageSet) {
  const errs = [];
  if (!lab.id || !lab.title_ar || !lab.intro_ar) errs.push('id/title/intro missing');
  if (!Array.isArray(lab.controls) || !lab.controls.length) errs.push('no controls');
  const defaults = Object.fromEntries((lab.controls || []).map((c) => [c.id, c.value]));
  const nodeIds = new Set((lab.scene?.nodes || []).map((n) => n.id));
  const edgeIds = new Set((lab.scene?.edges || []).map((e) => e.id));
  for (const e of lab.scene?.edges || []) if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) errs.push(`edge ${e.id} points to a missing node`);
  // run every combination of choice/toggle controls (ranges sampled at min, middle, max)
  const grids = (lab.controls || []).map((c) => c.type === 'choice' ? c.options.map((o) => o.value) : c.type === 'toggle' ? [false, true] : [c.min, Math.round((c.min + c.max) / 2), c.max]);
  const combos = grids.reduce((acc, g) => acc.flatMap((a) => g.map((v) => [...a, v])), [[]]);
  for (const combo of combos) {
    const values = { ...defaults }; (lab.controls || []).forEach((c, i) => { values[c.id] = combo[i]; });
    let r;
    try { r = lab.simulate(values); } catch (e) { errs.push(`simulate threw for ${JSON.stringify(values)}: ${e.message}`); continue; }
    if (!TONES.has(r.verdict?.tone) || !r.verdict?.label_ar) errs.push('bad verdict');
    for (const m of r.meters || []) if (!(m.value >= 0 && m.value <= 1) || !m.label_ar) errs.push(`bad meter ${m.id}`);
    for (const n of r.notes || []) if (!n.ar || (pageSet && !pageSet.has(n.page))) errs.push(`note cites missing page ${n.page}`);
    if (lab.scene && lab.scene.kind === 'graph') {
      for (const [id, s] of Object.entries(r.scene?.nodes || {})) { if (!nodeIds.has(id)) errs.push(`unknown node ${id}`); if (!NODE_STATES.has(s.s)) errs.push(`bad node state ${id}`); }
      for (const [id, s] of Object.entries(r.scene?.edges || {})) { if (!edgeIds.has(id)) errs.push(`unknown edge ${id}`); if (!EDGE_STATES.has(s)) errs.push(`bad edge state ${id}`); }
    }
  }
  return [...new Set(errs)];
}
