import { createScene, type Drop } from './scene';
import { createSand, type Sand } from './sand';
import { createWriting, type Block } from './writing';
import { castleHeight, castleWidth, createPainter, place, TALLEST, type Castle, type Ground } from './castle';

// Where the sea and the sand begin, as fractions of the height. The writing's place in index.astro follows these.
let HORIZON = 0.38, SHORE = 0.52, DRY = SHORE + 0.05;
const STORE = 'beach-2', MOST = 24, isPhone = () => innerWidth < 640;
/** Sand needed for a castle to rise, before allowing for the size of the screen. */
const ENOUGH = 5200;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k: number) => k * k * (3 - 2 * k);
const settle = (k: number) => (k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2); // overshoots a little

type Spot = { u: number; v: number };
interface Kept { castles: Castle[]; bucket: Spot; spade: Spot }
interface Grain { x: number; y: number; up: number; vx: number; vy: number; rise: number; size: number; tone: number }

function load(): Kept {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null');
    if (Array.isArray(saved?.castles) && saved.bucket && saved.spade) return saved;
  } catch { /* nothing saved, or a private window */ }
  return isPhone()
    ? { castles: [{ u: 0.8, v: 0.98, stage: 1 }], bucket: { u: 0.14, v: 0.98 }, spade: { u: 0.36, v: 0.97 } }
    : { castles: [{ u: 0.8, v: 0.36, stage: 2 }], bucket: { u: 0.67, v: 0.62 }, spade: { u: 0.92, v: 0.6 } };
}

export function startBeach(root: HTMLElement) {
  const [back, front] = root.querySelectorAll('canvas') as unknown as [HTMLCanvasElement, HTMLCanvasElement];
  const said = root.querySelector('[data-said]')!;
  const c = front.getContext('2d')!, paintScene = createScene(back), painter = createPainter(c);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const isNight = () => document.documentElement.dataset.theme !== 'light';

  // Sand heaped up on or near the words, before it becomes a castle
  let piles: { x: number; y: number }[] = [];
  const kept = load(), writing = createWriting(root.parentElement!.querySelector<HTMLElement>('[data-writing]')!);
  let width = 0, height = 0, scale = 1, ground: Ground, sand: Sand;
  let near: { x: number; y: number } | null = null; // the visitor's pointer
  let clock = 8, last = 0, night = isNight() ? 1 : 0, tideAt = -1, wet = 0, slow = 0, queued = false;
  let drops: Drop[] = [], grains: Grain[] = [];
  let thrown: { x: number; y: number; up: number; vx: number; vy: number; rise: number; load: number; turn: number } | null = null;
  const born = new WeakMap<Castle, number[]>(), sinking = new WeakMap<Castle, number>(), store = new WeakMap<Castle, number>();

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
    if (before === `${width} ${height}`) return;
    sand = createSand(width, SHORE * height, height);
    // A few low heaps, so the beach already looks played with
    for (const [u, v, k] of (isPhone() ? [[0.58, 0.96, 0.4]] : [[0.62, 0.9, 0.45], [0.93, 0.12, 0.3], [0.78, 0.92, 0.35]]) as [number, number, number][]) {
      const p = place(ground, u, v);
      sand.pour(p.x, p.y, 30 * p.s, enough() * k);
    }
    for (const k of kept.castles) { const p = place(ground, k.u, k.v); sand.pour(p.x, p.y + 4 * p.s, castleWidth(k, p.s) * 0.62, enough() * 0.3); }
    for (let i = 0; i < 60; i++) sand.settle(0);
  }

  /** Everything the words have to go around. */
  function standing() {
    const blocks: Block[] = [];
    for (const k of kept.castles) {
      if (sinking.has(k)) continue;
      const { x, y, s } = place(ground, k.u, k.v), half = castleWidth(k, s) * 0.5;
      blocks.push({ left: x - half - 16 * s, right: x + half + 12 * s, top: y - castleHeight(k, s) - 4, bottom: y + 14 * s });
    }
    for (const toy of ['bucket', 'spade'] as const) {
      if (hand?.what === toy) continue;
      const { x, y, s } = place(ground, kept[toy].u, kept[toy].v);
      blocks.push({ left: x - 34 * s, right: x + 34 * s, top: y - 74 * s, bottom: y + 8 * s });
    }
    const s = ground.unit;
    piles = piles.filter((p) => sand.heap(p.x, p.y, 40 * s) > enough() * 0.12);
    for (const p of piles) blocks.push({ left: p.x - 46 * s, right: p.x + 46 * s, top: p.y - 40 * s, bottom: p.y + 24 * s });
    return blocks;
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
    const words = () => writing.draw(c, night, clamp((tide - 0.1) / 0.4), clock, hand ?? near);
    if (!writing.covered) words();
    painter.setLight(night, clock);
    const things = kept.castles.map((k) => {
      const { x, y, s } = place(ground, k.u, k.v);
      return { y, draw: () => painter.castle(k, x, y, s, {
        grow: (stage) => (still.matches ? 1 : settle(clamp((clock - (born.get(k)?.[stage] ?? -9)) / 0.55))),
        sink: ease(clamp((clock - (sinking.get(k) ?? Infinity)) / 1.1)),
      }) };
    });
    for (const toy of ['bucket', 'spade'] as const) {
      const { x, y, s } = place(ground, kept[toy].u, kept[toy].v), held = hand?.what === toy;
      const size = s * 1.15;
      things.push({ y: y + (held ? 4 : 0), draw: () => (toy === 'bucket' ? painter.bucket(x, y, size, held ? 26 * s : 0, held ? 0.35 : 0) : painter.spade(x, y, size, held)) });
    }
    if (hand?.what === 'sand' && hand.load > 0) { const h = hand; things.push({ y: h.y + 6, draw: () => painter.ball(h.x, h.y, radius(h.load), h.turn) }); }
    if (thrown) { const t = thrown; things.push({ y: t.y, draw: () => painter.ball(t.x, t.y, radius(t.load), t.turn, t.up) }); }
    for (const t of things.sort((a, b) => a.y - b.y)) t.draw();
    if (writing.covered) words();
    painter.grains(grains);
  }

  function puff(x: number, y: number, count: number, force: number, up = 0) {
    if (still.matches) return;
    for (let i = 0; i < count && grains.length < 500; i++) {
      const a = Math.random() * Math.PI * 2, k = force * (0.3 + Math.random());
      grains.push({ x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 3, up: up + Math.random() * 6, vx: Math.cos(a) * k, vy: Math.sin(a) * k * 0.4, rise: k * (0.6 + Math.random()), size: 1 + Math.random() * 1.4, tone: Math.floor(Math.random() * 3) });
    }
  }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(kept)); } catch { /* private window */ }
    refresh();
  }
  const spot = (x: number, y: number) => ({ u: clamp(x / width, 0.03, 0.97), v: clamp((y - ground.top) / (ground.bottom - ground.top)) });
  const castleAt = (x: number, y: number, room = 0) => [...kept.castles].sort((a, b) => b.v - a.v).find((k) => {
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
    save();
    return true;
  }
  function found(x: number, y: number) {
    if (kept.castles.length >= MOST) { said.textContent = 'The beach is full.'; return; }
    const k: Castle = { ...spot(x, y), stage: 0 };
    kept.castles.push(k);
    raise(k);
  }

  /** Sand comes down at a point. It feeds a castle already there, or heaps up until there is enough for one. */
  function land(x: number, y: number, amount: number) {
    const s = ground.unit, near = castleAt(x, y, 10 * s);
    puff(x, y, clamp(amount / 160, 6, 40), 60 * s);
    if (near && near.stage < TALLEST) {
      const has = (store.get(near) ?? 0) + amount;
      store.set(near, has);
      if (has > enough() * 0.8) raise(near);
      else { const p = place(ground, near.u, near.v); sand.pour(p.x, p.y + 6 * s, castleWidth(near, p.s) * 0.6, amount * 0.4); }
      return;
    }
    sand.pour(x, y, radius(amount) * 0.95, amount);
    if (!piles.some((p) => Math.hypot(p.x - x, p.y - y) < 26 * s)) piles = [...piles, { x, y }].slice(-12);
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

    writing.flow(standing(), { right: width - 20, bottom: height - 10 }, still.matches ? Infinity : dt);
    const tide = tideNow();
    wet = Math.max(tide, wet - dt / 14);
    // The sea keeps its own edge smooth
    sand.wash((SHORE + 0.03 + tide * (1.12 - SHORE)) * height, 1 - Math.exp(-dt * (tide > 0 ? 5 : 0.8)));
    if (tideAt < 0) return;
    const line = (SHORE + 0.02 + tide * (1.12 - SHORE)) * height;
    for (const k of kept.castles) if (!sinking.has(k) && place(ground, k.u, k.v).y < line) sinking.set(k, clock);
    kept.castles = kept.castles.filter((k) => clock - (sinking.get(k) ?? Infinity) < 1.1);
    if (clock - tideAt > 7.6) { tideAt = -1; save(); }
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
    said.textContent = 'The tide comes in and clears the beach.';
    if (still.matches) { kept.castles = []; sand.wash(height, 1); save(); } else tideAt = clock;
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
      } else if (hand.what === 'spade') {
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
      // Turn the bucket over: it leaves a tower, and waits beside it
      const p = place(ground, kept.bucket.u, kept.bucket.v), near = castleAt(p.x, p.y, 8);
      if (near) raise(near); else found(p.x, p.y);
      const k = near ?? kept.castles.at(-1)!, at = place(ground, k.u, k.v), gap = castleWidth(k, at.s) * 0.5 + 36 * at.s;
      kept.bucket = spot(at.x + (at.x + gap > width - 24 ? -gap : gap), at.y + 12 * at.s);
    }
    if (h.what === 'sea') front.style.cursor = 'default';
    save();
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
