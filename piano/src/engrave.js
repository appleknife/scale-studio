// engrave.js — a piece on a grand staff, as an SVG string.
//
// One staff space is 10 units. Each staff is measured from its own top line
// (y = 0) to its bottom line (y = 40); a system is stacked only once everything
// on both staves has been drawn, so the gap between them is as wide as that
// system's ledger lines, stems and fingerings need.
//
// piece = { fifths, meter, beat, barLen, bars: [{ rh: [event], lh: [event] }],
//           dynamics?, tempo?, hands? }
// event = { t, dur, notes: [note], rest?, staccato?, accent? }   (sixteenths)

import { GLYPHS } from './glyphs.js';
import { keySignature, staffIndex } from './theory.js';

const HEAD = 11.8;
const STEM = 35;
const BEAM = 5;
const BEAM_STEP = 7.5;
const TRIPLET = 4 / 3;
const near = (a, b) => Math.abs(a - b) < 0.01;
const r = (n) => Math.round(n * 100) / 100;

// The bottom line of each clef: E4 for the treble, G2 for the bass.
const CLEF = {
  treble: { glyph: 'gClef', line: 30, bottom: 30, sharps: [38, 35, 39, 36, 33, 37, 34], flats: [34, 37, 33, 36, 32, 35, 31] },
  bass: { glyph: 'fClef', line: 10, bottom: 18, sharps: [24, 21, 25, 22, 19, 23, 20], flats: [20, 23, 19, 22, 18, 21, 17] },
};
const ACC = { '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'dblSharp' };

const glyph = (name, x, y, scale = 1) =>
  `<path d="${GLYPHS[name].d}" transform="translate(${r(x)} ${r(y)})${scale === 1 ? '' : ` scale(${scale})`}"/>`;
const line = (x1, y1, x2, y2, w) =>
  `<path d="M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}" stroke="currentColor" stroke-width="${w}" fill="none"/>`;
const text = (x, y, s, cls) => `<text x="${r(x)}" y="${r(y)}" class="${cls}" text-anchor="middle">${s}</text>`;

// ── Preparation ────────────────────────────────────────────────────────────

/** Beats of consecutive beamable notes, and every other event on its own. */
function groupEvents(events, beat) {
  const groups = [];
  let run = null;
  for (const e of events) {
    const beamable = !e.rest && e.dur < 4 && !near(e.dur, 4);
    const b = Math.floor(e.t / beat + 0.001);
    if (beamable && run && run.b === b) run.events.push(e);
    else {
      run = { b: beamable ? b : null, events: [e] };
      groups.push(run);
    }
  }
  return groups.map((g) => g.events);
}

/**
 * Clefs and octave signs. Only a long scale needs them, and which group gets
 * what is decided with some stickiness, so a line turning round near middle C
 * does not flicker between clefs.
 */
function assignClefs(piece, hand) {
  const idx = piece.bars.flatMap((b) => b[hand]).flatMap((e) => e.notes.map(staffIndex));
  const home = hand === 'rh' ? 'treble' : 'bass';
  const wanders = piece.kind === 'scale' && idx.length && (hand === 'rh' ? Math.min(...idx) <= 23 : Math.max(...idx) >= 33);
  const soars = piece.kind === 'scale' && hand === 'rh' && Math.max(...idx) >= 46;
  let clef = home;
  return piece.bars.map((bar, b) =>
    groupEvents(bar[hand], piece.beat).map((events, g, all) => {
      const i = events.flatMap((e) => e.notes.map(staffIndex));
      // The last note stays in the clef it is reached in: no sign for one note.
      const closing = b === piece.bars.length - 1 && g === all.length - 1;
      if (wanders && i.length && !closing) {
        if (hand === 'rh') clef = Math.max(...i) <= 24 ? 'bass' : Math.max(...i) >= 28 ? 'treble' : clef;
        else clef = Math.min(...i) >= 28 ? 'treble' : Math.min(...i) < 27 ? 'bass' : clef;
      }
      return { events, clef, ottava: soars && Math.min(...i) >= 40 };
    }),
  );
}

/** Which accidentals are printed: whatever the bar so far does not already say. */
function markAccidentals(piece, hand, signature) {
  const printed = new Map();
  const lastAlter = [...signature];
  for (const bar of piece.bars) {
    const state = {};
    for (const e of bar[hand]) {
      for (const n of e.notes) {
        const at = staffIndex(n);
        const current = state[at] ?? signature[n.letter];
        // …and a reminder when an earlier bar left this letter altered.
        if (n.alter !== current || (state[at] == null && lastAlter[n.letter] !== n.alter)) printed.set(n, n.alter);
        state[at] = n.alter;
      }
      for (const n of e.notes) lastAlter[n.letter] = n.alter;
    }
  }
  return printed;
}

/** Accidentals of one chord, right to left in as few columns as will fit. */
function accidentalColumns(e, printed) {
  const list = e.notes.filter((n) => printed.has(n)).sort((a, b) => staffIndex(b) - staffIndex(a));
  const columns = [];
  for (const n of list) {
    let c = 0;
    while (columns[c] && Math.abs(columns[c][columns[c].length - 1] - staffIndex(n)) < 6) c++;
    (columns[c] ||= []).push(staffIndex(n));
    n.accColumn = c;
  }
  return columns.length;
}

// ── Drawing one group on one staff ─────────────────────────────────────────

function drawGroup(group, hand, xOf, ctx) {
  const { printed, fingers, ext, ids } = ctx;
  const { events, clef, ottava } = group;
  const bottom = CLEF[clef].bottom + (ottava ? 7 : 0);
  const yOf = (n) => 40 - (staffIndex(n) - bottom) * 5;
  const grow = (y0, y1) => {
    ext.top = Math.min(ext.top, y0);
    ext.bottom = Math.max(ext.bottom, y1);
  };
  const out = [];

  const items = events.map((e) => {
    const ys = e.notes.map(yOf);
    return { e, x: xOf(e.t), hi: Math.min(...ys), lo: Math.max(...ys), ys, parts: [] };
  });

  if (events[0].rest) {
    const { e, x, parts } = items[0];
    const name = near(e.dur, 2) ? 'rest8' : near(e.dur, 1) ? 'rest16' : e.dur >= 16 ? 'restWhole' : e.dur >= 8 ? 'restHalf' : 'restQuarter';
    parts.push(glyph(name, x, name === 'restWhole' ? 10 : 20));
    return `<g class="ev">${parts.join('')}</g>`;
  }

  const hi = Math.min(...items.map((i) => i.hi));
  const lo = Math.max(...items.map((i) => i.lo));
  const up = lo - 20 > 20 - hi;
  const stemX = (i) => i.x + (up ? HEAD - 0.6 : 0.6);

  // Where each stem ends: on its own, an octave long; under a beam, on the beam.
  const beamed = items.length > 1;
  if (beamed) {
    const [a, b] = [items[0], items[items.length - 1]];
    const span = stemX(b) - stemX(a);
    const rise = up ? b.hi - a.hi : b.lo - a.lo;
    const limit = Math.min(10, span * 0.18);
    const slope = Math.max(-limit, Math.min(limit, rise * 0.5)) / span;
    const reach = events.some((e) => e.dur < T_LIMIT) ? 32 : 28;
    // The height at the first stem that leaves every stem long enough, and
    // carries notes on ledger lines back to the middle of the staff.
    const need = items.map((i) => {
      const own = up ? Math.min(i.hi - reach, 20) : Math.max(i.lo + reach, 20);
      return own - slope * (stemX(i) - stemX(a));
    });
    const y0 = up ? Math.min(...need) : Math.max(...need);
    const beamY = (x) => y0 + slope * (x - stemX(a));
    for (const i of items) i.end = beamY(stemX(i));

    const bar = (x1, x2, level) => {
      const off = level * BEAM_STEP * (up ? 1 : -1);
      const t = up ? 0 : -BEAM;
      const [p, q] = [beamY(x1) + off + t, beamY(x2) + off + t];
      return `<path d="M${r(x1)} ${r(p)}L${r(x2)} ${r(q)}V${r(q + BEAM)}L${r(x1)} ${r(p + BEAM)}Z"/>`;
    };
    out.push(bar(stemX(a) - 0.6, stemX(b) + 0.6, 0));
    // The second beam: runs of sixteenths, or a stub beside a dotted eighth.
    for (let i = 0; i < items.length; i++) {
      if (events[i].dur >= T_LIMIT) continue;
      let j = i;
      while (j + 1 < items.length && events[j + 1].dur < T_LIMIT) j++;
      const x = stemX(items[i]);
      if (j > i) out.push(bar(x - 0.6, stemX(items[j]) + 0.6, 1));
      else out.push(i > 0 ? bar(x - 11, x + 0.6, 1) : bar(x - 0.6, x + 11, 1));
      i = j;
    }
    if (near(events[0].dur, TRIPLET) && items.length === 3) {
      const mid = (stemX(a) + stemX(b)) / 2;
      // On the side the fingering is not; with no fingering, on the beam.
      const above = fingers ? hand === 'lh' : up;
      const y = above ? Math.min(up ? beamY(mid) : hi - 5, 0) - 5 : Math.max(up ? lo + 5 : beamY(mid), 40) + 14;
      out.push(text(mid, y, '3', 'tuplet'));
      grow(y - 10, y + 2);
    }
  } else {
    const i = items[0];
    i.end = up ? Math.min(i.hi - STEM, 20) : Math.max(i.lo + STEM, 20);
  }

  for (const i of items) {
    const { e, x, parts } = i;
    const name = e.dur >= 16 ? 'headWhole' : e.dur >= 8 ? 'headHalf' : 'headBlack';
    const dotted = [3, 6, 12].some((d) => near(d, e.dur));
    e.notes.forEach((n, k) => {
      const y = i.ys[k];
      for (let l = -10; l >= y; l -= 10) parts.push(line(x - 4, l, x + HEAD + 4, l, 1.3));
      for (let l = 50; l <= y; l += 10) parts.push(line(x - 4, l, x + HEAD + 4, l, 1.3));
      parts.push(glyph(name, x, y));
      if (printed.has(n)) {
        const acc = ACC[n.alter];
        parts.push(glyph(acc, x - 3 - GLYPHS[acc].w - n.accColumn * 11, y));
        grow(y - 17, y + 14);
      }
      if (dotted) parts.push(`<circle cx="${r(x + HEAD + 5)}" cy="${r(y % 10 === 0 ? y - 5 : y)}" r="2"/>`);
    });
    let top = i.hi - 5;
    let low = i.lo + 5;
    if (e.dur < 16) {
      const sx = stemX(i);
      parts.push(line(sx, up ? i.lo - 1.5 : i.hi + 1.5, sx, i.end, 1.2));
      if (!beamed && e.dur < 4) {
        const flag = (e.dur < T_LIMIT ? 'flag16' : 'flag8') + (up ? 'Up' : 'Down');
        parts.push(glyph(flag, sx - 0.6, i.end));
      }
      if (up) top = i.end;
      else low = i.end;
    }
    // Touches sit by the head, on the side away from the stem.
    if (e.staccato || e.accent) {
      let y = up ? i.lo + 10 : i.hi - 10;
      if (y > 0 && y < 40 && y % 10 === 0) y += up ? 5 : -5;
      if (e.staccato) parts.push(`<circle cx="${r(x + HEAD / 2)}" cy="${r(y)}" r="2.1"/>`);
      if (e.accent) {
        y = up ? Math.max(y, 46) : Math.min(y, -4);
        parts.push(glyph(up ? 'accentBelow' : 'accentAbove', x - 0.9, y));
      }
      if (up) low = Math.max(low, y + (e.accent ? 11 : 3));
      else top = Math.min(top, y - (e.accent ? 11 : 3));
    }
    const finger = fingers && e.notes[0].finger;
    if (finger) {
      const y = hand === 'rh' ? Math.min(top, 0) - 5 : Math.max(low, 40) + 14;
      parts.push(text(x + HEAD / 2, y, finger, 'finger'));
      if (hand === 'rh') top = y - 10;
      else low = y + 2;
    }
    grow(top, low);
    ids.set(e, ids.size);
    out.push(`<g class="ev ${hand}" data-ev="${ids.get(e)}">${parts.join('')}</g>`);
  }
  if (ottava) (ctx.ottavas ||= []).push([items[0].x, items[items.length - 1].x + HEAD]);
  return out.join('');
}
const T_LIMIT = 1.2; // shorter than this has two beams; a triplet eighth has one

// ── The page ───────────────────────────────────────────────────────────────

/**
 * @returns {{ svg, width, height, columns: [{ at, x, system }], systems, ids }}
 *   `columns` is where the music is at each moment (sixteenths from the start),
 *   `ids` maps each event to the data-ev of its drawing.
 */
export function engrave(piece, { width = 1000, fingers = true, label = 'Music' } = {}) {
  const signature = keySignature(piece.fifths);
  const hands = piece.hands && piece.hands !== 'both' ? [piece.hands] : ['rh', 'lh'];
  const LEFT = hands.length === 2 ? 14 : 4;
  const RIGHT = 4;
  const sigCount = Math.abs(piece.fifths);
  const sigWidth = sigCount * 9.5;

  const staves = hands.map((hand) => ({
    hand,
    groups: assignClefs(piece, hand),
    printed: markAccidentals(piece, hand, signature),
  }));

  // ── horizontal: every moment either hand plays is a column ──────────────
  const bars = piece.bars.map((bar, b) => {
    const lefts = new Map();
    for (const s of staves) {
      let clef = b === 0 ? s.groups[0][0]?.clef : s.groups[b - 1][s.groups[b - 1].length - 1]?.clef;
      s.groups[b].forEach((g, gi) => {
        g.change = g.clef !== clef && clef ? g.clef : null;
        clef = g.clef;
        g.events.forEach((e, ei) => {
          let left = accidentalColumns(e, s.printed) * 11.5;
          // A clef change at the head of a bar is drawn before the barline.
          if (g.change && ei === 0 && gi > 0) left += 23;
          lefts.set(e.t, Math.max(lefts.get(e.t) || 0, left));
        });
      });
    }
    if (!lefts.size) lefts.set(0, 0);
    const times = [...lefts.keys()].sort((x, y) => x - y);
    let x = 12 + lefts.get(times[0]);
    const cols = times.map((t, i) => {
      const at = x;
      const next = times[i + 1] ?? piece.barLen;
      const space = 11 + 13 * (next - t) ** 0.6;
      x += Math.max(space, HEAD + 5 + (lefts.get(next) || 0));
      return { t, x: at };
    });
    const leadClef = staves.some((s) => s.groups[b][0]?.change);
    return { cols, natural: x, leadClef };
  });

  const head = (first) => LEFT + 34 + sigWidth + (sigCount ? 6 : 0) + (first ? 24 : 0);
  const systemsFor = (n) => {
    const list = [];
    for (let i = 0; i < bars.length; i += n) list.push(bars.slice(i, i + n).map((_, j) => i + j));
    return list;
  };
  const tail = (sys, j) => (j + 1 < sys.length && bars[sys[j + 1]].leadClef ? 24 : 0);
  const naturalOf = (sys, i) => head(i === 0) + RIGHT + sys.reduce((a, b, j) => a + bars[b].natural + tail(sys, j), 0);
  // As many bars to a line as fit, always the same number on every line. When
  // even one does not fit, the page is drawn wider and so appears smaller.
  let perLine = [4, 2, 1].find((n) => systemsFor(n).every((sys, i) => naturalOf(sys, i) <= width)) || 1;
  let systems = systemsFor(perLine);
  const W = Math.max(width, ...systems.map(naturalOf));

  // ── vertical, one system at a time ──────────────────────────────────────
  const ids = new Map();
  const columns = [];
  const placed = [];
  const page = [];
  let y = 4;
  systems.forEach((sys, si) => {
    const start = head(si === 0);
    const tails = sys.reduce((a, _, j) => a + tail(sys, j), 0);
    const k = (W - RIGHT - start - tails) / sys.reduce((a, b) => a + bars[b].natural, 0);
    let x = start;
    const spots = sys.map((b, j) => {
      const at = { b, x, w: bars[b].natural * k };
      x += at.w + tail(sys, j);
      at.end = x;
      return at;
    });
    const xOf = (spot, t) => {
      const col = bars[spot.b].cols.find((c) => near(c.t, t));
      return spot.x + col.x * k;
    };

    const drawn = staves.map((s) => {
      const ext = { top: 0, bottom: 40 };
      const ctx = { printed: s.printed, fingers, ext, ids };
      const body = [];
      // The clef a line opens with is the one its first notes are written in.
      const opening = s.groups[sys[0]][0]?.clef || (s.hand === 'rh' ? 'treble' : 'bass');
      const c = CLEF[opening];
      body.push(glyph(c.glyph, LEFT + 5, opening === 'treble' ? 30 : 10));
      const where = piece.fifths > 0 ? c.sharps : c.flats;
      for (let i = 0; i < sigCount; i++) {
        body.push(glyph(piece.fifths > 0 ? 'sharp' : 'flat', LEFT + 37 + i * 9.5, 40 - (where[i] - c.bottom) * 5));
      }
      ext.top = opening === 'treble' ? -14 : 0;
      if (opening === 'treble') ext.bottom = 57;
      if (si === 0) {
        const tx = LEFT + 37 + sigWidth + (sigCount ? 5 : 0);
        [10, 30].forEach((ty, i) => {
          const digit = 't' + piece.meter[i];
          body.push(glyph(digit, tx + (19 - GLYPHS[digit].w) / 2, ty));
        });
      }
      for (const spot of spots) {
        const groups = s.groups[spot.b];
        if (!groups.length) {
          body.push(`<g class="ev">${glyph('restWhole', spot.x + spot.w / 2 - 5.6, 10)}</g>`);
          continue;
        }
        groups.forEach((g, gi) => {
          if (g.change && !(gi === 0 && spot === spots[0])) {
            const small = CLEF[g.change];
            const e = g.events[0];
            const acc = accidentalColumns(e, s.printed) * 11.5;
            const cx = gi === 0 ? spot.x - 23 : xOf(spot, e.t) - acc - 24;
            body.push(glyph(small.glyph, cx, g.change === 'treble' ? 30 : 10, 0.72));
          }
          body.push(drawGroup(g, s.hand, (t) => xOf(spot, t), ctx));
        });
      }
      if (ctx.ottavas) {
        const top = ext.top - 8;
        // Neighbouring groups share one bracket.
        const runs = [];
        for (const [a, b] of ctx.ottavas) {
          const last = runs[runs.length - 1];
          const between = last && s.groups.some((gs, bi) => sys.includes(bi) && gs.some((g) => {
            const gx = xOf(spots.find((p) => p.b === bi), g.events[0].t);
            return !g.ottava && gx > last[1] && gx < a;
          }));
          if (last && !between) last[1] = b;
          else runs.push([a, b]);
        }
        for (const [a, b] of runs) {
          body.push(glyph('ottava', a - 4, top, 0.62));
          body.push(`<path d="M${r(a + 22)} ${r(top - 6)}H${r(b + 3)}V${r(top + 3)}" stroke="currentColor" stroke-width="1.1" stroke-dasharray="4 3" fill="none"/>`);
        }
        ext.top = top - 14;
      }
      return { body, ext };
    });

    const marks = (piece.dynamics || []).filter((d) => sys.includes(d.bar));
    const tempoRoom = si === 0 && piece.tempo ? 24 : 0;
    const top0 = y + tempoRoom - drawn[0].ext.top;
    let top1 = null;
    if (drawn[1]) {
      const gap = Math.max(50, drawn[0].ext.bottom - 40 + (marks.length ? 26 : 8) - drawn[1].ext.top);
      top1 = top0 + 40 + gap;
    }
    const tops = drawn[1] ? [top0, top1] : [top0];
    const lastTop = tops[tops.length - 1];

    const g = [];
    // Bars are targets: tap one to start from it.
    for (const s of spots) {
      g.push(
        `<rect class="bar-hit" data-bar="${s.b}" x="${r(s.x)}" y="${r(top0 - 12)}" width="${r(s.end - s.x)}" height="${r(lastTop + 64 - top0)}" rx="6"/>`,
      );
    }
    tops.forEach((t, i) => {
      const lines = [0, 10, 20, 30, 40].map((l) => `M${LEFT} ${r(t + l)}H${W - RIGHT}`).join('');
      g.push(`<path d="${lines}" class="lines"/>`);
      g.push(`<g transform="translate(0 ${r(t)})">${drawn[i].body.join('')}</g>`);
    });
    const barTop = top0;
    const barBottom = lastTop + 40;
    if (drawn[1]) {
      g.push(line(LEFT, barTop, LEFT, barBottom, 1.4));
      const h = barBottom - barTop;
      g.push(`<path d="${GLYPHS.brace.d}" transform="translate(3 ${r(barBottom)}) scale(2.4 ${r(h / 39.88)})"/>`);
    }
    spots.forEach((s) => {
      const final = s.b === bars.length - 1;
      const bx = final ? W - RIGHT - 2 : Math.min(s.end, W - RIGHT - 0.7);
      g.push(line(bx, barTop, bx, barBottom, final ? 4 : 1.4));
      if (final) g.push(line(bx - 7, barTop, bx - 7, barBottom, 1.4));
      for (const c of bars[s.b].cols) {
        columns.push({ at: s.b * piece.barLen + c.t, x: s.x + c.x * k + HEAD / 2, system: si });
      }
    });
    for (const d of marks) {
      const s = spots.find((p) => p.b === d.bar);
      g.push(glyph(d.mark, xOf(s, 0) - 6, top0 + drawn[0].ext.bottom + 17));
    }
    if (tempoRoom) {
      const ty = y + 14;
      const { mood, bpm, dotted } = piece.tempo;
      const nx = LEFT + 22 + mood.length * 8.2;
      g.push(`<text x="${LEFT}" y="${ty}" class="tempo">${mood}</text>`);
      g.push(glyph('headBlack', nx, ty - 3, 0.7) + line(nx + 7.8, ty - 4, nx + 7.8, ty - 25 + 5, 1));
      if (dotted) g.push(`<circle cx="${nx + 12}" cy="${ty - 4}" r="1.4"/>`);
      g.push(`<text x="${nx + 17}" y="${ty}" class="tempo-mark">= ${bpm}</text>`);
    }
    page.push(`<g class="system">${g.join('')}</g>`);
    placed.push({ top: barTop - 8, bottom: barBottom + 8, end: W - RIGHT });
    y = lastTop + drawn[drawn.length - 1].ext.bottom + 26;
  });

  const height = Math.ceil(y - 12);
  return {
    svg:
      `<svg class="score" viewBox="0 0 ${r(W)} ${height}" role="img" aria-label="${label}">` +
      page.join('') +
      `<path class="playhead" d="" hidden></path></svg>`,
    width: W,
    height,
    columns,
    systems: placed,
    ids,
    barsPerLine: perLine,
  };
}

/** Where the line is at `at` sixteenths: between columns, it glides. */
export function positionAt(layout, at, total) {
  const { columns, systems } = layout;
  let i = 0;
  while (i + 1 < columns.length && columns[i + 1].at <= at + 1e-6) i++;
  const a = columns[i];
  const b = columns[i + 1];
  const endX = b && b.system === a.system ? b.x : systems[a.system].end;
  const endAt = b ? b.at : total;
  const p = Math.max(0, Math.min(1, (at - a.at) / (endAt - a.at || 1)));
  return { x: a.x + (endX - a.x) * p, ...systems[a.system], system: a.system };
}
