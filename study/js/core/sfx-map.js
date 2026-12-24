// أي صوت يطلع مع أي عنصر أو حركة بالمشهد (بيانات فقط، بدون DOM، مختبرة). الأصوات نفسها في data/sfx.js.
const G = {
  pop1: 'field ball disc ring link', pop2: 'mol', pop3: 'person hand animal leg target', tiny1: 'rbc plate conidia', blub: 'colony fill cell epi macro neutro lympho mono tcell plasma fibro giant mast tropho cyst yeast soap',
  squish: 'bact coccus cluster rod hypha worm', glitch: 'virus capsid', thud: 'tumor', helix: 'dna rna trna helixbar chromo', machine: 'enz prot poly pump pore', latch: 'recep ribo ab', fabric: 'mem tissue floor sheet collagen fibril fibrin',
  whoosh: 'vessel tubeOf airway', heart: 'heart', breath: 'lungs', grow: 'liver kidney stomach append bladder muscle brain mito', wood: 'bone', glass: 'shield flask dish vial slab', lock: 'lock', clock: 'clock', gauge: 'gauge', scissors: 'scissors', ratchet: 'scope syringe',
  tick: 'txt', box: 'box house', rocker: 'switchB', sparkle: 'light sun', buzz: 'mosq', engine: 'car', heavy: 'clot plug', spring: 'spring', plastic: 'pill', zip: 'arrowUp cone', zap: 'neuron', splash: 'node',
};
export const PROP_FX = Object.fromEntries(Object.entries(G).flatMap(([fx, names]) => names.split(' ').map((n) => [n, fx])));
export const ACT_FX = { out: 'out', shake: 'stretch', punch: 'tap', glow: 'glow', path: 'whoosh', stream: 'flow', arrow: 'zip', burst: 'burst', grow: 'grow', shrink: 'shrink', no: 'no', yes: 'yes', cut: 'rise', enter: 'sweep', pop: 'pop1' };
// قوة كل حركة: المهم أعلى، والمصاحب أخفت
const LEVEL = { no: 1, yes: 1, burst: 0.9, enter: 0.45, cut: 0.4, stream: 0.55, path: 0.55, out: 0.55, glow: 0.45, grow: 0.6, shrink: 0.6, shake: 0.6 };
export const fxFor = (act, prop) => ((act === 'pop' && PROP_FX[prop]) || ACT_FX[act] || act);
export const levelOf = (act) => LEVEL[act] ?? 0.8;
// ما نبغى زحمة أصوات فوق الشرح: صوت واحد كل gap ثانية (الأعلى يفوز)، ونفس الصوت ما يتكرر قبل same ثانية.
export function thin(list, gap = 0.32, same = 0.9) {
  const out = [];
  for (const e of list.slice().sort((a, b) => a[0] - b[0] || b[2] - a[2])) {
    const p = out[out.length - 1];
    if (p && e[0] - p[0] < gap) { if (e[2] > p[2] + 0.05) out[out.length - 1] = e; continue; }
    if (out.slice(-3).some((q) => q[1] === e[1] && e[0] - q[0] < same)) continue;
    out.push(e);
  }
  return out;
}
export const bedFor = (hue) => ({ micro: 'curious', histo: 'curious', pharma: 'bright', biochem: 'bright', physio: 'pulse', genetics: 'pulse' })[hue] || 'calm';
