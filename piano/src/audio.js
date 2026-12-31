// audio.js — a recorded grand piano, a metronome, and the clock they share.
//
// Everything is scheduled on the audio clock up front and the page follows that
// clock, so the line under the music cannot drift from what is heard.

const NAMES = { C: 0, Ds: 3, Fs: 6, A: 9 };
const FILES = [];
for (let octave = 1; octave <= 7; octave++) {
  for (const [name, semitone] of Object.entries(NAMES)) {
    const midi = (octave + 1) * 12 + semitone;
    if (midi >= 33 && midi <= 96) FILES.push({ file: `${name}${octave}.mp3`, midi });
  }
}

/** The recording closest to a pitch: never more than two semitones away. */
export function nearestSample(midi) {
  return FILES.reduce((a, b) => (Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a));
}

let ctx = null;
let master = null;
let volume = 0.8;
let loading = null;
const buffers = new Map();

function context() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = volume;
    // Six-note chords over a click would clip without a limiter.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    master.connect(limiter).connect(ctx.destination);
  }
  return ctx;
}

export function setVolume(v) {
  volume = v;
  if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.02);
}

function load() {
  if (!loading) {
    loading = Promise.all(
      FILES.map(async ({ file, midi }) => {
        try {
          const res = await fetch(`samples/${file}`);
          if (!res.ok) return;
          const bytes = await res.arrayBuffer();
          // The callback form: older iPads do not return a promise here.
          buffers.set(midi, await new Promise((ok, no) => ctx.decodeAudioData(bytes, ok, no)));
        } catch {
          /* that pitch falls back to the plain tone below */
        }
      }),
    ).then(() => {
      // Nothing arrived (offline, first visit): try again on the next press.
      if (!buffers.size) loading = null;
    });
  }
  return loading;
}

function strike(out, midi, at, dur, gain) {
  const env = ctx.createGain();
  const end = at + dur;
  const sample = nearestSample(midi);
  const buffer = buffers.get(sample.midi);
  if (buffer) gain *= 2.2; // the recordings peak near a third of full scale
  env.gain.setValueAtTime(gain, at);
  env.connect(out);
  let source;
  if (buffer) {
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 2 ** ((midi - sample.midi) / 12);
    env.gain.setValueAtTime(gain, end);
  } else {
    source = ctx.createOscillator();
    source.type = 'triangle';
    source.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    env.gain.setValueAtTime(gain * 0.25, at);
    env.gain.exponentialRampToValueAtTime(gain * 0.08, end);
  }
  // The damper: quick, but not a cut.
  env.gain.setTargetAtTime(0, end, 0.07);
  source.connect(env);
  source.start(at);
  source.stop(end + 0.6);
}

function click(out, at, strong) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.frequency.value = strong ? 1760 : 1175;
  env.gain.setValueAtTime(strong ? 0.5 : 0.28, at);
  env.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
  osc.connect(env).connect(out);
  osc.start(at);
  osc.stop(at + 0.06);
}

let current = null;

export function stop() {
  if (!current) return;
  const { gate, raf, onEnd } = current;
  current = null;
  cancelAnimationFrame(raf);
  gate.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  setTimeout(() => gate.disconnect(), 300);
  if (onEnd) onEnd();
}

/**
 * @param {object} plan  from plan.js: notes and clicks in seconds from zero
 * @param {(seconds: number) => void} onTick  every frame, on the audio clock
 * @param {() => void} onEnd  once, whether it finished or was stopped
 */
export async function play(plan, { onTick, onEnd }) {
  stop();
  context();
  const mine = { onEnd, gate: ctx.createGain(), raf: 0 };
  mine.gate.connect(master);
  current = mine;
  // Asked for inside the tap itself, which is what iOS requires.
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  if (plan.notes.length) await load();
  if (current !== mine) return; // stopped, or something else started, meanwhile
  const start = ctx.currentTime + 0.12;
  for (const n of plan.notes) strike(mine.gate, n.midi, start + n.at, n.dur, n.gain);
  for (const c of plan.clicks) click(mine.gate, start + c.at, c.strong);
  const frame = () => {
    if (current !== mine) return;
    const t = ctx.currentTime - start;
    onTick(t);
    if (t > plan.seconds) stop();
    else mine.raf = requestAnimationFrame(frame);
  };
  mine.raf = requestAnimationFrame(frame);
}
