// pet.js — the pet room's rules: notes, eggs, hatching, snacks and decorations.
//
// No drawing here (that is petart.js) and no screen (petroom.js): only what the
// pet *is*, so the rules can be tested on their own.
//
// The rules are written to be kind. Nothing here can go wrong for the pet:
//   - it never gets sick, sad, or hungry in a way that hurts. `fullness` falls
//     slowly and only decides whether it sometimes *mentions* a snack;
//   - nothing is lost by staying away, and there is no streak to break;
//   - notes come only from real practice (counted takes — a tap or a false start
//     earns nothing), with a soft daily cap so playing G major forty times is
//     not a strategy. A key not yet played today earns a bonus on top, shown
//     with its own little celebration, which nudges a student round all their
//     keys. The bonus is paid even past the cap: there are only so many keys.
//
// Each student name on the device has its own pet, kept in its own slot in
// localStorage. Nothing leaves the device.
//
// Growing up and collecting (v2). The shape follows what the research on
// rewards and children says:
//   - a pet grows from *practising* — counted takes — never from scores, so the
//     pet is never a payment for playing well (performance-contingent rewards
//     are the ones that wear down a child's own wish to play);
//   - baby → kid → grown, GROW_TAKES takes a stage, and nothing goes backwards;
//   - a grown pet means a new egg may be chosen, and that egg arrives already a
//     little warm (people finish a card that starts with a stamp in it faster);
//   - the pet book records every animal hatched, and now and then a hatchling
//     is a rare colour. It is never promised or announced beforehand: an
//     unexpected reward is a surprise, not a wage;
//   - every pet is kept. Grown friends wait in the pet book and any of them
//     can come back into the room.

// A plan and a memory book (v3). Two more things the research points to, and
// neither of them is a reward:
//   - "when will I hear you next?" — the student picks the moment themselves
//     (before school, after dinner…). Deciding in advance *when* is the single
//     cheapest thing that makes an intention happen (Gollwitzer & Sheeran's
//     if-then plans), and choosing it yourself is what keeps it yours. Nothing
//     is paid for keeping a plan and nothing is said if it slips: the pet is
//     simply glad, the next time there is practice, that you came back;
//   - a memory book: firsts and milestones, dated, in the student's own terms —
//     the first time each key was played, the first two-octave scale, ten takes,
//     thirty days of practice. Days are *counted*, never chained: there is no
//     streak to break, because a missed day does not undo a habit and a broken
//     streak mostly teaches a child to stop. Every entry is for doing, none for
//     scoring, so the book tells a student they are getting somewhere without
//     ever grading them.

export const SPECIES = ['dog', 'cat', 'hamster', 'chicken', 'fish', 'rabbit', 'koala', 'penguin', 'fox'];

/** The moments a plan can name: things that happen every day, to hang practice on. */
export const PLAN_CUES = ['morning', 'afterSchool', 'afterDinner', 'beforeBed'];

/** Counted takes, and days with any practice, that the memory book marks. */
export const TAKE_MARKS = [10, 25, 50, 100, 200, 300, 500, 750, 1000];
export const DAY_MARKS = [3, 7, 14, 30, 50, 75, 100, 150, 200, 365];

/** The most entries the book keeps (far more than a year of firsts). */
const BOOK_LIMIT = 240;

function freshBook() {
  return { takes: 0, days: 0, lastDay: '', keys: [], firsts: {}, entries: [], unseen: 0 };
}

/** Counted takes it takes to hatch an egg: the first session ends with a pet. */
export const HATCH_TAKES = 3;

/** Counted takes from one stage to the next: baby → kid → grown, about a week. */
export const GROW_TAKES = 15;
export const STAGES = ['baby', 'kid', 'grown'];

/** How often a hatchling turns out to be a rare colour. */
export const RARE_CHANCE = 1 / 8;

/** The warmth a second (third, …) egg starts with: it is never a cold start. */
export const NEXT_EGG_WARMTH = 1;

/**
 * Feeding has an effect, and only a good one (a pet that wasn't fed grows at the
 * normal speed — there is no penalty to fear):
 *   - fed today: the next FED_BOOST takes today count double towards growing;
 *   - its favourite snack, every TRICK_EVERY times, teaches it a trick.
 */
export const FED_BOOST = 5;
export const TRICK_EVERY = 5;
export const TRICKS = ['spin', 'jump', 'dance', 'roll'];

/** Notes a day before takes start earning only a little. */
export const DAILY_CAP = 60;
// A sprint with fewer notes than this is over in seconds, and pays the token rate.
export const SPRINT_FULL = 6;

export const EARN = {
  take: 3, // every counted take
  extraOctave: 2, // and for a scale, this much more for each octave past the first
  newKey: 4, // a scale not yet played today, or the first sight reading of the day
  firstOfDay: 5, // the first counted take of the day
  // Practice that is not a take counts too: a day logged by hand, and a take kept
  // to listen back to. Each pays once a day — the pet is company for the whole
  // practice, not only for the parts the app can hear.
  practice: 4,
  recording: 2,
  // And the key it asked for: paid once, and paid even past the daily cap. A wish
  // is an invitation, not a wage.
  wish: 6,
  afterCap: 1, // what a take still earns once the day's cap is reached
};

/** The twelve majors a wish can name, in the order the grid shows them. */
export const WISH_KEYS = ['G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'F', 'Bb', 'Eb', 'Ab', 'C'];

/** Snacks: eaten once, bought each time. `fav` is the species that loves it most. */
export const SNACKS = [
  { id: 'berry', cost: 3, fill: 20 },
  { id: 'watermelon', cost: 4, fill: 24 },
  { id: 'cookie', cost: 5, fill: 30 },
  { id: 'treat', cost: 6, fill: 35, special: true }, // the species' own favourite
  { id: 'donut', cost: 6, fill: 32 },
  { id: 'icecream', cost: 7, fill: 36 },
  { id: 'cupcake', cost: 8, fill: 40 },
  { id: 'pizza', cost: 8, fill: 40 },
  { id: 'cake', cost: 9, fill: 45 },
  { id: 'pancakes', cost: 10, fill: 48 },
];

/** The favourite, drawn per species: a fish treat for the cat, a bone for the dog… */
export const FAVOURITE = {
  cat: 'fishtreat',
  dog: 'bone',
  hamster: 'seeds',
  chicken: 'corn',
  fish: 'flakes',
  rabbit: 'carrot',
  koala: 'leaves',
  penguin: 'shrimp',
  fox: 'apple',
};

/** Decorations: bought once, then put out or put away at will. */
export const ITEMS = [
  { id: 'rug', cost: 10, slot: 'rug' },
  { id: 'window', cost: 14, slot: 'window' },
  { id: 'plant', cost: 8, slot: 'plant' },
  { id: 'ball', cost: 6, slot: 'ball' },
  { id: 'bed', cost: 12, slot: 'bed' },
  { id: 'picture', cost: 10, slot: 'picture' },
  { id: 'lamp', cost: 10, slot: 'lamp' },
  { id: 'bunting', cost: 12, slot: 'bunting' },
  { id: 'stand', cost: 20, slot: 'stand' },
  { id: 'wall-mint', cost: 15, slot: 'wall' },
  { id: 'wall-dots', cost: 15, slot: 'wall' },
  { id: 'wall-stars', cost: 18, slot: 'wall' },
  { id: 'clock', cost: 12, slot: 'clock' },
  { id: 'poster', cost: 8, slot: 'poster' },
  { id: 'shelf', cost: 14, slot: 'shelf' },
  { id: 'lights', cost: 14, slot: 'lights' },
  { id: 'flowers', cost: 8, slot: 'flowers' },
  { id: 'metronome', cost: 10, slot: 'metronome' },
  { id: 'toybox', cost: 12, slot: 'toybox' },
  { id: 'beanbag', cost: 14, slot: 'beanbag' },
  { id: 'bookshelf', cost: 18, slot: 'bookshelf' },
  { id: 'piano', cost: 30, slot: 'piano' },
  { id: 'wall-notes', cost: 18, slot: 'wall' },
  { id: 'wall-lilac', cost: 15, slot: 'wall' },
  { id: 'floor-tiles', cost: 16, slot: 'floor' },
  { id: 'floor-dark', cost: 16, slot: 'floor' },
  { id: 'violin', cost: 25, slot: 'violin' },
  { id: 'cello', cost: 35, slot: 'cello' },
  { id: 'drum', cost: 14, slot: 'drum' },
  { id: 'record-player', cost: 18, slot: 'record-player' },
  { id: 'sofa', cost: 28, slot: 'sofa' },
  { id: 'armchair', cost: 18, slot: 'armchair' },
  { id: 'side-table', cost: 12, slot: 'side-table' },
  { id: 'cat-tree', cost: 20, slot: 'cat-tree' },
  { id: 'tent', cost: 22, slot: 'tent' },
  { id: 'globe', cost: 12, slot: 'globe' },
  { id: 'mirror', cost: 12, slot: 'mirror' },
  { id: 'award', cost: 16, slot: 'award' },
  { id: 'hanging-plant', cost: 10, slot: 'hanging-plant' },
  { id: 'kid-bed', cost: 30, slot: 'kid-bed' },
  { id: 'canopy-bed', cost: 40, slot: 'canopy-bed' },
  { id: 'pet-basket', cost: 14, slot: 'pet-basket' },
  { id: 'heart-bed', cost: 16, slot: 'heart-bed' },
  { id: 'nightstand', cost: 12, slot: 'nightstand' },
  { id: 'cactus', cost: 10, slot: 'cactus' },
  { id: 'monstera', cost: 16, slot: 'monstera' },
  { id: 'bonsai', cost: 18, slot: 'bonsai' },
  { id: 'sunflowers', cost: 12, slot: 'sunflowers' },
  { id: 'lemon-tree', cost: 22, slot: 'lemon-tree' },
  { id: 'succulents', cost: 12, slot: 'succulents' },
  { id: 'desk', cost: 24, slot: 'desk' },
  { id: 'dresser', cost: 22, slot: 'dresser' },
  // Christmas: in the shop only while the season lasts (see season.js). What is
  // bought is kept, and can be put out in July if its owner likes.
  { id: 'xmas-tree', cost: 20, slot: 'xmas-tree', season: 'xmas' },
  { id: 'xmas-presents', cost: 10, slot: 'xmas-presents', season: 'xmas' },
  { id: 'xmas-snowman', cost: 12, slot: 'xmas-snowman', season: 'xmas' },
  { id: 'xmas-wreath', cost: 8, slot: 'xmas-wreath', season: 'xmas' },
  { id: 'xmas-stockings', cost: 8, slot: 'xmas-stockings', season: 'xmas' },
  { id: 'xmas-garland', cost: 10, slot: 'xmas-garland', season: 'xmas' },
  { id: 'wall-snow', cost: 15, slot: 'wall', season: 'xmas' },
];

/* ── The avatar ────────────────────────────────────────────────────────── */
//
// The student's own figure, which can stand in the room with the pet. What it is
// — skin, hair colour — is chosen freely: nobody pays to look like themselves.
// What it wears, how its hair is cut, and the moves it knows are bought with
// notes, with a plain set to start from that costs nothing.

// The first six are ordinary skin tones. The rest are the wacky ones — alien
// green, deep-space purple, ice blue and so on — free to wear at any time.
export const SKINS = ['s1', 's2', 's3', 's4', 's5', 's6', 's-alien', 's-purple', 's-blue', 's-mint', 's-orange', 's-grey'];
export const HAIR_COLOURS = ['black', 'brown', 'chestnut', 'blond', 'red', 'grey', 'blue', 'pink'];
// One of each kind is worn at a time. Glasses ('extra'), makeup and face paint,
// an accessory and a hat may each be left off; they all go together.
export const AVATAR_SLOTS = ['hair', 'eyes', 'mouth', 'extra', 'makeup', 'top', 'acc', 'hat', 'move'];
const OPTIONAL_SLOTS = new Set(['extra', 'makeup', 'acc', 'hat']);

export const AVATAR_ITEMS = [
  { id: 'hair-short', slot: 'hair', cost: 0 },
  { id: 'hair-bob', slot: 'hair', cost: 0 },
  { id: 'hair-long', slot: 'hair', cost: 8 },
  { id: 'hair-pony', slot: 'hair', cost: 8 },
  { id: 'hair-curly', slot: 'hair', cost: 10 },
  { id: 'hair-spiky', slot: 'hair', cost: 8 },
  { id: 'hair-buns', slot: 'hair', cost: 12 },
  { id: 'hair-braids', slot: 'hair', cost: 12 },
  { id: 'hair-none', slot: 'hair', cost: 0 },
  { id: 'hair-fringe', slot: 'hair', cost: 8 },
  { id: 'hair-wavy', slot: 'hair', cost: 10 },
  { id: 'hair-pigtails', slot: 'hair', cost: 10 },
  { id: 'hair-topknot', slot: 'hair', cost: 10 },
  { id: 'hair-afro', slot: 'hair', cost: 12 },
  { id: 'hair-mohawk', slot: 'hair', cost: 12 },

  { id: 'eyes-dot', slot: 'eyes', cost: 0 },
  { id: 'eyes-bright', slot: 'eyes', cost: 5 },
  { id: 'eyes-lash', slot: 'eyes', cost: 5 },
  { id: 'eyes-happy', slot: 'eyes', cost: 5 },
  { id: 'eyes-wink', slot: 'eyes', cost: 5 },
  { id: 'eyes-sleepy', slot: 'eyes', cost: 5 },
  { id: 'eyes-star', slot: 'eyes', cost: 8 },
  { id: 'eyes-heart', slot: 'eyes', cost: 8 },
  { id: 'mouth-smile', slot: 'mouth', cost: 0 },
  { id: 'mouth-grin', slot: 'mouth', cost: 4 },
  { id: 'mouth-o', slot: 'mouth', cost: 4 },
  { id: 'mouth-teeth', slot: 'mouth', cost: 4 },
  { id: 'mouth-tongue', slot: 'mouth', cost: 4 },
  { id: 'mouth-cat', slot: 'mouth', cost: 5 },
  { id: 'mouth-smirk', slot: 'mouth', cost: 4 },
  { id: 'extra-glasses', slot: 'extra', cost: 6 },
  { id: 'extra-round', slot: 'extra', cost: 6 },
  { id: 'extra-freckles', slot: 'extra', cost: 4 },
  { id: 'extra-rosy', slot: 'extra', cost: 4 },
  { id: 'extra-sunglasses', slot: 'extra', cost: 8 },
  { id: 'extra-hearts', slot: 'extra', cost: 8 },
  { id: 'extra-stars', slot: 'extra', cost: 8 },

  { id: 'makeup-blush', slot: 'makeup', cost: 4 },
  { id: 'makeup-lips', slot: 'makeup', cost: 4 },
  { id: 'makeup-shadow', slot: 'makeup', cost: 5 },
  { id: 'makeup-glitter', slot: 'makeup', cost: 6 },
  { id: 'makeup-hearts', slot: 'makeup', cost: 6 },
  { id: 'makeup-star', slot: 'makeup', cost: 6 },
  { id: 'makeup-rainbow', slot: 'makeup', cost: 8 },
  { id: 'makeup-whiskers', slot: 'makeup', cost: 6 },

  { id: 'top-tee', slot: 'top', cost: 0 },
  { id: 'top-stripes', slot: 'top', cost: 6 },
  { id: 'top-hoodie', slot: 'top', cost: 10 },
  { id: 'top-overalls', slot: 'top', cost: 10 },
  { id: 'top-dress', slot: 'top', cost: 12 },
  { id: 'top-concert', slot: 'top', cost: 14 },
  { id: 'top-xmas', slot: 'top', cost: 10, season: 'xmas' },
  { id: 'top-rainbow', slot: 'top', cost: 8 },
  { id: 'top-music', slot: 'top', cost: 8 },
  { id: 'top-jersey', slot: 'top', cost: 10 },
  { id: 'top-sweater', slot: 'top', cost: 10 },
  { id: 'top-pyjamas', slot: 'top', cost: 10 },
  { id: 'top-raincoat', slot: 'top', cost: 12 },
  { id: 'top-jacket', slot: 'top', cost: 12 },
  { id: 'top-tutu', slot: 'top', cost: 14 },
  // South Park: a limited edition on the same winter dates as the Christmas
  // things. The clothes and hats are the four friends' own outfits; the red
  // mittens and Towelie's towel finish them off.
  { id: 'top-southpark-stan', slot: 'top', cost: 12, season: 'southpark' },
  { id: 'top-southpark-kyle', slot: 'top', cost: 12, season: 'southpark' },
  { id: 'top-southpark-cartman', slot: 'top', cost: 12, season: 'southpark' },
  { id: 'top-southpark-kenny', slot: 'top', cost: 12, season: 'southpark' },

  { id: 'acc-necklace', slot: 'acc', cost: 6 },
  { id: 'acc-earrings', slot: 'acc', cost: 6 },
  { id: 'acc-scarf', slot: 'acc', cost: 8 },
  { id: 'acc-medal', slot: 'acc', cost: 8 },
  { id: 'acc-neckphones', slot: 'acc', cost: 10 },
  { id: 'acc-backpack', slot: 'acc', cost: 10 },
  { id: 'acc-cape', slot: 'acc', cost: 14 },
  { id: 'acc-southpark-gloves', slot: 'acc', cost: 6, season: 'southpark' },
  { id: 'acc-southpark-towel', slot: 'acc', cost: 8, season: 'southpark' },

  { id: 'hat-bow', slot: 'hat', cost: 6 },
  { id: 'hat-cap', slot: 'hat', cost: 8 },
  { id: 'hat-beanie', slot: 'hat', cost: 8 },
  { id: 'hat-crown', slot: 'hat', cost: 25 },
  { id: 'hat-santa', slot: 'hat', cost: 10, season: 'xmas' },
  { id: 'hat-cat', slot: 'hat', cost: 8 },
  { id: 'hat-bunny', slot: 'hat', cost: 8 },
  { id: 'hat-flowers', slot: 'hat', cost: 10 },
  { id: 'hat-tiara', slot: 'hat', cost: 12 },
  { id: 'hat-headphones', slot: 'hat', cost: 12 },
  { id: 'hat-party', slot: 'hat', cost: 8 },
  { id: 'hat-wizard', slot: 'hat', cost: 15 },
  { id: 'hat-southpark-stan', slot: 'hat', cost: 10, season: 'southpark' },
  { id: 'hat-southpark-kyle', slot: 'hat', cost: 10, season: 'southpark' },
  { id: 'hat-southpark-cartman', slot: 'hat', cost: 10, season: 'southpark' },
  { id: 'hat-southpark-kenny', slot: 'hat', cost: 10, season: 'southpark' },

  { id: 'move-wave', slot: 'move', cost: 0 },
  { id: 'move-jump', slot: 'move', cost: 8 },
  { id: 'move-bow', slot: 'move', cost: 8 },
  { id: 'move-spin', slot: 'move', cost: 10 },
  { id: 'move-dance', slot: 'move', cost: 12 },
  { id: 'move-violin', slot: 'move', cost: 15 },
  { id: 'move-clap', slot: 'move', cost: 8 },
  { id: 'move-hop', slot: 'move', cost: 8 },
  { id: 'move-cheer', slot: 'move', cost: 10 },
  { id: 'move-wiggle', slot: 'move', cost: 10 },
  { id: 'move-conduct', slot: 'move', cost: 15 },
];

export const AVATAR_X = [34, 366]; // how far along the floor it can be stood
export const AVATAR_Y = [224, 294]; // how far back (and forward) — where its feet are
const AVATAR_FEET = 271; // where it stood before it could go back and forth

export function freshAvatar() {
  return {
    in: false, // standing in the room
    x: 318,
    y: AVATAR_FEET,
    skin: 's2',
    hairColour: 'brown',
    wear: { hair: 'hair-short', eyes: 'eyes-dot', mouth: 'mouth-smile', extra: null, makeup: null, top: 'top-tee', acc: null, hat: null, move: 'move-wave' },
  };
}

const avatarItem = (id) => AVATAR_ITEMS.find((i) => i.id === id);

/** Is a seasonal thing in season? A season may be one name or a list of them. */
const seasonHas = (item, season) => {
  if (!item.season) return true;
  const on = Array.isArray(season) ? season : season == null ? [] : [season];
  return on.includes(item.season);
};

/** Free things are everybody's; the rest are owned once bought. */
export function avatarOwns(pet, id) {
  const item = avatarItem(id);
  return Boolean(item) && (item.cost === 0 || pet.owned.includes(id));
}

/** A saved avatar, made whole: unknown or unowned things fall back to the plain set. */
function soundAvatar(pet) {
  const base = freshAvatar();
  const a = pet.avatar && typeof pet.avatar === 'object' ? pet.avatar : {};
  const wear = { ...base.wear, ...(a.wear && typeof a.wear === 'object' ? a.wear : {}) };
  for (const slot of AVATAR_SLOTS) {
    const item = avatarItem(wear[slot]);
    const ok = item && item.slot === slot && avatarOwns(pet, item.id);
    if (!ok) wear[slot] = OPTIONAL_SLOTS.has(slot) ? null : base.wear[slot];
  }
  return {
    in: Boolean(a.in),
    x: Math.max(AVATAR_X[0], Math.min(AVATAR_X[1], Number.isFinite(Number(a.x)) ? Number(a.x) : base.x)),
    y: Math.max(AVATAR_Y[0], Math.min(AVATAR_Y[1], a.y != null && Number.isFinite(Number(a.y)) ? Number(a.y) : base.y)),
    skin: SKINS.includes(a.skin) ? a.skin : base.skin,
    hairColour: HAIR_COLOURS.includes(a.hairColour) ? a.hairColour : base.hairColour,
    wear,
  };
}

/** Skin and hair colour (free), whether it is in the room, and where it stands. */
export function setAvatar(pet, change = {}) {
  const next = { ...change };
  // something made up changes nothing, rather than resetting what was chosen
  if ('skin' in next && !SKINS.includes(next.skin)) delete next.skin;
  if ('hairColour' in next && !HAIR_COLOURS.includes(next.hairColour)) delete next.hairColour;
  if ('x' in next && !Number.isFinite(Number(next.x))) delete next.x;
  if ('y' in next && !Number.isFinite(Number(next.y))) delete next.y;
  pet.avatar = soundAvatar({ ...pet, avatar: { ...pet.avatar, ...next, wear: pet.avatar.wear } });
  return pet.avatar;
}

/**
 * Put something on. A hat or a pair of glasses already on comes off instead.
 * Returns false for something not owned.
 */
export function wear(pet, id) {
  const item = avatarItem(id);
  if (!item || !avatarOwns(pet, id)) return false;
  const on = pet.avatar.wear[item.slot] === id;
  pet.avatar.wear[item.slot] = on && OPTIONAL_SLOTS.has(item.slot) ? null : id;
  return true;
}

/** Buy it and put it on. The same rules as the furniture: enough notes, and in season. */
export function buyAvatar(pet, id, season = null) {
  const item = avatarItem(id);
  if (!item || avatarOwns(pet, id) || pet.notes < item.cost) return false;
  if (!seasonHas(item, season)) return false;
  pet.notes -= item.cost;
  pet.owned.push(id);
  pet.avatar.wear[item.slot] = id;
  return true;
}

/** On the avatar's shelves: free and bought things always, seasonal ones in season. */
export function avatarInShop(pet, item, season = null) {
  return seasonHas(item, season) || pet.owned.includes(item.id);
}

/** What the shop has on its shelves: everything in season, and anything already owned. */
export function inShop(pet, item, season = null) {
  return seasonHas(item, season) || pet.owned.includes(item.id);
}

/**
 * How far each thing in the room may be dragged from where it is first put down,
 * in room units (the room is 400 wide, the floor runs from y 204 to 300). Things
 * on the floor go anywhere on it — back towards the wall or forward to its front
 * edge (each range keeps the thing's feet on the floor and its top in the room);
 * the room draws whatever stands further forward in front. Things on the wall go
 * anywhere on the wall. The bowl counts as furniture here, though it is never
 * bought.
 */
export const ITEM_RANGE = {
  window: { x: [-44, 250], y: [-32, 64] },
  picture: { x: [-272, 54], y: [-42, 64] },
  lamp: { x: [-336, 14], y: [-59, 25] },
  plant: { x: [-12, 342], y: [-59, 25] },
  stand: { x: [-66, 272], y: [-59, 25] },
  bed: { x: [-246, 54], y: [-66, 18] },
  rug: { x: [-76, 76], y: [-36, 14] },
  bowl: { x: [-98, 246], y: [-65, 19] },
  // the fish's bowl and the table under it; the fish goes along
  fishbowl: { x: [-140, 140], y: [-62, 22] },
  clock: { x: [-176, 176], y: [-26, 108] },
  poster: { x: [-154, 196], y: [-70, 58] },
  shelf: { x: [-2, 340], y: [-104, 36] },
  flowers: { x: [-110, 250], y: [-6, 78] },
  metronome: { x: [-210, 156], y: [-76, 8] },
  toybox: { x: [-320, 22], y: [-83, 1] },
  beanbag: { x: [-26, 300], y: [-78, 6] },
  bookshelf: { x: [-212, 134], y: [-12, 72] },
  piano: { x: [-138, 182], y: [-13, 71] },
  'xmas-tree': { x: [-218, 108], y: [-14, 70] },
  'xmas-presents': { x: [-166, 166], y: [-83, 1] },
  'xmas-snowman': { x: [-50, 294], y: [-81, 3] },
  'xmas-wreath': { x: [-228, 128], y: [-40, 96] },
  'xmas-stockings': { x: [-4, 340], y: [-50, 78] },
  // floor: feet between 214 and 298, and the drawing inside the room's sides
  violin: { x: [-96, 244], y: [-49, 35] },
  cello: { x: [-128, 218], y: [-75, 9] },
  drum: { x: [-226, 124], y: [-79, 5] },
  'record-player': { x: [-176, 172], y: [-84, 0] },
  sofa: { x: [-12, 252], y: [-22, 62] },
  armchair: { x: [-292, 44], y: [-22, 62] },
  'side-table': { x: [-354, 8], y: [-24, 60] },
  'cat-tree': { x: [-4, 344], y: [-83, 1] },
  tent: { x: [-270, 56], y: [-77, 7] },
  globe: { x: [-120, 244], y: [-60, 24] },
  // wall: on the wall, under the ceiling, above the skirting
  mirror: { x: [-342, 30], y: [-56, 96] },
  award: { x: [-226, 130], y: [-86, 70] },
  'hanging-plant': { x: [-10, 350], y: [0, 40] },
  'kid-bed': { x: [-146, 126], y: [-36, 48] },
  'canopy-bed': { x: [-38, 230], y: [-41, 43] },
  'pet-basket': { x: [-28, 298], y: [-78, 6] },
  'heart-bed': { x: [-288, 48], y: [-82, 2] },
  'nightstand': { x: [-112, 254], y: [-26, 58] },
  'cactus': { x: [-338, 26], y: [-72, 12] },
  'monstera': { x: [-288, 18], y: [-56, 28] },
  'bonsai': { x: [-234, 118], y: [-34, 50] },
  'sunflowers': { x: [-172, 168], y: [-56, 28] },
  'lemon-tree': { x: [-54, 274], y: [-64, 20] },
  'desk': { x: [-290, 14], y: [-37, 47] },
  'dresser': { x: [-18, 302], y: [-18, 66] },
  succulents: { x: [-154, 166], y: [-100, 30] },
};

const FISH_SPOTS = {
  'xmas-presents': { x: 120, y: 0 },
  piano: { x: -138, y: 0 },
  bookshelf: { x: 134, y: 0 },
  poster: { x: -26, y: -58 },
  metronome: { x: 64, y: 0 },
};

const DAY_MS = 24 * 60 * 60 * 1000;
/** Fullness lost per day — a gentle drift, about one snack a day keeps it content. */
const HUNGER_PER_DAY = 35;

/** The rooms a student can have, in the order they are opened. */
export const ROOMS = ['practice', 'bedroom', 'playroom', 'sunroom'];
/** What opening one more room costs, in notes. */
export const ROOM_COST = 25;

function freshRoom() {
  return { placed: [], wall: null, floor: null, where: {} };
}

export function emptyPet() {
  return {
    v: 2,
    notes: 0,
    egg: null, // { species, warmth }
    pet: null, // { species, name, born, fullness, fedAt, snacks }
    owned: [],
    placed: [],
    wall: null, // the wallpaper item in use, or null for the plain one
    floor: null, // the floor laid, or null for the boards the room came with
    day: freshDay(''),
    // The key it would like to hear today, or null — see ensureWish().
    wish: null,
    lastSeen: 0,
    totalEarned: 0,
    friends: [], // grown (or set-aside) pets, waiting in the pet book
    dex: {}, // { [species]: { plain: n, rare: n } } — every hatch, ever
    // The memory book — see remember() — and the plan for next time.
    book: freshBook(),
    avatar: freshAvatar(), // the student's own figure — see the avatar section
    where: {}, // { [item]: { x, y } } — how far each thing has been dragged
    // More rooms to decorate. placed/wall/floor/where above always hold the room
    // being shown; the others wait here — see switchRoom().
    rooms: [freshRoom()],
    room: 0,
    tips: {}, // hints already taken up, so they stop being offered
    plan: null, // { cue, day } — when the student said they would practise next
    kept: null, // { cue, day } — a plan that was kept, until the room has said so
  };
}

/**
 * Brings an older save up to date. A pet hatched before pets grew starts as a
 * kid rather than shrinking back to a baby, and goes into the pet book.
 */
function upgrade(p) {
  if (!Array.isArray(p.friends)) p.friends = [];
  p.avatar = soundAvatar(p);
  if (!p.dex || typeof p.dex !== 'object') p.dex = {};
  if (p.pet) {
    if (!Number.isFinite(p.pet.growth)) p.pet.growth = GROW_TAKES;
    if (!p.pet.variant) p.pet.variant = 'plain';
    if (!p.pet.seen) p.pet.seen = stageOf(p.pet);
    if (!(p.dex[p.pet.species] && p.dex[p.pet.species][p.pet.variant])) note(p, p.pet);
  }
  // A save from before the memory book. It cannot know what was played, so it
  // starts counting now — but it does know who hatched and when, and a student
  // who has been practising for weeks is not told that today's take is their
  // first.
  if (!p.book || typeof p.book !== 'object') {
    p.book = freshBook();
    const before = Boolean(p.pet || p.friends.length || p.totalEarned > 0);
    if (before) p.book.firsts.take = 'before';
    for (const animal of [...p.friends, p.pet].filter(Boolean)) {
      if (!Number.isFinite(animal.born)) continue;
      remember(p, `hatched:${animal.born}`, dayKeyOf(animal.born), { kind: 'hatched', species: animal.species });
      const stage = stageOf(animal);
      if (stage !== 'baby') p.book.firsts[`grew:kid:${animal.born}`] = 'before';
      if (stage === 'grown') p.book.firsts[`grew:grown:${animal.born}`] = 'before';
    }
    p.book.entries.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    p.book.unseen = 0; // old news is not announced
  } else {
    p.book = { ...freshBook(), ...p.book };
    if (!Array.isArray(p.book.keys)) p.book.keys = [];
    if (!Array.isArray(p.book.entries)) p.book.entries = [];
    if (!p.book.firsts || typeof p.book.firsts !== 'object') p.book.firsts = {};
  }
  if (p.plan && !PLAN_CUES.includes(p.plan.cue)) p.plan = null;
  if (!p.where || typeof p.where !== 'object' || Array.isArray(p.where)) p.where = {};
  for (const id of Object.keys(p.where)) {
    if (ITEM_RANGE[id]) moveItem(p, id, p.where[id] && p.where[id].x, p.where[id] && p.where[id].y);
    else delete p.where[id];
  }
  if (!p.tips || typeof p.tips !== 'object') p.tips = {};
  if (!ITEMS.some((i) => i.slot === 'floor' && i.id === p.floor)) p.floor = null;
  // A save from before there were more rooms: what it has is the first room.
  if (!Array.isArray(p.rooms) || !p.rooms.length) p.rooms = [freshRoom()];
  p.rooms = p.rooms.slice(0, ROOMS.length).map((r) => soundRoom(r));
  p.room = Number.isInteger(p.room) && p.room >= 0 && p.room < p.rooms.length ? p.room : 0;
  p.v = 3;
  return p;
}

/**
 * Write a memory down, once. `id` is what makes it a first — the same id is
 * never written twice — and `data` is whatever the page needs to say it.
 */
function remember(p, id, day, data = {}) {
  const book = p.book;
  if (book.firsts[id]) return false;
  book.firsts[id] = day || 'yes';
  book.entries.push({ id, day, ...data });
  if (book.entries.length > BOOK_LIMIT) book.entries.splice(0, book.entries.length - BOOK_LIMIT);
  book.unseen = Math.min(book.entries.length, (book.unseen || 0) + 1);
  return true;
}

/** Is this the id of a real key — 'G', 'Bb', 'F#m' — and not a demo's? */
const isKeyId = (id) => /^[A-G](#|b)?m?$/.test(String(id || ''));

/** A day with any practice in it: counted once, and never as a chain. */
function countDay(p, dayKey, made) {
  const book = p.book;
  if (!dayKey || book.lastDay === dayKey) return;
  book.lastDay = dayKey;
  book.days += 1;
  for (const mark of DAY_MARKS) {
    if (book.days === mark && remember(p, `days:${mark}`, dayKey, { kind: 'days', n: mark })) made.push(`days:${mark}`);
  }
}

/** What a counted take adds to the book. Returns the ids of any new memories. */
function recordTake(p, { kind, id, dayKey, octaves, grew }) {
  const book = p.book;
  const made = [];
  const add = (memId, data) => {
    if (remember(p, memId, dayKey, data)) made.push(memId);
  };
  book.takes += 1;
  countDay(p, dayKey, made);
  add('take', { kind: 'take' });
  if (kind === 'scale' && isKeyId(id)) {
    if (!book.keys.includes(id)) book.keys.push(id);
    add(`key:${id}`, { kind: 'key', key: id });
    if (WISH_KEYS.every((k) => book.keys.includes(k))) add('allMajors', { kind: 'allMajors' });
    if ((Number(octaves) || 1) >= 2) add('twoOctaves', { kind: 'twoOctaves' });
  }
  if (kind === 'sight') add('sight', { kind: 'sight' });
  if (kind === 'sprint') add('sprint', { kind: 'sprint' });
  if (kind === 'rhythm') add('rhythm', { kind: 'rhythm' });
  if (kind === 'trill') add('trill', { kind: 'trill' });
  if (kind === 'piece') add('piece', { kind: 'piece' });
  for (const mark of TAKE_MARKS) {
    if (book.takes === mark) add(`takes:${mark}`, { kind: 'takes', n: mark });
  }
  if (grew && p.pet) add(`grew:${grew}:${p.pet.born}`, { kind: 'grew', stage: grew, name: p.pet.name || '' });
  return made;
}

/** The book at a glance: days and takes, and how many keys have been heard. */
export function bookSummary(pet) {
  const book = pet.book || freshBook();
  const keys = book.keys || [];
  return {
    days: book.days || 0,
    takes: book.takes || 0,
    majors: WISH_KEYS.filter((k) => keys.includes(k)).length,
    minors: keys.filter((k) => /m$/.test(k)).length,
    keys,
    unseen: book.unseen || 0,
  };
}

/** The book has been read: nothing in it is new any more. */
export function bookSeen(pet) {
  if (pet.book) pet.book.unseen = 0;
}

/**
 * "When will I hear you next?" The student's own answer, kept until practice on
 * a later day — at which point it has been kept, whatever the clock said.
 */
export function makePlan(pet, cue, dayKey = dayKeyOf()) {
  if (!PLAN_CUES.includes(cue)) return false;
  pet.plan = { cue, day: dayKey };
  return true;
}

export function clearPlan(pet) {
  pet.plan = null;
}

/** A kept plan the room has not yet been glad about: handed over once. */
export function takeKept(pet) {
  const kept = pet.kept || null;
  pet.kept = null;
  return kept;
}

function note(p, animal) {
  const entry = (p.dex[animal.species] = p.dex[animal.species] || { plain: 0, rare: 0 });
  entry[animal.variant] = (entry[animal.variant] || 0) + 1;
}

export function storageKey(profileId) {
  return `scaleStudio.pet.v1.${profileId || 'default'}`;
}

export function loadPet(profileId, storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(storageKey(profileId));
    if (!raw) return emptyPet();
    const parsed = JSON.parse(raw);
    const base = emptyPet();
    return upgrade({
      ...base,
      ...parsed,
      day: { ...base.day, ...(parsed.day || {}) },
      owned: Array.isArray(parsed.owned) ? parsed.owned : [],
      placed: Array.isArray(parsed.placed) ? parsed.placed : [],
      // not the empty book a new pet gets: upgrade() has to tell them apart
      book: parsed.book && typeof parsed.book === 'object' ? parsed.book : null,
    });
  } catch {
    return emptyPet();
  }
}

export function savePet(profileId, pet, storage = globalThis.localStorage) {
  try {
    if (storage) storage.setItem(storageKey(profileId), JSON.stringify(pet));
  } catch {
    /* private mode or full storage: the pet lives for this visit */
  }
}

/**
 * Notes are earned by practice. `kind` is 'scale', 'sight', 'sprint', 'rhythm', 'trill' or
 * 'piece' (a piece played in Listen) for a counted take, 'practice' for a day of practice logged by hand, and 'recording'
 * for a take kept to listen back to; `id` is the scale's key for a scale.
 *
 * Returns what was earned in all, the part of it that was the new-key bonus, the
 * part that was the day's wish, whether the egg warmed, and whether the pet grew.
 */
export function earn(pet, { kind = 'scale', id = '', dayKey = '', octaves = 1, small = false } = {}) {
  if (pet.day.key !== dayKey) pet.day = freshDay(dayKey);
  const day = pet.day;
  ensureWish(pet, dayKey);

  // Practice that is not a take: a day logged by hand, and a take kept to listen
  // back to. Each pays once a day, counts towards the same cap, and does not warm
  // the egg or grow the pet — those follow the takes the app itself hears.
  if (kind === 'practice' || kind === 'recording') {
    const flag = kind === 'practice' ? 'practice' : 'recording';
    const nothing = { amount: 0, warmed: false, bonus: 0, grew: null, boosted: false, wished: 0, memories: [], kept: null };
    if (day[flag]) return nothing;
    day[flag] = true;
    const amount = kind === 'practice' ? EARN.practice : EARN.recording;
    credit(pet, day, amount);
    // A day logged by hand is a day of practice in the book as well.
    const memories = [];
    if (kind === 'practice') countDay(pet, dayKey, memories);
    return { ...nothing, amount, memories, kept: kind === 'practice' ? keepPlan(pet, dayKey) : null };
  }

  const fresh =
    (kind === 'scale' && id && !day.keys.includes(id)) ||
    (kind === 'sight' && !day.sight) ||
    (kind === 'sprint' && !day.sprint) ||
    (kind === 'rhythm' && !day.rhythm) ||
    (kind === 'trill' && !day.trill) ||
    (kind === 'piece' && !day.piece);
  // The new-key bonus stands apart from the cap, so it can be shown on its own.
  const bonus = fresh ? EARN.newKey : 0;
  // The wish: the key it asked for today, paid once — and paid even past the cap,
  // because it is an invitation rather than a wage.
  let wished = 0;
  if (kind === 'scale' && id && pet.wish && pet.wish.key === dayKey && pet.wish.id === id && !pet.wish.done) {
    pet.wish.done = true;
    wished = EARN.wish;
  }
  let base;
  if (day.earned >= DAILY_CAP) {
    base = EARN.afterCap;
  } else {
    // A two-octave scale is twice the playing of a one-octave one, and pays more.
    const extra = kind === 'scale' ? Math.max(0, Math.min(2, (Number(octaves) || 1) - 1)) * EARN.extraOctave : 0;
    // `small` is a take that is over almost as soon as it starts — a sprint of
    // only a few notes. It still counts (the day, the egg, the pet's growth and
    // the day's first-time bonuses), but it pays the token rate, so that the
    // quickest way to a day's notes is never the shortest possible exercise.
    base = (small ? EARN.afterCap : EARN.take) + extra;
    if (!day.any) base += EARN.firstOfDay;
    base = Math.min(base, DAILY_CAP - day.earned + EARN.afterCap);
  }
  const amount = base + bonus + wished;
  day.any = true;
  if (kind === 'scale' && id && !day.keys.includes(id)) day.keys.push(id);
  if (kind === 'sight') day.sight = true;
  if (kind === 'sprint') day.sprint = true;
  if (kind === 'rhythm') day.rhythm = true;
  if (kind === 'trill') day.trill = true;
  if (kind === 'piece') day.piece = true;
  credit(pet, day, amount);

  let warmed = false;
  if (pet.egg && pet.egg.warmth < HATCH_TAKES) {
    pet.egg.warmth += 1;
    warmed = true;
  }
  // The pet in the room grows with every counted take, whatever it scored — and
  // twice as fast for a few takes on a day it has been fed.
  let grew = null;
  let boosted = false;
  if (pet.pet && pet.pet.name) {
    const before = stageOf(pet.pet);
    boosted = boostLeft(pet, dayKey) > 0;
    if (boosted) pet.pet.boost = { day: dayKey, used: (pet.pet.boost?.day === dayKey ? pet.pet.boost.used : 0) + 1 };
    pet.pet.growth = (pet.pet.growth || 0) + (boosted ? 2 : 1);
    const after = stageOf(pet.pet);
    if (after !== before) grew = after;
  }
  const memories = recordTake(pet, { kind, id, dayKey, octaves, grew });
  return { amount, warmed, bonus, grew, boosted, wished, memories, kept: keepPlan(pet, dayKey) };
}

/**
 * Practice on a later day than the plan was made: the plan was kept. Nothing is
 * paid for it — a plan that earns is a wage, and stops working the day the wage
 * stops — it is only set aside for the room to be glad about.
 */
function keepPlan(pet, dayKey) {
  if (!pet.plan || !dayKey || pet.plan.day === dayKey) return null;
  pet.kept = { cue: pet.plan.cue, day: dayKey };
  pet.plan = null;
  return pet.kept.cue;
}

/** A day's tally, empty. */
function freshDay(dayKey) {
  return {
    key: dayKey,
    earned: 0,
    keys: [],
    sight: false,
    sprint: false,
    rhythm: false,
    any: false,
    practice: false,
    recording: false,
  };
}

/** Notes into the purse and into the day's tally, against the same cap. */
function credit(pet, day, amount) {
  day.earned += amount;
  pet.notes += amount;
  pet.totalEarned = (pet.totalEarned || 0) + amount;
}

/**
 * The key the pet would like to hear today.
 *
 * One a day, chosen at random from the twelve majors and held for the whole day
 * so the room can name it. Granting it pays a bonus; not granting it costs
 * nothing at all, and tomorrow's is a different one — an invitation, never a
 * chore, and never something to lose.
 */
export function ensureWish(pet, dayKey, roll = Math.random) {
  if (pet.wish && pet.wish.key === dayKey) return pet.wish;
  // An egg has no opinions, and a pet with no name has not been introduced yet.
  if (!pet.pet || !pet.pet.name) {
    pet.wish = null;
    return null;
  }
  const id = WISH_KEYS[Math.min(WISH_KEYS.length - 1, Math.floor(roll() * WISH_KEYS.length))];
  pet.wish = { key: dayKey, id, done: false };
  return pet.wish;
}

/** The local calendar day, as the journal writes it. */
export function dayKeyOf(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Double-growth takes left today: FED_BOOST on a day it was fed, less those used.
 * Growing up does not cancel the help that is left: reaching adult size on a
 * boosted take used to hide all the remaining boosted takes from the pet room
 * and the scale picker. The pet keeps them, and they stay doubled, until used.
 */
export function boostLeft(pet, dayKey = dayKeyOf()) {
  const a = pet.pet;
  if (!a || a.fedDay !== dayKey) return 0;
  const used = a.boost && a.boost.day === dayKey ? a.boost.used : 0;
  return Math.max(0, FED_BOOST - used);
}

/** The tricks a pet knows, in the order it learned them. */
export function tricksOf(animal) {
  if (!animal) return [];
  return TRICKS.slice(0, Math.min(TRICKS.length, Math.floor((animal.favs || 0) / TRICK_EVERY)));
}

/** Favourite snacks still to go before the next trick, or null when it knows them all. */
export function toNextTrick(animal) {
  if (!animal || tricksOf(animal).length >= TRICKS.length) return null;
  return { done: (animal.favs || 0) % TRICK_EVERY, need: TRICK_EVERY };
}

/* ── Growing ───────────────────────────────────────────────────────────── */

export function stageOf(animal) {
  if (!animal) return null;
  const g = Number.isFinite(animal.growth) ? animal.growth : GROW_TAKES;
  return STAGES[Math.min(STAGES.length - 1, Math.floor(g / GROW_TAKES))];
}

/** Takes done and needed for the next stage, or null once grown. */
export function growthToNext(animal) {
  if (!animal || stageOf(animal) === 'grown') return null;
  const g = animal.growth || 0;
  return { done: g % GROW_TAKES, need: GROW_TAKES, next: STAGES[Math.floor(g / GROW_TAKES) + 1] };
}

/**
 * A stage reached since the room last showed it, for the celebration — and
 * marks it shown. Null when there is nothing new.
 */
export function unseenGrowth(pet) {
  if (!pet.pet) return null;
  const now = stageOf(pet.pet);
  if (pet.pet.seen === now) return null;
  pet.pet.seen = now;
  return now;
}

/** Every pet the student has: the one in the room first, then the pet book's. */
export function allPets(pet) {
  return (pet.pet ? [pet.pet] : []).concat(pet.friends || []);
}

/** A new egg may be chosen once there is no one left still growing up. */
export function canChooseNextEgg(pet) {
  return Boolean(pet.pet) && !pet.egg && allPets(pet).every((a) => stageOf(a) === 'grown');
}

/**
 * The next egg: the pet in the room goes to the pet book (it is kept, and can
 * come back any time) and the egg takes its place in the nest, already warm.
 */
export function chooseNextEgg(pet, species) {
  if (!canChooseNextEgg(pet) || !SPECIES.includes(species)) return false;
  pet.friends.unshift(pet.pet);
  pet.pet = null;
  pet.egg = { species, warmth: NEXT_EGG_WARMTH };
  return true;
}

/** Brings a pet from the pet book into the room; the one there takes its place. */
export function switchTo(pet, index) {
  if (pet.egg || !Array.isArray(pet.friends)) return false;
  const friend = pet.friends[index];
  if (!friend) return false;
  pet.friends.splice(index, 1);
  if (pet.pet) pet.friends.splice(index, 0, pet.pet);
  pet.pet = friend;
  return true;
}

/** Hatches and species seen, for the pet book's count. */
export function dexCount(pet) {
  let found = 0;
  for (const species of SPECIES) {
    const e = (pet.dex || {})[species];
    if (e && e.plain) found += 1;
    if (e && e.rare) found += 1;
  }
  return { found, total: SPECIES.length * 2 };
}

export function chooseEgg(pet, species) {
  if (pet.pet || !SPECIES.includes(species)) return false;
  pet.egg = { species, warmth: 0 };
  return true;
}

export function readyToHatch(pet) {
  return Boolean(pet.egg && !pet.pet && pet.egg.warmth >= HATCH_TAKES);
}

export function hatch(pet, now = Date.now(), roll = Math.random()) {
  if (!readyToHatch(pet)) return false;
  pet.pet = {
    species: pet.egg.species,
    name: '',
    born: now,
    fullness: 70,
    fedAt: now,
    snacks: 0,
    growth: 0,
    seen: 'baby',
    variant: roll < RARE_CHANCE ? 'rare' : 'plain',
  };
  pet.egg = null;
  if (!pet.dex) pet.dex = {};
  note(pet, pet.pet);
  if (!pet.book) pet.book = freshBook();
  remember(pet, `hatched:${now}`, dayKeyOf(now), { kind: 'hatched', species: pet.pet.species });
  return true;
}

/**
 * The takes a named pet has already been given, as a head start.
 *
 * The endowed-progress effect: people finish a card that arrives with two stamps
 * on it far more often than one that starts empty (Nunes & Drèze). The first
 * stage of the very first pet therefore begins a little way in — once, at the
 * moment the student names it, never on a rename and never for a later pet, whose
 * egg already arrives warm instead.
 */
export const HEADSTART = 3;

export function name(pet, value) {
  if (!pet.pet) return false;
  const clean = String(value || '').trim().slice(0, 18);
  if (!clean) return false;
  const first = !pet.pet.name;
  pet.pet.name = clean;
  // Only the first animal a student ever names: a later pet already arrives warm
  // as an egg, and a second head start would make the first one mean nothing.
  if (first && !pet.pet.growth && !(pet.friends || []).length) pet.pet.growth = HEADSTART;
  return true;
}

/** How full the pet feels now — it drifts down with time, never below zero. */
export function fullness(pet, now = Date.now()) {
  if (!pet.pet) return 0;
  const days = Math.max(0, now - (pet.pet.fedAt || now)) / DAY_MS;
  return Math.max(0, Math.min(100, (pet.pet.fullness || 0) - days * HUNGER_PER_DAY));
}

/** Would it like a snack? Only ever a wish, never a need. */
export function wantsSnack(pet, now = Date.now()) {
  return Boolean(pet.pet) && fullness(pet, now) < 40;
}

export function snackFor(species, snackId) {
  const snack = SNACKS.find((s) => s.id === snackId);
  if (!snack) return null;
  const look = snack.special ? FAVOURITE[species] || 'cookie' : snack.id;
  return { ...snack, look, favourite: Boolean(snack.special) };
}

/**
 * A snack for the student's own figure: just for fun. It costs the same, fills
 * nobody up and teaches no tricks; the pet's favourite is the pet's.
 */
export function eatSelf(pet, snackId) {
  const snack = SNACKS.find((s) => s.id === snackId);
  if (!snack || snack.special || pet.notes < snack.cost) return null;
  pet.notes -= snack.cost;
  return { ...snack, look: snack.id };
}

export function feed(pet, snackId, now = Date.now(), dayKey = dayKeyOf(now)) {
  if (!pet.pet) return null;
  const snack = snackFor(pet.pet.species, snackId);
  if (!snack || pet.notes < snack.cost) return null;
  pet.notes -= snack.cost;
  pet.pet.fullness = Math.min(100, fullness(pet, now) + snack.fill);
  pet.pet.fedAt = now;
  pet.pet.snacks = (pet.pet.snacks || 0) + 1;
  // The first snack of the day switches on the growth boost for today. It is
  // offered at every age: being grown up must not silently lose a snack's help.
  const boostStarted = pet.pet.fedDay !== dayKey;
  pet.pet.fedDay = dayKey;
  let learned = null;
  if (snack.favourite) {
    const before = tricksOf(pet.pet).length;
    pet.pet.favs = (pet.pet.favs || 0) + 1;
    const now2 = tricksOf(pet.pet);
    if (now2.length > before) learned = now2[now2.length - 1];
  }
  return { ...snack, learned, boostStarted };
}

export function buy(pet, itemId, season = null) {
  const item = ITEMS.find((i) => i.id === itemId);
  if (!item || pet.owned.includes(itemId) || pet.notes < item.cost) return false;
  if (!seasonHas(item, season)) return false; // out of season: not for sale
  pet.notes -= item.cost;
  pet.owned.push(itemId);
  place(pet, itemId, true);
  // A fish's bowl stands on a table in the middle of the room; what would be
  // put down behind it goes beside it instead.
  if (pet.pet && pet.pet.species === 'fish' && FISH_SPOTS[itemId] && !(pet.where && pet.where[itemId])) {
    moveItem(pet, itemId, FISH_SPOTS[itemId].x, FISH_SPOTS[itemId].y);
  }
  return true;
}

/** Put a bought decoration out, or away. A wallpaper or a floor replaces the one in use. */
export function place(pet, itemId, on = !isPlaced(pet, itemId)) {
  const item = ITEMS.find((i) => i.id === itemId);
  if (!item || !pet.owned.includes(itemId)) return false;
  if (item.slot === 'wall' || item.slot === 'floor') {
    pet[item.slot] = on ? itemId : null;
    return true;
  }
  pet.placed = pet.placed.filter((id) => id !== itemId);
  if (on) pet.placed.push(itemId);
  return true;
}

export function isPlaced(pet, itemId) {
  const item = ITEMS.find((i) => i.id === itemId);
  if (!item) return false;
  if (item.slot === 'wall' || item.slot === 'floor') return pet[item.slot] === itemId;
  return pet.placed.includes(itemId);
}

/** Where a thing in the room has been dragged to, as an offset from its first place. */
export function itemAt(pet, id) {
  const at = pet.where && pet.where[id];
  return { x: (at && at.x) || 0, y: (at && at.y) || 0 };
}

/** Put a thing somewhere else. It stays in the room: the offset is held to its range. */
export function moveItem(pet, id, x, y) {
  const range = ITEM_RANGE[id];
  if (!range) return null;
  const hold = (v, [lo, hi]) => Math.round(Math.min(hi, Math.max(lo, Number(v) || 0)));
  if (!pet.where || typeof pet.where !== 'object') pet.where = {};
  pet.where[id] = { x: hold(x, range.x), y: hold(y, range.y) };
  return pet.where[id];
}

/** Back after a while? The room greets you — gladly, never reproachfully. */
export function visit(pet, now = Date.now()) {
  const away = pet.lastSeen ? now - pet.lastSeen : 0;
  pet.lastSeen = now;
  return { away, longAway: away > 20 * 60 * 60 * 1000 };
}

function soundRoom(r) {
  const room = r && typeof r === 'object' ? r : {};
  const has = (id, slot) => ITEMS.some((i) => i.id === id && (slot ? i.slot === slot : true));
  return {
    placed: Array.isArray(room.placed) ? room.placed.filter((id) => has(id)) : [],
    wall: has(room.wall, 'wall') ? room.wall : null,
    floor: has(room.floor, 'floor') ? room.floor : null,
    where: room.where && typeof room.where === 'object' && !Array.isArray(room.where) ? room.where : {},
  };
}

/** Rooms opened so far, and which one is showing. */
export function roomsOf(pet) {
  return { count: (pet.rooms || [1]).length, current: pet.room || 0, max: ROOMS.length, names: ROOMS };
}

/**
 * Go to another room. What is out in this one stays put there; the room you go
 * to comes back just as it was left. Things bought can go out in any room.
 */
export function switchRoom(pet, index) {
  if (!Array.isArray(pet.rooms) || !pet.rooms.length) pet.rooms = [freshRoom()];
  if (!Number.isInteger(index) || index < 0 || index >= pet.rooms.length) return false;
  const here = pet.room || 0;
  if (index === here) return true;
  pet.rooms[here] = { placed: [...pet.placed], wall: pet.wall, floor: pet.floor, where: { ...(pet.where || {}) } };
  const next = soundRoom(pet.rooms[index]);
  pet.placed = [...next.placed];
  pet.wall = next.wall;
  pet.floor = next.floor;
  pet.where = { ...next.where };
  pet.room = index;
  return true;
}

/** Open one more room — an empty one — and go into it. */
export function addRoom(pet) {
  if (!Array.isArray(pet.rooms) || !pet.rooms.length) pet.rooms = [freshRoom()];
  if (pet.rooms.length >= ROOMS.length || pet.notes < ROOM_COST) return false;
  pet.notes -= ROOM_COST;
  pet.rooms.push(freshRoom());
  return switchRoom(pet, pet.rooms.length - 1);
}
