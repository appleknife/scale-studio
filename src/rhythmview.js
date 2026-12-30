// rhythmview.js — the call-and-response rhythm screen. The rules are rhythm.js;
// this file draws the bar, keeps the clock and listens.
//
// The sounds are made with oscillators and the screen is drawn here; no
// recording is shipped and nothing comes in from outside the repo.
//
// One beat runs through the whole session. Count in; hear the bar; a bar to get
// ready; play it; the verdict is read while the beat goes on, and the next bar
// is heard on the next downbeat. The click never stops and starts again between
// rounds, because a pulse that keeps breaking off cannot be joined.
//
// Coming in is shown three ways at once, all landing on beat one: the count
// falls to 1, the pad fills to its edge and turns green, and the line runs in
// from the left of the first note at the speed it will cross the bar.
//
// Two inputs, one timestamp. The microphone hears the bow catch the string; the
// pad (or Space) is there for a device without a microphone, and for working on
// the rhythm away from the instrument. Both are stamped on the audio clock, so
// the judge never sees two different clocks.

import * as Rhythm from './rhythm.js?v=202612292330';
import { t } from './i18n.js?v=202612292330';
import { flagPath, restGlyph } from './score.js?v=202612292330';

const STRINGS = [
  { id: 'G3', name: 'G', freq: 196 },
  { id: 'D4', name: 'D', freq: 293.66 },
  { id: 'A4', name: 'A', freq: 440 },
  { id: 'E5', name: 'E', freq: 659.25 },
];

const LEAD = 0.35; // a breath after Start
const MIN_COUNT = 3; // beats of warning, at least: one bar, or two in two-beat time
const VERDICT_SECONDS = 3.2; // the beat goes on at least this long after an answer
const PREVIEW_SECONDS = 1.1; // and the next bar is on screen this long before it is heard
const RETRIES = 4;
const ESC = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

const ICON_CHECK =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
const ICON_LOCK =
  '<svg class="rhythm-lock" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';

export function createRhythmView(deps) {
  const root = deps.root;
  let stats = Rhythm.loadStats(deps.profileId());
  let panel = 'ladder'; // 'ladder' | 'play' | 'done' | 'calibrate'
  let stage = Rhythm.stageById(stats.stage);
  let pool = null;
  let session = null;
  let ticket = 0;
  let raf = 0;
  let pollTimer = 0;
  let analyser = null;
  let source = null;
  let listening = false;
  let lastResult = null;
  let doneRun = null;
  let calib = null;

  root.innerHTML = `
    <button class="back-btn" type="button" data-act="back"><span aria-hidden="true">←</span> ${t('rhythm.back')}</button>
    <div class="head-row rhythm-head">
      <div>
        <h2>${t('rhythm.title')}</h2>
        <p class="subtle rhythm-lead">${t('rhythm.lead')}</p>
      </div>
    </div>
    <div class="rhythm-body"></div>`;
  const body = root.querySelector('.rhythm-body');
  body.addEventListener('pointerdown', onPad);

  /* ── Small helpers ───────────────────────────────────────────────────── */

  const save = () => Rhythm.saveStats(deps.profileId(), stats);
  const stageName = (id) => t(`rhythm.stage.${id}`);
  const stageDesc = (id) => t(`rhythm.stage.${id}.desc`);
  const accuracy = () => Rhythm.ACCURACY_BY_ID.get(stats.accuracy) || Rhythm.ACCURACY_BY_ID.get('normal');
  const stringNow = () => STRINGS.find((s) => s.id === stats.string) || STRINGS[1];
  const latency = () => (stats.latency == null ? defaultLatency() : stats.latency / 1000);

  function defaultLatency() {
    const ctx = deps.audio?.()?.ctx;
    return (Number(ctx?.outputLatency) || 0) + (Number(ctx?.baseLatency) || 0);
  }

  function levelsFor(stageId) {
    return stats.levels[stageId] || {};
  }

  function poolFor(stageId, fresh = false) {
    const stageNow = Rhythm.stageById(stageId);
    const savedSeed = stats.pools[stageId];
    const reuseSeed = !fresh && savedSeed != null;
    const seed = reuseSeed ? savedSeed : Math.floor(Math.random() * 2 ** 31);
    stats.pools[stageId] = seed;
    const savedWeak = stats.poolWeak?.[stageId];
    const weak = reuseSeed && savedWeak ? savedWeak : stats.focus ? stats.weak[stageId] || {} : {};
    if (!reuseSeed || !savedWeak) (stats.poolWeak ||= {})[stageId] = { ...weak };
    const built = Rhythm.makePool(stageId, seed, weak);
    const levels = (stats.levels[stageId] = stats.levels[stageId] || {});
    for (const p of built) if (levels[p.sig] == null) levels[p.sig] = 0;
    save();
    return { stage: stageNow, pool: built };
  }

  function ensurePool(stageId, fresh = false) {
    if (pool && !fresh && stage.id === stageId && pool.length) return pool;
    const made = poolFor(stageId, fresh);
    stage = made.stage;
    pool = made.pool;
    return pool;
  }

  /* ── The ladder ──────────────────────────────────────────────────────── */

  function paintLadder() {
    if (stats.stage) stage = Rhythm.stageById(stats.stage);
    ensurePool(stage.id);
    const open = Rhythm.unlockedStages(stats);
    const levels = levelsFor(stage.id);
    const done = Rhythm.stageDone(pool, levels);
    const cleared = new Set(stats.cleared || []);
    const dotsFor = (id) => {
      const lv = levelsFor(id);
      const deck =
        id === stage.id && pool
          ? pool
          : stats.pools[id] != null
            ? Rhythm.makePool(id, stats.pools[id], stats.poolWeak?.[id] || {})
            : [];
      return deck.map((p) => {
        const level = lv[p.sig] || 0;
        return `<span class="rhythm-dot${level >= 2 ? ' is-mastered' : level === 1 ? ' is-half' : level < 0 ? ' is-weak' : ''}"></span>`;
      }).join('');
    };
    const rows = Rhythm.RHYTHM_STAGES.map((s) => {
      const isOpen = open[s.index];
      const isClear = cleared.has(s.id);
      const on = s.id === stage.id;
      const dots = dotsFor(s.id);
      return `<button class="rhythm-stage${on ? ' is-on' : ''}${isClear ? ' is-clear' : ''}${isOpen ? '' : ' is-locked'}" type="button" data-stage="${s.id}" ${isOpen ? '' : 'disabled'}>
        <span class="rhythm-stage-n">${isClear ? ICON_CHECK : s.index + 1}</span>
        <span class="rhythm-stage-text"><b>${stageName(s.id)}</b><span>${stageDesc(s.id)}</span></span>
        <span class="rhythm-stage-side">${isClear ? '' : isOpen ? `<span class="rhythm-dots">${dots}</span>` : ICON_LOCK}</span>
      </button>`;
    }).join('');

    const tempo = Rhythm.tempoFor(stats, stage);
    body.innerHTML = `
      <section class="rhythm-card">
        <div class="rhythm-card-head">
          <span class="rhythm-rung-badge" aria-hidden="true"><b>${stage.index + 1}</b><i>/ ${Rhythm.RHYTHM_STAGES.length}</i></span>
          <div class="rhythm-card-title">
            <span class="rhythm-eyebrow">${t('rhythm.stage.label')} ${stage.index + 1}</span>
            <h3>${stageName(stage.id)}</h3>
          </div>
        </div>
        <p class="rhythm-stage-desc">${stageDesc(stage.id)}</p>
        <div class="rhythm-meter-row">
          <div class="rhythm-stepper" role="group" aria-label="${t('rhythm.tempo', { bpm: tempo })}">
            <button type="button" data-tempo="-4" aria-label="${t('rhythm.slower')}">−</button>
            <span class="rhythm-tempo"><b>${tempo}</b><small>${t('rhythm.bpm')}</small></span>
            <button type="button" data-tempo="4" aria-label="${t('rhythm.faster')}">+</button>
          </div>
          <div class="segmented small rhythm-accuracy" role="group" aria-label="${t('rhythm.accuracy')}">
            ${Rhythm.ACCURACY.map(
              (a) => `<button type="button" data-accuracy="${a.id}" aria-selected="${stats.accuracy === a.id}">${t(`rhythm.acc.${a.id}`)}</button>`,
            ).join('')}
          </div>
        </div>
        <p class="rhythm-note">${t('rhythm.target', { strings: STRINGS.map((s) => s.name).join(' · ') })}</p>
        <div class="chip-row rhythm-strings">
          ${STRINGS.map(
            (s) => `<button class="chip" type="button" data-string="${s.id}" aria-pressed="${stringNow().id === s.id}">${t('rhythm.onString', { s: s.name })}</button>`,
          ).join('')}
        </div>
        <div class="rhythm-progress-row">
          <div class="rhythm-dots rhythm-progress" aria-hidden="true">${dotsFor(stage.id)}</div>
          <p class="rhythm-progress-line">${done ? t('rhythm.stage.done') : t('rhythm.stage.progress', { done: pool.filter((p) => (levels[p.sig] || 0) >= 2).length, n: pool.length })}</p>
        </div>
        <div class="rhythm-actions">
          <button class="primary-btn" type="button" data-act="start">${done ? t('rhythm.start.stretch') : t('rhythm.start')}</button>
          <button class="quiet-btn" type="button" data-act="reroll">${t('rhythm.reroll')}</button>
          <button class="quiet-btn" type="button" data-act="calibrate">${t('rhythm.calibrate')}${stats.latency == null ? '' : ` (${Math.round(stats.latency)} ms)`}</button>
        </div>
      </section>
      <div class="rhythm-ladder" role="list">${rows}</div>
      <label class="switch-row rhythm-focus"><input type="checkbox" data-opt="focus" ${stats.focus ? 'checked' : ''}/>
        <span><b>${t('rhythm.focus')}</b><span class="switch-sub">${t('rhythm.focus.sub')}</span></span></label>
      <label class="switch-row"><input type="checkbox" data-opt="example" ${hearsFirst() ? 'checked' : ''}/>
        <span><b>${t('rhythm.example')}</b><span class="switch-sub">${t('rhythm.example.sub')}</span></span></label>
      <label class="switch-row"><input type="checkbox" data-opt="metronome" ${stats.metronome !== false ? 'checked' : ''}/>
        <span><b>${t('rhythm.metronome')}</b><span class="switch-sub">${t('rhythm.metronome.sub')}</span></span></label>
      <details class="hear-note">
        <summary>${t('rhythm.about.title')}</summary>
        <p>${t('rhythm.about.body')}</p>
      </details>`;
  }

  /* ── The bar ─────────────────────────────────────────────────────────── */

  // The strip is drawn in its own units and scaled as a picture to the lane, so
  // on a tablet everything grows together; on a phone a long exercise scrolls
  // along with the line instead of shrinking past reading.
  const COL = 20; // one sixteenth
  const SIG = 26; // the time signature
  const RUNWAY = 3; // ticks of empty lane before beat one, for the line to run in
  const X0 = 4 + SIG + RUNWAY * COL + 10; // the first note's head
  const HEAD_Y = 74;
  const BEAM_Y = 34;
  const MAX_SCALE = 2.1;
  const MIN_SCALE = 0.68;
  const BAR_GAP = 14; // room for a barline, opened over the sixteenth before it
  let drawnPer = 0; // ticks in a bar of the strip on screen
  let drawnBars = 1;
  const xAt = (ticks) => {
    let x = X0 + ticks * COL;
    for (let bar = 1; bar < drawnBars; bar++) x += BAR_GAP * clamp(ticks - (bar * drawnPer - 1), 0, 1);
    return x;
  };

  /** Where tick `ticks` sits, in pixels from the lane's left edge. Notes sound at
      their heads, and beats stand there too. Measured from where the strip is
      actually drawn, scroll and scaling included. */
  function laneX(ticks) {
    const svgEl = root.querySelector('.rhythm-strip');
    const line = root.querySelector('.rhythm-playhead');
    const host = line?.offsetParent || svgEl?.parentElement;
    if (!svgEl || !host) return xAt(ticks);
    const s = svgEl.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    const drawn = svgEl.viewBox?.baseVal?.width || s.width;
    const scale = drawn ? s.width / drawn : 1;
    return s.left - h.left - host.clientLeft + xAt(ticks) * scale;
  }

  /** On a phone a two-bar exercise is wider than the lane: keep the line in view. */
  function followLine(ticks) {
    const scroll = root.querySelector('.rhythm-scroll');
    if (!scroll || scroll.scrollWidth <= scroll.clientWidth + 2) return;
    const inScroll = laneX(ticks) + scroll.scrollLeft;
    scroll.scrollLeft = Math.max(0, inScroll - scroll.clientWidth * 0.45);
  }

  /** The bar as it is printed: heads, stems, beams, flags, dots, rests, 3s. */
  function strip(pattern) {
    const per = pattern.perBar;
    const { beats, unit } = Rhythm.METERS[pattern.meter];
    const felt = Rhythm.ticksPerBeat(pattern.meter);
    const bars = Math.ceil(Math.max(per, pattern.ticks || per) / per);
    const total = bars * per;
    drawnPer = per;
    drawnBars = bars;
    const width = xAt(total) + 6;
    const height = HIT_Y + 40;
    const ink = 'var(--ink)';
    const f = (n) => Number(n.toFixed(2));
    const parts = [];

    // the line the rhythm sits on, the time signature, and where to run in from
    parts.push(`<line class="rhythm-line" x1="4" y1="${HEAD_Y}" x2="${width - 4}" y2="${HEAD_Y}"/>`);
    const [topNum, lowNum] = pattern.meter.split('/');
    parts.push(`<text class="rhythm-sig" x="15" y="${HEAD_Y - 3}">${topNum}</text><text class="rhythm-sig" x="15" y="${HEAD_Y + 20}">${lowNum}</text>`);
    parts.push(`<rect class="rhythm-runway" x="${4 + SIG}" y="${HEAD_Y - 24}" width="${RUNWAY * COL - 4}" height="48" rx="8"/>`);
    parts.push(`<text class="rhythm-lead" data-lead x="${4 + SIG + (RUNWAY * COL - 4) / 2}" y="${HEAD_Y + 14}"></text>`);

    // Barlines stand just before the next bar's first note, as in print. A beat
    // is only its number and a small tick underneath: a full-height line at every
    // beat looked like a barline, and one bar like two.
    for (let bar = 1; bar < bars; bar++) {
      const x = xAt(bar * per) - 11;
      parts.push(`<line class="rhythm-barline is-mid" x1="${x}" y1="${HEAD_Y - 22}" x2="${x}" y2="${HEAD_Y + 22}"/>`);
    }
    const end = width - 5;
    parts.push(`<line class="rhythm-barline is-mid" x1="${end - 6}" y1="${HEAD_Y - 22}" x2="${end - 6}" y2="${HEAD_Y + 22}"/>`);
    parts.push(`<line class="rhythm-barline" x1="${end}" y1="${HEAD_Y - 22}" x2="${end}" y2="${HEAD_Y + 22}"/>`);

    // The count: every beat, and what is said on each note in between.
    const said = new Map();
    for (const e of pattern.events) if (!e.rest || e.start % felt === 0) said.set(f(e.start), e.rest ? 'is-quiet' : '');
    for (let k = 0; k < bars * beats; k++) if (!said.has(f(k * felt))) said.set(f(k * felt), 'is-quiet');
    for (const [at, cls] of said) {
      const beat = Math.abs(at / felt - Math.round(at / felt)) < 0.01;
      const word = Rhythm.countAt(pattern.meter, at);
      parts.push(`<text class="rhythm-say ${beat ? 'is-beat' : ''} ${cls}" data-say="${at}" x="${f(xAt(at))}" y="${HEAD_Y + 38}">${word}</text>`);
    }

    const beamed = new Map();
    const groups = Rhythm.beamGroups(pattern);
    groups.forEach((group) => group.forEach((e) => beamed.set(e, group)));
    const bows = Rhythm.bowPlan(pattern);
    for (const e of pattern.events) {
      const x = f(xAt(e.start));
      const value = Rhythm.noteValue(e.dur);
      const dot = value.dotted ? `<circle class="rhythm-dotmark" cx="${x + 12.5}" cy="${HEAD_Y - 5}" r="2"/>` : '';
      if (e.rest) {
        // two eighth rests that fill a beat are printed as one quarter rest
        const half = (r) => r && r.rest && r.dur === 2;
        const onBeat = unit === 4 && e.start % 4 === 0;
        if (half(e) && !onBeat && unit === 4 && half(pattern.events.find((r) => r.start === e.start - 2))) continue;
        if (half(e) && onBeat && half(pattern.events.find((r) => r.start === e.start + 2))) {
          parts.push(`<g class="rhythm-rest" data-rest="${e.start}">${restGlyph(x, HEAD_Y, 4, ink)}</g>`);
          continue;
        }
        parts.push(`<g class="rhythm-rest" data-rest="${e.start}">${restGlyph(x, HEAD_Y, value.dotted ? (e.dur * 2) / 3 : e.dur, ink)}${dot}</g>`);
        continue;
      }
      const w = f(Math.max(12, e.dur * COL - 3));
      const stemX = x + 6;
      const tip = value.beams || beamed.has(e) ? BEAM_Y : HEAD_Y - 38;
      let note = `<rect class="rhythm-slot" x="${x - 9}" y="${HEAD_Y - 12}" width="${w}" height="24" rx="8"/>`;
      if (value.stem) note += `<line class="rhythm-stem" x1="${stemX}" y1="${HEAD_Y - 1}" x2="${stemX}" y2="${tip}"/>`;
      note += value.open
        ? `<ellipse class="rhythm-notehead is-open" cx="${x}" cy="${HEAD_Y}" rx="6.1" ry="4.2" transform="rotate(-20 ${x} ${HEAD_Y})"/>`
        : `<ellipse class="rhythm-notehead" cx="${x}" cy="${HEAD_Y}" rx="6.9" ry="5.1" transform="rotate(-20 ${x} ${HEAD_Y})"/>`;
      if (value.beams && !beamed.has(e)) {
        note += `<path class="rhythm-flag" d="${flagPath(stemX, tip, 1)}"/>`;
        if (value.beams === 2) note += `<path class="rhythm-flag" d="${flagPath(stemX, tip, 1, 9)}"/>`;
      }
      parts.push(`<g class="rhythm-note-g" data-at="${e.start}" data-value="${value.open ? (value.stem ? 'half' : 'whole') : ['quarter', 'eighth', 'sixteenth'][value.beams]}${value.dotted ? '-dotted' : ''}${value.triplet ? '-triplet' : ''}">${note}${dot}</g>`);
      const bow = bows.get(e.start);
      if (bow) {
        const bx = x - 5.5;
        parts.push(`<path class="rhythm-bow" d="${bow === 'down' ? `M${bx} 15 V7 H${bx + 11} V15` : `M${bx + 1} 6 L${bx + 5.5} 15 L${bx + 10} 6`}"/>`);
      }
    }
    for (const group of groups) {
      const stem = (e) => f(xAt(e.start) + 6);
      const bar = (x1, x2, y) => parts.push(`<rect class="rhythm-beam" x="${f(x1 - 0.8)}" y="${y}" width="${f(x2 - x1 + 1.6)}" height="5"/>`);
      bar(stem(group[0]), stem(group[group.length - 1]), BEAM_Y - 1);
      // the second beam joins neighbouring sixteenths; one on its own gets a stub
      // that points into its beat
      const sixteenth = (e) => e && Rhythm.noteValue(e.dur).beams === 2;
      group.forEach((e, i) => {
        if (!sixteenth(e)) return;
        if (sixteenth(group[i + 1])) bar(stem(e), stem(group[i + 1]), BEAM_Y + 7);
        else if (!sixteenth(group[i - 1])) bar(i ? stem(e) - 9 : stem(e), i ? stem(e) : stem(e) + 9, BEAM_Y + 7);
      });
      if (Rhythm.noteValue(group[0].dur).triplet) {
        parts.push(`<text class="rhythm-three" x="${f((stem(group[0]) + stem(group[group.length - 1])) / 2)}" y="${BEAM_Y - 5}">3</text>`);
      }
    }
    parts.push(`<text class="rhythm-hits-name" x="4" y="${HIT_Y + 4}">${t('rhythm.hits')}</text>${targets(pattern)}<g data-hits></g>`);
    const size = `min-width:${Math.round(width * MIN_SCALE)}px;max-width:${Math.round(width * MAX_SCALE)}px`;
    return `<svg class="rhythm-strip" viewBox="0 0 ${width} ${height}" style="${size}" role="img" aria-label="${t('rhythm.strip.aria')}, ${pattern.meter}">${parts.join('')}</svg>`;
  }

  /* Where the student came in. Under the count every note has a target, as wide
     as "on time" is; a hit is a pin at the moment it landed, with a bar from the
     middle of the target to show how far off it was. Pins stay until the next bar.
     They are drawn in the strip itself, so they scroll and scale with the notes. */
  const HIT_Y = HEAD_Y + 62;

  function targets(pattern) {
    const starts = pattern.attacks.map((e) => e.start);
    const tol = (accuracy().coeff / 6) * Rhythm.ticksPerBeat(pattern.meter);
    return starts
      .map((at, i) => {
        // close notes share the space between them, as the judging does
        const from = Math.max(at - tol, i ? (starts[i - 1] + at) / 2 + 0.05 : -Infinity);
        const to = Math.min(at + tol, i < starts.length - 1 ? (at + starts[i + 1]) / 2 - 0.05 : Infinity);
        const x = xAt(from);
        return (
          `<rect class="rhythm-target" x="${x.toFixed(1)}" y="${HIT_Y - 11}" width="${(xAt(to) - x).toFixed(1)}" height="22" rx="5"/>` +
          `<line class="rhythm-target-mid" x1="${xAt(at)}" y1="${HIT_Y - 11}" x2="${xAt(at)}" y2="${HIT_Y + 11}"/>`
        );
      })
      .join('');
  }

  function paintHits(features, { final = false, ghost = false } = {}) {
    const host = root.querySelector('[data-hits]');
    if (!host || !session) return;
    const right = xAt(session.pattern.ticks) + 2;
    const shown = features
      .filter((f) => f.onset != null || final)
      .map((f) => ({ ...f, x: f.onset == null ? xAt(f.target) : Math.min(right, xAt(f.onset)) }))
      .sort((a, b) => a.x - b.x);
    const rows = [-Infinity, -Infinity]; // where the last word on each line stands
    host.innerHTML = shown
      .map((f) => {
        const mid = xAt(f.target);
        const x = f.x.toFixed(1);
        let mark = '';
        if (f.status === 'early' || f.status === 'late') {
          mark += `<rect class="rhythm-gap" x="${Math.min(mid, f.x).toFixed(1)}" y="${HIT_Y - 3}" width="${Math.abs(f.x - mid).toFixed(1)}" height="6"/>`;
        }
        mark +=
          f.onset == null
            ? `<circle class="rhythm-hole" cx="${x}" cy="${HIT_Y}" r="6"/>`
            : `<line class="rhythm-pin" x1="${x}" y1="${HIT_Y - 14}" x2="${x}" y2="${HIT_Y + 13}"/><circle class="rhythm-pinhead" cx="${x}" cy="${HIT_Y - 14}" r="4.4"/>`;
        if (f.status !== 'ok') {
          // Words side by side would run together: the next steps down a line, and
          // with no room there either the colour and shape speak alone.
          const row = rows.findIndex((x0) => f.x - x0 >= 42);
          if (row >= 0) rows[row] = f.x;
          if (row >= 0) mark += `<text class="rhythm-hit-word" x="${x}" y="${HIT_Y + 25 + row * 10}">${t(`rhythm.mark.${f.status}`)}</text>`;
        }
        return `<g class="rhythm-hit is-${f.status}" data-hit="${f.onset == null ? '' : f.onset.toFixed(3)}">${mark}</g>`;
      })
      .join('');
    host.classList.toggle('is-ghost', ghost);
  }


  function beatName(meter, ticks) {
    const said = Rhythm.countAt(meter, ticks);
    if (/^\d/.test(said)) return said;
    const { perBar } = Rhythm.METERS[meter];
    return t('rhythm.beat.and', { n: Math.floor((ticks % perBar) / Rhythm.ticksPerBeat(meter) + 1e-6) + 1, p: said ? ` ${said}` : '' });
  }

  /* ── Sound ───────────────────────────────────────────────────────────── */

  function ctxNow() {
    return deps.audio?.()?.ctx?.currentTime ?? 0;
  }

  function tick(when, kind = 'soft', metronome = false, { freq = 0, level = 1 } = {}) {
    const audio = deps.audio?.();
    const ctx = audio?.ctx;
    const out = audio?.out;
    if (!ctx || !out) return null;
    const at = Math.max(ctx.currentTime, when);
    const gain = ctx.createGain();
    const peak = level * (metronome ? (kind === 'accent' ? 0.2 : 0.11) : kind === 'accent' ? 0.24 : kind === 'beat' ? 0.16 : 0.1);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + (metronome ? 0.07 : 0.09));
    gain.connect(out);
    const osc = ctx.createOscillator();
    osc.type = metronome ? 'sine' : 'triangle';
    osc.frequency.value = freq || (metronome ? (kind === 'accent' ? 1550 : 1120) : kind === 'accent' ? 880 : kind === 'beat' ? 640 : 510);
    osc.connect(gain);
    osc.start(at);
    osc.stop(at + 0.1);
    const nodes = session?.nodes || calib?.nodes;
    nodes?.push(osc);
    if (!metronome) {
      const noise = ctx.createBufferSource();
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.03));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      const ng = ctx.createGain();
      ng.gain.value = kind === 'accent' ? 0.16 : 0.1;
      noise.buffer = buf;
      noise.connect(ng).connect(gain);
      noise.start(at);
      nodes?.push(noise);
    }
    return osc;
  }

  function patternKind(event) {
    const per = session.pattern.perBar;
    const at = event.start % per;
    const felt = Rhythm.ticksPerBeat(session.meter);
    if (at === 0 || (per === 16 && at === 8)) return 'accent';
    if (at % felt === 0) return 'beat';
    return 'soft';
  }

  /* ── Microphone ──────────────────────────────────────────────────────── */

  let voicedAt = 0;
  let lastBlock = 0;

  function ensureAnalyser() {
    if (analyser || !deps.getMic) return;
    const mic = deps.getMic();
    const ctx = mic?.ctx;
    if (!ctx || !mic.stream) return;
    source = ctx.createMediaStreamSource(mic.stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    let y = [0, 0, 0];
    let px = [0, 0, 0];
    let prevHi = 0;
    let pending = null;
    let lastPoll = 0;
    const recent = [];
    const a = 1 / (1 + (2 * Math.PI * 6000) / ctx.sampleRate);
    lastBlock = 0;
    clockGaps.length = 0;
    pollTimer = setInterval(() => {
      if (!session || !listening) return;
      const now = ctx.currentTime;
      // Only the samples that arrived since the last look. The analyser hands
      // back its whole window every time, and filtering that window again on
      // each poll ran the filter across a jump back in time: a spike every
      // 5 ms, which a held note turned into a stream of phantom bow changes.
      const fresh = Math.min(buf.length, Math.round((now - lastPoll) * ctx.sampleRate));
      if (lastPoll && fresh <= 0) return;
      const n = lastPoll ? fresh : 256;
      lastPoll = now;
      noteClock(now);
      analyser.getFloatTimeDomainData(buf);
      const from = buf.length - n;
      let rms = 0;
      let hi = 0;
      for (let i = from; i < buf.length; i++) {
        let x = buf[i];
        for (let p = 0; p < 3; p++) {
          y[p] = a * (y[p] + x - px[p]);
          px[p] = x;
          x = y[p];
        }
        rms += buf[i] * buf[i];
        hi += x * x;
      }
      rms = Math.sqrt(rms / n);
      hi = Math.sqrt(hi / n);
      recent.push(hi);
      if (recent.length > 120) recent.shift();
      const sorted = [...recent].sort((m, k) => m - k);
      const floor = sorted[sorted.length >> 1] || 1e-9;
      const flux = Math.max(0, hi - prevHi) / (floor + 1e-9);
      prevHi = hi;
      const micNow = deps.getMic();
      const gate = Math.max(0.008, (micNow?.floor || 0.0012) * 7);
      // The answer window, on the speaker's clock, moved by the delay between a
      // click leaving and the student's note reaching the microphone.
      const heard = toPlayer(now);
      const late = latency();
      const beatSec = session.secTick * Rhythm.ticksPerBeat(session.meter);
      const early = Math.max(0.08, (accuracy().coeff / 6) * beatSec) + 0.03;
      const inAnswer = heard > session.answerAt + late - early && heard < session.answerEnd + late + 0.12;
      if (inAnswer && rms > gate && flux > 1.5 && now - lastBlock > 0.065) {
        lastBlock = now;
        pending = { at: now, time: now - n / ctx.sampleRate / 2 };
      }
      // A bow change is a broadband transient, so wait for the pitched frame
      // that follows it before calling it playing. That keeps the click track
      // (also a transient, but not a note) out of the answer.
      if (pending) {
        if (voicedAt >= pending.time - 0.06) {
          addOnset(toPlayer(pending.time));
          pending = null;
        } else if (now - pending.at > 0.16) {
          pending = null;
        }
      }
    }, 5);
  }

  /* The microphone and the speaker are two audio contexts with two clocks that
     started at different moments. Everything the exercise schedules is on the
     speaker's; what the microphone hears is moved onto it here, by the median
     gap between the two clocks read side by side. */
  const clockGaps = [];
  function noteClock(micNow) {
    const play = deps.audio?.()?.ctx;
    if (!play) return;
    clockGaps.push(play.currentTime - micNow);
    if (clockGaps.length > 61) clockGaps.shift();
  }
  function toPlayer(micTime) {
    if (!clockGaps.length) return micTime;
    const sorted = [...clockGaps].sort((m, k) => m - k);
    return micTime + sorted[sorted.length >> 1];
  }

  function stopAnalyser() {
    clearInterval(pollTimer);
    pollTimer = 0;
    try {
      source?.disconnect();
    } catch {
      /* already gone */
    }
    source = null;
    analyser = null;
  }

  function stopNodes(nodes) {
    for (const node of nodes || []) {
      try {
        node.stop();
      } catch {
        /* not started, or done */
      }
    }
  }

  function stopCalib() {
    if (!calib) return;
    clearTimeout(calib.timer);
    cancelAnimationFrame(calib.raf || 0);
    stopNodes(calib.nodes);
    calib = null;
  }

  /* ── Play ────────────────────────────────────────────────────────────── */

  function start(fresh = false) {
    if (listening) stopSession();
    const mine = (ticket += 1);
    panel = 'play';
    stage = Rhythm.stageById(stats.stage);
    if (fresh || (pool && Rhythm.stageDone(pool, levelsFor(stage.id)))) {
      stats.levels[stage.id] = {};
      fresh = true;
    }
    pool = ensurePool(stage.id, fresh);
    const levels = levelsFor(stage.id);
    const last = session?.lastSig || null;
    const pattern = Rhythm.chooseNext(pool, levels, last);
    const bpm = Rhythm.tempoFor(stats, stage);
    session = {
      pattern,
      bpm,
      meter: pattern.meter,
      secTick: 60 / bpm / Rhythm.ticksPerBeat(pattern.meter),
      phase: 'wait',
      onsets: [],
      nodes: [],
      retries: {},
      lastSig: pattern.sig,
      streak: 0,
      failStreak: 0,
      answers: 0,
      passes: 0,
      judged: false,
      tapped: false,
    };
    listening = true;
    paintPlay();
    begin(mine);
  }

  async function begin(mine) {
    const audio = deps.audio?.();
    if (audio?.ctx?.state === 'suspended') audio.ctx.resume().catch(() => {});
    let mic = null;
    if (stats.input !== 'tap') {
      // An iPad whose audio system has got stuck can leave the request for the
      // microphone unanswered for ever: the round sat at "Count in…" with no
      // clicks and no word why. Five seconds, then on with the tap pad for this
      // round, saying so.
      let timer = 0;
      const slow = new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error('mic-timeout'), { name: 'MicTimeout' })), 5000);
      });
      try {
        mic = await Promise.race([deps.openMic(), slow]);
      } catch (err) {
        if (mine !== ticket) return;
        if (err?.name === 'MicTimeout') showHint(t('rhythm.hint.micSlow'));
        else if (err?.name !== 'Superseded') {
          stats.input = 'tap';
          save();
          paintInputCopy();
          showHint(deps.micError(err));
        }
      } finally {
        clearTimeout(timer);
      }
    }
    if (mine !== ticket || !session) return;
    cancelAnimationFrame(raf);
    ensureAnalyser();
    const ctx = audio?.ctx;
    if (!ctx) return;
    const { beats, perBar } = Rhythm.METERS[session.meter];
    const beatSec = session.secTick * Rhythm.ticksPerBeat(session.meter);
    const barSec = session.secTick * perBar;
    const countBars = Math.ceil(MIN_COUNT / beats);
    // Straight on from the last round, on its next downbeat; a new time signature
    // is counted in first. With no beat to join (the start, a tempo change, a
    // round that came too late), count in from here.
    const flow = session.flow && session.flow.nextAt > ctx.currentTime + 0.15 ? session.flow : null;
    session.flowing = Boolean(flow);
    // Without the example the bar is read, not copied: the countdown to the
    // answer does the counting in, and nothing else comes before it.
    const example = hearsFirst();
    session.countBeats = !example || (flow && flow.meter === session.meter) ? 0 : countBars * beats;
    const t0 = flow ? flow.nextAt : ctx.currentTime + LEAD;
    session.t0 = t0;
    session.exampleAt = t0 + session.countBeats * beatSec;
    session.readyAt = session.exampleAt + (example ? session.pattern.ticks * session.secTick : 0);
    session.readyBeats = countBars * beats;
    session.answerAt = session.readyAt + session.readyBeats * beatSec;
    session.answerEnd = session.answerAt + session.pattern.ticks * session.secTick;
    // the last note reaches the microphone a speaker-delay after it is due
    session.judgeAt = session.answerEnd + latency() + 0.2;
    session.beatShown = undefined;
    session.litShown = undefined;

    for (let b = 0; b < session.countBeats; b++) tick(t0 + b * beatSec, b % beats === 0 ? 'accent' : 'beat', true, { level: 2 });
    // the pulse, quietly, under the bar you hear
    for (let k = 0; example && k * beatSec < session.pattern.ticks * session.secTick - 1e-6; k++) {
      tick(session.exampleAt + k * beatSec, 'beat', true, { level: 0.9 });
    }
    // Getting ready: the clicks climb, so the ear hears beat one coming too.
    for (let b = 0; b < session.readyBeats; b++) {
      const left = session.readyBeats - b; // 3, 2, 1
      tick(session.readyAt + b * beatSec, 'accent', true, { freq: left <= 3 ? [1760, 1480, 1245][left - 1] : 1120, level: left <= 3 ? 2.3 : 1.4 });
    }
    // Under the bow the click stays quiet: loud ones make an iPad turn its own
    // microphone down. With the pad there is nothing to drown.
    const under = stats.input === 'tap' ? 1.8 : 0.8;
    if (stats.metronome !== false) {
      for (let k = 0; k * beatSec < session.pattern.ticks * session.secTick - 1e-6; k++) {
        tick(session.answerAt + k * beatSec, k % beats === 0 ? 'accent' : 'beat', true, { level: under });
      }
    }
    // The beat goes on while the verdict is read, for whole bars.
    const restBars = Math.max(1, Math.ceil((VERDICT_SECONDS - 0.01) / barSec));
    session.flow = { nextAt: session.answerEnd + restBars * barSec, meter: session.meter };
    for (let b = 0; b < restBars * beats; b++) tick(session.answerEnd + b * beatSec, b % beats === 0 ? 'accent' : 'beat', true, { level: 0.8 });
    for (const event of session.pattern.events) {
      if (!example || event.rest) continue;
      tick(session.exampleAt + event.start * session.secTick, patternKind(event), false, { level: 2 });
    }
    session.phase = 'wait';
    session.clockSeen = { at: ctx.currentTime, wall: performance.now(), warned: false };
    raf = requestAnimationFrame(frameTick);
    if (barSec < 0.4) showHint(t('rhythm.hint.slow'));
  }

  function frameTick() {
    if (!session || !listening) return;
    const ctx = deps.audio?.()?.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    // The sound's clock should be moving. If it has stood still for two seconds
    // the iPad's audio is stuck (it happens; only closing the app fully, or a
    // restart, frees it): say so instead of sitting silently at "Count in…".
    const seen = session.clockSeen;
    if (seen && !seen.warned) {
      if (now !== seen.at) {
        seen.at = now;
        seen.wall = performance.now();
      } else if (performance.now() - seen.wall > 2000) {
        seen.warned = true;
        ctx.resume?.().catch(() => {});
        showHint(t('rhythm.hint.stuck'));
      }
    }
    // What is on screen is lined up with what is heard, not with what has only
    // just been handed to the speaker (a wireless one can be a quarter second on).
    const seenAt = now - screenLag();
    const phase =
      seenAt < session.t0 && session.flowing
        ? 'rest'
        : seenAt < session.exampleAt
        ? 'countin'
        : seenAt < session.readyAt
          ? 'example'
          : seenAt < session.answerAt
            ? 'ready'
            : seenAt < session.answerEnd
              ? 'answer'
              : 'verdict';
    if (phase !== session.phase) {
      session.phase = phase;
      root.querySelectorAll('.rhythm-lane, .rhythm-pad, .rhythm-cue').forEach((el) => el.setAttribute('data-phase', phase));
      if (!session.judged) setStatus(phaseText(phase), `is-${phase}`);
      paintPadText();
      // the last try stays to be read until this one starts
      if (phase === 'answer' && !session.onsets.length) paintHits([]);
    }
    paintPulse(seenAt);
    const stripEl = root.querySelector('.rhythm-strip');
    const line = root.querySelector('.rhythm-playhead');
    if (line && stripEl) {
      const mineNow = session.readyAt === session.exampleAt || session.phase === 'ready' || session.phase === 'answer' || session.phase === 'verdict';
      const ticks = (seenAt - (mineNow ? session.answerAt : session.exampleAt)) / session.secTick;
      // It runs in from the left at the speed it will cross the bar, and passes
      // each head just as that note sounds.
      const shown = clamp(ticks, -RUNWAY, session.pattern.ticks + 0.5);
      if (ticks > -RUNWAY - 1 && phase !== 'verdict') followLine(shown);
      line.style.left = `${laneX(shown).toFixed(1)}px`;
      line.classList.toggle('is-in', ticks >= -RUNWAY && ticks <= session.pattern.ticks + 0.5);
    }
    if (!session.judged && now >= session.judgeAt) {
      finishAnswer(); // and the beat lights run on through the verdict
    }
    raf = requestAnimationFrame(frameTick);
  }

  const screenLag = () => clamp(defaultLatency(), 0, 0.35);

  /** Is each bar played to the student before they answer it? */
  function hearsFirst() {
    return stats.example !== false;
  }

  function phaseText(phase) {
    if (phase !== 'rest') return t(`rhythm.phase.${phase}`);
    return t(`rhythm.phase.${session.again ? 'same' : 'rest'}${hearsFirst() ? '' : '.read'}`);
  }

  function setStatus(text, cls) {
    const status = root.querySelector('[data-status]');
    if (!status) return;
    status.textContent = text;
    status.className = `rhythm-status ${cls}`;
  }

  /** The pad says what to do with it right now. */
  function paintPadText() {
    const label = root.querySelector('[data-pad-label]');
    if (!label || !session) return;
    const tap = stats.input === 'tap';
    const phase = session.phase;
    const key = phase === 'answer' ? (tap ? 'now' : 'nowPlay') : phase === 'ready' ? 'ready' : phase === 'verdict' ? 'done' : hearsFirst() ? 'listen' : 'read';
    const { events, attacks, meter } = session.pattern;
    const late = events[0].rest && (phase === 'ready' || phase === 'answer') && attacks[0];
    // a bar that opens with a rest says where its first note is instead
    label.textContent = late ? t('rhythm.pad.firstOn', { beat: beatName(meter, attacks[0].start) }) : t(`rhythm.pad.${key}`);
  }

  /** The beat lights, the count, the pad filling up, and the note that is sounding. */
  function paintPulse(now) {
    const { beats } = Rhythm.METERS[session.meter];
    const tpb = Rhythm.ticksPerBeat(session.meter);
    const phase = session.phase;
    const from =
      phase === 'rest' || phase === 'countin' ? session.t0 : phase === 'example' ? session.exampleAt : phase === 'ready' ? session.readyAt : phase === 'answer' ? session.answerAt : session.answerEnd;
    const ticks = (now - from) / session.secTick;
    // counted from the phase's own downbeat; before it (a rest) the count is negative
    const beatNo = Math.floor(ticks / tpb + 1e-6);
    const beat = phase === 'countin' && beatNo < 0 ? -1 : ((beatNo % beats) + beats) % beats;
    if (phase === 'ready') {
      const pad = root.querySelector('.rhythm-pad');
      pad?.style.setProperty('--fill', clamp((now - session.readyAt) / (session.answerAt - session.readyAt), 0, 1).toFixed(3));
    }
    const key = `${phase}${beatNo}`;
    if (key !== session.beatShown) {
      session.beatShown = key;
      root.querySelectorAll('[data-beats] i').forEach((el, i) => {
        el.classList.toggle('is-on', i === beat);
        el.classList.toggle('is-down', i === beat && i === 0);
      });
      // Counting in: up. Getting ready: down to your turn, and "Go!" on beat one.
      let text = '';
      if (phase === 'countin' && beat >= 0) text = String(beat + 1);
      else if (phase === 'ready' && beatNo >= 0) text = String(Math.max(1, session.readyBeats - beatNo));
      else if (phase === 'answer' && beatNo === 0) text = t(session.pattern.events[0].rest ? 'rhythm.go.rest' : 'rhythm.go');
      root.querySelectorAll('[data-count], [data-lead]').forEach((el) => {
        el.textContent = text;
        el.classList.toggle('is-go', phase === 'answer');
        el.classList.toggle('is-ready', phase === 'ready');
        el.classList.remove('is-pop');
        if (text) {
          void el.getBoundingClientRect();
          el.classList.add('is-pop');
        }
      });
    }
    // the note under the playhead lights as it sounds (example) or is due (answer)
    if (session.phase === 'example' || session.phase === 'answer') {
      let lit = null;
      for (const e of session.pattern.events) if (!e.rest && ticks >= e.start && ticks < e.start + e.dur) lit = e.start;
      if (lit !== session.litShown) {
        session.litShown = lit;
        root.querySelectorAll('.rhythm-note-g').forEach((g) => g.classList.toggle('is-lit', Number(g.dataset.at) === lit));
      }
    } else if (session.litShown != null) {
      session.litShown = null;
      root.querySelectorAll('.rhythm-note-g.is-lit').forEach((g) => g.classList.remove('is-lit'));
    }
  }

  function addOnset(time) {
    if (!session || session.judged) return;
    const start = session.answerAt;
    const ticks = (time - start) / session.secTick - latency() / session.secTick;
    const beat = Rhythm.ticksPerBeat(session.meter);
    // A tap well ahead of beat one still belongs to it, and is shown as early.
    if (ticks < -beat * (stats.input === 'tap' ? 0.46 : 0.25) || ticks > session.pattern.ticks + beat * 0.25) return;
    session.onsets.push(ticks);
    // Marked where it landed, at once, by the same rule the verdict will use.
    const { features } = judgeNow();
    paintHits(features);
    for (const f of features) {
      root.querySelector(`.rhythm-note-g[data-at="${f.target}"]`)?.classList.toggle('is-hit', f.status === 'ok');
    }
  }

  function judgeNow() {
    const { pattern, onsets } = session;
    return Rhythm.judge(
      pattern.attacks.map((e) => e.start),
      onsets,
      { strict: pattern.strict, ticksPerBeat: Rhythm.ticksPerBeat(pattern.meter), coeff: accuracy().coeff },
    );
  }

  function onPad(event) {
    const node = event.target?.closest ? event.target : null;
    const pad = node?.closest?.('[data-pad]');
    if (pad) {
      pad.classList.remove('is-hit');
      void pad.offsetWidth;
      pad.classList.add('is-hit');
    }
    if (panel === 'calibrate' && calib && !calib.done) {
      if (node?.closest('button') && !node.closest('[data-pad]')) return;
      event.preventDefault();
      calib.taps.push(ctxNow());
      const status = root.querySelector('[data-calib-status]');
      if (status) status.textContent = t('rhythm.calibrate.listening', { n: calib.taps.length });
      return;
    }
    if (!session || !listening) return;
    if (node?.closest('button, input, summary, label') && !node.closest('[data-pad]')) return;
    // By the clock, not the screen's phase: the screen turns to "Your turn" on
    // the next frame, and a tap a hair early on beat one (as most are) was lost.
    const now = ctxNow();
    const beat = session.secTick * Rhythm.ticksPerBeat(session.meter);
    event.preventDefault();
    // The pad sounds, so the rhythm being tapped can be heard as one. (Not with
    // the microphone open: it would hear the pad as the violin.)
    if (stats.input === 'tap') tick(now, 'beat', false, { level: 2 });
    if (now < session.answerAt - beat * 0.45 || now > session.answerEnd + latency() + 0.15) {
      if (session.phase === 'ready') {
        const label = root.querySelector('[data-pad-label]');
        if (label) label.textContent = t('rhythm.pad.wait');
      }
      return;
    }
    session.tapped = true;
    addOnset(now);
  }

  function finishAnswer() {
    if (!session || session.judged) return;
    session.judged = true;
    const pattern = session.pattern;
    const result = judgeNow();
    lastResult = result;
    session.lastClean = result.clean;
    session.answers++;
    if (result.clean) {
      session.passes++;
      session.streak++;
      session.failStreak = 0;
    } else {
      session.streak = 0;
      session.failStreak++;
      for (const figure of pattern.figures) {
        stats.weak[stage.id] = stats.weak[stage.id] || {};
        stats.weak[stage.id][figure] = (stats.weak[stage.id][figure] || 0) + 1;
      }
    }
    const levels = levelsFor(stage.id);
    levels[pattern.sig] = Rhythm.bumpLevel(levels[pattern.sig] || 0, result.clean);
    stats.streak = result.clean ? (stats.streak || 0) + 1 : 0;
    stats.bestStreak = Math.max(stats.bestStreak || 0, stats.streak);
    stats.tempo[stage.id] = Rhythm.tempoAfter(session.bpm, stage, {
      clean: result.clean,
      streak: session.streak,
      failStreak: session.failStreak,
    });
    stats.runs.push({ at: Date.now(), stage: stage.id, clean: result.clean, missed: result.missed, extra: result.extra, bad: result.bad });
    if (stats.runs.length > 400) stats.runs = stats.runs.slice(-400);
    save();
    const card = root.querySelector('.rhythm-card');
    card?.classList.add(result.clean ? 'is-clean' : 'is-fail');
    // Each note says how it went; an extra hit is not the note's fault.
    for (const f of result.features) {
      if (f.status === 'extra') continue;
      const g = root.querySelector(`.rhythm-note-g[data-at="${f.target}"]`);
      if (!g) continue;
      g.classList.add(`is-${f.status}`);
    }
    const badge = root.querySelector('[data-badge]');
    if (badge) {
      badge.textContent = result.clean ? '✓' : result.empty ? '?' : '↺';
      badge.className = `rhythm-badge is-show ${result.clean ? 'is-good' : 'is-bad'}`;
    }
    deps.cheer?.(result.clean);
    setStatus(
      result.clean ? t('rhythm.verdict.clean') : result.empty ? t('rhythm.verdict.empty') : t('rhythm.verdict.again'),
      result.clean ? 'is-good' : 'is-bad',
    );
    const marks = root.querySelector('[data-marks]');
    if (marks) marks.innerHTML = result.clean ? `<span class="rhythm-mark is-ok">${t('rhythm.mark.all')}</span>` : '';
    paintHits(result.features, { final: true });
    // on a phone, bring the first slip into view
    const slip = result.features.find((f) => f.status !== 'ok');
    if (slip) followLine(slip.target);
    session.ghost = result.clean || result.empty ? null : result.features;
    // Leaning one way throughout is worth knowing, whether or not it passed.
    const placed = result.features.filter((f) => f.onset != null && f.status !== 'extra');
    // (The middle one of them: a single wild note is not a lean.)
    const errors = placed.map((f) => f.error).sort((a, b) => a - b);
    const middle = errors.length ? (errors[(errors.length - 1) >> 1] + errors[errors.length >> 1]) / 2 : 0;
    const lean = middle * session.secTick * 1000;
    if (marks && placed.length > 2 && Math.abs(lean) >= 45) {
      marks.innerHTML += `<span class="rhythm-drift">${t(lean < 0 ? 'rhythm.lean.early' : 'rhythm.lean.late')}</span>`;
    }
    clearTimeout(session.timer);
    // The beat runs on. The next bar goes up a moment before the downbeat it is
    // heard on; until then this one stays to be read. (In milliseconds.)
    const ctx = deps.audio?.()?.ctx;
    const until = (session.flow?.nextAt || 0) - PREVIEW_SECONDS - (ctx?.currentTime || 0);
    session.timer = setTimeout(next, Math.max(0.9, until) * 1000);
  }

  function next() {
    if (!session) return;
    const levels = levelsFor(stage.id);
    if (Rhythm.stageDone(pool, levels)) return stageClear();
    const pattern = session.pattern;
    const retry = !session.lastClean && (session.retries[pattern.sig] || 0) < RETRIES;
    if (retry) session.retries[pattern.sig] = (session.retries[pattern.sig] || 0) + 1;
    else session.retries[pattern.sig] = 0;
    const nextPattern = retry ? pattern : Rhythm.chooseNext(pool, levels, pattern.sig);
    session.lastSig = pattern.sig;
    const bpm = Rhythm.tempoFor(stats, stage);
    // the old round's loop must not run against the new round's empty times
    cancelAnimationFrame(raf);
    session = {
      ...session,
      pattern: nextPattern,
      bpm,
      meter: nextPattern.meter,
      secTick: 60 / bpm / Rhythm.ticksPerBeat(nextPattern.meter),
      onsets: [],
      // the clicks still to come belong to the beat that carries on: End stops them
      nodes: session.nodes.slice(-24),
      again: retry,
      ghost: retry ? session.ghost : null,
      phase: 'wait',
      judged: false,
      lastSig: nextPattern.sig,
      timer: 0,
    };
    paintPlay();
    begin((ticket += 1)).catch(() => {});
  }

  function restartRound() {
    if (!session) return;
    cancelAnimationFrame(raf);
    clearTimeout(session.timer);
    stopNodes(session.nodes);
    session.nodes = [];
    session.flow = null; // a new tempo is counted in
    session.onsets = [];
    session.phase = 'wait';
    session.judged = false;
    session.timer = 0;
    session.beatShown = undefined;
    session.litShown = undefined;
    session.secTick = 60 / session.bpm / Rhythm.ticksPerBeat(session.meter);
    paintPlay();
    begin((ticket += 1)).catch(() => {});
  }

  function stageClear() {
    if (!(stats.cleared || []).includes(stage.id)) stats.cleared = [...(stats.cleared || []), stage.id];
    stats.stage = stage.id;
    save();
    const finished = session;
    doneRun = { answers: finished?.answers || 0, clean: finished?.passes || 0 };
    stopSession();
    stopAnalyser();
    if (stats.input !== 'tap') deps.closeMic?.();
    deps.onFinish?.(finished);
    lastResult = null;
    panel = 'done';
    paintDone();
  }

  function stopSession() {
    ticket += 1;
    listening = false;
    cancelAnimationFrame(raf);
    clearTimeout(session?.timer);
    stopNodes(session?.nodes);
    session = null;
  }

  function paintPlay() {
    const pattern = session.pattern;
    const { beats, unit } = Rhythm.METERS[pattern.meter];
    const retries = session.retries[pattern.sig] || 0;
    const phase = session.flow ? 'rest' : 'countin';
    const status = phaseText(phase);
    body.innerHTML = `
      <section class="rhythm-card rhythm-play">
        <div class="rhythm-play-head">
          <div>
            <span class="rhythm-eyebrow">${stageName(stage.id)}</span>
            <h3>${pattern.meter} · ${unit === 8 ? t('rhythm.tempo.dotted', { bpm: session.bpm }) : t('rhythm.tempo', { bpm: session.bpm })}</h3>
          </div>
          <div class="segmented small">
            <button type="button" data-play-tempo="-4" aria-label="${t('rhythm.slower')}">−</button>
            <button type="button" data-play-tempo="4" aria-label="${t('rhythm.faster')}">+</button>
          </div>
        </div>
        <div class="rhythm-cue" data-phase="${phase}">
          <p class="rhythm-status is-${phase}" data-status>${status}</p>
          <div class="rhythm-beats" data-beats>${Array.from({ length: beats }, (_, i) => `<i data-b="${i}"></i>`).join('')}</div>
        </div>
        <div class="rhythm-lane" data-phase="${phase}">
          <span class="rhythm-badge" data-badge aria-hidden="true"></span>
          <div class="rhythm-scroll">${strip(pattern)}</div>
          <span class="rhythm-playhead"></span>
          <div class="rhythm-marks" data-marks>${retries ? `<span class="rhythm-try">${t('rhythm.retry', { n: retries })}</span>` : ''}</div>
        </div>
        <button class="rhythm-pad" type="button" data-pad data-phase="${phase}">
          <span class="rhythm-pad-count" data-count aria-hidden="true"></span>
          <span class="rhythm-pad-label" data-pad-label>${t(hearsFirst() ? 'rhythm.pad.listen' : 'rhythm.pad.read')}</span>
        </button>
        <div class="rhythm-play-actions">
          <button class="quiet-btn" type="button" data-act="input">${stats.input === 'tap' ? t('rhythm.useMic') : t('rhythm.useTap')}</button>
          <button class="quiet-btn" type="button" data-act="example">${t(hearsFirst() ? 'rhythm.example.skip' : 'rhythm.example.hear')}</button>
          <button class="quiet-btn" type="button" data-act="end">${t('rhythm.end')}</button>
          ${deps.volume ? `<label class="volume rhythm-volume"><span>${t('sheet.volume')}</span><input type="range" min="0" max="100" step="1" value="${deps.volume.get()}" data-volume></label>` : ''}
        </div>
        <p class="rhythm-hint" data-hint>${stats.input === 'tap' ? t('rhythm.hint.tap') : t('rhythm.hint.mic', { s: stringNow().name })}</p>
        <div class="rhythm-live-meter" aria-hidden="true" ${stats.input === 'tap' ? 'hidden' : ''}><span></span></div>
      </section>`;
    if (session.ghost) paintHits(session.ghost, { final: true, ghost: true });
  }

  function paintInputCopy() {
    if (panel !== 'play') return;
    const toggle = root.querySelector('[data-act="input"]');
    if (toggle) toggle.textContent = stats.input === 'tap' ? t('rhythm.useMic') : t('rhythm.useTap');
    paintPadText();
    const live = root.querySelector('.rhythm-live-meter');
    if (live) live.hidden = stats.input === 'tap';
    const hint = root.querySelector('[data-hint]');
    if (hint) hint.textContent = stats.input === 'tap' ? t('rhythm.hint.tap') : t('rhythm.hint.mic', { s: stringNow().name });
  }

  function showHint(text) {
    const hint = root.querySelector('[data-hint]');
    if (hint) hint.textContent = text;
  }

  function paintDone() {
    const clean = doneRun?.clean ?? 0;
    const tempo = Rhythm.tempoFor(stats, stage);
    body.innerHTML = `
      <section class="rhythm-card rhythm-finish">
        <div class="rhythm-finish-burst" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * 25.7}deg;--d:${(i % 4) * 0.05}s"></i>`).join('')}</div>
        <span class="rhythm-finish-medal" aria-hidden="true">${ICON_CHECK}</span>
        <span class="rhythm-eyebrow">${t('rhythm.done.eyebrow')}</span>
        <h3>${t('rhythm.done.title', { stage: stageName(stage.id) })}</h3>
        <p class="rhythm-finish-body">${t('rhythm.done.body')}</p>
        <div class="rhythm-finish-stats">
          <span><b>${clean}</b>${t('rhythm.done.clean')}</span>
          <span><b>${stats.bestStreak || 0}</b>${t('rhythm.done.streak')}</span>
          <span><b>${tempo}</b>${t('rhythm.bpm')}</span>
        </div>
        <div class="rhythm-actions">
          <button class="primary-btn" type="button" data-act="next-stage">${t('rhythm.done.next')}</button>
          <button class="quiet-btn" type="button" data-act="ladder">${t('rhythm.done.ladder')}</button>
        </div>
      </section>`;
  }

  /* ── Calibration ─────────────────────────────────────────────────────── */

  function openCalibrate() {
    stopCalib();
    panel = 'calibrate';
    calib = { clicks: [], taps: [], nodes: [], done: false };
    const audio = deps.audio?.();
    if (audio?.ctx?.state === 'suspended') audio.ctx.resume().catch(() => {});
    const ctx = audio?.ctx;
    const t0 = (ctx?.currentTime || 0) + 0.7;
    for (let i = 0; i < 8; i++) {
      const at = t0 + i * 0.6;
      calib.clicks.push(at);
      tick(at, i % 4 === 0 ? 'accent' : 'beat', true);
    }
    paintCalibrate();
    // milliseconds: this was once written as seconds, which showed the result
    // before the first click had sounded
    calib.timer = setTimeout(calibResult, (0.7 + 8 * 0.6 + 0.5) * 1000);
    calib.t0 = t0;
    const light = () => {
      if (!calib || calib.done || panel !== 'calibrate') return;
      const now = ctxNow();
      const i = Math.floor((now - calib.t0) / 0.6 + 0.0001);
      root.querySelectorAll('[data-calib-beats] i').forEach((el, k) => {
        el.classList.toggle('is-on', k === i && now - (calib.t0 + k * 0.6) < 0.18);
        el.classList.toggle('is-past', k < i);
      });
      calib.raf = requestAnimationFrame(light);
    };
    calib.raf = requestAnimationFrame(light);
  }

  function paintCalibrate() {
    body.innerHTML = `
      <section class="rhythm-card rhythm-calibrate">
        <span class="rhythm-eyebrow">${t('rhythm.calibrate.title')}</span>
        <p>${t('rhythm.calibrate.body')}</p>
        <div class="rhythm-beats rhythm-calib-beats" data-calib-beats>${'<i></i>'.repeat(8)}</div>
        <button class="rhythm-pad" type="button" data-pad><span class="rhythm-pad-icon" aria-hidden="true">◉</span><span>${t('rhythm.calibrate.tap')}</span></button>
        <p class="rhythm-status" data-calib-status>${t('rhythm.calibrate.listening', { n: calib.taps.length })}</p>
        <div class="rhythm-actions"><button class="quiet-btn" type="button" data-act="ladder">${t('rhythm.calibrate.cancel')}</button></div>
      </section>`;
  }

  function calibResult() {
    if (!calib) return;
    const offset = Rhythm.calibrationOffset(calib.clicks, calib.taps);
    calib.done = true;
    cancelAnimationFrame(calib.raf || 0);
    calib.raf = 0;
    const value = offset == null ? Math.round(defaultLatency() * 1000) : Math.round(offset * 1000);
    body.innerHTML = `
      <section class="rhythm-card rhythm-calibrate">
        <span class="rhythm-eyebrow">${t('rhythm.calibrate.title')}</span>
        <p class="rhythm-calib-value">${offset == null ? t('rhythm.calibrate.none') : t('rhythm.calibrate.result', { n: value })}</p>
        <p class="rhythm-hint">${t('rhythm.calibrate.note')}</p>
        <div class="rhythm-actions">
          <button class="primary-btn" type="button" data-act="save-calib" data-value="${value}" ${offset == null ? 'disabled' : ''}>${t('rhythm.calibrate.save')}</button>
          <button class="quiet-btn" type="button" data-act="calibrate">${t('rhythm.calibrate.again')}</button>
          <button class="quiet-btn" type="button" data-act="ladder">${t('rhythm.calibrate.cancel')}</button>
        </div>
      </section>`;
  }

  /* ── Events ──────────────────────────────────────────────────────────── */

  function onClick(event) {
    const target = event.target.closest('[data-act], [data-stage], [data-tempo], [data-play-tempo], [data-accuracy], [data-string]');
    if (!target) return;
    if (target.dataset.stage) {
      if (!Rhythm.unlockedStages(stats)[Rhythm.RHYTHM_STAGES.findIndex((s) => s.id === target.dataset.stage)]) return;
      stats.stage = target.dataset.stage;
      stage = Rhythm.stageById(stats.stage);
      pool = null;
      save();
      paintLadder();
      return;
    }
    if (target.dataset.tempo) {
      stats.tempo[stage.id] = clamp(Rhythm.tempoFor(stats, stage) + Number(target.dataset.tempo), 40, stage.cap);
      save();
      paintLadder();
      return;
    }
    if (target.dataset.playTempo && session) {
      session.bpm = clamp(session.bpm + Number(target.dataset.playTempo), 40, stage.cap);
      stats.tempo[stage.id] = session.bpm;
      save();
      restartRound();
      return;
    }
    if (target.dataset.accuracy) {
      stats.accuracy = target.dataset.accuracy;
      save();
      paintLadder();
      return;
    }
    if (target.dataset.string) {
      stats.string = target.dataset.string;
      save();
      paintLadder();
      return;
    }
    switch (target.dataset.act) {
      case 'back':
        goBack();
        break;
      case 'start':
        start(false);
        break;
      case 'reroll':
        start(true);
        break;
      case 'calibrate':
        openCalibrate();
        break;
      case 'save-calib':
        stats.latency = Number(target.dataset.value);
        save();
        stopCalib();
        panel = 'ladder';
        paintLadder();
        break;
      case 'input':
        stats.input = stats.input === 'tap' ? 'violin' : 'tap';
        save();
        stopAnalyser();
        if (stats.input === 'tap') {
          deps.closeMic?.();
        } else if (session) {
          deps.openMic().then(ensureAnalyser).catch((err) => {
            if (err?.name === 'Superseded') return;
            stats.input = 'tap';
            save();
            paintInputCopy();
            showHint(deps.micError(err));
          });
        }
        paintInputCopy();
        break;
      case 'example':
        stats.example = !hearsFirst();
        save();
        target.blur(); // or Space would press it again instead of tapping
        // Before the answer it takes effect now; during or after, from the next bar.
        if (session && !session.judged && session.phase !== 'answer') restartRound();
        else target.textContent = t(hearsFirst() ? 'rhythm.example.skip' : 'rhythm.example.hear');
        break;
      case 'end':
        endSession();
        break;
      case 'ladder':
        stopCalib();
        panel = 'ladder';
        paintLadder();
        break;
      case 'next-stage': {
        const id = Rhythm.nextStageId(stats);
        if (id) {
          stats.stage = id;
          stage = Rhythm.stageById(id);
          pool = null;
          save();
        }
        panel = 'ladder';
        paintLadder();
        break;
      }
      default:
        break;
    }
  }

  function onKey(event) {
    if (panel !== 'play' || !session) {
      if (event.key === 'Escape' && panel !== 'ladder') {
        stopCalib();
        panel = 'ladder';
        paintLadder();
      }
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      if (event.repeat) return; // a held key is one attack, not a drum roll
      if (event.target.closest('button, input, textarea, summary')) return;
      event.preventDefault();
      onPad(event);
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      endSession();
    }
  }

  function onChange(event) {
    // the slider lets go of the keyboard, or Space would not tap
    if (event.target.matches?.('[data-volume]')) event.target.blur();
    if (event.target.dataset.opt === 'focus') {
      stats.focus = event.target.checked;
      save();
    }
    if (event.target.dataset.opt === 'example') {
      stats.example = event.target.checked;
      save();
    }
    if (event.target.dataset.opt === 'metronome') {
      stats.metronome = event.target.checked;
      save();
    }
  }

  function endSession() {
    const answered = session?.answers || 0;
    stopSession();
    stopAnalyser();
    if (stats.input !== 'tap') deps.closeMic?.();
    panel = 'ladder';
    paintLadder();
    if (answered >= 4) deps.onFinish?.({ passed: false, answers: answered });
  }

  /** Home, from anywhere — mid-run too: the run stops, its clicks with it. */
  function goBack() {
    const wasPlay = panel === 'play';
    const answered = session?.answers || 0;
    stop();
    if (wasPlay) {
      panel = 'ladder';
      if (answered >= 4) deps.onFinish?.({ passed: false, answers: answered });
    }
    deps.onBack?.();
  }

  /* ── Public API ──────────────────────────────────────────────────────── */

  // On the whole screen, not only its body: the Home button sits above the body
  // (it moved there in a polish pass) and, listened for only on the body, it was
  // dead — on the ladder and mid-run alike.
  root.addEventListener('click', onClick);
  body.addEventListener('change', onChange);
  body.addEventListener('input', (event) => {
    if (event.target.matches?.('[data-volume]')) deps.volume?.set(Number(event.target.value));
  });
  window.addEventListener('keydown', onKey);

  function open(stageId) {
    if (stageId && Rhythm.unlockedStages(stats)[Rhythm.RHYTHM_STAGES.findIndex((s) => s.id === stageId)]) {
      stats.stage = stageId;
      save();
    }
    stage = Rhythm.stageById(stats.stage);
    pool = null;
    panel = 'ladder';
    paintLadder();
  }

  function stop() {
    stopSession();
    stopAnalyser();
    stopCalib();
    listening = false;
    if (stats.input !== 'tap') deps.closeMic?.();
  }

  function frame(f) {
    if (!listening) return;
    // The open strings sit between 196 and 660 Hz; the metronome ticks at 1120
    // and 1550, so the ceiling keeps the clicks from confirming themselves.
    if (f.freq > 0 && f.freq < 900 && f.clarity >= 0.62) voicedAt = deps.getMic()?.ctx?.currentTime || 0;
    const meter = root.querySelector('.rhythm-live-meter span');
    if (meter) meter.style.width = `${Math.min(100, Math.sqrt(f.rms) * 340)}%`;
  }

  function micStalled() {
    if (!session) return;
    stopSession();
    stopAnalyser();
    if (stats.input !== 'tap') deps.closeMic?.();
    panel = 'ladder';
    paintLadder();
  }

  paintLadder();

  return {
    open,
    stop,
    frame,
    micStalled,
    get listening() {
      return listening;
    },
    /** Test hook: the answer in progress and what was heard. */
    get __session() {
      return session && { onsets: [...session.onsets], answerAt: session.answerAt, bpm: session.bpm, secTick: session.secTick, phase: session.phase, ticks: session.pattern.ticks, attacks: session.pattern.attacks.map((e) => e.start) };
    },
    get __last() {
      return lastResult;
    },
    __now: () => ctxNow(),
  };
}
