// sparkle.js — a little star that rides along the staff while a scale is played.
//
// It goes where the follower (follow.js) thinks the student is: over the note
// just played. A wrong note and it wobbles over the note it thinks was meant;
// a stray note or two and it darts about looking; three and it gives up and a
// question mark pops out over it. Two neighbouring notes of the scale and it
// has found its place again — a little burst, and it carries on.
//
// It is only a picture of what the follower already knows: it decides nothing.

const NS = 'http://www.w3.org/2000/svg';
const STAR = 'M0 -7 C1 -2 2 -1 7 0 C2 1 1 2 0 7 C-1 2 -2 1 -7 0 C-2 -1 -1 -2 0 -7 Z';

const el = (name, attrs = {}, html = '') => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (html) n.innerHTML = html;
  return n;
};

const calm = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/**
 * @param {SVGSVGElement} svg the scale's staff
 * @param {{ reveal?: (x:number) => void }} opts reveal: bring a point of the staff into view
 */
export function createSparkle(svg, { reveal = () => {} } = {}) {
  if (!svg) return null;
  svg.querySelector('g.staff-sparkle')?.remove();
  const still = calm();

  const root = el('g', { class: 'staff-sparkle', 'aria-hidden': 'true', 'pointer-events': 'none' });
  const trail = el('g', { class: 'sparkle-trail' });
  const sprite = el('g', { class: 'sparkle-sprite' });
  // Drawn at staff size it was a speck; this is about a note-and-a-half tall.
  const big = el('g', { transform: 'scale(1.45)' });
  const body = el(
    'g',
    { class: 'sparkle-body' },
    `<defs><radialGradient id="sparkle-glow"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset=".45" stop-color="#ffd166" stop-opacity=".55"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient></defs>
     <circle class="sparkle-halo" r="12" fill="url(#sparkle-glow)"/>
     <g class="sparkle-star"><path d="${STAR}" fill="#ffd34d" stroke="#e0a21a" stroke-width=".9" stroke-linejoin="round"/>
       <path d="M0 -3.6 C.5 -1 1 -.5 3.6 0 C1 .5 .5 1 0 3.6 C-.5 1 -1 .5 -3.6 0 C-1 -.5 -.5 -1 0 -3.6 Z" fill="#fffbe8"/></g>
     <g class="sparkle-face"><circle cx="-1.9" cy="-.4" r=".75" fill="#6b4a1a"/><circle cx="1.9" cy="-.4" r=".75" fill="#6b4a1a"/></g>`,
  );
  const ask = el(
    'g',
    { class: 'sparkle-ask', transform: 'translate(0 -21)' },
    `<defs><radialGradient id="sparkle-ask-glow"><stop offset="0" stop-color="#fff3a6" stop-opacity="1"/><stop offset=".5" stop-color="#ffc93c" stop-opacity=".6"/><stop offset="1" stop-color="#ffb000" stop-opacity="0"/></radialGradient></defs>
     <g class="sparkle-ask-pop">
       <circle class="sparkle-ask-glow" r="17" fill="url(#sparkle-ask-glow)"/>
       <g class="sparkle-ask-rays" stroke="#ffc93c" stroke-width="1.6" stroke-linecap="round">
         <path d="M0 -13.5 v-3 M9.5 -9.5 l2.2 -2.2 M-9.5 -9.5 l-2.2 -2.2 M13.5 0 h3 M-13.5 0 h-3"/>
       </g>
       <path d="M-1.8 7.6 l1.8 3.2 l1.8 -3.2 z" fill="#fff" stroke="#f0a400" stroke-width="1.4" stroke-linejoin="round"/>
       <circle r="9.2" fill="#fff" stroke="#f0a400" stroke-width="1.8"/>
       <text y="4.9" text-anchor="middle" font-size="14" font-weight="800" font-family="system-ui, sans-serif" fill="#e07a00" stroke="#fff" stroke-width=".6" paint-order="stroke">?</text>
     </g>`,
  );
  ask.style.display = 'none';
  big.append(body, ask);
  sprite.append(big);
  root.append(trail, sprite);
  svg.append(root);

  // Where it is and where it is going, in staff units.
  const spot = (i) => {
    const head = svg.querySelector(`ellipse.staff-head[data-i="${i}"]`);
    if (!head) return null;
    // Up and to the left of the head: stems go up on the right and down on the
    // left, so that corner is always clear of them.
    // A little further off than that when a red arrow may stand over the head.
    return { x: Number(head.getAttribute('cx')) - 13, y: Number(head.getAttribute('cy')) - 21 };
  };
  const first = spot(0) || { x: 40, y: 20 };
  let at = { ...first };
  let goal = { ...first };
  let mode = 'wait'; // wait | follow | unsure | lost | done
  let index = 0;
  let unsureSince = 0;
  let lastPuff = 0;
  let raf = 0;
  let gone = false;

  const setMode = (next) => {
    mode = next;
    root.setAttribute('class', `staff-sparkle is-${next}`);
  };
  setMode('wait');

  function goTo(i) {
    const s = spot(i);
    if (!s) return;
    index = i;
    goal = s;
    reveal(s.x);
  }

  function puff(x, y, big = false) {
    if (still) return;
    const r = big ? 1.8 + Math.random() * 1.4 : 0.9 + Math.random() * 0.9;
    const dot = el('circle', {
      class: big ? 'sparkle-puff is-big' : 'sparkle-puff',
      cx: (x + (Math.random() - 0.5) * 4).toFixed(1),
      cy: (y + (Math.random() - 0.5) * 4).toFixed(1),
      r: r.toFixed(2),
      fill: Math.random() < 0.5 ? '#ffd34d' : '#fff3b0',
    });
    if (big) {
      const a = Math.random() * Math.PI * 2;
      const d = 10 + Math.random() * 10;
      dot.style.setProperty('--dx', `${(Math.cos(a) * d).toFixed(1)}px`);
      dot.style.setProperty('--dy', `${(Math.sin(a) * d).toFixed(1)}px`);
    }
    trail.append(dot);
    setTimeout(() => dot.remove(), big ? 800 : 700);
  }

  function burst(n = 10) {
    for (let k = 0; k < n; k++) puff(at.x, at.y, true);
  }

  function tick(now) {
    if (gone) return;
    if (!svg.isConnected) {
      remove();
      return;
    }
    const s = now / 1000;
    let gx = goal.x;
    let gy = goal.y;
    if (mode === 'unsure') {
      // looking about: a quick nervous wobble, and a peek at the next note
      const look = Math.floor((now - unsureSince) / 420) % 2 ? spot(index + 1) : null;
      if (look) {
        gx = (goal.x + look.x) / 2;
        gy = (goal.y + look.y) / 2;
      }
      gx += Math.sin(s * 18) * 2.2;
    } else if (mode === 'lost') {
      // drifting in a slow, puzzled little circle where it lost the place
      gx += Math.cos(s * 1.6) * 7;
      gy += Math.sin(s * 1.6) * 3 - 2;
    }
    const ease = still ? 1 : mode === 'follow' ? 0.2 : 0.09;
    const before = { ...at };
    at.x += (gx - at.x) * ease;
    at.y += (gy - at.y) * ease;
    const bob = still || mode === 'lost' ? 0 : Math.sin(s * 3.2) * 1.6;
    sprite.setAttribute('transform', `translate(${at.x.toFixed(2)} ${(at.y + bob).toFixed(2)})`);
    const speed = Math.hypot(at.x - before.x, at.y - before.y);
    if (speed > 0.35 && now - lastPuff > 45) {
      lastPuff = now;
      puff(at.x, at.y + bob);
    } else if (mode !== 'lost' && now - lastPuff > 260) {
      lastPuff = now;
      puff(at.x + (Math.random() - 0.5) * 10, at.y + bob + (Math.random() - 0.5) * 8);
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  function event(e) {
    if (gone || mode === 'done') return;
    switch (e.type) {
      case 'right':
        if (mode === 'lost') return; // only 'found' brings it back
        setMode('follow');
        ask.style.display = 'none';
        goTo(e.index);
        break;
      case 'wrong':
        if (mode === 'lost') return;
        unsureSince = performance.now();
        setMode('unsure');
        goTo(e.index);
        break;
      case 'unsure':
        if (mode === 'lost') return;
        unsureSince = performance.now();
        setMode('unsure');
        goTo(e.index);
        break;
      case 'lost':
        setMode('lost');
        goTo(e.index);
        ask.style.display = '';
        // replay the pop each time it gets lost
        const pop = ask.firstElementChild;
        pop.classList.remove('is-pop');
        void pop.getBoundingClientRect();
        pop.classList.add('is-pop');
        break;
      case 'found':
        ask.style.display = 'none';
        setMode('follow');
        goTo(e.index);
        burst(12);
        break;
      default:
    }
  }

  /** The take is over: a happy twirl, a last burst, and away. */
  function finish() {
    if (gone || mode === 'done') return;
    ask.style.display = 'none';
    setMode('done');
    burst(14);
    setTimeout(() => burst(8), 350);
    setTimeout(remove, still ? 600 : 1500);
  }

  function remove() {
    if (gone) return;
    gone = true;
    cancelAnimationFrame(raf);
    root.remove();
  }

  return { event, finish, remove, get mode() { return mode; } };
}
