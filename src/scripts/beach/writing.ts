// Words pressed into the sand for good. The page's own text says what they are and where they go,
// and nothing on the beach moves them. Castles stand behind them.

const PAD = 12, SOFT = 0.86; // PAD: room around a word for its glow. SOFT: how strong the quieter lines are
const sheet = () => { const canvas = document.createElement('canvas'); return { canvas, c: canvas.getContext('2d')! }; };

interface Word {
  letters: { char: string; font: string; x: number }[];
  link: boolean; soft: boolean; width: number; x: number; y: number; atX: number; atY: number; // atX, atY: its place on the sheet
}

/** A tile of loose grains, taken out of every letter so the sand shows through. */
function grains(ratio: number) {
  const { canvas, c } = sheet(), size = 160;
  canvas.width = canvas.height = size * ratio;
  c.scale(ratio, ratio);
  for (let i = 0; i < size * size * 0.2; i++) {
    c.globalAlpha = 0.3 + Math.random() * 0.45;
    const r = 0.7 + Math.random() * 0.6;
    c.fillRect(Math.random() * size, Math.random() * size, r, r);
  }
  return canvas;
}

export function createWriting(source: HTMLElement) {
  const day = sheet(), dark = sheet(), foam = sheet();
  let words: Word[] = [], tall = 0, ratio = 1;

  return {
    /** The area the words cover. */
    get area() {
      return {
        left: Math.min(...words.map((w) => w.x)), right: Math.max(...words.map((w) => w.x + w.width)),
        top: Math.min(...words.map((w) => w.y)), bottom: Math.max(...words.map((w) => w.y + tall)),
      };
    },
    /** Whether a point is on a word. */
    over: (x: number, y: number) => words.some((w) => x > w.x - 6 && x < w.x + w.width + 6 && y > w.y - 2 && y < w.y + tall + 2),
    /** Reads the text on the page and draws each word, for day, for night and for under water. */
    measure(origin: DOMRect, pixels: number) {
      const box = source.getBoundingClientRect(), style = getComputedStyle(source), size = parseFloat(style.fontSize);
      if (!box.width) return;
      ratio = pixels;
      const range = document.createRange(), walk = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
      words = [];
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const parent = node.parentElement!, s = getComputedStyle(parent), text = node.textContent!;
        const link = !!parent.closest('a'), soft = !!parent.closest('[data-soft]');
        day.c.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        const font = day.c.font;
        // Words tied by a non-breaking space stay together, like a two-word name
        for (const part of text.matchAll(/[^\S\u00a0]+|[\S\u00a0]+/g)) {
          if (!part[0].trim()) continue;
          const letters: Word['letters'] = [];
          let start = 0, end = 0, y = 0;
          for (let i = 0; i < part[0].length; i++) {
            range.setStart(node, part.index + i); range.setEnd(node, part.index + i + 1);
            const r = range.getBoundingClientRect();
            if (!i) { start = r.left; y = r.top; tall = r.height; }
            letters.push({ char: part[0][i]!, font, x: r.left - start }); end = r.right;
          }
          words.push({ letters, link, soft, width: end - start, x: start - origin.left, y: y - origin.top, atX: 0, atY: 0 });
        }
      }
      // Every word gets its own place on the sheet, with room for its glow
      const row = tall + PAD * 2;
      let x = 0, y = 0;
      for (const w of words) { if (x + w.width + PAD * 2 > 1000) { x = 0; y += row; } w.atX = x; w.atY = y; x += Math.ceil(w.width + PAD * 2); }
      for (const s of [day, dark, foam]) { s.canvas.width = 1000 * ratio; s.canvas.height = Math.ceil((y + row) * ratio); }
      const write = ({ c }: typeof day, colour: string, down: number, blur = 0, glow = 'transparent') => {
        c.setTransform(ratio, 0, 0, ratio, 0, 0);
        c.fillStyle = colour; c.shadowColor = glow; c.shadowBlur = blur * ratio;
        for (const w of words) {
          c.font = w.letters[0]!.font;
          const base = w.atY + PAD + c.measureText('x').fontBoundingBoxAscent;
          for (const l of w.letters) c.fillText(l.char, w.atX + PAD + l.x, base + down);
          if (w.link) c.fillRect(w.atX + PAD, base + size * 0.2 + down, w.width, 1);
        }
        c.shadowBlur = 0;
      };
      // By day a groove cut into the sand: dark under its upper edge, with a paler floor and loose grains in it
      const tile = grains(ratio), { c } = day;
      const loosen = (on: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
        on.setTransform(1, 0, 0, 1, 0, 0); on.globalCompositeOperation = 'destination-out';
        on.fillStyle = on.createPattern(tile, 'repeat')!; on.fillRect(0, 0, canvas.width, canvas.height);
      };
      write(day, '#4f2f16', 0);
      c.globalCompositeOperation = 'source-atop'; write(day, '#80542d', 1);
      c.globalAlpha = 0.6; loosen(c, day.canvas); c.globalAlpha = 1;
      // Behind it, the lit lip along the lower edge, and a little pale sand to stand clear of a castle's door
      c.globalCompositeOperation = 'destination-over'; write(day, '#fff4d6', 1.3); write(day, '#f6dfb0', 0.6, 4, '#f3dcaa');
      c.globalCompositeOperation = 'source-over';
      write(dark, '#0a0d1c', -0.7); write(dark, '#a5ecff', 0, 6, '#0aa5e6');
      write(foam, '#ffffff', 0, 5, '#05384f'); write(foam, '#ffffff', 0);
      for (const [s, colour] of [[dark, '#a5ecff'], [foam, '#ffffff']] as const) {
        loosen(s.c, s.canvas);
        // Letters this small would lose whole strokes to the grain, so part of it is filled back in
        s.c.globalCompositeOperation = 'source-over'; s.c.globalAlpha = 0.45; write(s, colour, 0); s.c.globalAlpha = 1;
      }
    },
    /** `under` is how far the sea covers the words, 0 to 1. By day they turn white there, like foam. */
    draw(c: CanvasRenderingContext2D, night: number, under: number, time: number, hand: { x: number; y: number } | null) {
      const put = (s: typeof day, w: Word, alpha: number) => {
        if (alpha <= 0.01) return;
        const wide = w.width + PAD * 2, high = tall + PAD * 2;
        c.globalAlpha = Math.min(1, alpha * (w.soft ? SOFT : 1));
        c.drawImage(s.canvas, w.atX * ratio, w.atY * ratio, wide * ratio, high * ratio, w.x - PAD, w.y - PAD, wide, high);
      };
      c.save();
      for (const w of words) {
        put(day, w, (1 - night) * (1 - under)); put(foam, w, (1 - night) * under);
        put(dark, w, night * (0.86 + 0.08 * Math.sin(time * 1.1)));
        // At night the words brighten around the hand
        if (night < 0.05 || !hand) continue;
        const far = Math.hypot(hand.x - clampTo(hand.x, w.x, w.x + w.width), hand.y - w.y - tall / 2);
        if (far < 90) { c.globalCompositeOperation = 'lighter'; put(dark, w, night * (1 - far / 90)); c.globalCompositeOperation = 'source-over'; }
      }
      c.restore();
    },
  };
}
const clampTo = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
