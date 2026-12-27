import { drawHorizon } from './horizon';
import { createScene, type Drop } from './scene';
import { createSand, type Sand } from './sand';
import { createWriting } from './writing';
import { castleHeight, castleWidth, createPainter, KINDS, MOULDS, place, TALL, TALLEST, type Castle, type Ground, type Shape } from './castle';

// Where the sea and the sand begin, as fractions of the height. The writing's place in index.astro follows these.
let HORIZON = 0.38, SHORE = 0.52, DRY = SHORE + 0.05;
const MOST = 24, isPhone = () => innerWidth < 640;
/** Sand needed for a castle to rise, before allowing for the size of the screen. */
const ENOUGH = 5200;
/** Seconds a castle takes to fall down when the spade hits it. */
const FALL = 0.45;
/** How large the mat is, next to the other toys. */
const MAT = 1.5;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k: number) => k * k * (3 - 2 * k);
const settle = (k: number) => (k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2); // overshoots a little

type Spot = { u: number; v: number };
type Toy = 'bucket' | 'spade' | 'umbrella' | 'mould' | 'rake' | 'mat';
const TOYS: Toy[] = ['mat', 'bucket', 'spade', 'mould', 'rake', 'umbrella'];
/** A lump of packed sand that keeps its shape. It stands on the sand, or `on` another piece, `up` above the ground. */
interface Piece { kind: Shape; u: number; v: number; up: number; fall: number; on: Piece | null; worn: boolean }
type Things = Record<Toy, Spot> & { castles: Castle[] };
interface Grain { x: number; y: number; up: number; vx: number; vy: number; rise: number; size: number; tone: number }

/** How the beach looks at the start of every visit. */
function tidy(): Things {
  return isPhone()
    ? { castles: [{ u: 0.82, v: 0.92, stage: 1, kind: 'keep' }], bucket: { u: 0.12, v: 0.92 }, spade: { u: 0.33, v: 0.91 }, umbrella: { u: 0.8, v: 0.06 }, mat: { u: 0.81, v: 0.14 }, mould: { u: 0.76, v: 0.46 }, rake: { u: 0.9, v: 0.68 } }
    : { castles: [{ u: 0.62, v: 0.36, stage: 2, kind: 'keep' }], bucket: { u: 0.54, v: 0.78 }, spade: { u: 0.94, v: 0.72 }, umbrella: { u: 0.885, v: 0.24 }, mat: { u: 0.8, v: 0.4 }, mould: { u: 0.65, v: 0.84 }, rake: { u: 0.86, v: 0.86 } };
}

export function startBeach(root: HTMLElement) {
  const [back, front] = root.querySelectorAll('canvas') as unknown as [HTMLCanvasElement, HTMLCanvasElement];
  const said = root.querySelector('[data-said]')!;
  const c = front.getContext('2d')!, paintScene = createScene(back), painter = createPainter(c);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const isNight = () => document.documentElement.dataset.theme !== 'light';

  const kept = tidy(), writing = createWriting(root.parentElement!.querySelector<HTMLElement>('[data-writing]')!);
  let width = 0, height = 0, scale = 1, ground: Ground, sand: Sand;
  let clock = 8, last = 0, night = isNight() ? 1 : 0, tideAt = -1, wet = 0, slow = 0, queued = false;
  let full = 0, tip = 0, built = 0; // sand in the bucket (0 to 1), how far it tips over, and castles built so far
  let water = 0, spill: { x: number; y: number; left: number } | null = null, sway = 0; // water in the bucket, water being poured out, and how the umbrella leans
  let melting: { p: Piece; x: number; y: number; at: number } | null = null;
  let pieces: Piece[] = [], cut = 0, packed = 0; // pieces on the beach, the mould's shape, and how full it is
  const touched = new Set<Toy>(); // toys the visitor has moved stay exactly where they were put
  let drops: Drop[] = [], grains: Grain[] = [];
  const born = new WeakMap<Castle, number[]>(), sinking = new WeakMap<object, number>(), store = new WeakMap<Castle, number>(), falling = new WeakMap<Castle, number>();

  type Hold = 'sand' | 'sea' | 'piece' | Toy;
  let hand: { what: Hold; x: number; y: number; fromX: number; fromY: number; vx: number; at: number; since: number; moved: boolean; offX: number; offY: number; piece: Piece | null; touch: Castle | Piece | null; hit: number } | null = null;

  const enough = () => ENOUGH * ground.unit ** 2;


  // How far the water has come up the beach: in, hold, and out again
  const tideNow = () => {
    if (tideAt < 0) return 0;
    const k = clock - tideAt;
    return k < 3 ? ease(k / 3) : k < 4 ? 1 : 1 - ease(clamp((k - 4) / 3.5));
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
    if (before === `${width} ${height}`) return;
    sand = createSand(width, SHORE * height, height);
    // One low heap, as a hint that the sand can be played with
    const heap = isPhone() ? place(ground, 0.58, 0.89) : place(ground, 0.75, 0.97);
    sand.pour(heap.x, heap.y, 30 * heap.s, enough() * 0.4);
    for (const k of kept.castles) { const p = place(ground, k.u, k.v); sand.pour(p.x, p.y + 4 * p.s, castleWidth(k, p.s) * 0.62, enough() * 0.3); }
    for (let i = 0; i < 60; i++) sand.settle(0);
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
    const phone = isPhone(), high = Math.min(phone ? 0.2 : 0.21, HORIZON * 0.6), under = HORIZON + 0.06;
    const sunY = under + (high - under) * ease(Math.abs(night * 2 - 1));
    paintScene?.({
      width, height, scale, time: clock, night, horizon: HORIZON, shore: SHORE, tide, wet: Math.max(wet, tide),
      sun: [phone ? 0.84 : 0.78, sunY], drops, sand,
    });
    c.clearRect(0, 0, width, height);
    drawHorizon(c, width, HORIZON * height, clamp(ground.unit, 0.6, 1.2), night, clock);
    painter.setLight(night, clock);
    // What stands on the sand is behind the words, and what is in the hand or the air is in front
    const things = kept.castles.map((k) => {
      const { x, y, s } = place(ground, k.u, k.v);
      const whole = () => painter.castle(k, x, y, s, {
        grow: (stage) => (still.matches ? 1 : settle(clamp((clock - (born.get(k)?.[stage] ?? -9)) / 0.55))),
        sink: ease(clamp(Math.max((clock - (sinking.get(k) ?? Infinity)) / 1.1, (clock - (falling.get(k) ?? Infinity)) / FALL))),
      });
      return { y, draw: k.worn ? () => painter.worn(x, y, castleHeight(k, s) * 0.55, castleWidth(k, s), whole) : whole };
    }), held: typeof things = [];
    for (const p of pieces) { const at = place(ground, p.u, p.v); things.push({ y: at.y + p.up * 0.001, draw: () => drawPiece(p, at.x, at.y, p.up, 1 - clamp((clock - (sinking.get(p) ?? Infinity)) / 0.9)) }); }
    for (const toy of TOYS) {
      const { x, y, s } = place(ground, kept[toy].u, kept[toy].v), up = hand?.what === toy;
      const size = s * 1.15;
      if (toy === 'mat' && !up) { painter.mat(x, y, s * MAT, false); continue; }
      if (toy === 'umbrella' && onSand(y)) painter.shadeOf(x, y, s);
      const lift = up || (toy === 'bucket' && spill);
      (up ? held : things).push({ y, draw: () => {
        if (toy === 'umbrella') painter.umbrella(x, y, s, sway, up || !onSand(y));
        else if (toy === 'mat') painter.mat(x, y - 14 * s, s * MAT, true);
        else if (toy === 'mould') painter.mould(MOULDS[cut]!, x, y - (up ? 12 * s : 0), s, packed, up);
        else if (toy === 'rake') painter.rake(x, y, s, up);
        else if (toy === 'spade') painter.spade(x, y, size, up);
        else painter.bucket(x, y, size, full, lift ? 26 * s : 0, tip, up && !!underBucket(), water);
      } });
    }
    if (hand?.piece) { const h = hand, p = hand.piece; held.push({ y: h.y, draw: () => drawPiece(p, h.x, h.y, 0, 1) }); }
    if (melting) { const m = melting, k = clamp((clock - m.at) / 0.6); held.push({ y: m.y, draw: () => drawPiece(m.p, m.x, m.y + 5 * k, 0, 1 - ease(k)) }); }
    for (const t of things.sort((a, b) => a.y - b.y)) t.draw();
    writing.draw(c, night, clamp((tide - 0.1) / 0.4));
    for (const t of held) t.draw();
    painter.grains(grains);
  }

  function drawPiece(p: Piece, x: number, y: number, up: number, alpha: number) {
    const { w, h, s } = size(p), low = !p.on && up < 5;
    c.globalAlpha = alpha;
    if (low) painter.shadow(x - w * 0.16, y + 1 * s, w * 0.58, 7 * s, 0.38);
    const whole = () => painter.shape(p.kind, x, y - up, s);
    if (p.worn) painter.worn(x, y - up, h * 0.94, w * 1.3, whole); else whole();
    c.globalAlpha = 1;
  }
  /** How big a piece is, and how high above its foot the next one rests. */
  function size(p: Piece) {
    const s = place(ground, p.u, p.v).s, h = TALL[p.kind] * s * (p.worn ? 0.6 : 1);
    return { s, w: 52 * s, h, top: h * (p.worn ? 1 : p.kind === 'cone' ? 0.86 : p.kind === 'dome' ? 0.92 : 1) };
  }
  /** The piece seen at a point, the nearest first. */
  const pieceAt = (x: number, y: number) => [...pieces].sort((a, b) => b.v - a.v || b.up - a.up).find((p) => {
    const at = place(ground, p.u, p.v), { w, h, s } = size(p), foot = at.y - p.up;
    return Math.abs(x - at.x) < w / 2 + 2 && y < foot + 7 * s && y > foot - h - 5 * s;
  });
  /** The piece that something let go at a point would land on. */
  function below(x: number, y: number) {
    let best: Piece | null = null, least = Infinity;
    for (const p of pieces) {
      const at = place(ground, p.u, p.v), { w, h, top } = size(p), lid = at.y - p.up - top, gap = y - lid;
      if (Math.abs(x - at.x) < w * 0.55 && gap > -60 * ground.unit && gap < h * 0.7 && Math.abs(gap) < least) { best = p; least = Math.abs(gap); }
    }
    // Climb to the top of what is already stacked there
    for (let next: Piece | undefined; best && (next = pieces.find((p) => p.on === best && Math.abs(p.u * width - x) < size(p).w * 0.55)); ) best = next;
    return best;
  }
  /** Sets a piece down with its foot at a point: on another piece, on a heap, or on the flat. */
  function rest(p: Piece, x: number, y: number) {
    const on = below(x, y), g = on ? place(ground, on.u, on.v).y : clamp(sand.under(x, y), ground.top - 8, ground.bottom);
    Object.assign(p, spot(x, g, -0.05), { on, fall: 0 });
    if (on) p.v = on.v + 1e-5;
    p.up = Math.max(0, place(ground, p.u, p.v).y - y);
    pieces.push(p);
    if (pieces.length > 60) crumble(pieces.find((q) => !pieces.some((r) => r.on === q))!, true);
    puff(x, y, 10, 45);
    said.textContent = on ? 'Stacked.' : 'A new shape in the sand.';
  }
  /** Takes a piece away. What stood on it comes down. */
  function lift(p: Piece) {
    pieces = pieces.filter((q) => q !== p);
    for (const q of pieces) if (q.on === p) q.on = p.on;
  }
  /** Breaks a piece up into loose sand. */
  function crumble(p: Piece, quiet = false) {
    const at = place(ground, p.u, p.v), { w, h } = size(p);
    lift(p);
    if (quiet) return;
    puff(at.x, at.y, 30, 100, p.up + h * 0.5);
    sand.pour(at.x, at.y, w * 0.62, enough() * (p.worn ? 0.2 : 0.34));
    said.textContent = 'It crumbles.';
  }
  /** A tool knocks into something: part of it breaks off, and what is already broken comes down. */
  function hurt(it: Castle | Piece) {
    const at = place(ground, it.u, it.v), s = at.s, side = Math.random() < 0.5 ? -1 : 1;
    if ('stage' in it) {
      if (it.worn) { knock(it); return; }
      puff(at.x, at.y, 40, 110 * s, castleHeight(it, s) * 0.8);
      sand.pour(at.x + side * 40 * s, at.y + 8 * s, 24 * s, enough() * 0.2);
      if (it.stage > 1) { it.stage--; store.set(it, 0); } else it.worn = true;
      said.textContent = 'Part of the castle breaks off.';
    } else {
      if (it.worn) { crumble(it); return; }
      puff(at.x, at.y, 24, 90 * s, it.up + size(it).h * 0.8);
      sand.pour(at.x + side * 32 * s, at.y + 6 * s, 15 * s, enough() * 0.1);
      it.worn = true;
      said.textContent = 'A piece breaks off.';
    }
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

  /** Sand reaching the water is simply gone. */
  function melt(x: number, y: number, p: Piece) {
    if (!still.matches) melting = { p: { ...p, on: null }, x, y, at: clock };
  }
  /** Water out of the bucket sinks straight in. It darkens the sand and holds it together. */
  function pourWater(x: number, y: number, amount: number, done: number) {
    const s = ground.unit;
    sand.soak(x, y, (14 + 24 * done) * s, amount * 3.2);
    for (let i = 0; i < 2; i++) { const a = Math.random() * 7, far = (16 + 30 * Math.random()) * done * s; sand.soak(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.6, (5 + Math.random() * 8) * s, amount * 5); }
    if (!still.matches && grains.length < 500) for (let i = 0; i < 4; i++) grains.push({ x: x - (6 + Math.random() * 8) * s, y: y + Math.random() * 4, up: (18 + Math.random() * 18) * s, vx: 26 * s, vy: 0, rise: -30, size: 1.3 + Math.random() * 1.6, tone: 3 });
  }

  function step(gap: number) {
    const dt = clamp(gap, 0, 0.05);
    clock += dt;
    const target = isNight() ? 1 : 0;
    night = still.matches ? target : night + clamp(target - night, -gap / 2.4, gap / 2.4);
    drops = drops.filter((d) => clock - d.born < 4);
    for (let i = 0; i < (still.matches ? 40 : 2); i++) sand.settle(i ? 0 : dt);

    // Held over a castle, a bucket with sand in it tips to pour
    const pouring = hand?.what === 'bucket' && full > 0.04 && (underBucket()?.stage ?? TALLEST) < TALLEST;
    const lean = pouring || spill ? 1.15 : hand?.what === 'bucket' ? 0.12 : 0;
    tip = still.matches ? lean : tip + (lean - tip) * (1 - Math.exp(-dt * 12));
    if (pouring && tip > 0.7) { const p = place(ground, kept.bucket.u, kept.bucket.v); puff(p.x + 22 * p.s, p.y, 3, 12, 42 * p.s); }

    if (spill) {
      const part = Math.min(spill.left, still.matches ? 1 : dt / 0.8);
      if (tip > 0.6 || still.matches) { pourWater(spill.x, spill.y, part, 1 - spill.left); spill.left -= part; water = Math.max(0, spill.left); }
      if (spill.left <= 0) { spill = null; water = 0; }
    }
    // The umbrella leans back as it is carried
    const drag = hand?.what === 'umbrella' ? clamp(hand.vx / 2600, -0.2, 0.2) * (clock - hand.since < 0.12 ? 1 : 0) : 0;
    sway = still.matches ? 0 : sway + (drag - sway) * (1 - Math.exp(-dt * 7));
    if (melting && clock - melting.at > 0.6) melting = null;

    for (const g of grains) { g.rise -= 620 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.up += g.rise * dt; }
    grains = grains.filter((g) => g.up > 0);

    // Whatever has nothing under it falls, onto the sand or onto the piece below
    for (const p of pieces) {
      const { x, y } = place(ground, p.u, p.v), rest = p.on ? p.on.up + size(p.on).top : sand.at(x, y) * 0.85;
      if (p.up <= rest + 0.5 || still.matches) { p.up = rest; p.fall = 0; continue; }
      p.fall -= 900 * dt; p.up += p.fall * dt;
      if (p.up <= rest) { if (p.fall < -160) puff(x, y, 10, 40, rest); p.up = rest; p.fall = 0; }
    }
    pieces = pieces.filter((p) => clock - (sinking.get(p) ?? Infinity) < 0.9);
    kept.castles = kept.castles.filter((k) => clock - (falling.get(k) ?? Infinity) < FALL);
    const tide = tideNow();
    wet = Math.max(tide, wet - dt / 14);
    // The sea keeps its own edge smooth
    sand.wash((SHORE + 0.03 + tide * (1.12 - SHORE)) * height, 1 - Math.exp(-dt * (tide > 0 ? 5 : 0.8)));
    if (tideAt < 0) return;
    const line = (SHORE + 0.02 + tide * (1.12 - SHORE)) * height;
    for (const k of kept.castles) if (!sinking.has(k) && place(ground, k.u, k.v).y < line) sinking.set(k, clock);
    for (const p of pieces) if (!sinking.has(p) && place(ground, p.u, p.v).y < line) sinking.set(p, clock);
    kept.castles = kept.castles.filter((k) => clock - (sinking.get(k) ?? Infinity) < 1.1);
    if (clock - tideAt > 7.6) { tideAt = -1; }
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
  function callTide() {
    if (tideAt >= 0) return;
    full = water = packed = 0; spill = null;
    said.textContent = 'The tide comes in and clears the beach.';
    if (still.matches) { kept.castles = []; pieces = []; sand.wash(height, 1); refresh(); } else tideAt = clock;
  }
  const toyAt = (x: number, y: number): Toy | undefined => (['spade', 'bucket', 'mould', 'rake', 'umbrella'] as const).find((toy) => {
    const p = place(ground, kept[toy].u, kept[toy].v), s = p.s * 1.15;
    if (toy === 'umbrella') {
      const up = p.y - y, dx = Math.abs(x - p.x);
      return (dx < 13 && up > -8 && up < 200 * p.s) || (up > 180 * p.s && up < 275 * p.s && dx < 165 * p.s * Math.sqrt(clamp((275 - up / p.s) / 80)));
    }
    return Math.abs(x - p.x) < Math.max(22, 25 * s) && y < p.y + 12 && y > p.y - 66 * s;
  });
  const onMat = (x: number, y: number) => {
    const p = place(ground, kept.mat.u, kept.mat.v);
    p.s *= MAT;
    return Math.abs(x - p.x + ((y - p.y) * 13) / 19) < 78 * p.s && Math.abs(y - p.y) < 21 * p.s;
  };
  const what = (x: number, y: number): Hold | null => { const toy = toyAt(x, y); return (toy !== 'umbrella' ? toy : null) ?? (pieceAt(x, y) ? 'piece' : null) ?? toy ?? (onMat(x, y) && !castleAt(x, y) ? 'mat' : null) ?? (onSand(y) || castleAt(x, y) ? 'sand' : inSea(y) ? 'sea' : null); };

  function dent(x: number, y: number) {
    const s = ground.unit, got = sand.dig(x, sand.under(x, y), 13 * s, -8);
    for (let i = 0; i < 6; i++) sand.pour(x + Math.cos(i * 1.05) * 17 * s, y + Math.sin(i * 1.05) * 11 * s, 9 * s, got / 6);
  }
  front.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || tideAt >= 0 || hand) return;
    const { x, y } = where(e);
    const kind = what(x, y);
    let offX = 0, offY = 0, piece: Piece | null = null;
    if (!kind || (kind === 'bucket' && spill)) return;
    if (kind === 'umbrella' || kind === 'mat') { const p = place(ground, kept[kind].u, kept[kind].v); offX = p.x - x; offY = p.y - y; }
    if (kind === 'piece') {
      piece = pieceAt(x, y)!;
      const p = place(ground, piece.u, piece.v);
      offX = p.x - x; offY = p.y - piece.up - y;
      lift(piece); piece.on = null;
    }
    if (kind === 'sea') {
      stir(x, y, 1);
      if (clock - lastSea < 0.45) callTide();
      lastSea = clock;
    }
    // A press leaves a dent, with a low rim of what it pushed out
    if (kind === 'sand' && !castleAt(x, y) && !writing.over(x, y)) dent(x, y);
    hand = { what: kind, x: x + offX, y: y + offY, fromX: x + offX, fromY: y + offY, vx: 0, at: performance.now(), since: clock, moved: false, offX, offY, piece, touch: null, hit: -9 };
    if (kind !== 'sand' && kind !== 'sea' && kind !== 'piece') { const p = place(ground, kept[kind].u, kept[kind].v); hand.touch = pieceAt(p.x, p.y) ?? castleAt(p.x, p.y) ?? null; }
    front.setPointerCapture(e.pointerId);
    front.style.cursor = kind === 'sea' ? 'default' : 'grabbing';
    refresh();
  });

  front.addEventListener('pointermove', (e) => {
    let { x, y } = where(e);
    const s = ground.unit;
    if (!still.matches && inSea(y) && (!hand || hand.what === 'sea') && Math.hypot(x - stirred.x, (y - stirred.y) * 2) > 34) stir(x, y, 0.55);
    if (!hand) {
      const kind = what(x, y);
      front.style.cursor = kind && kind !== 'sea' ? 'grab' : 'default';
      return;
    }
    // The button came up somewhere the page could not see
    if (e.pointerType === 'mouse' && e.buttons === 0) { letGo(); return; }
    x += hand.offX; y += hand.offY;
    const now = performance.now(), dt = Math.max(0.004, (now - hand.at) / 1000), dx = x - hand.x, dy = y - hand.y, l = Math.hypot(dx, dy) || 1, far = Math.hypot(dx, dy);
    hand.vx += (dx / dt - hand.vx) * 0.35;
    if (!hand.moved && Math.hypot(x - hand.fromX, y - hand.fromY) > 8) {
      hand.moved = true;
      // Pulled out of the ground, the umbrella leaves its hole behind
      if (hand.what === 'umbrella') { const p = place(ground, kept.umbrella.u, kept.umbrella.v); sand.dig(p.x, p.y, 15 * s, -16); sand.pour(p.x + 18 * s, p.y + 4 * s, 13 * s, 420 * s * s); puff(p.x, p.y, 24, 80); }
    }
    const steps = Math.min(40, Math.ceil(far / 5));
    for (let i = 1; i <= steps; i++) {
      const px = hand.x + (dx * i) / steps, py = hand.y + (dy * i) / steps;
      // Knocking into a castle or a shape does damage, once each time it is touched.
      // A full bucket or mould may be there to add to it, so it only does harm if it is carried on past.
      if (hand.moved && ['bucket', 'mould', 'rake', 'umbrella'].includes(hand.what)) {
        const foot = py + (hand.what === 'bucket' ? 26 : hand.what === 'mould' ? 20 : 0), it = pieceAt(px, foot) ?? castleAt(px, foot) ?? null;
        const loaded = (hand.what === 'bucket' && full >= 0.95) || (hand.what === 'mould' && packed >= 0.95), last = hand.touch;
        const hit = !loaded ? it : last && ('stage' in last ? kept.castles.includes(last) && !falling.has(last) : pieces.includes(last)) ? last : null;
        if (hit && it !== last && clock - hand.hit > 0.4) { hurt(hit); hand.hit = clock; }
        hand.touch = it;
      }
      if (!onSand(py) || writing.over(px, py) || (hand.what !== 'mat' && onMat(px, py))) continue;
      if (hand.what === 'sand') {
        if (!hand.moved || castleAt(px, py) || pieceAt(px, py)) continue;
        // The hand pushes sand along: most of it gathers in front, and some is left at the sides. In the sea it is gone.
        const ux = dx / l, uy = dy / l, got = sand.dig(px, py, 16 * s, -11), ahead = py + uy * 15 * s;
        if (onSand(ahead)) sand.pour(px + ux * 21 * s, ahead, 15 * s, got * 0.88);
        for (const side of [-1, 1]) sand.pour(px - uy * side * 22 * s, py + ux * side * 15 * s, 9 * s, got * 0.06);
      } else if (hand.what === 'bucket') {
        // Dragged along, it scoops until it is full, then is simply carried
        const bx = px, by = clamp(py + 26, ground.top, ground.bottom);
        if (full < 1 && !water && !castleAt(bx, by, 8)) full = Math.min(1, full + (sand.dig(bx, by, 17 * s, -11) * 3) / enough());
      } else if (hand.what === 'umbrella' && hand.moved) {
        // Its pole drags through the sand, which parts to either side
        const got = sand.dig(px, py, 11 * s, -11);
        if (got > 0) for (const side of [-1, 1]) sand.pour(px - (dy / l) * side * 19 * s, py + (dx / l) * side * 13 * s, 11 * s, got / 2);
      } else if (hand.what === 'mould') {
        const by = clamp(py + 20, ground.top, ground.bottom);
        if (packed < 1 && !below(px, by)) packed = Math.min(1, packed + (sand.dig(px, by, 15 * s, -9) * 6) / enough());
      } else if (hand.what === 'rake' && hand.moved) {
        // Five fine lines, side by side across the way it is pulled
        for (let k = -2; k <= 2; k++) sand.dig(px - (dy / (far || 1)) * k * 12 * s, py + (dx / (far || 1)) * k * 9 * s, 5.5 * s, -5);
      } else if (hand.what === 'spade') {
        const lump = hand.moved && pieceAt(px, py);
        if (lump) crumble(lump);
        const hit = hand.moved && castleAt(px, py);
        if (hit) knock(hit);
        const got = sand.dig(px, sand.under(px, py), 17 * s, -17), side = i % 2 ? 1 : -1;
        if (got > 0) sand.pour(px - (dy / l) * side * 27 * s, py + (dx / l) * side * 19 * s, 11 * s, got * 0.9);
      }
    }
    if (hand.what === 'spade' && far > 3) puff(x, y, 1, 50);
    if (hand.what !== 'sand' && hand.what !== 'sea' && hand.what !== 'piece') touched.add(hand.what);
    if (hand.what === 'spade' || hand.what === 'rake') kept[hand.what] = spot(x, y);
    if (hand.what === 'mould') kept.mould = spot(x, y + 20);
    if (hand.what === 'mat') kept.mat = spot(x, y);
    // The umbrella may stand anywhere, in the shallows and on the words too
    if (hand.what === 'umbrella') kept.umbrella = spot(x, Math.max(y, (HORIZON + 0.05) * height), -2);
    if (hand.what === 'bucket') {
      const by = Math.max(y + 26, (HORIZON + 0.08) * height);
      kept.bucket = spot(x, by, -1);
      // Dipped in the sea it fills with water, and any sand in it washes out
      if (by < (SHORE + 0.045) * height && !water) { water = 1; full = 0; said.textContent = 'Water in the bucket.'; }
    }
    if (hand.what === 'sand' || hand.what === 'piece') { hand.y = Math.max(y, HORIZON * height + 14); hand.x = x; } else { hand.x = x; hand.y = y; }
    if (far > 1.5) hand.since = clock;
    hand.at = now;
    refresh();
  });

  function letGo() {
    if (!hand) return;
    const h = hand;
    hand = null;
    front.style.cursor = 'grab';
    if (h.piece) {
      if (inSea(h.y)) melt(h.x, h.y, h.piece); else rest(h.piece, h.x, h.y);
    } else if (h.what === 'mould') {
      const p = place(ground, kept.mould.u, kept.mould.v);
      if (!h.moved) { cut = (cut + 1) % MOULDS.length; said.textContent = `The mould makes a ${MOULDS[cut]}.`; }
      else if (packed >= 0.95) {
        packed = 0;
        rest({ kind: MOULDS[cut]!, u: 0, v: 0.5, up: 0, fall: 0, on: null, worn: false }, p.x, p.y);
        kept.mould = spot(p.x + (p.x + 74 * p.s > width - 20 ? -74 : 74) * p.s, p.y + 8 * p.s);
      } else said.textContent = packed > 0.04 ? 'The mould has some sand in it.' : 'The mould is empty.';
    } else if (h.what === 'mat' && h.moved) {
      // It flattens whatever it is laid over
      const p = place(ground, kept.mat.u, kept.mat.v);
      p.s *= MAT;
      for (const q of [...pieces]) if (onMat(q.u * width, place(ground, 0, q.v).y)) crumble(q);
      for (const k of kept.castles) if (onMat(k.u * width, place(ground, 0, k.v).y)) knock(k);
      for (const k of [-0.7, 0, 0.7]) sand.press(p.x + k * 74 * p.s, p.y, 42 * p.s);
      puff(p.x, p.y + 16 * p.s, 20, 70);
    } else if (h.what === 'umbrella' && h.moved && onSand(place(ground, 0, kept.umbrella.v).y)) {
      // Planted again, with the sand pushed up round its foot
      const p = place(ground, kept.umbrella.u, kept.umbrella.v);
      if (!writing.over(p.x, p.y)) sand.pour(p.x, p.y + 2, 24 * p.s, enough() * 0.07);
      puff(p.x, p.y, 26, 80);
    } else if (h.what === 'bucket' && h.moved && water > 0) {
      // Let go over the sand it tips its water out. In the sea it comes back to the edge, still full.
      const p = place(ground, kept.bucket.u, kept.bucket.v);
      if (p.y < (SHORE + 0.045) * height) kept.bucket = spot(p.x, ground.top);
      else {
        said.textContent = 'The water makes the sand wet.';
        kept.bucket = spot(p.x, p.y);
        spill = { x: clamp(p.x + 34 * p.s, 0, width), y: Math.max(p.y, ground.top) + 4, left: water };
      }
    } else if (h.what === 'bucket' && h.moved) {
      kept.bucket = spot(kept.bucket.u * width, place(ground, 0, kept.bucket.v).y);
      // A full bucket turned over leaves a castle, or adds to the one below it. With less in it, it just stands there.
      const p = place(ground, kept.bucket.u, kept.bucket.v), under = underBucket();
      const made = !under && full >= 0.95 ? found(p.x, p.y) : undefined, k = under ?? made;
      if (made) full = 0;
      if (!k) { if (full < 0.95) said.textContent = full > 0.04 ? 'The bucket has some sand in it. Fill it up to make a castle.' : 'The bucket is empty.'; refresh(); return; }
      if (k.stage >= TALLEST) said.textContent = 'This castle is finished.';
      else if (full > 0.04) { feed(k, full * enough()); full = 0; }
      const at = place(ground, k.u, k.v), gap = castleWidth(k, at.s) * 0.5 + 36 * at.s;
      kept.bucket = spot(at.x + (at.x + gap > width - 24 ? -gap : gap), at.y + 12 * at.s);
    }
    if (h.what === 'sea') front.style.cursor = 'default';
    refresh();
  }
  front.addEventListener('pointerup', letGo);
  front.addEventListener('pointercancel', () => { if (hand?.piece) rest(hand.piece, hand.x, Math.max(hand.y, ground.top)); hand = null; refresh(); });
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
