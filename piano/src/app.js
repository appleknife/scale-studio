// app.js — the two spaces, and the transport they share.
//
// The address is the state that matters: #scales, #scale/Eb, #sight. Back works.

import { MAJORS, MINORS, RESPELLED, keyById } from './theory.js';
import { LEVELS, buildScale } from './scales.js';
import { SIGHT_LEVELS, generateSight } from './sight.js';
import { engrave, positionAt } from './engrave.js';
import { keyboardSvg, pressKeys } from './keyboard.js';
import { makePlan } from './plan.js';
import * as audio from './audio.js';
import { t, initLang, getLang, setLang } from './i18n.js';

const $ = (id) => document.getElementById(id);
const ROMAN = { 1: 'I', 2: 'II', 3: 'III–IV', 5: 'V–VI' };
const SIGHT_ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

// ── What is remembered ─────────────────────────────────────────────────────

const state = {
  level: 1,
  mode: 'major',
  form: 'harmonic',
  octaves: 1,
  motion: 'parallel',
  hands: 'both',
  rhythm: 'triplet',
  bpm: 60,
  fingers: true,
  volume: 0.8,
  sightLevel: 1,
  speed: 1,
  sightHands: 'both',
};
try {
  const saved = JSON.parse(localStorage.getItem('pianoStudio.state') || '{}');
  for (const key of Object.keys(state)) if (typeof saved[key] === typeof state[key]) state[key] = saved[key];
  if (!LEVELS[state.level]) state.level = 1;
  if (!SIGHT_LEVELS[state.sightLevel]) state.sightLevel = 1;
} catch {
  /* start fresh */
}
const save = () => {
  try {
    localStorage.setItem('pianoStudio.state', JSON.stringify(state));
  } catch {
    /* not remembered, still works */
  }
};

// ── Small pieces of page ───────────────────────────────────────────────────

/** A row of choices: [[value, text]…]. */
function segmented(name, options, value) {
  return (
    `<div class="segmented" role="group" aria-label="${name}">` +
    options.map(([v, text]) => `<button type="button" data-v="${v}" aria-pressed="${v === value}">${text}</button>`).join('') +
    `</div>`
  );
}
function control(id, name, options, value) {
  return `<div class="control" id="${id}"><span class="control-label">${name}</span>${segmented(name, options, value)}</div>`;
}
function onPick(id, fn) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (b) fn(b.dataset.v);
  });
}
/** Redraw a control in place, so the button just pressed keeps the focus. */
function mark(id, value) {
  for (const b of $(id).querySelectorAll('button[data-v]')) b.setAttribute('aria-pressed', String(b.dataset.v === String(value)));
}

function signatureText(fifths) {
  const n = Math.abs(fifths);
  if (!n) return t('sig.0');
  return t(`sig.${fifths > 0 ? 'sharp' : 'flat'}${n > 1 ? 's' : ''}`, { n });
}
const formOf = (k) => (k.mode === 'major' ? 'major' : state.form);
const scaleTitle = (k) => t(`title.${formOf(k)}`, { k: k.name });

// ── The stand: a piece, its page, and what plays it ────────────────────────
//
// Both spaces put a piece on it. `stand.show` draws; the two buttons play.

const stand = { piece: null, layout: null, fromBar: 0, playing: null, options: null, drawnAt: 0 };

function standMarkup() {
  return `
    <div class="transport">
      <button class="primary-btn" id="hearBtn" type="button"></button>
      <button class="solid-btn" id="alongBtn" type="button"></button>
      <label class="volume"><span>${t('volume')}</span>
        <input id="volume" type="range" min="0" max="1" step="0.05" value="${state.volume}"></label>
      <span class="status" id="status" role="status"></span>
    </div>
    <div class="score-card" id="score"></div>`;
}

function mountStand(options) {
  Object.assign(stand, { options, piece: null, fromBar: 0 });
  $('hearBtn').addEventListener('click', () => toggle('hear'));
  $('alongBtn').addEventListener('click', () => toggle('along'));
  $('volume').addEventListener('input', (e) => {
    state.volume = Number(e.target.value);
    audio.setVolume(state.volume);
    save();
  });
  $('score').addEventListener('click', (e) => {
    const bar = e.target.closest('[data-bar]');
    if (bar) pickBar(Number(bar.dataset.bar));
  });
}

function pickBar(bar) {
  audio.stop();
  stand.fromBar = stand.fromBar === bar ? 0 : bar;
  labelTransport();
  markBar();
}
function markBar() {
  for (const r of $('score').querySelectorAll('[data-bar]')) {
    r.classList.toggle('picked', stand.fromBar > 0 && Number(r.dataset.bar) === stand.fromBar);
  }
}

function labelTransport() {
  const n = stand.fromBar + 1;
  for (const [id, mode] of [['hearBtn', 'hear'], ['alongBtn', 'along']]) {
    const on = stand.playing?.mode === mode;
    $(id).textContent = on ? t('stop') : n > 1 ? t(`${mode}.from`, { n }) : t(mode);
    $(id).classList.toggle('is-stop', on);
  }
}

function drawScore() {
  const box = $('score');
  if (!box || !stand.piece) return;
  const inner = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) * 2;
  stand.drawnAt = box.clientWidth;
  // On a phone the music is drawn a little smaller, never below readable.
  const width = Math.max(390, Math.min(1000, inner * 1.05));
  stand.layout = engrave(stand.piece, {
    width,
    fingers: stand.options.fingers(),
    label: t('aria.score', { t: stand.options.title() }),
  });
  box.innerHTML = stand.layout.svg;
  markBar();
}

function show(piece) {
  audio.stop();
  if (stand.fromBar >= piece.bars.length) stand.fromBar = 0;
  stand.piece = piece;
  drawScore();
  labelTransport();
}

function toggle(mode) {
  const again = stand.playing?.mode === mode;
  audio.stop();
  if (!again) start(mode);
}

function start(mode) {
  const { piece, layout } = stand;
  const along = mode === 'along';
  const plan = makePlan(piece, {
    bpm: stand.options.bpm(),
    hands: stand.options.hands(),
    fromBar: stand.fromBar,
    silent: along,
    clicks: along,
  });
  const svg = $('score').querySelector('svg');
  const head = svg.querySelector('.playhead');
  const drawn = new Map([...svg.querySelectorAll('[data-ev]')].map((el) => [Number(el.dataset.ev), el]));
  const keys = document.querySelector('#keys svg');
  let lit = '';
  let system = -1;
  const me = { mode };
  stand.playing = me;
  labelTransport();
  $('status').textContent = along ? '' : t('loading');

  audio.setVolume(state.volume);
  audio.play(plan, {
    onTick(seconds) {
      const counting = seconds < plan.lead;
      $('status').textContent = counting && along ? t('counting') : '';
      const p = positionAt(layout, Math.max(piece.bars[stand.fromBar].start, plan.positionAt(seconds)), plan.total);
      head.removeAttribute('hidden');
      head.setAttribute('d', `M${p.x.toFixed(1)} ${p.top.toFixed(1)}V${p.bottom.toFixed(1)}`);
      if (p.system !== system) {
        system = p.system;
        follow(svg, p);
      }
      // Light what is sounding, only when it changes.
      const now = plan.events.filter((e) => seconds >= e.at && seconds < e.end - 0.01 && stand.options.lights(e.hand));
      const sign = now.map((e) => layout.ids.get(e.event)).join();
      if (sign === lit) return;
      lit = sign;
      for (const el of svg.querySelectorAll('.ev.on')) el.classList.remove('on');
      for (const e of now) drawn.get(layout.ids.get(e.event))?.classList.add('on');
      if (keys) pressKeys(keys, now.flatMap((e) => e.event.notes.map((n) => ({ midi: n.midi, hand: e.hand, finger: n.finger }))));
    },
    onEnd() {
      if (stand.playing === me) stand.playing = null;
      head.setAttribute('hidden', '');
      for (const el of svg.querySelectorAll('.ev.on')) el.classList.remove('on');
      if (keys) pressKeys(keys, []);
      if ($('status')) $('status').textContent = '';
      if ($('hearBtn')) labelTransport();
    },
  });
}

/** Keep the line being played on the screen: hands on the keys cannot scroll. */
function follow(svg, p) {
  const box = svg.getBoundingClientRect();
  const scale = box.height / stand.layout.height;
  const top = box.top + p.top * scale;
  const bottom = box.top + p.bottom * scale;
  if (top < 70 || bottom > innerHeight - 20) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollBy({ top: top - Math.max(80, (innerHeight - (bottom - top)) / 3), behavior: calm ? 'auto' : 'smooth' });
  }
}

let resizing = 0;
addEventListener('resize', () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    // An iPhone's toolbar sliding away is a resize too; only width matters.
    if (!$('score') || $('score').clientWidth === stand.drawnAt) return;
    audio.stop();
    drawScore();
  }, 150);
});
document.addEventListener('visibilitychange', () => document.hidden && audio.stop());

// ── Scales: choosing ───────────────────────────────────────────────────────

function viewScales() {
  $('main').innerHTML = `
    <div class="intro"><h1>${t('scales.title')}</h1><p>${t('scales.lead')}</p></div>
    <div class="controls">
      ${control('levelPick', t('level'), Object.keys(LEVELS).map((l) => [Number(l), ROMAN[l]]), state.level)}
      ${control('modePick', '', [['major', t('major')], ['minor', t('minor')]], state.mode)}
    </div>
    <p class="subtle" id="levelText"></p>
    <div class="grid" id="grid"></div>
    <p class="note" id="levelNote"></p>`;
  const fill = () => {
    $('levelText').textContent = t(`level.${state.level}`);
    $('levelNote').textContent = t(state.mode === 'major' ? 'level.note' : 'level.minor');
    // Fifteen scales at V–VI: the respelled three are asked for by name.
    const fifteen = state.level === 5 && state.mode === 'major';
    const keys = state.mode === 'minor' ? MINORS : fifteen ? MAJORS.flatMap((k) => [k, RESPELLED[k.id]].filter(Boolean)) : MAJORS;
    $('grid').innerHTML = keys
      .map((k) => {
        const other = !fifteen && RESPELLED[k.id];
        return (
          `<a class="scale-card" href="#scale/${encodeURIComponent(k.id)}">` +
          `<strong>${k.name}${other ? ` / ${other.name}` : ''}</strong>` +
          `<span>${signatureText(k.fifths)}</span></a>`
        );
      })
      .join('');
  };
  fill();
  onPick('levelPick', (v) => {
    state.level = Number(v);
    state.octaves = LEVELS[v].octaves;
    state.bpm = LEVELS[v].tempo;
    state.motion = 'parallel';
    if (state.level >= 3) state.hands = 'both';
    save();
    mark('levelPick', v);
    fill();
  });
  onPick('modePick', (v) => {
    state.mode = v;
    save();
    mark('modePick', v);
    fill();
  });
}

// ── Scales: practising one ─────────────────────────────────────────────────

function viewScale(k) {
  const minor = k.mode === 'minor';
  const twin = RESPELLED[k.id] || keyById(Object.keys(RESPELLED).find((id) => RESPELLED[id].id === k.id));
  $('main').innerHTML = `
    <a class="back-btn" href="#scales"><span aria-hidden="true">←</span> ${t('all.scales')}</a>
    <div class="intro is-small"><h1 id="scaleTitle"></h1>
      <p class="subtle">${signatureText(k.fifths)}${twin ? ` · <a href="#scale/${encodeURIComponent(twin.id)}">${t('spelling', { k: twin.name })}</a>` : ''}</p></div>
    <div class="controls">
      ${minor ? control('formPick', t('form'), ['natural', 'harmonic', 'melodic'].map((f) => [f, t(f)]), state.form) : ''}
      ${control('octPick', t('octaves'), [1, 2, 3, 4].map((n) => [n, n]), state.octaves)}
      ${control('rhythmPick', t('rhythm'), ['triplet', 'duplet'].map((v) => [v, t(v)]), state.rhythm)}
      ${control('handPick', t('hands'), ['lh', 'rh', 'both'].map((h) => [h, t(h)]), state.hands)}
      ${control('motionPick', t('motion'), ['parallel', 'contrary'].map((m) => [m, t(m)]), state.motion)}
      <div class="control"><span class="control-label">${t('tempo')}</span>
        <div class="tempo-row">
          <button class="round-btn" id="slower" type="button" aria-label="${t('slower')}">−</button>
          <input id="tempo" type="range" min="40" max="144" step="1" aria-label="${t('tempo')}">
          <button class="round-btn" id="faster" type="button" aria-label="${t('faster')}">+</button>
          <output id="tempoText" for="tempo"></output>
        </div></div>
      <label class="check"><input type="checkbox" id="fingers" ${state.fingers ? 'checked' : ''}> ${t('fingers')}</label>
    </div>
    ${standMarkup()}
    <div class="keys-card" id="keys"></div>
    <p class="note">${t('along.help')}</p>
    <p class="note">${t('fingers.help')}</p>`;

  mountStand({
    bpm: () => state.bpm,
    hands: () => state.hands,
    lights: (hand) => state.hands === 'both' || state.hands === hand,
    fingers: () => state.fingers,
    title: () => scaleTitle(k),
  });

  const draw = () => {
    // Contrary motion is a two-hand thing, and past two octaves the hands run
    // out of keyboard.
    if (state.motion === 'contrary') {
      state.hands = 'both';
      state.octaves = Math.min(state.octaves, 2);
    }
    const contrary = state.motion === 'contrary';
    for (const b of $('octPick').querySelectorAll('button')) b.disabled = contrary && Number(b.dataset.v) > 2;
    for (const b of $('handPick').querySelectorAll('button')) b.disabled = contrary && b.dataset.v !== 'both';
    $('rhythmPick').hidden = state.octaves !== 3;
    mark('rhythmPick', state.rhythm);
    mark('octPick', state.octaves);
    mark('handPick', state.hands);
    mark('motionPick', state.motion);
    if (minor) mark('formPick', state.form);
    $('scaleTitle').textContent = scaleTitle(k);
    const piece = buildScale({ ...state, keyId: k.id, form: formOf(k) });
    const lines = {
      rh: state.hands === 'lh' ? [] : piece.lines.rh,
      lh: state.hands === 'rh' ? [] : piece.lines.lh,
    };
    $('keys').innerHTML = keyboardSvg(lines, t('aria.keys', { t: scaleTitle(k) }));
    show(piece);
    save();
  };
  const tempo = (bpm) => {
    state.bpm = Math.max(40, Math.min(144, bpm));
    $('tempo').value = state.bpm;
    $('tempoText').textContent = `♩ = ${state.bpm}`;
    save();
  };
  const set = (key, cast = String) => (v) => {
    state[key] = cast(v);
    draw();
  };
  if (minor) onPick('formPick', set('form'));
  onPick('octPick', set('octaves', Number));
  onPick('rhythmPick', set('rhythm'));
  onPick('handPick', set('hands'));
  onPick('motionPick', set('motion'));
  $('fingers').addEventListener('change', (e) => {
    state.fingers = e.target.checked;
    draw();
  });
  // A new tempo needs a new schedule, so what is sounding stops.
  const retime = (bpm) => {
    audio.stop();
    tempo(bpm);
  };
  $('tempo').addEventListener('input', (e) => retime(Number(e.target.value)));
  $('slower').addEventListener('click', () => retime(state.bpm - 4));
  $('faster').addEventListener('click', () => retime(state.bpm + 4));
  tempo(state.bpm);
  draw();
}

// ── Sight reading ──────────────────────────────────────────────────────────

let passage = null; // kept, so a glance at the scales does not lose the page

function viewSight() {
  $('main').innerHTML = `
    <div class="intro"><h1>${t('sight.title')}</h1><p>${t('sight.lead')}</p></div>
    <div class="controls">
      ${control('sightLevel', t('level'), Object.keys(SIGHT_LEVELS).map((l) => [Number(l), SIGHT_ROMAN[l]]), state.sightLevel)}
      ${control('speedPick', t('speed'), [[0.5, '½'], [0.75, '¾'], [1, t('full')]], state.speed)}
      ${control('sightHands', t('hear'), ['lh', 'rh', 'both'].map((h) => [h, t(h)]), state.sightHands)}
      <button class="ghost-btn" id="newBtn" type="button">${t('sight.new')}</button>
    </div>
    <p class="subtle" id="sightText"></p>
    ${standMarkup()}
    <p class="note">${t('along.help')}</p>
    <p class="note">${t('sight.note')}</p>`;
  mountStand({
    bpm: () => stand.piece.tempo.bpm * state.speed,
    hands: () => state.sightHands,
    lights: (hand) => state.sightHands === 'both' || state.sightHands === hand || stand.playing?.mode === 'along',
    fingers: () => true,
    title: () => t('sight.title'),
  });
  const draw = (fresh) => {
    if (fresh || !passage || passage.level !== state.sightLevel) passage = generateSight({ level: state.sightLevel });
    if (fresh) stand.fromBar = 0;
    $('sightText').textContent = t(`sight.${state.sightLevel}`);
    show(passage);
    save();
  };
  onPick('sightLevel', (v) => {
    state.sightLevel = Number(v);
    mark('sightLevel', v);
    draw(true);
  });
  onPick('speedPick', (v) => {
    audio.stop();
    state.speed = Number(v);
    mark('speedPick', v);
    save();
  });
  onPick('sightHands', (v) => {
    audio.stop();
    state.sightHands = v;
    mark('sightHands', v);
    save();
  });
  $('newBtn').addEventListener('click', () => draw(true));
  draw(false);
}

// ── Getting about ──────────────────────────────────────────────────────────

function route() {
  audio.stop();
  stand.piece = null;
  let k = null;
  const [space, id] = location.hash.slice(1).split('/');
  try {
    k = space === 'scale' ? keyById(decodeURIComponent(id || '')) : null;
  } catch {
    /* a mangled address is the list of scales */
  }
  const inSight = space === 'sight';
  $('navScales').textContent = t('nav.scales');
  $('navSight').textContent = t('nav.sight');
  $('navScales').toggleAttribute('aria-current', !inSight);
  $('navSight').toggleAttribute('aria-current', inSight);
  $('brandSub').textContent = t('app.sub');
  $('footPrivate').textContent = t('foot.private');
  $('footCredits').textContent = t('foot.credits');
  $('langBtn').textContent = getLang() === 'zh' ? 'English' : '中文';
  labelTheme();
  if (inSight) viewSight();
  else if (k) viewScale(k);
  else viewScales();
}

function labelTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('themeBtn').textContent = t(dark ? 'theme.light' : 'theme.dark');
}

initLang();
$('themeBtn').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('pianoStudio.theme', next);
  } catch {
    /* for this visit only */
  }
  labelTheme();
});
$('langBtn').addEventListener('click', () => {
  setLang(getLang() === 'zh' ? 'en' : 'zh');
  route();
});
addEventListener('hashchange', () => {
  route();
  scrollTo(0, 0);
});
route();

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
