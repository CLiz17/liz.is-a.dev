import { createScene, type Drop } from './scene';
import { createSand, type Sand } from './sand';
import { createWriting } from './writing';
import { castleHeight, castleWidth, createPainter, KINDS, place, TALLEST, type Castle, type Ground } from './castle';

// Where the sea and the sand begin, as fractions of the height. The writing's place in index.astro follows these.
let HORIZON = 0.38, SHORE = 0.52, DRY = SHORE + 0.05;
const MOST = 24, isPhone = () => innerWidth < 640;
/** Sand needed for a castle to rise, before allowing for the size of the screen. */
const ENOUGH = 5200;
/** Seconds a castle takes to fall down when the spade hits it. */
const FALL = 0.45;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k: number) => k * k * (3 - 2 * k);
const settle = (k: number) => (k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2); // overshoots a little

type Spot = { u: number; v: number };
interface Things { castles: Castle[]; bucket: Spot; spade: Spot }
interface Grain { x: number; y: number; up: number; vx: number; vy: number; rise: number; size: number; tone: number }

/** How the beach looks at the start of every visit. */
function tidy(): Things {
  return isPhone()
    ? { castles: [{ u: 0.8, v: 0.98, stage: 1, kind: 'keep' }], bucket: { u: 0.14, v: 0.98 }, spade: { u: 0.36, v: 0.97 } }
    : { castles: [{ u: 0.8, v: 0.36, stage: 2, kind: 'keep' }], bucket: { u: 0.67, v: 0.62 }, spade: { u: 0.92, v: 0.6 } };
}

export function startBeach(root: HTMLElement) {
  const [back, front] = root.querySelectorAll('canvas') as unknown as [HTMLCanvasElement, HTMLCanvasElement];
  const said = root.querySelector('[data-said]')!;
  const c = front.getContext('2d')!, paintScene = createScene(back), painter = createPainter(c);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const isNight = () => document.documentElement.dataset.theme !== 'light';

  const kept = tidy(), writing = createWriting(root.parentElement!.querySelector<HTMLElement>('[data-writing]')!);
  let width = 0, height = 0, scale = 1, ground: Ground, sand: Sand;
  let near: { x: number; y: number } | null = null; // the visitor's pointer
  let clock = 8, last = 0, night = isNight() ? 1 : 0, tideAt = -1, wet = 0, slow = 0, queued = false;
  let full = 0, tip = 0, built = 0; // sand in the bucket (0 to 1), how far it tips over, and castles built so far
  let drops: Drop[] = [], grains: Grain[] = [];
  const slide: { bucket: Spot | null; spade: Spot | null } = { bucket: null, spade: null };
  let thrown: { x: number; y: number; up: number; vx: number; vy: number; rise: number; load: number; turn: number } | null = null;
  const born = new WeakMap<Castle, number[]>(), sinking = new WeakMap<Castle, number>(), store = new WeakMap<Castle, number>(), falling = new WeakMap<Castle, number>();

  type Hold = 'sand' | 'bucket' | 'spade' | 'sea';
  let hand: { what: Hold; x: number; y: number; fromX: number; fromY: number; load: number; turn: number; vx: number; vy: number; at: number; since: number; moved: boolean } | null = null;

  const enough = () => ENOUGH * ground.unit ** 2;
  const radius = (amount: number) => (9 + 27 * Math.cbrt(clamp(amount / enough(), 0, 1.6))) * ground.unit;

  // How far the water has come up the beach: in, hold, and out again
  const tideNow = () => {
    if (tideAt < 0) return 0;
    const k = clock - tideAt;
    return k < 3 ? ease(k / 3) : k < 4 ? 1 : 1 - ease(clamp((k - 4) / 3.5));
  };

  function measure() {
    const before = `${width} ${height}`;
    width = root.clientWidth; height = root.clientHeight;
    [HORIZON, SHORE] = isPhone() ? [0.33, 0.46] : [0.38, 0.52]; DRY = SHORE + 0.05;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    front.width = width * ratio; front.height = height * ratio;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    scale = Math.min(ratio, 2, Math.sqrt(1_900_000 / (width * height)));
    writing.measure(root.getBoundingClientRect(), ratio);
    ground = { width, top: DRY * height + 26, bottom: height - 26, unit: clamp(Math.min(width / 1050, height / 780), 0.7, 1.3) };
    slide.bucket = slide.spade = null;
    for (const toy of ['bucket', 'spade'] as const) kept[toy] = clearOf(toy) ?? kept[toy];
    if (before === `${width} ${height}`) return;
    sand = createSand(width, SHORE * height, height);
    // One low heap, as a hint that the sand can be played with
    const heap = isPhone() ? place(ground, 0.58, 0.96) : place(ground, 0.78, 0.92);
    sand.pour(heap.x, heap.y, 30 * heap.s, enough() * 0.4);
    for (const k of kept.castles) { const p = place(ground, k.u, k.v); sand.pour(p.x, p.y + 4 * p.s, castleWidth(k, p.s) * 0.62, enough() * 0.3); }
    for (let i = 0; i < 60; i++) sand.settle(0);
  }

  /** Where a toy has to go so it does not lie on the words, or null if it is clear of them. */
  function clearOf(toy: 'bucket' | 'spade'): Spot | null {
    const at = kept[toy];
    const { x, y, s } = place(ground, at.u, at.v), a = writing.area, side = 40 * s;
    if (x + side < a.left || x - side > a.right || y - 80 * s > a.bottom || y + 10 * s < a.top) return null;
    // Beside the words where there is room, and under them on a phone
    const beside = a.right + side + 16 + (toy === 'spade' ? 70 * s : 0);
    return beside < width - side ? spot(beside, y) : { u: at.u, v: spot(x, a.bottom + 84 * s).v };
  }

  function draw() {
    const tide = tideNow();
    // Between day and night the sun dips into the sea and the moon comes up in its place
    const phone = isPhone(), high = phone ? 0.2 : 0.21, under = HORIZON + 0.06;
    const sunY = under + (high - under) * ease(Math.abs(night * 2 - 1));
    paintScene?.({
      width, height, scale, time: clock, night, horizon: HORIZON, shore: SHORE, tide, wet: Math.max(wet, tide),
      sun: [phone ? 0.84 : 0.78, sunY], drops, sand,
    });
    c.clearRect(0, 0, width, height);
    painter.setLight(night, clock);
    // What stands on the sand is behind the words, and what is in the hand or the air is in front
    const things = kept.castles.map((k) => {
      const { x, y, s } = place(ground, k.u, k.v);
      return { y, draw: () => painter.castle(k, x, y, s, {
        grow: (stage) => (still.matches ? 1 : settle(clamp((clock - (born.get(k)?.[stage] ?? -9)) / 0.55))),
        sink: ease(clamp(Math.max((clock - (sinking.get(k) ?? Infinity)) / 1.1, (clock - (falling.get(k) ?? Infinity)) / FALL))),
      }) };
    }), held: typeof things = [];
    for (const toy of ['bucket', 'spade'] as const) {
      const { x, y, s } = place(ground, kept[toy].u, kept[toy].v), up = hand?.what === toy;
      const size = s * 1.15;
      (up ? held : things).push({ y, draw: () => (toy === 'bucket' ? painter.bucket(x, y, size, full, up ? 26 * s : 0, tip, up && !!underBucket()) : painter.spade(x, y, size, up)) });
    }
    if (hand?.what === 'sand' && hand.load > 0) { const h = hand; held.push({ y: h.y, draw: () => painter.ball(h.x, h.y, radius(h.load), h.turn) }); }
    if (thrown) { const t = thrown; held.push({ y: t.y, draw: () => painter.ball(t.x, t.y, radius(t.load), t.turn, t.up) }); }
    for (const t of things.sort((a, b) => a.y - b.y)) t.draw();
    writing.draw(c, night, clamp((tide - 0.1) / 0.4), clock, hand ?? near);
    for (const t of held) t.draw();
    painter.grains(grains);
  }

  function puff(x: number, y: number, count: number, force: number, up = 0) {
    if (still.matches) return;
    for (let i = 0; i < count && grains.length < 500; i++) {
      const a = Math.random() * Math.PI * 2, k = force * (0.3 + Math.random());
      grains.push({ x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 3, up: up + Math.random() * 6, vx: Math.cos(a) * k, vy: Math.sin(a) * k * 0.4, rise: k * (0.6 + Math.random()), size: 1 + Math.random() * 1.4, tone: Math.floor(Math.random() * 3) });
    }
  }

  const spot = (x: number, y: number) => ({ u: clamp(x / width, 0.03, 0.97), v: clamp((y - ground.top) / (ground.bottom - ground.top)) });
  const castleAt = (x: number, y: number, room = 0) => [...kept.castles].sort((a, b) => b.v - a.v).find((k) => {
    if (falling.has(k)) return false;
    const p = place(ground, k.u, k.v);
    return Math.abs(x - p.x) < castleWidth(k, p.s) * 0.5 + room && y < p.y + 14 * p.s + room * 0.6 && y > p.y - castleHeight(k, p.s) - room * 0.4;
  });

  function raise(k: Castle) {
    if (k.stage >= TALLEST) return false;
    k.stage++;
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

  /** Sand comes down at a point. It feeds a castle already there, or heaps up until there is enough for one. */
  function land(x: number, y: number, amount: number) {
    const s = ground.unit, near = castleAt(x, y, 10 * s);
    puff(x, y, clamp(amount / 160, 6, 40), 60 * s);
    // Dropped into the bucket, it stays there
    if (toyAt(x, y) === 'bucket' && full < 1) { full = Math.min(1, full + amount / enough()); said.textContent = 'Sand in the bucket.'; return; }
    if (near && near.stage < TALLEST) { feed(near, amount); return; }
    sand.pour(x, y, radius(amount) * 0.95, amount);
    if (!near && sand.heap(x, y, 62 * s) > enough() * 0.96) {
      sand.level(x, y, 74 * s, 0.22);
      found(x, y + 4 * s);
    }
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
    const lean = pouring ? 1.15 : hand?.what === 'bucket' ? 0.12 : 0;
    tip = still.matches ? lean : tip + (lean - tip) * (1 - Math.exp(-dt * 12));
    if (pouring && tip > 0.7) { const p = place(ground, kept.bucket.u, kept.bucket.v); puff(p.x + 22 * p.s, p.y, 3, 12, 42 * p.s); }

    // Holding still scoops up more sand
    if (hand?.what === 'sand' && clock - hand.since > 0.25 && hand.load < enough() * 1.05) hand.load += enough() * dt * 0.45;

    for (const g of grains) { g.rise -= 620 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.up += g.rise * dt; }
    grains = grains.filter((g) => g.up > 0);

    if (thrown) {
      const t = thrown;
      t.rise -= 900 * dt; t.up += t.rise * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.turn += t.vx * dt * 0.02;
      if (t.x < 12 || t.x > width - 12) t.vx *= -0.4;
      t.x = clamp(t.x, 12, width - 12); t.y = clamp(t.y, HORIZON * height + 14, ground.bottom);
      if (t.up <= 0) {
        thrown = null;
        if (inSea(t.y)) { stir(t.x, t.y, 1.6); stir(t.x + 10, t.y + 2, 1); puff(t.x, t.y, 18, 70); } else land(t.x, t.y, t.load);
      }
    }

    // A toy left on the words slides off them
    for (const toy of ['bucket', 'spade'] as const) {
      const at = kept[toy], to = slide[toy] ?? (hand?.what === toy ? null : clearOf(toy));
      if (hand?.what === toy || !to) { slide[toy] = null; continue; }
      const k = still.matches ? 1 : 1 - Math.exp(-dt * 7);
      kept[toy] = { u: at.u + (to.u - at.u) * k, v: at.v + (to.v - at.v) * k };
      slide[toy] = Math.hypot(to.u - at.u, to.v - at.v) < 0.002 ? null : to;
    }
    kept.castles = kept.castles.filter((k) => clock - (falling.get(k) ?? Infinity) < FALL);
    const tide = tideNow();
    wet = Math.max(tide, wet - dt / 14);
    // The sea keeps its own edge smooth
    sand.wash((SHORE + 0.03 + tide * (1.12 - SHORE)) * height, 1 - Math.exp(-dt * (tide > 0 ? 5 : 0.8)));
    if (tideAt < 0) return;
    const line = (SHORE + 0.02 + tide * (1.12 - SHORE)) * height;
    for (const k of kept.castles) if (!sinking.has(k) && place(ground, k.u, k.v).y < line) sinking.set(k, clock);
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
    full = 0;
    said.textContent = 'The tide comes in and clears the beach.';
    if (still.matches) { kept.castles = []; sand.wash(height, 1); refresh(); } else tideAt = clock;
  }
  const toyAt = (x: number, y: number) => (['spade', 'bucket'] as const).find((toy) => {
    const p = place(ground, kept[toy].u, kept[toy].v), s = p.s * 1.15;
    return Math.abs(x - p.x) < Math.max(22, 25 * s) && y < p.y + 12 && y > p.y - 66 * s;
  });
  const what = (x: number, y: number): Hold | null => toyAt(x, y) ?? (onSand(y) || castleAt(x, y) ? 'sand' : inSea(y) ? 'sea' : null);

  front.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || tideAt >= 0 || hand) return;
    const { x, y } = where(e), kind = what(x, y);
    if (!kind) return;
    if (kind === 'sea') {
      stir(x, y, 1);
      if (clock - lastSea < 0.45) callTide();
      lastSea = clock;
    }
    // A tap alone picks up a good handful, so tapping one place builds a heap
    const load = kind === 'sand' ? enough() * 0.34 : 0;
    if (kind === 'sand') puff(x, y, 8, 40);
    hand = { what: kind, x, y, fromX: x, fromY: y, load, turn: 0, vx: 0, vy: 0, at: performance.now(), since: clock, moved: false };
    front.setPointerCapture(e.pointerId);
    front.style.cursor = kind === 'sea' ? 'default' : 'grabbing';
    refresh();
  });

  front.addEventListener('pointermove', (e) => {
    const { x, y } = where(e), s = ground.unit;
    near = { x, y };
    if (!still.matches && inSea(y) && (!hand || hand.what === 'sea') && Math.hypot(x - stirred.x, (y - stirred.y) * 2) > 34) stir(x, y, 0.55);
    if (!hand) {
      const kind = what(x, y);
      front.style.cursor = kind && kind !== 'sea' ? 'grab' : 'default';
      // A light touch leaves a faint track
      if (kind === 'sand' && e.pointerType === 'mouse' && !castleAt(x, y) && !writing.over(x, y)) { sand.dig(x, y, 9, -3); refresh(); }
      return;
    }
    const now = performance.now(), dt = Math.max(0.004, (now - hand.at) / 1000), dx = x - hand.x, dy = y - hand.y, far = Math.hypot(dx, dy);
    hand.vx += (dx / dt - hand.vx) * 0.35; hand.vy += (dy / dt - hand.vy) * 0.35;
    if (Math.hypot(x - hand.fromX, y - hand.fromY) > 8) hand.moved = true;
    const steps = Math.min(40, Math.ceil(far / 5));
    for (let i = 1; i <= steps; i++) {
      const px = hand.x + (dx * i) / steps, py = hand.y + (dy * i) / steps;
      if (!onSand(py) || writing.over(px, py)) continue;
      if (hand.what === 'sand' && hand.moved) {
        // Rolling: the ball picks up what it passes over, until it is full
        const room = hand.load < enough() * 1.25;
        const got = sand.dig(px, py, Math.max(11, radius(hand.load) * 0.62), room ? -10 : -4);
        if (room) hand.load += got;
      } else if (hand.what === 'bucket') {
        // Dragged along, it scoops until it is full, then is simply carried
        const bx = px, by = clamp(py + 26, ground.top, ground.bottom);
        if (full < 1 && !castleAt(bx, by, 8)) full = Math.min(1, full + (sand.dig(bx, by, 17 * s, -11) * 3) / enough());
      } else if (hand.what === 'spade') {
        const hit = hand.moved && castleAt(px, py);
        if (hit) knock(hit);
        const got = sand.dig(px, py, 17 * s, -17), side = i % 2 ? 1 : -1, l = far || 1;
        if (got > 0) sand.pour(px - (dy / l) * side * 27 * s, py + (dx / l) * side * 19 * s, 11 * s, got * 0.9);
      }
    }
    if (hand.what === 'sand') hand.turn += (dx + dy * 0.4) / Math.max(10, radius(hand.load));
    if (hand.what === 'spade' && far > 3) puff(x, y, 1, 50);
    if (hand.what === 'bucket' || hand.what === 'spade') kept[hand.what] = spot(x, clamp(y + (hand.what === 'bucket' ? 26 : 0), ground.top, ground.bottom));
    if (hand.what === 'sand') { hand.y = Math.max(y, (SHORE + 0.02) * height); hand.x = x; } else { hand.x = x; hand.y = y; }
    if (far > 1.5) hand.since = clock;
    hand.at = now;
    refresh();
  });

  function letGo() {
    if (!hand) return;
    const h = hand;
    hand = null;
    front.style.cursor = 'grab';
    if (h.what === 'sand') {
      const rested = performance.now() - h.at > 90, speed = rested ? 0 : Math.hypot(h.vx, h.vy);
      if (speed > 520 && !still.matches) {
        const k = Math.min(1, 1100 / speed) * 0.62;
        thrown = { x: h.x, y: h.y, up: 6, vx: h.vx * k, vy: h.vy * k * 0.55, rise: 170 + Math.min(260, speed * 0.16), load: h.load, turn: h.turn };
      } else land(h.x, clamp(h.y, ground.top - 8, ground.bottom), h.load);
    } else if (h.what === 'bucket' && h.moved) {
      // A full bucket turned over leaves a castle, or adds to the one below it. With less in it, it just stands there.
      const p = place(ground, kept.bucket.u, kept.bucket.v), below = underBucket();
      const made = !below && full >= 0.95 ? found(p.x, p.y) : undefined, k = below ?? made;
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
  front.addEventListener('pointerleave', () => { near = null; });
  front.addEventListener('pointerup', letGo);
  front.addEventListener('pointercancel', () => { hand = null; refresh(); });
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
