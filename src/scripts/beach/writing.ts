// Words pressed into the sand for good. The page's own text says what they are and where they go,
// and nothing on the beach moves them. Castles stand behind them.

const PAD = 12; // room around a word for its pale edge
const sheet = () => { const canvas = document.createElement('canvas'); return { canvas, c: canvas.getContext('2d')! }; };

interface Word {
  letters: { char: string; font: string; x: number }[];
  link: boolean; width: number; x: number; y: number; atX: number; atY: number; // atX, atY: its place on the sheet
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
        const link = !!parent.closest('a');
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
          words.push({ letters, link, width: end - start, x: start - origin.left, y: y - origin.top, atX: 0, atY: 0 });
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
      // By day solid dark lettering, with a lit lip along the lower edge and a little pale sand around it
      const { c } = day;
      write(day, '#3a2110', 0);
      c.globalCompositeOperation = 'destination-over'; write(day, '#fff4d6', 1.2); write(day, '#f8e6bf', 0, 5, '#f8e6bf');
      c.globalCompositeOperation = 'source-over';
      // At night, plain white
      write(dark, '#ffffff', 0);
      write(foam, '#ffffff', 0, 5, '#05384f'); write(foam, '#ffffff', 0);
    },
    /** `under` is how far the sea covers the words, 0 to 1. By day they turn white there, like foam. */
    draw(c: CanvasRenderingContext2D, night: number, under: number) {
      const put = (s: typeof day, w: Word, alpha: number) => {
        if (alpha <= 0.01) return;
        const wide = w.width + PAD * 2, high = tall + PAD * 2;
        c.globalAlpha = Math.min(1, alpha);
        c.drawImage(s.canvas, w.atX * ratio, w.atY * ratio, wide * ratio, high * ratio, w.x - PAD, w.y - PAD, wide, high);
      };
      // The words change over quickly in the middle of the sunset, so they never look faint
      night = Math.max(0, Math.min(1, (night - 0.42) / 0.16));
      c.save();
      for (const w of words) {
        put(day, w, (1 - night) * (1 - under)); put(foam, w, (1 - night) * under);
        put(dark, w, night);
      }
      c.restore();
    },
  };
}

