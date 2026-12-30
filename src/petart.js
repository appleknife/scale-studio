// petart.js — the pet room, drawn in SVG.
//
// Everything is round: big glossy eyes, rosy cheeks, soft outlines. Each pet is
// drawn in its own 100 × 100 box with its feet at y ≈ 96, and every part that
// moves has its own group and class, so CSS can bob, blink and wag it:
//
//   .pet-bob     the whole body breathing (squash and stretch)
//   .pet-head    nods while eating
//   .pet-eyes    open eyes — squashed to a line for a blink
//   .pet-happy   ^ ^ eyes, shown instead while happy
//   .pet-sleep   closed eyes, shown while asleep
//   .pet-tail    wags (the fish's tail fin swishes)
//   .pet-ears    a dog's ears flop, a hamster's twitch
//   .pet-wings   a chick's wings flap
//   .pet-cheeks  a hamster's pouches, which puff up as it eats
//
// The room is 400 × 300: wall to y = 200, floor below.

const INK = '#3b2c22';
const BLUSH = '#ff9a9a';

const PALETTE = {
  cat: { body: '#f7c592', dark: '#9a6338', stripe: '#e9a368', belly: '#fff4e6', inner: '#f8aaa2' },
  dog: { body: '#f4ddc0', dark: '#8a5d3b', ear: '#c08b5c', spot: '#e8c49c', snout: '#fff8ee' },
  hamster: { body: '#f3b76a', dark: '#9a6226', belly: '#fff3df', inner: '#f6a7a0' },
  chicken: { body: '#ffe27c', dark: '#b8891c', wing: '#ffd14a', comb: '#f2665c', beak: '#f7a234' },
  // the chick grown up: a russet hen
  hen: { body: '#e9a562', dark: '#87501f', wing: '#d38a4c', belly: '#f8d6a6', tail: '#a95d2c', comb: '#ea4a3f', beak: '#f4b23a' },
  fish: { body: '#ff9e69', dark: '#b9542a', fin: '#ffc79d', scale: '#ffbe93' },
  rabbit: { body: '#f6ede2', dark: '#9c8672', belly: '#ffffff', inner: '#f8b5b5' },
  koala: { body: '#c5c9d1', dark: '#6f7682', belly: '#eef0f3', inner: '#f3b9c0', nose: '#4a4550' },
  penguin: { body: '#5b6f95', dark: '#33415f', belly: '#ffffff', beak: '#f7a234', wing: '#4b5d82' },
  fox: { body: '#f39a52', dark: '#a3541f', belly: '#fff6ea', tip: '#5a3a28' },
};

// The rare colours: a hatchling now and then comes out in one of these. Same
// shapes, same keys — only the paint differs.
const RARE = {
  cat: { body: '#d9cff0', dark: '#6d5c94', stripe: '#bba9e0', belly: '#f8f5ff', inner: '#f3a9c4' },
  dog: { body: '#d6e8f7', dark: '#47678a', ear: '#8fb2d6', spot: '#b4d0ea', snout: '#f7fbff' },
  hamster: { body: '#f6f1ea', dark: '#8b7d6b', belly: '#ffffff', inner: '#f6a7a0' },
  chicken: { body: '#d3ecff', dark: '#4a78a8', wing: '#acd2fa', comb: '#f2665c', beak: '#f7a234' },
  // a rare chick grows into a blue hen
  hen: { body: '#c8dcf3', dark: '#45698f', wing: '#a5c2e6', belly: '#eaf2fc', tail: '#7d9cc4', comb: '#ea4a3f', beak: '#f4b23a' },
  fish: { body: '#8fd3ff', dark: '#2e7bb0', fin: '#c8ebff', scale: '#b8e3ff' },
  rabbit: { body: '#f9d5e0', dark: '#b06a85', belly: '#fff3f7', inner: '#f48fb1' },
  koala: { body: '#f3e2c0', dark: '#a5844a', belly: '#fff8e8', inner: '#f3b9c0', nose: '#6b4a2a' },
  penguin: { body: '#b79be0', dark: '#6d4fa3', belly: '#ffffff', beak: '#f7a234', wing: '#a488d2' },
  fox: { body: '#e6eef7', dark: '#6f87a3', belly: '#ffffff', tip: '#9fb4cc' },
};

// The open eyes sit in a group of their own, which the room shifts a little
// towards whatever the pet is looking at (a finger, a bird at the window).
const eyes = (lx, rx, y, r = 4.3) => `
  <g class="pet-look"><g class="pet-eyes">
    <circle cx="${lx}" cy="${y}" r="${r}" fill="${INK}"/>
    <circle cx="${rx}" cy="${y}" r="${r}" fill="${INK}"/>
    <circle cx="${lx - r * 0.32}" cy="${y - r * 0.36}" r="${r * 0.36}" fill="#fff"/>
    <circle cx="${rx - r * 0.32}" cy="${y - r * 0.36}" r="${r * 0.36}" fill="#fff"/>
    <circle cx="${lx + r * 0.35}" cy="${y + r * 0.32}" r="${r * 0.16}" fill="#fff"/>
    <circle cx="${rx + r * 0.35}" cy="${y + r * 0.32}" r="${r * 0.16}" fill="#fff"/>
  </g></g>
  <g class="pet-happy" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round">
    <path d="M${lx - 4} ${y + 1.5} q4 -5.5 8 0"/>
    <path d="M${rx - 4} ${y + 1.5} q4 -5.5 8 0"/>
  </g>
  <g class="pet-sleep" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round">
    <path d="M${lx - 4} ${y} q4 3.5 8 0"/>
    <path d="M${rx - 4} ${y} q4 3.5 8 0"/>
  </g>`;

const blush = (lx, rx, y, rx2 = 4.6) => `
  <ellipse cx="${lx}" cy="${y}" rx="${rx2}" ry="${rx2 * 0.6}" fill="${BLUSH}" opacity=".55"/>
  <ellipse cx="${rx}" cy="${y}" rx="${rx2}" ry="${rx2 * 0.6}" fill="${BLUSH}" opacity=".55"/>`;

const tailStroke = (d, outline, fill, width = 7) => `
  <path d="${d}" fill="none" stroke="${outline}" stroke-width="${width + 4.4}" stroke-linecap="round"/>
  <path d="${d}" fill="none" stroke="${fill}" stroke-width="${width}" stroke-linecap="round"/>`;

const SHAPES = {
  cat(c) {
    return `
      <g class="pet-tail">${tailStroke('M72 84 C94 82 96 60 85 51', c.dark, c.body)}</g>
      <g class="pet-bob">
        <ellipse cx="50" cy="77" rx="25" ry="19" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <ellipse cx="50" cy="81" rx="14" ry="11" fill="${c.belly}"/>
        <ellipse cx="40" cy="93" rx="7.5" ry="4.6" fill="${c.belly}" stroke="${c.dark}" stroke-width="2"/>
        <ellipse cx="60" cy="93" rx="7.5" ry="4.6" fill="${c.belly}" stroke="${c.dark}" stroke-width="2"/>
        <g class="pet-head">
          <path d="M28 38 L30 13 L48 27 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M72 38 L70 13 L52 27 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M32.5 31 L33.5 20 L42.5 27.5 Z" fill="${c.inner}"/>
          <path d="M67.5 31 L66.5 20 L57.5 27.5 Z" fill="${c.inner}"/>
          <ellipse cx="50" cy="45" rx="26" ry="21.5" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
          <g stroke="${c.stripe}" stroke-width="2.6" stroke-linecap="round">
            <path d="M50 25 v6"/><path d="M43.5 26.5 l1.6 5"/><path d="M56.5 26.5 l-1.6 5"/>
          </g>
          ${eyes(40.5, 59.5, 46)}
          ${blush(32.5, 67.5, 53.5)}
          <path d="M48.3 50.6 h3.4 l-1.7 2 z" fill="${c.inner}" stroke="${c.inner}" stroke-width="1" stroke-linejoin="round"/>
          <path d="M46 53.4 q2 2.6 4 0 q2 2.6 4 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
          <g stroke="${c.dark}" stroke-width="1.1" stroke-linecap="round" opacity=".55">
            <path d="M29 50 l-10 -2"/><path d="M29 54 l-9.5 2.4"/><path d="M71 50 l10 -2"/><path d="M71 54 l9.5 2.4"/>
          </g>
        </g>
      </g>`;
  },

  dog(c) {
    return `
      <g class="pet-tail">${tailStroke('M72 80 C84 76 87 65 83 57', c.dark, c.body, 7.5)}</g>
      <g class="pet-bob">
        <ellipse cx="50" cy="78" rx="24.5" ry="18" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <ellipse cx="61" cy="73" rx="8" ry="6" fill="${c.spot}"/>
        <ellipse cx="40" cy="93" rx="7.5" ry="4.6" fill="${c.snout}" stroke="${c.dark}" stroke-width="2"/>
        <ellipse cx="60" cy="93" rx="7.5" ry="4.6" fill="${c.snout}" stroke="${c.dark}" stroke-width="2"/>
        <g class="pet-head">
          <ellipse cx="50" cy="44" rx="25" ry="21.5" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
          <g class="pet-ears">
            <path class="ear-l" d="M31 30 C17 31 14 54 23 61 C30 64 34 50 35 39 Z" fill="${c.ear}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
            <path class="ear-r" d="M69 30 C83 31 86 54 77 61 C70 64 66 50 65 39 Z" fill="${c.ear}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
          </g>
          <ellipse cx="61" cy="36" rx="6" ry="4.5" fill="${c.spot}"/>
          ${eyes(40, 60, 43)}
          ${blush(32, 68, 51)}
          <ellipse cx="50" cy="54" rx="11.5" ry="8.5" fill="${c.snout}"/>
          <ellipse cx="50" cy="50.5" rx="4.4" ry="3.2" fill="${INK}"/>
          <circle cx="48.6" cy="49.6" r="1.1" fill="#fff" opacity=".8"/>
          <path d="M50 53.6 v1.6 M45.6 55.4 q2.2 2.6 4.4 0 q2.2 2.6 4.4 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
          <path class="pet-tongue" d="M48 57.4 q2 4.6 4 0 z" fill="#f47f86"/>
        </g>
      </g>`;
  },

  hamster(c) {
    return `
      <g class="pet-bob">
        <g class="pet-ears">
          <circle cx="29" cy="42" r="7.5" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
          <circle cx="71" cy="42" r="7.5" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
          <circle cx="29" cy="42" r="4" fill="${c.inner}"/>
          <circle cx="71" cy="42" r="4" fill="${c.inner}"/>
        </g>
        <ellipse cx="50" cy="67" rx="31" ry="28.5" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <ellipse cx="50" cy="77" rx="20" ry="16.5" fill="${c.belly}"/>
        <g class="pet-head">
          <g class="pet-cheeks">
            <ellipse cx="31" cy="65" rx="9" ry="7.5" fill="${c.belly}"/>
            <ellipse cx="69" cy="65" rx="9" ry="7.5" fill="${c.belly}"/>
          </g>
          ${eyes(40, 60, 58, 4)}
          ${blush(31.5, 68.5, 67, 4.4)}
          <ellipse cx="50" cy="63.6" rx="2.4" ry="1.7" fill="#e98585"/>
          <path d="M47.4 66.4 q1.3 1.7 2.6 0 q1.3 1.7 2.6 0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
        </g>
        <ellipse cx="43" cy="80" rx="4" ry="3" fill="${c.body}" stroke="${c.dark}" stroke-width="1.6"/>
        <ellipse cx="57" cy="80" rx="4" ry="3" fill="${c.body}" stroke="${c.dark}" stroke-width="1.6"/>
        <ellipse cx="37" cy="94" rx="6" ry="3.6" fill="${c.belly}" stroke="${c.dark}" stroke-width="1.8"/>
        <ellipse cx="63" cy="94" rx="6" ry="3.6" fill="${c.belly}" stroke="${c.dark}" stroke-width="1.8"/>
      </g>`;
  },

  chicken(c) {
    return `
      <g stroke="#ea8a25" stroke-width="2.4" stroke-linecap="round" fill="none">
        <path d="M42 89 v6 M42 95 l-4.5 2.4 M42 95 l4.5 2.4"/>
        <path d="M58 89 v6 M58 95 l-4.5 2.4 M58 95 l4.5 2.4"/>
      </g>
      <g class="pet-bob">
        <path d="M40 38 q0 -12 9 -7 q4 -11 11 -1 q8 -4 5 8 z" fill="${c.comb}" stroke="#c4473f" stroke-width="2" stroke-linejoin="round"/>
        <g class="pet-wings">
          <ellipse class="wing-l" cx="23.5" cy="66" rx="8.5" ry="12.5" fill="${c.wing}" stroke="${c.dark}" stroke-width="2"/>
          <ellipse class="wing-r" cx="76.5" cy="66" rx="8.5" ry="12.5" fill="${c.wing}" stroke="${c.dark}" stroke-width="2"/>
        </g>
        <ellipse cx="50" cy="63" rx="28" ry="28.5" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <path d="M44 36.5 q4 -7 8 -3" fill="none" stroke="${c.dark}" stroke-width="2" stroke-linecap="round"/>
        <g class="pet-head">
          ${eyes(40.5, 59.5, 56)}
          ${blush(32, 68, 64)}
          <path d="M45.4 61.4 L54.6 61.4 L50 67.6 Z" fill="${c.beak}" stroke="#d27a1d" stroke-width="1.6" stroke-linejoin="round"/>
        </g>
      </g>`;
  },

  // The chick, grown up. Same front-on pose and the same moving parts as the
  // chick (bob, flapping wings, head), so everything the room does with a
  // chick it does with a hen: a fuller body, a tall comb and a wattle, a fan of
  // tail feathers behind, a pale breast (left plain: feather marks there read
  // as a second, sleeping face).
  hen(c) {
    return `
      <g stroke="#e08422" stroke-width="2.6" stroke-linecap="round" fill="none">
        <path d="M43 86 v8 M43 94 l-5 2.6 M43 94 l5 2.6"/>
        <path d="M57 86 v8 M57 94 l-5 2.6 M57 94 l5 2.6"/>
      </g>
      <g class="pet-bob">
        <path d="M66 58 q8 -26 20 -24 q-1 9 -6 15 q9 -6 13 0 q-3 7 -10 11 q8 0 8 6 q-9 6 -22 4 z" fill="${c.tail}" stroke="${c.dark}" stroke-width="2" stroke-linejoin="round"/>
        <g class="pet-wings">
          <ellipse class="wing-l" cx="22" cy="68" rx="8.5" ry="14" fill="${c.wing}" stroke="${c.dark}" stroke-width="2"/>
          <ellipse class="wing-r" cx="78" cy="68" rx="8.5" ry="14" fill="${c.wing}" stroke="${c.dark}" stroke-width="2"/>
        </g>
        <path d="M50 44 C68 44 79 55 79 68 C79 81 66 89 50 89 C34 89 21 81 21 68 C21 55 32 44 50 44 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <ellipse cx="50" cy="73" rx="17" ry="13" fill="${c.belly}"/>
        <path d="M40.5 25 q-2 -10 6 -7 q3 -10 9.5 -2 q7.5 -5 6 6 q-1 4 -5 4 h-12.5 q-3.5 0 -4 -1 z" fill="${c.comb}" stroke="#c23b32" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="50" cy="39" r="16" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <g class="pet-head">
          ${eyes(43.5, 56.5, 37.5, 3.9)}
          ${blush(37.5, 62.5, 44, 3.6)}
          <path d="M45.6 42.6 L54.4 42.6 L50 48.6 Z" fill="${c.beak}" stroke="#d27a1d" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M47.6 49 q2.4 8 4.8 0 z" fill="${c.comb}" stroke="#c23b32" stroke-width="1.4" stroke-linejoin="round"/>
        </g>
      </g>`;
  },

  fish(c) {
    // Side on, facing left; the bowl gives it its room.
    return `
      <g class="pet-bob">
        <g class="pet-tail"><path d="M68 50 L88 34 Q83 50 88 66 Z" fill="${c.fin}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/></g>
        <path d="M38 36 Q50 22 61 36 Z" fill="${c.fin}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
        <ellipse cx="48" cy="50" rx="23" ry="17" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <g fill="none" stroke="${c.scale}" stroke-width="2" stroke-linecap="round">
          <path d="M52 44 q3 4 0 8"/><path d="M58 42 q3 5 0 10"/><path d="M58 52 q3 4 0 8"/>
        </g>
        <path d="M46 56 q6 8 12 1 q-5 -2 -12 -1 z" fill="${c.fin}" stroke="${c.dark}" stroke-width="1.8" stroke-linejoin="round"/>
        <g class="pet-head">
          <g class="pet-look"><g class="pet-eyes">
            <circle cx="37" cy="46" r="5.2" fill="${INK}"/>
            <circle cx="35.3" cy="44.2" r="1.9" fill="#fff"/>
            <circle cx="38.8" cy="47.8" r=".9" fill="#fff"/>
          </g></g>
          <path class="pet-happy" d="M32.6 47 q4.4 -5.6 8.8 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
          <path class="pet-sleep" d="M32.6 46 q4.4 3.6 8.8 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
          <ellipse cx="38" cy="55" rx="4.2" ry="2.6" fill="${BLUSH}" opacity=".55"/>
          <ellipse cx="27" cy="52" rx="2.2" ry="2.6" fill="none" stroke="${INK}" stroke-width="1.6"/>
        </g>
      </g>`;
  },

  rabbit(c) {
    return `
      <circle cx="73" cy="83" r="6.5" fill="${c.belly}" stroke="${c.dark}" stroke-width="2"/>
      <g class="pet-bob">
        <ellipse cx="50" cy="78" rx="23.5" ry="18" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <ellipse cx="50" cy="82" rx="13" ry="10.5" fill="${c.belly}"/>
        <ellipse cx="40" cy="93" rx="8" ry="4.6" fill="${c.belly}" stroke="${c.dark}" stroke-width="2"/>
        <ellipse cx="60" cy="93" rx="8" ry="4.6" fill="${c.belly}" stroke="${c.dark}" stroke-width="2"/>
        <g class="pet-head">
          <g class="pet-ears">
            <path d="M33 34 C25 12 31 -1 38 2 C45 5 46 20 44 31 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M67 34 C75 12 69 -1 62 2 C55 5 54 20 56 31 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M36 28 C32 16 34 8 37.5 8 C41 9 41.5 19 40.5 28 Z" fill="${c.inner}"/>
            <path d="M64 28 C68 16 66 8 62.5 8 C59 9 58.5 19 59.5 28 Z" fill="${c.inner}"/>
          </g>
          <ellipse cx="50" cy="47" rx="24.5" ry="20.5" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
          ${eyes(41, 59, 46)}
          ${blush(33, 67, 53.5)}
          <path d="M48.2 50.8 h3.6 l-1.8 2.1 z" fill="${c.inner}" stroke="${c.inner}" stroke-width="1" stroke-linejoin="round"/>
          <path d="M46 54 q2 2.4 4 0 q2 2.4 4 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
          <path d="M48.4 55.2 h3.2 v3 q-1.6 1 -3.2 0 z" fill="#fff" stroke="${c.dark}" stroke-width=".9" stroke-linejoin="round"/>
        </g>
      </g>`;
  },

  koala(c) {
    return `
      <g class="pet-bob">
        <ellipse cx="50" cy="79" rx="23" ry="17.5" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <ellipse cx="50" cy="83" rx="13" ry="10" fill="${c.belly}"/>
        <ellipse cx="40" cy="93" rx="7.5" ry="4.6" fill="${c.body}" stroke="${c.dark}" stroke-width="2"/>
        <ellipse cx="60" cy="93" rx="7.5" ry="4.6" fill="${c.body}" stroke="${c.dark}" stroke-width="2"/>
        <g class="pet-head">
          <g class="pet-ears">
            <circle cx="26" cy="33" r="12" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
            <circle cx="74" cy="33" r="12" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
            <circle cx="26.5" cy="34" r="6.5" fill="${c.inner}"/>
            <circle cx="73.5" cy="34" r="6.5" fill="${c.inner}"/>
          </g>
          <ellipse cx="50" cy="46" rx="25.5" ry="21" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
          ${eyes(39, 61, 45)}
          ${blush(31.5, 68.5, 53)}
          <ellipse cx="50" cy="50" rx="5.2" ry="6.6" fill="${c.nose}"/>
          <ellipse cx="48.4" cy="47" rx="1.5" ry="2" fill="#fff" opacity=".55"/>
          <path d="M46.6 58.4 q3.4 2.6 6.8 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
        </g>
      </g>`;
  },

  penguin(c) {
    return `
      <g fill="${c.beak}" stroke="#d27a1d" stroke-width="1.8" stroke-linejoin="round">
        <ellipse cx="40" cy="94" rx="8" ry="3.6"/><ellipse cx="60" cy="94" rx="8" ry="3.6"/>
      </g>
      <g class="pet-bob">
        <g class="pet-wings">
          <path class="wing-l" d="M27 52 C15 60 14 76 21 82 C27 78 30 66 31 56 Z" fill="${c.wing}" stroke="${c.dark}" stroke-width="2" stroke-linejoin="round"/>
          <path class="wing-r" d="M73 52 C85 60 86 76 79 82 C73 78 70 66 69 56 Z" fill="${c.wing}" stroke="${c.dark}" stroke-width="2" stroke-linejoin="round"/>
        </g>
        <path d="M50 20 C70 20 77 42 77 62 C77 82 66 93 50 93 C34 93 23 82 23 62 C23 42 30 20 50 20 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <path d="M50 37 C41 30 31 37 32.5 49 C29 62 33 89 50 89 C67 89 71 62 67.5 49 C69 37 59 30 50 37 Z" fill="${c.belly}"/>
        <g class="pet-head">
          ${eyes(41, 59, 46)}
          ${blush(34, 66, 54)}
          <path d="M45 50.6 L55 50.6 L50 57 Z" fill="${c.beak}" stroke="#d27a1d" stroke-width="1.6" stroke-linejoin="round"/>
        </g>
      </g>`;
  },

  fox(c) {
    return `
      <g class="pet-tail">
        <path d="M70 86 C96 88 99 62 86 50 C83 62 78 72 68 76 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M86 50 C92 56 94 63 92 70 C88 66 85 60 83.5 57 Z" fill="${c.belly}"/>
      </g>
      <g class="pet-bob">
        <ellipse cx="50" cy="78" rx="23.5" ry="18" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2"/>
        <ellipse cx="50" cy="82" rx="12.5" ry="10.5" fill="${c.belly}"/>
        <ellipse cx="40" cy="93" rx="7.5" ry="4.6" fill="${c.tip}" stroke="${c.dark}" stroke-width="2"/>
        <ellipse cx="60" cy="93" rx="7.5" ry="4.6" fill="${c.tip}" stroke="${c.dark}" stroke-width="2"/>
        <g class="pet-head">
          <path d="M26 40 L27 10 L48 28 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M74 40 L73 10 L52 28 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M30.5 30 L31 18 L41 27 Z" fill="${c.tip}"/>
          <path d="M69.5 30 L69 18 L59 27 Z" fill="${c.tip}"/>
          <path d="M50 25 C66 25 78 36 77 47 C76 57 62 66 50 67 C38 66 24 57 23 47 C22 36 34 25 50 25 Z" fill="${c.body}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M25 49 C32 49 40 53 50 53 C60 53 68 49 75 49 C73 58 61 65.2 50 66 C39 65.2 27 58 25 49 Z" fill="${c.belly}"/>
          ${eyes(40, 60, 44)}
          ${blush(32, 68, 55)}
          <ellipse cx="50" cy="54.4" rx="3.4" ry="2.5" fill="${INK}"/>
          <path d="M46 58.6 q2 2.4 4 0 q2 2.4 4 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
        </g>
      </g>`;
  },
};

/** One pet, in its own 100 × 100 box. `variant` is 'plain' or 'rare'. */
/** What a pet looks like at a stage: a chick that has grown up is a hen. */
export const lookOf = (species, stage) => (species === 'chicken' && stage === 'grown' ? 'hen' : species);

export function petMarkup(species, variant = 'plain', stage = null) {
  const look = lookOf(species, stage);
  const draw = SHAPES[look] || SHAPES.cat;
  const paint = (variant === 'rare' ? RARE : PALETTE)[look] || PALETTE.cat;
  return `<g class="pet pet-${species}${look !== species ? ` is-${look}` : ''}${variant === 'rare' ? ' is-rare' : ''}">${draw(paint)}</g>`;
}

/** A pet's portrait, as a whole small SVG — for buttons, the toast and the corner buddy. */
export function petIcon(species, label = '', variant = 'plain', stage = null) {
  const role = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="pet-icon" viewBox="0 6 100 94" ${role}>${petMarkup(species, variant, stage)}</svg>`;
}

/** A pet not yet found, for the pet book: its outline, filled in one flat colour. */
export function petSilhouette(species) {
  return `<svg class="pet-icon is-unknown" viewBox="0 6 100 94" aria-hidden="true"><g class="pet-shadow">${petMarkup(species)}</g></svg>`;
}

/** How big each stage stands, against the grown-up size. */
export const STAGE_SCALE = { baby: 0.66, kid: 0.83, grown: 1 };

// ── Eggs ──────────────────────────────────────────────────────────────────

const EGGS = {
  dog: { shell: '#f3dfc4', mark: '#c79566', pattern: 'paws' },
  cat: { shell: '#fbd9de', mark: '#f1a9b5', pattern: 'stripes' },
  hamster: { shell: '#fbe6b9', mark: '#c99a4f', pattern: 'seeds' },
  chicken: { shell: '#fff8ec', mark: '#e3c79c', pattern: 'speckles' },
  fish: { shell: '#cdeef0', mark: '#8fd0d6', pattern: 'scales' },
  rabbit: { shell: '#e7f3dc', mark: '#f2994a', pattern: 'carrots' },
  koala: { shell: '#e6e9ee', mark: '#7fb98a', pattern: 'leaves' },
  penguin: { shell: '#cfe0f5', mark: '#ffffff', pattern: 'snow' },
  fox: { shell: '#fde3c8', mark: '#ee8f4a', pattern: 'zigzag' },
};

function eggPattern(kind, mark) {
  switch (kind) {
    case 'paws':
      return [
        [42, 50],
        [58, 66],
      ]
        .map(
          ([x, y]) => `
          <g fill="${mark}">
            <ellipse cx="${x}" cy="${y}" rx="4.2" ry="3.6"/>
            <circle cx="${x - 4.6}" cy="${y - 4.4}" r="1.6"/><circle cx="${x - 1.6}" cy="${y - 6.2}" r="1.6"/>
            <circle cx="${x + 1.8}" cy="${y - 6.2}" r="1.6"/><circle cx="${x + 4.8}" cy="${y - 4.4}" r="1.6"/>
          </g>`,
        )
        .join('');
    case 'stripes':
      return `<g fill="none" stroke="${mark}" stroke-width="3.2" stroke-linecap="round">
        <path d="M34 48 q16 6 32 0"/><path d="M31 62 q19 7 38 0"/><path d="M34 76 q16 5 32 0"/></g>`;
    case 'seeds':
      return `<g fill="${mark}">
        ${[
          [40, 46, -20],
          [58, 52, 25],
          [46, 64, 10],
          [62, 72, -15],
          [38, 76, 30],
        ]
          .map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="4" transform="rotate(${r} ${x} ${y})"/>`)
          .join('')}</g>`;
    case 'speckles':
      return `<g fill="${mark}">
        ${[
          [40, 44, 1.6],
          [57, 48, 1.2],
          [48, 58, 1.8],
          [63, 62, 1.4],
          [37, 66, 1.3],
          [52, 74, 1.5],
          [44, 80, 1.1],
        ]
          .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`)
          .join('')}</g>`;
    case 'scales':
      return `<g fill="none" stroke="${mark}" stroke-width="2.2" stroke-linecap="round">
        <path d="M34 54 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0"/>
        <path d="M32 66 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0"/>
        <path d="M36 78 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0"/></g>`;
    case 'carrots':
      return [
        [40, 44, -18],
        [60, 54, 20],
        [42, 68, 12],
        [61, 78, -14],
      ]
        .map(
          ([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><path d="M${x - 3} ${y - 3} h6 l-3 10 z" fill="${mark}"/>
            <path d="M${x} ${y - 3} l-2 -4 M${x} ${y - 3} v-4.6 M${x} ${y - 3} l2 -4" stroke="#6fae69" stroke-width="1.5" stroke-linecap="round"/></g>`,
        )
        .join('');
    case 'leaves':
      return `<g fill="${mark}">${[
        [40, 46, -35],
        [59, 50, 30],
        [47, 62, 80],
        [62, 70, -20],
        [38, 74, 20],
        [52, 80, -60],
      ]
        .map(([x, y, r]) => `<path d="M${x} ${y - 6} q5 6 0 12 q-5 -6 0 -12 z" transform="rotate(${r} ${x} ${y})"/>`)
        .join('')}</g>`;
    case 'snow':
      return `<g stroke="${mark}" stroke-width="1.7" stroke-linecap="round">${[
        [40, 46, 4.2],
        [60, 52, 3.4],
        [46, 64, 3.8],
        [63, 72, 4.2],
        [37, 76, 3.2],
        [52, 82, 3],
      ]
        .map(([x, y, r]) => [0, 60, 120].map((a) => `<path d="M${x - r} ${y} h${r * 2}" transform="rotate(${a} ${x} ${y})"/>`).join(''))
        .join('')}</g>`;
    case 'zigzag':
      return `<g fill="none" stroke="${mark}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M30 50 l7 -6 l7 6 l7 -6 l7 6 l7 -6 l7 6"/><path d="M24 68 l7 -6 l7 6 l7 -6 l7 6 l7 -6 l7 6 l7 -6"/><path d="M32 84 l7 -6 l7 6 l7 -6 l7 6 l7 -6"/></g>`;
    default:
      return '';
  }
}

const EGG_PATH = 'M50 22 C70 22 80 52 80 66 C80 84 66 94 50 94 C34 94 20 84 20 66 C20 52 30 22 50 22 Z';

/**
 * An egg in its own 100 × 100 box. `crack` 0–3 draws the cracks that come with
 * warmth; the top half is its own group so it can fly off when it hatches.
 */
export function eggMarkup(species, crack = 0) {
  const e = EGGS[species] || EGGS.chicken;
  const id = `egg-clip-${species}`;
  const cracks = [
    '',
    'M44 40 l4 5 l-3 4',
    'M44 40 l4 5 l-3 4 M58 52 l-4 4 l3 4 l-3 3',
    'M28 58 l7 -4 l6 5 l7 -5 l6 5 l7 -5 l6 4 l5 -2',
  ];
  return `
    <g class="egg egg-${species}">
      <defs><clipPath id="${id}"><path d="${EGG_PATH}"/></clipPath></defs>
      <ellipse class="egg-shadow" cx="50" cy="95" rx="22" ry="4" fill="rgba(60,40,20,.14)"/>
      <g class="egg-body">
        <path d="${EGG_PATH}" fill="${e.shell}" stroke="#a88a6c" stroke-width="2.2"/>
        <g clip-path="url(#${id})">${eggPattern(e.pattern, e.mark)}</g>
        <ellipse cx="38" cy="40" rx="5" ry="9" fill="#fff" opacity=".55" transform="rotate(20 38 40)"/>
        <path class="egg-crack" d="${cracks[Math.max(0, Math.min(3, crack))]}" fill="none" stroke="#7a5d43" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </g>`;
}

/** The two halves of an egg breaking open, for the hatching moment. */
export function eggHalves(species) {
  const e = EGGS[species] || EGGS.chicken;
  const zig = 'L28 58 L35 54 L41 59 L48 54 L54 59 L61 54 L67 58 L72 56';
  return `
    <g class="egg-bottom">
      <path d="M20 66 C20 62 22 59 24 57 ${zig} C78 59 80 62 80 66 C80 84 66 94 50 94 C34 94 20 84 20 66 Z" fill="${e.shell}" stroke="#a88a6c" stroke-width="2.2" stroke-linejoin="round"/>
    </g>
    <g class="egg-top">
      <path d="M24 57 ${zig} C76 46 68 22 50 22 C32 22 24 46 24 57 Z" fill="${e.shell}" stroke="#a88a6c" stroke-width="2.2" stroke-linejoin="round"/>
    </g>`;
}

// ── Food ──────────────────────────────────────────────────────────────────

const FOOD = {
  berry: `<path d="M50 44 C62 44 66 56 58 66 C54 71 46 71 42 66 C34 56 38 44 50 44 Z" fill="#f2546a" stroke="#b9324a" stroke-width="2"/>
    <g fill="#ffe08a"><circle cx="46" cy="53" r="1.1"/><circle cx="54" cy="52" r="1.1"/><circle cx="50" cy="59" r="1.1"/><circle cx="45" cy="61" r="1"/><circle cx="55" cy="60" r="1"/></g>
    <path d="M42 45 q8 -8 16 0 q-8 3 -16 0 z" fill="#5fae5b" stroke="#3d8a3e" stroke-width="1.6"/>`,
  cookie: `<circle cx="50" cy="56" r="14" fill="#e6b36f" stroke="#a8743b" stroke-width="2"/>
    <g fill="#6b4226"><circle cx="45" cy="51" r="2.2"/><circle cx="55" cy="54" r="2.2"/><circle cx="48" cy="61" r="2"/><circle cx="56" cy="62" r="1.6"/></g>`,
  cake: `<path d="M34 64 L50 44 L66 64 Z" fill="#fff4e6" stroke="#c99b76" stroke-width="2" stroke-linejoin="round"/>
    <path d="M34 64 L66 64 L66 70 L34 70 Z" fill="#f6b2c0" stroke="#c99b76" stroke-width="2"/>
    <path d="M40 57 L60 57" stroke="#f6b2c0" stroke-width="3"/><circle cx="50" cy="43" r="3.6" fill="#f2546a"/>`,
  fishtreat: `<path d="M34 56 C40 46 56 46 62 56 C56 66 40 66 34 56 Z" fill="#9cc7e0" stroke="#5d8fae" stroke-width="2"/>
    <path d="M62 56 L70 49 L70 63 Z" fill="#9cc7e0" stroke="#5d8fae" stroke-width="2" stroke-linejoin="round"/><circle cx="42" cy="54" r="1.6" fill="#2c3e50"/>`,
  bone: `<g fill="#c7a882"><circle cx="36" cy="49" r="5.6"/><circle cx="36" cy="58" r="5.6"/><circle cx="64" cy="49" r="5.6"/><circle cx="64" cy="58" r="5.6"/></g>
    <path d="M36 53.5 h28" stroke="#c7a882" stroke-width="10" stroke-linecap="round"/>
    <g fill="#fff6e8"><circle cx="36" cy="49" r="3.8"/><circle cx="36" cy="58" r="3.8"/><circle cx="64" cy="49" r="3.8"/><circle cx="64" cy="58" r="3.8"/></g>
    <path d="M36 53.5 h28" stroke="#fff6e8" stroke-width="6.6" stroke-linecap="round"/>`,
  seeds: `<g fill="#8a6a4a" stroke="#4e3a28" stroke-width="1.2">${[
    [42, 56, -30],
    [50, 52, 10],
    [58, 57, 35],
    [46, 62, 60],
    [55, 63, -10],
  ]
    .map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="2.8" ry="5" transform="rotate(${r} ${x} ${y})"/>`)
    .join('')}</g>`,
  corn: `<ellipse cx="50" cy="56" rx="8" ry="15" fill="#ffd34d" stroke="#d49a1c" stroke-width="2"/>
    <g fill="#f5b81f">${[48, 54, 60, 66].map((y) => `<circle cx="47" cy="${y - 4}" r="1.6"/><circle cx="53" cy="${y - 4}" r="1.6"/>`).join('')}</g>
    <path d="M42 66 q-6 -10 -2 -20 q6 10 10 24 z M58 66 q6 -10 2 -20 q-6 10 -10 24 z" fill="#7cc16a" stroke="#4f9a44" stroke-width="1.6"/>`,
  carrot: `<path d="M38 50 C46 46 52 48 54 52 L66 70 C60 70 46 62 38 50 Z" fill="#f2994a" stroke="#c96a1c" stroke-width="2" stroke-linejoin="round"/>
    <path d="M46 55 l4 -2 M51 61 l4 -2" stroke="#c96a1c" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M40 50 q-8 -2 -8 -10 q8 0 9 8 q0 -8 6 -11 q3 7 -4 12 z" fill="#7cc16a" stroke="#4f9a44" stroke-width="1.6" stroke-linejoin="round"/>`,
  leaves: `<path d="M50 70 V46" stroke="#8a6a4a" stroke-width="2" stroke-linecap="round"/>
    <g fill="#8fcf9a" stroke="#4f9a5c" stroke-width="1.6" stroke-linejoin="round">
      <path d="M50 48 q-3 -7 0 -12 q3 5 0 12 z"/><path d="M50 54 q-12 -1 -15 -9 q11 0 15 9 z"/><path d="M50 54 q12 -1 15 -9 q-11 0 -15 9 z"/>
      <path d="M50 64 q-12 0 -16 -8 q12 -1 16 8 z"/><path d="M50 64 q12 0 16 -8 q-12 -1 -16 8 z"/></g>`,
  shrimp: `<path d="M36 60 C34 48 46 42 56 46 C64 49 66 58 60 63 C56 66 50 64 50 60 C50 57 54 56 55 58" fill="#ffab9a" stroke="#d96f5e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M36 60 l-5 5 M36 60 l-1 7" stroke="#d96f5e" stroke-width="2" stroke-linecap="round"/>
    <path d="M42 48 q2 6 -2 10 M48 46 q2 6 -1 11" stroke="#d96f5e" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="57" cy="52" r="1.3" fill="#2c3e50"/>`,
  apple: `<path d="M50 48 C58 42 66 48 65 58 C64 67 58 71 50 69 C42 71 36 67 35 58 C34 48 42 42 50 48 Z" fill="#ef5b5b" stroke="#b93a3a" stroke-width="2"/>
    <path d="M50 48 q0 -5 3 -8" stroke="#6b4226" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M53 42 q6 -4 9 0 q-5 3 -9 0 z" fill="#7cc16a" stroke="#4f9a44" stroke-width="1.4"/>
    <ellipse cx="42" cy="54" rx="2" ry="3.4" fill="#fff" opacity=".5" transform="rotate(20 42 54)"/>`,
  watermelon: `<path d="M33 50 A17 17 0 0 0 67 50 Z" fill="#5fae5b" stroke="#3d8a3e" stroke-width="2" stroke-linejoin="round"/>
    <path d="M36 50 A14 14 0 0 0 64 50 Z" fill="#f4f7e8"/>
    <path d="M38 50 A12 12 0 0 0 62 50 Z" fill="#ff6b7a"/>
    <g fill="#3b2b2b"><ellipse cx="44" cy="54" rx="1" ry="1.6"/><ellipse cx="50" cy="57" rx="1" ry="1.6"/><ellipse cx="56" cy="54" rx="1" ry="1.6"/><ellipse cx="50" cy="52" rx="1" ry="1.6"/></g>
    <path d="M40 51 h20" stroke="#fff" stroke-width="1.2" opacity=".5" stroke-linecap="round"/>`,
  donut: `<circle cx="50" cy="56" r="15" fill="#e6b36f" stroke="#a8743b" stroke-width="2"/>
    <path d="M50 43 c5 0 9 2 11 5 c2 2 1 4 3 6 c1 3 -1 5 -2 8 c-2 4 -7 6 -12 6 c-5 0 -9 -2 -11 -5 c-2 -3 0 -5 -2 -8 c-1 -4 1 -7 3 -9 c3 -2 6 -3 10 -3 z" fill="#f7a1c4" stroke="#d96f9a" stroke-width="1.4"/>
    <circle cx="50" cy="56" r="5" fill="#fff8ee" stroke="#a8743b" stroke-width="1.6"/>
    <g stroke-width="1.6" stroke-linecap="round"><path d="M43 48 l2 1" stroke="#ffe066"/><path d="M57 49 l-1 2" stroke="#7fb7e6"/><path d="M42 59 l2 -1" stroke="#7fb7e6"/><path d="M56 62 l2 1" stroke="#ffe066"/><path d="M50 46 l1 -1" stroke="#fff"/><path d="M60 57 l1 2" stroke="#fff"/></g>`,
  icecream: `<path d="M42 56 L58 56 L50 74 Z" fill="#e6b36f" stroke="#a8743b" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M44 60 l9 0 M45.5 64 l6 0 M46 57 l7 10 M52 57 l-5 8" stroke="#a8743b" stroke-width=".9" opacity=".7"/>
    <circle cx="50" cy="52" r="8.5" fill="#f7a1c4" stroke="#d96f9a" stroke-width="1.8"/>
    <circle cx="50" cy="43" r="7" fill="#fff4d6" stroke="#d8c39a" stroke-width="1.8"/>
    <circle cx="51" cy="35.5" r="2.6" fill="#e2384f" stroke="#a8253a" stroke-width="1"/>
    <ellipse cx="46.5" cy="41" rx="2" ry="1.2" fill="#fff" opacity=".7"/>`,
  cupcake: `<path d="M39 58 h22 l-3 14 h-16 z" fill="#8fc3ea" stroke="#5c86b8" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M44 58 l1 14 M50 58 v14 M56 58 l-1 14" stroke="#5c86b8" stroke-width="1" opacity=".6"/>
    <path d="M37 58 q-1 -7 6 -8 q1 -7 7 -7 q6 0 7 7 q7 1 6 8 z" fill="#fff0f6" stroke="#e091b0" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M42 54 q8 3 16 0" fill="none" stroke="#e091b0" stroke-width="1" opacity=".7"/>
    <circle cx="50" cy="40.5" r="2.8" fill="#e2384f" stroke="#a8253a" stroke-width="1"/>
    <g stroke-width="1.4" stroke-linecap="round"><path d="M44 51 l1 -1" stroke="#7fb7e6"/><path d="M55 50 l1 1" stroke="#ffcf3f"/><path d="M50 48 l1 1" stroke="#79bf7a"/></g>`,
  pizza: `<path d="M36 47 L64 47 L50 73 Z" fill="#ffd36b" stroke="#d49a1c" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M34 47 q16 -6 32 0 l-1 3 q-15 -5 -30 0 z" fill="#d8964a" stroke="#a8743b" stroke-width="1.6" stroke-linejoin="round"/>
    <g fill="#e2574c" stroke="#b93a3a" stroke-width="1"><circle cx="45" cy="53" r="3"/><circle cx="55" cy="54" r="2.8"/><circle cx="50" cy="62" r="2.6"/></g>
    <path d="M58 52 q1 5 -1 7" stroke="#ffe7a0" stroke-width="2" fill="none" stroke-linecap="round"/>
    <g fill="#5fae5b"><circle cx="49" cy="51" r=".9"/><circle cx="53" cy="59" r=".9"/></g>`,
  pancakes: `${[66, 60, 54]
    .map((y) => `<ellipse cx="50" cy="${y}" rx="16" ry="4.6" fill="#e6b36f" stroke="#a8743b" stroke-width="1.6"/><path d="M35 ${y} q15 4 30 0" fill="none" stroke="#c98d4a" stroke-width="1"/>`)
    .join('')}
    <path d="M38 53 q6 -4 13 -2 q8 -2 12 2 q-1 3 -3 2 l0 5 q-1 2 -2 0 l0 -4 q-8 2 -17 0 l0 3 q-1 2 -2 0 z" fill="#a8622a" opacity=".85"/>
    <rect x="46" y="46" width="8" height="5" rx="1.4" fill="#ffe7a0" stroke="#d9b54a" stroke-width="1"/>`,
  flakes: `<g fill="#f59a5a" stroke="#c66a30" stroke-width="1.2">
    <path d="M40 50 l6 -2 l2 5 l-6 2 z"/><path d="M52 46 l6 1 l-1 5 l-6 -1 z"/><path d="M46 58 l6 -1 l1 5 l-6 1 z"/><path d="M58 56 l5 3 l-3 4 l-5 -3 z"/></g>`,
};

/** A snack in its own 100 × 100 box (it sits centred around 50, 56). */
export function foodMarkup(look) {
  return `<g class="food food-${look}">${FOOD[look] || FOOD.cookie}</g>`;
}

export function foodIcon(look) {
  return `<svg class="food-icon" viewBox="28 36 46 40" aria-hidden="true">${foodMarkup(look)}</svg>`;
}

// ── The room ──────────────────────────────────────────────────────────────

const WALLS = {
  plain: { fill: '#fbf1e2', pattern: '' },
  'wall-mint': {
    fill: 'url(#wall-mint)',
    pattern: `<pattern id="wall-mint" width="28" height="200" patternUnits="userSpaceOnUse">
      <rect width="28" height="200" fill="#e4f3ea"/><rect width="12" height="200" fill="#d3ebde"/></pattern>`,
  },
  'wall-dots': {
    fill: 'url(#wall-dots)',
    pattern: `<pattern id="wall-dots" width="26" height="26" patternUnits="userSpaceOnUse">
      <rect width="26" height="26" fill="#fde9ec"/><circle cx="6.5" cy="6.5" r="3" fill="#f8c9d1"/><circle cx="19.5" cy="19.5" r="3" fill="#f8c9d1"/></pattern>`,
  },
  'wall-stars': {
    fill: 'url(#wall-stars)',
    pattern: `<pattern id="wall-stars" width="44" height="44" patternUnits="userSpaceOnUse">
      <rect width="44" height="44" fill="#dfe8fb"/>
      <path d="M11 6 l1.8 3.8 l4.2 .5 l-3.1 2.9 l.8 4.1 l-3.7 -2 l-3.7 2 l.8 -4.1 l-3.1 -2.9 l4.2 -.5 z" fill="#fff6c9"/>
      <path d="M33 26 l1.3 2.7 l3 .4 l-2.2 2.1 l.6 2.9 l-2.7 -1.4 l-2.7 1.4 l.6 -2.9 l-2.2 -2.1 l3 -.4 z" fill="#fff6c9"/></pattern>`,
  },
  'wall-notes': {
    fill: 'url(#wall-notes)',
    pattern: `<pattern id="wall-notes" width="48" height="48" patternUnits="userSpaceOnUse">
      <rect width="48" height="48" fill="#fdf3dc"/>
      <g fill="#edd3a0"><ellipse cx="11" cy="17" rx="3.4" ry="2.5" transform="rotate(-20 11 17)"/><rect x="13.4" y="5" width="1.3" height="12"/>
      <ellipse cx="32" cy="40" rx="3.4" ry="2.5" transform="rotate(-20 32 40)"/><ellipse cx="41" cy="37" rx="3.4" ry="2.5" transform="rotate(-20 41 37)"/>
      <rect x="34.4" y="27" width="1.3" height="13"/><rect x="43.4" y="24" width="1.3" height="13"/><path d="M34.4 27 L44.7 24 v3.2 L34.4 30.2 Z"/></g></pattern>`,
  },
  'wall-snow': {
    fill: 'url(#wall-snow)',
    pattern: `<pattern id="wall-snow" width="56" height="56" patternUnits="userSpaceOnUse">
      <rect width="56" height="56" fill="#dcebf5"/>
      <g stroke="#fff" stroke-width="1.6" stroke-linecap="round">
        <path d="M14 8 v12 M8.8 11 l10.4 6 M8.8 17 l10.4 -6"/><path d="M42 34 v14 M35.9 37.5 l12.2 7 M35.9 44.5 l12.2 -7"/></g>
      <g fill="#fff"><circle cx="36" cy="10" r="1.8"/><circle cx="10" cy="40" r="2.2"/><circle cx="24" cy="30" r="1.3"/><circle cx="50" cy="22" r="1.3"/></g>
    </pattern>`,
  },
  'wall-lilac': {
    fill: 'url(#wall-lilac)',
    pattern: `<pattern id="wall-lilac" width="30" height="30" patternUnits="userSpaceOnUse">
      <rect width="30" height="30" fill="#ece6f8"/><path d="M15 3 L27 15 L15 27 L3 15 Z" fill="#e0d6f3"/><circle cx="15" cy="15" r="2" fill="#cfc1ec"/></pattern>`,
  },
};

/** What is underfoot: the boards the room came with, or something laid over them. */
const FLOORS = {
  plain: { top: '#ecc99c', bottom: '#e0b886', line: '#d4a874', boards: true },
  'floor-dark': { top: '#b98a5e', bottom: '#a47548', line: '#8d6038', boards: true },
  'floor-tiles': {
    boards: false,
    fill: 'url(#floor-tiles)',
    pattern: `<pattern id="floor-tiles" width="50" height="34" patternUnits="userSpaceOnUse" x="0" y="200">
      <rect width="50" height="34" fill="#f4ede2"/><rect width="25" height="17" fill="#cfe3ea"/><rect x="25" y="17" width="25" height="17" fill="#cfe3ea"/></pattern>`,
  },
};

/**
 * The sky outside, by the clock on the wall of the student's own room.
 *
 * It used to have four settings and jump between them on the hour. This one
 * moves: a handful of moments through the day, blended, so six in the evening
 * is not the same sky as half past seven. `dark` runs from 0 (day) to 1 (night)
 * and is what the stars, the hills and the room's own dimness follow.
 */
const SKY_KEYS = [
  [0, '#1b2452', '#34407a', 1],
  [4.75, '#1b2452', '#34407a', 1],
  [6, '#8f9fd6', '#f7c9b0', 0.45],
  [7.5, '#a9d8f5', '#e6f4fc', 0],
  [12, '#8fd0f5', '#d6eefb', 0],
  [16.5, '#a9d8f5', '#e9f5fb', 0],
  [18.5, '#f2a36e', '#fbd3a6', 0.2],
  [19.75, '#6f6aa8', '#f0a988', 0.6],
  [21, '#1b2452', '#34407a', 1],
  [24, '#1b2452', '#34407a', 1],
];

function mix(a, b, f) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * f).toString(16).padStart(2, '0')).join('')}`;
}

/** The sky at `time` (hours, fractions welcome): top and bottom colour, and how dark it is. */
export function skyAt(time) {
  // anything that is not a time is treated as the middle of the day
  const h = Number.isFinite(Number(time)) ? ((Number(time) % 24) + 24) % 24 : 12;
  let i = 0;
  while (i < SKY_KEYS.length - 2 && h >= SKY_KEYS[i + 1][0]) i += 1;
  const [h0, t0, b0, d0] = SKY_KEYS[i];
  const [h1, t1, b1, d1] = SKY_KEYS[i + 1];
  const f = h1 === h0 ? 0 : Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
  return { top: mix(t0, t1, f), bottom: mix(b0, b1, f), dark: d0 + (d1 - d0) * f };
}

/** The time of day, as hours with a fraction. */
export function clockNow(date = new Date()) {
  return date.getHours() + date.getMinutes() / 60;
}

/**
 * The outline of a violin-family body: a figure-eight with a waist, centred on
 * `cx`, from `top` down `h`, `w` across the lower bout. The violin and the cello
 * share it at two sizes.
 */
function violinBody(cx, top, w, h, fill, stroke) {
  const X = (dx) => (cx + (dx * w) / 30).toFixed(1);
  const Y = (dy) => (top + (dy * h) / 47).toFixed(1);
  return `<path d="M${X(0)} ${Y(0)} C${X(-10)} ${Y(0)} ${X(-14)} ${Y(4)} ${X(-13)} ${Y(10)} C${X(-12)} ${Y(16)} ${X(-8)} ${Y(17)} ${X(-8)} ${Y(21)} C${X(-8)} ${Y(25)} ${X(-15)} ${Y(27)} ${X(-15)} ${Y(35)} C${X(-15)} ${Y(44)} ${X(-8)} ${Y(47)} ${X(0)} ${Y(47)} C${X(8)} ${Y(47)} ${X(15)} ${Y(44)} ${X(15)} ${Y(35)} C${X(15)} ${Y(27)} ${X(8)} ${Y(25)} ${X(8)} ${Y(21)} C${X(8)} ${Y(17)} ${X(12)} ${Y(16)} ${X(13)} ${Y(10)} C${X(14)} ${Y(4)} ${X(10)} ${Y(0)} ${X(0)} ${Y(0)} Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M${X(-7)} ${Y(30)} Q${X(0)} ${Y(26)} ${X(7)} ${Y(30)}" fill="none" stroke="#fff" stroke-width="1" opacity=".12"/>`;
}

const ITEM_ART = {
  window(time, key = '') {
    const h = Number.isFinite(Number(time)) ? ((Number(time) % 24) + 24) % 24 : 12;
    // The room and the shop tile can both be on the page at once. Fixed ids
    // would make both url(#…) lookups resolve to whichever was drawn first.
    const skyId = `win-sky${key}`;
    const clipId = `win-clip${key}`;
    const s = skyAt(h);
    const r = (n) => Math.round(n * 10) / 10;
    // The sun crosses from the left of the pane at six to the right by half past
    // seven in the evening; the moon takes the night shift along the same arc.
    const arc = (f) => ({ x: 54 + 84 * (0.08 + 0.84 * f), y: 116 - Math.sin(Math.PI * f) * 58 });
    const sunF = (h - 6) / 13.5;
    const moonF = (((h - 19.5) % 24) + 24) % 24 / 10.5;
    let lights = '';
    if (sunF >= 0 && sunF <= 1) {
      const at = arc(sunF);
      // low in the sky it reddens
      const low = 1 - Math.sin(Math.PI * sunF);
      const core = mix('#ffe27a', '#ffa35c', Math.min(1, low * 1.2));
      lights += `<circle cx="${r(at.x)}" cy="${r(at.y)}" r="15" fill="${core}" opacity=".28"/>
        <circle cx="${r(at.x)}" cy="${r(at.y)}" r="9" fill="${core}"/>`;
    }
    if (moonF >= 0 && moonF <= 1) {
      const at = arc(moonF);
      lights += `<g transform="translate(${r(at.x)} ${r(at.y)})" opacity="${r(Math.min(1, s.dark * 1.6))}">
          <circle r="13" fill="#fff4c2" opacity=".14"/>
          <path d="M2 -8 A8 8 0 1 0 2 8 A6 8 0 1 1 2 -8 Z" fill="#fff4c2"/></g>`;
    }
    const stars =
      s.dark > 0.25
        ? `<g fill="#fff" opacity="${r(Math.min(1, (s.dark - 0.25) * 1.6))}">${[
            [64, 56, 1.4],
            [79, 70, 1],
            [90, 52, 1.2],
            [104, 88, 1.3],
            [72, 94, 1],
            [124, 60, 1.1],
            [130, 84, 1.4],
            [112, 72, 0.9],
          ]
            .map(([x, y, rad], i) => `<circle class="star" style="animation-delay:${(i * 0.7) % 3}s" cx="${x}" cy="${y}" r="${rad}"/>`)
            .join('')}</g>`
        : '';
    const cloudy = 1 - s.dark * 0.85;
    const cloudTint = mix('#ffffff', s.bottom, s.dark > 0.1 ? 0.35 : 0);
    const clouds =
      cloudy > 0.2
        ? `<g class="cloud" fill="${cloudTint}" opacity="${r(0.95 * cloudy)}"><ellipse cx="80" cy="70" rx="14" ry="7"/><ellipse cx="90" cy="65" rx="10" ry="7"/><ellipse cx="72" cy="66" rx="8" ry="6"/></g>
         <g class="cloud cloud-2" fill="${cloudTint}" opacity="${r(0.8 * cloudy)}"><ellipse cx="112" cy="94" rx="10" ry="5"/><ellipse cx="118" cy="90" rx="7" ry="5"/></g>`
        : '';
    return `
      <g class="room-window">
        <linearGradient id="${skyId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.top}"/><stop offset="1" stop-color="${s.bottom}"/></linearGradient>
        <rect x="54" y="44" width="84" height="74" rx="8" fill="url(#${skyId})"/>
        <clipPath id="${clipId}"><rect x="54" y="44" width="84" height="74" rx="8"/></clipPath>
        <g clip-path="url(#${clipId})">${stars}${lights}${clouds}
          <path d="M54 118 q20 -16 42 -6 q22 -14 42 0 v10 h-84 z" fill="${mix('#9fd39a', '#2d5a4a', s.dark)}"/></g>
        <rect x="54" y="44" width="84" height="74" rx="8" fill="none" stroke="#fff" stroke-width="7"/>
        <path d="M96 44 v74 M54 81 h84" stroke="#fff" stroke-width="4"/>
        <rect x="48" y="117" width="96" height="7" rx="3.5" fill="#f0e2cc"/>
        <path d="M50 40 q22 30 10 82 l-10 0 z" fill="#f7b9b0" opacity=".9"/>
        <path d="M142 40 q-22 30 -10 82 l10 0 z" fill="#f7b9b0" opacity=".9"/>
      </g>`;
  },
  // A framed violin, with its bow. Drawn as the instrument is built — two bouts
  // with a waist cut in between, f-holes either side of the bridge, a dark
  // fingerboard running up to the pegbox and scroll — because the children
  // looking at it hold one every day and know what it should look like.
  picture: () => `
    <g class="room-picture">
      <rect x="280" y="52" width="58" height="70" rx="5" fill="#b98a58"/>
      <rect x="280" y="52" width="58" height="70" rx="5" fill="none" stroke="#8f6238" stroke-width="1.6"/>
      <rect x="285.5" y="57.5" width="47" height="59" rx="2.5" fill="#fff8ee" stroke="#e4d3b6" stroke-width="1.2"/>
      <g transform="translate(305.5 88.5) rotate(-16) scale(.88)">
        <!-- the bow, behind, leaning the other way -->
        <g transform="rotate(34 4 0)">
          <path d="M9 -27 L9 25" stroke="#8a5a2c" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M11.2 -25 L11.2 21" stroke="#f3ead8" stroke-width=".8"/>
          <path d="M8.4 -28.4 q2.6 -.4 3.2 2.6 l-2.4 1 z" fill="#8a5a2c"/>
          <rect x="8.2" y="19.5" width="3.6" height="5" rx=".8" fill="#3b2c22"/>
        </g>
        <!-- neck, pegbox and scroll -->
        <path d="M-1.9 -22 L1.9 -22 L1.6 -3 L-1.6 -3 Z" fill="#a85f2a"/>
        <path d="M-1.9 -28.5 L1.9 -28.5 L1.9 -21.5 L-1.9 -21.5 Z" fill="#a85f2a" stroke="#7d431a" stroke-width=".7"/>
        <circle cx="0" cy="-30.6" r="2.7" fill="#b96a30" stroke="#7d431a" stroke-width=".8"/>
        <circle cx="0" cy="-30.6" r=".9" fill="#7d431a"/>
        <path d="M-1.9 -27 h-3 M-1.9 -23.6 h-3 M1.9 -25.4 h3 M1.9 -22 h3" stroke="#3b2c22" stroke-width="1.5" stroke-linecap="round"/>
        <!-- the body -->
        <path d="M0 -4.5 C4.6 -4.5 8.6 -3 8.6 2.4 C8.6 5.6 7.3 6.6 6.3 7.3 L7.4 8.2 C5.2 9.8 5.2 12.6 7.6 14 L6.6 15 C8.4 15.8 10.6 17.2 10.6 21.4 C10.6 26.6 5.6 28.4 0 28.4 C-5.6 28.4 -10.6 26.6 -10.6 21.4 C-10.6 17.2 -8.4 15.8 -6.6 15 L-7.6 14 C-5.2 12.6 -5.2 9.8 -7.4 8.2 L-6.3 7.3 C-7.3 6.6 -8.6 5.6 -8.6 2.4 C-8.6 -3 -4.6 -4.5 0 -4.5 Z"
          fill="#cf7d3c" stroke="#7d431a" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M-5.4 -1.4 C-6.6 0 -6.8 2.4 -6.2 4 M-7.4 19 C-8 21 -7.6 23.2 -6.2 24.6" fill="none" stroke="#e9a468" stroke-width="1.3" stroke-linecap="round"/>
        <!-- f-holes -->
        <g fill="none" stroke="#3b2c22" stroke-width=".9" stroke-linecap="round">
          <path d="M-4.9 9.4 c1.2 1.2 -1.6 5.8 -.2 7.4"/>
          <path d="M4.9 9.4 c-1.2 1.2 1.6 5.8 .2 7.4"/>
        </g>
        <g fill="#3b2c22"><circle cx="-4.6" cy="9.2" r=".75"/><circle cx="-5.4" cy="17" r=".75"/><circle cx="4.6" cy="9.2" r=".75"/><circle cx="5.4" cy="17" r=".75"/></g>
        <!-- fingerboard, strings, bridge, tailpiece, chinrest -->
        <path d="M-1.7 -22 L1.7 -22 L2.3 9.6 L-2.3 9.6 Z" fill="#3b2c22"/>
        <path d="M-.9 -21 L-1.2 21 M.9 -21 L1.2 21" stroke="#e9dcc2" stroke-width=".45"/>
        <rect x="-3.3" y="13.2" width="6.6" height="1.5" rx=".6" fill="#f1dfbd" stroke="#b3905c" stroke-width=".4"/>
        <path d="M-2 19.4 L2 19.4 L2.9 26.4 Q0 27.6 -2.9 26.4 Z" fill="#3b2c22"/>
        <path d="M-9 24.4 C-8.4 27.4 -5.4 28.2 -3.4 27.6 C-4.6 25.6 -6.4 24.2 -9 24.4 Z" fill="#4a3628"/>
      </g>
    </g>`,
  bunting: () => {
    const colors = ['#f6a4a4', '#ffd97a', '#a6d8c1', '#a9c8f0', '#f3b7e1'];
    const flags = Array.from({ length: 11 }, (_, i) => {
      const x = 22 + i * 34;
      const y = 18 + Math.sin((i / 10) * Math.PI) * 14;
      return `<path d="M${x - 10} ${y} L${x + 10} ${y} L${x} ${y + 20} Z" fill="${colors[i % colors.length]}"/>`;
    }).join('');
    return `<g class="room-bunting"><path d="M8 16 Q200 46 392 16" fill="none" stroke="#c9a77d" stroke-width="2"/>${flags}</g>`;
  },
  lamp: () => `
    <g class="room-lamp">
      <ellipse cx="364" cy="268" rx="18" ry="5" fill="rgba(60,40,20,.12)"/>
      <path d="M364 266 v-112" stroke="#8b6a4c" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="364" cy="266" rx="14" ry="4" fill="#8b6a4c"/>
      <path d="M344 156 L384 156 L376 128 L352 128 Z" fill="#ffd98f" stroke="#d6a654" stroke-width="2" stroke-linejoin="round"/>
      <path class="lamp-glow" d="M344 156 L384 156 L404 230 L324 230 Z" fill="#fff1c4" opacity=".28"/>
    </g>`,
  plant: () => `
    <g class="room-plant">
      <ellipse cx="34" cy="268" rx="20" ry="5" fill="rgba(60,40,20,.12)"/>
      <g class="plant-leaves" fill="#79bf7a" stroke="#4d9a52" stroke-width="2" stroke-linejoin="round">
        <path d="M34 226 C18 218 12 196 20 186 C30 196 34 210 34 226 Z"/>
        <path d="M34 226 C50 218 56 196 48 186 C38 196 34 210 34 226 Z"/>
        <path d="M34 228 C30 206 32 190 36 176 C42 192 40 210 34 228 Z" fill="#8fd08c"/>
      </g>
      <path d="M18 226 L50 226 L46 266 L22 266 Z" fill="#e7956b" stroke="#b9663f" stroke-width="2" stroke-linejoin="round"/>
      <rect x="15" y="222" width="38" height="9" rx="3" fill="#f2a77d" stroke="#b9663f" stroke-width="2"/>
    </g>`,
  rug: () => `
    <g class="room-rug">
      <ellipse cx="200" cy="262" rx="118" ry="22" fill="#f6c9c1"/>
      <ellipse cx="200" cy="262" rx="96" ry="15" fill="none" stroke="#fbe2dc" stroke-width="5" stroke-dasharray="2 9" stroke-linecap="round"/>
    </g>`,
  bed: () => `
    <g class="room-bed">
      <ellipse cx="296" cy="272" rx="44" ry="8" fill="rgba(60,40,20,.12)"/>
      <path d="M254 262 C254 236 338 236 338 262 C338 278 254 278 254 262 Z" fill="#a8cbe8" stroke="#6f9bc2" stroke-width="2.2"/>
      <ellipse cx="296" cy="260" rx="32" ry="9" fill="#e6f1fb"/>
    </g>`,
  ball: () => `
    <g class="room-ball">
      <circle cx="0" cy="0" r="9" fill="#ff7d7d" stroke="#c94d55" stroke-width="2"/>
      <path d="M-9 0 q9 -6 18 0" fill="none" stroke="#fff" stroke-width="2.4"/>
      <circle cx="-3" cy="-4" r="2" fill="#fff" opacity=".7"/>
    </g>`,
  stand: () => `
    <g class="room-stand">
      <ellipse cx="96" cy="268" rx="20" ry="5" fill="rgba(60,40,20,.12)"/>
      <path d="M96 266 v-74 M84 266 l12 -12 l12 12" stroke="#4a4038" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M74 166 L118 166 L114 196 L78 196 Z" fill="#fffdf6" stroke="#4a4038" stroke-width="2.4" stroke-linejoin="round"/>
      <g stroke="#8b8277" stroke-width=".9">${[172, 177, 182, 187].map((y) => `<path d="M80 ${y} h32"/>`).join('')}</g>
      <g fill="#3b2c22"><circle cx="86" cy="177" r="1.6"/><circle cx="94" cy="174.5" r="1.6"/><circle cx="103" cy="182" r="1.6"/></g>
    </g>`,
  // The room's own clock: it tells the real time, like the window does.
  clock: (time = 10.17) => {
    const h = Number.isFinite(Number(time)) ? ((Number(time) % 24) + 24) % 24 : 10.17;
    const hourAngle = (h % 12) * 30;
    const minAngle = (h % 1) * 360;
    const ticks = Array.from({ length: 12 }, (_, i) => `<path d="M0 -14.5 v${i % 3 === 0 ? 3 : 1.6}" transform="rotate(${i * 30})"/>`).join('');
    return `
    <g class="room-clock" transform="translate(200 52)">
      <circle r="19" fill="#c9976a" stroke="#9a6b43" stroke-width="2"/>
      <circle r="15.5" fill="#fffdf6"/>
      <g stroke="#8b7d6b" stroke-width="1.2" stroke-linecap="round">${ticks}</g>
      <path d="M0 1.5 V-8" stroke="#3b2c22" stroke-width="2.4" stroke-linecap="round" transform="rotate(${hourAngle.toFixed(1)})"/>
      <path d="M0 2 V-12.5" stroke="#3b2c22" stroke-width="1.5" stroke-linecap="round" transform="rotate(${minAngle.toFixed(1)})"/>
      <circle r="1.8" fill="#e0685c"/>
    </g>`;
  },
  poster: () => `
    <g class="room-poster">
      <rect x="158" y="78" width="40" height="52" rx="2" fill="#fff8e6" stroke="#c9a77d" stroke-width="2"/>
      <path d="M176 74 h4 v7 h-4 z" fill="#e0685c"/>
      <g fill="#5b8fd0"><ellipse cx="170" cy="112" rx="5" ry="3.7" transform="rotate(-20 170 112)"/><ellipse cx="186" cy="107" rx="5" ry="3.7" transform="rotate(-20 186 107)"/>
        <rect x="173.2" y="91" width="1.9" height="21"/><rect x="189.2" y="86" width="1.9" height="21"/><path d="M173.2 91 L191.1 86 v5 L173.2 96 Z"/></g>
      <path d="M165 122 h26" stroke="#f1b85a" stroke-width="2.4" stroke-linecap="round"/>
    </g>`,
  shelf: () => `
    <g class="room-shelf">
      <path d="M12 150 v8 M50 150 v8" stroke="#9a6b43" stroke-width="3" stroke-linecap="round"/>
      <rect x="4" y="145" width="54" height="6" rx="2" fill="#c9976a" stroke="#9a6b43" stroke-width="1.6"/>
      <!-- a little cup, for all that practice -->
      <path d="M15 124 h14 v6 c0 6 -3 9 -7 9 c-4 0 -7 -3 -7 -9 z" fill="#f6c84c" stroke="#c9952a" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M15 126 c-5 0 -5 8 1 8 M29 126 c5 0 5 8 -1 8" fill="none" stroke="#c9952a" stroke-width="1.6"/>
      <path d="M22 139 v3 M17 145 h10 l-1.5 -3 h-7 z" stroke="#c9952a" stroke-width="1.6" fill="#f6c84c" stroke-linejoin="round"/>
      <path d="M22 128.5 l1.2 2.4 l2.6 .3 l-1.9 1.8 l.5 2.6 l-2.4 -1.3 l-2.4 1.3 l.5 -2.6 l-1.9 -1.8 l2.6 -.3 z" fill="#fff6c9"/>
      <g stroke="#3b2c22" stroke-opacity=".25" stroke-width=".8"><rect x="37" y="129" width="5" height="16" fill="#7fb7e6"/><rect x="42" y="126" width="5" height="19" fill="#f2a0a0"/><rect x="47" y="131" width="5" height="14" fill="#a6d8a9"/></g>
    </g>`,
  // Fairy lights: `lit` draws only the glow, laid over the dusk so they shine after dark.
  lights: (lit = false) => {
    const colors = ['#ffd97a', '#f6a4a4', '#a9d8f0', '#b7e3b0', '#f3b7e1'];
    const at = (i) => {
      const x = 14 + i * 26.6;
      const f = (x % 200) / 200;
      return { x, y: 5 + Math.sin(f * Math.PI) * 13 };
    };
    const bulbs = Array.from({ length: 15 }, (_, i) => {
      const { x, y } = at(i);
      return lit
        ? `<circle cx="${x.toFixed(1)}" cy="${(y + 5).toFixed(1)}" r="8" fill="${colors[i % 5]}" opacity=".4"/>`
        : `<path d="M${x.toFixed(1)} ${y.toFixed(1)} v2.4" stroke="#7a6a58" stroke-width="1.6"/><ellipse class="fairy-bulb" style="animation-delay:${(i % 5) * 0.4}s" cx="${x.toFixed(1)}" cy="${(y + 5.6).toFixed(1)}" rx="3" ry="3.8" fill="${colors[i % 5]}"/>`;
    }).join('');
    return lit
      ? `<g class="room-lights-glow" pointer-events="none">${bulbs}</g>`
      : `<g class="room-lights"><path d="M0 4 Q100 32 200 5 Q300 32 400 4" fill="none" stroke="#7a6a58" stroke-width="1.4"/>${bulbs}</g>`;
  },
  flowers: () => `
    <g class="room-flowers">
      <ellipse cx="130" cy="216" rx="15" ry="3.5" fill="rgba(60,40,20,.12)"/>
      <path d="M130 198 v16 M122 215 h16" stroke="#9a6b43" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="130" cy="197" rx="16" ry="4" fill="#e7bd8f" stroke="#a9774c" stroke-width="1.8"/>
      <g stroke="#4d9a52" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M130 184 C129 176 125 170 122 164"/><path d="M130 184 C130 174 131 168 131 159"/><path d="M130 184 C131 177 136 172 139 167"/></g>
      <g><circle cx="122" cy="163" r="4.6" fill="#f6a4b8"/><circle cx="122" cy="163" r="1.8" fill="#ffe27a"/>
        <circle cx="131" cy="157" r="5" fill="#ffd166"/><circle cx="131" cy="157" r="1.9" fill="#e98b4a"/>
        <circle cx="139.5" cy="166" r="4.4" fill="#b9a4ee"/><circle cx="139.5" cy="166" r="1.7" fill="#ffe27a"/></g>
      <path d="M124 182 h12 l-2 14 h-8 z" fill="#8fc7e8" stroke="#5f9ac0" stroke-width="1.8" stroke-linejoin="round"/>
    </g>`,
  metronome: () => `
    <g class="room-metronome">
      <ellipse cx="228" cy="286" rx="14" ry="3.5" fill="rgba(60,40,20,.12)"/>
      <path d="M223 250 h10 l7 34 h-24 z" fill="#b5763f" stroke="#7d4d24" stroke-width="2" stroke-linejoin="round"/>
      <path d="M224.6 254 h6.8 l4.6 24 h-16 z" fill="#f6e3c4"/>
      <g class="metro-arm"><path d="M228 279 V253" stroke="#4a4038" stroke-width="1.8" stroke-linecap="round"/><rect x="225" y="259" width="6" height="5" rx="1" fill="#c9cdd3" stroke="#6f757d" stroke-width="1"/></g>
      <rect x="215" y="281" width="26" height="5" rx="1.5" fill="#8d5a2e" stroke="#7d4d24" stroke-width="1.4"/>
    </g>`,
  toybox: () => `
    <g class="room-toybox">
      <ellipse cx="350" cy="292" rx="28" ry="4.5" fill="rgba(60,40,20,.12)"/>
      <circle cx="338" cy="262" r="8" fill="#7fb7e6" stroke="#4f8cc0" stroke-width="1.8"/>
      <rect x="349" y="254" width="13" height="13" rx="2" fill="#f6a4a4" stroke="#d17070" stroke-width="1.8" transform="rotate(12 355 260)"/>
      <path d="M364 266 l5 -12 l5 12 z" fill="#b7e3b0" stroke="#6fae69" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M326 266 h48 l-3 25 h-42 z" fill="#f6b36b" stroke="#c9843c" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="323" y="262" width="54" height="7" rx="2.5" fill="#fbc98a" stroke="#c9843c" stroke-width="2"/>
      <path d="M350 273 l2 4.2 l4.6 .5 l-3.4 3.2 l.9 4.6 l-4.1 -2.3 l-4.1 2.3 l.9 -4.6 l-3.4 -3.2 l4.6 -.5 z" fill="#fff6c9"/>
    </g>`,
  beanbag: () => `
    <g class="room-beanbag">
      <ellipse cx="60" cy="287" rx="32" ry="5" fill="rgba(60,40,20,.12)"/>
      <path d="M30 276 C26 258 44 246 60 247 C78 246 94 258 90 276 C90 288 30 288 30 276 Z" fill="#b7a4e8" stroke="#8a74c4" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M44 262 C52 268 68 268 76 262" fill="none" stroke="#8a74c4" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M40 258 C44 252 52 250 58 250" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>
    </g>`,
  bookshelf: () => {
    const books = [
      [220, 148, '#f2a0a0', 5, 16], [225, 146, '#7fb7e6', 6, 18], [231, 150, '#ffd166', 4, 14], [235, 147, '#a6d8a9', 6, 17], [246, 152, '#b9a4ee', 12, 12],
      [220, 174, '#a6d8a9', 6, 18], [226, 177, '#f6b36b', 5, 15], [231, 173, '#f2a0a0', 6, 19], [243, 176, '#7fb7e6', 5, 16], [248, 174, '#ffd166', 6, 18],
      [221, 203, '#b9a4ee', 5, 15], [226, 200, '#ffd166', 6, 18], [237, 202, '#7fb7e6', 6, 16], [243, 199, '#f2a0a0', 5, 19], [248, 203, '#a6d8a9', 6, 15],
    ]
      .map(([x, top, c, w, h]) => `<rect x="${x}" y="${top}" width="${w}" height="${h}" rx=".8" fill="${c}"/>`)
      .join('');
    return `
    <g class="room-bookshelf">
      <ellipse cx="239" cy="222" rx="28" ry="4" fill="rgba(60,40,20,.12)"/>
      <rect x="214" y="134" width="50" height="88" rx="3" fill="#c9976a" stroke="#9a6b43" stroke-width="2.2"/>
      <rect x="218" y="138" width="42" height="80" fill="#8d6038"/>
      <g stroke="#3b2c22" stroke-opacity=".22" stroke-width=".7">${books}</g>
      <rect x="216" y="164" width="46" height="4" fill="#c9976a"/><rect x="216" y="192" width="46" height="4" fill="#c9976a"/>
    </g>`;
  },
  piano: () => `
    <g class="room-piano">
      <ellipse cx="178" cy="222" rx="38" ry="4.5" fill="rgba(60,40,20,.14)"/>
      <path d="M150 196 v24 M206 196 v24" stroke="#4a3226" stroke-width="5" stroke-linecap="round"/>
      <rect x="146" y="152" width="64" height="62" rx="3" fill="#7a5340" stroke="#4a3226" stroke-width="2.2"/>
      <rect x="143" y="148" width="70" height="7" rx="2.5" fill="#8d6350" stroke="#4a3226" stroke-width="2"/>
      <rect x="162" y="160" width="32" height="16" rx="1.5" fill="#fffdf6" stroke="#4a3226" stroke-width="1.4"/>
      <g stroke="#8b8277" stroke-width=".8"><path d="M165 165 h26 M165 168.5 h26 M165 172 h26"/></g>
      <rect x="141" y="184" width="74" height="12" rx="2" fill="#8d6350" stroke="#4a3226" stroke-width="2"/>
      <rect x="145" y="186" width="66" height="7" fill="#fffdf6"/>
      <g stroke="#b9b0a3" stroke-width=".7">${Array.from({ length: 10 }, (_, i) => `<path d="M${151 + i * 6} 186 v7"/>`).join('')}</g>
      <g fill="#2f241d">${[149, 155, 167, 173, 179, 191, 197].map((x) => `<rect x="${x}" y="186" width="3.4" height="4.4"/>`).join('')}</g>
    </g>`,
  // ── Nov 2026: more for the room ──
  // A violin on its own little stand, the bow leaning against it.
  violin: () => `
    <g class="room-violin">
      <ellipse cx="124" cy="263" rx="22" ry="3.4" fill="rgba(60,40,20,.13)"/>
      <path d="M146 261 L156 176" stroke="#5a3a22" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M148.4 259 L157.8 178" stroke="#f3eee2" stroke-width="1" stroke-linecap="round"/>
      <rect x="143" y="254" width="6" height="5" rx="1" fill="#2a1d16" transform="rotate(7 146 256)"/>
      <path d="M110 262 L117 249 M130 262 L123 249" stroke="#6b4a32" stroke-width="3" stroke-linecap="round"/>
      <path d="M112 252 Q120 258 128 252" fill="none" stroke="#6b4a32" stroke-width="2.4" stroke-linecap="round"/>
      ${violinBody(120, 212, 30, 47, '#c46a2b', '#7a3a14')}
      <rect x="117.6" y="178" width="4.8" height="50" rx="2" fill="#2a1d16"/>
      <path d="M117.2 168 h5.6 l.6 12 h-6.8 z" fill="#b35f27" stroke="#7a3a14" stroke-width="1.2" stroke-linejoin="round"/>
      <circle cx="120" cy="165" r="4.2" fill="#b35f27" stroke="#7a3a14" stroke-width="1.4"/>
      <path d="M120 165 m-1.8 0 a1.8 1.8 0 1 1 1.8 1.8" fill="none" stroke="#7a3a14" stroke-width="1"/>
      <path d="M114.6 171 h3 M114.6 176 h3 M122.4 173 h3 M122.4 178 h3" stroke="#2a1d16" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M113 239 c2 -3 -1 -5 1 -8 M127 239 c-2 -3 1 -5 -1 -8" fill="none" stroke="#3b1d0c" stroke-width="1.2" stroke-linecap="round"/>
      <rect x="113.5" y="240.5" width="13" height="2.4" rx=".8" fill="#f0d9b0" stroke="#a5805a" stroke-width=".6"/>
      <path d="M116.6 244 h6.8 l-1.2 11 h-4.4 z" fill="#2a1d16"/>
      <g stroke="#ece4d3" stroke-width=".55"><path d="M118.6 179 L118.2 244 M119.5 179 L119.4 244 M120.5 179 L120.6 244 M121.4 179 L121.8 244"/></g>
      <path d="M108 252 q-1 -5 3 -6" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".35"/>
    </g>`,
  // A cello, leaning on its endpin.
  cello: () => `
    <g class="room-cello">
      <ellipse cx="160" cy="289" rx="26" ry="4" fill="rgba(60,40,20,.13)"/>
      <path d="M160 274 V289" stroke="#555" stroke-width="2" stroke-linecap="round"/>
      ${violinBody(160, 206, 44, 70, '#a8541f', '#6a3110')}
      <rect x="156.6" y="160" width="6.8" height="74" rx="3" fill="#2a1d16"/>
      <path d="M156 148 h8 l.8 15 h-9.6 z" fill="#9a4c1c" stroke="#6a3110" stroke-width="1.3" stroke-linejoin="round"/>
      <circle cx="160" cy="145" r="5.4" fill="#9a4c1c" stroke="#6a3110" stroke-width="1.5"/>
      <path d="M152 152 h4 M152 158 h4 M164 155 h4 M164 161 h4" stroke="#2a1d16" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M150 248 c3 -4 -1 -7 1 -11 M170 248 c-3 -4 1 -7 -1 -11" fill="none" stroke="#3b1d0c" stroke-width="1.5" stroke-linecap="round"/>
      <rect x="150" y="250" width="20" height="3" rx="1" fill="#f0d9b0" stroke="#a5805a" stroke-width=".7"/>
      <path d="M155.6 255 h8.8 l-1.6 16 h-5.6 z" fill="#2a1d16"/>
      <g stroke="#ece4d3" stroke-width=".7"><path d="M157.8 161 L157.2 250 M159.3 161 L159.1 250 M160.7 161 L160.9 250 M162.2 161 L162.8 250"/></g>
      <path d="M142 262 q-1 -8 4 -10" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".3"/>
    </g>`,
  drum: () => `
    <g class="room-drum">
      <ellipse cx="252" cy="293" rx="25" ry="4" fill="rgba(60,40,20,.13)"/>
      <path d="M231 268 v20 a21 6 0 0 0 42 0 v-20" fill="#e2574c" stroke="#a8352c" stroke-width="2.2"/>
      <path d="M233 271 l8 15 l8 -15 l8 15 l8 -15 l6 11" fill="none" stroke="#f6e7c8" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M231 272 a21 6 0 0 0 42 0 M231 285 a21 6 0 0 0 42 0" fill="none" stroke="#c9a24a" stroke-width="2"/>
      <ellipse cx="252" cy="268" rx="21" ry="6" fill="#f8f2e6" stroke="#a8352c" stroke-width="2"/>
      <path d="M238 258 L262 272 M266 258 L242 272" stroke="#c99a62" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="238" cy="258" r="2" fill="#e8d2ae"/><circle cx="266" cy="258" r="2" fill="#e8d2ae"/>
    </g>`,
  'record-player': () => `
    <g class="room-record-player">
      <ellipse cx="202" cy="298" rx="26" ry="3.6" fill="rgba(60,40,20,.13)"/>
      <rect x="180" y="268" width="44" height="28" rx="3" fill="#c9976a" stroke="#9a6b43" stroke-width="2"/>
      <rect x="184" y="272" width="16" height="20" rx="1.5" fill="#f2a0a0" stroke="#9a6b43" stroke-width="1.2"/>
      <rect x="204" y="272" width="16" height="20" rx="1.5" fill="#7fb7e6" stroke="#9a6b43" stroke-width="1.2"/>
      <rect x="178" y="258" width="48" height="11" rx="2.5" fill="#6d5544" stroke="#3b2c22" stroke-width="1.8"/>
      <g transform="translate(198 261) scale(1 .29)">
        <g class="record-spin">
          <circle r="13" fill="#222" stroke="#000" stroke-width=".8" vector-effect="non-scaling-stroke"/>
          <circle r="10" fill="none" stroke="#3a3a3a" stroke-width=".6" vector-effect="non-scaling-stroke"/>
          <circle r="7.2" fill="none" stroke="#3a3a3a" stroke-width=".6" vector-effect="non-scaling-stroke"/>
          <path d="M0 0 L12.4 -4 A13 13 0 0 1 12.4 4 Z" fill="rgba(255,255,255,.22)"/>
          <path d="M0 0 L-12.4 4 A13 13 0 0 1 -12.4 -4 Z" fill="rgba(255,255,255,.12)"/>
          <circle r="4" fill="#e2574c"/>
          <circle cx="2" cy="0" r="1" fill="#f7d36b"/>
          <circle r=".7" fill="#222"/>
        </g>
      </g>
      <path d="M220 258 l-2 -6 l-12 7" fill="none" stroke="#c9cdd3" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`,
  sofa: () => `
    <g class="room-sofa">
      <ellipse cx="80" cy="237" rx="64" ry="5" fill="rgba(60,40,20,.14)"/>
      <path d="M26 232 v4 M134 232 v4" stroke="#4a3226" stroke-width="4" stroke-linecap="round"/>
      <rect x="26" y="180" width="108" height="42" rx="13" fill="#7fb7c9" stroke="#4f8ea3" stroke-width="2.4"/>
      <path d="M80 184 v30" stroke="#4f8ea3" stroke-width="1.6" opacity=".6"/>
      <rect x="22" y="208" width="116" height="26" rx="8" fill="#8cc3d4" stroke="#4f8ea3" stroke-width="2.4"/>
      <path d="M80 210 v22" stroke="#4f8ea3" stroke-width="1.6" opacity=".6"/>
      <rect x="14" y="196" width="20" height="38" rx="9" fill="#7fb7c9" stroke="#4f8ea3" stroke-width="2.4"/>
      <rect x="126" y="196" width="20" height="38" rx="9" fill="#7fb7c9" stroke="#4f8ea3" stroke-width="2.4"/>
      <rect x="40" y="194" width="22" height="16" rx="5" fill="#f6c86d" stroke="#c9963c" stroke-width="1.8" transform="rotate(-8 51 202)"/>
      <path d="M34 186 q20 -4 40 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".4"/>
    </g>`,
  armchair: () => `
    <g class="room-armchair">
      <ellipse cx="324" cy="237" rx="32" ry="4.5" fill="rgba(60,40,20,.14)"/>
      <path d="M302 232 v4 M346 232 v4" stroke="#4a3226" stroke-width="4" stroke-linecap="round"/>
      <path d="M304 214 v-26 q0 -12 20 -12 q20 0 20 12 v26 z" fill="#f2c14e" stroke="#c4922a" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="302" y="212" width="44" height="22" rx="7" fill="#f6cf6a" stroke="#c4922a" stroke-width="2.4"/>
      <rect x="294" y="200" width="14" height="34" rx="7" fill="#f2c14e" stroke="#c4922a" stroke-width="2.4"/>
      <rect x="340" y="200" width="14" height="34" rx="7" fill="#f2c14e" stroke="#c4922a" stroke-width="2.4"/>
      <path d="M312 184 q12 -5 24 0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".45"/>
    </g>`,
  'side-table': () => `
    <g class="room-side-table">
      <ellipse cx="373" cy="239" rx="18" ry="3" fill="rgba(60,40,20,.13)"/>
      <path d="M362 214 v24 M384 214 v24" stroke="#9a6b43" stroke-width="3" stroke-linecap="round"/>
      <path d="M364 228 h18" stroke="#9a6b43" stroke-width="2"/>
      <rect x="356" y="210" width="34" height="6" rx="2.5" fill="#c9976a" stroke="#9a6b43" stroke-width="2"/>
      <path d="M361 200 q0 -8 8 -8 q8 0 8 8 v8 h-16 z" fill="#fff" stroke="#7fb7e6" stroke-width="1.6"/>
      <path d="M377 200 q6 -2 6 4" fill="none" stroke="#7fb7e6" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M361 201 q-5 -1 -5 -5" fill="none" stroke="#7fb7e6" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="369" cy="191" r="1.6" fill="#7fb7e6"/>
      <path d="M380 210 v-5 h7 v5" fill="#fff" stroke="#f2a0a0" stroke-width="1.4"/>
      <path class="tea-steam" d="M383 202 q-2 -3 0 -6 q2 -3 0 -6" fill="none" stroke="#cfc6b8" stroke-width="1.2" stroke-linecap="round"/>
    </g>`,
  // A scratching post with two platforms, for a cat (or anyone) to sit up high.
  'cat-tree': () => `
    <g class="room-cat-tree">
      <ellipse cx="30" cy="297" rx="24" ry="4" fill="rgba(60,40,20,.13)"/>
      <rect x="8" y="286" width="44" height="10" rx="3" fill="#b7a4e8" stroke="#8a74c4" stroke-width="2"/>
      <rect x="24" y="210" width="12" height="78" fill="#e3c38f" stroke="#b08a52" stroke-width="2"/>
      <g stroke="#b08a52" stroke-width="1.2" opacity=".7">${Array.from({ length: 9 }, (_, i) => `<path d="M24 ${216 + i * 8} l12 4"/>`).join('')}</g>
      <rect x="10" y="244" width="40" height="8" rx="3" fill="#b7a4e8" stroke="#8a74c4" stroke-width="2"/>
      <rect x="6" y="204" width="48" height="9" rx="3.5" fill="#b7a4e8" stroke="#8a74c4" stroke-width="2"/>
      <path d="M48 213 v16" stroke="#e85d75" stroke-width="1.2"/>
      <circle cx="48" cy="231" r="3.2" fill="#ffd166" stroke="#d4a020" stroke-width="1.2"/>
    </g>`,
  // A play tent: somewhere to hide.
  tent: () => `
    <g class="room-tent">
      <ellipse cx="306" cy="291" rx="40" ry="5" fill="rgba(60,40,20,.13)"/>
      <path d="M306 214 L272 290 H340 Z" fill="#f6e3c4" stroke="#c9a77c" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M306 214 L290 290 H322 Z" fill="#5a4a6b"/>
      <path d="M306 216 L292 290 M306 216 L320 290" stroke="#c9a77c" stroke-width="1.6"/>
      <path d="M306 228 L296 268 L292 290 M306 228 L316 268 L320 290" fill="none" stroke="#e8d2ae" stroke-width="1"/>
      <path d="M300 206 L306 216 L312 206" fill="none" stroke="#9a6b43" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M278 262 L334 262" stroke="none"/>
      <g>${[[282, 262, '#f2a0a0'], [292, 255, '#ffd166'], [320, 255, '#7fb7e6'], [330, 262, '#a6d8a9']].map(([x, y, c]) => `<path d="M${x} ${y} l3 6 l3 -6 z" fill="${c}"/>`).join('')}</g>
    </g>`,
  globe: () => `
    <g class="room-globe">
      <ellipse cx="138" cy="274" rx="16" ry="3" fill="rgba(60,40,20,.13)"/>
      <path d="M130 273 h16 l-3 -4 h-10 z" fill="#8d6038" stroke="#5e3c20" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M138 269 v-6" stroke="#5e3c20" stroke-width="2"/>
      <circle cx="138" cy="248" r="14" fill="#7fb7e6" stroke="#4f8cc0" stroke-width="2"/>
      <path d="M130 240 q4 -3 7 0 q2 4 -2 6 q-4 2 -5 -1 z M140 248 q5 -2 7 2 q0 5 -4 6 q-4 -2 -3 -8 z M133 253 q3 0 3 3 q-2 2 -4 0 z" fill="#a6d8a9" stroke="#5f9a63" stroke-width=".8"/>
      <path d="M124 248 a14 14 0 0 0 28 0" fill="none" stroke="#c9a24a" stroke-width="1.8"/>
      <path d="M131 241 q3 -3 7 -3" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>
    </g>`,
  mirror: () => `
    <g class="room-mirror">
      <circle cx="368" cy="96" r="22" fill="#f6e3c4" stroke="#c9a24a" stroke-width="3.2"/>
      <circle cx="368" cy="96" r="17" fill="#cfe6ef"/>
      <path d="M356 92 l12 -12 M358 102 l18 -18" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
      <path d="M368 74 v-8" stroke="#9a6b43" stroke-width="1.4"/><circle cx="368" cy="64" r="2" fill="#9a6b43"/>
    </g>`,
  // A framed music award, with a gold seal and ribbon.
  award: () => `
    <g class="room-award">
      <rect x="228" y="92" width="40" height="32" rx="2" fill="#8d6038" stroke="#5e3c20" stroke-width="1.8"/>
      <rect x="232" y="96" width="32" height="24" fill="#fffdf6"/>
      <path d="M236 101 h24 M238 106 h20 M238 110 h14" stroke="#b9b0a3" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M241 99 v0" stroke="none"/>
      <text x="248" y="103.4" font-size="5" text-anchor="middle" fill="#7d4d24" font-family="serif">♪</text>
      <path d="M254 113 l-3 11 l4 -2 l2 4 l2 -11 z M260 113 l3 11 l-4 -2 l-2 4 l-2 -11 z" fill="#e2574c"/>
      <circle cx="257" cy="113" r="5" fill="#f2c14e" stroke="#c4922a" stroke-width="1.4"/>
      <path d="M257 110.4 l.9 1.8 l2 .3 l-1.4 1.4 l.3 2 l-1.8 -.9 l-1.8 .9 l.3 -2 l-1.4 -1.4 l2 -.3 z" fill="#fff6c9"/>
    </g>`,
  'hanging-plant': () => `
    <g class="room-hanging-plant">
      <path d="M30 0 V36 M22 0 L30 36 M38 0 L30 36" stroke="#c9a77c" stroke-width="1.2"/>
      <path d="M18 38 h24 l-3 16 q-9 4 -18 0 z" fill="#e8956a" stroke="#b8643c" stroke-width="2" stroke-linejoin="round"/>
      <g class="hang-leaves" fill="#7cc47f" stroke="#4f8f52" stroke-width="1.2">
        <path d="M20 44 q-8 10 -6 24 q2 8 -2 18" fill="none" stroke="#5aa35e" stroke-width="1.6"/>
        <path d="M40 44 q8 12 4 26 q-2 10 2 16" fill="none" stroke="#5aa35e" stroke-width="1.6"/>
        <ellipse cx="15" cy="56" rx="4" ry="2.4" transform="rotate(-30 15 56)"/><ellipse cx="14" cy="70" rx="4" ry="2.4" transform="rotate(20 14 70)"/><ellipse cx="13" cy="84" rx="4" ry="2.4" transform="rotate(-25 13 84)"/>
        <ellipse cx="46" cy="58" rx="4" ry="2.4" transform="rotate(30 46 58)"/><ellipse cx="45" cy="72" rx="4" ry="2.4" transform="rotate(-20 45 72)"/><ellipse cx="46" cy="84" rx="4" ry="2.4" transform="rotate(25 46 84)"/>
        <ellipse cx="24" cy="38" rx="6" ry="3.4" transform="rotate(-20 24 38)"/><ellipse cx="36" cy="38" rx="6" ry="3.4" transform="rotate(20 36 38)"/><ellipse cx="30" cy="35" rx="5" ry="3" />
      </g>
    </g>`,
  // ── Christmas ──
  // ── Beds, plants and bedroom pieces (Nov 2026) ──
  // A child's bed with a patchwork quilt, headboard at the wall end.
  'kid-bed': () => `
    <g class="room-kid-bed">
      <ellipse cx="210" cy="250" rx="64" ry="5" fill="rgba(60,40,20,.13)"/>
      <path d="M168 236 v13 M262 236 v13" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round"/>
      <path d="M148 247 V183 q0 -11 11 -11 q11 0 11 11 V247 Z" fill="#c9976a" stroke="#8a5a3a" stroke-width="2.2" stroke-linejoin="round"/>
      <g transform="translate(159 192) scale(.9)"><path d="${'M0 4 C-7 -2 -7 -9 -2.5 -9 C-0.8 -9 0 -7.6 0 -6.6 C0 -7.6 0.8 -9 2.5 -9 C7 -9 7 -2 0 4 Z'}" fill="#f2a0a0"/></g>
      <rect x="166" y="224" width="100" height="14" rx="3" fill="#b07d55" stroke="#8a5a3a" stroke-width="2"/>
      <rect x="168" y="210" width="96" height="16" rx="5" fill="#fff" stroke="#d8cbb8" stroke-width="1.6"/>
      <rect x="172" y="199" width="30" height="14" rx="7" fill="#fff" stroke="#cfc2ae" stroke-width="1.6"/>
      <rect x="196" y="204" width="70" height="26" rx="6" fill="#9fd3c7" stroke="#5fa596" stroke-width="2"/>
      <path d="M219 210 v20 M243 210 v20 M196 220 h70" stroke="#5fa596" stroke-width="1.2" opacity=".55"/>
      <g fill="#fbe7a1" opacity=".9"><circle cx="208" cy="215" r="2"/><circle cx="255" cy="225" r="2"/><circle cx="231" cy="225" r="2"/></g>
      <rect x="196" y="204" width="70" height="6" rx="3" fill="#c8ebe2" stroke="#5fa596" stroke-width="1.4"/>
      <rect x="258" y="203" width="14" height="44" rx="4" fill="#c9976a" stroke="#8a5a3a" stroke-width="2.2"/>
    </g>`,
  // A bed fit for a princess: posts, a scalloped valance and tied-back drapes.
  'canopy-bed': () => `
    <g class="room-canopy-bed">
      <ellipse cx="106" cy="255" rx="68" ry="5" fill="rgba(60,40,20,.13)"/>
      <rect x="44" y="128" width="6" height="126" rx="2" fill="#f4ece0" stroke="#b9a68a" stroke-width="1.6"/>
      <rect x="160" y="128" width="6" height="126" rx="2" fill="#f4ece0" stroke="#b9a68a" stroke-width="1.6"/>
      <path d="M50 136 q10 44 2 94 l10 0 q-2 -52 10 -94 z" fill="#f7c6d9" stroke="#e091b0" stroke-width="1.4" opacity=".92"/>
      <path d="M160 136 q-10 44 -2 94 l-10 0 q2 -52 -10 -94 z" fill="#f7c6d9" stroke="#e091b0" stroke-width="1.4" opacity=".92"/>
      <path d="M53 190 q6 3 12 -1 M157 190 q-6 3 -12 -1" stroke="#ffd166" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <rect x="40" y="122" width="130" height="9" rx="3" fill="#f4ece0" stroke="#b9a68a" stroke-width="1.6"/>
      <path d="M42 131 ${Array.from({ length: 9 }, () => 'q7 9 14 0').join(' ')}" fill="#f7c6d9" stroke="#e091b0" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M60 240 v13 M156 240 v13" stroke="#b9a68a" stroke-width="4" stroke-linecap="round"/>
      <rect x="56" y="228" width="104" height="14" rx="3" fill="#f4ece0" stroke="#b9a68a" stroke-width="2"/>
      <rect x="58" y="214" width="100" height="16" rx="5" fill="#fff" stroke="#d8cbb8" stroke-width="1.6"/>
      <rect x="62" y="203" width="30" height="14" rx="7" fill="#fff" stroke="#cfc2ae" stroke-width="1.6"/>
      <rect x="86" y="208" width="76" height="26" rx="6" fill="#c9b6f0" stroke="#9a83d0" stroke-width="2"/>
      <g fill="#fff" opacity=".85"><circle cx="100" cy="222" r="1.8"/><circle cx="120" cy="216" r="1.4"/><circle cx="140" cy="225" r="1.8"/><circle cx="152" cy="215" r="1.3"/></g>
      <rect x="86" y="208" width="76" height="6" rx="3" fill="#e2d6fa" stroke="#9a83d0" stroke-width="1.4"/>
    </g>`,
  // A wicker basket with a cushion in it, just the size for a pet.
  'pet-basket': () => `
    <g class="room-pet-basket">
      <ellipse cx="65" cy="292" rx="38" ry="5" fill="rgba(60,40,20,.13)"/>
      <path d="M29 268 q0 23 36 23 q36 0 36 -23 z" fill="#d9a868" stroke="#a8763c" stroke-width="2" stroke-linejoin="round"/>
      <g fill="none" stroke="#a8763c" stroke-width="1.2" opacity=".7">
        <path d="M33 276 q32 9 64 0 M39 284 q26 6 52 0"/>
        ${Array.from({ length: 8 }, (_, i) => `<path d="M${38 + i * 8} ${270 + (i % 2) * 2} v${12 + (i > 1 && i < 6 ? 6 : 0)}"/>`).join('')}
      </g>
      <ellipse cx="65" cy="268" rx="37" ry="9" fill="#c99555" stroke="#a8763c" stroke-width="2"/>
      <ellipse cx="65" cy="268" rx="29" ry="6" fill="#f7c6d9" stroke="#e091b0" stroke-width="1.4"/>
      <ellipse cx="58" cy="266" rx="10" ry="2" fill="#fff" opacity=".45"/>
    </g>`,
  // A heart-shaped cushion bed.
  'heart-bed': () => `
    <g class="room-heart-bed">
      <ellipse cx="320" cy="296" rx="32" ry="4" fill="rgba(60,40,20,.13)"/>
      <path transform="translate(320 283) scale(4.2 2.2)" d="M0 4 C-7 -2 -7 -9 -2.5 -9 C-0.8 -9 0 -7.6 0 -6.6 C0 -7.6 0.8 -9 2.5 -9 C7 -9 7 -2 0 4 Z" fill="#f48fb1" stroke="#d0607f" stroke-width="2" vector-effect="non-scaling-stroke"/>
      <path transform="translate(320 282) scale(3 1.4)" d="M0 4 C-7 -2 -7 -9 -2.5 -9 C-0.8 -9 0 -7.6 0 -6.6 C0 -7.6 0.8 -9 2.5 -9 C7 -9 7 -2 0 4 Z" fill="#fbc4d6"/>
      <ellipse cx="308" cy="270" rx="6" ry="1.6" fill="#fff" opacity=".5"/>
    </g>`,
  // A little cactus in a blue pot, with one pink flower.
  cactus: () => `
    <g class="room-cactus">
      <ellipse cx="356" cy="286" rx="16" ry="3.5" fill="rgba(60,40,20,.13)"/>
      <g fill="#7cc47f" stroke="#4d9a52" stroke-width="2" stroke-linejoin="round">
        <path d="M344 248 h4 v-6 q0 -5 -4 -5 q-4 0 -4 5 v6 q0 5 4 5 z"/>
        <path d="M368 242 h-4 v-8 q0 -5 4 -5 q4 0 4 5 v4 q0 4 -4 4 z"/>
        <path d="M349 262 V228 q0 -8 7 -8 q7 0 7 8 V262 Z"/>
      </g>
      <path d="M354 230 v28 M358 230 v28" stroke="#4d9a52" stroke-width="1" opacity=".6"/>
      <g stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".75"><path d="M351 234 l-2 -1 M361 240 l2 -1 M351 248 l-2 -1 M361 252 l2 -1 M341 241 l-2 -1 M371 235 l2 -1"/></g>
      <circle cx="356" cy="219" r="3.4" fill="#ff8fb0" stroke="#e0628a" stroke-width="1"/>
      <path d="M344 262 h24 l-3 22 h-18 z" fill="#8fb7e6" stroke="#5c86b8" stroke-width="2" stroke-linejoin="round"/>
      <rect x="342" y="259" width="28" height="6" rx="2" fill="#a9c9ef" stroke="#5c86b8" stroke-width="2"/>
    </g>`,
  // A big monstera: split leaves on long stalks.
  monstera: () => {
    // a leaf with its stalk at 0,0, growing up; turned to lean out from the pot
    const leaf = (x, y, a, s = 0.85) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">
        <path d="M0 -4 C-6 2 -22 -4 -20 -18 C-18 -30 -8 -36 0 -38 C8 -36 18 -30 20 -18 C22 -4 6 2 0 -4 Z" fill="#3f9a5a" stroke="#2b7543" stroke-width="2"/>
        <path d="M0 -4 V-34 M0 -12 L-15 -8 M0 -12 L15 -8 M0 -21 L-17 -19 M0 -21 L17 -19 M0 -29 L-11 -31 M0 -29 L11 -31" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.6" stroke-linecap="round"/>
      </g>`;
    return `
    <g class="room-monstera">
      <ellipse cx="334" cy="270" rx="22" ry="4" fill="rgba(60,40,20,.13)"/>
      <g fill="none" stroke="#4d9a52" stroke-width="2" stroke-linecap="round">
        <path d="M334 246 q-4 -18 -10 -30 M334 246 q4 -18 10 -32 M334 246 V202 M334 246 q-8 -8 -16 -12 M334 246 q8 -8 16 -14"/>
      </g>
      ${leaf(318, 234, -75, 0.75)}${leaf(350, 232, 75, 0.75)}${leaf(322, 218, -50)}${leaf(346, 216, 50)}${leaf(334, 202, 0, 0.9)}
      <path d="M318 246 h32 l-4 24 h-24 z" fill="#f2f2ee" stroke="#b8b2a6" stroke-width="2" stroke-linejoin="round"/>
      <rect x="315" y="243" width="38" height="7" rx="3" fill="#fbfaf6" stroke="#b8b2a6" stroke-width="2"/>
      <path d="M322 258 h24" stroke="#e7956b" stroke-width="2.4"/>
    </g>`;
  },
  // A bonsai on a low stand.
  bonsai: () => `
    <g class="room-bonsai">
      <ellipse cx="258" cy="248" rx="24" ry="3.5" fill="rgba(60,40,20,.13)"/>
      <path d="M242 240 v7 M274 240 v7" stroke="#6b4428" stroke-width="3" stroke-linecap="round"/>
      <rect x="236" y="236" width="44" height="6" rx="2" fill="#8a5a3a" stroke="#5e3a22" stroke-width="1.6"/>
      <path d="M258 229 q-3 -10 3 -16 q6 -6 -1 -13 M260 214 q6 -2 10 -9 M259 222 q-6 -2 -10 -8" fill="none" stroke="#7a5236" stroke-width="3.4" stroke-linecap="round"/>
      <g fill="#6fae6c" stroke="#4d8a4f" stroke-width="1.8">
        <ellipse cx="248" cy="212" rx="11" ry="6"/>
        <ellipse cx="270" cy="204" rx="12" ry="6"/>
        <ellipse cx="258" cy="196" rx="10" ry="5.5"/>
      </g>
      <g fill="#fff" opacity=".35"><ellipse cx="245" cy="210" rx="5" ry="1.6"/><ellipse cx="267" cy="202" rx="5" ry="1.6"/><ellipse cx="255" cy="194" rx="4" ry="1.4"/></g>
      <path d="M242 228 h32 l-3 8 h-26 z" fill="#4f6d8a" stroke="#34495e" stroke-width="1.8" stroke-linejoin="round"/>
    </g>`,
  // Three sunflowers in a blue jug.
  sunflowers: () => {
    const bloom = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
        ${Array.from({ length: 12 }, (_, i) => `<ellipse cx="0" cy="-8" rx="3" ry="6" transform="rotate(${i * 30})" fill="#ffcf3f" stroke="#e0a21a" stroke-width=".8"/>`).join('')}
        <circle r="5.5" fill="#7a4a26" stroke="#5a3418" stroke-width="1"/>
        <g fill="#a8703e"><circle cx="-2" cy="-1.5" r=".9"/><circle cx="1.8" cy="-.5" r=".9"/><circle cx="0" cy="2" r=".9"/></g>
      </g>`;
    return `
    <g class="room-sunflowers">
      <ellipse cx="198" cy="270" rx="18" ry="3.5" fill="rgba(60,40,20,.13)"/>
      <g fill="none" stroke="#5d9b4f" stroke-width="2.2" stroke-linecap="round">
        <path d="M194 240 q-4 -40 -8 -70 M199 240 q0 -50 3 -88 M204 240 q6 -36 13 -60"/>
      </g>
      <g fill="#79bf7a" stroke="#4d9a52" stroke-width="1.4">
        <path d="M191 212 q-12 -2 -14 -10 q10 0 14 10 z"/><path d="M201 196 q12 -4 16 -12 q-12 0 -16 12 z"/><path d="M209 214 q12 0 16 -8 q-12 -2 -16 8 z"/>
      </g>
      ${bloom(186, 168, 0.95)}${bloom(202, 150, 1.05)}${bloom(217, 178, 0.9)}
      <path d="M188 270 q-6 -14 0 -30 h20 q6 16 0 30 z" fill="#6fa8dc" stroke="#44729f" stroke-width="2" stroke-linejoin="round"/>
      <path d="M208 246 q8 2 6 10 q-1 4 -5 5" fill="none" stroke="#44729f" stroke-width="2"/>
      <rect x="186" y="236" width="24" height="5" rx="2" fill="#8dbce6" stroke="#44729f" stroke-width="1.8"/>
      <path d="M192 250 q6 2 12 0" stroke="#fff" stroke-width="1.8" fill="none" opacity=".5"/>
    </g>`;
  },
  // A little lemon tree in a terracotta pot.
  'lemon-tree': () => `
    <g class="room-lemon-tree">
      <ellipse cx="90" cy="278" rx="22" ry="4" fill="rgba(60,40,20,.13)"/>
      <path d="M90 252 V196 M90 216 l-12 -12 M90 206 l12 -10" fill="none" stroke="#8b6a4c" stroke-width="5" stroke-linecap="round"/>
      <g fill="#6fbf73" stroke="#4d9a52" stroke-width="2">
        <circle cx="74" cy="178" r="17"/><circle cx="106" cy="176" r="19"/><circle cx="90" cy="156" r="21"/><circle cx="90" cy="186" r="14"/>
      </g>
      <g fill="#8fd08c" opacity=".7"><circle cx="84" cy="148" r="7"/><circle cx="102" cy="168" r="6"/><circle cx="68" cy="172" r="5"/></g>
      <g fill="#ffe066" stroke="#d4b020" stroke-width="1.2">
        <ellipse cx="70" cy="186" rx="4" ry="3.2"/><ellipse cx="112" cy="184" rx="4" ry="3.2"/><ellipse cx="96" cy="150" rx="4" ry="3.2"/><ellipse cx="80" cy="162" rx="3.6" ry="3"/><ellipse cx="104" cy="194" rx="3.6" ry="3"/>
      </g>
      <path d="M74 252 h32 l-4 26 h-24 z" fill="#e7956b" stroke="#b9663f" stroke-width="2" stroke-linejoin="round"/>
      <rect x="71" y="248" width="38" height="8" rx="3" fill="#f2a77d" stroke="#b9663f" stroke-width="2"/>
    </g>`,
  // A wall planter: three little pots, one trailing a string of pearls.
  succulents: () => `
    <g class="room-succulents">
      <path d="M164 144 l6 8 M224 144 l-6 8" stroke="#9a6b43" stroke-width="2.4" stroke-linecap="round"/>
      <g fill="#86c98a" stroke="#4d9a52" stroke-width="1"><circle cx="196" cy="${'146'}" r="2.2"/><circle cx="195" cy="151" r="2.2"/><circle cx="197" cy="156" r="2.2"/><circle cx="196" cy="161" r="2.2"/><circle cx="194" cy="166" r="2.2"/>
        <circle cx="202" cy="146" r="2.2"/><circle cx="203" cy="151" r="2.2"/><circle cx="202" cy="156" r="2.2"/></g>
      <rect x="156" y="138" width="76" height="6" rx="2" fill="#c9976a" stroke="#9a6b43" stroke-width="2"/>
      <g fill="#7fbf9a" stroke="#4d9a6a" stroke-width="1.2" stroke-linejoin="round">
        <path d="M168 126 l-4 -8 l6 4 l2 -8 l2 8 l6 -4 l-4 8 z"/>
        <path d="M222 126 q-6 -6 -4 -12 q4 2 4 8 q0 -6 4 -8 q2 6 -4 12 z" fill="#a9d6a1"/>
      </g>
      <circle cx="199" cy="124" r="5.5" fill="#9cd48f" stroke="#5d9b4f" stroke-width="1.2"/>
      <path d="M195 121 l8 6 M203 121 l-8 6" stroke="#fff" stroke-width=".9" opacity=".7"/>
      <circle cx="199" cy="118.5" r="1.6" fill="#ff8fb0"/>
      <g stroke-width="1.6" stroke-linejoin="round">
        <path d="M162 126 h16 l-2 12 h-12 z" fill="#f2a0a0" stroke="#c06a6a"/>
        <path d="M191 128 h16 l-2 10 h-12 z" fill="#fbfaf6" stroke="#b8b2a6"/>
        <path d="M216 126 h16 l-2 12 h-12 z" fill="#ffd98f" stroke="#c9a24c"/>
      </g>
    </g>`,
  // A writing desk with books, a pencil pot and a chair pulled up.
  desk: () => `
    <g class="room-desk" transform="translate(54 0)">
      <ellipse cx="286" cy="251" rx="52" ry="4.5" fill="rgba(60,40,20,.13)"/>
      <path d="M242 211 v38 M326 211 v38" stroke="#9a6b43" stroke-width="4" stroke-linecap="round"/>
      <rect x="296" y="210" width="30" height="16" rx="2" fill="#b88559" stroke="#9a6b43" stroke-width="1.8"/>
      <circle cx="311" cy="218" r="1.8" fill="#f6e3c4"/>
      <rect x="236" y="203" width="96" height="8" rx="2" fill="#c9976a" stroke="#9a6b43" stroke-width="2"/>
      <rect x="244" y="196" width="24" height="7" rx="1.5" fill="#7fb7e6" stroke="#5c86b8" stroke-width="1.4"/>
      <rect x="246" y="189" width="20" height="7" rx="1.5" fill="#f2a0a0" stroke="#c06a6a" stroke-width="1.4"/>
      <path d="M274 202 l20 -3 l2 4 l-20 3 z" fill="#fff" stroke="#cfc2ae" stroke-width="1"/>
      <path d="M278 202 l14 -2 M279 204 l14 -2" stroke="#9a8c78" stroke-width=".7"/>
      <path d="M309 186 v-8 M313 186 v-11 M317 186 v-7" stroke-width="2.2" stroke-linecap="round" stroke="#ffcf3f"/>
      <circle cx="313" cy="175" r="1.4" fill="#e85d75"/>
      <rect x="306" y="186" width="14" height="17" rx="2" fill="#9fd3c7" stroke="#5fa596" stroke-width="1.6"/>
      <path d="M262 236 v15 M288 236 v15" stroke="#c06a6a" stroke-width="3" stroke-linecap="round"/>
      <rect x="262" y="208" width="26" height="22" rx="5" fill="#f2a0a0" stroke="#c06a6a" stroke-width="2"/>
      <rect x="258" y="228" width="34" height="8" rx="3" fill="#f6b4b4" stroke="#c06a6a" stroke-width="2"/>
    </g>`,
  // A painted chest of drawers, with a flower and a photo on top.
  dresser: () => `
    <g class="room-dresser">
      <ellipse cx="58" cy="232" rx="40" ry="3.5" fill="rgba(60,40,20,.13)"/>
      <path d="M28 226 v5 M88 226 v5" stroke="#6aa694" stroke-width="4" stroke-linecap="round"/>
      <rect x="22" y="168" width="72" height="60" rx="4" fill="#a8d8c8" stroke="#6aa694" stroke-width="2.2"/>
      <rect x="18" y="164" width="80" height="7" rx="2.5" fill="#bfe6d8" stroke="#6aa694" stroke-width="2"/>
      ${[176, 194, 212]
        .map((y) => `<rect x="28" y="${y}" width="60" height="14" rx="2.5" fill="#bfe6d8" stroke="#6aa694" stroke-width="1.6"/><circle cx="46" cy="${y + 7}" r="1.8" fill="#f6c86d" stroke="#c9963c"/><circle cx="70" cy="${y + 7}" r="1.8" fill="#f6c86d" stroke="#c9963c"/>`)
        .join('')}
      <path d="M36 164 v-10" stroke="#5d9b4f" stroke-width="1.6"/>
      <circle cx="36" cy="151" r="4" fill="#ff8fb0" stroke="#e0628a" stroke-width="1"/><circle cx="36" cy="151" r="1.4" fill="#ffd166"/>
      <path d="M31 164 q0 -7 5 -7 q5 0 5 7 z" fill="#fbfaf6" stroke="#b8b2a6" stroke-width="1.4"/>
      <rect x="66" y="148" width="18" height="16" rx="1.5" fill="#c9976a" stroke="#9a6b43" stroke-width="1.6"/>
      <rect x="69" y="151" width="12" height="10" fill="#cfe7f7"/>
      <path d="M69 161 l4 -5 l3 3 l2 -2 l3 4 z" fill="#79bf7a"/>
    </g>`,
  // A bedside table with a little lamp.
  nightstand: () => `
    <g class="room-nightstand" transform="translate(-158 0)">
      <ellipse cx="287" cy="240" rx="19" ry="3" fill="rgba(60,40,20,.13)"/>
      <path d="M276 234 v5 M298 234 v5" stroke="#9a6b43" stroke-width="3" stroke-linecap="round"/>
      <rect x="272" y="206" width="30" height="30" rx="3" fill="#c9976a" stroke="#9a6b43" stroke-width="2"/>
      <rect x="276" y="211" width="22" height="9" rx="1.5" fill="#d8a97c" stroke="#9a6b43" stroke-width="1.3"/>
      <circle cx="287" cy="215.5" r="1.4" fill="#f6e3c4"/>
      <rect x="276" y="223" width="22" height="9" rx="1.5" fill="#d8a97c" stroke="#9a6b43" stroke-width="1.3"/>
      <circle cx="287" cy="227.5" r="1.4" fill="#f6e3c4"/>
      <rect x="270" y="203" width="34" height="5" rx="2" fill="#d8a97c" stroke="#9a6b43" stroke-width="1.8"/>
      <path d="M287 203 v-9" stroke="#8b6a4c" stroke-width="2"/>
      <ellipse cx="287" cy="203" rx="5" ry="1.6" fill="#8b6a4c"/>
      <path d="M278 194 h18 l-4 -12 h-10 z" fill="#ffd98f" stroke="#d6a654" stroke-width="1.6" stroke-linejoin="round"/>
    </g>`,
  'xmas-tree': () => {
    const baubles = [
      [300, 150, '#e2483d'], [290, 170, '#f2c14e'], [311, 174, '#5b8fd0'], [283, 192, '#5b8fd0'], [301, 194, '#e2483d'], [318, 196, '#f2c14e'], [296, 134, '#f2c14e'],
    ]
      .map(([x, y, c], i) => `<circle class="fairy-bulb" style="animation-delay:${(i % 4) * 0.45}s" cx="${x}" cy="${y}" r="3.4" fill="${c}" stroke="rgba(60,40,20,.25)" stroke-width=".8"/>`)
      .join('');
    return `
    <g class="room-xmas-tree" transform="translate(-44 0)">
      <ellipse cx="300" cy="223" rx="30" ry="4.5" fill="rgba(60,40,20,.14)"/>
      <rect x="295" y="204" width="10" height="12" fill="#8d5a2e" stroke="#6b4226" stroke-width="1.6"/>
      <path d="M287 214 h26 l-3 9 h-20 z" fill="#c8372f" stroke="#8f1f1a" stroke-width="1.8" stroke-linejoin="round"/>
      <g fill="#3f9a6b" stroke="#2c6e4f" stroke-width="2" stroke-linejoin="round">
        <path d="M300 160 L332 206 H268 Z"/><path d="M300 134 L325 180 H275 Z"/><path d="M300 112 L318 150 H282 Z"/></g>
      <g fill="none" stroke="#f6e7b0" stroke-width="1.6" stroke-linecap="round"><path d="M288 142 q12 8 24 2"/><path d="M281 168 q19 12 38 2"/><path d="M274 194 q26 14 52 2"/></g>
      ${baubles}
      <path d="M300 99 l3.2 6.8 l7.4 .8 l-5.5 5 l1.6 7.3 l-6.7 -3.8 l-6.7 3.8 l1.6 -7.3 l-5.5 -5 l7.4 -.8 z" fill="#f6c84c" stroke="#c9952a" stroke-width="1.4" stroke-linejoin="round"/>
    </g>`;
  },
  'xmas-presents': () => `
    <g class="room-xmas-presents">
      <ellipse cx="200" cy="292" rx="34" ry="4.5" fill="rgba(60,40,20,.12)"/>
      <rect x="170" y="266" width="30" height="25" rx="2" fill="#c8372f" stroke="#8f1f1a" stroke-width="2"/>
      <path d="M185 266 v25 M170 277 h30" stroke="#f6d77a" stroke-width="3.4"/>
      <path d="M185 266 c-8 -9 -14 -2 -6 1 M185 266 c8 -9 14 -2 6 1" fill="none" stroke="#f6d77a" stroke-width="2.6" stroke-linecap="round"/>
      <rect x="203" y="274" width="26" height="17" rx="2" fill="#3f9a6b" stroke="#2c6e4f" stroke-width="2"/>
      <path d="M216 274 v17" stroke="#fff" stroke-width="3"/>
      <path d="M216 274 c-6 -7 -11 -1 -5 1 M216 274 c6 -7 11 -1 5 1" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="192" y="252" width="20" height="15" rx="2" fill="#5b8fd0" stroke="#3b6aa5" stroke-width="2"/>
      <path d="M202 252 v15 M192 259 h20" stroke="#f6d77a" stroke-width="2.6"/>
    </g>`,
  'xmas-snowman': () => `
    <g class="room-xmas-snowman" transform="translate(-98 0)">
      <ellipse cx="176" cy="291" rx="22" ry="4" fill="rgba(60,40,20,.12)"/>
      <circle cx="176" cy="274" r="16" fill="#fff" stroke="#b9c7d6" stroke-width="2"/>
      <circle cx="176" cy="251" r="11.5" fill="#fff" stroke="#b9c7d6" stroke-width="2"/>
      <path d="M166 262 q10 5 20 0 l1 4 q-11 5 -22 0 z" fill="#c8372f" stroke="#8f1f1a" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M182 265 l3 11 l-5 0 z" fill="#c8372f" stroke="#8f1f1a" stroke-width="1.2" stroke-linejoin="round"/>
      <circle cx="172" cy="249" r="1.6" fill="#3b2c22"/><circle cx="180" cy="249" r="1.6" fill="#3b2c22"/>
      <path d="M176 252 l9 2.4 l-9 1.6 z" fill="#f2994a" stroke="#c96a1c" stroke-width=".9" stroke-linejoin="round"/>
      <path d="M171.5 256.5 q4.5 3 9 0" fill="none" stroke="#3b2c22" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="176" cy="270" r="1.7" fill="#3b2c22"/><circle cx="176" cy="278" r="1.7" fill="#3b2c22"/>
      <rect x="168" y="232" width="16" height="10" rx="1.5" fill="#3b2c22"/><rect x="164" y="240" width="24" height="3.4" rx="1.6" fill="#3b2c22"/>
      <rect x="168" y="237.4" width="16" height="2.6" fill="#c8372f"/>
    </g>`,
  'xmas-wreath': () => {
    const leaves = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      const x = 250 + Math.cos(a) * 15;
      const y = 70 + Math.sin(a) * 15;
      return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="6.4" ry="4" fill="${i % 2 ? '#3f9a6b' : '#2f7d55'}" transform="rotate(${((a * 180) / Math.PI + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }).join('');
    return `
    <g class="room-xmas-wreath">
      <path d="M250 48 v7" stroke="#8b7d6b" stroke-width="1.6"/>
      ${leaves}
      <g fill="#e2483d"><circle cx="238" cy="62" r="2.2"/><circle cx="262" cy="64" r="2.2"/><circle cx="240" cy="80" r="2.2"/><circle cx="259" cy="81" r="2.2"/></g>
      <path d="M250 83 l-8 -5 v10 z M250 83 l8 -5 v10 z" fill="#c8372f" stroke="#8f1f1a" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M248 84 l-4 9 M252 84 l4 9" stroke="#c8372f" stroke-width="3" stroke-linecap="round"/>
      <circle cx="250" cy="83" r="2.6" fill="#e2483d" stroke="#8f1f1a" stroke-width="1"/>
    </g>`;
  },
  'xmas-stockings': () => {
    const sock = (x, c, d) => `
      <path d="M${x + 6} 66 v4" stroke="#8b7d6b" stroke-width="1.6"/>
      <path d="M${x} 76 h12 v16 c0 7 -3 10 -9 10 h-6 c-6 0 -6 -9 0 -9 h3 z" fill="${c}" stroke="${d}" stroke-width="1.8" stroke-linejoin="round"/>
      <rect x="${x - 1.5}" y="70" width="15" height="7.5" rx="2.5" fill="#fff" stroke="#c9d3dc" stroke-width="1.4"/>`;
    return `
    <g class="room-xmas-stockings">
      <rect x="6" y="62" width="46" height="5" rx="2" fill="#c9976a" stroke="#9a6b43" stroke-width="1.4"/>
      ${sock(14, '#c8372f', '#8f1f1a')}${sock(34, '#3f9a6b', '#2c6e4f')}
    </g>`;
  },
  // Along the top of the wall, like the bunting: it stays where it is hung.
  'xmas-garland': () => {
    const bows = [50, 150, 250, 350]
      .map((x) => {
        const y = 6 + Math.sin(((x % 100) / 100) * Math.PI) * 15;
        return `<path d="M${x} ${y} l-7 -4 v9 z M${x} ${y} l7 -4 v9 z" fill="#c8372f" stroke="#8f1f1a" stroke-width="1.1" stroke-linejoin="round"/><circle cx="${x}" cy="${y}" r="2.2" fill="#e2483d"/>`;
      })
      .join('');
    return `
    <g class="room-xmas-garland">
      <path d="M0 4 Q50 36 100 6 Q150 36 200 6 Q250 36 300 6 Q350 36 400 4" fill="none" stroke="#2f7d55" stroke-width="9" stroke-linecap="round"/>
      <path d="M0 4 Q50 36 100 6 Q150 36 200 6 Q250 36 300 6 Q350 36 400 4" fill="none" stroke="#4fae7c" stroke-width="4" stroke-dasharray="3 7" stroke-linecap="round"/>
      ${bows}
    </g>`;
  },
  bowl: (fullness = 0) => `
    <g class="room-bowl">
      <ellipse cx="126" cy="274" rx="20" ry="4.5" fill="rgba(60,40,20,.12)"/>
      <path d="M108 262 L144 262 L139 273 L113 273 Z" fill="#9ccbb6" stroke="#5f9a82" stroke-width="2" stroke-linejoin="round"/>
      <ellipse cx="126" cy="262" rx="18" ry="3.6" fill="#7db79d" stroke="#5f9a82" stroke-width="2"/>
      <text x="126" y="270.5" text-anchor="middle" font-size="7" fill="#fff" font-family="sans-serif">♥</text>
      <g class="bowl-food"></g>
    </g>`,
};

/** The fish's bowl, on a little table: in the middle of the room until it is moved. */
function fishbowl() {
  return `
    <g class="room-fishbowl">
      <ellipse cx="200" cy="276" rx="56" ry="7" fill="rgba(60,40,20,.12)"/>
      <path d="M160 222 h80 l-6 52 h-68 z" fill="#d9a979" stroke="#a9774c" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="152" y="214" width="96" height="11" rx="4" fill="#e7bd8f" stroke="#a9774c" stroke-width="2.2"/>
      <clipPath id="bowl-clip"><circle cx="200" cy="160" r="56"/></clipPath>
      <circle cx="200" cy="160" r="56" fill="#e9f7fb" opacity=".9"/>
      <g clip-path="url(#bowl-clip)">
        <rect x="140" y="124" width="120" height="100" fill="#a9dcef" opacity=".75"/>
        <path d="M140 124 q15 -5 30 0 t30 0 t30 0 t30 0" fill="none" stroke="#ffffff" stroke-width="2" opacity=".8"/>
        <path d="M140 210 q30 -12 60 -4 q30 -10 60 2 v20 h-120 z" fill="#f3dfb5"/>
        <g fill="#6fbf7d" stroke="#4b9a5a" stroke-width="1.6">
          <path class="weed" d="M168 210 q-8 -18 2 -34 q6 14 -2 34 z"/>
          <path class="weed weed-2" d="M232 212 q8 -22 -2 -40 q-6 16 2 40 z"/>
        </g>
        <g class="pebbles" fill="#f6b5a8"><circle cx="186" cy="208" r="3.4"/><circle cx="194" cy="210" r="2.6"/><circle cx="214" cy="208" r="3"/></g>
        <g class="bowl-flakes"></g>
      </g>
      <circle cx="200" cy="160" r="56" fill="none" stroke="#8fbfd1" stroke-width="3"/>
      <path d="M170 116 q-14 12 -16 34" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>
      <ellipse cx="200" cy="104" rx="30" ry="5" fill="none" stroke="#8fbfd1" stroke-width="3"/>
    </g>`;
}

/**
 * The room, without the pet (the pet is added by the room controller so it can
 * move). `placed` is the list of decorations put out; `wall` the wallpaper.
 */
// Where each thing on the floor has its feet, before it is moved (room units).
// The floor's drawing order goes by these: further forward is drawn in front.
const FOOT = {
  flowers: 220, bookshelf: 226, piano: 227, 'xmas-tree': 228, stand: 273, plant: 273, lamp: 273,
  bowl: 279, fishbowl: 279, bed: 280, metronome: 290, beanbag: 292, 'xmas-snowman': 295, toybox: 297, 'xmas-presents': 297,
  sofa: 236, armchair: 236, 'side-table': 238, violin: 263, globe: 274, cello: 289, tent: 291, drum: 293, 'cat-tree': 297, 'record-player': 298,
  dresser: 232, nightstand: 240, bonsai: 248, 'kid-bed': 250, desk: 251, 'canopy-bed': 255, monstera: 270, sunflowers: 270,
  'lemon-tree': 278, cactus: 286, 'pet-basket': 292, 'heart-bed': 296,
};

export function roomMarkup({ placed = [], wall = null, floor = null, fish = false, hour = clockNow(), where = {}, season = null } = {}) {
  // In the winter seasons it snows outside whatever the weather: flakes in the
  // pane and a drift on the sill, for as long as either collection lasts.
  const snow =
    (Array.isArray(season) ? season : [season]).some((s) => s === 'xmas' || s === 'southpark')
      ? `<g class="window-snow" pointer-events="none"><g fill="#fff">${[
          [66, 52, 1.8], [84, 60, 1.4], [104, 50, 2], [122, 62, 1.5], [72, 78, 1.5], [94, 84, 1.9], [114, 80, 1.4], [128, 94, 1.8], [64, 100, 1.7], [84, 106, 1.3], [106, 102, 1.8],
        ]
          .map(([x, y, r], i) => `<circle class="snow-flake" style="animation-delay:${(i % 5) * 0.7}s" cx="${x}" cy="${y}" r="${r}"/>`)
          .join('')}</g><path d="M57 119 q10 -7 20 -3 q9 -6 19 -1 q10 -6 21 -1 q9 -5 18 1 v5 h-78 z" fill="#fff" stroke="#d5e2ee" stroke-width="1"/></g>`
      : '';
  const w = WALLS[wall] || WALLS.plain;
  const f = FLOORS[floor] || FLOORS.plain;
  const has = (id) => placed.includes(id);
  const dark = skyAt(hour).dark;
  // Each thing in the room sits in its own group, moved by however far the
  // student has dragged it from where it was first put down.
  const off = (id) => {
    const at = where && where[id];
    return `${Math.round((at && at.x) || 0)} ${Math.round((at && at.y) || 0)}`;
  };
  // The outer group is where it has been dragged to; the inner one is what a
  // tap squashes and springs (the art inside keeps its own transforms).
  const item = (id, art) => `<g class="room-item" data-item="${id}" transform="translate(${off(id)})"><g class="room-poke">${art}</g></g>`;
  return `
    <defs>
      ${w.pattern}
      ${f.pattern || ''}
      <linearGradient id="floor-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${f.top || '#ecc99c'}"/><stop offset="1" stop-color="${f.bottom || '#e0b886'}"/>
      </linearGradient>
    </defs>
    <rect class="room-wall" x="0" y="0" width="400" height="206" fill="${w.fill}"/>
    <radialGradient id="wall-light" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <rect x="0" y="0" width="400" height="206" fill="url(#wall-light)" pointer-events="none"/>
    ${has('lights') ? ITEM_ART.lights() : ''}
    ${has('bunting') ? ITEM_ART.bunting() : ''}
    ${has('xmas-garland') ? ITEM_ART['xmas-garland']() : ''}
    ${has('window') ? item('window', ITEM_ART.window(hour, '-room') + snow) : ''}
    ${has('xmas-wreath') ? item('xmas-wreath', ITEM_ART['xmas-wreath']()) : ''}
    ${has('xmas-stockings') ? item('xmas-stockings', ITEM_ART['xmas-stockings']()) : ''}
    ${has('picture') ? item('picture', ITEM_ART.picture()) : ''}
    ${has('poster') ? item('poster', ITEM_ART.poster()) : ''}
    ${has('clock') ? item('clock', ITEM_ART.clock(hour)) : ''}
    ${has('shelf') ? item('shelf', ITEM_ART.shelf()) : ''}
    ${has('mirror') ? item('mirror', ITEM_ART.mirror()) : ''}
    ${has('award') ? item('award', ITEM_ART.award()) : ''}
    ${has('hanging-plant') ? item('hanging-plant', ITEM_ART['hanging-plant']()) : ''}
    ${has('succulents') ? item('succulents', ITEM_ART.succulents()) : ''}
    <rect x="0" y="200" width="400" height="100" fill="${f.boards ? 'url(#floor-grad)' : f.fill}"/>
    ${
      f.boards
        ? `<g stroke="${f.line}" stroke-width="1.4" opacity=".7">
      <path d="M0 226 H400 M0 254 H400 M0 284 H400"/>
      <path d="M70 200 v26 M190 200 v26 M310 200 v26 M30 226 v28 M150 226 v28 M270 226 v28 M370 226 v28 M100 254 v30 M230 254 v30 M340 254 v30"/>
    </g>`
        : ''
    }
    <rect x="0" y="196" width="400" height="9" fill="#f6e7d2"/>
    <rect x="0" y="204" width="400" height="2" fill="#d9bc93"/>
    ${
      dark < 0.3 && has('window')
        ? `<g class="room-sun" pointer-events="none">
            <path d="M62 200 L138 200 L196 300 L18 300 Z" fill="#fff6d8" opacity=".13"/>
            ${[0, 1, 2, 3, 4].map((i) => `<circle class="room-mote" cx="${70 + i * 27}" cy="${214 + (i % 3) * 26}" r="${1.1 + (i % 2) * 0.8}" fill="#fff8dc" opacity=".55" style="animation-delay:-${(i * 1.3).toFixed(1)}s"/>`).join('')}
          </g>`
        : ''
    }
    ${has('rug') ? item('rug', ITEM_ART.rug()) : ''}
    ${
      // What stands on the floor, back to front: whatever has its feet further
      // forward is drawn later, so it is in front — wherever it was dragged to.
      [
        ['piano', () => ITEM_ART.piano()],
        ['bookshelf', () => ITEM_ART.bookshelf()],
        ['xmas-tree', () => ITEM_ART['xmas-tree']()],
        ['flowers', () => ITEM_ART.flowers()],
        ['bed', () => ITEM_ART.bed(), !fish],
        ['stand', () => ITEM_ART.stand()],
        ['plant', () => ITEM_ART.plant()],
        ['lamp', () => ITEM_ART.lamp()],
        ['bowl', () => ITEM_ART.bowl(), !fish],
        ['fishbowl', () => fishbowl(), fish],
        ['beanbag', () => ITEM_ART.beanbag()],
        ['toybox', () => ITEM_ART.toybox()],
        ['metronome', () => ITEM_ART.metronome()],
        ['xmas-snowman', () => ITEM_ART['xmas-snowman']()],
        ['xmas-presents', () => ITEM_ART['xmas-presents']()],
        ['sofa', () => ITEM_ART.sofa()],
        ['armchair', () => ITEM_ART.armchair()],
        ['side-table', () => ITEM_ART['side-table']()],
        ['violin', () => ITEM_ART.violin()],
        ['cello', () => ITEM_ART.cello()],
        ['drum', () => ITEM_ART.drum()],
        ['record-player', () => ITEM_ART['record-player']()],
        ['cat-tree', () => ITEM_ART['cat-tree']()],
        ['tent', () => ITEM_ART.tent()],
        ['globe', () => ITEM_ART.globe()],
        ...['kid-bed', 'canopy-bed', 'pet-basket', 'heart-bed', 'cactus', 'monstera', 'bonsai', 'sunflowers', 'lemon-tree', 'desk', 'dresser', 'nightstand'].map((id) => [id, () => ITEM_ART[id]()]),
      ]
        .filter(([id, , show]) => (show === undefined ? has(id) : show))
        .map(([id, art], order) => ({ id, art, order, foot: FOOT[id] + ((where && where[id] && where[id].y) || 0) }))
        .sort((a, b) => a.foot - b.foot || a.order - b.order)
        .map(({ id, art }) => item(id, art()))
        .join('')
    }
    ${dark > 0.02 ? `<rect class="room-night" x="0" y="0" width="400" height="300" fill="#1d2550" opacity="${(dark * 0.2).toFixed(3)}" pointer-events="none"/>` : ''}
    ${dark > 0.3 && has('lights') ? ITEM_ART.lights(true) : ''}
    ${
      // After dark the lamp is what lights the room: its pool of light is drawn
      // over the dusk, so the corner it stands in stays warm.
      dark > 0.3 && has('lamp')
        ? `<g transform="translate(${off('lamp')})" pointer-events="none"><path class="lamp-glow is-lit" d="M344 156 L384 156 L414 268 L314 268 Z" fill="#ffe9a8" opacity="${(0.16 + dark * 0.2).toFixed(3)}"/>
           <ellipse cx="364" cy="268" rx="52" ry="9" fill="#ffe9a8" opacity="${(dark * 0.22).toFixed(3)}"/></g>`
        : ''
    }`;
}

export function ballMarkup() {
  return ITEM_ART.ball();
}

/** A small picture of a decoration, for the shop. */
export function itemIcon(id) {
  const views = {
    window: '46 38 104 90',
    picture: '274 46 70 82',
    bunting: '0 8 400 60',
    lamp: '320 122 90 150',
    plant: '8 170 56 104',
    rug: '76 236 248 52',
    bed: '248 232 96 48',
    ball: '-12 -12 24 24',
    stand: '68 160 56 112',
    clock: '176 28 48 48',
    poster: '150 70 56 64',
    shelf: '0 116 62 46',
    lights: '0 -4 200 44',
    flowers: '106 148 48 74',
    metronome: '206 242 44 50',
    toybox: '318 248 64 50',
    beanbag: '22 240 76 54',
    bookshelf: '206 128 66 100',
    piano: '134 142 88 86',
    'xmas-tree': '216 94 80 134',
    'xmas-presents': '162 244 76 52',
    'xmas-snowman': '52 228 52 68',
    'xmas-wreath': '226 46 48 52',
    'xmas-stockings': '2 58 54 48',
    'xmas-garland': '0 -6 200 44',
    violin: '98 158 64 108',
    cello: '130 138 60 154',
    drum: '226 252 52 46',
    'record-player': '174 248 56 54',
    sofa: '10 174 140 66',
    armchair: '290 172 68 68',
    'side-table': '352 186 42 56',
    'cat-tree': '2 200 56 100',
    tent: '264 202 84 94',
    globe: '120 230 36 48',
    mirror: '342 60 52 62',
    award: '224 88 48 40',
    'hanging-plant': '6 0 48 92',
    'kid-bed': '144 166 132 90',
    'canopy-bed': '36 116 138 144',
    'pet-basket': '26 254 78 44',
    'heart-bed': '286 260 68 40',
    cactus: '336 212 40 78',
    monstera: '282 158 104 116',
    bonsai: '232 186 52 66',
    sunflowers: '170 130 60 144',
    'lemon-tree': '52 130 76 152',
    succulents: '152 108 84 64',
    desk: '288 168 104 88',
    dresser: '14 142 88 94',
    nightstand: '108 176 42 68',
  };
  if (id.startsWith('floor-')) {
    const f = FLOORS[id];
    const fill = f.boards ? f.top : f.fill;
    return `<svg class="item-icon" viewBox="0 200 60 44" aria-hidden="true"><defs>${f.pattern || ''}</defs>
      <rect y="200" width="60" height="44" rx="6" fill="${fill}"/>${
        f.boards ? `<path d="M0 214 H60 M0 230 H60 M22 200 v14 M44 214 v16 M14 230 v14" stroke="${f.line}" stroke-width="1.4"/>` : ''
      }</svg>`;
  }
  if (id.startsWith('wall-')) {
    const w = WALLS[id];
    return `<svg class="item-icon" viewBox="0 0 60 44" aria-hidden="true"><defs>${w.pattern}</defs>
      <rect width="60" height="44" rx="6" fill="${w.fill}"/></svg>`;
  }
  const art = id === 'window' ? ITEM_ART.window(12, '-icon') : ITEM_ART[id] ? ITEM_ART[id]() : '';
  return `<svg class="item-icon" viewBox="${views[id] || '0 0 400 300'}" aria-hidden="true">${art}</svg>`;
}

/** A heart, centred on 0, 0. */
export const HEART = 'M0 4 C-7 -2 -7 -9 -2.5 -9 C-0.8 -9 0 -7.6 0 -6.6 C0 -7.6 0.8 -9 2.5 -9 C7 -9 7 -2 0 4 Z';
