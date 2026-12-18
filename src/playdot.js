// playdot.js — the "show what I'm playing" dot on a scale staff.
//
// The same idea as Note Sprint's helper: a dot in a lane beside the note the
// follower is on, moving up and down with the pitch being played. It turns
// green when it lines up with that written note. It decides nothing.

const NS = 'http://www.w3.org/2000/svg';
const LANE_OFFSET = 15; // right of the note head, clear of the stem and the star
const LANE_INSET = 14;
const DOT_R = 5.2;
const HALO_R = 9.4;
const QUIET_SECONDS = 0.2;
const JUMP = 0.7;
const ON_SEMITONES = 0.3;

const svgEl = (name, attrs = {}) => {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

/**
 * The y for a pitch on a staff: linearly between the two scale notes around it,
 * and extrapolated past either end. `points` is [[midi, y], ...], sorted by midi.
 */
export function pitchY(points, midi) {
  if (!points.length) return null;
  if (points.length === 1) return points[0][1];
  const first = points[0];
  const last = points[points.length - 1];
  if (midi <= first[0]) {
    const next = points[1];
    const slope = (next[1] - first[1]) / (next[0] - first[0]);
    return first[1] + (midi - first[0]) * slope;
  }
  if (midi >= last[0]) {
    const prev = points[points.length - 2];
    const slope = (last[1] - prev[1]) / (last[0] - prev[0]);
    return last[1] + (midi - last[0]) * slope;
  }
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (midi <= b[0]) {
      if (b[0] === a[0]) return a[1];
      return a[1] + ((midi - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
    }
  }
  return last[1];
}

/**
 * @param {SVGSVGElement} svg the scale's staff
 * @param {{midi:number}[]} notes the scale's sequence
 * @param {number} rows how many lines the staff was drawn on (1 or 2)
 */
export function createPlayDot(svg, notes, rows = 1) {
  if (!svg || !notes || !notes.length) return null;
  svg.querySelector('g.staff-play-dot')?.remove();

  const two = rows >= 2 && notes.length >= 12;
  const split = Math.ceil(notes.length / 2);
  const rowOf = (i) => (two && i >= split ? 1 : 0);
  const rowCount = two ? 2 : 1;
  const maps = Array.from({ length: rowCount }, () => new Map());
  for (const head of svg.querySelectorAll('ellipse.staff-head')) {
    const i = Number(head.dataset.i);
    const note = notes[i];
    if (!note) continue;
    const map = maps[rowOf(i)];
    if (!map.has(note.midi)) map.set(note.midi, Number(head.getAttribute('cy')));
  }
  const lines = maps.map((map) => [...map.entries()].sort((a, b) => a[0] - b[0]));

  // renderStaff's line height: 196 on one line, and the second of two lines
  // starts at lineHeight - 22 (see staff.js).
  const vb = svg.viewBox?.baseVal;
  const vbH = vb && vb.height ? vb.height : 196;
  const lineHeight = two ? (vbH + 22) / 2 : vbH;
  const rowTop = (r) => r * (lineHeight - (two ? 22 : 0));

  const lane = svgEl('line', { class: 'play-dot-lane' });
  const marker = svgEl('g', { class: 'play-dot-marker' });
  marker.append(
    svgEl('circle', { class: 'play-dot-halo', r: HALO_R }),
    svgEl('circle', { class: 'play-dot-dot', r: DOT_R }),
  );
  const root = svgEl('g', {
    class: 'staff-play-dot',
    'aria-hidden': 'true',
    'pointer-events': 'none',
  });
  root.style.display = 'none';
  root.append(lane, marker);
  svg.append(root);

  let target = 0;
  let ghost = null;
  let quietSince = null;
  let gone = false;

  function paint() {
    if (gone) return;
    const head = svg.querySelector(`ellipse.staff-head[data-i="${target}"]`);
    if (!head || ghost == null) {
      root.style.display = 'none';
      return;
    }
    const row = rowOf(target);
    const yRaw = pitchY(lines[row], ghost);
    if (yRaw == null) {
      root.style.display = 'none';
      return;
    }
    const top = rowTop(row) + LANE_INSET;
    const bottom = rowTop(row) + lineHeight - 28;
    const y = Math.max(top, Math.min(bottom, yRaw));
    const x = Number(head.getAttribute('cx')) + LANE_OFFSET;
    lane.setAttribute('x1', x.toFixed(2));
    lane.setAttribute('x2', x.toFixed(2));
    lane.setAttribute('y1', top.toFixed(2));
    lane.setAttribute('y2', bottom.toFixed(2));
    marker.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    root.classList.toggle(
      'is-on',
      Math.abs(ghost - notes[target].midi) < ON_SEMITONES,
    );
    root.style.display = '';
  }

  /** Point the lane at a note of the scale (the one the follower is on). */
  function setTarget(index) {
    const i = Math.max(0, Math.min(notes.length - 1, Math.round(index) || 0));
    if (i === target) return;
    target = i;
    paint();
  }

  /**
   * One frame from the microphone. `midi` is the fractional midi being played,
   * or null for a frame with no clear pitch. Smoothed the same way Note Sprint's
   * dot is: a little within a note, hardly at all across a jump to a new one.
   */
  function frame(time, midi) {
    if (gone) return;
    if (midi == null) {
      if (quietSince == null) quietSince = time;
      if (ghost != null && time - quietSince > QUIET_SECONDS) {
        ghost = null;
        paint();
      }
      return;
    }
    quietSince = null;
    const prev = ghost;
    ghost = prev == null || Math.abs(midi - prev) > JUMP ? midi : prev * 0.55 + midi * 0.45;
    paint();
  }

  function hide() {
    ghost = null;
    quietSince = null;
    paint();
  }

  function remove() {
    if (gone) return;
    gone = true;
    root.remove();
  }

  return { setTarget, frame, hide, remove };
}
