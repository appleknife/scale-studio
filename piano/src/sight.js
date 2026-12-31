// sight.js — eight bars nobody has seen, for two hands.
//
// The melody follows the violin app's rules (see docs/sight-reading-melody.md):
// each bar implies a chord, strong and held notes lean towards it, leaps are
// answered by step the other way, bar 4 pauses on the dominant and bar 8 closes
// on the tonic. What piano adds is the left hand, which plays that harmony, and
// the hand position, which is what makes a level easy or hard to read.
//
// The eight-bar length is NYSSMA's. The rest of the ladder is NOT copied from
// the NYSSMA Manual; it follows the usual piano order (one hand at a time,
// then a fixed five-finger position together, then moving about, then chords
// and running accompaniments). See ../README.md.
//
// Durations are in sixteenths. The same level and seed always give the same page.

import { keySignature, degreeNote, tonicFrom, keyById } from './theory.js';

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const T = 4 / 3; // one eighth of a triplet

export const SIGHT_LEVELS = {
  1: {
    keys: ['C', 'G', 'F'],
    range: [0, 4],
    maxStep: 2,
    tempo: { '*': 60 },
    rhythms: {
      '3/4': [[4, 4, 4], [8, 4], [4, 4, 4]],
      '4/4': [[4, 4, 4, 4], [8, 4, 4], [4, 4, 8], [8, 8]],
    },
    left: null, // the hands take turns
    dynamics: ['mf', 'p', 'f'],
  },
  2: {
    keys: ['C', 'G', 'F', 'D', 'Am', 'Dm'],
    range: [0, 4],
    maxStep: 4,
    tempo: { '*': 66 },
    rhythms: {
      '2/4': [[4, 4], [2, 2, 4], [4, 2, 2]],
      '3/4': [[4, 4, 4], [8, 4], [2, 2, 4, 4], [4, 2, 2, 4]],
      '4/4': [[4, 4, 4, 4], [8, 4, 4], [4, 2, 2, 4, 4], [2, 2, 4, 8], [4, 4, 8]],
    },
    left: ['held'],
    dynamics: ['mf', 'p', 'f'],
  },
  3: {
    keys: ['C', 'G', 'F', 'D', 'Bb', 'A', 'Am', 'Dm', 'Em', 'Gm'],
    range: [-1, 7],
    maxStep: 4,
    tempo: { '*': 72 },
    rhythms: {
      '2/4': [[4, 4], [2, 2, 4], [4, 2, 2], [6, 2]],
      '3/4': [[4, 4, 4], [6, 2, 4], [2, 2, 4, 4], [4, 2, 2, 2, 2]],
      '4/4': [[4, 4, 4, 4], [6, 2, 4, 4], [4, 2, 2, 4, 4], [2, 2, 2, 2, 8], [8, 6, 2]],
    },
    left: ['dyads', 'walking'],
    staccato: 0.5,
    rests: [4],
    dynamics: ['p', 'mp', 'mf', 'f'],
    change: true,
  },
  4: {
    keys: ['C', 'G', 'F', 'D', 'Bb', 'A', 'Eb', 'Am', 'Dm', 'Em', 'Gm', 'Bm'],
    range: [-3, 9],
    maxStep: 5,
    tempo: { '*': 80, '6/8': 58 },
    rhythms: {
      '3/4': [[6, 2, 4], [2, 2, 4, 4], [4, 2, 2, 2, 2], [2, 2, 2, 2, 4]],
      '4/4': [[6, 2, 4, 4], [4, 2, 2, 4, 4], [2, 2, 2, 2, 8], [4, 4, 6, 2], [4, 4, 2, 2, 2, 2]],
      '6/8': [[2, 2, 2, 6], [6, 2, 2, 2], [4, 2, 4, 2], [4, 2, 6], [2, 2, 2, 4, 2]],
    },
    left: ['broken', 'dyads'],
    staccato: 0.5,
    rests: [4, 2],
    chromatic: 1,
    dynamics: ['p', 'mp', 'mf', 'f'],
    change: true,
  },
  5: {
    keys: ['G', 'F', 'D', 'Bb', 'A', 'Eb', 'E', 'Ab', 'Em', 'Dm', 'Gm', 'Bm', 'Cm', 'F#m'],
    range: [-4, 10],
    maxStep: 6,
    tempo: { '*': 84, '6/8': 63 },
    rhythms: {
      '2/4': [[3, 1, 4], [1, 1, 1, 1, 4], [2, 2, 2, 2], [4, 2, 1, 1]],
      '3/4': [[3, 1, 4, 4], [4, 1, 1, 1, 1, 4], [6, 2, 4], [2, 2, 2, 2, 4], [4, 4, 2, 1, 1]],
      '4/4': [[3, 1, 4, 8], [4, 1, 1, 1, 1, 4, 4], [6, 2, 2, 2, 4], [2, 2, 2, 2, 4, 4], [4, 2, 1, 1, 8]],
      '6/8': [[2, 2, 2, 4, 2], [3, 1, 2, 6], [4, 2, 2, 2, 2], [2, 1, 1, 2, 6]],
    },
    left: ['alberti', 'triads', 'waltz'],
    staccato: 0.5,
    accents: 0.4,
    rests: [4, 2],
    chromatic: 2,
    dynamics: ['p', 'mp', 'mf', 'f'],
    change: true,
  },
  6: {
    keys: ['D', 'Bb', 'A', 'Eb', 'E', 'Ab', 'B', 'Db', 'Bm', 'Gm', 'Cm', 'F#m', 'Fm', 'C#m'],
    range: [-4, 11],
    maxStep: 7,
    tempo: { '*': 92, '6/8': 69 },
    rhythms: {
      '3/4': [[2, 4, 2, 4], [1, 1, 1, 1, 2, 2, 4], [T, T, T, 4, 4], [3, 1, 2, 1, 1, 4], [4, 1, 1, 2, 4]],
      '4/4': [
        [2, 4, 2, 4, 4],
        [1, 1, 1, 1, 4, 2, 1, 1, 4],
        [T, T, T, 4, T, T, T, 4],
        [3, 1, 3, 1, 8],
        [4, 1, 1, 1, 1, 2, 2, 4],
        [6, 1, 1, 4, 4],
      ],
      '6/8': [[1, 1, 1, 1, 2, 6], [3, 1, 2, 4, 2], [2, 1, 1, 2, 2, 2, 2], [4, 2, 1, 1, 1, 1, 2]],
    },
    left: ['alberti', 'triads', 'waltz', 'wide'],
    doubling: 0.55, // thirds and sixths under the longer melody notes
    staccato: 0.5,
    accents: 0.6,
    rests: [4, 2],
    chromatic: 2,
    dynamics: ['p', 'mp', 'mf', 'f'],
    change: true,
  },
};

const BARS = 8;
const CHORDS = { I: [0, 2, 4], ii: [1, 3, 5], IV: [3, 5, 0], V: [4, 6, 1], vi: [5, 0, 2] };
const PLANS = [
  ['I', 'I', 'IV', 'V', 'I', 'IV', 'V', 'I'],
  ['I', 'V', 'I', 'V', 'I', 'IV', 'V', 'I'],
  ['I', 'IV', 'I', 'V', 'vi', 'IV', 'V', 'I'],
  ['I', 'I', 'ii', 'V', 'I', 'ii', 'V', 'I'],
  ['I', 'vi', 'IV', 'V', 'I', 'vi', 'V', 'I'],
];
const STEP_WEIGHT = [6, 60, 26, 9, 6, 3, 1, 2];
const MOODS = {
  slow: ['Andante', 'Andantino', 'Cantabile'],
  mid: ['Moderato', 'Con moto', 'Grazioso'],
  fast: ['Allegretto', 'Allegro moderato', 'Giocoso'],
};

const mod7 = (d) => ((d % 7) + 7) % 7;
const sum = (list) => list.reduce((a, b) => a + b, 0);

export function generateSight({ level = 1, seed = null } = {}) {
  const base = seed == null ? Math.floor(Math.random() * 1e6) : seed >>> 0;
  // A draw that breaks a rule is thrown away and redrawn from a seed worked out
  // from the first, so the page is still a function of (level, seed).
  for (let attempt = 0; attempt < 400; attempt++) {
    const piece = draw(level, base, rngFrom(base * 401 + attempt + level * 7919));
    if (piece) return piece;
  }
  throw new Error(`no passage for level ${level}, seed ${base}`);
}

function draw(level, seed, rng) {
  const spec = SIGHT_LEVELS[level];
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const chance = (p) => rng() < (p || 0);

  const k = keyById(pick(spec.keys));
  const minor = k.mode === 'minor';
  const sig = keySignature(k.fifths);
  const meterName = pick(Object.keys(spec.rhythms));
  const meter = meterName.split('/').map(Number);
  const barLen = (meter[0] / meter[1]) * 16;
  const beat = meter[1] === 8 ? 6 : 4;
  const plan = pick(PLANS);
  const lhTonic = tonicFrom(k, 43); // G2 … F♯3
  const rhTonic = { ...lhTonic, octave: lhTonic.octave + 1 };

  // A minor key borrows its leading note from the harmonic form over V.
  const spell = (tonic, degree, chord) =>
    degreeNote(tonic, sig, degree, minor && chord === 'V' && mod7(degree) === 6 ? 1 : 0);

  // ── rhythm: bar 5 begins the answer the way bar 1 began the question ────
  const rhythm = [];
  for (let b = 0; b < BARS; b++) {
    if (b === BARS - 1) rhythm.push([barLen]);
    else if (b === 4) rhythm.push(rhythm[0]);
    else rhythm.push(pick(spec.rhythms[meterName]));
  }

  // ── melody, in degrees above the tonic ─────────────────────────────────
  const slots = [];
  rhythm.forEach((durs, bar) => {
    let t = 0;
    for (const dur of durs) {
      slots.push({ bar, t: Math.round(t * 3) / 3, dur });
      t += dur;
    }
  });
  const [lowD, highD] = spec.range;
  let prev = null;
  let move = 0;
  let before = null;
  slots.forEach((s, i) => {
    const chord = CHORDS[plan[s.bar]];
    if (i === slots.length - 1) {
      s.degree = Math.round(prev / 7) * 7; // the nearest tonic
      return;
    }
    const strong = s.t % beat === 0 && (s.t === 0 || s.dur >= beat);
    const options = [];
    for (let d = lowD; d <= highD; d++) {
      const step = prev == null ? 0 : d - prev;
      if (Math.abs(step) > spec.maxStep) continue;
      if (prev == null && !(d >= 0 && d <= 4)) continue;
      let w = prev == null ? 10 : STEP_WEIGHT[Math.abs(step)];
      const inChord = chord.includes(mod7(d));
      if (strong) w *= inChord ? 3 : 0.25;
      if (s.dur < 4 && Math.abs(step) > 2) w *= 0.15; // fast notes run
      if (Math.abs(move) >= 3) w *= Math.sign(step) === -Math.sign(move) && Math.abs(step) <= 2 ? 1 : 0.03;
      else if (move && Math.sign(step) === Math.sign(move)) w *= 1.7;
      if (before === d && step !== 0) w *= 0.3; // A B A
      if (i === slots.length - 2) w *= [1, 6].includes(mod7(d)) ? 6 : 0.4; // re or ti, then home
      options.push([d, w]);
    }
    let roll = rng() * sum(options.map((o) => o[1]));
    let chosen = options[options.length - 1][0];
    for (const [d, w] of options) {
      roll -= w;
      if (roll <= 0) {
        chosen = d;
        break;
      }
    }
    s.degree = chosen;
    before = prev;
    if (prev != null) move = chosen - prev;
    prev = chosen;
  });

  // Is it a tune? It must reach home by a small step, travel, and not hammer.
  const degrees = slots.map((s) => s.degree);
  const home = degrees[degrees.length - 1];
  if (home < lowD || home > highD || Math.abs(home - degrees[degrees.length - 2]) > 2) return null;
  if (home === degrees[degrees.length - 2]) return null;
  if (Math.max(...degrees) - Math.min(...degrees) < 4) return null;
  for (let i = 2; i < degrees.length; i++) {
    if (degrees[i] === degrees[i - 1] && degrees[i] === degrees[i - 2]) return null;
  }

  // ── the melody as notes ────────────────────────────────────────────────
  const alternating = spec.left == null;
  const bars = rhythm.map(() => ({ rh: [], lh: [] }));
  const events = slots.map((s) => {
    const hand = alternating && s.bar % 4 >= 2 ? 'lh' : 'rh';
    const tonic = hand === 'lh' ? lhTonic : rhTonic;
    const e = { t: s.t, dur: s.dur, notes: [spell(tonic, s.degree, plan[s.bar])], degree: s.degree };
    if (s.dur === T) e.tuplet = 3;
    bars[s.bar][hand].push(e);
    return e;
  });

  // Chromatic lower neighbours: X, X−1, X with the middle one pulled up to a
  // semitone — the accidental a reader meets first.
  let owed = spec.chromatic || 0;
  for (let i = 1; i < slots.length - 1 && owed > 0; i++) {
    const [a, b, c] = [slots[i - 1], slots[i], slots[i + 1]];
    if (a.bar !== b.bar || b.bar !== c.bar || b.t % beat === 0) continue;
    if (b.degree !== a.degree - 1 || c.degree !== a.degree) continue;
    const [na, nb] = [events[i - 1].notes[0], events[i].notes[0]];
    if (na.midi - nb.midi !== 2) continue;
    events[i].notes = [degreeNote(rhTonic, sig, b.degree, nb.alter - sig[nb.letter] + 1)];
    owed--;
  }
  // Level IV onwards promises an accidental: a minor key's own will do.
  if (spec.chromatic && !events.some((e) => e.notes.some((n) => n.alter !== sig[n.letter]))) return null;

  // Thirds and sixths under notes long enough to place them.
  if (spec.doubling) {
    events.forEach((e, i) => {
      if (e.dur < 4 || i === events.length - 1 || !chance(spec.doubling)) return;
      const chord = CHORDS[plan[slots[i].bar]];
      const under = [2, 5].map((d) => e.degree - d).filter((d) => chord.includes(mod7(d)));
      if (under.length && e.notes[0].alter === spell(rhTonic, e.degree, plan[slots[i].bar]).alter) {
        e.notes.unshift(spell(rhTonic, under[0], plan[slots[i].bar]));
      }
    });
  }

  // ── left hand ──────────────────────────────────────────────────────────
  if (!alternating) {
    const style = pick(spec.left.filter((s) => s !== 'waltz' || meterName === '3/4'));
    let lastVoicing = null;
    for (let b = 0; b < BARS; b++) {
      const lowest = Math.min(...bars[b].rh.flatMap((e) => e.notes.map((n) => n.midi)));
      const voicing = voice(plan[b], b, level, lastVoicing, (d) => spell(lhTonic, d, plan[b]), lowest, style === 'wide');
      if (!voicing) return null;
      lastVoicing = voicing;
      const note = (d) => spell(lhTonic, d, plan[b]);
      bars[b].lh = accompany(b === BARS - 1 ? 'final' : style, voicing, { barLen, beat, level, note });
    }
  }

  // ── touches ────────────────────────────────────────────────────────────
  if (spec.rests && chance(0.75)) {
    // Never a bar's first note, never the approach to the end, and never an
    // accidental: it may be the only one on the page.
    const spots = events.filter(
      (e, i) => i > 0 && i < events.length - 2 && e.t > 0 && spec.rests.includes(e.dur) &&
        (e.dur >= 4 ? e.t % 4 === 0 : e.t % beat === beat - 2) &&
        e.notes.length === 1 && e.notes[0].alter === sig[e.notes[0].letter],
    );
    if (spots.length) {
      const e = pick(spots);
      e.rest = true;
      e.notes = [];
    }
  }
  if (chance(spec.staccato)) {
    const bar = pick([1, 2, 5, 6]);
    for (const e of bars[bar].rh) if (!e.rest && (e.dur === 2 || e.dur === 4)) e.staccato = true;
  }
  if (chance(spec.accents)) {
    const e = bars[pick([2, 5, 6])].rh[0];
    if (!e.rest && !e.staccato) e.accent = true;
  }
  const opening = pick(spec.dynamics);
  const dynamics = [{ bar: 0, mark: opening }];
  if (spec.change) dynamics.push({ bar: 4, mark: pick(spec.dynamics.filter((d) => d !== opening)) });

  // Where to put the hands down: the first note each one plays.
  if (level <= 2) {
    for (const hand of ['rh', 'lh']) {
      const first = bars.flatMap((bar) => bar[hand])[0];
      const degree = alternating || hand === 'rh' ? first.degree : first.low;
      first.notes[0].finger = hand === 'rh' ? degree + 1 : 5 - degree;
    }
  }

  const bpm = spec.tempo[meterName] || spec.tempo['*'];
  const mood = pick(MOODS[level <= 2 ? 'slow' : level <= 4 ? 'mid' : 'fast']);
  return {
    kind: 'sight', level, seed, keyId: k.id, fifths: k.fifths, meter, beat, barLen, bars, dynamics,
    tempo: { bpm, dotted: beat === 6, mood },
  };
}

/**
 * A chord for the left hand, as degrees above its tonic, lowest first: the
 * position nearest the last one, so the hand moves as little as it can. It has
 * to stay clear of the right hand.
 */
function voice(name, bar, level, last, note, rhLowest, wide) {
  const chord = CHORDS[name];
  const low = level <= 2 ? 0 : -3;
  const high = level <= 2 ? 4 : 7;
  const options = [];
  for (let bottom = low; bottom <= high; bottom++) {
    if (!chord.includes(mod7(bottom))) continue;
    const tones = [bottom];
    for (let d = bottom + 1; tones.length < 3; d++) if (chord.includes(mod7(d))) tones.push(d);
    if (level > 2 && tones[2] > high) continue;
    const reach = level <= 2 ? bottom : wide ? bottom + 7 : tones[2];
    if (note(reach).midi >= rhLowest) continue;
    let cost = last ? Math.abs(bottom - last[0]) : Math.abs(bottom);
    const root = mod7(bottom) === chord[0];
    // Home should sound like home: the first and last chords stand on their root.
    if ((bar === 0 || bar === BARS - 1) && !root) cost += 20;
    if (last && bottom === last[0]) cost += level <= 2 ? 1.5 : 0;
    options.push({ tones, cost });
  }
  options.sort((a, b) => a.cost - b.cost);
  return options.length ? options[0].tones : null;
}

function accompany(style, tones, { barLen, beat, level, note }) {
  const [a, b, c] = tones;
  const at = (t, dur, degrees) => ({ t, dur, notes: degrees.map(note), low: degrees[0] });
  const run = (dur, pattern) => pattern.map((d, i) => at(i * dur, dur, [d]));
  const beats = barLen / beat;

  if (style === 'final') return [at(0, barLen, level <= 2 ? [a] : level <= 4 ? [a, c] : tones)];
  if (style === 'held') return [at(0, barLen, [a])];
  if (style === 'dyads') {
    if (barLen === 16) return [at(0, 8, [a, c]), at(8, 8, [a, b])];
    if (beat === 6) return [at(0, 6, [a, c]), at(6, 6, [a, b])];
    return [at(0, barLen, [a, c])];
  }
  if (style === 'walking') return run(4, beats === 4 ? [a, b, c, b] : beats === 3 ? [a, b, c] : [a, c]);
  if (style === 'broken') {
    if (beat === 6) return run(2, [a, b, c, a, b, c]);
    return run(2, beats === 4 ? [a, b, c, b, a, b, c, b] : [a, b, c, b, c, b]);
  }
  if (style === 'alberti') {
    if (beat === 6) return run(2, [a, c, b, a, c, b]);
    const figure = [a, c, b, c];
    return run(2, Array.from({ length: beats * 2 }, (_, i) => figure[i % 4]));
  }
  if (style === 'wide') {
    // Root, fifth, tenth-ish: the hand opens to an octave and closes again.
    const top = a + 7;
    if (beat === 6) return run(2, [a, c, top, c, b, c]);
    const figure = [a, c, top, c];
    return run(2, Array.from({ length: beats * 2 }, (_, i) => figure[i % 4]));
  }
  if (style === 'waltz') return [at(0, 4, [a]), at(4, 4, [b, c]), at(8, 4, [b, c])];
  // triads: one to a beat in twos, held otherwise
  if (barLen === 16) return [at(0, 8, tones), at(8, 8, tones)];
  if (beat === 6) return [at(0, 6, tones), at(6, 6, tones)];
  if (barLen === 12) return [at(0, 8, tones), at(8, 4, tones)];
  return [at(0, 4, tones), at(4, 4, tones)];
}
