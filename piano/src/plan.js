// plan.js — a piece as things to sound, in seconds. Pure arithmetic.

const LOUD = { p: 0.45, mp: 0.58, mf: 0.72, f: 0.9 };

/**
 * @param {object} piece
 * @param {object} o
 * @param {number} o.bpm        beats a minute (a dotted quarter is the beat in 6/8)
 * @param {number} [o.fromBar]
 * @param {'both'|'rh'|'lh'} [o.hands]  which hands the piano plays
 * @param {boolean} [o.silent]  no piano at all: the student is playing
 * @param {boolean} [o.clicks]  a metronome, with one bar counted in first
 */
export function makePlan(piece, { bpm, fromBar = 0, hands = 'both', silent = false, clicks = false }) {
  const unit = 60 / bpm / piece.beat; // seconds in a sixteenth
  const lead = clicks ? piece.barLen * unit : 0;
  const from = fromBar * piece.barLen;
  const total = piece.bars.length * piece.barLen;
  const secondsAt = (at) => lead + (at - from) * unit;

  const notes = [];
  const events = [];
  let loud = LOUD.mf;
  piece.bars.forEach((bar, b) => {
    const mark = (piece.dynamics || []).find((d) => d.bar === b);
    if (mark) loud = LOUD[mark.mark];
    if (b < fromBar) return;
    for (const hand of ['rh', 'lh']) {
      for (const e of bar[hand]) {
        if (e.rest) continue;
        const at = secondsAt(b * piece.barLen + e.t);
        const dur = e.dur * unit;
        events.push({ at, end: at + dur, event: e, hand });
        if (silent || (hands !== 'both' && hands !== hand)) continue;
        // A melody over an accompaniment; in a scale the hands are equals.
        const balance = piece.kind === 'sight' && hand === 'lh' && bar.rh.length ? 0.72 : 1;
        const gain = loud * balance * (e.accent ? 1.25 : 1);
        for (const n of e.notes) notes.push({ midi: n.midi, at, dur: e.staccato ? dur * 0.45 : dur * 0.97, gain });
      }
    }
  });

  const list = [];
  if (clicks) {
    // Count quarters, or eighths in compound time with the two beats leaning.
    const step = piece.beat === 6 ? 2 : 4;
    for (let at = from - piece.barLen; at < total; at += step) {
      const inBar = (((at % piece.barLen) + piece.barLen) % piece.barLen);
      list.push({ at: secondsAt(at), strong: inBar === 0 || (piece.beat === 6 && inBar === 6) });
    }
  }
  return {
    notes,
    clicks: list,
    events,
    lead,
    total,
    seconds: secondsAt(total) + (silent ? 0 : 0.35),
    /** Sixteenths from the start of the piece; negative-going during the count-in. */
    positionAt: (seconds) => from + (seconds - lead) / unit,
  };
}
