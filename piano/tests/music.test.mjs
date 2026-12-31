// node --test piano/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAJORS, MINORS, RESPELLED, isBlackKey, keySignature, staffIndex } from '../src/theory.js';
import { buildScale, fingerFor } from '../src/scales.js';
import { generateSight, SIGHT_LEVELS } from '../src/sight.js';
import { makePlan } from '../src/plan.js';
import { engrave, positionAt } from '../src/engrave.js';

const KEYS = [...MAJORS, ...Object.values(RESPELLED), ...MINORS];
const formsOf = (k) => (k.mode === 'major' ? ['major'] : ['natural', 'harmonic', 'melodic']);
const everyScale = function* () {
  for (const k of KEYS) for (const form of formsOf(k)) for (const motion of ['parallel', 'contrary'])
    for (const octaves of [1, 2, 3, 4]) {
      if (motion === 'contrary' && octaves > 2) continue;
      yield { keyId: k.id, form, motion, octaves };
    }
};

const STEPS = {
  major: [2, 2, 1, 2, 2, 2, 1],
  natural: [2, 1, 2, 2, 1, 2, 2],
  harmonic: [2, 1, 2, 2, 1, 3, 1],
  melodic: [2, 1, 2, 2, 2, 2, 1],
};

test('every scale has the right notes, on the piano, in full bars', () => {
  for (const o of everyScale()) {
    const s = buildScale(o);
    const up = s.lines.rh.slice(0, o.octaves * 7 + 1).map((n) => n.midi);
    up.slice(1).forEach((m, i) => assert.equal(m - up[i], STEPS[o.form][i % 7], JSON.stringify(o)));
    if (o.form === 'melodic') {
      const down = s.lines.rh.slice(o.octaves * 7).map((n) => n.midi).reverse();
      down.slice(1).forEach((m, i) => assert.equal(m - down[i], STEPS.natural[i % 7]));
    }
    for (const hand of ['rh', 'lh']) {
      assert.equal(s.lines[hand].length, o.octaves * 14 + 1);
      for (const n of s.lines[hand]) assert.ok(n.midi >= 21 && n.midi <= 108);
      for (const bar of s.bars) assert.ok(Math.abs(bar[hand].reduce((a, e) => a + e.dur, 0) - 16) < 1e-6);
    }
    s.lines.rh.forEach((n, i) => {
      if (o.motion === 'parallel') assert.equal(n.midi - s.lines.lh[i].midi, 12);
    });
  }
});

test('contrary motion starts and ends on one key and mirrors the direction', () => {
  const s = buildScale({ keyId: 'C', motion: 'contrary', octaves: 2 });
  assert.equal(s.lines.rh[0].midi, s.lines.lh[0].midi);
  assert.equal(s.lines.rh.at(-1).midi, s.lines.lh.at(-1).midi);
  assert.equal(s.lines.rh[14].midi - s.lines.lh[14].midi, 48);
  // two third fingers do not fit on one black key
  const black = buildScale({ keyId: 'Eb', motion: 'contrary', octaves: 2 });
  assert.equal(black.lines.rh[0].midi - black.lines.lh[0].midi, 12);
  const cflat = buildScale({ keyId: 'Cb', motion: 'contrary', octaves: 1 });
  assert.equal(cflat.lines.rh[0].midi, cflat.lines.lh[0].midi);
});

test('fingering a hand can play: no thumb on black, no finger twice, thumb at every turn', () => {
  for (const o of everyScale()) {
    if (o.motion === 'contrary') continue;
    const s = buildScale(o);
    for (const hand of ['rh', 'lh']) {
      const line = s.lines[hand];
      line.forEach((n, i) => {
        const at = `${JSON.stringify(o)} ${hand} note ${i} ${n.name}`;
        assert.ok(n.finger >= 1 && n.finger <= 5, at);
        if (n.finger === 1) assert.ok(!isBlackKey(n.midi), `thumb on black: ${at}`);
        if (!i) return;
        const p = line[i - 1];
        assert.notEqual(n.finger, p.finger, `repeated finger: ${at}`);
        // Rightwards in the right hand (or leftwards in the left) the fingers
        // count up one at a time, or the thumb passes under.
        const outward = (n.midi > p.midi) === (hand === 'rh');
        const [from, to] = outward ? [p, n] : [n, p];
        assert.ok(to.finger === 1 || to.finger - from.finger === 1 || (from.finger === 1 && to.finger > 1), at);
      });
    }
  }
});

test('one-octave major fingerings match the published charts', () => {
  const chart = {
    C: ['12312345', '54321321'], G: ['12312345', '54321321'], D: ['12312345', '54321321'],
    A: ['12312345', '54321321'], E: ['12312345', '54321321'], B: ['12312345', '43214321'],
    'F#': ['23412312', '43213214'], Db: ['23123412', '32143213'], Ab: ['34123123', '32143213'],
    Eb: ['31234123', '32143213'], Bb: ['41231234', '32143213'], F: ['12341234', '54321321'],
  };
  for (const [id, want] of Object.entries(chart)) {
    ['rh', 'lh'].forEach((hand, h) => {
      const got = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => fingerFor(id, hand, d, 1)).join('');
      assert.equal(got, want[h], `${id} ${hand}`);
    });
  }
});

test('three octaves in duplets: same notes, eighths, six full bars', () => {
  const s = buildScale({ keyId: 'D', octaves: 3, rhythm: 'duplet' });
  assert.equal(s.bars.length, 6);
  for (const bar of s.bars) assert.equal(bar.rh.reduce((a, e) => a + e.dur, 0), 16);
  assert.ok(s.bars[0].rh.every((e) => e.dur === 2));
  assert.deepEqual(s.lines, buildScale({ keyId: 'D', octaves: 3 }).lines);
});

// The Manual's table, written out again here so a change to one shows up.
const T = 4 / 3;
const MANUAL = {
  1: { keys: 'C G', meters: '2/4 4/4', durs: [2, 4, 8, 16], rests: [4], leap: 2, marks: 'mf', chord: 1 },
  2: { keys: 'C G F', meters: '2/4 3/4 4/4', durs: [2, 4, 8, 12, 16], rests: [4, 8], leap: 4, marks: 'mf', chord: 1 },
  3: { keys: 'C G F Bb D', meters: '2/4 3/4 4/4', durs: [2, 4, 8, 12, 16], rests: [2, 4, 8], leap: 4, marks: 'p mf f', chord: 3 },
  4: { keys: 'C G F Bb D Eb', meters: '2/4 3/4 4/4 6/8', durs: [2, 4, 8, 12, 16], rests: [2, 4, 8], leap: 4, marks: 'p mp mf f', chord: 2 },
  5: { keys: 'C G F Bb D Eb A', meters: '2/4 3/4 4/4 6/8', durs: [2, 4, 6, 8, 12, 16], rests: [2, 4, 8], leap: 4, marks: 'p mp mf f', chord: 3 },
  6: { keys: 'C G F Bb D Eb A E Ab', meters: '2/4 3/4 4/4 6/8 5/4 7/4', durs: [1, T, 2, 4, 6, 8, 12, 16], rests: [1, 2, 4, 8], leap: 7, marks: 'p mp mf f', chord: 3 },
};
const N = 400;
for (const level of [1, 2, 3, 4, 5, 6]) {
  test(`sight reading level ${level} keeps to the Manual and to two hands`, () => {
    const m = MANUAL[level];
    const seen = { keys: new Set(), meters: new Set(), durs: new Set(), rests: new Set(), marks: new Set(), styles: new Set(), extras: new Set() };
    for (let seed = 0; seed < N; seed++) {
      const p = generateSight({ level, seed });
      const at = `level ${level} seed ${seed}`;
      assert.equal(p.bars.length, 8);
      seen.keys.add(p.keyId);
      seen.styles.add(p.style);
      for (const d of p.dynamics) seen.marks.add(d.mark);
      if (p.slurs.length) seen.extras.add('slur');
      if (p.hairpin) seen.extras.add('hairpin');
      if (p.ritard != null) seen.extras.add('rit');
      if (new Set(p.bars.map((b) => String(b.meter))).size > 1) seen.extras.add('mixed');
      const sig = keySignature(p.fifths);
      const all = [];
      for (const bar of p.bars) {
        seen.meters.add(bar.meter.join('/'));
        for (const hand of ['rh', 'lh']) {
          const total = bar[hand].reduce((a, e) => a + e.dur, 0);
          assert.ok(Math.abs(total - bar.len) < 1e-6 || (level === 1 && total === 0), at);
          for (const e of bar[hand]) {
            (e.rest ? seen.rests : seen.durs).add(e.dur);
            const midi = e.notes.map((n) => n.midi);
            assert.deepEqual(midi, [...midi].sort((x, y) => x - y), at);
            assert.ok(e.notes.length <= m.chord, `chord of ${e.notes.length} ${at}`);
            if (midi.length) assert.ok(midi.at(-1) - midi[0] <= 12, `span ${at}`);
            for (const n of e.notes) assert.ok(n.midi >= 36 && n.midi <= 88, `${n.midi} ${at}`);
            if (e.staccato) seen.extras.add('staccato');
            if (e.ties) seen.extras.add('tie');
            if (e.notes.some((n) => n.alter !== sig[n.letter])) seen.extras.add('accidental');
            for (const n of e.notes) all.push({ hand, from: bar.start + e.t, to: bar.start + e.t + e.dur, n });
          }
        }
        if (level === 1) assert.ok(!bar.rh.length || !bar.lh.length, at);
      }
      const lh = all.filter((x) => x.hand === 'lh');
      for (const a of all) if (a.hand === 'rh') for (const c of lh) {
        if (a.from < c.to - 0.01 && c.from < a.to - 0.01) assert.ok(a.n.midi > c.n.midi, `hands cross ${at}`);
      }
      const tune = p.bars.flatMap((b) => [...b.rh, ...b.lh].filter((e) => e.degree != null && !e.rest));
      p.bars.flatMap((b) => [...b.rh, ...b.lh]).forEach((e, i, list) => {
        if (e.degree != null && list[i + 1]?.degree != null && !e.rest && !list[i + 1].rest)
          assert.ok(Math.abs(list[i + 1].degree - e.degree) <= m.leap, `leap ${at}`);
      });
      assert.equal(((tune.at(-1).degree % 7) + 7) % 7, 0, `home ${at}`);
      // a tie joins the same notes in the same hand
      for (const hand of ['rh', 'lh']) {
        const flow = p.bars.flatMap((b) => b[hand]);
        flow.forEach((e, i) => {
          assert.equal(Boolean(e.ties), Boolean(flow[i + 1]?.tied), at);
          if (e.ties) assert.deepEqual(e.notes.map((n) => n.midi), flow[i + 1].notes.map((n) => n.midi), at);
        });
        if (level <= 2) {
          const idx = flow.flatMap((e) => e.notes.map(staffIndex));
          assert.ok(Math.max(...idx) - Math.min(...idx) <= 4, `five-finger position ${at}`);
        }
      }
      if (seed < 20) assert.deepEqual(generateSight({ level, seed }), p);
    }
    const same = (set, list) => assert.deepEqual([...set].map(String).sort(), list.map(String).sort());
    same(seen.keys, m.keys.split(' '));
    same(seen.meters, m.meters.split(' '));
    same(seen.durs, m.durs);
    same(seen.rests, m.rests);
    same(seen.marks, m.marks.split(' '));
    if (level > 1) same(seen.styles, SIGHT_LEVELS[level].left);
    const extras = { 1: [], 2: [], 3: ['slur'], 4: ['slur', 'tie', 'accidental'], 5: ['slur', 'tie', 'accidental', 'staccato', 'hairpin', 'rit'], 6: ['slur', 'tie', 'accidental', 'staccato', 'hairpin', 'rit', 'mixed'] };
    same(seen.extras, extras[level]);
  });
}

test('playing: the line and the sound agree, ties are one note, a ritard slows', () => {
  for (const level of [1, 2, 3, 4, 5, 6]) for (let seed = 0; seed < 60; seed++) {
    const p = generateSight({ level, seed });
    for (const fromBar of [0, 3, 7]) for (const clicks of [false, true]) {
      const plan = makePlan(p, { bpm: p.tempo.bpm, fromBar, clicks, silent: clicks });
      for (const e of plan.events) {
        const bar = p.bars.find((b) => b.rh.includes(e.event) || b.lh.includes(e.event));
        assert.ok(Math.abs(plan.positionAt(e.at) - (bar.start + e.event.t)) < 1e-6);
        assert.ok(e.end > e.at);
      }
      for (const n of plan.notes) assert.ok(n.dur > 0 && n.gain > 0 && Number.isFinite(n.at));
    }
    const plan = makePlan(p, { bpm: p.tempo.bpm });
    const struck = p.bars.flatMap((b) => [...b.rh, ...b.lh]).filter((e) => !e.tied).flatMap((e) => e.notes).length;
    assert.equal(plan.notes.length, struck);
    const straight = (p.total * 60) / p.tempo.bpm / p.tempo.unit + 0.35;
    assert.equal(plan.seconds > straight + 0.01, p.ritard != null);
  }
});

test('the page: columns run forward, nothing off the edge, at any width', () => {
  const pieces = [...everyScale()].map(buildScale);
  pieces.push(buildScale({ keyId: 'Eb', octaves: 3, rhythm: 'duplet' }));
  for (const level of [1, 2, 3, 4, 5, 6]) for (let seed = 0; seed < 60; seed++) pieces.push(generateSight({ level, seed }));
  for (const p of pieces) for (const width of [390, 700, 1000]) {
    const l = engrave(p, { width });
    assert.ok(!/NaN|undefined|Infinity/.test(l.svg), JSON.stringify([p.keyId, p.level, p.seed]));
    l.columns.forEach((c, i) => {
      assert.ok(c.x > 0 && c.x < l.width);
      const q = l.columns[i - 1];
      if (q) assert.ok(c.at > q.at && (c.system > q.system || c.x - q.x >= 10), `crowded ${p.keyId} ${p.octaves || p.level}`);
    });
    assert.ok(positionAt(l, p.total, p.total).x <= l.width);
  }
});
