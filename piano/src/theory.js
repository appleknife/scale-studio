// theory.js — spelled notes, key signatures and keys. No DOM, no audio.

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEMITONE = [0, 2, 4, 5, 7, 9, 11];
const SHARPS = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
const FLATS = [6, 2, 5, 1, 4, 0, 3]; // B E A D G C F

/** The alteration of each letter C…B under a signature of `fifths`. */
export function keySignature(fifths) {
  const sig = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < Math.abs(fifths); i++) {
    if (fifths > 0) sig[SHARPS[i]] = 1;
    else sig[FLATS[i]] = -1;
  }
  return sig;
}

export function accidentalText(alter) {
  return { '-2': '♭♭', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' }[alter];
}

export function makeNote(letter, alter, octave) {
  return {
    letter,
    alter,
    octave,
    midi: (octave + 1) * 12 + SEMITONE[letter] + alter,
    name: LETTERS[letter] + accidentalText(alter),
  };
}

/** Diatonic position: one step on the staff is 1. C4 is 28. */
export const staffIndex = (n) => n.octave * 7 + n.letter;

export const isBlackKey = (midi) => [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);

/**
 * The note `degree` steps above a tonic (0 = the tonic itself, negative goes
 * below), in the key's own signature. `raise` lifts it by a semitone.
 */
export function degreeNote(tonic, sig, degree, raise = 0) {
  const pos = tonic.letter + degree;
  const letter = ((pos % 7) + 7) % 7;
  return makeNote(letter, sig[letter] + raise, tonic.octave + Math.floor(pos / 7));
}

const key = (id, letter, alter, fifths, mode) => ({
  id,
  letter,
  alter,
  fifths,
  mode,
  name: LETTERS[letter] + accidentalText(alter),
});

// Round the circle of fifths: the order a pianist meets them, because each new
// key adds one black key to the last.
export const MAJORS = [
  key('C', 0, 0, 0, 'major'),
  key('G', 4, 0, 1, 'major'),
  key('D', 1, 0, 2, 'major'),
  key('A', 5, 0, 3, 'major'),
  key('E', 2, 0, 4, 'major'),
  key('B', 6, 0, 5, 'major'),
  key('F#', 3, 1, 6, 'major'),
  key('Db', 1, -1, -5, 'major'),
  key('Ab', 5, -1, -4, 'major'),
  key('Eb', 2, -1, -3, 'major'),
  key('Bb', 6, -1, -2, 'major'),
  key('F', 3, 0, -1, 'major'),
];

// The same keys on the keyboard, spelled the other way.
export const RESPELLED = {
  B: key('Cb', 0, -1, -7, 'major'),
  'F#': key('Gb', 4, -1, -6, 'major'),
  Db: key('C#', 0, 1, 7, 'major'),
};

export const MINORS = [
  key('Am', 5, 0, 0, 'minor'),
  key('Em', 2, 0, 1, 'minor'),
  key('Bm', 6, 0, 2, 'minor'),
  key('F#m', 3, 1, 3, 'minor'),
  key('C#m', 0, 1, 4, 'minor'),
  key('G#m', 4, 1, 5, 'minor'),
  key('Ebm', 2, -1, -6, 'minor'),
  key('Bbm', 6, -1, -5, 'minor'),
  key('Fm', 3, 0, -4, 'minor'),
  key('Cm', 0, 0, -3, 'minor'),
  key('Gm', 4, 0, -2, 'minor'),
  key('Dm', 1, 0, -1, 'minor'),
];

const ALL = [...MAJORS, ...Object.values(RESPELLED), ...MINORS];
export const keyById = (id) => ALL.find((k) => k.id === id);

/** The tonic of `k` at the lowest octave whose pitch is `floor` or above. */
export function tonicFrom(k, floor) {
  for (let octave = 0; octave < 8; octave++) {
    const n = makeNote(k.letter, k.alter, octave);
    if (n.midi >= floor) return n;
  }
  throw new Error('no tonic above ' + floor);
}
