import { drawHorizon, gull, palm, TILT } from './horizon';
import { createBall } from './ball';
import { BIG, drawBit, drawPrint, drawStick, drawWriting, REACH, TINTS, type BitKind } from './bits';
import { createScene, waterline, type Drop } from './scene';
import { createSand, type Sand } from './sand';
import { drawConstellation, TONIGHT } from './sky';
import { boatAtSea, drawBoat } from './boats';
import { bell, boing, chirp, swell } from './sound';
import { drawChest, drawCrab, drawTurtle, onPictures, specsOn } from './pictures';
import { createWading } from './wading';
import { createWriting } from './writing';
import { createShade, drawPlant, type Plant } from './plants';
import { castleHeight, castleWidth, createPainter, KINDS, place, TALLEST, farOut, type Castle, type Ground } from './castle';

// Where the sea and the sand begin, as fractions of the height. The writing's place in index.astro follows these.
let HORIZON = 0.38, SHORE = 0.52, DRY = SHORE + 0.05;
const MOST = 24, isPhone = () => innerWidth < 640;

/** Sand needed for a castle to rise, before allowing for the size of the screen. */
const ENOUGH = 5200;
/** Seconds a castle takes to fall down when the spade hits it. */
const FALL = 0.45;
/** Seconds a wave takes to run up the beach, and to drain back. */
const IN = 4.2, OUT = 5.4, CALM = 1.4, HURRY = 2.6; // HURRY: seconds the first wave takes to come in
/** How large the mat is, next to the other toys. */
const MAT = 1.5;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k: number) => k * k * (3 - 2 * k);
const settle = (k: number) => (k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2); // overshoots a little

type Spot = { u: number; v: number };
/** The stops of the turtle's tour. */
type Stop = 'words' | 'here' | 'chest' | 'stick' | 'ball' | 'castle' | 'bucket' | 'trowel' | 'rake' | 'spade' | 'glasses' | 'umbrella' | 'sea' | 'light' | 'end';
type Toy = 'bucket' | 'spade' | 'umbrella' | 'rake' | 'mat' | 'trowel' | 'stick';
const HEAL = 2.6; // how long the sand takes to close over writing, in seconds
const TOYS: Toy[] = ['mat', 'bucket', 'spade', 'rake', 'trowel', 'stick', 'umbrella'];
/** A small thing to pick up. It lies on the sand, or is pressed into a castle: `dx` to the side and `dy` up, for a scale of 1, falling to `rest`. `placed` until it has landed, `at` when it did. */
interface Bit { kind: BitKind; u: number; v: number; up: number; fall: number; on: Castle | null; dx: number; dy: number; tint: number; size: number; rest: number; placed: boolean; at: number; go: [number, number]; gone?: number }
type Things = Record<Toy, Spot> & { castles: Castle[] };
interface Grain { x: number; y: number; up: number; vx: number; vy: number; rise: number; size: number; tone: number }

/** How the beach looks at the start of every visit. */
function tidy(): Things {
  return isPhone()
    ? { castles: [{ u: 0.82, v: 0.885, stage: 1, kind: 'keep' }], bucket: { u: 0.55, v: 0.9 }, spade: { u: 0.92, v: 0.42 }, rake: { u: 0.91, v: 0.68 }, trowel: { u: 0.55, v: 0.56 }, umbrella: { u: 0.8, v: 0.06 }, mat: { u: innerWidth < 350 ? 0.91 : 0.81, v: 0.14 }, stick: { u: 0.14, v: 0.5 } }
    : { castles: [{ u: 0.62, v: 0.36, stage: 2, kind: 'keep' }], bucket: { u: 0.665, v: 0.68 }, spade: { u: 0.935, v: 0.52 }, rake: { u: 0.88, v: 0.79 }, trowel: { u: 0.77, v: 0.88 }, umbrella: { u: 0.885, v: 0.24 }, mat: { u: 0.8, v: 0.4 }, stick: { u: 0.29, v: 0.9 } };
}
const LOOSE: { phone: [BitKind, number, number][]; wide: [BitKind, number, number][] } = {
  phone: [['starfish', 0.74, 0.42], ['scallop', 0.83, 0.46]],
  wide: [['starfish', 0.72, 0.06], ['scallop', 0.745, 0.1]],
};
/** What grows here, kept to the edges so it leaves the words and the toys alone. */
const PLANTS: { phone: Plant[]; wide: Plant[] } = {
  phone: [{ kind: 'grass', u: 1, v: 0.34, size: 0.8, seed: 7, flip: true }, { kind: 'grass', u: 0.005, v: 0.015, size: 0.75, seed: 15 }, { kind: 'grass', u: 0.975, v: 0.3, size: 0.95, seed: 4, flip: true }, { kind: 'vine', u: -0.02, v: 0.73, size: 0.85, seed: 2, flip: true }, { kind: 'grass', u: 0.03, v: 0.705, size: 0.8, seed: 21 }],
  wide: [{ kind: 'grass', u: 0.995, v: 0.02, size: 1.25, seed: 7, flip: true }, { kind: 'grass', u: 0.006, v: 0.01, size: 1.05, seed: 15 }, { kind: 'grass', u: 0.05, v: 0.56, size: 0.75, seed: 31 }, { kind: 'grass', u: 0.004, v: 0.6, size: 1.2, seed: 44 }, { kind: 'grass', u: 0.992, v: 0.88, size: 1.25, seed: 9, flip: true }, { kind: 'grass', u: 0.932, v: 1, size: 0.7, seed: 26, flip: true }, { kind: 'grass', u: 0.975, v: 0.09, size: 1.1, seed: 4, flip: true }, { kind: 'grass', u: 0.95, v: 0.14, size: 0.8, seed: 33, flip: true }, { kind: 'vine', u: 1.005, v: 0.96, size: 1.25, seed: 2 }, { kind: 'grass', u: 0.965, v: 0.99, size: 0.95, seed: 12, flip: true }, { kind: 'grass', u: 0.022, v: 0.5, size: 1.05, seed: 21 }, { kind: 'vine', u: -0.004, v: 0.74, size: 0.9, seed: 5, flip: true }],
};
/** The tools. Pressed and dragged, they work at once. Clicked, they stay in the hand until the next click puts them down. */
const CARRIED: Toy[] = ['stick', 'spade', 'rake', 'trowel', 'bucket'];
/** The bucket is held by its handle, this far above its foot. */
const GRIP = 26;
/** Where things sit in the bucket, from the first one in: to the side, down from the rim, and how they lean. */
const NEST = [[-6, 3, -0.3], [7, 3.4, 0.35], [0.5, 1, 0.1], [-10, -0.5, -0.5], [10, -0.5, 0.5], [-3.5, -4.5, -0.15], [5, -5, 0.25], [0.5, -9, 0]] as const;
const NAMES: Partial<Record<BitKind, string>> = { scallop: 'a shell', conch: 'a shell', starfish: 'a starfish' };
/** The turtle at work with a tool: the way it goes, how far it has come (0 to 1), and how far it walks ahead of the tool. */
interface Chore { toy: 'rake' | 'trowel' | 'stick' | 'spade'; way: (k: number) => { x: number; y: number }; from: { x: number; y: number }; stand: { x: number; y: number }; k: number; since: number; long: number; lead: number }
/** One step of the turtle's track. `a` is the way it points. */
interface Print { u: number; v: number; a: number; at: number }

export function startBeach(root: HTMLElement) {
  const [back, front] = root.querySelectorAll('canvas') as unknown as [HTMLCanvasElement, HTMLCanvasElement];
  const said = root.querySelector('[data-said]')!;
  const c = front.getContext('2d')!, paintScene = createScene(back), painter = createPainter(c), wading = createWading(c), shade = createShade();
  const aside = document.createElement('canvas').getContext('2d')!; // the beach, put by while what is held is drawn
  // A castle drawn alone and out of view, to find where it is solid
  const model = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  model.canvas.width = 260; model.canvas.height = 220;
  const sculptor = createPainter(model);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  /** How far into the night each part of the day is, 0 to 1. In the evening the sun rests on the edge of the sea. */
  const hour = () => ({ light: 0, evening: 0.3 }[document.documentElement.dataset.theme!] ?? 1);

  const kept = tidy(), writing = createWriting(root.parentElement!.querySelector<HTMLElement>('[data-writing]')!);
  let width = 0, height = 0, scale = 1, ground: Ground, sand: Sand;
  let clock = 8, last = 0, night = hour(), tideAt = -1, high = 0, soak = 0, ebb = 0, left = 0, waves = 0, slow = 0, queued = false;
  let full = 0, tip = 0, built = 0; // sand in the bucket (0 to 1), how far it tips over, and castles built so far
  let water = 0, spill: { x: number; y: number; left: number } | null = null, sway = 0; // water in the bucket, water being poured out, and how the umbrella leans
  const touched = new Set<Toy>(); // toys the visitor has moved stay exactly where they were put
  let caught: Bit[] = [], gathered = false, tipping: { next: number; n: number } | null = null; // what is in the bucket, whether this drag picked any of it up, and the bucket pouring it out
  let bits: Bit[] = [], scattered = false, shaken = [-9, -9]; // small things to pick up, whether any has been moved, and when each palm was last tapped
  let dug = 0, luck = 0.15, finds: Bit[] = []; // sand dug, how much more until something turns up, and what has
  let prints: Print[] = [], turtle: { x: number; y: number; a: number; turn: number; stride: number; toX: number; toY: number; rest: number; mark: number; at: 'home' | 'sand' | 'sea' | 'bucket' | 'castle'; castle: Castle | null; taps: number; midX: number; midY: number; until: number; asleep: boolean; trail: Bit | null; chore: Chore | null } | null = null;
  let ball = { x: 0, y: 0, up: 0, vx: 0, vy: 0, rise: 0, flat: 0, moved: false, met: -9 }; // the beach ball: where it is, how high, how fast, how squashed, and when the turtle last met it
  const globe = createBall();
  let speech: { words: string; at: number } | null = null, greeted = 0, dizzy = 0; // what the turtle is saying, how often it has been greeted, and how much it has been shaken
  let wears: Bit | null = null, awake = clock - 14, followed = 0; // the sunglasses, once it has them on, when it was last spoken to, and shells found
  const visited = new WeakMap<Bit, number>();
  let crab: { x: number; y: number; stride: number; way: { x: number; y: number; wait: number }[]; quick: boolean } | null = null; // a crab that a wave brought, and where it goes from here
  let rung = -9, taps = 0; // when the boat's bell was rung, and quick clicks on the sea
  let ink: { u: number; v: number; toU: number; toV: number; wet: boolean; seed: number }[] = []; // what the stick has written
  let healing: { lines: typeof ink; at: number } | null = null, pen: { x: number; y: number; midX: number; midY: number } | null = null; // writing that the sand is closing over, and where the stick last was
  // A gust of wind now and then, felt by the palms and then the umbrella, and a gull or two passing
  let gust = { at: -99, long: 5, palms: 0, shade: 0 }, nextGust = clock + 5, shook = -9;
  let flock: { at: number; dir: number; y: number; birds: { back: number; up: number; size: number; seed: number }[] } | null = null, nextFlock = clock + 7;
  let filling: { x: number; y: number } | null = null; // where the bucket is scooping by itself
  let inHand: Toy | null = null, laid: Spot = kept.stick; // the tool that has been taken up, and where it lay before
  let inkAt = -1, gentle = false, smooths = false, reach = 1; // when the stick last wrote, and whether this wave spares the castles and toys, whether it evens out the sand, and how far it comes
  let drops: Drop[] = [], grains: Grain[] = [];
  const born = new WeakMap<Castle, number[]>(), sinking = new WeakMap<object, number>(), store = new WeakMap<Castle, number>(), falling = new WeakMap<Castle, number>();

  type Hold = 'sand' | 'sea' | 'bit' | 'palm' | 'boat' | 'turtle' | 'ball' | Toy;
  let hand: { what: Hold; specs: boolean; x: number; y: number; fromX: number; fromY: number; vx: number; at: number; since: number; moved: boolean; offX: number; offY: number; bit: Bit | null; touch: Castle | null; hit: number; press: boolean; over: Toy | undefined; grab: number; riders: Bit[] } | null = null;

  // The chest that holds the map. A real button lies over it, so it works with a keyboard and a finger too.
  const button = root.parentElement!.querySelector<HTMLElement>('[data-chest]')!, map = root.parentElement!.querySelector<HTMLDialogElement>('#map')!;
  const CHEST = () => (isPhone() ? { u: 0.17, v: 0.93 } : { u: 0.085, v: 0.93 });
  const chestPlace = () => { const at = CHEST(), p = place(ground, at.u, at.v); return { x: p.x, y: p.y, s: p.s * (isPhone() ? 1.45 : 1.65) }; };
  const onChest = (x: number, y: number) => { const p = chestPlace(); return Math.abs(x - p.x) < 44 * p.s && y < p.y + 12 * p.s && y > p.y - 20 * p.s; };
  let lid = 0, intro: number | null = still.matches ? null : Infinity; // how far the lid is up, and when the words began to appear: not yet
  // Each time the page opens the turtle is by the words, walks to the chest, and then goes round the beach. The button skips that, or has it show us round again:
  // the stops it makes, where it has got to, the way it goes there, and how long it stays.
  let tour: { order: Stop[]; n: number; way: { x: number; y: number }[] | null; until: number } | null = still.matches ? null : { order: ['words', 'chest'], n: 0, way: null, until: 0 }, wordsUp = Infinity;
  const guide = root.parentElement!.querySelector<HTMLElement>('[data-tour]')!;
  let guest = 45 + Math.random() * 40, came = 0; // when the sea next brings a crab or the big starfish, and which of them came last
  let hasty = false, pace = CALM, nudged = -9; // whether this is the first wave, how slowly it runs, and when a hand last came to the chest, which gives it a shake
  /** The first wave runs quickly over half the beach and slowly goes back, and the words come up through it, one line after another. */
  function begin() {
    if (intro !== Infinity) return;
    pace = 1.9; gentle = hasty = true; smooths = false; tideAt = clock; waves++; intro = clock + HURRY * 0.5; wordsUp = intro + 2.4;
    reach = clamp((Math.max(writing.area.bottom / height + 0.05, SHORE + (1 - SHORE) * 0.55) - SHORE) / (1.12 - SHORE), 0.1, 1);
  }

  const enough = () => ENOUGH * ground.unit ** 2;

  // How far the water has come up the beach: in, hold, and out again
  const since = () => { const t = clock - tideAt; return !hasty ? t / pace : t < HURRY ? (t / HURRY) * IN : IN + (t - HURRY) / pace; };
  const tideNow = () => {
    if (tideAt < 0) return 0;
    const k = since();
    return (k < IN ? ease(k / IN) : 1 - ease(clamp((k - IN - 0.3) / OUT))) * (gentle ? reach : 1);
  };

  function measure() {
    const before = `${width} ${height}`;
    width = root.clientWidth; height = root.clientHeight;
    // The page's styles say where the sea lies for this size of window
    const view = getComputedStyle(root);
    HORIZON = parseFloat(view.getPropertyValue('--horizon')) || HORIZON; SHORE = parseFloat(view.getPropertyValue('--shore')) || SHORE; DRY = SHORE + 0.05;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    front.width = width * ratio; front.height = height * ratio;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    scale = Math.min(ratio, 2, Math.sqrt(1_900_000 / (width * height)));
    writing.measure(root.getBoundingClientRect(), ratio);
    ground = { width, horizon: HORIZON * height, shore: (SHORE + 0.03) * height, top: DRY * height + 26, bottom: height - 26, unit: Math.min(clamp(width / 1050, 0.7, 1.3), Math.max(height / 780, 0.45)) };
    { const p = chestPlace(); Object.assign(button.style, { left: `${p.x - 46 * p.s}px`, top: `${p.y - 56 * p.s}px`, width: `${92 * p.s}px`, height: `${64 * p.s}px` }); }
    // Whatever has not been played with goes back to its place for this size of window
    const start = tidy();
    for (const toy of TOYS) if (!touched.has(toy)) { kept[toy] = start[toy]; kept[toy] = clearOf(toy) ?? kept[toy]; }
    if (!touched.size && !built && kept.castles.length === 1) kept.castles = start.castles;
    if (!scattered) bits = [...startBits(), ...bits.filter((b) => b.tint === BIG)];
    if (!ball.moved || before !== `${width} ${height}`) { const p = isPhone() ? place(ground, 0.3, 0.7) : place(ground, 0.525, 0.4); Object.assign(ball, { x: p.x, y: p.y, up: 0, vx: 0, vy: 0, rise: 0, moved: false }); }
    if (before === `${width} ${height}`) return;
    turtle = null;
    sand = createSand(width, SHORE * height, height);
    for (const k of kept.castles) { const p = place(ground, k.u, k.v); sand.pour(p.x, p.y + 4 * p.s, castleWidth(k, p.s) * 0.62, enough() * 0.3); }
    for (let i = 0; i < 60; i++) sand.settle(0);
  }

  /** The two coconut palms stand where the dry sand begins, clear of the words, half as tall again as the umbrella or more. */
  function palms() {
    const s = ground.unit * 0.74, y = Math.min(ground.top - 6, writing.area.top - 10), edge = Math.max(0.07 * width, 24);
    return ([[edge * 0.5, 330, -0.14], [edge, 455, 0.24]] as const).map(([x, tall, lean]) => ({ x, y, s, lean, h: Math.min(tall * s, y * 0.8 * (tall / 455)) }));
  }
  const palmAt = (x: number, y: number) => palms().findLastIndex(({ x: px, y: py, h, lean }) => {
    const t = (py - y) / h;
    return (t > 0 && t < 1 && Math.abs(x - px - lean * h * t ** 1.7) < Math.max(11, h * 0.035)) || Math.hypot((x - px - lean * h) / 0.3, (y - py + h * 0.98) / 0.17) < h;
  });
  const newBit = (kind: BitKind, u: number, v: number, up = 0): Bit => ({ kind, u, v, up, fall: 0, on: null, dx: 0, dy: 0, tint: 0, size: 1, rest: 0, placed: false, at: -9, go: [0, 0] });
  function startBits() {
    const { x, y, s } = palms()[1]!, foot = (y + 8 * s - ground.top) / (ground.bottom - ground.top);
    return [...LOOSE[isPhone() ? 'phone' : 'wide'].map((b) => newBit(...b)), newBit('coconut', (x + 30 * s) / width, foot), newBit('coconut', (x + 45 * s) / width, foot + 0.012), ...(wears ? [] : [newBit('glasses', kept.mat.u + (30 * place(ground, 0, kept.mat.v).s) / width, kept.mat.v + 0.01)])];
  }
  /** Where a small thing is: `y` is the ground below it, and `up` how high above that it sits. */
  function bitPlace(b: Bit) {
    const p = place(ground, (b.on ?? b).u, (b.on ?? b).v);
    return b.on ? { x: p.x + b.dx * p.s, y: p.y, up: b.dy * p.s, s: p.s * b.size } : { ...p, up: b.up, s: p.s * b.size };
  }
  const bitAt = (x: number, y: number) => [...bits].sort((a, b) => bitPlace(b).y - bitPlace(a).y).find((b) => {
    const p = bitPlace(b), [w, h] = REACH[b.kind];
    return Math.abs(x - p.x) < Math.max(20, w * p.s + 5) && y < p.y - p.up + 11 && y > p.y - p.up - Math.max(h * p.s + 7, 24);
  });
  /** How high a held thing floats above where it will land. A finger covers more, so it floats higher there. */
  const FLOAT = () => (isPhone() ? 24 : 15) * clamp(ground.unit, 0.7, 1.2);
  const lifted = () => (hand ? (still.matches ? 1 : ease(clamp((clock - hand.grab) / 0.16))) : 0);
  /** Finds where a thing let go of in front of a castle comes to rest: pressed into the wall there, or on the first ledge below. Null if it would miss. */
  function perch(k: Castle, dx: number, dy: number) {
    const w = model.canvas.width, h = model.canvas.height, x = w / 2, y = h - 40, plain = { ...k, stage: Math.min(k.stage, 3) }; // nothing sits on a flag
    model.clearRect(0, 0, w, h); sculptor.setLight(0, 0);
    const whole = () => sculptor.castle(plain, x, y, 1, { grow: () => 1, sink: 0 });
    if (k.worn) sculptor.worn(x, y, castleHeight(k, 1) * 0.55, castleWidth(k, 1), whole); else whole();
    const col = Math.round(x + dx);
    if (col < 0 || col >= w) return null;
    const pixels = model.getImageData(col, 0, 1, h).data, solid = (up: number) => { const row = Math.round(y - up); return row >= 0 && row < h && pixels[row * 4 + 3]! > 200; };
    if (solid(dy + 5)) return Math.max(dy, 1);
    for (let up = Math.min(dy + 5, h - 41); up > 4; up--) if (solid(up)) return up - 1;
    return null;
  }
  /** Puts a small thing in the bucket. False if there is no room. */
  function collect(b: Bit) {
    if (caught.length >= NEST.length) { said.textContent = 'The bucket has no room for more.'; return false; }
    bits = bits.filter((o) => o !== b); scattered = true;
    caught.push(Object.assign(b, { on: null, up: 0, fall: 0, placed: false, at: clock }));
    said.textContent = `In the bucket: ${caught.length}.`;
    return true;
  }
  /** Tips out everything that was collected, with any sand that is too little for a castle. */
  function pourOut() {
    if (!caught.length) return;
    if (full > 0.04 && full < 0.95) { const p = place(ground, kept.bucket.u, kept.bucket.v), at = clearSand(p.x + 40 * p.s, p.y + 4 * p.s); sand.pour(at.x, at.y, 22 * p.s, full * enough() * 0.5); full = 0; }
    tipping = { next: clock, n: 0 };
    said.textContent = 'Everything tumbles out of the bucket.';
  }
  /** One thing at a time rolls over the rim and lands on the sand beside it. */
  function tumble() {
    if (!tipping || (tip < 0.75 && !still.matches)) return;
    while (tipping && (still.matches || clock >= tipping.next)) {
      const b = caught.pop();
      if (!b) { tipping = null; return; }
      const p = place(ground, kept.bucket.u, kept.bucket.v), s = p.s, n = tipping.n++, dir = Math.random();
      const to = clearSand(p.x + (38 + (n % 4) * 21 + dir * 8) * s, p.y + ([2, 11, -5, 7][n % 4]! + dir * 5) * s), from = { x: Math.min(p.x + 30 * s, width - 12), y: Math.max(p.y, ground.top) };
      const start = still.matches ? to : from;
      Object.assign(b, { u: start.x / width, v: upTo(start.y), up: still.matches ? 0 : 30 * s, fall: 0, placed: true, go: [(to.x - from.x) / 0.26, (to.y - from.y) / 0.26] });
      bits.push(b); tipping.next = clock + 0.09;
    }
  }
  /** The nearest open sand to a point: not in the sea, under the words, or behind a castle. */
  function clearSand(x: number, y: number) {
    x = clamp(x, 0.03 * width, 0.97 * width); y = clamp(y, ground.top, ground.bottom);
    if (writing.over(x, y)) { const w = writing.area; if (w.right - x < w.bottom - y) x = w.right + 24; else y = w.bottom + 16; }
    const k = castleAt(x, y);
    if (k) { const p = place(ground, k.u, k.v); y = Math.max(y, p.y + 12 * p.s); }
    return { x, y };
  }
  /** Whether something held here is over the bucket. */
  const overBucket = (x: number, y: number) => { const p = place(ground, kept.bucket.u, kept.bucket.v), s = p.s * 1.15; return !tipping && Math.abs(x - p.x) < 27 * s && y < p.y + 2 * s && y > p.y - 72 * s; };
  /** It sinks in a little where it lands, and pushes up a low rim. */
  function nestle(b: Bit) {
    b.placed = false; b.at = clock;
    const { x, y, s } = bitPlace(b);
    if (b.on) { puff(x, y, 7, 26, b.dy * place(ground, 0, b.on.v).s); return; }
    if (onMat(x, y) || writing.over(x, y) || !onSand(y)) return;
    const got = sand.dig(x, y, REACH[b.kind][0] * 1.15 * s, -5);
    for (const side of [-1, 1]) sand.pour(x + side * REACH[b.kind][0] * 1.2 * s, y + 3 * s, 9 * s, got * 0.3 + 60 * s * s);
    puff(x, y, 9, 34);
  }
  /** Whatever is stuck on a castle comes off it. */
  function loosen(host: Castle) {
    for (const b of bits) if (b.on === host) { const p = bitPlace(b); Object.assign(b, { on: null, fall: 0, up: p.up, u: p.x / width, placed: false }); b.v = host.v + 1e-3; }
  }
  /** Tapped, a palm shakes and lets a coconut fall. */
  function shakePalm(i: number) {
    const { x, y, h, lean, s } = palms()[i]!;
    if (clock - shaken[i]! < 0.5) return;
    shaken[i] = clock; scattered = true;
    const nuts = bits.filter((b) => b.kind === 'coconut');
    if (nuts.length >= 7) bits = bits.filter((b) => b !== nuts.find((n) => !n.on));
    bits.push(newBit('coconut', clamp((x + lean * h + (Math.random() - 0.3) * 26 * s) / width, 0.02, 0.98), (y + (4 + Math.random() * 6) * s - ground.top) / (ground.bottom - ground.top), h * 0.95));
    said.textContent = 'A coconut falls.';
  }

  /** How hard the wind blows, 0 to 1, a little `late` further along the beach. */
  function wind(late: number) {
    const k = (clock - gust.at - late) / gust.long;
    return still.matches || k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * k ** 0.7) ** 1.4 * (0.82 + 0.18 * Math.sin(clock * 3.1));
  }
  function weather() {
    if (still.matches) return;
    if (clock > nextGust) {
      const only = Math.random(), hard = 0.65 + Math.random() * 0.35;
      gust = { at: clock, long: 4.5 + Math.random() * 2.5, palms: only < 0.2 ? 0.15 : hard, shade: only > 0.75 ? 0.1 : hard };
      nextGust = clock + gust.long + 9 + Math.random() * 14;
    }
    if (flock && (clock - flock.at) * 0.055 > 1.3) { flock = null; nextFlock = clock + 14 + Math.random() * 24; }
    // Gulls sleep at night
    if (!flock && clock > nextFlock && night < 0.4) flock = { at: clock, dir: Math.random() < 0.5 ? 1 : -1, y: 0.22 + Math.random() * 0.3, birds: Array.from({ length: [1, 1, 2, 3][Math.floor(Math.random() * 4)]! }, (_, i) => ({ back: i * (34 + Math.random() * 16), up: (i % 2 ? -1 : 1) * i * (9 + Math.random() * 7), size: 0.85 + Math.random() * 0.3, seed: Math.random() * 20 })) };
  }
  function drawFlock() {
    if (!flock || night > 0.65) return;
    const u = clamp(ground.unit, 0.75, 1.2), { dir, y } = flock, gone = (clock - flock.at) * 0.055 - 0.1;
    const seen = clamp((0.65 - night) / 0.3);
    for (const b of flock.birds) {
      const t = clock + b.seed, px = (dir > 0 ? gone : 1 - gone) * width - dir * (b.back + 5 * Math.sin(t * 0.4)) * u;
      // A run of slow, deep beats that lifts it, then a long glide that lets it down again
      const busy = clamp(Math.sin(t * 0.85) * 2.2 + 0.3), rise = Math.sin(t * 0.85 - 1.1);
      c.globalAlpha = seen;
      gull(c, px, (y * HORIZON - 0.011 * rise) * height + b.up * u, b.size * u * 0.92, dir, { beat: t * 12.5, busy, bank: 0.16 * Math.sin(t * 0.47), climb: 0.1 * Math.cos(t * 0.85 - 1.1), turn: 0.62 + 0.22 * Math.sin(t * 0.31) }, night);
    }
    c.globalAlpha = 1;
  }

  /** Digging turns something up now and then. */
  function unearth(x: number, y: number) {
    dug = 0; luck = 0.5 + Math.random() * 0.7;
    const last = finds.at(-1), any = Math.random(), kind = any < 0.36 ? 'scallop' : any < 0.62 ? 'conch' : 'starfish';
    // Every size, and never the colour of the one before
    let tint = Math.floor(Math.random() * TINTS[kind]);
    if (last?.kind === kind && last.tint === tint) tint = (tint + 1) % TINTS[kind];
    const at = spot(x, y, -0.12), it = { ...newBit(kind, at.u, at.v, 5), fall: 200, tint, size: 0.6 + Math.random() * 0.75 };
    finds = finds.filter((b) => bits.includes(b)); finds.push(it);
    if (finds.length > 14) { const old = finds.shift(); bits = bits.filter((b) => b !== old); }
    bits.push(it); scattered = true;
    said.textContent = `You dig up ${NAMES[kind]}.`;
  }
  const down = (v: number) => ground.top + v * (ground.bottom - ground.top), upTo = (y: number) => (y - ground.top) / (ground.bottom - ground.top);
  /** Whatever passes over the writing rubs it out. */
  function rub(x: number, y: number, r: number) {
    if (ink.length) ink = ink.filter((l) => Math.hypot(((l.u + l.toU) / 2) * width - x, (down((l.v + l.toV) / 2) - y) / 0.6) > r);
  }
  /** The strip of sand at the foot of the palms, where the turtle lives. */
  function home() {
    const { y } = palms()[1]!, top = (SHORE + 0.055) * height;
    return { left: 16, right: Math.max(0.27 * width, 130), top: Math.min(top, y - 6), bottom: Math.min(y + 2, writing.area.top - 14 * ground.unit) };
  }
  /** Whether the sand here is wet: along the edge of the sea, and for a while where a wave has been. */
  const wetAt = (y: number) => y < (SHORE + Math.max(0.054, soak > 0.4 ? high * (1.12 - SHORE) : 0)) * height;
  const mark = (x: number, y: number, toX: number, toY: number) => ink.push({ u: x / width, v: upTo(y), toU: toX / width, toV: upTo(toY), wet: wetAt(toY), seed: Math.random() * 999 });
  /** Draws the stick on to a point, in one smooth curve through the middles between the points it is given. */
  function write(x: number, y: number) {
    pen ??= { x: hand!.x, y: hand!.y, midX: hand!.x, midY: hand!.y };
    const toX = (pen.x + x) / 2, toY = (pen.y + y) / 2, n = Math.max(1, Math.ceil(Math.hypot(toX - pen.midX, toY - pen.midY) / 4));
    let atX = pen.midX, atY = pen.midY;
    for (let i = 1; i <= n; i++) {
      const k = i / n, a = (1 - k) ** 2, b = 2 * k * (1 - k), nx = a * pen.midX + b * pen.x + k * k * toX, ny = a * pen.midY + b * pen.y + k * k * toY;
      if (onSand(ny)) mark(atX, atY, nx, ny);
      atX = nx; atY = ny;
    }
    pen = { x, y, midX: toX, midY: toY };
    if (ink.length > 5000) ink.splice(0, ink.length - 5000);
    inkAt = clock;
  }
  /** How far out things that stand on the ground can be taken: as far as a hand reaches from the shore. The ball and the turtle go on, and look smaller the further they are. */
  const wade = () => (SHORE - 0.012) * height;
  /** Things out at sea also seem to move more slowly. `least` keeps them from taking for ever. */
  const slower = (y: number, least = 0.4) => Math.max(least, farOut(ground, y));
  const inWater = (y: number) => y < (SHORE + 0.012) * height;
  /** Whether a wave has come up over this part of the sand. */
  const afloat = (x: number, y: number) => tideAt >= 0 && y < edgeAt(x);
  /** Where the water ends at a point across the screen, as it is drawn, and how deep something there stands in it, 0 to 1. */
  const edgeAt = (x: number) => waterline(x / height, { time: clock, tide: tideNow(), shore: SHORE, seed: waves }) * height;
  /** How wet the sand is there: soaked while the water is on it, and slowly drier after a wave. */
  const dampAt = (x: number, y: number) => (soak > 0 && y < waterline(x / height, { time: clock, tide: high, shore: SHORE, seed: waves }) * height ? clamp(soak * 1.35 - 0.1) : 0);
  const deepAt = (x: number, y: number) => ease(clamp((edgeAt(x) - y) / (0.055 * height * farOut(ground, y))));
  /** How far down the turtle goes, so it never sits on the links at the foot of the page. */
  const aboveFoot = () => Math.min(ground.bottom, height - 74);
  /** Where the turtle may wander: by the palms, or near where it was put, and never over the words. */
  function range(t: NonNullable<typeof turtle>) {
    if (t.at === 'home') return home();
    const s = ground.unit, a = writing.area;
    if (t.at === 'sea') return { left: Math.max(20, t.midX - 110 * s * slower(t.midY)), right: Math.min(width - 20, t.midX + 110 * s * slower(t.midY)), top: Math.max((HORIZON + 0.04) * height, t.midY - 16 * s * slower(t.midY)), bottom: Math.min((SHORE - 0.01) * height, t.midY + 16 * s * slower(t.midY)) };
    const r = { left: Math.max(24, t.midX - 90 * s), right: Math.min(width - 24, t.midX + 90 * s), top: Math.max(ground.top, t.midY - 26 * s), bottom: Math.min(aboveFoot(), t.midY + 26 * s) };
    if (t.midX > a.right) r.left = Math.min(t.midX, Math.max(r.left, a.right + 50 * s)); else if (t.midY > a.bottom) r.top = Math.min(t.midY, Math.max(r.top, a.bottom + 38 * s)); else r.bottom = Math.max(t.midY, Math.min(r.bottom, a.top - 4));
    return r;
  }
  const turtleSize = (y: number) => place(ground, 0, Math.min(1, upTo(y))).s * 1.75;
  const speechTime = (words: string) => 2.6 + words.length * 0.055;
  function say(words: string) { speech = { words, at: clock }; awake = clock; said.textContent = `The turtle says: ${words}`; }
  /** It stands still while it talks. */
  function talk(words: string) { const t = turtle!; say(words); t.toX = 0; t.turn = 0; t.trail = null; t.rest = Math.max(t.rest, clock + speechTime(words)); }
  /** Clicked, it says hello, and then something a turtle would say each time. */
  function greet() {
    const t = turtle!;
    chirp();
    if (tour) { if (tour.until) tour.until = clock; return; } // on with the tour
    if (t.asleep) { t.asleep = false; talk('Mm? Oh, hello! I was dreaming of the sea.'); return; }
    if (t.chore) { say('Busy, busy!'); return; }
    const n = greeted++;
    if (n === 0) { talk('Hi! Carry me anywhere you like.'); return; }
    const ideas = [
      kept.castles.some((k) => !k.worn) ? 'I want to go to the castle.' : 'Build me a castle? I want to live in one.',
      'No rush. The sea will still be there.',
      'Carry me to the chest. I know what is inside.',
      wears ? 'Do I look cool? Tap the glasses to take them off.' : 'See the sunglasses on the mat? I would look great in them.',
      'I carry my home with me. Very handy.',
      'Drop me on the stick. I can draw!',
      'Put a few shells in a row. I always follow them.',
      'Now put me in the sea. Please?',
      'I fit in the bucket. Try it!',
      'Roll me the ball. I can head it!',
      night > 0.6 ? `Look up. Can you find ${TONIGHT}?` : 'Click the sea five times. Trust me.',
    ];
    talk(ideas[(n - 1) % ideas.length]!);
  }
  /** It has moved into a castle, and only comes out after a few knocks on the wall. */
  function knockKnock() {
    const t = turtle!, it = t.castle!, p = place(ground, it.u, it.v);
    chirp(); puff(p.x, p.y, 7, 34);
    if (++t.taps < 4) { say(['Knock, knock? Nobody home.', 'Five more minutes!', 'But I live here now.'][t.taps - 1]!); return; }
    moveOut('Okay, okay. I am coming out!');
  }
  function moveOut(words: string) {
    const t = turtle!, it = t.castle!, p = place(ground, it.u, it.v), gap = castleWidth(it, p.s) * 0.5 + 30 * p.s, at = clearSand(p.x + (p.x + gap > width - 30 ? -gap : gap), clamp(p.y + 10 * p.s, ground.top, ground.bottom));
    Object.assign(t, { at: 'sand', castle: null, x: at.x, y: at.y, midX: at.x, midY: at.y, a: Math.PI / 2, toX: 0 });
    puff(at.x, at.y, 10, 50); talk(words);
  }
  /** Puts the sunglasses on the turtle. They stay on, through a wave too, until someone takes them off. */
  function wear(b: Bit) { bits = bits.filter((o) => o !== b); wears = b; scattered = true; talk('How do I look? Tap the glasses to take them off.'); chirp(); }
  /** Whether a point is on the sunglasses it wears. */
  function specsAt(x: number, y: number) {
    if (!wears || !turtle || turtle.asleep || turtle.at === 'castle' || turtle.at === 'bucket' || farOut(ground, turtle.y) < 0.6) return false;
    const s = turtleSize(turtle.y), at = specsOn(s, turtle.a);
    return !!at && Math.hypot(x - turtle.x - at[0], y - turtle.y - at[1]) < Math.max(18, 12 * s);
  }
  /** Takes them off again. They come away into the hand, or, for a tap, drop on the sand beside it. */
  function unwear() {
    const b = wears!, t = turtle!, foot = Math.max(t.y, ground.top);
    Object.assign(b, { on: null, u: t.x / width, v: upTo(foot), up: 0, fall: 0, placed: true, go: [0, 0] });
    bits.push(b); wears = null; scattered = true; t.toX = 0; t.trail = null; t.rest = Math.max(t.rest, clock + 2.5);
    return b;
  }
  /** Works out a way to go with a tool from where the turtle stands, over open sand. Null if there is no room. */
  function plan(toy: Chore['toy'], x: number, y: number): Chore | null {
    const s = ground.unit, lead = toy === 'stick' ? 0.12 : 0.18, a = writing.area;
    const heart = (k: number) => { const q = k * Math.PI * 2; return { x: 16 * Math.sin(q) ** 3 * 2.7 * s, y: -(13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q)) * 2 * s }; };
    const ways: ((k: number) => { x: number; y: number })[] = [];
    for (const dir of x < width * 0.75 ? [1, -1] : [-1, 1]) {
      if (toy === 'stick') for (const start of [0, 0.5]) ways.push((k) => { const p = heart(start + k); return { x: p.x * dir, y: p.y }; });
      else for (const drift of [-70, 34, -110, 0]) ways.push((k) => ({ x: dir * 185 * s * k, y: (drift * k + Math.sin(k * 6) * 6) * s }));
    }
    let plainWay: Chore | null = null;
    // From where it stands, or else a few steps to one side
    for (const [sx, sy] of [[0, 0], [-34, 0], [34, 0], [0, -34], [0, 30], [-34, -34], [34, -34], [-64, 0], [64, 0], [-34, 30], [34, 30], [0, -64], [-64, -40], [64, -40]] as const) for (const raw of ways) {
      const o = raw(lead), way = (k: number) => { const p = raw(k); return { x: x + sx * s + p.x - o.x, y: y + sy * s + p.y - o.y }; };
      const points = Array.from({ length: 15 }, (_, i) => way((i / 14) * (1 + lead)));
      if (points.some((p) => p.x < 34 || p.x > width - 34 || p.y < ground.top || p.y > height - 38 || (p.x < a.right + 22 * s && p.x > a.left - 22 * s && p.y > a.top - 10 && p.y < a.bottom + 22 * s) || castleAt(p.x, p.y, 16) || onMat(p.x, p.y))) continue;
      const it: Chore = { toy, way, from: { x: kept[toy].u * width, y: down(kept[toy].v) }, stand: { x, y }, k: 0, since: clock, long: toy === 'stick' ? 9 : 7, lead };
      // Best of all, clear of the other toys
      if (!points.some((p) => TOYS.some((o) => o !== toy && o !== 'umbrella' && o !== 'mat' && Math.abs(p.x - kept[o].u * width) < 34 * s && Math.abs(p.y - down(kept[o].v)) < 18 * s))) return it;
      plainWay ??= it;
    }
    return plainWay;
  }
  /** It pulls the tool along behind it, and the tool does what it always does. */
  function work(t: NonNullable<typeof turtle>, job: Chore, dt: number) {
    const s = ground.unit, { toy } = job;
    if (hand?.what === toy || inHand === toy || afloat(t.x, t.y + 10)) { t.chore = null; t.rest = clock + 2; return; }
    const got = clamp((clock - job.since) / 0.5), start = job.way(0);
    if (got < 1) {
      const to = job.way(job.lead); t.x = job.stand.x + (to.x - job.stand.x) * ease(got); t.y = job.stand.y + (to.y - job.stand.y) * ease(got); t.stride += dt * 5;
      kept[toy] = spot(job.from.x + (start.x - job.from.x) * ease(got), job.from.y + (start.y - job.from.y) * ease(got)); return;
    }
    const last = job.way(job.k); job.k = Math.min(1, job.k + dt / job.long);
    const at = job.way(job.k), me = job.way(job.k + job.lead), next = job.way(job.k + job.lead + 0.01), dx = at.x - last.x, dy = at.y - last.y, l = Math.hypot(dx, dy) || 1;
    t.x = me.x; t.y = me.y; t.a = Math.atan2((next.y - me.y) / TILT, next.x - me.x); t.stride += dt * 5;
    kept[toy] = { u: at.x / width, v: upTo(at.y) }; touched.add(toy);
    if (toy === 'stick') { mark(last.x, last.y, at.x, at.y); inkAt = clock; }
    else if (toy === 'trowel') { rub(at.x, at.y, 32 * s); sand.press(at.x, at.y, 30 * s); }
    else if (toy === 'rake') { rub(at.x, at.y, 24 * s); for (let k = -1; k <= 1; k++) sand.dig(at.x - (dy / l) * k * 18 * s, at.y + (dx / l) * k * 18 * s, 7 * s, -10); }
    else {
      rub(at.x, at.y, 18 * s);
      const dug = sand.dig(at.x, sand.under(at.x, at.y), 13 * s, -10), side = Math.random() < 0.5 ? 1 : -1;
      if (dug > 0) sand.pour(at.x - (dy / l) * side * 22 * s, at.y + (dx / l) * side * 15 * s, 11 * s, dug * 0.8);
      if (Math.random() < 0.3) puff(at.x, at.y, 1, 50);
    }
    if (job.k < 1) return;
    t.chore = null; t.at = 'sand'; t.midX = t.x; t.midY = t.y; kept[toy] = toy === 'stick' ? offWords(at.x + (at.x > width - 200 * s ? -92 : 92) * s, at.y + 22 * s, toy) : offWords(at.x, at.y, toy); done(toy);
  }
  const done = (toy: Chore['toy']) => talk({ stick: 'I drew you a heart.', rake: 'Look, stripes!', trowel: 'All smooth now.', spade: 'I dug that all by myself.' }[toy]);
  /** Out of the bucket, on to the sand beside it. */
  function hopOut() {
    const t = turtle!, p = place(ground, kept.bucket.u, kept.bucket.v), at = clearSand(p.x + (p.x > width - 90 * p.s ? -46 : 46) * p.s, Math.max(p.y + 9 * p.s, ground.top));
    Object.assign(t, { at: 'sand', x: at.x, y: at.y, midX: at.x, midY: at.y }); puff(at.x, at.y, 10, 50); talk('Again, again!');
  }
  const ONWARD = ['First, let’s check out the treasure chest.', 'There are projects inside to see.']; // on the way to the chest
  let told = 0; // how often it has been put by the words
  function endTour() { tour = null; guide.textContent = 'Take a tour'; }
  function startTour() {
    if (!turtle) return;
    if (inHand) putBack();
    Object.assign(turtle, { at: 'sand', chore: null, castle: null, trail: null, asleep: false, toX: 0 });
    tour = { order: ['here', 'chest'], n: 0, way: null, until: 0 }; guide.textContent = 'Skip tour';
  }
  /** The way to a place, round the words if they lie between. */
  function wayTo(x: number, y: number) {
    const t = turtle!, a = writing.area, s = ground.unit, side = Math.min(a.right + 46 * s, width - 26), over = a.top - 16 * s, below = a.bottom + 34 * s, to = { x, y };
    const meets = Array.from({ length: 25 }, (_, i) => ({ x: t.x + ((x - t.x) * i) / 24, y: t.y + ((y - t.y) * i) / 24 })).some((p) => p.x > a.left - 24 * s && p.x < side - 4 && p.y > a.top - 6 * s && p.y < a.bottom + 20 * s);
    if (!meets) return [to];
    if (t.y < a.top) return y > a.bottom ? [{ x: side, y: over }, { x: side, y: below }, to] : [{ x: side, y: over }, to];
    return y < a.top ? [{ x: side, y: below }, { x: side, y: over }, to] : [{ x: side, y: below }, to];
  }
  /** Where the turtle stands at a stop of the tour, and what it says there. Null when the thing is gone. */
  function stopAt(stop: Stop): { x: number; y: number; words: string } | null {
    const t = turtle!, s = ground.unit, a = writing.area, box = chestPlace(), tap = isPhone() ? 'Tap' : 'Click';
    const beside = (x: number, y: number, gap: number, words: string) => {
      const at = clearSand(clamp(x + (x > width * 0.5 ? -gap : gap), 30, width - 30), Math.min(y, aboveFoot()));
      // Next to the words on a phone there is no room for what it says, so it stands above them on the far side, or below them
      const tight = a.right + 230 > width;
      if (tight && at.y > a.top - 14 * s && at.y < (a.top + a.bottom) / 2 + 6 * s) return { x: clamp(x + gap, 30, width - 30), y: ground.top, words };
      return { x: at.x, y: Math.min(tight && at.y > a.top ? Math.max(at.y, a.bottom) : at.y, aboveFoot()), words };
    };
    const by = (toy: Toy, words: string) => { const p = place(ground, kept[toy].u, kept[toy].v); return beside(p.x, p.y + 8 * p.s, 72 * p.s, words); };
    switch (stop) {
      case 'words': return { ...(a.right + 90 * s + 220 < width ? { x: a.right + 58 * s, y: (a.top + a.bottom) / 2 + 8 * s } : { x: (a.left + a.right) / 2, y: Math.min(a.bottom + 54 * s, aboveFoot()) }), words: 'Let me give you a tour!' }; // with room for what it says
      case 'here': return { x: t.x, y: t.y, words: 'Let me give you a tour!' };
      case 'chest': return { x: box.x + 74 * box.s, y: Math.min(box.y, aboveFoot()), words: `${tap} the treasure chest to view the projects!` };
      case 'stick': return by('stick', 'Drag the stick to write in the sand.');
      case 'ball': return beside(ball.x, Math.max(ball.y, ground.top), ballSize() + 52 * s, 'Throw the ball. It floats too!');
      case 'castle': {
        const k = kept.castles.find((k) => !k.worn && !falling.has(k) && !sinking.has(k)); if (!k) return null;
        const p = place(ground, k.u, k.v); return beside(p.x, p.y + 10 * p.s, castleWidth(k, p.s) * 0.5 + 38 * p.s, 'Decorate the castle with shells, or put me in it!');
      }
      case 'bucket': return by('bucket', 'Fill the bucket with sand to build a castle.');
      case 'trowel': return by('trowel', 'Smooth the sand with the trowel.');
      case 'rake': return by('rake', 'Draw stripes with the rake.');
      case 'spade': return by('spade', 'Dig with the spade, then pour in water with the bucket.');
      case 'glasses': { const b = bits.find((b) => b.kind === 'glasses' && !b.on); if (!b) return null; const p = bitPlace(b); return beside(p.x, p.y + 30 * p.s, 60 * p.s, 'Put the sunglasses on me!'); }
      case 'umbrella': return by('umbrella', 'Move the umbrella wherever you want some shade.');
      case 'sea': return { x: clamp(a.right + 150 * s, 40, width - 60 * s), y: ground.top + 8 * s, words: `${tap} the sea five times for a big wave.` };
      case 'light': return { x: t.x, y: t.y, words: 'The button up there changes the time of day.' };
      case 'end': return { x: t.x, y: t.y, words: 'That was the tour. Have fun!' };
    }
  }
  /** Everything after the chest: always on to what is nearest, and the sea last. */
  function rounds(): Stop[] {
    const left: Stop[] = ['stick', 'ball', 'castle', 'bucket', 'trowel', 'rake', 'spade', 'glasses', 'umbrella'], order: Stop[] = [];
    let { x, y } = stopAt('chest')!;
    while (left.length) {
      const far = (stop: Stop) => { const p = stopAt(stop); return p ? Math.hypot(p.x - x, (p.y - y) / TILT) : Infinity; };
      const next = left.reduce((m, o) => (far(o) < far(m) ? o : m)), p = stopAt(next);
      left.splice(left.indexOf(next), 1);
      if (p) { ({ x, y } = p); order.push(next); }
    }
    return [...order, 'sea', 'light', 'end'];
  }
  function nextStop() {
    const { order, n } = tour!;
    tour = { order: order[n] === 'chest' ? [...order, ...rounds()] : order, n: n + 1, way: null, until: 0 };
  }
  /** One step of the tour. True while the turtle is busy with it. */
  function lead(t: NonNullable<typeof turtle>, dt: number) {
    if (!tour) return false;
    awake = Math.max(awake, clock - 14);
    const stop = tour.order[tour.n]!, early = stop === 'words' || stop === 'here';
    // It waits while the chest is open. Whoever opens it before the turtle is there has found it already.
    if (map.open) { if (early) nextStop(); else if (stop === 'chest') { nextStop(); speech = null; } else if (tour.until) tour.until = Math.max(tour.until, clock + 0.6); return true; }
    const to = stopAt(stop);
    if (!to) { nextStop(); return true; }
    t.asleep = false; t.trail = null; t.toX = 0; t.turn = 0;
    // It sets off once the wave has drawn back from it
    if (stop === 'words' && clock >= wordsUp && (!afloat(t.x, t.y) || clock > wordsUp + 4)) { say(to.words); chirp(); nextStop(); return true; }
    if (tour.until || stop === 'words') {
      // It turns to face us while it waits
      const off = Math.atan2(Math.cos(t.a), Math.sin(t.a));
      if (Math.abs(off) > 0.05) { t.a += clamp(off * 3, -2, 2) * dt; t.stride += dt * 5 * clamp(Math.abs(off) * 2); }
      if (clock < tour.until || stop === 'words') return true;
      if (stop === 'end') { endTour(); t.rest = clock + 1; return true; } // and off it goes
      nextStop(); return true;
    }
    tour.way ??= wayTo(to.x, to.y);
    const next = tour.way[0]!, s = ground.unit, dx = next.x - t.x, dy = next.y - t.y, far = Math.hypot(dx, dy / TILT);
    if (far < 5 * s) {
      tour.way.shift();
      if (tour.way.length) return true;
      Object.assign(t, { at: 'sand', midX: t.x, midY: t.y }); chirp();
      say(to.words);
      if (stop === 'chest') nudged = clock; // the chest gives a little shake
      tour.until = clock + speechTime(to.words) + (stop === 'chest' ? 2.5 : 0.2); return true;
    }
    // On its way to the chest it says where they are going and what is there, and keeps saying so
    const slow = stop === 'chest';
    if (slow) {
      const line = speech ? ONWARD.indexOf(speech.words) : -1;
      if (line === ONWARD.length - 1) { if (clock - speech!.at > 1) speech!.at = clock - 1; } else if (!speech || clock - speech.at > (line < 0 ? 2.4 : 3.6)) say(ONWARD[line + 1]!);
    }
    const want = Math.atan2(dy / TILT, dx), off = Math.atan2(Math.sin(want - t.a), Math.cos(want - t.a)), go = Math.min(far, (slow ? 46 : 105) * s * dt * (0.6 + 0.4 * Math.abs(Math.sin(t.stride))) * (Math.abs(off) > 0.9 ? 0.15 : 1));
    t.a += clamp(off * 5, -3.2, 3.2) * dt; t.stride += dt * (slow ? 5 : 9);
    t.x += (dx / far) * go; t.y += (dy / far) * go;
    if (clock > t.mark && !inWater(t.y) && !afloat(t.x, t.y)) { t.mark = clock + 0.4; prints.push({ u: t.x / width, v: upTo(t.y), a: t.a, at: clock }); }
    return true;
  }
  /** Put down, it says what it thinks of the place. */
  function release(x: number, y: number) {
    const shown = tour && !tour.order.includes('end'); // whether it was still on its way to the chest
    if (tour) endTour();
    const t = turtle!, s = ground.unit, mat = onMat(x, y), it = castleAt(x, y, 20 * s), shadeAt = place(ground, kept.umbrella.u, kept.umbrella.v);
    t.toX = 0; t.turn = 0; t.rest = clock + 2.5; chirp();
    if (y < (SHORE + 0.02) * height) {
      Object.assign(t, { at: 'sea', x: clamp(x, 24, width - 24), y: clamp(besideBoat(x, y), (HORIZON + 0.04) * height, (SHORE - 0.02) * height), until: clock + 16, rest: clock + 0.6 });
      t.midX = t.x; t.midY = t.y;
      if (!still.matches) stir(t.x, t.y, farOut(ground, t.y));
      say('Oh, I love the sea!');
      return;
    }
    // Put down on a toy, it plays with it
    if (!still.matches && y > ground.top - 10 && Math.hypot(x - ball.x, (y - ball.y) / TILT) < ballSize() + 34 * s && !writing.over(x, y)) { Object.assign(t, { at: 'sand', x, y, midX: x, midY: y }); nudge(); return; }
    const toy = toyAt(x, y) ?? toyAt(x, y - FLOAT() * 1.3), near = bits.find((b) => { const p = bitPlace(b); return b.kind === 'glasses' && !b.on && Math.abs(p.x - x) < 44 * p.s && Math.abs(p.y - y) < 26 * p.s; });
    if (toy === 'bucket' && !caught.length && full < 0.5 && !tipping && !spill && !filling) {
      Object.assign(t, { at: 'bucket', until: clock + 11 }); say(water ? 'Splash! A bath of my own.' : 'Peekaboo! Carry me somewhere?'); return;
    }
    if (toy && toy !== 'bucket' && toy !== 'umbrella' && !still.matches) {
      const foot = place(ground, kept[toy].u, kept[toy].v), chore = plan(toy as Chore['toy'], x, clamp(y > foot.y + 4 ? y : foot.y + 4, ground.top, ground.bottom));
      if (chore) { const { x, y } = chore.stand; Object.assign(t, { at: 'sand', x, y, midX: x, midY: y, chore }); say({ stick: 'Let me draw something!', rake: 'My turn to rake!', trowel: "I'll tidy up a bit.", spade: 'Digging time!' }[toy as Chore['toy']]); return; }
    }
    // In a castle it moves right in
    if (it && !it.worn) {
      const p = place(ground, it.u, it.v);
      Object.assign(t, { at: 'castle', castle: it, taps: 0, x: p.x, y: p.y, midX: p.x, midY: p.y, a: -Math.PI / 2, mark: clock });
      puff(p.x, p.y, 10, 40); say('I’m going in!'); return;
    }
    const w = writing.area, greets = x > w.left - 30 * s && x < w.right + 30 * s && y > w.top - 24 * s && y < w.bottom + 30 * s, box = chestPlace(), opens = Math.abs(x - box.x) < 66 * box.s && y > box.y - 70 * box.s && y < box.y + 30 * box.s;
    if (writing.over(x, y) || (greets && !opens)) { if (w.right - x < w.bottom - y) x = w.right + 60 * s; else y = w.bottom + 40 * s; }
    if (opens) { x = box.x + 74 * box.s; y = box.y; }
    if (it) { const p = place(ground, it.u, it.v), gap = castleWidth(it, p.s) * 0.5 + 34 * p.s; x = p.x + (p.x + gap > width - 30 ? -gap : gap); y = p.y + 10 * p.s; }
    Object.assign(t, { at: 'sand', x: clamp(x, 24, width - 24), y: clamp(y, ground.top, aboveFoot()) });
    t.midX = t.x; t.midY = t.y;
    if (mat) t.rest = clock + 9;
    puff(t.x, t.y, 10, 50);
    // By the chest it opens it and shows what is inside
    if (opens) { nudged = clock; t.a = Math.PI; say('Come, I will show you what is inside!'); setTimeout(() => { if (!map.open) map.dispatchEvent(new Event('tour')); }, 1300); if (shown) { tour = { order: ['chest'], n: 0, way: null, until: clock + 3 }; guide.textContent = 'Skip tour'; } return; }
    if (near && !wears) { wear(near); return; }
    // By the words it says what Liz dreams of: the first time, and then every sixth
    say(greets && told++ % 6 === 0 ? 'One day, Liz wants to live like a turtle on a beach.' : it ? 'This castle needs a new roof first.' : mat ? 'So comfy. Five more minutes.' : Math.abs(t.x - shadeAt.x) < 110 * shadeAt.s && Math.abs(t.y - shadeAt.y) < 40 * shadeAt.s ? 'Ah, a bit of shade.' : dizzy > 6 ? 'Phew. Solid ground.' : 'Soft landing. Thank you!');
  }
  /** The nearest shell or starfish that has been put down since it last looked, if there is a clear way to it. */
  function trailFrom(t: NonNullable<typeof turtle>) {
    const a = writing.area, s = ground.unit;
    const clear = (x: number, y: number) => { for (let i = 0; i <= 20; i++) { const px = t.x + ((x - t.x) * i) / 20, py = t.y + ((y - t.y) * i) / 20; if (px > a.left - 14 && px < a.right + 14 && py > a.top + 2 && py < a.bottom + 14 * s) return false; } return true; };
    return bits.map((b) => ({ b, p: bitPlace(b) })).filter(({ b, p }) => (b.kind === 'scallop' || b.kind === 'conch' || b.kind === 'starfish') && !b.on && hand?.bit !== b && b.placed === false && b.at > 0 && (visited.get(b) ?? -1) < b.at && Math.hypot(p.x - t.x, (p.y - t.y) / TILT) < 340 * s && clear(p.x, p.y))
      .sort((m, n) => Math.hypot(m.p.x - t.x, (m.p.y - t.y) / TILT) - Math.hypot(n.p.x - t.x, (n.p.y - t.y) / TILT))[0]?.b;
  }
  /** It ambles from place to place, with a rest at each. */
  function amble(dt: number) {
    const fresh = !turtle;
    if (fresh && tour) tour.way = null;
    const start = home(), t = (turtle ??= { x: start.left + (start.right - start.left) * 0.8, y: start.top + (start.bottom - start.top) * 0.6, a: Math.PI, turn: 0, stride: 0, toX: 0, toY: 0, rest: clock + 1.5, mark: 0, at: 'home', midX: 0, midY: 0, until: 0, asleep: false, trail: null, chore: null, castle: null, taps: 0 });
    if (fresh && tour?.order[0] === 'words') { const { x, y } = stopAt('words')!; Object.assign(t, { at: 'sand', x, y, midX: x, midY: y, a: Math.PI / 2 }); }
    if (hand?.what === 'turtle') { if (hand.moved) t.stride += dt * 11; return; } // it paddles in the air
    if (t.at === 'castle') { const it = t.castle!; if (!kept.castles.includes(it) || falling.has(it) || sinking.has(it) || it.worn) moveOut('Hey! That was my house.'); return; }
    if (t.at === 'bucket') {
      const p = place(ground, kept.bucket.u, kept.bucket.v), carried = hand?.what === 'bucket' || inHand === 'bucket';
      t.x = p.x; t.y = p.y; t.a = 1.3;
      if (tipping || spill || filling || full > 0.6 || (clock > t.until && !carried)) hopOut();
      return;
    }
    if (t.chore) { work(t, t.chore, dt); return; }
    if (lead(t, dt)) return;
    // At night it nods off, until someone clicks it
    if (t.asleep) { if (night < 0.6) t.asleep = false; else return; }
    if (night > 0.95 && t.at !== 'sea' && !t.toX && !t.trail && !speech && clock - awake > 24) { t.asleep = true; return; }
    // After a swim it makes its own way home
    if (t.at === 'sea' && clock > t.until) { t.at = 'home'; t.toX = 0; t.rest = 0; say('That was lovely. Back to the palms.'); }
    const h = range(t), swims = inWater(t.y);
    if (swims) { t.stride += dt * 1.6; if (clock > t.mark && !still.matches) { t.mark = clock + 1.3; stir(t.x, t.y, 0.3 * farOut(ground, t.y)); } }
    if (clock < t.rest) {
      // With the sunglasses on, it turns round to us at every rest, so its face is seen
      const off = Math.atan2(Math.cos(t.a), Math.sin(t.a));
      if (wears && !swims && Math.abs(off) > 0.05) { if (still.matches) t.a += off; else { t.a += clamp(off * 3, -1.7, 1.7) * dt; t.stride += dt * 5 * clamp(Math.abs(off) * 2); } }
      return;
    }
    // Shells the visitor has put down draw it from one to the next
    if (t.trail && !bits.includes(t.trail)) { t.trail = null; t.toX = 0; }
    if (!t.trail && !swims) {
      const next = trailFrom(t);
      if (next) { const p = bitPlace(next); t.trail = next; t.toX = p.x + (p.x > t.x ? -1 : 1) * 26 * ground.unit; t.toY = clamp(p.y + 3, ground.top, ground.bottom); }
    }
    if (!t.toX) {
      // Never to rest behind a trunk or among the coconuts, where it would be hidden
      const s = ground.unit, trunks = palms().map((p) => p.x), last = trunks[1]!;
      do t.toX = h.left + Math.random() * (h.right - h.left); while (t.at === 'home' && (Math.abs(t.toX - trunks[0]!) < 20 * s || (t.toX > last - 22 * s && t.toX < last + 56 * s)));
      t.toY = h.top + Math.random() * (h.bottom - h.top);
    }
    const dx = (t.trail ? t.toX : clamp(t.toX, h.left, h.right)) - t.x, dy = (t.trail ? t.toY : clamp(t.toY, h.top, h.bottom)) - t.y;
    const far = Math.hypot(dx, dy / TILT);
    if (t.trail && far < 15 * ground.unit) {
      const b = t.trail; visited.set(b, b.at); t.trail = null; t.at = 'sand'; t.midX = t.x; t.midY = t.y; t.toX = 0; t.turn = 0;
      talk(b.kind === 'starfish' ? 'Hello, little star!' : ['Ooh, a shell!', 'Another one!', 'And another!', 'Best day ever.'][followed++ % 4]!); t.rest = clock + 1.7;
      return;
    }
    if (far < 8 * ground.unit) { t.toX = 0; t.turn = 0; t.rest = clock + 2 + Math.random() * 4; return; }
    // It walks the way it faces, and steers round in an arc. To go back it turns towards us, stepping as it goes.
    const want = Math.atan2(dy / TILT, dx), off = Math.atan2(Math.sin(want - t.a), Math.cos(want - t.a));
    const way = Math.abs(off) > 2.2 ? (Math.cos(t.a) >= 0 ? 1 : -1) : clamp(off * 1.6, -1, 1);
    t.turn += (way * 0.9 - t.turn) * (1 - Math.exp(-dt * 4));
    t.a += t.turn * dt; t.stride += dt * 3.4;
    const go = (t.trail ? 34 : swims ? 30 : t.at === 'home' && t.y > start.bottom + 20 ? 26 : 15) * ground.unit * dt * slower(t.y, t.at === 'sea' ? 0.35 : 0.7) * (0.25 + 0.75 * Math.abs(Math.sin(t.stride))) * (Math.abs(off) > 0.5 ? 0.4 : 1);
    t.x += Math.cos(t.a) * go; t.y += Math.sin(t.a) * go * TILT;
    // Turning round takes room, but never over the words
    const a = writing.area, side = 34 * ground.unit;
    if (t.x > a.left - side && t.x < a.right + side && t.y > a.top - 12 * ground.unit && t.y < (a.top + a.bottom) / 2) t.y = a.top - 12 * ground.unit;
    if (clock > t.mark && !swims && !afloat(t.x, t.y)) { t.mark = clock + 0.7; prints.push({ u: t.x / width, v: upTo(t.y), a: t.a, at: clock }); }
  }

  const ballSize = () => 20 * place(ground, 0, upTo(ball.y)).s;
  /** The ball rolls, bounces and floats. It keeps off the words, and a hard throw breaks a castle. */
  function rollBall(dt: number) {
    if (hand?.what === 'ball' && hand.moved) return;
    const b = ball, size = ballSize(), swims = b.y < (SHORE + 0.015) * height || afloat(b.x, b.y), speed = Math.hypot(b.vx, b.vy / TILT);
    if (still.matches) { b.up = b.vx = b.vy = b.rise = b.flat = 0; }
    // It is light: the air slows its fall, and the soft sand takes some of every bounce
    b.rise -= 900 * dt; b.rise *= Math.exp(-dt * 0.7); b.up += b.rise * dt; b.flat *= Math.exp(-dt * 13);
    if (b.up <= 0) {
      if (!swims && b.rise < -70) { b.flat = Math.min(1, -b.rise / 330); b.rise *= -0.6; b.vx *= 0.9; b.vy *= 0.9; } else b.rise = 0;
      b.up = 0;
    }
    // Rolling, it loses the same bit of speed all the time, so it comes to rest by itself
    const drag = Math.exp(-dt * (b.up > 1 ? 0.3 : swims ? 1.6 : 0.55)) * (b.up > 1 || swims || !speed ? 1 : Math.max(0, 1 - (34 * ground.unit * dt) / speed));
    b.vx *= drag; b.vy *= drag;
    // The sea brings it slowly back to the shore
    if (swims && b.y < (SHORE + 0.02) * height) b.vy += 16 * dt; else if (b.up < 1 && speed < 1.5) b.vx = b.vy = 0;
    const k = slower(b.y); b.x += b.vx * dt * k; b.y += b.vy * dt * k; globe.roll((b.vx * dt * k) / size, (b.vy * dt * k) / TILT / size);
    // Off the side of the boat
    if (swims) { const o = sail(); if (Math.abs(b.y - o.y) < 4 && b.up < 40 && Math.abs(b.x - o.x) < 27 * o.s + size) { const way = b.x < o.x ? -1 : 1; b.x = o.x + way * (27 * o.s + size); b.vx = way * Math.abs(b.vx) * 0.5; } }
    if (swims && !still.matches) globe.roll(Math.cos(clock * 0.9) * 0.1 * dt, Math.sin(clock * 0.7) * 0.12 * dt);
    const top = (HORIZON + 0.04) * height, low = height - 40;
    if (b.x < size || b.x > width - size) { b.x = clamp(b.x, size, width - size); b.vx *= -0.7; }
    if (b.y < top || b.y > low) { b.y = clamp(b.y, top, low); b.vy *= -0.6; }
    // Off the nearest side of the words
    const a = writing.area, left = a.left - size - 4, right = a.right + size + 4, above = a.top - 4, below = a.bottom + size * 2 + 4;
    if (b.x > left && b.x < right && b.y > above && b.y < below) {
      const gaps = [left > size ? b.x - left : Infinity, right < width - size ? right - b.x : Infinity, b.y - above, below < low ? below - b.y : Infinity], side = gaps.indexOf(Math.min(...gaps));
      if (side === 0) { b.x = left; b.vx = -Math.abs(b.vx) * 0.7; } else if (side === 1) { b.x = right; b.vx = Math.abs(b.vx) * 0.7; } else if (side === 2) { b.y = above; b.vy = -Math.abs(b.vy) * 0.6; } else { b.y = below; b.vy = Math.abs(b.vy) * 0.6; }
    }
    const it = b.up < 50 && speed > 20 ? kept.castles.find((k) => { const p = place(ground, k.u, k.v); return !falling.has(k) && Math.abs(b.y - p.y) < 16 * p.s && Math.abs(b.x - p.x) < castleWidth(k, p.s) * 0.5 + size * 0.6; }) : undefined;
    if (it) { const p = place(ground, it.u, it.v), way = b.x < p.x ? -1 : 1; b.x = p.x + way * (castleWidth(it, p.s) * 0.5 + size * 0.6 + 1); b.vx = way * Math.abs(b.vx) * 0.55; if (speed > 420) hurt(it); }
    // The turtle heads it back
    const t = turtle;
    if (t && !tour && t.at !== 'bucket' && t.at !== 'castle' && !t.chore && hand?.what !== 'turtle' && speed > 30 && b.up < 34 && clock - b.met > 1 && Math.hypot(b.x - t.x, (b.y - t.y) / TILT) < size + 26 * ground.unit * farOut(ground, t.y)) { t.asleep = false; nudge(); }
  }
  /** The turtle gives the ball a push, away from itself. */
  function nudge() {
    const t = turtle!, way = Math.atan2((ball.y - t.y) / TILT || 0.2, ball.x - t.x || 1), hard = (190 + Math.random() * 90) * ground.unit;
    Object.assign(ball, { vx: Math.cos(way) * hard, vy: Math.sin(way) * hard * TILT, rise: 230, met: clock, moved: true });
    talk(['Header!', 'Goal!', 'Got it!', 'Again!'][Math.floor(Math.random() * 4)]!);
  }
  /** Small letters drift up from the turtle while it sleeps. */
  function doze(x: number, y: number, s: number) {
    c.save(); c.fillStyle = '#e9edf8'; c.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const k = still.matches ? 0.25 + i * 0.25 : (clock * 0.28 + i / 3) % 1;
      c.globalAlpha = 0.75 * Math.sin(k * Math.PI); c.font = `600 ${(7 + 5 * k) * s}px "Nunito Variable", system-ui, sans-serif`;
      c.fillText('z', x + Math.cos(turtle!.a) * 20 * s + (4 + 14 * k + Math.sin(k * 7 + i) * 2) * s, y - (14 + 26 * k) * s);
    }
    c.restore();
  }
  /** What the turtle says, in a small bubble beside it. It goes wherever there is room, never over the page's words. */
  function drawSpeech() {
    if (!speech || !turtle) return;
    const age = clock - speech.at, long = speechTime(speech.words), k = still.matches ? 1 : Math.min(clamp(age / 0.18), clamp((long - age) / 0.3));
    if (age > long && !still.matches) { speech = null; return; }
    c.font = '600 13px "Nunito Variable", system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const lines: string[] = [];
    for (const word of speech.words.split(' ')) { const next = lines.length ? `${lines.at(-1)} ${word}` : word; if (lines.length && c.measureText(next).width <= 196) lines[lines.length - 1] = next; else lines.push(word); }
    const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 24, h = lines.length * 18 + 15, a = writing.area, { x, y } = turtle, s = turtleSize(y), up = (hand?.what === 'turtle' && hand.moved ? FLOAT() * 1.3 : turtle.at === 'bucket' ? 46 * s : turtle.castle ? castleHeight(turtle.castle, place(ground, 0, turtle.castle.v).s) - 20 * s : 0) + 26 * s;
    const at = (left: number, top: number) => ({ left: clamp(left, 10, width - w - 10), top }), clear = (b: { left: number; top: number }) => b.top > 8 && b.top + h < height - 6 && (b.left > a.right + 6 || b.left + w < a.left - 6 || b.top > a.bottom + 4 || b.top + h < a.top - 4);
    const spots = [at(x - w * 0.35, y - up - h - 9), at(x + 30 * s, y - up - h * 0.3), at(x - 30 * s - w, y - up - h * 0.3), at(x - w * 0.35, y + 16 * s)], own = (b: { left: number; top: number }) => b.left < x + 24 * s && b.left + w > x - 24 * s && b.top < y + 4 && b.top + h > y - up, b = spots.find((b) => clear(b) && !own(b)) ?? spots.find(clear);
    if (!b) return;
    const above = b === spots[0], tail = clamp(x, b.left + 16, b.left + w - 16);
    c.save(); c.globalAlpha = k; c.fillStyle = night > 0.5 ? '#e9edf8' : '#fffdf6'; c.beginPath(); c.roundRect(b.left, b.top, w, h, 12);
    if (above) { c.moveTo(tail - 6, b.top + h - 1); c.lineTo(tail + 1, b.top + h + 7); c.lineTo(tail + 6, b.top + h - 1); }
    c.fill(); c.fillStyle = '#2b1f18'; lines.forEach((l, i) => c.fillText(l, b.left + 12, b.top + 21 + i * 18)); c.restore();
  }
  /** Where a tool can stand without its top covering the words: below them, or beside them where there is no room below. */
  function offWords(x: number, y: number, toy: Toy): Spot {
    const a = writing.area, s = place(ground, x / width, spot(x, y).v).s, half = 34 * s, tall = { bucket: 92, spade: 84, rake: 84, trowel: 30, stick: 24 }[toy as string]! * s;
    if (x - half > a.right || x + half < a.left || y < a.top || y - tall > a.bottom) return spot(x, y);
    const below = a.bottom + tall + 4;
    return below < height - 34 ? spot(x, below) : spot(a.right + half + 8, y);
  }
  /** Where a small toy has to stand at first so it does not lie on the words, or null if it is clear of them. */
  function clearOf(toy: Toy): Spot | null {
    const at = kept[toy];
    const { x, y, s } = place(ground, at.u, at.v), a = writing.area, side = 40 * s;
    if (toy === 'umbrella' || toy === 'mat' || x + side < a.left || x - side > a.right || y - 68 * s > a.bottom || y + 10 * s < a.top) return null;
    const beside = a.right + side + 16;
    return beside < width - side ? spot(beside, y) : { u: at.u, v: spot(x, a.bottom + 84 * s).v };
  }

  function draw() {
    const tide = tideNow();
    // Between day and night the sun dips into the sea and the moon comes up in its place
    const phone = isPhone(), noon = Math.min(phone ? 0.2 : 0.21, HORIZON * 0.6), under = HORIZON + 0.06;
    const sunY = under + (noon - under) * ease(Math.abs(night * 2 - 1));
    paintScene?.({
      width, height, scale, time: clock, night, horizon: HORIZON, shore: SHORE, tide, high, soak, ebb, left, seed: waves,
      sun: [phone ? 0.84 : 0.78, sunY], drops, sand,
    });
    c.clearRect(0, 0, width, height);
    drawConstellation(c, width, HORIZON * height, phone, night, clock);
    drawHorizon(c, width, HORIZON * height, clamp(ground.unit, 0.6, 1.2), night, clock);
    painter.setLight(night, clock); wading.setLight(night, clock);
    /** Draws something that stands in the water's way: `half` is half its width at the foot, `deep` how far up it the water comes, and `wide` and `tall` how much room it takes. */
    const wade = (x: number, y: number, half: number, deep: number, wide: number, tall: number, drawIt: () => void) => {
      const k = deepAt(x, y), damp = Math.max(k, dampAt(x, y));
      if (k <= 0.01) { painter.setWet(0, damp); drawIt(); painter.setWet(0); return; }
      wading.alone(x - wide, y - tall, wide * 2, tall + half + deep + 12, () => { painter.setWet(k, damp); drawIt(); painter.setWet(0); wading.stand(x, y, half, deep, k); });
    };
    /** And something that lies flat, which the water runs over. */
    const lie = (x: number, y: number, half: number, tall: number, drawIt: () => void) => {
      if (Math.max(edgeAt(x - half), edgeAt(x), edgeAt(x + half)) < y - tall) { drawIt(); return; }
      wading.alone(x - half, y - tall * 1.6, half * 2, tall * 3, () => { painter.setWet(deepAt(x, y)); drawIt(); painter.setWet(0); wading.cover(x, y, half, tall, edgeAt); });
    };
    drawFlock();
    // What stands on the sand is behind the words, and what is in the hand or the air is in front
    const things = kept.castles.map((k) => {
      const { x, y, s } = place(ground, k.u, k.v);
      const whole = () => painter.castle(k, x, y, s, {
        grow: (stage) => (still.matches ? 1 : settle(clamp((clock - (born.get(k)?.[stage] ?? -9)) / 0.55))),
        sink: ease(clamp(Math.max((clock - (sinking.get(k) ?? Infinity)) / 1.1, (clock - (falling.get(k) ?? Infinity)) / FALL))),
      });
      return { y, draw: () => wade(x, y + 12 * s, castleWidth(k, s) * 0.56, 13 * s, castleWidth(k, s) * 0.8 + 60 * s, 190 * s, () => { if (k.worn) painter.worn(x, y, castleHeight(k, s) * 0.55, castleWidth(k, s), whole); else whole(); }) };
    }), held: typeof things = [];
    { const b = sail(); things.push({ y: b.y, draw: () => drawBoat(c, b, night, clock, wind(0.4) * gust.palms, still.matches ? 0 : clamp(1 - (clock - rung) / 1.6)) }); }
    palms().forEach(({ x, y, s, h, lean }, i) => things.push({ y, draw: () => wade(x, y, h * 0.045, 7 * s, h * 0.8, h * 1.7, () => { painter.shadow(x - h * 0.13, y + 3 * s, h * 0.17, 7 * s, 0.32); palm(c, x, y + 2 * s, h, lean, night, clock, still.matches ? 0 : clamp(1 - (clock - shaken[i]!) / 0.7), wind(i ? 0.2 : 0) * gust.palms); }) }));
    for (const [lines, gone] of [[healing?.lines ?? [], healing ? clamp((clock - healing.at) / HEAL) : 0], [ink, 0]] as const) if (lines.length) drawWriting(c, lines.map((l) => ({ x: l.u * width, y: down(l.v), toX: l.toU * width, toY: down(l.toV), wet: l.wet, seed: l.seed })), clamp(ground.unit, 0.75, 1.2), night, gone);
    for (const p of prints) {
      const at = place(ground, p.u, p.v), age = clock - p.at, k = clamp((9 - age) / 5);
      if (!still.matches) c.globalAlpha = 0.8 * k * clamp(age / 0.12);
      drawPrint(c, at.x, at.y, at.s, p.a, night);
      c.globalAlpha = 1;
    }
    const words = writing.area;
    for (const p of PLANTS[phone ? 'phone' : 'wide']) {
      const { x, y, s } = place(ground, p.u, p.v), long = (p.kind === 'vine' ? 122 : 30) * s * p.size, from = p.kind !== 'vine' ? x - long : p.flip ? x : x - long, to = p.kind !== 'vine' ? x + long : p.flip ? x + long : x;
      if (to > words.left - 4 && from < words.right + 4 && y > words.top - 6 && y - (p.kind === 'vine' ? 24 : 56) * s * p.size < words.bottom + 6) continue; // never over the words
      const grow = () => { if (p.kind !== 'vine') painter.shadow(x - 14 * s, y + 2 * s, 30 * s * p.size, 5 * s, 0.3); drawPlant(c, p, x, y, s, night, clock, wind(0.6) * gust.palms); if (p.kind !== 'vine') painter.bed(x, y + 1 * s, 15 * s * p.size, 5 * s); };
      if (p.kind === 'vine') grow(); else things.push({ y, draw: () => wade(x, y, 15 * s * p.size, 7 * s * p.size, 70 * s * p.size, 90 * s * p.size, grow) });
    }
    const look = { asleep: !!turtle?.asleep, blink: !still.matches && clock % 4.4 < 0.13, glasses: !!wears };
    if (turtle?.at === 'castle') {
      // In it goes, smaller and smaller, through the gate
      const { x, y, a, mark } = turtle, k = still.matches ? 1 : clamp((clock - mark) / 0.7), s = turtleSize(y);
      if (k < 1) things.push({ y: y + 1, draw: () => { c.save(); c.globalAlpha = clamp((1 - k) * 2.5); drawTurtle(c, x, y + (10 - 14 * k) * s, s * (1 - 0.6 * k), a, clock * 9, night, look); c.restore(); } });
    } else if (turtle && turtle.at !== 'bucket') {
      const { x, y, a, stride } = turtle, s = turtleSize(y), long = 17 * Math.hypot(Math.cos(a), 0.62 * Math.sin(a));
      if (hand?.what === 'turtle' && hand.moved) {
        // Held up, with its shadow on the ground below
        const rise = FLOAT() * 1.3 * lifted() * farOut(ground, y), h = hand;
        held.push({ y, draw: () => {
          painter.shadow(x - 3 * s, y, long * s * 0.9, 5 * s, 0.24);
          c.save(); c.translate(x, y - rise); c.rotate(still.matches ? 0 : clamp(h.vx / 2600, -0.2, 0.2) * (clock - h.since < 0.12 ? 1 : 0)); drawTurtle(c, 0, 0, s * 1.08, a, stride, night, look); c.restore();
        } });
      } else things.push({ y, draw: () => {
        const k = deepAt(x, y), bob = still.matches ? 0 : Math.sin(clock * 1.9) * 1.1 * s * k, at = y + bob;
        painter.setWet(k);
        painter.shadow(x - 8 * s, y + 4 * s, (long + 7) * s, 9 * s, 0.6); painter.shadow(x - 3 * s, y + 2.5 * s, long * s, 6 * s, 0.5 * (1 - k));
        painter.setWet(0);
        if (k < 0.02) { drawTurtle(c, x, y, s, a, stride, night, look); if (turtle?.asleep) doze(x, y, s); return; }
        // In the water its flippers row below the surface, seen through it, and its back and head stay out
        const cos = Math.cos(a), sin = Math.sin(a), rx = (15.5 * Math.abs(cos) + 12.5 * Math.abs(sin)) * s, ry = 8.6 * s, headX = x + 23 * cos * s, headY = at + (23 * sin * TILT - 7) * s;
        c.save(); c.globalAlpha = 1 - 0.42 * k; drawTurtle(c, x, at, s, a, stride, night, { ...look, glasses: false }); c.restore();
        c.save(); c.beginPath(); c.ellipse(x, at - 6 * s, rx, ry, 0, 0, 7); c.moveTo(headX + 8 * s, headY); c.ellipse(headX, headY, 8 * s, 6.6 * s, 0, 0, 7); c.clip(); drawTurtle(c, x, at, s, a, stride, night, look); c.restore();
        wading.ring(x, at - 5 * s, rx * 1.02, ry * 1.02, k);
        if (turtle?.asleep) doze(x, y, s);
      } });
    }
    {
      const lift = hand?.what === 'ball' && hand.moved, { x, y } = ball, r = ballSize(), up = (lift ? FLOAT() * 1.3 * lifted() : ball.up) * farOut(ground, y), k = lift ? 0 : deepAt(x, y) * clamp(1 - ball.up / 12);
      (lift ? held : things).push({ y, draw: () => {
        // It floats up as the water comes, with its foot under the surface
        const bob = still.matches ? 0 : Math.sin(clock * 1.7) * 0.07 * r * k;
        const drawIt = () => { painter.setWet(k); painter.shadow(x - r * 0.25 - up * 0.2, y + 0.5, r * (1 - Math.min(0.4, up / 400)), r * 0.28, 0.36 / (1 + up / 90)); painter.setWet(0);
        globe.draw(c, x, y - up + bob, r, night, ball.flat); if (k > 0.01) wading.stand(x, y - r * 0.1, r * 0.82, r * 0.3, k); };
        if (k > 0.01) wading.alone(x - r * 2.4, y - r * 3, r * 4.8, r * 4.4, drawIt); else drawIt();
      } });
    }
    if (crab) { const { x, y, stride } = crab, s = place(ground, 0, upTo(y)).s, k = clamp((y - SHORE * height) / (0.03 * height)); things.push({ y, draw: () => { c.save(); c.globalAlpha = k; drawCrab(c, x, y, s, stride, night); c.restore(); } }); }
    { const p = chestPlace(); things.push({ y: p.y, draw: () => wade(p.x, p.y, 54 * p.s, 8 * p.s, 95 * p.s, 120 * p.s, () => { c.save(); c.translate(p.x, p.y); c.rotate(still.matches ? 0 : Math.sin((clock - nudged) * 34) * 0.045 * Math.exp(-(clock - nudged) * 5)); drawChest(c, 0, 0, p.s, lid, night, still.matches ? 0 : clock, dampAt(p.x, p.y)); c.restore(); }) }); }
    const ratio = front.width / width;
    const showBit = (b: Bit, rise = 0) => {
      const { x, y, up, s } = bitPlace(b), laidOn = !b.on && !hand?.riders.includes(b) && !onMat(x, y), flat = rise || (!b.on && !laidOn);
      // It eases into place as it is pressed in
      const k = still.matches ? 1 : clamp((clock - b.at) / 0.22), size = s * (1 + 0.1 * (1 - ease(k))), wide = REACH[b.kind][0] * s, resting = up < 8 * s;
      if (b.tint === BIG && !b.on) { c.save(); c.globalAlpha = (still.matches ? 1 : clamp((clock - b.at) / 1.2)) * (b.gone ? clamp(1 - (clock - b.gone) / 1.4) : 1); drawBit(c, b.kind, x, y - up - rise - (b.gone ? (clock - b.gone) * 9 * s : 0), s, night, b.tint); c.restore(); return; }
      if (b.on) {
        drawBit(c, b.kind, x, y - up + 1.5 * s * k, size, night, b.tint, 0, [1.6 * s * ratio, 1.2 * ratio]);
        if (!b.placed) painter.bed(x, y - up + 2 * s, wide * 0.62, 2.6 * s);
        return;
      }
      painter.shadow(x - 2 * s - up * 0.25, y + (flat ? 1 : 0) - rise, wide * (flat ? 0.95 : 1.1), (flat ? 2.6 : 3.4) * s, flat ? 0.26 : 0.36 / (1 + up / 40));
      drawBit(c, b.kind, x, y - up - rise + (laidOn && resting ? 2 * s * k : 0), size, night, b.tint);
      if (laidOn && resting && onSand(y)) painter.bed(x + 0.5 * s, y - up + 2.6 * s, wide * (b.kind === 'starfish' ? 0.7 : 0.92), 3.4 * s);
    };
    for (const b of bits) {
      if (hand?.bit === b || (hand?.moved && hand.riders.includes(b))) continue;
      things.push({ y: bitPlace(b).y + (b.on ? 0.5 : 0), draw: () => { if (b.on) { showBit(b); return; } const p = bitPlace(b); lie(p.x, p.y - 3 * p.s, 24 * p.s, 14 * p.s, () => showBit(b)); } });
    }
    for (const toy of TOYS) {
      const { x, y, s } = place(ground, kept[toy].u, kept[toy].v), up = hand?.what === toy || inHand === toy, busy = !!hand?.moved, hover = up && !busy ? 9 * s : 0;
      const size = s * 1.15;
      if (toy === 'mat' && !up) { lie(x, y, 100 * s * MAT, 46 * s * MAT, () => painter.mat(x, y, s * MAT, false)); continue; }
      if (toy === 'umbrella' && onSand(y)) painter.shadeOf(x, y, s);
      const flat = toy === 'stick' || toy === 'trowel', half = { umbrella: 21, spade: 20, rake: 22, bucket: 20 }[toy as string] ?? 0;
      const wet = up || busy ? (drawIt: () => void) => drawIt() : flat ? (drawIt: () => void) => lie(x, y, 46 * s, 24 * s, drawIt) : (drawIt: () => void) => wade(x, y + 2 * s, half * size, 8 * size, (toy === 'umbrella' ? 200 : 75) * size, (toy === 'umbrella' ? 340 : 110) * size, drawIt);
      (up ? held : things).push({ y, draw: () => wet(() => {
        if (toy === 'stick') {
          painter.shadow(x - (up ? 2 : 4) * s, y + (up ? 1 : 5) * s, (up ? 6 : 32) * s, 3 * s, 0.3);
          drawStick(c, x, y - hover + (up && busy ? 1.5 * s : 0), s, night, up);
          if (up && busy && onSand(y) && !wetAt(y)) painter.bed(x, y + 3 * s, 7 * s, 3.4 * s); // its tip is in the sand
        }
        else if (toy === 'trowel') { painter.shadow(x - 6 * s, y + (up ? 7 : 5) * s, 34 * s, 7 * s, up ? 0.24 : 0.34); painter.trowel(x, y - (up ? hover + 1 * s : 0), s); }
        else if (toy === 'rake') painter.rake(x, y, s, up, hover);
        else if (toy === 'umbrella') {
          // Wind tugs at it, and a tap sets it shaking
          const blow = up ? 0 : wind(0.9) * gust.shade, k = clock - shook, shake = k < 2.4 && !still.matches ? Math.exp(-k * 2.2) : 0;
          painter.umbrella(x, y, s, sway + blow * (0.075 + 0.03 * Math.sin(clock * 5.2)) + shake * 0.075 * Math.sin(k * 13), up || !onSand(y));
        }
        else if (toy === 'mat') { painter.mat(x, y - 14 * s, s * MAT, true); if (hand?.moved) for (const b of hand.riders) showBit(b, 14 * s); }
        else if (toy === 'spade') painter.spade(x, y, size, up, hover);
        else {
          // Until it is first touched, it gives a small hop now and then
          const beat = (clock % 7) / 0.5, hop = !touched.has('bucket') && !up && !still.matches && beat < 1 ? Math.sin(beat * Math.PI) * 9 * s : 0;
          painter.bucket(x, y, size, full, hop ? hop : filling ? 5 * s : spill || tipping || (up && busy) || hand?.what === 'bucket' ? 26 * s : up ? 32 * s : 0, tip, up && !!underBucket(), water, turtle?.at === 'bucket' && !(hand?.what === 'turtle') ? (r) => drawTurtle(c, 0, -6.5 * r + (still.matches ? 0 : Math.sin(clock * 2.4) * r), r * 0.98, 1.3, 0, night, look) : caught.length ? (r) => {
          caught.map((b, i) => ({ b, at: NEST[i]! })).sort((a, b) => a.at[1] === b.at[1] ? 0 : a.at[1] - b.at[1]).forEach(({ b, at }) => {
            const k = still.matches ? 0 : 1 - clamp((clock - b.at) / 0.2);
            drawBit(c, b.kind, at[0] * r, (at[1] - 26 * k * k) * r, (r / 1.15) * Math.min(b.size, 1.1), night, b.tint, at[2]);
          });
        } : undefined);
        }
      }) });
    }
    // Shade from tall palms that stand just out of view on the right. It falls across the mat too.
    { const at = place(ground, phone ? 0.93 : 0.9, phone ? 0.76 : 0.68); shade(c, at.x, at.y, clamp(ground.unit, 0.5, 1.3) * (phone ? 1.15 : 1.5), night, clock, wind(0.5) * gust.palms); }
    if (hand?.bit) {
      const h = hand, b = hand.bit, s = place(ground, 0, Math.min(1, upTo(h.y))).s * b.size, k = lifted(), rise = FLOAT() * k;
      held.push({ y: h.y, draw: () => {
        // Its shadow falls on the ground below it, or on the castle it is held against
        const over = castleAt(h.x, h.y - rise), near = over && h.y - rise < place(ground, over.u, over.v).y - 3;
        if (!near) painter.shadow(h.x - 3 * s, h.y, REACH[b.kind][0] * s * (1 - 0.12 * k), 3.2 * s, 0.34 - 0.08 * k);
        drawBit(c, b.kind, h.x, h.y - rise, s * (1 + 0.1 * k), night, b.tint, still.matches ? 0 : clamp(h.vx / 2400, -0.22, 0.22) * (clock - h.since < 0.12 ? 1 : 0), near ? [6 * s * ratio, 4 * ratio] : null);
      } });
    }
    for (const t of things.sort((a, b) => a.y - b.y)) t.draw();
    // The low sun warms everything standing on the beach, though never the words
    const dusk = 4 * night * (1 - night);
    const warm = () => { c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 1; c.fillStyle = `rgb(255 116 62 / ${0.17 * dusk})`; c.fillRect(0, 0, width, height); c.restore(); };
    if (dusk > 0.02) warm();
    {
      writing.draw(c, night, intro === null ? null : intro === Infinity ? -1 : (clock - intro) * 1.7);
      if (intro !== null && clock - intro > 7) intro = null;
    }
    // What is held is drawn over the words, in the same light: by itself first, and then the rest is put back behind it
    const lit = held.length > 0 && dusk > 0.02;
    if (lit) { aside.canvas.width = front.width; aside.canvas.height = front.height; aside.drawImage(front, 0, 0); c.clearRect(0, 0, width, height); }
    for (const t of held) t.draw();
    if (lit) { warm(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'destination-over'; c.drawImage(aside.canvas, 0, 0); c.restore(); }
    drawSpeech();
    painter.grains(grains);
    c.globalAlpha = 1;
  }

  /** A tool knocks into something: part of it breaks off, and what is already broken comes down. */
  function hurt(it: Castle) {
    loosen(it);
    const at = place(ground, it.u, it.v), s = at.s, side = Math.random() < 0.5 ? -1 : 1;
    if (it.worn) { knock(it); return; }
    puff(at.x, at.y, 40, 110 * s, castleHeight(it, s) * 0.8);
    sand.pour(at.x + side * 40 * s, at.y + 8 * s, 24 * s, enough() * 0.2);
    if (it.stage > 1) { it.stage--; store.set(it, 0); } else it.worn = true;
    said.textContent = 'Part of the castle breaks off.';
  }

  function puff(x: number, y: number, count: number, force: number, up = 0) {
    if (still.matches) return;
    for (let i = 0; i < count && grains.length < 500; i++) {
      const a = Math.random() * Math.PI * 2, k = force * (0.3 + Math.random());
      grains.push({ x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 3, up: up + Math.random() * 6, vx: Math.cos(a) * k, vy: Math.sin(a) * k * 0.4, rise: k * (0.6 + Math.random()), size: 1 + Math.random() * 1.4, tone: Math.floor(Math.random() * 3) });
    }
  }

  /** How far up the beach things may stand: on the wet sand too, down to the edge of the sea. */
  const edge = () => upTo((SHORE + 0.047) * height);
  const spot = (x: number, y: number, least = edge()) => ({ u: clamp(x / width, 0.03, 0.97), v: clamp((y - ground.top) / (ground.bottom - ground.top), least) });
  const castleAt = (x: number, y: number, room = 0) => [...kept.castles].sort((a, b) => b.v - a.v).find((k) => {
    if (falling.has(k)) return false;
    const p = place(ground, k.u, k.v);
    return Math.abs(x - p.x) < castleWidth(k, p.s) * 0.5 + room && y < p.y + 14 * p.s + room * 0.6 && y > p.y - castleHeight(k, p.s) - room * 0.4;
  });

  /** The castle a tool meets at a point. Only the lower part counts: higher up, the tool is passing behind it. */
  function struckAt(x: number, y: number) {
    const k = castleAt(x, y), p = k && place(ground, k.u, k.v);
    return k && p && y > p.y - castleHeight(k, p.s) * 0.45 ? k : undefined;
  }

  function raise(k: Castle) {
    if (k.worn) k.worn = false;
    else if (k.stage >= TALLEST) return false;
    else k.stage++;
    const at = born.get(k) ?? []; at[k.stage] = clock; born.set(k, at); store.set(k, 0);
    const p = place(ground, k.u, k.v);
    puff(p.x, p.y, 50, 90 * p.s, k.stage === 2 ? 54 * p.s : 0);
    said.textContent = ['', 'A castle.', 'The castle is taller.', 'The castle has walls.', 'A flag for the castle.'][k.stage]!;
    refresh();
    return true;
  }
  function found(x: number, y: number) {
    if (onChest(x, y)) { const p = chestPlace(); x = p.x + 96 * p.s; } // not on top of the chest
    if (kept.castles.length >= MOST) { said.textContent = 'The beach is full.'; return undefined; }
    const k: Castle = { ...spot(x, y), stage: 0, kind: KINDS[++built % KINDS.length]! };
    kept.castles.push(k);
    raise(k);
    return k;
  }

  /** The spade knocks a whole castle down into loose sand. */
  function knock(k: Castle) {
    loosen(k);
    const p = place(ground, k.u, k.v), wide = castleWidth(k, p.s), tall = castleHeight(k, p.s);
    falling.set(k, still.matches ? -9 : clock);
    for (const up of [0.15, 0.45, 0.8]) puff(p.x, p.y, 26 + k.stage * 8, 120 * p.s, tall * up);
    sand.pour(p.x, p.y + 4 * p.s, wide * 0.62, enough() * (0.3 + 0.22 * k.stage));
    said.textContent = 'The castle falls down.';
  }
  /** Adds sand to a castle, which rises once it has had enough. */
  function feed(k: Castle, amount: number) {
    const has = (store.get(k) ?? 0) + amount, p = place(ground, k.u, k.v);
    store.set(k, has);
    if (has > enough() * 0.8) raise(k);
    else sand.pour(p.x, p.y + 6 * ground.unit, castleWidth(k, p.s) * 0.6, amount * 0.4);
  }
  /** The castle the bucket is held over, if it can still grow. */
  function underBucket() {
    const p = place(ground, kept.bucket.u, kept.bucket.v);
    return castleAt(p.x, p.y, 8);
  }

  /** Water out of the bucket sinks straight in. It darkens the sand for a few seconds, then is gone. */
  function pourWater(x: number, y: number, amount: number, done: number) {
    if (still.matches) return; // nothing would dry it
    const s = ground.unit;
    sand.soak(x, y, (14 + 24 * done) * s, amount * 3.2);
    for (let i = 0; i < 2; i++) { const a = Math.random() * 7, far = (16 + 30 * Math.random()) * done * s; sand.soak(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.6, (5 + Math.random() * 8) * s, amount * 5); }
    if (grains.length < 500) for (let i = 0; i < 4; i++) grains.push({ x: x - (6 + Math.random() * 8) * s, y: y + Math.random() * 4, up: (18 + Math.random() * 18) * s, vx: 26 * s, vy: 0, rise: -30, size: 1.3 + Math.random() * 1.6, tone: 3 });
  }

  function step(gap: number) {
    const dt = clamp(gap, 0, 0.05);
    clock += dt;
    const target = hour();
    night = still.matches ? target : night + clamp(target - night, -gap / 2.8, gap / 2.8);
    drops = drops.filter((d) => clock - d.born < 4);
    for (let i = 0; i < (still.matches ? 40 : 2); i++) sand.settle(i ? 0 : dt);

    // Held over a castle, a bucket with sand in it tips to pour
    const pouring = hand?.what === 'bucket' && full > 0.04 && (underBucket()?.stage ?? TALLEST) < TALLEST;
    const lean = pouring || spill || tipping ? 1.15 : filling ? 0.55 : hand?.what === 'bucket' ? 0.12 : 0;
    tip = still.matches ? lean : tip + (lean - tip) * (1 - Math.exp(-dt * 12));
    if (pouring && tip > 0.7) { const p = place(ground, kept.bucket.u, kept.bucket.v); puff(p.x + 22 * p.s, p.y, 3, 12, 42 * p.s); }

    if (spill) {
      const part = Math.min(spill.left, still.matches ? 1 : dt / 0.3);
      if (tip > 0.6 || still.matches) { pourWater(spill.x, spill.y, part, 1 - spill.left); if (!still.matches && Math.floor(spill.left * 4) !== Math.floor((spill.left - part) * 4)) stir(spill.x + (Math.random() - 0.5) * 12, spill.y, 0.6); spill.left -= part; water = Math.max(0, spill.left); }
      if (spill.left <= 0) { spill = null; water = 0; }
    }
    tumble();
    if (filling) {
      const s = ground.unit;
      sand.dig(filling.x + Math.sin(clock * 21) * 13 * s, filling.y + Math.cos(clock * 17) * 5 * s, 17 * s, -11); rub(filling.x, filling.y, 26 * s);
      puff(filling.x, filling.y, 2, 45); full = Math.min(1, full + (still.matches ? 1 : dt / 0.45));
      if (full >= 1) { filling = null; said.textContent = 'The bucket is full of sand. Tap where you want a castle.'; }
    }
    // The umbrella leans back as it is carried
    const drag = hand?.what === 'umbrella' ? clamp(hand.vx / 2600, -0.2, 0.2) * (clock - hand.since < 0.12 ? 1 : 0) : 0;
    sway = still.matches ? 0 : sway + (drag - sway) * (1 - Math.exp(-dt * 7));

    for (const g of grains) { g.rise -= 620 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.up += g.rise * dt; }
    grains = grains.filter((g) => g.up > 0);

    for (const b of bits) {
      if (b.on && !kept.castles.includes(b.on)) loosen(b.on);
      if (hand?.bit === b) continue;
      if (b.on) {
        if (!b.placed) continue;
        // Down on to the ledge, or straight into the wall
        b.fall -= (900 * dt) / ground.unit; b.dy += b.fall * dt;
        if (b.dy <= b.rest + 0.5 || still.matches) { b.dy = b.rest; b.fall = 0; nestle(b); }
        continue;
      }
      const { x, y } = place(ground, b.u, b.v), low = Math.max(0, sand.at(x, y) * 0.85);
      if (b.up <= low + 0.5 || still.matches) { b.up = low; b.fall = 0; if (b.placed) nestle(b); continue; }
      b.fall -= 900 * dt; b.up += b.fall * dt;
      b.u += (b.go[0] * dt) / width; b.v += (b.go[1] * dt) / (ground.bottom - ground.top);
      if (b.up <= low) { b.up = low; b.go = [0, 0]; if (b.placed) { b.fall = 0; nestle(b); } else if (b.fall < -160) { puff(x, y, 8, 40); b.fall *= -0.3; b.up += 1; } else b.fall = 0; }
    }

    if (!still.matches && prints.length) prints = prints.filter((p) => clock - p.at < 9);
    amble(dt);
    { const to = map.open || button.matches(':hover, :focus-visible') ? 1 : 0; lid = still.matches ? to : lid + (to - lid) * (1 - Math.exp(-dt * (to ? 5.5 : 8))); if (Math.abs(lid - to) < 0.02) lid = to; }
    rollBall(dt);
    scuttle(dt);
    weather();
    // Five seconds after the last line, the sand closes over the writing
    if (inkAt >= 0 && hand?.what !== 'stick' && clock - inkAt > 5) { if (ink.length) healing = { lines: ink, at: clock }; ink = []; inkAt = -1; said.textContent = 'The sand closes over the writing.'; }
    if (healing && clock - healing.at > HEAL) healing = null;

    kept.castles = kept.castles.filter((k) => clock - (falling.get(k) ?? Infinity) < FALL);
    const tide = tideNow();
    // The sand a wave has covered dries slowly, and the foam it lets go of lasts a few seconds
    const back = tideAt >= 0 && since() > IN;
    if (tide <= 0 && soak <= 0) high = 0;
    high = Math.max(high, tide);
    soak = tide > 0 && !back ? Math.max(soak, tide / high) : Math.max(0, soak - dt / 17);
    left = back && ebb === 0 ? 1 : Math.max(0, left - dt / (tide > 0 && !back ? 0.5 : 7));
    ebb = clamp(ebb + (back ? dt / 1.1 : -dt / 1.5));
    // The sea keeps its own edge smooth
    sand.wash((SHORE + 0.03 + (gentle && !smooths ? 0 : tide) * (1.12 - SHORE)) * height, 1 - Math.exp(-dt * (tide > 0 && (!gentle || smooths) ? 5 : 0.8)));
    visit();
    if (tideAt < 0) return;
    prints = prints.filter((p) => down(p.v) > edgeAt(p.u * width));
    if (gentle) { ink = ink.filter((l) => down(Math.min(l.v, l.toV)) > edgeAt(l.u * width)); if (since() > IN + 0.3 + OUT) { tideAt = -1; gentle = hasty = false; pace = CALM; } return; }
    for (const k of kept.castles) if (!sinking.has(k) && place(ground, k.u, k.v).y < edgeAt(k.u * width)) sinking.set(k, clock);
    kept.castles = kept.castles.filter((k) => clock - (sinking.get(k) ?? Infinity) < 1.1);
    bits = bits.filter((b) => { const p = bitPlace(b); return p.y >= edgeAt(p.x); });
    // The sea goes out and leaves everything where it was at first
    if (since() > IN + 0.3 + OUT) { tideAt = -1; bits = startBits(); scattered = false; }
  }
  /** Whether something this wide can lie at a point, clear of the words and of everything else on the beach. */
  function roomy(x: number, y: number, r: number) {
    const a = writing.area, p = chestPlace(), clear = (px: number, py: number, far: number) => Math.hypot(x - px, (y - py) / TILT) > r + far;
    return x > r + 14 && x < width - r - 14 && (x < a.left - r - 12 || x > a.right + r + 12 || y < a.top - r * TILT - 14 || y > a.bottom + r * TILT + 10) && !castleAt(x, y, r) && !onMat(x, y) && clear(p.x, p.y, 70 * p.s) && clear(ball.x, ball.y, 24)
      && TOYS.every((toy) => toy === 'mat' || clear(kept[toy].u * width, down(kept[toy].v), 30 * ground.unit)) && bits.every((b) => b.tint === BIG || clear(b.u * width, down(b.v), 14 * ground.unit)) && palms().every((q) => clear(q.x, q.y, 34 * ground.unit));
  }
  /** Now and then the sea brings a crab or a big starfish, one at a time. The starfish lies at the edge of the water for a while, and the sea takes it back. */
  function visit() {
    const star = bits.find((b) => b.tint === BIG);
    if (star) {
      const { y } = bitPlace(star);
      if (star.gone && clock - star.gone > 1.4) bits = bits.filter((b) => b !== star);
      else if (!star.gone && !star.on && hand?.bit !== star && (clock - star.at > 26 || (tideAt >= 0 && since() > IN && y < (SHORE + 0.02 + tideNow() * (1.12 - SHORE)) * height))) star.gone = clock;
    }
    if (star || crab || caught.some((b) => b.tint === BIG)) { guest = clock + 60 + Math.random() * 60; return; }
    if (clock < guest || tideAt >= 0 || hand || still.matches) return;
    guest = clock + 15;
    const s = ground.unit, a = writing.area, edge = (SHORE + 0.005) * height, over = a.top - 14 * s, lane = Math.min(ground.top + 8 * s, over), free = lane > (SHORE + 0.045) * height, from = free ? 0.3 * width : a.right + 46 * s, to = width - 46 * s;
    if (to - from < 50 * s) return;
    const y = free ? lane : ground.top + 14 * s, at = () => from + Math.random() * (to - from);
    if ((came = 1 - came)) {
      for (let i = 0; i < 60; i++) { const x = at(); if (!roomy(x, y, 34 * s)) continue; bits.push({ ...newBit('starfish', x / width, upTo(y)), tint: BIG, size: 1.75, at: clock }); break; }
      return;
    }
    const x = at(), near = (px: number) => clamp(px + (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 120) * s, from, to), one = near(x);
    crab = { x, y: edge, stride: 0, quick: false, way: [{ x, y, wait: 1.2 }, { x: one, y, wait: 2.4 }, { x: one, y: edge, wait: 0 }] };
  }
  /** The crab walks from place to place, sideways, and stands still for a while at each. */
  function scuttle(dt: number) {
    if (!crab) return;
    const to = crab.way[0];
    if (!to) { crab = null; return; }
    const dx = to.x - crab.x, dy = to.y - crab.y, far = Math.hypot(dx, dy / TILT), go = (crab.quick ? 190 : 62) * ground.unit * dt;
    if (far <= go) { crab.x = to.x; crab.y = to.y; to.wait -= dt; if (to.wait <= 0) crab.way.shift(); return; }
    crab.x += (dx / far) * go; crab.y += (dy / far) * go; crab.stride += dt * (crab.quick ? 22 : 9);
  }
  const crabAt = (x: number, y: number) => { if (!crab) return false; const s = place(ground, 0, upTo(crab.y)).s; return Math.abs(x - crab.x) < Math.max(24, 32 * s) && Math.abs(y - crab.y + 8 * s) < Math.max(20, 18 * s); };

  function frame(now: number) {
    const gap = (now - last) / 1000;
    last = now;
    // On a slow machine, paint the scene in less detail
    if (gap > 0.03 && gap < 0.3) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 40 && scale > 0.6) { scale *= 0.8; slow = 0; }
    step(clamp(gap, 0, 0.4));
    draw();
    if (!still.matches) requestAnimationFrame(frame);
  }
  /** For visitors who ask for less motion, paint only when something changes. */
  function refresh() {
    if (!still.matches || queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; step(0); draw(); });
  }

  const where = (e: { clientX: number; clientY: number }) => { const r = front.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const inSea = (y: number) => y > HORIZON * height && y < (SHORE + 0.03) * height;
  const onSand = (y: number) => y >= (SHORE + 0.03) * height;
  let stirred = { x: 0, y: 0 }, lastSea = -9;
  function stir(x: number, y: number, strength: number) {
    drops.push({ x, y, born: clock, strength }); drops = drops.slice(-10); stirred = { x, y };
  }
  /** The same wave that comes for the writing, called from the sea. It also evens out the sand, and leaves castles and toys be. */
  function callWave() {
    if (tideAt >= 0) return;
    if (still.matches) { callTide(); return; }
    const low = Math.max(0, ...ink.map((l) => down(Math.max(l.v, l.toV))));
    gentle = smooths = true; inkAt = -1; tideAt = clock; waves++; swell(IN * pace, (IN + 0.3 + OUT) * pace);
    reach = clamp((low / height + 0.02 - SHORE) / (1.12 - SHORE), 0.72, 1);
    said.textContent = 'A wave runs up the beach and smooths the sand.';
  }
  function callTide() {
    if (tideAt >= 0) return;
    putBack(); full = water = 0; spill = tipping = filling = null; caught = []; prints = []; ink = []; healing = null; inkAt = -1; gentle = false;
    said.textContent = 'The tide comes in and clears the beach.';
    if (still.matches) { kept.castles = []; bits = startBits(); scattered = false; sand.wash(height, 1); refresh(); } else { tideAt = clock; waves++; }
  }
  const sail = () => boatAtSea(width, HORIZON * height, SHORE * height, clamp(ground.unit, 0.6, 1.2), isPhone(), clock);
  const boatAt = (x: number, y: number) => { const b = sail(), up = b.y - y; return Math.abs(x - b.x) < Math.max(26, 32 * b.s) && up > -10 && up < (b.yacht ? 38 : 66) * b.s; };
  /** Nothing can be put down in the boat itself: it goes into the water just in front of it. */
  const besideBoat = (x: number, y: number) => { const b = sail(); return Math.abs(x - b.x) < 30 * b.s && y > b.y - 6 && y < b.y + 5 ? b.y + 5 : y; };
  const turtleAt = (x: number, y: number) => { if (!turtle || turtle.at === 'castle') return false; const s = turtleSize(turtle.y); if (turtle.at === 'bucket') return inHand !== 'bucket' && Math.abs(x - turtle.x) < 22 * s && y < turtle.y - 34 * s && y > turtle.y - 66 * s; return Math.abs(x - turtle.x) < Math.max(24, 25 * s) && y < turtle.y + 14 && y > turtle.y - Math.max(24, 22 * s); };
  const ballAt = (x: number, y: number) => { const r = ballSize(); return Math.hypot(x - ball.x, y - (ball.y - ball.up - r)) < Math.max(24, r + 6); };
  /** The toy under a point, with room to spare round each. Where two are close, the nearer one. */
  const toyAt = (x: number, y: number): Toy | undefined => (['spade', 'bucket', 'rake', 'trowel', 'stick', 'umbrella'] as const).filter((toy) => {
    if (toy === inHand) return false; // it goes wherever the pointer does
    const p = place(ground, kept[toy].u, kept[toy].v), s = p.s * 1.15;
    if (toy === 'umbrella') {
      const up = p.y - y, dx = Math.abs(x - p.x);
      return (dx < 13 && up > -8 && up < 200 * p.s) || (up > 180 * p.s && up < 275 * p.s && dx < 165 * p.s * Math.sqrt(clamp((275 - up / p.s) / 80)));
    }
    if (toy === 'trowel') return Math.abs(x - p.x) < Math.max(30, 34 * s) && y < p.y + 16 && y > p.y - Math.max(28, 28 * s);
    if (toy === 'stick') return Math.abs(x - p.x) < Math.max(34, 40 * p.s) && Math.abs(y - p.y) < Math.max(20, 17 * p.s);
    return Math.abs(x - p.x) < Math.max(30, 32 * s) && y < p.y + 16 && y > p.y - Math.max(56, 74 * s);
  }).sort((a, b) => (a === 'umbrella' ? 1 : b === 'umbrella' ? -1 : Math.abs(x - kept[a].u * width) - Math.abs(x - kept[b].u * width)))[0];
  const onMat = (x: number, y: number) => {
    const p = place(ground, kept.mat.u, kept.mat.v);
    p.s *= MAT;
    return Math.abs(x - p.x + ((y - p.y) * 13) / 19) < 78 * p.s && Math.abs(y - p.y) < 21 * p.s;
  };
  const what = (x: number, y: number): Hold | null => { if (turtleAt(x, y)) return 'turtle'; if (ballAt(x, y)) return 'ball'; if (bitAt(x, y)) return 'bit'; const toy = toyAt(x, y); return (toy !== 'umbrella' ? toy : null) ?? toy ?? (onMat(x, y) && !castleAt(x, y) ? 'mat' : null) ?? (palmAt(x, y) >= 0 && !castleAt(x, y) ? 'palm' : null) ?? (onSand(y) || castleAt(x, y) ? 'sand' : boatAt(x, y) ? 'boat' : inSea(y) ? 'sea' : null); };

  function dent(x: number, y: number) {
    const s = ground.unit, got = sand.dig(x, sand.under(x, y), 13 * s, -8);
    for (let i = 0; i < 6; i++) sand.pour(x + Math.cos(i * 1.05) * 17 * s, y + Math.sin(i * 1.05) * 11 * s, 9 * s, got / 6);
  }
  /** The tool in the hand goes back to where it lay. */
  function putBack() { if (inHand) kept[inHand] = laid; inHand = null; }
  front.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (tideAt >= 0 && !gentle) || hand) return;
    const { x, y } = where(e);
    let kind = what(x, y), specs: Bit | null = null;
    if (!inHand && specsAt(x, y)) { specs = unwear(); kind = 'bit'; }
    if (!inHand && crabAt(x, y)) { crab!.quick = true; crab!.way = [{ x: crab!.x, y: (SHORE + 0.005) * height, wait: 0 }]; said.textContent = 'The crab hurries back to the sea.'; return; }
    if (!inHand && turtle?.castle && kind === 'sand' && castleAt(x, y) === turtle.castle) { knockKnock(); refresh(); return; }
    // With the bucket in the hand, a tap on a shell collects it
    if (inHand === 'bucket' && kind === 'bit') { collect(bitAt(x, y)!); refresh(); return; }
    // Whatever lies there, the tool in the hand is the one that works
    const press = !!inHand && (onSand(y) || !!castleAt(x, y) || (inHand === 'bucket' && kind === 'sea')), over = press ? CARRIED.find((t) => t === toyAt(x, y)) : undefined;
    if (press) { kind = inHand!; kept[inHand!] = spot(x, Math.max(y + (inHand === 'bucket' ? GRIP : 0), wade()), -1); }
    else if (CARRIED.includes(kind as Toy)) { putBack(); laid = kept[kind as Toy]; }
    let offX = 0, offY = 0, bit: Bit | null = null;
    if (!kind || (kind === 'bucket' && (spill || tipping || filling))) return;
    gathered = false;
    if (kind === 'palm') { shakePalm(palmAt(x, y)); refresh(); return; }
    if (kind === 'bit') {
      bit = specs ?? bitAt(x, y)!;
      const p = bitPlace(bit);
      if (specs) offY = FLOAT(); else { offX = p.x - x; offY = p.y - p.up - y; }
      scattered = true;
    }
    if (kind === 'boat') { rung = clock; bell(); const b = sail(); if (!still.matches) stir(b.x, b.y, 0.6); said.textContent = 'The boat rings its bell.'; refresh(); return; }
    if (kind === 'turtle') { offX = turtle!.x - x; offY = turtle!.at === 'bucket' ? FLOAT() * 1.3 + 8 : turtle!.y - y; dizzy = 0; }
    if (kind === 'ball') { offX = ball.x - x; offY = ball.y - ball.up - y; }
    if (kind === 'umbrella' || kind === 'mat' || (!press && kind !== 'bucket' && CARRIED.includes(kind as Toy))) { const p = place(ground, kept[kind as Toy].u, kept[kind as Toy].v); offX = p.x - x; offY = p.y - y; }
    if (kind === 'sea') {
      stir(x, y, 1);
      // Five clicks or more, one after another, bring a wave. Clicks while one is running count for the next.
      taps = e.timeStamp - lastSea < 1600 ? taps + 1 : 1; lastSea = e.timeStamp;
      if (taps >= 5 && tideAt < 0) { taps = 0; callWave(); }
    }
    // A press leaves a dent, with a low rim of what it pushed out
    if (kind === 'sand' && !castleAt(x, y)) {
      dent(x, y);
    }
    hand = { what: kind, specs: !!specs, x: x + offX, y: y + offY, fromX: x + offX, fromY: y + offY, vx: 0, at: performance.now(), since: clock, moved: false, offX, offY, bit, touch: null, hit: -9, press, over, grab: clock, riders: kind === 'mat' ? bits.filter((b) => { const p = bitPlace(b); return !b.on && onMat(p.x, p.y); }) : [] };
    if (kind !== 'sand' && kind !== 'sea' && kind !== 'bit' && kind !== 'turtle' && kind !== 'ball') { const p = place(ground, kept[kind].u, kept[kind].v); hand.touch = castleAt(p.x, p.y) ?? null; }
    front.setPointerCapture(e.pointerId);
    front.style.cursor = kind === 'sea' ? 'default' : 'grabbing';
    refresh();
  });

  front.addEventListener('pointermove', (e) => {
    let { x, y } = where(e);
    const s = ground.unit;
    if (!still.matches && inSea(y) && hand?.what === 'sea' && Math.hypot(x - stirred.x, (y - stirred.y) * 2) > 34) stir(x, y, 0.55);
    if (filling) return;
    if (!hand && inHand) {
      // Taken up, a tool follows above the sand and does nothing until it is pressed
      kept[inHand] = spot(x, Math.max(y + (inHand === 'bucket' ? GRIP : 0), wade()), -2); touched.add(inHand);
      front.style.cursor = 'grabbing';
      refresh();
      return;
    }
    if (!hand) {
      const kind = what(x, y);
      front.style.cursor = kind === 'palm' || kind === 'boat' || crabAt(x, y) || (turtle?.castle && castleAt(x, y) === turtle.castle) ? 'pointer' : kind === 'sand' && castleAt(x, y) ? 'default' : kind && kind !== 'sea' ? 'grab' : 'default';
      return;
    }
    // The button came up somewhere the page could not see
    if (e.pointerType === 'mouse' && e.buttons === 0) { letGo(); return; }
    x += hand.offX; y += hand.offY;
    // A light tap may slip a little. Held for a moment, it is meant as a drag.
    if (!hand.moved && Math.hypot(x - hand.fromX, y - hand.fromY) > (hand.what === 'stick' && hand.press ? 2 : CARRIED.includes(hand.what as Toy) && clock - hand.grab < 0.16 ? 13 : 5)) {
      hand.moved = true; hand.x = hand.fromX; hand.y = hand.fromY; // nothing of the first stroke is lost
      if (hand.what === 'turtle') { if (inHand) putBack(); Object.assign(turtle!, { at: 'sand', chore: null, trail: null, asleep: false }); say(['Whee!', 'Ooh, flying!', 'Where are we going?'][Math.floor(Math.random() * 3)]!); }
      // Pulled out of the ground, the umbrella leaves its hole behind
      if (hand.what === 'umbrella') { const p = place(ground, kept.umbrella.u, kept.umbrella.v); sand.dig(p.x, p.y, 15 * s, -16); sand.pour(p.x + 18 * s, p.y + 4 * s, 13 * s, 420 * s * s); puff(p.x, p.y, 24, 80); }
    }
    const now = performance.now(), dt = Math.max(0.004, (now - hand.at) / 1000), dx = x - hand.x, dy = y - hand.y, l = Math.hypot(dx, dy) || 1, far = Math.hypot(dx, dy);
    if (hand.what === 'turtle') {
      // Swung to and fro too often, it gets dizzy
      if (hand.vx * dx < -900 && ++dizzy === 7) { say("I'm getting dizzy!"); }
      hand.vx += (dx / dt - hand.vx) * 0.35;
      if (hand.moved) { turtle!.x = clamp(x, 16, width - 16); turtle!.y = clamp(y, (HORIZON + 0.04) * height, height - 20); }
      hand.x = x; hand.y = y; hand.at = now; if (far > 1.5) hand.since = clock;
      refresh(); return;
    }
    if (hand.what === 'ball') {
      ball.vx += (dx / dt - ball.vx) * 0.4; ball.vy += (dy / dt - ball.vy) * 0.4;
      if (hand.moved) { if (inHand) putBack(); const r = ballSize(); globe.roll(dx / r, dy / TILT / r); ball.x = clamp(x, r, width - r); ball.y = clamp(y, (HORIZON + 0.04) * height, height - 40); ball.up = ball.rise = 0; ball.moved = true; }
      hand.x = x; hand.y = y; hand.at = now; if (far > 1.5) hand.since = clock;
      refresh(); return;
    }
    hand.vx += (dx / dt - hand.vx) * 0.35;
    // The stick runs freely, over the words, the mat and the chest too: they lie on top of what it writes
    if (hand.what === 'stick' && hand.moved) for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const at = where(p); write(at.x + hand.offX, at.y + hand.offY); }
    const steps = Math.min(40, Math.ceil(far / 5));
    for (let i = 1; i <= steps; i++) {
      const px = hand.x + (dx * i) / steps, py = hand.y + (dy * i) / steps;
      // Knocking into a castle does damage, once each time it is touched.
      // A full bucket may be there to add to it, so it only does harm if it is carried on past.
      if (hand.moved && (['bucket', 'rake', 'trowel', 'stick', 'umbrella'].includes(hand.what) || hand.press)) {
        const foot = py + (hand.what === 'bucket' ? 26 : 0), it = struckAt(px, foot) ?? null;
        const loaded = hand.what === 'bucket' && full >= 0.95, last = hand.touch;
        const hit = !loaded ? it : last && kept.castles.includes(last) && !falling.has(last) ? last : null;
        if (hit && it !== last && clock - hand.hit > 0.4) { hurt(hit); hand.hit = clock; }
        hand.touch = it;
      }
      if (!onSand(py) || onChest(px, py) || (hand.what !== 'mat' && onMat(px, py))) continue;
      if (hand.moved && ['sand', 'spade', 'trowel', 'rake'].includes(hand.what)) rub(px, py, (hand.what === 'trowel' ? 32 : hand.what === 'rake' ? 24 : 18) * s);
      if (hand.what === 'bucket' && full < 1 && !water) rub(px, py + 26, 18 * s);
      if (hand.what === 'sand') {
        if (!hand.moved) continue;
        // Swept through a castle, the hand brings it down
        const hit = castleAt(px, py);
        if (hit) { knock(hit); continue; }
        // The hand pushes sand along: most of it gathers in front, and some is left at the sides. In the sea it is gone.
        const ux = dx / l, uy = dy / l, got = sand.dig(px, py, 16 * s, -11), ahead = py + uy * 15 * s;
        if (onSand(ahead)) sand.pour(px + ux * 21 * s, ahead, 15 * s, got * 0.88);
        for (const side of [-1, 1]) sand.pour(px - uy * side * 22 * s, py + ux * side * 15 * s, 9 * s, got * 0.06);
      } else if (hand.what === 'bucket') {
        // Dragged along, it scoops until it is full, then is simply carried
        const bx = px, by = clamp(py + 26, ground.top, ground.bottom);
        // Shells in its way are scooped up too
        if (hand.moved) for (const b of [...bits]) { const p = bitPlace(b); if (!b.on && p.up < 9 * s && Math.abs(p.x - bx) < 19 * s && Math.abs(p.y - by) < 10 * s && collect(b)) gathered = true; }
        if (full < 1 && !water && !castleAt(bx, by, 8)) full = Math.min(1, full + (sand.dig(bx, by, 17 * s, -11) * 3) / enough());
      } else if (hand.what === 'umbrella' && hand.moved) {
        // Its pole drags through the sand, which parts to either side
        const got = sand.dig(px, py, 11 * s, -11);
        if (got > 0) for (const side of [-1, 1]) sand.pour(px - (dy / l) * side * 19 * s, py + (dx / l) * side * 13 * s, 11 * s, got / 2);
      } else if (hand.what === 'trowel' && hand.moved) {
        // Smooths whatever it passes over
        sand.press(px, py, 30 * s);
      } else if (hand.what === 'rake' && hand.moved) {
        // Three lines, side by side across the way it is pulled, with a ridge left between them whichever way that is
        for (let k = -1; k <= 1; k++) sand.dig(px - (dy / l) * k * 18 * s, py + (dx / l) * k * 18 * s, 7 * s, -10);
      } else if (hand.what === 'spade') {
        const hit = hand.moved && struckAt(px, py);
        if (hit) knock(hit);
        const got = sand.dig(px, sand.under(px, py), 13 * s, -10), side = i % 2 ? 1 : -1;
        if (got > 0) sand.pour(px - (dy / l) * side * 22 * s, py + (dx / l) * side * 15 * s, 11 * s, got * 0.8);
        if (hand.moved && !hit && (dug += got) > luck * enough()) unearth(px, py);
      }
    }
    if (hand.what === 'spade' && hand.moved && far > 3) puff(x, y, 1, 50);
    if (hand.what !== 'sand' && hand.what !== 'sea' && hand.what !== 'bit' && hand.what !== 'palm' && hand.what !== 'boat') touched.add(hand.what);
    if (hand.what === 'spade' || hand.what === 'rake' || hand.what === 'trowel' || hand.what === 'stick') kept[hand.what] = spot(x, Math.max(y, wade()), -2); // the wet sand and the shallows too
    if (hand.what === 'mat') {
      // What lies on the mat goes with it
      const from = kept.mat; kept.mat = spot(x, y);
      for (const b of hand.riders) { b.u += kept.mat.u - from.u; b.v += kept.mat.v - from.v; scattered = true; }
    }
    // The umbrella may stand anywhere, in the shallows and on the words too
    if (hand.what === 'umbrella') kept.umbrella = spot(x, Math.max(y, wade()), -2);
    if (hand.what === 'bucket') {
      const by = Math.max(y + 26, wade());
      kept.bucket = spot(x, by, -1);
      // Dipped in the sea it fills with water, and any sand in it washes out
      if (by < (SHORE + 0.045) * height && !water) { water = 1; full = 0; said.textContent = 'Water in the bucket.'; }
    }
    if (hand.what === 'sand' || hand.what === 'bit') { hand.y = Math.max(y, wade()); hand.x = x; } else { hand.x = x; hand.y = y; }
    if (far > 1.5) hand.since = clock;
    hand.at = now;
    refresh();
  });

  /** Sets a small thing on whatever is there: a castle, the mat or the sand. `y` is the ground below it, and it falls from where it is held. */
  function setDown(b: Bit, x: number, y: number) {
    const rise = FLOAT();
    b.go = [0, 0];
    if (overBucket(x, y - rise) && collect(b)) return;
    const host = castleAt(x, y - rise), p = host && place(ground, host.u, host.v);
    b.fall = 0; b.placed = true;
    if (host && p && y - rise < p.y - 3) {
      const dx = (x - p.x) / p.s, dy = (p.y - y + rise) / p.s, rest = perch(host, dx, dy);
      if (rest !== null) { Object.assign(b, { on: host, dx, dy: Math.max(dy, rest), rest }); said.textContent = 'A finishing touch.'; return; }
      Object.assign(b, spot(x, p.y + 6 * p.s, -0.12), { on: null, up: Math.max(0, p.y + 6 * p.s - y + rise) }); // it misses, and lands on the sand
      return;
    }
    // Nothing is left lying under the words: it goes to their nearest edge
    if (writing.over(x, y)) { const w = writing.area; if (w.right - x < w.bottom - y) x = w.right + 24; else y = w.bottom + 16; }
    // The big starfish swims off when it is put in the water
    if (b.tint === BIG && inSea(y)) { Object.assign(b, spot(x, y, -0.6), { on: null, up: 0, gone: clock }); said.textContent = 'The starfish swims away.'; return; }
    const sea = inSea(y), at = spot(x, sea ? ground.top : y, -0.12);
    Object.assign(b, at, { on: null, up: sea ? 0 : rise });
    if (sea) said.textContent = 'The sea brings it back.';
  }
  /** One tap for each step: on the sand it fills, and the next tap turns out what it holds, a castle, water or shells. Emptied, it stands where it is, out of the hand. */
  function useBucket(h: NonNullable<typeof hand>) {
    inHand = 'bucket';
    const now = place(ground, kept.bucket.u, kept.bucket.v);
    if (!writing.over(now.x, now.y)) kept.bucket = offWords(now.x, now.y, 'bucket');
    if (h.press === h.moved) return; // just taken up, or dragged along to scoop
    const p = place(ground, kept.bucket.u, kept.bucket.v), k = underBucket(), s = p.s;
    const rest = () => { inHand = null; kept.bucket = offWords(p.x, p.y, 'bucket'); };
    if (p.y < (SHORE + 0.045) * height) { water = 1; full = 0; said.textContent = 'Water in the bucket. Tap the sand to pour it.'; return; }
    if (water) { rest(); tipOut(p); pourOut(); return; }
    if (full >= 0.95 || (k && full > 0.04 && k.stage < TALLEST)) {
      const made = k ?? found(p.x, p.y);
      if (!made) return;
      if (k && k.stage >= TALLEST) { said.textContent = 'This castle is finished.'; return; }
      if (k) feed(k, full * enough());
      full = 0; inHand = null;
      const at = place(ground, made.u, made.v), gap = castleWidth(made, at.s) * 0.5 + 36 * at.s;
      kept.bucket = offWords(at.x + (at.x + gap > width - 24 ? -gap : gap), at.y + 12 * at.s, 'bucket');
      pourOut();
      return;
    }
    if (caught.length) { rest(); pourOut(); return; }
    // Empty: dropped, or tapped back where it came from, it is put down
    const old = place(ground, laid.u, laid.v);
    if ((Math.abs(p.x - old.x) < 34 * s && Math.abs(p.y - old.y) < 40 * s) || onMat(p.x, p.y) || writing.over(p.x, p.y)) { if (writing.over(p.x, p.y) || onMat(p.x, p.y)) putBack(); else rest(); said.textContent = 'The bucket is put down.'; return; }
    if (!k) filling = { x: p.x, y: p.y };
  }
  function tipOut(p: { x: number; y: number; s: number }) {
    spill = { x: clamp(p.x + 34 * p.s, 0, width), y: Math.max(p.y, ground.top) + 4, left: water };
    // Into a trench it runs along it and stands there for a while
    const fills = !still.matches && sand.flood(spill.x, spill.y, 60 * p.s, 1500 * ground.unit ** 2);
    if (turtle && turtle.at !== 'sea' && turtle.at !== 'castle' && !turtle.chore && Math.hypot(turtle.x - spill.x, (turtle.y - spill.y) / TILT) < 70 * p.s) { turtle.asleep = false; talk('Ahh, a shower!'); }
    said.textContent = fills ? 'The trench fills with water.' : 'The water makes the sand wet.';
  }
  function letGo() {
    if (!hand) return;
    const h = hand;
    if (pen) { mark(pen.midX, pen.midY, pen.x, pen.y); pen = null; }
    hand = null;
    front.style.cursor = 'grab';
    const struck = h.what === 'spade' && h.moved && castleAt(h.x, h.y);
    if (struck) knock(struck);
    if (h.what === 'ball') {
      // Thrown, it flies the way the hand was going. Clicked, it bounces.
      if (h.moved) {
        const speed = Math.hypot(ball.vx, ball.vy), k = clock - h.since > 0.12 ? 0 : Math.min(1, 1100 / (speed || 1));
        ball.vx *= k; ball.vy *= k * 0.8; ball.up = FLOAT() * 1.3; ball.rise = Math.min(300, speed * k * 0.3);
        if (k && speed > 200) boing();
      } else { ball.vx = (Math.random() - 0.5) * 130; ball.vy = 0; ball.rise = 330; ball.moved = true; boing(); }
      said.textContent = 'The beach ball bounces.'; refresh(); return;
    }
    if (h.what === 'turtle') { if (h.moved) release(turtle!.x, turtle!.y); else greet(); refresh(); return; }
    // Another tool lies there: the hand takes that one, and this one goes back
    if (h.press && !h.moved && h.over) { putBack(); inHand = h.over; laid = kept[h.over]; touched.add(h.over); said.textContent = `The ${h.over} is in your hand.`; refresh(); return; }
    if (h.bit) {
      if (h.specs && !h.moved) { const at = clearSand(turtle!.x + 34 * ground.unit, Math.max(turtle!.y, ground.top)); Object.assign(h.bit, { u: at.x / width, v: upTo(at.y), up: 22 * ground.unit }); say('Okay, no glasses.'); chirp(); }
      if (!h.moved) { refresh(); return; }
      // Given to the turtle, the sunglasses go on, and it says thank you for anything else
      const gift = turtle && (turtleAt(h.x, h.y) || turtleAt(h.x, h.y - FLOAT()));
      if (gift && turtle!.at !== 'bucket') turtle!.asleep = false;
      if (gift && h.bit.kind === 'glasses' && !wears) { wear(h.bit); refresh(); return; }
      setDown(h.bit, h.x, h.y);
      if (gift && !h.bit.on && bits.includes(h.bit) && !turtle!.chore) { visited.set(h.bit, Infinity); talk(h.bit.kind === 'coconut' ? 'A coconut! My favourite.' : h.bit.kind === 'starfish' ? 'A new friend!' : 'For me? Thank you!'); chirp(); }
    }
    else if (h.what === 'mat' && h.moved) {
      // It flattens whatever it is laid over
      const p = place(ground, kept.mat.u, kept.mat.v);
      p.s *= MAT;
      for (const k of kept.castles) if (onMat(k.u * width, place(ground, 0, k.v).y)) knock(k);
      for (const k of [-0.7, 0, 0.7]) { sand.press(p.x + k * 74 * p.s, p.y, 42 * p.s); rub(p.x + k * 74 * p.s, p.y, 42 * p.s); }
      puff(p.x, p.y + 16 * p.s, 20, 70);
    } else if (h.what === 'umbrella' && !h.moved) shook = clock;
    else if (h.what === 'umbrella' && h.moved && onSand(place(ground, 0, kept.umbrella.v).y)) {
      // Planted again, with the sand pushed up round its foot
      const p = place(ground, kept.umbrella.u, kept.umbrella.v);
      sand.pour(p.x, p.y + 2, 24 * p.s, enough() * 0.07);
      puff(p.x, p.y, 26, 80);
    } else if (h.what === 'bucket' && h.press) useBucket(h);
    else if (h.what === 'bucket' && !h.moved && caught.length) pourOut();
    else if (h.what === 'bucket' && h.moved && water > 0) {
      // Let go over the sand it tips its water out. In the sea it comes back to the edge, still full.
      const p = place(ground, kept.bucket.u, kept.bucket.v);
      if (p.y < (SHORE + 0.045) * height) kept.bucket = spot(p.x, ground.top);
      else {
        kept.bucket = spot(p.x, p.y);
        tipOut(p);
        if (!gathered) pourOut();
      }
    } else if (h.what === 'bucket' && h.moved) {
      kept.bucket = spot(kept.bucket.u * width, place(ground, 0, kept.bucket.v).y);
      // A full bucket turned over leaves a castle, or adds to the one below it. With less in it, it just stands there.
      const p = place(ground, kept.bucket.u, kept.bucket.v), under = underBucket();
      const made = !under && full >= 0.95 ? found(p.x, p.y) : undefined, k = under ?? made;
      if (made) full = 0;
      if (!k && caught.length) { if (!gathered) pourOut(); refresh(); return; } // let go, it pours, unless it has only just scooped them up
      if (!k) { if (full < 0.95) said.textContent = full > 0.04 ? 'The bucket has some sand in it. Fill it up to make a castle.' : 'The bucket is empty.'; refresh(); return; }
      if (k.stage >= TALLEST) said.textContent = 'This castle is finished.';
      else if (full > 0.04) { feed(k, full * enough()); full = 0; }
      const at = place(ground, k.u, k.v), gap = castleWidth(k, at.s) * 0.5 + 36 * at.s;
      kept.bucket = offWords(at.x + (at.x + gap > width - 24 ? -gap : gap), at.y + 12 * at.s, 'bucket');
      pourOut();
    }
    const toy = CARRIED.find((t) => t === h.what);
    if (toy && toy !== 'bucket' && (h.press || !h.moved)) {
      // A click takes it up, and another puts it down. Dragged from where it lay, it works, and is put down where it is let go.
      const does = { stick: 'write', spade: 'dig', rake: 'rake', trowel: 'smooth the sand' }[toy as string];
      inHand = h.press === h.moved ? toy : null;
      if (!inHand) kept[toy] = offWords(h.x, h.y, toy);
      said.textContent = !inHand ? `The ${toy} is put down.` : h.press ? '' : `The ${toy} is in your hand. Press and drag to ${does}, or tap to put it down.`;
    } else if (toy === 'bucket' && !h.press && !h.moved && !tipping) inHand = 'bucket';
    else if (toy === 'stick') inHand = toy; // it stays in the hand, ready for the next stroke
    else if (toy && h.moved && !h.press && !inHand) { const p = place(ground, kept[toy].u, kept[toy].v); if (toy !== 'bucket' || onSand(p.y)) kept[toy] = offWords(p.x, p.y, toy); }
    if (inHand === 'bucket' && !h.press && !h.moved) { touched.add('bucket'); said.textContent = 'The bucket is in your hand. Tap the sand to fill it.'; }
    if (h.what === 'sea') front.style.cursor = 'default';
    refresh();
  }
  front.addEventListener('pointerup', letGo);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && inHand && !hand && !filling) { putBack(); refresh(); } });
  front.addEventListener('pointercancel', () => { if (hand?.what === 'turtle' && hand.moved) release(turtle!.x, turtle!.y); if (hand?.bit) setDown(hand.bit, hand.x, Math.max(hand.y, ground.top)); hand = pen = null; refresh(); });
  // A finger on the sand plays with it, and anywhere else still scrolls the page
  front.addEventListener('touchstart', (e) => {
    const { x, y } = where(e.touches[0]!), kind = what(x, y);
    if (kind && kind !== 'sea' && e.touches.length === 1) e.preventDefault();
  }, { passive: false });

  // For the keyboard: these two only show when they have focus
  root.querySelector('[data-do="castle"]')!.addEventListener('click', () => {
    const last = kept.castles.at(-1);
    if (!last || !raise(last)) found(width * (0.6 + Math.random() * 0.35), ground.top + (0.1 + Math.random() * 0.8) * (ground.bottom - ground.top));
  });
  root.querySelector('[data-do="tide"]')!.addEventListener('click', callTide);

  new ResizeObserver(() => { measure(); if (last) draw(); else refresh(); }).observe(root);
  new MutationObserver(refresh).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  still.addEventListener('change', () => { last = performance.now(); requestAnimationFrame(frame); });
  measure();
  document.fonts.ready.then(() => { measure(); begin(); refresh(); });
  for (const type of ['pointerenter', 'pointerleave', 'focus', 'blur']) button.addEventListener(type, refresh);
  for (const type of ['pointerenter', 'focus']) button.addEventListener(type, () => { nudged = clock; });
  map.addEventListener('close', refresh);
  guide.addEventListener('click', () => { if (tour) { endTour(); speech = null; } else startTour(); refresh(); });
  onPictures(refresh);
  last = performance.now();
  requestAnimationFrame(frame);
}
