// plan.js — a piece as things to sound, in seconds. Pure arithmetic.

const LOUD = { p: 0.45, mp: 0.58, mf: 0.72, f: 0.9 };

/**
 * A ritard stretches time: over its bar each beat comes a little later, until
 * the last bar runs at two thirds of the speed. `warp` turns a place in the
 * music into a time (both in sixteenths) and `unwarp` turns it back.
 */
function ritard(piece) {
  if (piece.ritard == null) return { warp: (u) => u, unwarp: (v) => v };
  const { start: s, len } = piece.bars[piece.ritard];
  return {
    warp: (u) => {
      const d = u - s;
      if (d <= 0) return u;
      return d < len ? u + (0.25 * d * d) / len : s + 1.25 * len + 1.5 * (d - len);
    },
    unwarp: (v) => {
      const d = v - s;
      if (d <= 0) return v;
      return d < 1.25 * len ? s + 2 * len * (Math.sqrt(1 + d / len) - 1) : s + len + (d - 1.25 * len) / 1.5;
    },
  };
}

/**
 * @param {object} piece
 * @param {object} o
 * @param {number} o.bpm        beats a minute, of the piece's marked unit
 * @param {number} [o.fromBar]
 * @param {'both'|'rh'|'lh'} [o.hands]  which hands the piano plays
 * @param {boolean} [o.silent]  no piano at all: the student is playing
 * @param {boolean} [o.clicks]  a metronome, with one bar counted in first
 */
export function makePlan(piece, { bpm, fromBar = 0, hands = 'both', silent = false, clicks = false }) {
  const unit = 60 / bpm / (piece.tempo?.unit || 4); // seconds in a sixteenth
  const { warp, unwarp } = ritard(piece);
  const from = piece.bars[fromBar].start;
  const countIn = piece.bars[fromBar].len;
  const lead = clicks ? countIn * unit : 0;
  const secondsAt = (at) => lead + (warp(at) - warp(from)) * unit;

  const notes = [];
  const events = [];
  let loud = LOUD.mf;
  const markAt = (b) => (piece.dynamics || []).find((d) => d.bar === b);
  const held = {}; // the last notes struck by each hand, for a tie to lengthen
  piece.bars.forEach((bar, b) => {
    if (markAt(b)) loud = LOUD[markAt(b).mark];
    if (b < fromBar) return;
    const next = piece.hairpin?.bar === b ? LOUD[markAt(b + 1).mark] : loud;
    for (const hand of ['rh', 'lh']) {
      for (const e of bar[hand]) {
        if (e.rest) continue;
        const at = secondsAt(bar.start + e.t);
        const end = secondsAt(bar.start + e.t + e.dur);
        events.push({ at, end, event: e, hand });
        if (silent || (hands !== 'both' && hands !== hand)) continue;
        // Starting from a bar that opens with a tie, the note is struck anew.
        if (e.tied && held[hand]) {
          for (const n of held[hand]) n.dur = end - n.at;
          continue;
        }
        // A tune over an accompaniment; in a scale the hands are equals.
        const under = piece.kind === 'sight' && bar.rh.length && bar.lh.length && hand !== (piece.melody || 'rh');
        const gain = (loud + ((next - loud) * e.t) / bar.len) * (under ? 0.72 : 1);
        held[hand] = e.notes.map((n) => ({ midi: n.midi, at, dur: (end - at) * (e.staccato ? 0.45 : 0.97), gain }));
        notes.push(...held[hand]);
      }
    }
  });

  const list = [];
  if (clicks) {
    // Count quarters, or eighths in compound time with the two beats leaning.
    const step = piece.beat === 6 ? 2 : 4;
    const strong = (t) => t === 0 || (piece.beat === 6 && t === 6);
    for (let t = 0; t < countIn; t += step) list.push({ at: t * unit, strong: strong(t) });
    for (const bar of piece.bars.slice(fromBar)) {
      for (let t = 0; t < bar.len; t += step) list.push({ at: secondsAt(bar.start + t), strong: strong(t) });
    }
  }
  return {
    notes,
    clicks: list,
    events,
    lead,
    total: piece.total,
    seconds: secondsAt(piece.total) + (silent ? 0 : 0.35),
    /** Sixteenths from the start of the piece; before `from` during the count-in. */
    positionAt: (seconds) => (seconds < lead ? from + (seconds - lead) / unit : unwarp(warp(from) + (seconds - lead) / unit)),
  };
}
