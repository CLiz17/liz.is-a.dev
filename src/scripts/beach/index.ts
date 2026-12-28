import { drawHorizon, gull, palm, setWarmth } from './horizon';
import { drawBit, drawPrint, drawStick, drawTrowel, drawTurtle, drawWriting, REACH, TILT, TINTS, type BitKind } from './bits';
import { createScene, type Drop } from './scene';
import { createSand, type Sand } from './sand';
import { drawConstellations } from './sky';
import { createWriting } from './writing';
import { createShade, drawPlant, type Plant } from './plants';
import { castleHeight, castleWidth, createPainter, KINDS, place, TALLEST, type Castle, type Ground } from './castle';

// Where the sea and the sand begin, as fractions of the height. The writing's place in index.astro follows these.
let HORIZON = 0.38, SHORE = 0.52, DRY = SHORE + 0.05;
const MOST = 24, isPhone = () => innerWidth < 640;

/** Sand needed for a castle to rise, before allowing for the size of the screen. */
const ENOUGH = 5200;
/** Seconds a castle takes to fall down when the spade hits it. */
const FALL = 0.45;
/** Seconds a wave takes to run up the beach, and to drain back. */
const IN = 2.8, OUT = 5.4;
/** How large the mat is, next to the other toys. */
const MAT = 1.5;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k: number) => k * k * (3 - 2 * k);
const settle = (k: number) => (k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2); // overshoots a little

type Spot = { u: number; v: number };
type Toy = 'bucket' | 'spade' | 'umbrella' | 'rake' | 'mat' | 'trowel' | 'stick';
const TOYS: Toy[] = ['mat', 'bucket', 'spade', 'rake', 'trowel', 'stick', 'umbrella'];
/** A small thing to pick up. It lies on the sand, or is pressed into a castle: `dx` to the side and `dy` up, for a scale of 1, falling to `rest`. `placed` until it has landed, `at` when it did. */
interface Bit { kind: BitKind; u: number; v: number; up: number; fall: number; on: Castle | null; dx: number; dy: number; tint: number; size: number; rest: number; placed: boolean; at: number; go: [number, number] }
type Things = Record<Toy, Spot> & { castles: Castle[] };
interface Grain { x: number; y: number; up: number; vx: number; vy: number; rise: number; size: number; tone: number }

/** How the beach looks at the start of every visit. */
function tidy(): Things {
  return isPhone()
    ? { castles: [{ u: 0.82, v: 0.92, stage: 1, kind: 'keep' }], bucket: { u: 0.11, v: 0.92 }, spade: { u: 0.265, v: 0.91 }, rake: { u: 0.405, v: 0.915 }, trowel: { u: 0.57, v: 0.9 }, umbrella: { u: 0.8, v: 0.06 }, mat: { u: 0.81, v: 0.14 }, stick: { u: 0.82, v: 0.62 } }
    : { castles: [{ u: 0.62, v: 0.36, stage: 2, kind: 'keep' }], bucket: { u: 0.54, v: 0.78 }, spade: { u: 0.605, v: 0.8 }, rake: { u: 0.67, v: 0.8 }, trowel: { u: 0.74, v: 0.795 }, umbrella: { u: 0.885, v: 0.24 }, mat: { u: 0.8, v: 0.4 }, stick: { u: 0.82, v: 0.795 } };
}
const LOOSE: { phone: [BitKind, number, number][]; wide: [BitKind, number, number][] } = {
  phone: [['starfish', 0.74, 0.42], ['scallop', 0.83, 0.46]],
  wide: [['starfish', 0.72, 0.06], ['scallop', 0.745, 0.1]],
};
/** What grows here, kept to the edges so it leaves the words and the toys alone. */
const PLANTS: { phone: Plant[]; wide: Plant[] } = {
  phone: [{ kind: 'grass', u: 0.975, v: 0.3, size: 0.95, seed: 4, flip: true }, { kind: 'vine', u: -0.02, v: 0.73, size: 0.85, seed: 2, flip: true }, { kind: 'grass', u: 0.03, v: 0.705, size: 0.8, seed: 21 }],
  wide: [{ kind: 'grass', u: 0.975, v: 0.09, size: 1.1, seed: 4, flip: true }, { kind: 'grass', u: 0.95, v: 0.14, size: 0.8, seed: 33, flip: true }, { kind: 'vine', u: 1.005, v: 0.96, size: 1.25, seed: 2 }, { kind: 'grass', u: 0.965, v: 0.99, size: 0.95, seed: 12, flip: true }, { kind: 'grass', u: 0.022, v: 0.5, size: 1.05, seed: 21 }, { kind: 'vine', u: -0.004, v: 0.93, size: 1.1, seed: 5, flip: true }],
};
/** The tools that a mouse picks up with one click, uses while pressed, and puts down with another. A finger just drags them. */
const CARRIED: Toy[] = ['stick', 'spade', 'rake', 'trowel', 'bucket'];
/** The bucket is held by its handle, this far above its foot. */
const GRIP = 26;
/** Where things sit in the bucket, from the first one in: to the side, down from the rim, and how they lean. */
const NEST = [[-6, 3, -0.3], [7, 3.4, 0.35], [0.5, 1, 0.1], [-10, -0.5, -0.5], [10, -0.5, 0.5], [-3.5, -4.5, -0.15], [5, -5, 0.25], [0.5, -9, 0]] as const;
const NAMES: Partial<Record<BitKind, string>> = { scallop: 'a shell', conch: 'a shell', starfish: 'a starfish' };
/** One step of the turtle's track. `a` is the way it points. */
interface Print { u: number; v: number; a: number; at: number }

export function startBeach(root: HTMLElement) {
  const [back, front] = root.querySelectorAll('canvas') as unknown as [HTMLCanvasElement, HTMLCanvasElement];
  const said = root.querySelector('[data-said]')!;
  const c = front.getContext('2d')!, paintScene = createScene(back), painter = createPainter(c), shade = createShade();
  // A castle drawn alone and out of view, to find where it is solid
  const model = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  model.canvas.width = 260; model.canvas.height = 220;
  const sculptor = createPainter(model);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  /** How far into the night each part of the day is, 0 to 1. In the evening the sun rests on the edge of the sea. */
  const hour = () => ({ light: 0, evening: 0.3 }[document.documentElement.dataset.theme!] ?? 1);

  const kept = tidy(), writing = createWriting(root.parentElement!.querySelector<HTMLElement>('[data-writing]')!);
  let width = 0, height = 0, scale = 1, ground: Ground, sand: Sand;
  let clock = 8, last = 0, night = hour(), tideAt = -1, high = 0, soak = 0, ebb = 0, left = 0, slow = 0, queued = false;
  let full = 0, tip = 0, built = 0; // sand in the bucket (0 to 1), how far it tips over, and castles built so far
  let water = 0, spill: { x: number; y: number; left: number } | null = null, sway = 0; // water in the bucket, water being poured out, and how the umbrella leans
  const touched = new Set<Toy>(); // toys the visitor has moved stay exactly where they were put
  let caught: Bit[] = [], gathered = false, tipping: { next: number; n: number } | null = null; // what is in the bucket, whether this drag picked any of it up, and the bucket pouring it out
  let bits: Bit[] = [], scattered = false, shaken = [-9, -9]; // small things to pick up, whether any has been moved, and when each palm was last tapped
  let dug = 0, luck = 0.15, finds: Bit[] = []; // sand dug, how much more until something turns up, and what has
  let prints: Print[] = [], turtle: { x: number; y: number; a: number; turn: number; stride: number; toX: number; toY: number; rest: number; mark: number } | null = null;
  let ink: { u: number; v: number; toU: number; toV: number; wet: boolean; seed: number }[] = []; // what the stick has written
  // A gust of wind now and then, felt by the palms and then the umbrella, and a gull or two passing
  let gust = { at: -99, long: 5, palms: 0, shade: 0 }, nextGust = clock + 5, shook = -9;
  let flock: { at: number; dir: number; y: number; birds: { back: number; up: number; size: number; seed: number }[] } | null = null, nextFlock = clock + 7;
  let filling: { x: number; y: number } | null = null, learned = false; // where the bucket is scooping by itself, and whether the visitor has made a castle with it
  let inHand: Toy | null = null, laid: Spot = kept.stick; // the tool that has been taken up, and where it lay before
  let inkAt = -1, gentle = false, smooths = false, reach = 1; // when the stick last wrote, and whether this wave spares the castles and toys, whether it evens out the sand, and how far it comes
  let drops: Drop[] = [], grains: Grain[] = [];
  const born = new WeakMap<Castle, number[]>(), sinking = new WeakMap<object, number>(), store = new WeakMap<Castle, number>(), falling = new WeakMap<Castle, number>();

  type Hold = 'sand' | 'sea' | 'bit' | 'palm' | Toy;
  let hand: { what: Hold; x: number; y: number; fromX: number; fromY: number; vx: number; at: number; since: number; moved: boolean; offX: number; offY: number; bit: Bit | null; touch: Castle | null; hit: number; press: boolean; carry: boolean; grab: number; riders: Bit[] } | null = null;

  const enough = () => ENOUGH * ground.unit ** 2;

  // How far the water has come up the beach: in, hold, and out again
  const tideNow = () => {
    if (tideAt < 0) return 0;
    const k = clock - tideAt;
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
    ground = { width, top: DRY * height + 26, bottom: height - 26, unit: Math.min(clamp(width / 1050, 0.7, 1.3), Math.max(height / 780, 0.45)) };
    // Whatever has not been played with goes back to its place for this size of window
    const start = tidy();
    for (const toy of TOYS) if (!touched.has(toy)) { kept[toy] = start[toy]; kept[toy] = clearOf(toy) ?? kept[toy]; }
    if (!touched.size && !built && kept.castles.length === 1) kept.castles = start.castles;
    if (!scattered) bits = startBits();
    if (before === `${width} ${height}`) return;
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
    return [...LOOSE[isPhone() ? 'phone' : 'wide'].map((b) => newBit(...b)), newBit('coconut', (x + 30 * s) / width, foot), newBit('coconut', (x + 45 * s) / width, foot + 0.012), newBit('glasses', kept.mat.u + (30 * place(ground, 0, kept.mat.v).s) / width, kept.mat.v + 0.01)];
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
    let tint = Math.floor(Math.random() * TINTS[kind].length);
    if (last?.kind === kind && last.tint === tint) tint = (tint + 1) % TINTS[kind].length;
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
    return { left: 16, right: Math.max(0.27 * width, 130), top: Math.min(top, y - 6), bottom: y + 2 };
  }
  /** Whether the sand here is wet: along the edge of the sea, and for a while where a wave has been. */
  const wetAt = (y: number) => y < (SHORE + Math.max(0.054, soak > 0.4 ? high * (1.12 - SHORE) : 0)) * height;
  const mark = (x: number, y: number, toX: number, toY: number) => ink.push({ u: x / width, v: upTo(y), toU: toX / width, toV: upTo(toY), wet: wetAt(toY), seed: Math.random() * 999 });
  /** Whether a wave has come up over this part of the sand. */
  const afloat = (y: number) => tideAt >= 0 && y < (SHORE + 0.02 + tideNow() * (1.12 - SHORE)) * height;
  /** It ambles from place to place, with a rest at each. */
  function amble(dt: number) {
    const h = home(), t = (turtle ??= { x: h.left + (h.right - h.left) * 0.8, y: h.top + (h.bottom - h.top) * 0.6, a: Math.PI, turn: 0, stride: 0, toX: 0, toY: 0, rest: clock + 1.5, mark: 0 });
    t.x = clamp(t.x, h.left, h.right); t.y = clamp(t.y, h.top, h.bottom);
    if (clock < t.rest) return;
    if (!t.toX) {
      // Never to rest behind a trunk or among the coconuts, where it would be hidden
      const s = ground.unit, trunks = palms().map((p) => p.x), last = trunks[1]!;
      do t.toX = h.left + Math.random() * (h.right - h.left); while (Math.abs(t.toX - trunks[0]!) < 20 * s || (t.toX > last - 22 * s && t.toX < last + 56 * s));
      t.toY = h.top + Math.random() * (h.bottom - h.top);
    }
    const dx = clamp(t.toX, h.left, h.right) - t.x, dy = clamp(t.toY, h.top, h.bottom) - t.y;
    const far = Math.hypot(dx, dy / TILT);
    if (far < 8 * ground.unit) { t.toX = 0; t.turn = 0; t.rest = clock + 2 + Math.random() * 4; return; }
    // It walks the way it faces, and steers round in an arc. To go back it turns towards us, stepping as it goes.
    const want = Math.atan2(dy / TILT, dx), off = Math.atan2(Math.sin(want - t.a), Math.cos(want - t.a));
    const way = Math.abs(off) > 2.2 ? (Math.cos(t.a) >= 0 ? 1 : -1) : clamp(off * 1.6, -1, 1);
    t.turn += (way * 0.9 - t.turn) * (1 - Math.exp(-dt * 4));
    t.a += t.turn * dt; t.stride += dt * 3.4;
    const go = 15 * ground.unit * dt * (0.25 + 0.75 * Math.abs(Math.sin(t.stride))) * (Math.abs(off) > 0.5 ? 0.4 : 1);
    t.x += Math.cos(t.a) * go; t.y += Math.sin(t.a) * go * TILT;
    if (clock > t.mark && !afloat(t.y)) { t.mark = clock + 0.7; prints.push({ u: t.x / width, v: upTo(t.y), a: t.a, at: clock }); }
  }

  /** A few quiet words under the bucket, until the first castle is made. Never over the page's own words. */
  function hint(x: number, y: number, words: string) {
    const a = writing.area, phone = isPhone();
    c.font = '600 13px "Nunito Variable", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top';
    const half = c.measureText(words).width / 2, at = phone ? width / 2 : clamp(x, half + 10, width - half - 10), top = phone ? height - 48 : Math.min(y, height - 44); // on a phone there is only room above the last line
    if (at - half < a.right && at + half > a.left && top + 16 > a.top && top < a.bottom) return;
    c.fillStyle = night > 0.5 ? '#fff' : '#2b1f18'; c.fillText(words, at, top);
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
      width, height, scale, time: clock, night, horizon: HORIZON, shore: SHORE, tide, high, soak, ebb, left,
      sun: [phone ? 0.84 : 0.78, sunY], drops, sand,
    });
    c.clearRect(0, 0, width, height);
    drawConstellations(c, width, HORIZON * height, phone, night, clock);
    drawHorizon(c, width, HORIZON * height, clamp(ground.unit, 0.6, 1.2), night, clock);
    painter.setLight(night, clock);
    drawFlock();
    // What stands on the sand is behind the words, and what is in the hand or the air is in front
    const things = kept.castles.map((k) => {
      const { x, y, s } = place(ground, k.u, k.v);
      const whole = () => painter.castle(k, x, y, s, {
        grow: (stage) => (still.matches ? 1 : settle(clamp((clock - (born.get(k)?.[stage] ?? -9)) / 0.55))),
        sink: ease(clamp(Math.max((clock - (sinking.get(k) ?? Infinity)) / 1.1, (clock - (falling.get(k) ?? Infinity)) / FALL))),
      });
      return { y, draw: k.worn ? () => painter.worn(x, y, castleHeight(k, s) * 0.55, castleWidth(k, s), whole) : whole };
    }), held: typeof things = [];
    palms().forEach(({ x, y, s, h, lean }, i) => things.push({ y, draw: () => { painter.shadow(x - h * 0.13, y + 3 * s, h * 0.17, 7 * s, 0.32); palm(c, x, y + 2 * s, h, lean, night, clock, still.matches ? 0 : clamp(1 - (clock - shaken[i]!) / 0.7), wind(i ? 0.2 : 0) * gust.palms); } }));
    if (ink.length) drawWriting(c, ink.map((l) => ({ x: l.u * width, y: down(l.v), toX: l.toU * width, toY: down(l.toV), wet: l.wet, seed: l.seed })), clamp(ground.unit, 0.75, 1.2), night);
    for (const p of prints) {
      const at = place(ground, p.u, p.v), age = clock - p.at, k = clamp((9 - age) / 5);
      if (!still.matches) c.globalAlpha = 0.8 * k * clamp(age / 0.12);
      drawPrint(c, at.x, at.y, at.s, p.a, night);
      c.globalAlpha = 1;
    }
    const words = writing.area;
    for (const p of PLANTS[phone ? 'phone' : 'wide']) {
      const { x, y, s } = place(ground, p.u, p.v), long = (p.kind === 'vine' ? 122 : 30) * s * p.size, from = p.kind === 'grass' ? x - long : p.flip ? x : x - long, to = p.kind === 'grass' ? x + long : p.flip ? x + long : x;
      if (to > words.left - 4 && from < words.right + 4 && y > words.top - 6 && y - (p.kind === 'grass' ? 56 : 24) * s * p.size < words.bottom + 6) continue; // never over the words
      const grow = () => { if (p.kind === 'grass') painter.shadow(x - 14 * s, y + 2 * s, 30 * s * p.size, 5 * s, 0.3); drawPlant(c, p, x, y, s, night, clock, wind(0.6) * gust.palms); if (p.kind === 'grass') painter.bed(x, y + 1 * s, 15 * s * p.size, 5 * s); };
      if (p.kind === 'vine') grow(); else things.push({ y, draw: grow });
    }
    if (turtle) {
      const { x, y, a, stride } = turtle, s = place(ground, 0, 0).s * 1.15, long = 17 * Math.hypot(Math.cos(a), 0.62 * Math.sin(a));
      things.push({ y, draw: () => {
        if (!afloat(y)) { painter.shadow(x - 2 * s, y + 0.5 * s, long * s, 6 * s, 0.32); drawTurtle(c, x, y, s, a, stride, night); return; }
        // In the wave it swims, with its flippers under the water
        c.save(); c.beginPath(); c.rect(x - 40 * s, y - 40 * s, 80 * s, 39 * s); c.clip(); drawTurtle(c, x, y, s, a, stride, night); c.restore();
      } });
    }
    const ratio = front.width / width;
    const showBit = (b: Bit, rise = 0) => {
      const { x, y, up, s } = bitPlace(b), laidOn = !b.on && !hand?.riders.includes(b) && !onMat(x, y), flat = rise || (!b.on && !laidOn);
      // It eases into place as it is pressed in
      const k = still.matches ? 1 : clamp((clock - b.at) / 0.22), size = s * (1 + 0.1 * (1 - ease(k))), wide = REACH[b.kind][0] * s, resting = up < 8 * s;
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
      things.push({ y: bitPlace(b).y + (b.on ? 0.5 : 0), draw: () => showBit(b) });
    }
    for (const toy of TOYS) {
      const { x, y, s } = place(ground, kept[toy].u, kept[toy].v), up = hand?.what === toy || inHand === toy, busy = !!hand?.moved && !hand.carry, hover = up && !busy ? 9 * s : 0;
      const size = s * 1.15;
      if (toy === 'mat' && !up) { painter.mat(x, y, s * MAT, false); continue; }
      if (toy === 'umbrella' && onSand(y)) painter.shadeOf(x, y, s);
      (up ? held : things).push({ y, draw: () => {
        if (toy === 'stick') {
          painter.shadow(x - (up ? 2 : 4) * s, y + (up ? 1 : 5) * s, (up ? 6 : 32) * s, 3 * s, 0.3);
          drawStick(c, x, y - hover + (up && busy ? 1.5 * s : 0), s, night, up);
          if (up && busy && onSand(y) && !wetAt(y)) painter.bed(x, y + 3 * s, 7 * s, 3.4 * s); // its tip is in the sand
        }
        else if (toy === 'trowel') { painter.shadow(x - 6 * s, y + (up ? 7 : 5) * s, 34 * s, 7 * s, up ? 0.24 : 0.34); drawTrowel(c, x, y - (up ? hover + 1 * s : 0), s, night); }
        else if (toy === 'rake') painter.rake(x, y, s, up, hover);
        else if (toy === 'umbrella') {
          // Wind tugs at it, and a tap sets it shaking
          const blow = up ? 0 : wind(0.9) * gust.shade, k = clock - shook, shake = k < 2.4 && !still.matches ? Math.exp(-k * 2.2) : 0;
          painter.umbrella(x, y, s, sway + blow * (0.075 + 0.03 * Math.sin(clock * 5.2)) + shake * 0.075 * Math.sin(k * 13), up || !onSand(y), Math.min(1, blow + shake * 0.7));
        }
        else if (toy === 'mat') { painter.mat(x, y - 14 * s, s * MAT, true); if (hand?.moved) for (const b of hand.riders) showBit(b, 14 * s); }
        else if (toy === 'spade') painter.spade(x, y, size, up, hover);
        else {
          // Until it is first touched, it gives a small hop now and then
          const beat = (clock % 7) / 0.5, hop = !touched.has('bucket') && !up && !still.matches && beat < 1 ? Math.sin(beat * Math.PI) * 9 * s : 0;
          painter.bucket(x, y, size, full, hop ? hop : filling ? 5 * s : spill || tipping || (up && busy) || hand?.what === 'bucket' ? 26 * s : up ? 32 * s : 0, tip, up && !!underBucket(), water, caught.length ? (r) => {
          caught.map((b, i) => ({ b, at: NEST[i]! })).sort((a, b) => a.at[1] === b.at[1] ? 0 : a.at[1] - b.at[1]).forEach(({ b, at }) => {
            const k = still.matches ? 0 : 1 - clamp((clock - b.at) / 0.2);
            drawBit(c, b.kind, at[0] * r, (at[1] - 26 * k * k) * r, (r / 1.15) * Math.min(b.size, 1.1), night, b.tint, at[2]);
          });
        } : undefined);
          if (inHand === 'bucket' && !learned && !filling && !spill && !tipping && !(hand && hand.moved)) hint(x, y + 22 * s, water ? 'Tap to pour' : full >= 0.95 ? 'Tap to make a castle' : caught.length ? 'Tap to pour out' : 'Tap the sand to fill');
        }
      } });
    }
    // Shade from tall palms that stand just out of view on the right. It falls across the mat too.
    { const at = place(ground, phone ? 0.93 : 0.9, phone ? 0.76 : 0.68); shade(c, at.x, at.y, clamp(ground.unit, 0.5, 1.3) * (phone ? 1.15 : 1.5), night, clock, wind(0.5) * gust.palms); }
    if (hand?.bit) {
      const h = hand, b = hand.bit, s = place(ground, 0, clamp((h.y - ground.top) / (ground.bottom - ground.top))).s * b.size, k = lifted(), rise = FLOAT() * k;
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
    if (dusk > 0.02) { c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 1; c.fillStyle = `rgb(255 116 62 / ${0.17 * dusk})`; c.fillRect(0, 0, width, height); c.restore(); }
    writing.draw(c, night);
    setWarmth(0.17 * dusk); for (const t of held) t.draw(); setWarmth(0); // the same warm light on what is held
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

  const spot = (x: number, y: number, least = 0) => ({ u: clamp(x / width, 0.03, 0.97), v: clamp((y - ground.top) / (ground.bottom - ground.top), least) });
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
      if (tip > 0.6 || still.matches) { pourWater(spill.x, spill.y, part, 1 - spill.left); spill.left -= part; water = Math.max(0, spill.left); }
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
    weather();
    // A while after the last line, a small wave comes for the writing
    if (inkAt >= 0 && tideAt < 0 && !hand && clock - inkAt > 9) {
      const low = ink.length ? Math.max(...ink.map((l) => down(Math.max(l.v, l.toV)))) : 0;
      inkAt = -1;
      if (low) { gentle = true; smooths = false; reach = clamp((low / height + 0.02 - SHORE) / (1.12 - SHORE), 0.1, 1); tideAt = clock; said.textContent = 'A wave washes the writing away.'; }
    }

    kept.castles = kept.castles.filter((k) => clock - (falling.get(k) ?? Infinity) < FALL);
    const tide = tideNow();
    // The sand a wave has covered dries slowly, and the foam it lets go of lasts a few seconds
    const back = tideAt >= 0 && clock - tideAt > IN;
    if (tide <= 0 && soak <= 0) high = 0;
    high = Math.max(high, tide);
    soak = tide > 0 && !back ? Math.max(soak, tide / high) : Math.max(0, soak - dt / 17);
    left = back && ebb === 0 ? 1 : Math.max(0, left - dt / (tide > 0 && !back ? 0.5 : 7));
    ebb = clamp(ebb + (back ? dt / 1.1 : -dt / 1.5));
    // The sea keeps its own edge smooth
    sand.wash((SHORE + 0.03 + (gentle && !smooths ? 0 : tide) * (1.12 - SHORE)) * height, 1 - Math.exp(-dt * (tide > 0 && (!gentle || smooths) ? 5 : 0.8)));
    if (tideAt < 0) return;
    const line = (SHORE + 0.02 + tide * (1.12 - SHORE)) * height;
    prints = prints.filter((p) => down(p.v) > line);
    if (gentle) { ink = ink.filter((l) => down(Math.min(l.v, l.toV)) > line); if (clock - tideAt > IN + 0.3 + OUT) { tideAt = -1; gentle = false; } return; }
    for (const k of kept.castles) if (!sinking.has(k) && place(ground, k.u, k.v).y < line) sinking.set(k, clock);
    kept.castles = kept.castles.filter((k) => clock - (sinking.get(k) ?? Infinity) < 1.1);
    bits = bits.filter((b) => bitPlace(b).y >= line);
    // The sea goes out and leaves everything where it was at first
    if (clock - tideAt > IN + 0.3 + OUT) { tideAt = -1; bits = startBits(); scattered = false; }
  }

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
    gentle = smooths = true; inkAt = -1; tideAt = clock;
    reach = clamp((low / height + 0.02 - SHORE) / (1.12 - SHORE), 0.72, 1);
    said.textContent = 'A wave runs up the beach and smooths the sand.';
  }
  function callTide() {
    if (tideAt >= 0) return;
    putBack(); full = water = 0; spill = tipping = filling = null; caught = []; prints = []; ink = []; inkAt = -1; gentle = false;
    said.textContent = 'The tide comes in and clears the beach.';
    if (still.matches) { kept.castles = []; bits = startBits(); scattered = false; sand.wash(height, 1); refresh(); } else tideAt = clock;
  }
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
  const what = (x: number, y: number): Hold | null => { if (bitAt(x, y)) return 'bit'; const toy = toyAt(x, y); return (toy !== 'umbrella' ? toy : null) ?? toy ?? (onMat(x, y) && !castleAt(x, y) ? 'mat' : null) ?? (palmAt(x, y) >= 0 && !castleAt(x, y) ? 'palm' : null) ?? (onSand(y) || castleAt(x, y) ? 'sand' : inSea(y) ? 'sea' : null); };

  function dent(x: number, y: number) {
    const s = ground.unit, got = sand.dig(x, sand.under(x, y), 13 * s, -8);
    for (let i = 0; i < 6; i++) sand.pour(x + Math.cos(i * 1.05) * 17 * s, y + Math.sin(i * 1.05) * 11 * s, 9 * s, got / 6);
  }
  /** The tool in the hand goes back to where it lay. */
  function putBack() { if (inHand) kept[inHand] = laid; inHand = null; }
  front.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (tideAt >= 0 && !gentle) || hand) return;
    const { x, y } = where(e);
    let kind = what(x, y);
    // With the bucket in the hand, a tap on a shell collects it
    if (inHand === 'bucket' && kind === 'bit') { collect(bitAt(x, y)!); refresh(); return; }
    const press = !!inHand && (kind === 'sand' || (inHand === 'bucket' && kind === 'sea'));
    if (press) { kind = inHand!; kept[inHand!] = spot(x, y + (inHand === 'bucket' ? GRIP : 0), -1); }
    else if (inHand && kind && kind !== 'sea' && kind !== 'palm') putBack(); // the hand takes something else
    else if (CARRIED.includes(kind as Toy)) laid = kept[kind as Toy];
    const carry = !press && CARRIED.includes(kind as Toy) && (kind === 'stick' || e.pointerType === 'mouse');
    let offX = 0, offY = 0, bit: Bit | null = null;
    if (!kind || (kind === 'bucket' && (spill || tipping || filling))) return;
    gathered = false;
    if (kind === 'palm') { shakePalm(palmAt(x, y)); refresh(); return; }
    if (kind === 'bit') {
      bit = bitAt(x, y)!;
      const p = bitPlace(bit);
      offX = p.x - x; offY = p.y - p.up - y;
      scattered = true;
    }
    if (kind === 'umbrella' || kind === 'mat') { const p = place(ground, kept[kind].u, kept[kind].v); offX = p.x - x; offY = p.y - y; }
    if (kind === 'sea') {
      stir(x, y, 1);
      if (e.timeStamp - lastSea < 450) callWave();
      lastSea = e.timeStamp;
    }
    // A press leaves a dent, with a low rim of what it pushed out
    if (kind === 'sand' && !castleAt(x, y) && !writing.over(x, y)) {
      dent(x, y);
    }
    hand = { what: kind, x: x + offX, y: y + offY, fromX: x + offX, fromY: y + offY, vx: 0, at: performance.now(), since: clock, moved: false, offX, offY, bit, touch: null, hit: -9, press, carry, grab: clock, riders: kind === 'mat' ? bits.filter((b) => { const p = bitPlace(b); return !b.on && onMat(p.x, p.y); }) : [] };
    if (kind !== 'sand' && kind !== 'sea' && kind !== 'bit') { const p = place(ground, kept[kind].u, kept[kind].v); hand.touch = castleAt(p.x, p.y) ?? null; }
    front.setPointerCapture(e.pointerId);
    front.style.cursor = kind === 'sea' ? 'default' : 'grabbing';
    refresh();
  });

  front.addEventListener('pointermove', (e) => {
    let { x, y } = where(e);
    const s = ground.unit;
    if (!still.matches && inSea(y) && (!hand || hand.what === 'sea') && Math.hypot(x - stirred.x, (y - stirred.y) * 2) > 34) stir(x, y, 0.55);
    if (filling) return;
    if (!hand && inHand) {
      // Taken up, a tool follows above the sand and does nothing until it is pressed
      kept[inHand] = spot(x, Math.max(y, HORIZON * height) + (inHand === 'bucket' ? GRIP : 0), -2); touched.add(inHand);
      front.style.cursor = 'grabbing';
      refresh();
      return;
    }
    if (!hand) {
      const kind = what(x, y);
      front.style.cursor = kind === 'palm' ? 'pointer' : kind === 'sand' && castleAt(x, y) ? 'default' : kind && kind !== 'sea' ? 'grab' : 'default';
      return;
    }
    // The button came up somewhere the page could not see
    if (e.pointerType === 'mouse' && e.buttons === 0) { letGo(); return; }
    x += hand.offX; y += hand.offY;
    const now = performance.now(), dt = Math.max(0.004, (now - hand.at) / 1000), dx = x - hand.x, dy = y - hand.y, l = Math.hypot(dx, dy) || 1, far = Math.hypot(dx, dy);
    hand.vx += (dx / dt - hand.vx) * 0.35;
    if (!hand.moved && Math.hypot(x - hand.fromX, y - hand.fromY) > (hand.what === 'bucket' || hand.carry ? 14 : 8)) { // a light tap may slip a little
      hand.moved = true;
      if (hand.press && hand.what === 'stick' && onSand(hand.fromY) && !writing.over(hand.fromX, hand.fromY) && !onMat(hand.fromX, hand.fromY)) mark(hand.fromX, hand.fromY, hand.x, hand.y);
      // Pulled out of the ground, the umbrella leaves its hole behind
      if (hand.what === 'umbrella') { const p = place(ground, kept.umbrella.u, kept.umbrella.v); sand.dig(p.x, p.y, 15 * s, -16); sand.pour(p.x + 18 * s, p.y + 4 * s, 13 * s, 420 * s * s); puff(p.x, p.y, 24, 80); }
    }
    const steps = Math.min(40, Math.ceil(far / 5));
    if (!hand.carry) for (let i = 1; i <= steps; i++) {
      const px = hand.x + (dx * i) / steps, py = hand.y + (dy * i) / steps;
      // Knocking into a castle does damage, once each time it is touched.
      // A full bucket may be there to add to it, so it only does harm if it is carried on past.
      if (hand.moved && (['bucket', 'rake', 'trowel', 'umbrella'].includes(hand.what) || hand.press)) {
        const foot = py + (hand.what === 'bucket' ? 26 : 0), it = struckAt(px, foot) ?? null;
        const loaded = hand.what === 'bucket' && full >= 0.95, last = hand.touch;
        const hit = !loaded ? it : last && kept.castles.includes(last) && !falling.has(last) ? last : null;
        if (hit && it !== last && clock - hand.hit > 0.4) { hurt(hit); hand.hit = clock; }
        hand.touch = it;
      }
      if (!onSand(py) || writing.over(px, py) || (hand.what !== 'mat' && onMat(px, py))) continue;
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
        // Five fine lines, side by side across the way it is pulled
        for (let k = -2; k <= 2; k++) sand.dig(px - (dy / (far || 1)) * k * 12 * s, py + (dx / (far || 1)) * k * 9 * s, 5.5 * s, -5);
      } else if (hand.what === 'stick' && hand.moved) {
        mark(px - dx / steps, py - dy / steps, px, py);
        if (ink.length > 4000) ink.shift();
        inkAt = clock;
      } else if (hand.what === 'spade') {
        const hit = hand.moved && struckAt(px, py);
        if (hit) knock(hit);
        const got = sand.dig(px, sand.under(px, py), 13 * s, -10), side = i % 2 ? 1 : -1;
        if (got > 0) sand.pour(px - (dy / l) * side * 22 * s, py + (dx / l) * side * 15 * s, 11 * s, got * 0.8);
        if (hand.moved && !hit && (dug += got) > luck * enough()) unearth(px, py);
      }
    }
    if (hand.what === 'spade' && !hand.carry && far > 3) puff(x, y, 1, 50);
    if (hand.what !== 'sand' && hand.what !== 'sea' && hand.what !== 'bit' && hand.what !== 'palm') touched.add(hand.what);
    if (hand.what === 'spade' || hand.what === 'rake' || hand.what === 'trowel' || hand.what === 'stick') kept[hand.what] = spot(x, y);
    if (hand.what === 'mat') {
      // What lies on the mat goes with it
      const from = kept.mat; kept.mat = spot(x, y);
      for (const b of hand.riders) { b.u += kept.mat.u - from.u; b.v += kept.mat.v - from.v; scattered = true; }
    }
    // The umbrella may stand anywhere, in the shallows and on the words too
    if (hand.what === 'umbrella') kept.umbrella = spot(x, Math.max(y, (HORIZON + 0.05) * height), -2);
    if (hand.what === 'bucket') {
      const by = Math.max(y + 26, (HORIZON + 0.08) * height);
      kept.bucket = spot(x, by, -1);
      // Dipped in the sea it fills with water, and any sand in it washes out
      if (by < (SHORE + 0.045) * height && !water && !hand.carry) { water = 1; full = 0; said.textContent = 'Water in the bucket.'; }
    }
    if (hand.what === 'sand' || hand.what === 'bit') { hand.y = Math.max(y, HORIZON * height + 14); hand.x = x; } else { hand.x = x; hand.y = y; }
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
      full = 0; learned = true; inHand = null;
      const at = place(ground, made.u, made.v), gap = castleWidth(made, at.s) * 0.5 + 36 * at.s;
      kept.bucket = offWords(at.x + (at.x + gap > width - 24 ? -gap : gap), at.y + 12 * at.s, 'bucket');
      pourOut();
      return;
    }
    if (caught.length) { rest(); pourOut(); return; }
    // Empty: dropped, or tapped back where it came from, it is put down
    const old = place(ground, laid.u, laid.v);
    if (h.carry || (Math.abs(p.x - old.x) < 34 * s && Math.abs(p.y - old.y) < 40 * s) || onMat(p.x, p.y) || writing.over(p.x, p.y)) { if (writing.over(p.x, p.y) || onMat(p.x, p.y)) putBack(); else rest(); said.textContent = 'The bucket is put down.'; return; }
    if (!k) filling = { x: p.x, y: p.y };
  }
  function tipOut(p: { x: number; y: number; s: number }) {
    spill = { x: clamp(p.x + 34 * p.s, 0, width), y: Math.max(p.y, ground.top) + 4, left: water };
    // Into a trench it runs along it and stands there for a while
    const fills = !still.matches && sand.flood(spill.x, spill.y, 60 * p.s, 1500 * ground.unit ** 2);
    said.textContent = fills ? 'The trench fills with water.' : 'The water makes the sand wet.';
  }
  function letGo() {
    if (!hand) return;
    const h = hand;
    hand = null;
    front.style.cursor = 'grab';
    const struck = h.what === 'spade' && h.moved && !h.carry && castleAt(h.x, h.y);
    if (struck) knock(struck);
    if (h.bit) { if (h.moved) setDown(h.bit, h.x, h.y); }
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
      if (!writing.over(p.x, p.y)) sand.pour(p.x, p.y + 2, 24 * p.s, enough() * 0.07);
      puff(p.x, p.y, 26, 80);
    } else if (h.what === 'bucket' && (h.press || h.carry)) useBucket(h);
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
    if (toy && toy !== 'bucket' && (h.carry || h.press || !h.moved)) {
      // A tap takes it up, and another puts it down. Dragged from where it lay, it is put down where it is let go.
      const does = { stick: 'write', spade: 'dig', rake: 'rake', trowel: 'smooth the sand' }[toy as string];
      inHand = h.press === h.moved ? toy : null;
      if (!inHand) kept[toy] = offWords(h.x, h.y, toy);
      said.textContent = !inHand ? `The ${toy} is put down.` : h.press ? '' : `The ${toy} is in your hand. Press and drag to ${does}, or tap to put it down.`;
    } else if (toy === 'bucket' && !h.press && !h.carry && !h.moved && !tipping) inHand = 'bucket';
    else if (toy && h.moved && !h.press && !inHand) { const p = place(ground, kept[toy].u, kept[toy].v); if (onSand(p.y)) kept[toy] = offWords(p.x, p.y, toy); }
    if (inHand === 'bucket' && !h.press && !h.moved) { touched.add('bucket'); said.textContent = 'The bucket is in your hand. Tap the sand to fill it.'; }
    if (h.what === 'sea') front.style.cursor = 'default';
    refresh();
  }
  front.addEventListener('pointerup', letGo);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && inHand && !hand && !filling) { putBack(); refresh(); } });
  front.addEventListener('pointercancel', () => { if (hand?.bit) setDown(hand.bit, hand.x, Math.max(hand.y, ground.top)); hand = null; refresh(); });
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
  document.fonts.ready.then(() => { measure(); refresh(); });
  last = performance.now();
  requestAnimationFrame(frame);
}
