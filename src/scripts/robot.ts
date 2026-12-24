// A line follower like the real one: five sensors under the nose measure how far
// the line is from the middle, and PID control turns that error into steering.
type Point = { x: number; y: number };

const GAIN = { p: 1.7, i: 0.15, d: 0.16 };
const SENSORS = [-3, -1.5, 0, 1.5, 3]; // sideways position of each sensor, in cells
const NOSE = 6.2; // how far ahead of the centre the sensors sit, in cells
const STOPS = ['commit', 'build', 'test', 'deploy'];
const LOOP: [number, number][] = [
  [0.1, 0.5], [0.16, 0.26], [0.31, 0.24], [0.43, 0.46], [0.56, 0.5], [0.66, 0.27],
  [0.82, 0.24], [0.9, 0.5], [0.81, 0.79], [0.6, 0.83], [0.4, 0.77], [0.2, 0.83],
];

export function startRobot(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const reset = root.querySelector('button')!;
  const hint = root.querySelector<HTMLElement>('[data-hint]')!;
  const ctx = canvas.getContext('2d')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = 0, height = 0, cell = 10;
  let path: Point[] = [];
  let cells: { x: number; y: number; at: number }[] = [];
  let sketch: Point[] | null = null;
  let colours = { ink: '', soft: '', faint: '', accent: '', ground: '' };

  const bot = { x: 0, y: 0, angle: 0, error: 0, sum: 0, lost: 0, near: 0, wrongWay: 0, seen: [0, 0, 0, 0, 0] };

  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

  // Points spaced evenly along a closed line
  function even(points: Point[], gap: number) {
    const out: Point[] = [];
    let carry = 0;
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length]!;
      const length = distance(a, b);
      let t = carry;
      for (; t < length; t += gap) out.push({ x: a.x + ((b.x - a.x) * t) / length, y: a.y + ((b.y - a.y) * t) / length });
      carry = t - length;
    });
    return out;
  }

  function smooth(points: Point[], rounds: number) {
    let now = points;
    for (let r = 0; r < rounds; r++) {
      now = now.map((p, i) => {
        const a = now[(i - 1 + now.length) % now.length]!, b = now[(i + 1) % now.length]!;
        return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
      });
    }
    return now;
  }

  function setPath(points: Point[]) {
    path = points;
    const seen = new Map<string, { x: number; y: number; at: number }>();
    path.forEach((p, i) => {
      for (const [dx, dy] of [[0, 0], [0.5, 0.5]] as const) {
        const x = Math.floor(p.x / cell + dx), y = Math.floor(p.y / cell + dy);
        if (!seen.has(`${x},${y}`)) seen.set(`${x},${y}`, { x, y, at: i / path.length });
      }
    });
    cells = [...seen.values()];
  }

  function nearest(p: Point) {
    let best = 0, gap = Infinity;
    path.forEach((q, i) => { const d = distance(p, q); if (d < gap) { gap = d; best = i; } });
    return { index: best, gap };
  }

  // Joins the ends of a drawing. If they are far apart, the way back curves round
  // instead of running over the line that was just drawn.
  function close(points: Point[], length: number) {
    const a = points[0]!, b = points[points.length - 1]!, gap = distance(a, b);
    if (gap < length * 0.3) return points;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, centre = { x: width / 2, y: height / 2 + 20 };
    const across = { x: -(b.y - a.y) / gap, y: (b.x - a.x) / gap };
    const way = (centre.x - mid.x) * across.x + (centre.y - mid.y) * across.y < 0 ? -1 : 1;
    const bow = Math.min(gap * 0.4, height * 0.45) * way, edge = cell * 5;
    const back = [0.85, 0.5, 0.15].map((t, i) => ({
      x: Math.max(edge, Math.min(width - edge, a.x + (b.x - a.x) * t + across.x * bow * (i === 1 ? 1 : 0.8))),
      y: Math.max(edge + 60, Math.min(height - edge, a.y + (b.y - a.y) * t + across.y * bow * (i === 1 ? 1 : 0.8))),
    }));
    return [...points, ...back];
  }

  function defaultPath() {
    const corners = LOOP.map(([x, y]) => ({ x: x * width, y: y * height }));
    setPath(even(smooth(even(corners, 5), 260), 5));
  }

  function placeBot() {
    const a = path[0]!, b = path[3]!;
    Object.assign(bot, { x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x), error: 0, sum: 0, lost: 0 });
  }

  function step(dt: number) {
    const cos = Math.cos(bot.angle), sin = Math.sin(bot.angle);
    let total = 0, weighted = 0;
    SENSORS.forEach((side, i) => {
      const p = { x: bot.x + (cos * NOSE - sin * side) * cell, y: bot.y + (sin * NOSE + cos * side) * cell };
      const seen = Math.max(0, Math.min(1, 2 - nearest(p).gap / cell));
      bot.seen[i] = seen;
      total += seen;
      weighted += seen * side;
    });

    let turn: number, speed = 14 * cell;
    if (total > 0.15) {
      const error = weighted / total;
      bot.sum = Math.max(-2, Math.min(2, bot.sum + error * dt));
      turn = GAIN.p * error + GAIN.i * bot.sum + (GAIN.d * (error - bot.error)) / dt * 0.1;
      speed *= 1 - Math.min(0.55, Math.abs(error) * 0.18);
      bot.error = error;
      bot.lost = 0;
    } else {
      bot.lost += dt;
      if (bot.lost < 0.5) {
        turn = Math.sign(bot.error || 1) * 3.4; // swing back to the side it last saw the line
        speed *= 0.35;
      } else {
        const goal = path[(nearest(bot).index + 14) % path.length]!; // drive over to the track
        turn = 3 * wrap(Math.atan2(goal.y - bot.y, goal.x - bot.x) - bot.angle);
        speed *= 0.8;
      }
    }
    bot.angle += Math.max(-4.5, Math.min(4.5, turn)) * dt;
    bot.x += Math.cos(bot.angle) * speed * dt;
    bot.y += Math.sin(bot.angle) * speed * dt;
  }

  function progress(dt: number) {
    bot.near = nearest(bot).index;
    const a = path[bot.near]!, b = path[(bot.near + 4) % path.length]!;
    const along = Math.cos(Math.atan2(b.y - a.y, b.x - a.x) - bot.angle);
    bot.wrongWay = along < -0.5 ? bot.wrongWay + dt : 0;
    if (bot.wrongWay > 0.4) { setPath([...path].reverse()); bot.wrongWay = 0; } // drawn the other way round
  }

  function paint() {
    ctx.clearRect(0, 0, width, height);
    const square = (x: number, y: number, colour: string) => {
      ctx.fillStyle = colour;
      ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
    };
    const done = bot.near / path.length;
    for (const c of cells) square(c.x, c.y, c.at <= done ? colours.soft : colours.faint);

    ctx.font = '12px "Geist Mono Variable", monospace';
    ctx.textAlign = 'center';
    STOPS.forEach((name, i) => {
      const at = (i + 0.5) / STOPS.length;
      const p = path[Math.floor(at * path.length)]!;
      const x = Math.floor(p.x / cell), y = Math.floor(p.y / cell), passed = at <= done;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) square(x + dx, y + dy, passed ? colours.accent : colours.soft);
      ctx.fillStyle = passed ? colours.ink : colours.soft;
      const above = y * cell - cell * 2 > 74;
      ctx.fillText(name, Math.max(28, Math.min(width - 28, (x + 0.5) * cell)), above ? y * cell - cell * 2 : (y + 4) * cell + 6);
    });

    if (sketch) {
      ctx.strokeStyle = colours.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      sketch.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(bot.x, bot.y);
    ctx.rotate(bot.angle);
    for (let ahead = -5; ahead <= 7; ahead++) for (let side = -4; side <= 4; side++) {
      const colour = part(ahead, side);
      if (colour) square(ahead - 0.5, side - 0.5, colour);
    }
    ctx.restore();
  }

  // What the robot looks like at a spot: `ahead` counts cells tail to nose, `side` left to right
  function part(ahead: number, side: number) {
    const s = Math.abs(side);
    if (ahead >= 6) {
      if (ahead === 6) return colours.ink;
      return s % 2 === 0 && (bot.seen[side / 2 + 2] ?? 0) > 0.35 ? '#ffe14a' : colours.soft;
    }
    if (ahead >= 4) return s === 0 ? colours.ink : '';
    if (s === 4) return ahead >= -3 && ahead <= 1 ? colours.ink : '';
    if (s === 3 && (ahead === 3 || ahead === -5)) return ''; // rounded corners
    if (s <= 1 && ahead >= -4 && ahead <= -3) return '#ffe14a'; // battery
    if (s <= 1 && ahead >= 0 && ahead <= 2) return '#7d0a47'; // the Arduino
    return colours.accent;
  }

  function readColours() {
    const css = getComputedStyle(document.documentElement);
    for (const key of Object.keys(colours) as (keyof typeof colours)[]) colours[key] = css.getPropertyValue(`--${key}`).trim();
  }

  function resize() {
    const box = root.getBoundingClientRect();
    if (!box.width || (box.width === width && box.height === height)) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    width = box.width;
    height = box.height;
    cell = width < 640 ? 6 : 9;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    defaultPath();
    placeBot();
    reset.hidden = true;
    hint.hidden = false;
    if (still) for (let i = 0; i < 400; i++) step(1 / 120);
    progress(0);
    paint();
  }

  const at = (e: PointerEvent): Point => ({ x: e.offsetX, y: e.offsetY });
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); sketch = [at(e)]; });
  canvas.addEventListener('pointermove', (e) => {
    if (sketch && distance(sketch[sketch.length - 1]!, at(e)) > 3) { sketch.push(at(e)); if (still) paint(); }
  });
  const finish = () => {
    if (sketch) {
      const length = sketch.reduce((sum, p, i) => (i ? sum + distance(p, sketch![i - 1]!) : 0), 0);
      if (length > cell * 30) {
        setPath(even(smooth(even(close(sketch, length), 5), 90), 5));
        bot.lost = 0;
        reset.hidden = false;
        hint.hidden = true;
        if (still) placeBot();
      }
      sketch = null;
      paint();
    }
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', () => { sketch = null; });
  reset.addEventListener('click', () => { defaultPath(); reset.hidden = true; hint.hidden = false; if (still) { placeBot(); paint(); } });

  readColours();
  new MutationObserver(() => { readColours(); paint(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  new ResizeObserver(resize).observe(root);
  resize();

  if (!still) {
    let last = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (path.length) {
        for (let i = 0; i < 4; i++) step(dt / 4 || 1e-4);
        progress(dt);
        paint();
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
