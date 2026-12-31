// sight.js — eight bars nobody has seen, for two hands, to the NYSSMA table.
//
// SIGHT_LEVELS is the Manual's "Piano Sight-Reading" page, row by row; each
// level adds to the one before. How the tune is written follows the violin app
// (see docs/sight-reading-melody.md): a bar implies a chord, strong and held
// notes lean towards it, leaps are answered by step the other way, bar 4 pauses
// on the dominant and bar 8 comes home.
//
// Durations are in sixteenths. The same level and seed always give the same page.

import { keySignature, degreeNote, tonicFrom, keyById } from './theory.js';
import { layOut } from './piece.js';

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
const RUN = [1, 1, 1, 1];
const TRIPLET = [T, T, T];

// Rhythms are written for 2, 3 and 4 quarters and for 6/8. 5/4 is a three and a
// two, 7/4 a four and a three, which is how they are counted.
const PARTS = { '2/4': ['2'], '3/4': ['3'], '4/4': ['4'], '6/8': ['6/8'], '5/4': ['3', '2'], '7/4': ['4', '3'] };
const PART_LEN = { 2: 8, 3: 12, 4: 16, '6/8': 12 };

// I: quarter, pair of eighths, half, whole.
const R1 = {
  2: [[4, 4], [2, 2, 4], [4, 2, 2], [8]],
  4: [[4, 4, 4, 4], [8, 4, 4], [4, 4, 8], [2, 2, 4, 8], [4, 2, 2, 4, 4], [8, 8]],
};
// II adds the dotted half.
const R2 = {
  2: R1[2],
  3: [[4, 4, 4], [8, 4], [12], [2, 2, 4, 4], [4, 4, 2, 2]],
  4: [...R1[4], [12, 4]],
};
const R3 = {
  2: [[4, 4], [2, 2, 4], [4, 2, 2], [2, 2, 2, 2]],
  3: [[4, 4, 4], [8, 4], [2, 2, 4, 4], [4, 4, 2, 2], [4, 2, 2, 2, 2]],
  4: [[4, 4, 4, 4], [2, 2, 4, 8], [4, 2, 2, 4, 4], [2, 2, 2, 2, 4, 4], [8, 2, 2, 4], [12, 4]],
};
// IV adds 6/8 but no new note values, so no dotted quarter in it yet.
const R4 = { ...R3, '6/8': [[2, 2, 2, 2, 2, 2], [4, 2, 4, 2], [2, 2, 2, 4, 2], [4, 2, 2, 2, 2]] };
// V adds the dotted quarter and eighth.
const R5 = {
  2: [...R3[2], [6, 2]],
  3: [...R3[3], [6, 2, 4], [6, 2, 2, 2]],
  4: [...R3[4], [6, 2, 4, 4], [6, 2, 8], [4, 4, 6, 2]],
  '6/8': [...R4['6/8'], [6, 2, 2, 2], [2, 2, 2, 6], [6, 4, 2]],
};
// VI adds four sixteenths and the triplet.
const R6 = {
  2: [[...RUN, 4], [4, ...RUN], [...TRIPLET, 4], [2, 2, ...RUN], [6, 2], [4, 4]],
  3: [[...RUN, 4, 4], [4, ...RUN, 4], [...TRIPLET, 4, 4], [6, 2, 4], [2, 2, 4, ...RUN], [4, ...TRIPLET, 4]],
  4: [[...RUN, 4, 8], [4, ...RUN, 2, 2, 4], [...TRIPLET, 4, 8], [6, 2, 4, 4], [2, 2, ...RUN, 4, 4], [4, ...TRIPLET, 8]],
  '6/8': [...R5['6/8'], [...RUN, 2, 6], [6, ...RUN, 2], [2, 2, 2, ...RUN, 2]],
};

const Q = (bpm) => ({ unit: 4, bpm });
export const SIGHT_LEVELS = {
  1: {
    keys: ['C', 'G'],
    meters: ['2/4', '4/4'],
    tempo: Q(60),
    maxStep: 2, // seconds and thirds
    range: [0, 4], // five-finger patterns
    rhythms: R1,
    rests: [4], // and the whole rest, in the hand that waits
    left: null, // each hand separate, no hands together
    dynamics: ['mf'],
  },
  2: {
    keys: ['C', 'G', 'F'],
    meters: ['2/4', '3/4', '4/4'],
    tempo: Q(72),
    maxStep: 4, // fourths and fifths
    range: [0, 4],
    rhythms: R2,
    rests: [4, 8],
    left: ['held', 'pattern'], // hands together, but one hand easier
    dynamics: ['mf'],
  },
  3: {
    keys: ['C', 'G', 'F', 'Bb', 'D'],
    meters: ['2/4', '3/4', '4/4'],
    tempo: Q(80),
    maxStep: 4,
    range: [-1, 7],
    rhythms: R3,
    rests: [4, 8, 2],
    left: ['blocks', 'pattern'], // simple chords: I, IV6/4, V6/5
    simpleChords: true,
    slurs: true,
    dynamics: ['p', 'mf', 'f'],
  },
  4: {
    keys: ['C', 'G', 'F', 'Bb', 'D', 'Eb'],
    meters: ['2/4', '3/4', '4/4', '6/8'],
    tempo: Q(92),
    compound: { unit: 2, bpm: 100 },
    maxStep: 4,
    range: [-2, 8],
    rhythms: R4,
    rests: [4, 8, 2],
    left: ['dyads', 'broken'], // two-note chords in one hand
    pairs: 0.5,
    slurs: true,
    ties: 0.65,
    accidentals: 2, // passing tones
    dynamics: ['p', 'mp', 'mf', 'f'],
  },
  5: {
    keys: ['C', 'G', 'F', 'Bb', 'D', 'Eb', 'A'],
    meters: ['2/4', '3/4', '4/4', '6/8'],
    tempo: Q(92),
    compound: { unit: 6, bpm: 60 },
    maxStep: 4,
    range: [-3, 9],
    rhythms: R5,
    rests: [4, 8, 2],
    left: ['triads', 'waltz', 'broken'], // three-note chords, either hand or both
    pairs: 0.25,
    triads: 0.4,
    slurs: true,
    staccato: 0.6,
    ties: 0.4,
    accidentals: 2,
    dynamics: ['p', 'mp', 'mf', 'f'],
    hairpins: true,
    ritard: 0.5,
  },
  6: {
    keys: ['C', 'G', 'F', 'Bb', 'D', 'Eb', 'A', 'E', 'Ab'],
    meters: ['3/4', '4/4', '6/8', '5/4', '7/4', 'mixed'],
    tempo: Q(92),
    compound: { unit: 6, bpm: 60 },
    maxStep: 7, // to and including an octave
    range: [-4, 11],
    rhythms: R6,
    rests: [4, 8, 2, 1],
    left: ['triads', 'arpeggio', 'seventh', 'counterpoint'],
    pairs: 0.25,
    triads: 0.3,
    slurs: true,
    phrases: true,
    staccato: 0.5,
    ties: 0.4,
    accidentals: 2,
    dynamics: ['p', 'mp', 'mf', 'f'],
    hairpins: true,
    ritard: 0.5,
  },
};

const BARS = 8;
const CHORDS = { I: [0, 2, 4], ii: [1, 3, 5], IV: [3, 5, 0], V: [4, 6, 1], vi: [5, 0, 2] };
// The hand positions the Manual names for level III: I, IV6/4 and V6/5, all
// under one hand without moving it.
const SIMPLE = { I: [0, 2, 4], IV: [0, 3, 5], V: [-1, 3, 4] };
const PLAIN_PLANS = [
  ['I', 'I', 'IV', 'V', 'I', 'IV', 'V', 'I'],
  ['I', 'V', 'I', 'V', 'I', 'IV', 'V', 'I'],
  ['I', 'IV', 'I', 'V', 'I', 'IV', 'V', 'I'],
  ['I', 'IV', 'V', 'V', 'I', 'I', 'V', 'I'],
];
const PLANS = [
  ...PLAIN_PLANS,
  ['I', 'IV', 'I', 'V', 'vi', 'IV', 'V', 'I'],
  ['I', 'I', 'ii', 'V', 'I', 'ii', 'V', 'I'],
  ['I', 'vi', 'IV', 'V', 'I', 'vi', 'V', 'I'],
];
const STEP_WEIGHT = [6, 60, 26, 9, 6, 3, 1, 2];
const MOODS = { 1: ['Andante', 'Cantabile'], 2: ['Andante', 'Andantino'], 3: ['Andantino', 'Con moto'], 4: ['Moderato', 'Con moto'], 5: ['Moderato', 'Grazioso'], 6: ['Moderato', 'Con moto'] };

const mod7 = (d) => ((d % 7) + 7) % 7;
const sum = (list) => list.reduce((a, b) => a + b, 0);

export function generateSight({ level = 1, seed = null } = {}) {
  const base = seed == null ? Math.floor(Math.random() * 1e6) : seed >>> 0;
  // A draw that breaks a rule is thrown away and redrawn from a seed worked out
  // from the first, so the page is still a function of (level, seed).
  // Key, metre and accompaniment are settled before the drawing starts, so the
  // ones that are harder to write for come up as often as the rest.
  const spec = SIGHT_LEVELS[level];
  const rng = rngFrom(base * 13 + level * 104729);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const key = pick(spec.keys);
  const meter = pick(spec.meters);
  const style = spec.left && pick(spec.left.filter((s) => s !== 'waltz' || meter === '3/4'));
  for (let attempt = 0; attempt < 2000; attempt++) {
    const piece = draw(level, base, rngFrom(base * 2003 + attempt + level * 7919), { key, meter, style });
    if (piece) return piece;
  }
  throw new Error(`no passage for level ${level}, seed ${base}`);
}

function draw(level, seed, rng, { key, meter, style }) {
  const spec = SIGHT_LEVELS[level];
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const chance = (p) => rng() < (p || 0);
  /** One of [value, weight]…, by weight. */
  const weighted = (options) => {
    let roll = rng() * sum(options.map((o) => o[1]));
    for (const [v, w] of options) {
      roll -= w;
      if (roll <= 0) return v;
    }
    return options[options.length - 1][0];
  };

  const k = keyById(key);
  const sig = keySignature(k.fifths);
  const lhTonic = tonicFrom(k, 43); // G2 … F♯3
  const rhTonic = { ...lhTonic, octave: lhTonic.octave + 1 };
  const plan = pick(spec.simpleChords ? PLAIN_PLANS : PLANS);

  // ── metre ──────────────────────────────────────────────────────────────
  const mixed = meter === 'mixed';
  const base = mixed ? '4/4' : meter;
  const other = pick(['3/4', '2/4', '5/4']);
  const meters = plan.map((_, b) => (mixed && b % 4 === 2 ? other : base));
  const beat = base === '6/8' ? 6 : 4;
  const parts = meters.map((m) => PARTS[m]);

  // ── rhythm: bar 5 begins the answer the way bar 1 began the question ────
  const rhythm = [];
  for (let b = 0; b < BARS; b++) {
    if (b === BARS - 1) rhythm.push(parts[b].map((p) => PART_LEN[p]));
    else if (b === 4) rhythm.push(rhythm[0]);
    else rhythm.push(parts[b].flatMap((p) => pick(spec.rhythms[p])));
  }
  const slots = [];
  rhythm.forEach((durs, bar) => {
    let t = 0;
    for (const dur of durs) {
      slots.push({ bar, t: Math.round(t * 3) / 3, dur });
      t += dur;
    }
  });
  const last = slots.findIndex((s) => s.bar === BARS - 1);
  // A last bar of 5 or 7 has no single note long enough: the tonic is tied.
  for (let i = last + 1; i < slots.length; i++) slots[i].tied = true;
  if (chance(spec.ties)) {
    const bar = pick([1, 2, 5, 6]);
    slots.find((s) => s.bar === bar && s.t === 0).tied = true;
  }

  // ── melody, in degrees above the tonic ─────────────────────────────────
  const [lowD, highD] = spec.range;
  let prev = null;
  let move = 0;
  let before = null;
  slots.forEach((s, i) => {
    if (s.tied) {
      s.degree = prev;
      return;
    }
    if (i === last) {
      s.degree = Math.round(prev / 7) * 7; // the nearest tonic
      prev = s.degree;
      return;
    }
    const chord = CHORDS[plan[s.bar]];
    const strong = s.t % beat === 0 && (s.t === 0 || s.dur >= beat);
    const options = [];
    for (let d = lowD; d <= highD; d++) {
      const step = prev == null ? 0 : d - prev;
      if (Math.abs(step) > spec.maxStep) continue;
      if (prev == null && !(d >= 0 && d <= 4)) continue;
      let w = prev == null ? 10 : STEP_WEIGHT[Math.abs(step)];
      if (strong) w *= chord.includes(mod7(d)) ? 3 : 0.25;
      if (s.dur < 4 && Math.abs(step) > 2) w *= 0.15; // fast notes run
      if (Math.abs(move) >= 3) w *= Math.sign(step) === -Math.sign(move) && Math.abs(step) <= 2 ? 1 : 0.03;
      else if (move && Math.sign(step) === Math.sign(move)) w *= 1.7;
      if (before === d && step !== 0) w *= 0.3; // A B A
      if (i === last - 1) w *= [1, 6].includes(mod7(d)) ? 6 : 0.4; // re or ti, then home
      options.push([d, w]);
    }
    s.degree = weighted(options);
    before = prev;
    if (prev != null) move = s.degree - prev;
    prev = s.degree;
  });

  // Is it a tune? It must reach home by a small step, travel, and not hammer.
  const line = slots.filter((s) => !s.tied).map((s) => s.degree);
  const home = line[line.length - 1];
  const step = Math.abs(home - line[line.length - 2]);
  if (home < lowD || home > highD || step > 2 || step === 0) return null;
  if (Math.max(...line) - Math.min(...line) < 4) return null;
  for (let i = 2; i < line.length; i++) if (line[i] === line[i - 1] && line[i] === line[i - 2]) return null;

  // ── the melody as notes ────────────────────────────────────────────────
  // At level I the hands take turns, two bars each. At II either hand may have
  // the tune while the other has the easier part.
  const turns = spec.left == null;
  const swapped = level === 2 && chance(0.35);
  const handAt = (bar) => (turns ? (bar % 4 >= 2 ? 'lh' : 'rh') : swapped ? 'lh' : 'rh');
  const tonicOf = (hand) => (hand === 'lh' ? lhTonic : rhTonic);
  const spell = (hand, d, raise = 0) => degreeNote(tonicOf(hand), sig, d, raise);
  const bars = rhythm.map((_, b) => ({ rh: [], lh: [], meter: meters[b].split('/').map(Number) }));
  const events = slots.map((s) => {
    const hand = handAt(s.bar);
    const e = { t: s.t, dur: s.dur, notes: [spell(hand, s.degree)], degree: s.degree };
    bars[s.bar][hand].push(e);
    return e;
  });
  slots.forEach((s, i) => {
    if (!s.tied) return;
    events[i].tied = true;
    events[i - 1].ties = true;
  });
  const plainNote = (e) => !e.rest && !e.tied && !e.ties && !e.altered && e.notes.length === 1;

  // Passing tones: X, X, X+1 with the middle one raised on its way up, or a
  // neighbour X, X−1, X pulled up to a semitone.
  let owed = spec.accidentals || 0;
  for (let i = 1; i < last && owed > 0; i++) {
    const [a, b, c] = [slots[i - 1], slots[i], slots[i + 1]];
    if (b.bar !== a.bar || b.t % beat === 0 || !plainNote(events[i])) continue;
    const passing = b.degree === a.degree && c.degree === a.degree + 1;
    const neighbour = b.degree === a.degree - 1 && c.degree === a.degree;
    if (!passing && !neighbour) continue;
    if (spell('rh', b.degree + 1).midi - spell('rh', b.degree).midi !== 2) continue;
    events[i].notes = [spell('rh', b.degree, 1)];
    events[i].altered = true;
    owed--;
  }
  if (spec.accidentals && !events.some((e) => e.altered)) return null;

  // ── chords in the right hand ───────────────────────────────────────────
  const thick = style === 'dyads' || style === 'counterpoint'; // the other hand has them, or nobody
  if (spec.pairs && !thick) {
    events.forEach((e, i) => {
      if (e.dur < 4 || i >= last || !plainNote(e)) return;
      const chord = CHORDS[plan[slots[i].bar]];
      if (!chord.includes(mod7(e.degree))) return;
      const below = [];
      for (let d = e.degree - 2; d > e.degree - 7; d--) if (chord.includes(mod7(d))) below.unshift(d);
      let add = [];
      if (e.dur >= 6 && chance(spec.triads)) add = below;
      else if (chance(spec.pairs)) add = below.filter((d) => [2, 5].includes(e.degree - d)).slice(-1);
      e.notes = [...add.map((d) => spell('rh', d)), ...e.notes];
    });
  }

  // ── rests, in the tune ─────────────────────────────────────────────────
  if (chance(0.8)) {
    const spots = events.filter((e, i) => {
      if (i === 0 || i >= last - 1 || e.t === 0 || !plainNote(e) || !spec.rests.includes(e.dur)) return false;
      if (e.dur === 1) return e.t % beat === 0;
      if (e.dur === 2) return e.t % beat === beat - 2;
      return e.t % e.dur === 0;
    });
    // Choose the kind first: there are always far more places for a short rest.
    // The one this level has just introduced comes up most.
    const kinds = spec.rests.filter((dur) => spots.some((e) => e.dur === dur));
    if (kinds.length) {
      const newest = kinds[kinds.length - 1];
      const kind = chance(0.4) ? newest : pick(kinds);
      const e = pick(spots.filter((x) => x.dur === kind));
      e.rest = true;
      e.notes = [];
    }
  }

  // ── the other hand ─────────────────────────────────────────────────────
  if (style === 'counterpoint') {
    if (!counterpoint({ bars, parts, plan, beat, note: (d) => spell('lh', d), weighted, pick })) return null;
  } else if (style) {
    const hand = swapped ? 'rh' : 'lh';
    const note = (d) => spell(hand, d);
    let tones = null;
    for (let b = 0; b < BARS; b++) {
      const tune = bars[b][handAt(b)].flatMap((e) => e.notes.map((n) => n.midi));
      const ceiling = hand === 'lh' ? Math.min(...tune) : Infinity;
      tones = spec.simpleChords
        ? SIMPLE[plan[b]]
        : voice(plan[b], b, level, tones, note, ceiling, style);
      if (!tones || (level > 2 && note(tones[tones.length - 1]).midi >= ceiling)) return null;
      let t = 0;
      for (const part of parts[b]) {
        const chosen = b === BARS - 1 ? 'final' : style;
        for (const e of accompany(chosen, tones, PART_LEN[part], beat, level)) {
          bars[b][hand].push({ t: t + e.t, dur: e.dur, notes: e.tones.map(note), low: e.tones[0] });
        }
        t += PART_LEN[part];
      }
    }
    const end = bars[BARS - 1][hand];
    end.slice(1).forEach((e, i) => {
      e.tied = true;
      end[i].ties = true;
    });
  }

  // ── touch and phrasing ─────────────────────────────────────────────────
  if (chance(spec.staccato)) {
    for (const e of bars[pick([1, 2, 5])].rh) if (plainNote(e) && (e.dur === 2 || e.dur === 4)) e.staccato = true;
  }
  const slurs = [];
  if (spec.slurs) {
    for (let b = 0; b < BARS; b += 2) {
      const pair = [bars[b].rh, bars[b + 1].rh];
      for (const stretch of spec.phrases || chance(0.5) ? [pair.flat()] : pair) {
        let run = [];
        const close = () => {
          if (run.filter((e) => !e.tied).length > 1) slurs.push({ hand: 'rh', from: run[0], to: run[run.length - 1] });
          run = [];
        };
        for (const e of stretch) {
          if (e.rest || e.staccato) close();
          else run.push(e);
        }
        close();
      }
    }
  }

  // ── loud and soft, and slowing down ────────────────────────────────────
  const opening = spec.dynamics.length === 1 ? spec.dynamics[0] : pick(spec.dynamics);
  const dynamics = [{ bar: 0, mark: opening }];
  let hairpin = null;
  if (spec.dynamics.length > 1) {
    const second = pick(spec.dynamics.filter((d) => d !== opening));
    dynamics.push({ bar: 4, mark: second });
    const louder = spec.dynamics.indexOf(second) > spec.dynamics.indexOf(opening);
    if (spec.hairpins) hairpin = { bar: 3, louder };
  }

  // Where to put the hands down: the first note each one plays.
  if (level <= 2) {
    for (const hand of ['rh', 'lh']) {
      const first = bars.flatMap((bar) => bar[hand])[0];
      const d = first.degree ?? first.low;
      first.notes[0].finger = hand === 'rh' ? d + 1 : 5 - d;
    }
  }

  return layOut({
    kind: 'sight',
    level,
    seed,
    keyId: k.id,
    fifths: k.fifths,
    meter: bars[0].meter,
    beat,
    bars,
    melody: swapped ? 'lh' : 'rh',
    style,
    dynamics,
    hairpin,
    slurs,
    ritard: chance(spec.ritard) ? BARS - 2 : null,
    tempo: { ...(beat === 6 ? spec.compound : spec.tempo), mood: pick(MOODS[level]) },
  });
}

/**
 * A chord for the accompanying hand, as degrees above its tonic, lowest first:
 * the position nearest the last one, so the hand moves as little as it can, and
 * clear of the tune above it.
 */
function voice(name, bar, level, last, note, ceiling, style) {
  if (style === 'seventh' && name === 'V') return note(3).midi < ceiling ? [-3, -1, 1, 3] : null;
  const chord = CHORDS[name];
  const five = level <= 2;
  const [low, high] = five ? [0, 4] : [-3, 7];
  const options = [];
  for (let bottom = low; bottom <= high; bottom++) {
    if (!chord.includes(mod7(bottom))) continue;
    const tones = [];
    for (let d = bottom; tones.length < 3; d++) if (chord.includes(mod7(d))) tones.push(d);
    if (style === 'arpeggio' || style === 'seventh') tones.push(bottom + 7);
    const inside = five ? tones.filter((d) => d <= high) : tones;
    if (!five && tones[2] > high) continue;
    if (note(inside[inside.length - 1]).midi >= ceiling && !five) continue;
    let cost = last ? Math.abs(bottom - last[0]) : Math.abs(bottom);
    // Home should sound like home: the first and last chords stand on their root.
    if ((bar === 0 || bar === BARS - 1) && mod7(bottom) !== chord[0]) cost += 20;
    if (last && bottom === last[0] && five) cost += 1.5;
    options.push({ tones: inside, cost });
  }
  options.sort((a, b) => a.cost - b.cost);
  return options.length ? options[0].tones : null;
}

/** One chord over one part of a bar: [{ t, dur, tones }]. */
function accompany(style, tones, len, beat, level) {
  const [a, b = a, c = b] = tones;
  const run = (dur, pattern) =>
    Array.from({ length: Math.round(len / dur) }, (_, i) => ({ t: i * dur, dur, tones: [pattern[i % pattern.length]] }));
  const whole = [{ t: 0, dur: len, tones }];
  const compound = beat === 6;
  switch (style) {
    case 'final': // as thick as the level's chords: one note, two at IV, else three
      return [{ t: 0, dur: len, tones: level === 2 ? [a] : level === 4 ? [a, c] : [a, b, c] }];
    case 'held':
      return [{ t: 0, dur: len, tones: [a] }];
    case 'pattern':
      return run(4, tones.length === 3 ? [a, b, c, b] : [a, b]);
    case 'blocks':
      return whole;
    case 'dyads':
      if (len === 16) return [{ t: 0, dur: 8, tones: [a, c] }, { t: 8, dur: 8, tones: [a, b] }];
      return [{ t: 0, dur: len, tones: [a, c] }];
    case 'broken':
      return run(2, compound ? [a, b, c] : [a, c, b, c]);
    case 'arpeggio':
      return run(2, compound ? [a, b, c, a + 7, c, b] : [a, b, c, a + 7]);
    case 'seventh':
      return run(2, compound ? [...tones, tones[2], tones[1]] : tones);
    case 'waltz':
      return [{ t: 0, dur: 4, tones: [a] }, { t: 4, dur: 4, tones: [b, c] }, { t: 8, dur: 4, tones: [b, c] }];
    case 'triads':
      if (compound) return [{ t: 0, dur: 6, tones }, { t: 6, dur: 6, tones }];
      if (len === 12) return whole;
      return Array.from({ length: 2 }, (_, i) => ({ t: (i * len) / 2, dur: len / 2, tones }));
    default:
      throw new Error(`no accompaniment called ${style}`);
  }
}

/** Two-part counterpoint: a second tune under the first, slower and by step. */
function counterpoint({ bars, parts, plan, beat, note, weighted, pick }) {
  const RHYTHMS = { 2: [[8], [4, 4]], 3: [[8, 4], [4, 4, 4]], 4: [[8, 8], [4, 4, 8], [8, 4, 4]], '6/8': [[6, 6]] };
  let prev = null;
  let above = null;
  const line = [];
  for (let b = 0; b < BARS; b++) {
    const end = b === BARS - 1;
    let t = 0;
    for (const dur of parts[b].flatMap((p) => (end ? [PART_LEN[p]] : pick(RHYTHMS[p])))) {
      const over = bars[b].rh.filter((e) => !e.rest && e.t < t + dur - 0.01 && e.t + e.dur > t + 0.01);
      const lowest = Math.min(...over.flatMap((e) => e.notes.map((n) => n.midi)), 200);
      const tune = over[0]?.degree ?? above ?? 0;
      const options = [];
      for (let d = -3; d <= 7; d++) {
        const step = prev == null ? 0 : d - prev;
        if (Math.abs(step) > 4 || note(d).midi >= lowest) continue;
        if ((prev == null || end) && d !== 0 && d !== 7) continue;
        let w = [0.6, 8, 4, 1, 1][Math.abs(step)];
        w *= { 0: 0.6, 2: 4, 5: 4, 4: 1 }[mod7(tune - d)] || 0.08;
        if (t === 0 && CHORDS[plan[b]].includes(mod7(d))) w *= 3;
        if (above != null && step && Math.sign(step) === -Math.sign(tune - above)) w *= 2;
        options.push([d, w]);
      }
      if (!options.length) return false;
      const tied = end && t > 0;
      const d = tied ? prev : weighted(options);
      const e = { t, dur, notes: [note(d)], low: d };
      if (tied) {
        e.tied = true;
        line[line.length - 1].ties = true;
      }
      line.push(e);
      bars[b].lh.push(e);
      prev = d;
      above = tune;
      t += dur;
    }
  }
  return new Set(line.map((e) => e.low)).size >= 4;
}
