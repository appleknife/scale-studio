// node --test piano/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAJORS, MINORS, RESPELLED, isBlackKey, keySignature, staffIndex } from '../src/theory.js';
import { buildScale, fingerFor } from '../src/scales.js';
import { generateSight, SIGHT_LEVELS } from '../src/sight.js';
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

test('every scale has the right notes, on the piano, in four full bars', () => {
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

const N = 400;
test('sight reading: every level is well formed and two hands can play it', () => {
  for (const level of Object.keys(SIGHT_LEVELS).map(Number)) {
    const seen = new Set();
    for (let seed = 0; seed < N; seed++) {
      const p = generateSight({ level, seed });
      const at = `level ${level} seed ${seed}`;
      assert.equal(p.bars.length, 8);
      seen.add(p.keyId);
      const sig = keySignature(p.fifths);
      const both = [];
      p.bars.forEach((bar, b) => {
        for (const hand of ['rh', 'lh']) {
          const total = bar[hand].reduce((a, e) => a + e.dur, 0);
          assert.ok(Math.abs(total - p.barLen) < 1e-6 || (level === 1 && total === 0), at);
          for (const e of bar[hand]) {
            const midi = e.notes.map((n) => n.midi);
            assert.deepEqual(midi, [...midi].sort((x, y) => x - y), at);
            if (midi.length) assert.ok(midi.at(-1) - midi[0] <= 12, `span ${at}`);
            for (const n of e.notes) assert.ok(n.midi >= 36 && n.midi <= 88, `${n.midi} ${at}`);
            for (const n of e.notes) both.push({ hand, from: b * p.barLen + e.t, to: b * p.barLen + e.t + e.dur, n });
          }
        }
      });
      const rh = both.filter((x) => x.hand === 'rh');
      const lh = both.filter((x) => x.hand === 'lh');
      for (const a of rh) for (const c of lh) {
        if (a.from < c.to - 0.01 && c.from < a.to - 0.01) assert.ok(a.n.midi > c.n.midi, `hands cross ${at}`);
      }
      const last = p.bars[7];
      const tonic = last[level === 1 ? 'lh' : 'rh'][0].notes.at(-1);
      assert.equal(tonic.letter, MAJORS.concat(MINORS).find((k) => k.id === p.keyId).letter, `home ${at}`);
      if (level <= 2) {
        for (const hand of ['rh', 'lh']) {
          const idx = p.bars.flatMap((b) => b[hand]).flatMap((e) => e.notes.map(staffIndex));
          assert.ok(Math.max(...idx) - Math.min(...idx) <= 4, `five-finger position ${at}`);
        }
      }
      if (level === 1) for (const bar of p.bars) assert.ok(!bar.rh.length || !bar.lh.length);
      if (level >= 4) {
        assert.ok(p.bars.some((b) => [...b.rh, ...b.lh].some((e) => e.notes.some((n) => n.alter !== sig[n.letter]))), `accidental ${at}`);
      }
      assert.deepEqual(generateSight({ level, seed }), p);
    }
    assert.equal(seen.size, new Set(SIGHT_LEVELS[level].keys).size, `level ${level} reaches every key`);
  }
});

test('the page: columns run forward, nothing off the edge, at any width', () => {
  const pieces = [...everyScale()].map(buildScale);
  for (const level of [1, 2, 3, 4, 5, 6]) for (let seed = 0; seed < 40; seed++) pieces.push(generateSight({ level, seed }));
  for (const p of pieces) for (const width of [380, 700, 1050]) {
    const l = engrave(p, { width });
    assert.ok(!/NaN|undefined|Infinity/.test(l.svg), JSON.stringify([p.keyId, p.level, p.seed]));
    l.columns.forEach((c, i) => {
      assert.ok(c.x > 0 && c.x < l.width);
      const q = l.columns[i - 1];
      if (q) assert.ok(c.at > q.at && (c.system > q.system || c.x - q.x >= 10), `crowded ${p.keyId} ${p.octaves || p.level}`);
    });
    const total = p.bars.length * p.barLen;
    assert.ok(positionAt(l, total, total).x <= l.width);
  }
});
