// Sound design as data. Every action gets its own small musical gesture drawn from a
// C-major pentatonic scale, so any note sounds good next to any other. Pure: the audio
// layer only plays the events returned here.
export const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
const LOW = [261.63, 293.66, 329.63, 392, 440];

const pick = (a, rng) => a[Math.floor(rng() * a.length)];
const ev = (f, t, d, type = 'sine', g = 0.22) => ({ f, t, d, type, g });

// Next scale index: always different from the last one, mostly stepping nearby.
function nextIndex(last, rng) {
  for (let k = 0; k < 8; k++) {
    const step = Math.ceil(rng() * 3) * (rng() < 0.5 ? -1 : 1);
    const i = last < 0 ? Math.floor(rng() * SCALE.length) : Math.min(SCALE.length - 1, Math.max(0, last + step));
    if (i !== last) return i;
  }
  return (last + 1) % SCALE.length;
}

// One bell note: the pitch plus two quieter overtones that fade faster, like a struck glass.
const bell = (f, t, d) => [ev(f, t, d, 'sine', 0.2), ev(f * 2, t, d * 0.6, 'sine', 0.09), ev(f * 3, t + 0.01, d * 0.35, 'triangle', 0.04)].filter((e) => e.f <= 2600);

export function soundEvents(name, state = { last: -1 }, rng = Math.random) {
  let last = state.last;
  const s = () => { last = nextIndex(last, rng); return SCALE[last]; };
  let events = [];
  switch (name) {
    case 'tap': events = [ev(s(), 0, 0.16, 'triangle', 0.2)]; break;
    case 'select': { const a = s(); events = [ev(a, 0, 0.1, 'sine', 0.2), ev(a * 1.5, 0.07, 0.14, 'sine', 0.16)]; break; }
    case 'nav': { const f = pick(LOW, rng); events = [ev(f, 0, 0.22, 'triangle', 0.24), ev(f * 2, 0.02, 0.16, 'sine', 0.1)]; break; }
    case 'reveal': { const f = pick(LOW, rng) * 2; events = [ev(f, 0, 0.12, 'sine', 0.14), ev(f * 1.25, 0.1, 0.12, 'sine', 0.14), ev(f * 1.5, 0.2, 0.2, 'sine', 0.14)]; break; }
    case 'correct': {
      const motifs = [[0, 2, 4], [1, 3, 5], [0, 3, 5], [2, 4, 7], [1, 2, 4]];
      const m = pick(motifs, rng);
      events = m.map((k, j) => ev(SCALE[k], j * 0.09, 0.2 + j * 0.04, j === 2 ? 'sine' : 'triangle', 0.22));
      break;
    }
    case 'wrong': { const k = Math.floor(rng() * 3); events = [ev(LOW[k + 2], 0, 0.22, 'sine', 0.16), ev(LOW[k], 0.14, 0.32, 'sine', 0.14)]; break; }
    case 'buy': events = [0, 2, 4, 5].map((k, j) => ev(SCALE[k] * (j % 2 ? 2 : 1), j * 0.06, 0.12, 'triangle', 0.18)); break;
    case 'level': events = [0, 2, 3, 5, 7].map((k, j) => ev(SCALE[k], j * 0.11, j === 4 ? 0.5 : 0.18, 'triangle', 0.24)); break;
    case 'achievement': events = [0, 2, 4].map((k) => ev(SCALE[k], 0, 0.7, 'sine', 0.15)).concat([ev(SCALE[7], 0.12, 0.6, 'sine', 0.12)]); break;
    // Trophy sounds: a bright bell (fundamental + overtones) that grows with the tier. Platinum gets a short fanfare.
    case 'trophy-bronze': events = bell(SCALE[5], 0, 0.5).concat(bell(SCALE[7], 0.13, 0.7)); break;
    case 'trophy-silver': events = bell(SCALE[3], 0, 0.45).concat(bell(SCALE[5], 0.11, 0.5), bell(SCALE[7], 0.22, 0.8)); break;
    case 'trophy-gold': events = [0, 2, 3, 5, 7].flatMap((k, j) => bell(SCALE[k], j * 0.1, j === 4 ? 1.1 : 0.45)); break;
    case 'trophy-platinum': events = [0, 2, 3, 5, 7].flatMap((k, j) => bell(SCALE[k], j * 0.11, 0.5)).concat(bell(SCALE[7], 0.62, 1.3), bell(SCALE[5], 0.62, 1.3), bell(SCALE[3], 0.62, 1.3)); break;
    // A short two-beep notice for "this question has a problem": clearly an alert, never harsh.
    case 'alert': events = [ev(988, 0, 0.11, 'triangle', 0.2), ev(740, 0.13, 0.11, 'triangle', 0.2), ev(988, 0.3, 0.11, 'triangle', 0.2), ev(740, 0.43, 0.16, 'triangle', 0.2)]; break;
    default: events = [];
  }
  return { events, state: { last } };
}
