// scales.js — a piano scale as a piece of music: both hands, fingered, barred.
//
// NYSSMA's piano ladder grows the scale and its rhythm together — one octave,
// two in eighths, three in triplets, four in sixteenths. That is also how the
// arithmetic falls: n octaves up and down is 14n notes, so with n notes to the
// beat every one of them is fourteen beats and a held tonic: four bars of 4/4.
// Three octaves may also be played in duplets, which takes six.

import { layOut } from './piece.js';
import { keySignature, degreeNote, tonicFrom, keyById, isBlackKey } from './theory.js';

// Octaves, tempo and count are the Manual's "Piano Scale Requirements" page.
export const LEVELS = {
  1: { octaves: 1, tempo: 60 },
  2: { octaves: 2, tempo: 72 },
  3: { octaves: 3, tempo: 72 },
  5: { octaves: 4, tempo: 92 },
};

// ── Fingering ──────────────────────────────────────────────────────────────
//
// Seven digits, one per degree from the tonic up, for an octave in the *middle*
// of a long scale; then the finger for the very bottom and the very top, which
// differ in most keys because nothing has to be passed under there. A hand
// comes down on the fingers it went up on, melodic minor in F♯ and C♯ apart.
const f = (cycle, bottom, top) => ({ cycle: [...cycle].map(Number), bottom, top });

const RH_WHITE = f('1231234', 1, 5);
const LH_WHITE = f('1432132', 5, 1);
const RH_F = f('1234123', 1, 4);
const LH_B = f('1321432', 4, 1);
const LH_FLATS = f('3214321', 3, 3);
const RH_SHARP_MINOR = f('3412312', 3, 3);
// The raised sixth and seventh put the thumb on E♯ (or B♯) instead.
const RH_SHARP_MELODIC = f('2312341', 2, 3);

const FINGERING = {
  C: [RH_WHITE, LH_WHITE],
  G: [RH_WHITE, LH_WHITE],
  D: [RH_WHITE, LH_WHITE],
  A: [RH_WHITE, LH_WHITE],
  E: [RH_WHITE, LH_WHITE],
  B: [RH_WHITE, LH_B],
  'F#': [f('2341231', 2, 2), f('4321321', 4, 4)],
  Db: [f('2312341', 2, 2), LH_FLATS],
  Ab: [f('3412312', 3, 3), LH_FLATS],
  Eb: [f('3123412', 3, 3), LH_FLATS],
  Bb: [f('4123123', 4, 4), LH_FLATS],
  F: [RH_F, LH_WHITE],
  Am: [RH_WHITE, LH_WHITE],
  Em: [RH_WHITE, LH_WHITE],
  Bm: [RH_WHITE, LH_B],
  'F#m': [RH_SHARP_MINOR, f('4321321', 4, 4)],
  'C#m': [RH_SHARP_MINOR, LH_FLATS],
  'G#m': [RH_SHARP_MINOR, f('3213214', 3, 3)],
  Ebm: [f('3123412', 3, 3), f('2143213', 2, 2)],
  Bbm: [f('4123123', 2, 4), f('2132143', 2, 2)],
  Fm: [RH_F, LH_WHITE],
  Cm: [RH_WHITE, LH_WHITE],
  Gm: [RH_WHITE, LH_WHITE],
  Dm: [RH_WHITE, LH_WHITE],
};
// A respelled key is the same keys under the hand, so the same fingers.
const FINGER_KEY = { Cb: 'B', Gb: 'F#', 'C#': 'Db' };

export function fingerFor(keyId, hand, degree, octaves, { melodicUp = false } = {}) {
  let table = FINGERING[FINGER_KEY[keyId] || keyId][hand === 'rh' ? 0 : 1];
  if (melodicUp && hand === 'rh' && (keyId === 'F#m' || keyId === 'C#m')) table = RH_SHARP_MELODIC;
  if (degree === 0) return table.bottom;
  if (degree === octaves * 7) return table.top;
  return table.cycle[degree % 7];
}

// ── Pitches ────────────────────────────────────────────────────────────────

/** How far the form lifts a degree above the key signature. */
function raised(form, degree, ascending) {
  const d = ((degree % 7) + 7) % 7;
  if (form === 'harmonic') return d === 6 ? 1 : 0;
  if (form === 'melodic' && ascending) return d === 5 || d === 6 ? 1 : 0;
  return 0;
}

/** Up `octaves` and back: one entry per note, bottom tonic first. */
function upAndDown(k, tonic, form, octaves, hand) {
  const sig = keySignature(k.fifths);
  const top = octaves * 7;
  const line = [];
  for (let i = 0; i <= 2 * top; i++) {
    const ascending = i < top;
    const degree = ascending ? i : 2 * top - i;
    line.push({
      ...degreeNote(tonic, sig, degree, raised(form, degree, ascending)),
      finger: fingerFor(k.id, hand, degree, octaves, { melodicUp: form === 'melodic' && ascending }),
    });
  }
  return line;
}

/** Down `octaves` and back up: the left hand of a contrary-motion scale. */
function downAndUp(k, tonic, form, octaves, hand) {
  const low = { ...tonic, octave: tonic.octave - octaves };
  const line = upAndDown(k, low, form, octaves, hand);
  const top = octaves * 7;
  // The way down comes from the second half and the way up from the first, so a
  // melodic minor still rises raised and falls natural.
  return [...line.slice(top), ...line.slice(1, top + 1)];
}

// The lowest pitch the left hand may start from. Short scales sit round the
// middle of the keyboard; long ones have to begin near the bottom.
const LH_FLOOR = { 1: 45, 2: 43, 3: 33, 4: 33 }; // A2, G2, A1, A1
// Contrary motion leaves from the tonic nearest middle C, both thumbs on the one
// key. On a black key the hands would start with a third finger each, which do
// not fit on it, so there they start an octave apart.
const CONTRARY_FLOOR = { white: 57, black: 54 }; // A3, F♯3

/**
 * @param {string} keyId     a key id from theory.js
 * @param {string} form      'major' | 'natural' | 'harmonic' | 'melodic'
 * @param {number} octaves   1–4 (contrary motion stops at 2)
 * @param {string} motion    'parallel' | 'contrary'
 * @param {string} hands     'both' | 'rh' | 'lh'
 * @param {string} rhythm    'triplet' | 'duplet', for three octaves
 */
export function buildScale({ keyId, form = 'major', octaves = 1, motion = 'parallel', hands = 'both', rhythm = 'triplet' }) {
  const k = keyById(keyId);
  const contrary = motion === 'contrary';
  const span = contrary ? Math.min(octaves, 2) : octaves;

  let rh;
  let lh;
  if (contrary) {
    const black = k.alter !== 0 && isBlackKey(tonicFrom(k, 57).midi);
    const start = tonicFrom(k, CONTRARY_FLOOR[black ? 'black' : 'white']);
    rh = upAndDown(k, black ? { ...start, octave: start.octave + 1 } : start, form, span, 'rh');
    lh = downAndUp(k, start, form, span, 'lh');
  } else {
    const low = tonicFrom(k, LH_FLOOR[span]);
    lh = upAndDown(k, low, form, span, 'lh');
    rh = upAndDown(k, { ...low, octave: low.octave + 1 }, form, span, 'rh');
  }

  const perBeat = span === 3 && rhythm === 'duplet' ? 2 : span;
  const step = 4 / perBeat; // sixteenths per note
  const perBar = 4 * perBeat;
  const bars = Array.from({ length: Math.ceil(rh.length / perBar) }, () => ({ rh: [], lh: [] }));
  for (const [hand, line] of [['rh', rh], ['lh', lh]]) {
    if (hands !== 'both' && hands !== hand) continue;
    line.forEach((note, i) => {
      const t = (i % perBar) * step;
      const last = i === line.length - 1; // held to the end of its bar
      bars[Math.floor(i / perBar)][hand].push({ t, dur: last ? 16 - t : step, notes: [note] });
    });
  }

  return layOut({
    kind: 'scale',
    keyId,
    form,
    motion,
    hands,
    octaves: span,
    fifths: k.fifths,
    meter: [4, 4],
    beat: 4,
    bars,
    lines: { rh, lh },
  });
}
