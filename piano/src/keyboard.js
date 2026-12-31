// keyboard.js — the keys under the scale: which ones it uses, and which finger
// is on which while it plays.

import { isBlackKey } from './theory.js';

const WHITE = 20;
const TALL = 92;

/** @param {{ rh: object[], lh: object[] }} lines the notes each hand plays */
export function keyboardSvg(lines, label) {
  const all = [...lines.rh, ...lines.lh];
  const names = new Map(all.map((n) => [n.midi, n.name]));
  // From a C to a B, wide enough that a one-octave scale is not a toy.
  let low = Math.floor(Math.min(...all.map((n) => n.midi)) / 12) * 12;
  let high = Math.floor(Math.max(...all.map((n) => n.midi)) / 12) * 12 + 11;
  if (Math.max(...all.map((n) => n.midi)) % 12 === 0) high -= 11; // a top C stands alone
  while (high - low < 24) high += 12;
  low = Math.max(21, low);
  high = Math.min(108, high);

  const whites = [];
  const blacks = [];
  let x = 0;
  for (let m = low; m <= high; m++) {
    const black = isBlackKey(m);
    const w = black ? 12 : WHITE;
    const h = black ? 56 : TALL;
    const kx = black ? x - 6 : x;
    const cx = kx + w / 2;
    const used = names.has(m);
    (black ? blacks : whites).push(
      `<g class="key ${black ? 'black' : 'white'}${used ? ' used' : ''}" data-midi="${m}">` +
        `<rect x="${kx}" y="0" width="${w}" height="${h}" rx="2.5"/>` +
        (used ? `<text class="key-name" x="${cx}" y="${h - 8}" text-anchor="middle">${names.get(m)}</text>` : '') +
        `<text class="key-finger" x="${cx}" y="${h - 22}" text-anchor="middle"></text></g>`,
    );
    if (!black) x += WHITE;
  }
  return `<svg class="keyboard" viewBox="-1 -1 ${x + 2} ${TALL + 2}" role="img" aria-label="${label}">${whites.join('')}${blacks.join('')}</svg>`;
}

/** Light the keys that are down: [{ midi, hand, finger }]. */
export function pressKeys(svg, pressed) {
  for (const el of svg.querySelectorAll('.key.down')) {
    el.classList.remove('down', 'rh', 'lh');
    el.querySelector('.key-finger').textContent = '';
  }
  for (const { midi, hand, finger } of pressed) {
    const el = svg.querySelector(`[data-midi="${midi}"]`);
    if (!el) continue;
    el.classList.add('down', hand);
    el.querySelector('.key-finger').textContent = finger || '';
  }
}
