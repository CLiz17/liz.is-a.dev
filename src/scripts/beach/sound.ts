// Small sounds, made as they are needed. They answer a click, a tap or the pointer passing over the words, and never start by themselves.
let audio: AudioContext | null = null;
function ready() {
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') void audio.resume(); } catch { return null; }
  return audio;
}
/** One soft note that slides from one pitch to another. */
function note(a: AudioContext, at: number, from: number, to: number, long: number, loud: number) {
  const o = a.createOscillator(), g = a.createGain();
  o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + long);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  o.connect(g).connect(a.destination); o.start(at); o.stop(at + long + 0.05);
}
/** The boat's brass bell, struck twice. */
export function bell() {
  const a = ready(); if (!a) return;
  for (const t of [0, 0.34]) for (const [pitch, loud, long] of [[1046, 0.06, 1.5], [2093, 0.022, 0.9], [2820, 0.014, 0.5]] as const) note(a, a.currentTime + 0.02 + t, pitch, pitch * 0.998, long, loud);
}
/** A beach ball's soft bounce. */
export function boing() {
  const a = ready(); if (!a) return;
  note(a, a.currentTime + 0.01, 210, 120, 0.16, 0.09); note(a, a.currentTime + 0.01, 420, 260, 0.08, 0.02);
}
/** The turtle's little voice: two short rising notes. */
export function chirp() {
  const a = ready(); if (!a) return;
  note(a, a.currentTime + 0.02, 420, 560, 0.11, 0.05); note(a, a.currentTime + 0.15, 520, 760, 0.15, 0.05);
}
/** A wave running up the beach for `up` seconds, and gone again after `long`. */
export function swell(up: number, long: number) {
  const a = ready(); if (!a) return;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * long), a.sampleRate), data = buffer.getChannelData(0), t = a.currentTime;
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = buffer; f.type = 'lowpass';
  f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1300, t + up * 0.9); f.frequency.linearRampToValueAtTime(350, t + long);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + up * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + long);
  s.connect(f).connect(g).connect(a.destination); s.start(t);
}
