import type { Sand } from './sand';

// The sky, sea and sand, painted by one WebGL shader. `night` runs 0 (day) to 1 (night).

const vertex = `attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }`;

const fragment = `
precision highp float;
uniform vec2 size;      // in CSS pixels
uniform float scale;    // canvas pixels per CSS pixel
uniform float time, night, horizon, shore, tide;
uniform float high, soak, ebb, left, seed; // how far a wave has come, how wet that sand still is, whether it is running back, the foam it leaves, and which wave it is
uniform vec2 sun;       // fraction of the width and height
uniform vec4 drops[10]; // x, y, age, strength
uniform sampler2D field; // the sand: height, slope across, slope down, and freshly moved (to .2), damp (above that)
uniform float fieldTop, peak;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0., a = .5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; }
  return v;
}

vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
/** Thin lines between drifting cells, the net that foam makes on water. */
float net(vec2 p, float width) {
  p += (vec2(noise(p * 1.3 + 4.), noise(p * 1.3 + 19.)) - .5) * .9;
  vec2 i = floor(p), f = fract(p);
  float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), o = .5 + .42 * sin(time * .35 + 6.2832 * hash2(i + g));
    float d = length(g + o - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return 1. - smoothstep(width * .1, width, b - a);
}

float shape(float u) { return (noise(vec2(u * 2.2, time * .04)) - .5) * .04 + (noise(vec2(u * 6.8, u * 4.1 + 3.)) - .5) * .01; }
/** How far through its run each stretch of the edge is: water rushes up the sand, slows, and slides back for longer. */
float turnOf(float u) { return fract(time * .066 + noise(vec2(u * 1.1, 7.)) * .55); }
/** Where the sea ends when no wave is running up the beach. Thin tongues of water run ahead of the rest. */
float restline(float u) {
  float k = turnOf(u), run = smoothstep(0., .42, k) * (1. - smoothstep(.44, 1., k)), n = floor(time * .066 + noise(vec2(u * 1.1, 7.)) * .55);
  float tongues = noise(vec2(u * 6.5, n * 3.7)) * .6 + noise(vec2(u * 14., n * 5.1 + 40.)) * .30 + noise(vec2(u * 27., n * 2.3 + 80.)) * .10;
  return shore + shape(u) + run * (.014 + .036 * tongues);
}
/** A wave does not come up the beach in one straight row: some stretches of it run further than others. */
float lobes(float u, float up) { return smoothstep(0., .3, up) * ((noise(vec2(u * 1.9, seed * 3.7 + 31.)) - .5) * .085 + (noise(vec2(u * 5.3, seed * 5.9 + 47.)) - .5) * .034); }
float waterline(float u) { return restline(u) + tide * (1.12 - shore) + lobes(u, tide); }
/** Froth on thin water: rows of bubbles that hang together where there is plenty, and tear into threads and specks where there is little. */
float froth(vec2 q, float much) {
  if (much <= .01) return 0.;
  vec2 p = q + (vec2(noise(q / 34. + time * .05), noise(q / 34. + 9. - time * .04)) - .5) * vec2(40., 18.);
  float clumps = noise(p / vec2(64., 20.)) * .55 + noise(p / vec2(21., 9.) + 3.) * .45, grain = noise(p / 2.6) * .6 + noise(p / 1.2) * .4;
  float web = net(p / vec2(22., 9.5), .12 + .55 * much), here = smoothstep(.0, .34, much * 1.15 - clumps * .85);
  return clamp(max(web * here, smoothstep(.62, 1.05, much + (grain - .5) * .5)) * (.62 + .65 * grain), 0., 1.);
}
/** Foam that a wave lets go of as it runs back. It lies still on the sand and breaks up into less and less. */
float strand(vec2 q) { return froth(vec2(q.x, q.y * 1.15), .06 + .34 * left) * min(1., left * 1.6); }

vec3 skyAt(vec2 q, float u) {
  float y = clamp(q.y / (horizon * size.y), 0., 1.);
  float dusk = 4. * night * (1. - night);
  vec3 day = mix(vec3(.20, .56, .86), vec3(.80, .93, .96), pow(y, 1.5));
  vec3 dark = mix(vec3(.004, .007, .024), vec3(.026, .055, .125), pow(y, 2.4));
  vec3 col = mix(day, dark, night);
  col = mix(col, mix(vec3(.42, .30, .52), vec3(1., .56, .33), pow(y, 1.4)), dusk * .85);

  vec2 s = (q - sun * size) / size.y;
  float d = length(s);
  float rise = smoothstep(.5, 1., night), set = 1. - smoothstep(.2, .5, night);
  vec3 warm = mix(vec3(1., .97, .86), vec3(1., .72, .42), dusk);
  col = mix(col, warm, exp(-d * 6.) * .85 * set);
  col = mix(col, mix(vec3(1., .995, .95), vec3(1., .80, .50), dusk), mix(max(smoothstep(.052, .026, d), exp(-max(d - .030, 0.) * 34.) * .72), smoothstep(.044, .041, d), dusk) * step(night, .5));
  float disc = smoothstep(.036, .034, d) * step(.5, night);
  col += vec3(.45, .6, .85) * exp(-d * 9.) * .28 * rise;

  // Small stars, most of them faint and a few brighter. The constellation in sky.ts is a little brighter than these
  float clear = (1. - pow(y, 3.) * .8) * smoothstep(.955, .90, y);
  clear *= max(smoothstep(170., 200., abs(q.x - size.x * .5)), smoothstep(20., 34., abs(q.y - 43.))); // the menu
  vec2 cell = q / 23., id = floor(cell), r = hash2(id + 3.1);
  float h = hash(id), l = length((fract(cell) - .5 - (r - .5) * .7) * 23.);
  float twinkle = .8 + .2 * sin(time * (.6 + h * 1.4) + h * 60.);
  vec3 stars = mix(vec3(.70, .84, 1.), vec3(1., .92, .80), step(.72, r.y)) * smoothstep(.95 + pow(r.x, 5.) * .85, .1, l) * twinkle * step(.3, h) * (.24 + .34 * r.y + .5 * pow(r.x, 5.));
  float band = smoothstep(.42, .78, fbm(vec2(u * 1.4 + q.y / size.y * 1.8, q.y / size.y * 3. - u)));
  col += (stars * clear + band * vec3(.022, .03, .055) * (1. - y)) * rise * (1. - disc);
  col = mix(col, vec3(.93, .94, .90) - (fbm(s * 38. + 4.) - .5) * .32, disc);

  // Clouds, thicker towards the horizon
  vec2 at = vec2(u * 1.7 + time * .008, q.y / size.y * 6.5);
  vec2 torn = at * 3.1 + vec2(noise(at * 3.4 + 5.), noise(at * 3.4 + 17.)) * 1.1;
  float bulk = fbm(at), wisp = bulk > .34 && y > .1 ? fbm(torn) : 0., c = bulk * .74 + wisp * .30;
  float body = smoothstep(.50, .74, c);
  c = body * smoothstep(.1, .6, y) * smoothstep(1.02, .85, y);
  vec3 puff = mix(vec3(1.), vec3(.06, .095, .17), night);
  puff *= 1. - vec3(.17, .12, .07) * smoothstep(.62, .86, bulk * .74 + wisp * .30) * (1. - night); // greyer where it is thick
  puff = mix(puff, vec3(1., .68, .55), dusk * .8);
  return mix(col, puff, c * mix(.85, .45, night));
}

/** A layer of drawn grains: small round dots, one to a cell, some cells left empty. */
float dots(vec2 q, float pitch, float size, float share) {
  vec2 id = floor(q / pitch), r = hash2(id + pitch);
  vec2 p = (fract(q / pitch) - .5 - (r - .5) * .6) * pitch;
  return (1. - smoothstep(size - .5, size + .5, length(p * vec2(1., 1.25)))) * step(1. - share, hash(id + 17.3));
}

/** Fine sand: soft dunes, faint ripples from the wind, and grains. */
vec3 sandAt(vec2 q, float u, float line, vec4 dug) {
  float v = q.y / size.y, depth = 1. / (v - horizon + .12), near = smoothstep(shore, 1., v);
  vec3 mid = mix(vec3(.965, .835, .610), vec3(.105, .120, .205), night);
  vec3 pale = mix(vec3(1., .915, .735), vec3(.165, .190, .305), night);
  vec3 deep = mix(vec3(.880, .700, .475), vec3(.062, .072, .138), night);
  vec3 deeper = mix(vec3(.765, .560, .365), vec3(.034, .040, .088), night);
  float dusk = 4. * night * (1. - night);
  mid = mix(mid, vec3(.94, .63, .45), dusk * .6); pale = mix(pale, vec3(1., .75, .53), dusk * .6);
  deep = mix(deep, vec3(.80, .48, .36), dusk * .5); deeper = mix(deeper, vec3(.60, .34, .28), dusk * .45);

  // Wide, soft dunes
  float dune = fbm(vec2(u * depth * .8, depth * 2.6));
  vec3 col = mix(mid, pale, smoothstep(.46, .72, dune) * .75);
  col = mix(col, deep, smoothstep(.48, .24, dune) * .42);
  // Ripples left by the wind, lit from the right, where the sand is open to it
  float bend = depth * 26. + fbm(vec2(u * depth * .55, depth * 1.4)) * 3.4, open = smoothstep(.48, .74, noise(vec2(u * depth * 1.3 + 3., depth * 2.)));
  float wave = sin(bend * 6.2832) + .3 * sin(bend * 12.566 + 1.2);
  col = mix(col, wave > 0. ? pale : deep, abs(wave) * open * mix(.05, .11, near));

  // Dug and heaped sand, lit from the right
  float pooled = smoothstep(.93, .955, dug.w);
  vec2 slope = (dug.yz - .5) * 2.5; slope.y *= 1. - pooled; // under water it is the depth
  float facing = -slope.x * .85 + slope.y * .30 + (noise(q / 15.) - .5) * .12;
  float raised = smoothstep(2.5, 4., dug.x * 124. - 24.);
  vec3 lit = mix(vec3(1., .94, .78), vec3(.215, .245, .380), night);
  lit = mix(lit, vec3(1., .79, .57), dusk * .75);
  facing += raised * .10;
  col = mix(col, mix(mid, pale, .62), raised);
  col = mix(col, deep, smoothstep(-2.6, -4.4, dug.x * 124. - 24.) * .62); // what is dug lies in shade, whichever way it runs
  col = mix(col, mix(pale, lit, raised), smoothstep(.0, .30, facing - raised * .16));
  col = mix(col, deep, smoothstep(.0, .34, -facing) * .95);
  col = mix(col, deeper, smoothstep(.40, .90, -facing) * .5);

  // Grains, coarser towards the front, with a few dark and bright ones among them
  float speck = noise(q) + noise(q * 2.3 + 7.) * .7 - .85;
  col *= 1. + speck * mix(.10, .17, near) * mix(1., 1.3, night) + (fbm(q / 46.) - .5) * .07;
  col = mix(col, deeper, dots(q + 3. * vec2(noise(q / 19.), noise(q / 23. + 8.)), 11., mix(.45, .75, near), .30) * .42);
  col = mix(col, mix(vec3(1., .98, .90), vec3(.225, .255, .390), night), dots(q + 97., 13., mix(.45, .75, near), .30) * (.6 - .3 * night));

  // Wet sand, with a clean wavy edge and a paler line of water still on it
  float usual = shore + shape(u) + .052, reach = usual + (noise(vec2(u * 9., 2.)) - .5) * .012;
  float damp = 1. - smoothstep(-.007, .009, v - reach), half1 = 1. - smoothstep(-.006, .012, v - reach - .010);
  // Where a wave has been, it stays dark and then dries in patches, the highest part first
  float most = shore + shape(u) + lobes(u, high) + high * (1.16 - shore) + (noise(vec2(u * 9., 2.)) - .5) * .02;
  if (soak > 0. && v < most) {
    float dry = clamp((v - usual) / max(most - usual, .01), 0., 1.) * .5 + fbm(vec2(u * 6. + v * 7., v * 13. - u * 4.)) * .5;
    damp = max(damp, smoothstep(-.09, .09, soak * 1.35 - .15 - dry));
    half1 = max(half1, smoothstep(-.11, .11, soak * 1.35 - .05 - dry));
  }
  vec3 soaked = mix(vec3(.800, .625, .440), vec3(.030, .058, .115), night);
  col = mix(col, mix(deep, soaked, .4), half1 * .5);
  vec3 wetCol = mix(soaked, deep, smoothstep(.46, .72, dune) * .4);
  wetCol *= 1. + speck * .09;
  wetCol = mix(wetCol, deeper, smoothstep(.12, .16, -facing) * .7);
  wetCol = mix(wetCol, mid, smoothstep(.12, .16, facing) * .6);
  damp = max(damp, smoothstep(.34, .42, dug.w + (noise(q / 11.) - .5) * .16) * mix(.45, 1., smoothstep(.3, .8, dug.w)));
  // The water has only just left this sand, so it still shines with the sky, in streaks that run down to the sea
  float behind = max(v - line, 0.), fresh = exp(-behind * mix(34., 9., ebb)) * mix(.55, 1., noise(vec2(u * 26., v * 9. - time * .02)));
  float wide = 1. - smoothstep(.2, .5, abs(noise(vec2(u * 5., v * 22.)) - .5));
  vec3 sheen = mix(mix(vec3(.93, .92, .86), vec3(.05, .13, .22), night), vec3(.96, .70, .56), dusk * .75);
  wetCol = mix(wetCol, sheen, fresh * (.34 + .22 * wide + .14 * ebb) * (1. - smoothstep(.2, .6, abs(facing))));
  // The edge of the water stands a little proud of the sand, and throws a thin shadow
  wetCol *= 1. - .22 * step(line, v) * exp(-behind * size.y / 2.6) * (1. - night) * (1. - ebb);
  // Near the water the sand is darker, with black sand among it: long streaks that the waves have sorted, and loose dark grains
  float shoreK = smoothstep(usual + .075, usual - .035, v + (noise(vec2(u * 5. + 3., u * 2.)) - .5) * .03);
  wetCol *= 1. - vec3(.17, .19, .20) * shoreK * (1. - .5 * night);
  float lie = v * 58. + noise(vec2(u * 3.1, v * 8.)) * 5. + noise(vec2(u * 11., v * 20.)) * 1.4;
  float streak = smoothstep(.48, .78, noise(vec2(u * 4. + lie * .15, lie)) * .72 + noise(vec2(u * 23., lie * 2.3)) * .28) * smoothstep(.26, .56, fbm(vec2(u * 2.6 + 7., v * 9.)));
  float black = shoreK * clamp(streak * (.55 + .75 * noise(q / 1.5)) * .72 + smoothstep(.45, 1., hash(floor(q * 1.6) + 31.)) * .20 * smoothstep(.3, .7, fbm(vec2(u * 4., v * 24.))), 0., .8);
  wetCol = mix(wetCol, mix(vec3(.20, .165, .15), vec3(.010, .013, .030), night), black);
  col = mix(col, wetCol, max(damp, shoreK * .55));
  if (left > 0. && v < most) col = mix(col, mix(vec3(1., .99, .95), vec3(.10, .42, .56), night), strand(q) * smoothstep(0., .02, most - v) * .85);
  // Water standing in a trench: the wet sand shows through where it is shallow, and the sky lies on top, broken by small ripples
  if (pooled > 0.) {
    float deepK = max(dug.z - .5, 0.) * 31.9;
    vec2 at = q * vec2(.075, .21), e = vec2(.35, 0.), go = vec2(time * .22, -time * .13);
    vec2 tilt = vec2(noise(at + go + e) - noise(at + go - e), noise(at + go + e.yx) - noise(at + go - e.yx)) + .6 * vec2(noise(at * 2.3 - go * 1.7 + e) - noise(at * 2.3 - go * 1.7 - e), noise(at * 2.3 - go * 1.7 + e.yx) - noise(at * 2.3 - go * 1.7 - e.yx));
    // Rings where the bucket pours into it
    for (int i = 0; i < 10; i++) {
      vec4 d = drops[i]; if (d.w <= 0.) continue;
      vec2 off = (q - d.xy) * vec2(1., 2.2); float r = length(off), front = r - d.z * 46.;
      tilt += off / max(r, 1.) * sin(front * .55) * exp(-front * front / 170.) * exp(-d.z * 1.6) * d.w * 1.5;
    }
    vec3 bed = mix(deep, deeper, .45 + .02 * deepK) * (1. + speck * .10);
    float light = smoothstep(.62, .80, 1. - abs(noise(q * vec2(.09, .20) + tilt * .8 + time * .12) - .5) * 2.) * exp(-deepK * .09);
    bed += mix(vec3(.16, .15, .10), vec3(.01, .05, .08), night) * light;
    vec3 pond = mix(bed, mix(mix(vec3(.10, .50, .58), vec3(.26, .36, .45), dusk * .6), vec3(.012, .070, .125), night), 1. - exp(-deepK * .19));
    vec3 above = mix(mix(vec3(.62, .86, .96), vec3(.97, .68, .55), dusk * .8), vec3(.10, .19, .33), night);
    pond = mix(pond, above, clamp(.16 + tilt.y * .42 - tilt.x * .14, .03, .55));
    pond += mix(vec3(1., .97, .88), vec3(.55, .70, .85), night) * smoothstep(.46, .66, tilt.x * .8 + tilt.y * .7) * .6;
    // The wall on the side of the light throws its shade on the water, and a thin bright line runs along the edge
    float tall = size.y - fieldTop, wall = texture2D(field, vec2((q.x + 8.) / size.x, (q.y - 3. - fieldTop) / tall)).w;
    pond *= 1. - .30 * (1. - smoothstep(.80, .94, wall));
    pond = mix(pond, above, (1. - smoothstep(.95, .995, dug.w)) * .45);
    col = mix(col, pond, pooled);
  }

  // Plankton left on the wet sand, and stirred up wherever the sand is moved: a soft bloom, never dots
  float bloom = smoothstep(.42, .78, fbm(vec2(u * 5. + time * .03, v * 17. - time * .05)));
  col += vec3(.01, .11, .17) * bloom * night * damp * exp(-abs(v - line) * 9.);
  col += vec3(.01, .15, .22) * min(1., dug.w * 5.) * (1. - .75 * smoothstep(.2, .3, dug.w)) * night * smoothstep(.15, .85, noise(q / 11. + time * .15)) * .6;
  col += vec3(.02, .20, .32) * exp(-abs(v - line) * 15.) * night * .40;
  return col;
}

/** Finds which bit of heaped sand is seen at a pixel, looking from the front backwards. */
vec4 look(vec2 q, out vec2 p) {
  float tall = size.y - fieldTop, high = peak + 1., hop = (high + 24.) / 26.;
  vec4 s = vec4(0.); p = q;
  float k = high, before = high, gap = 1.;
  for (int i = 0; i < 27; i++) {
    vec2 at = vec2(q.x / size.x, (q.y + k - fieldTop) / tall);
    s = at.y > 0. ? texture2D(field, at) : vec4(.1935, .5, .5, 0.);
    float over = s.x * 124. - 24. - k;
    if (over >= 0.) { k = mix(k, before, over / (over + gap)); break; }
    gap = -over; before = k; k -= hop;
  }
  p = vec2(q.x, q.y + k);
  float y = (p.y - fieldTop) / tall;
  return y > 0. ? texture2D(field, vec2(q.x / size.x, y)) : vec4(.1935, .5, .5, 0.);
}

vec3 seaAt(vec2 q, float u, float line, vec4 dug) {
  // The sea itself stays where it is. A wave that runs up the beach is a shallow sheet beyond its usual edge.
  float v = q.y / size.y, rest = restline(u), far = max((v - horizon) / (rest - horizon), 0.), t = min(far, 1.);
  float z = 1. / (t * .93 + .07), wx = (u - .5 * size.x / size.y) * z;
  float sheet = smoothstep(rest, rest + .05, v);
  if (far > 1.) { wx *= pow(far, -.6); z = 1. - .93 * log(far); }
  float near = smoothstep(.04, .4, t), dusk = 4. * night * (1. - night);

  // Swell: rolling sine waves pushed about by noise. The slope decides which tone each part gets.
  vec2 w = vec2(wx * 2.4, z * 5.2 + time * .42);
  w += (vec2(noise(w * .7 + 3.), noise(w * .7 + 11.)) - .5) * 1.5;
  float slope = cos(w.y * 1.7 + w.x * .6) * .42 + cos(w.y * 3.1 - w.x * 1.3 + time * .5) * .30 + cos(w.y * 5.3 + w.x * 2.9 - time * .4) * .20;
  slope += (noise(vec2(wx * 13., z * 24. + time * 1.1)) - .5) * .55 + (noise(vec2(wx * 34. + time * .3, z * 52. - time * .9)) - .5) * .50;
  float lit = smoothstep(-.05, .42, slope) * .55 + smoothstep(.34, .80, slope) * .45;
  float shade = smoothstep(-.02, .46, -slope) * .6 + smoothstep(.38, .84, -slope) * .4;

  // Deep blue out at sea, turquoise over the sandbank, almost clear at the edge
  vec3 day = mix(vec3(.035, .31, .57), vec3(.04, .53, .70), smoothstep(0., .38, t));
  day = mix(day, vec3(.16, .75, .77), smoothstep(.30, .78, t));
  day = mix(day, vec3(.54, .90, .84), smoothstep(.76, 1., t));
  day = mix(day, vec3(.20, .74, .77), sheet * (1. - ebb) * smoothstep(.04, .40, line - v));
  vec3 dark = mix(vec3(.008, .022, .055), vec3(.010, .052, .095), smoothstep(0., .5, t));
  dark = mix(dark, vec3(.012, .110, .160), smoothstep(.5, 1., t));
  vec3 col = mix(day, dark, night);
  col = mix(col, vec3(.55, .30, .42), dusk * .5 * (1. - t * .6));
  float tone = mix(.45, 1., near);
  col = mix(col, mix(vec3(.45, .90, .92), vec3(.035, .15, .23), night), lit * tone * .30);
  col = mix(col, mix(vec3(.01, .27, .50), vec3(.002, .012, .038), night), shade * tone * mix(.34, .55, night) * (1. - t * .45));
  col = mix(col, skyAt(vec2(q.x, horizon * size.y * .96), u), exp(-t * 13.) * .55);

  // Light on the water under the sun or moon, broken into dashes
  float dx = (q.x - sun.x * size.x) / size.y;
  float path = exp(-dx * dx * mix(90., 14., t)), low = 4. * night * (1. - night);
  float dash = noise(vec2(wx * 17., z * 34. + time * 1.1)) * .42 + noise(vec2(wx * 41. - time * .4, z * 61. + time * .8)) * .24 + slope * .22;
  float glint = smoothstep(.40, .60, dash + path * .16 - .06) * path;
  col = mix(col, mix(vec3(1., .985, .88), vec3(.62, .74, .90), night), glint * mix(.85, .55, night));
  // The setting sun lays a warm road on the water
  col = mix(col, vec3(1., .70, .40), low * path * (.22 + .6 * smoothstep(.40, .52, dash)) * (1. - t * .55) * (1. - smoothstep(.3, .55, night)));

  // Breakers: each has a shaded face, a thick white lip and a net of foam behind it
  float phase = z * 1.75 + time * .078 + noise(vec2(wx * 1.1, 2.)) * .75 + noise(vec2(wx * 3.4, 8. + time * .03)) * .30 + (noise(vec2(wx * 13., z * 2. + time * .2)) - .5) * .07;
  float id = floor(phase), f = fract(phase);
  float force = smoothstep(.30, .72, t) * smoothstep(.22, .58, noise(vec2(wx * 1.5 + id * 7.3, id * 3.1))) * (1. - smoothstep(1., 1.35, far));
  // A crest is a white line along the whole wave, stronger in some places than in others
  force *= mix(.62, 1., smoothstep(.36, .60, noise(vec2(wx * 2.6 + id * 11.3 + time * .03, id * 5.7)) * .7 + noise(vec2(wx * 7.1 - id * 4.1, id * 2.3 + time * .05)) * .3));
  float ragged = noise(vec2(wx * 16. + id * 5., f * 9. + time * .4));
  float face = smoothstep(.0, .05, f) * (1. - smoothstep(.10, .13, f)) * force;
  float lipEnd = .115 + (.03 + .13 * ragged) * force;
  float lip = smoothstep(.08, .105, f + (ragged - .5) * .03) * (1. - smoothstep(lipEnd - .02, lipEnd + .05, f + (noise(vec2(wx * 60., f * 40.)) - .5) * .05)) * step(.05, force);
  // Far out a new wave is only a faint, broken shimmer. It whitens slowly along its whole length as it rolls in
  lip *= smoothstep(.05, .45, force) * smoothstep(.30, .66, t) * mix(.35 + .9 * noise(vec2(wx * 24., id * 7. + time * .2)), .55 + .7 * noise(q / 2.1), smoothstep(.45, .8, t));
  float web = near > 0. ? net(vec2(wx * 9., z * 13. + time * .10), .20) : 0.;
  float trail = web * force * smoothstep(.10, .16, f) * (1. - smoothstep(.22, .72, f)) * smoothstep(.2, .5, t);
  col = mix(col, mix(vec3(.02, .50, .60), vec3(.006, .05, .085), night), face * .62);
  // A faint net everywhere, like light through shallow water
  float light = web * smoothstep(.30, .9, t) * smoothstep(.35, .65, noise(vec2(wx * 1.7, z * 2.4 - time * .05))) * (1. - .6 * sheet);

  // The edge of the water: a thin bright line of bubbles, froth trailing behind it, and then clear water
  float d = max(line - v, 0.) * size.y, wob = noise(vec2(q.x * .021, time * .16)), fine = noise(vec2(q.x * .085, time * .3 + 5.));
  float thin = ebb * sheet; // running back, the water is only a film, with hardly any foam at its edge
  float turn = turnOf(u), rushing = max(1. - smoothstep(.2, .6, turn), smoothstep(0., .16, tide) * (1. - ebb)); // the most froth is on water that runs up
  rushing *= mix(.62, 1., smoothstep(0., .16, tide)); // the small waves of a calm sea carry less foam
  // A white line of bubbles runs all along the edge: wide and loose in some stretches, thin in others
  float gather = noise(vec2(u * 7.3 + seed, time * .09 + 21.)) * .62 + noise(vec2(u * 23. - time * .05, time * .2 + 5.)) * .38, some = smoothstep(.36, .70, gather + .16 * rushing);
  float thick = (3.2 + 10. * some * (.45 + .8 * fine)) * mix(.65, 1.3, rushing);
  float rim = (1. - smoothstep(thick * .15, thick, d + (noise(q / 4.3) - .5) * thick * .7)) * mix(.72, 1., some) * (.62 + .5 * noise(q / 1.7));
  float reachBack = mix(16., 46., wob) * mix(.6, 1.3, rushing) * (1. + 2.4 * smoothstep(.05, .4, tide));
  float lace = d < reachBack * 3. ? froth(vec2(q.x, d * 1.3 - time * 1.5), mix(.42, .80, rushing) * mix(.45, 1., max(some, smoothstep(.05, .3, tide) * .7)) * exp(-d / reachBack)) : 0.;
  // An older row of foam that the last run left floating
  float old = 34. + wob * 34. + fine * 7., second = exp(-pow((d - old) / (3. + 5. * fine), 2.)) * smoothstep(.35, .7, noise(vec2(q.x * .03 + 9., time * .1))) * (.35 + .8 * noise(q / 2.3));
  rim *= 1. - .42 * thin; lace *= 1. - thin; second *= 1. - thin;
  if (thin > 0. && left > 0.) lace += strand(q) * thin * .8 * (1. - smoothstep(50., 170., d));
  float foam = clamp(rim + lace * .95 + second * .6, 0., 1.);

  // Ripples from the visitor's hand
  float ring = 0., bloom = 0.;
  for (int i = 0; i < 10; i++) {
    vec4 p = drops[i];
    if (p.w <= 0.) continue;
    // Smaller the further out they are
    float away = mix(.22, 1., pow(clamp((p.y / size.y - horizon) / (shore - horizon), 0., 1.), 1.8));
    float squash = mix(4.5, 2.4, t), r = length((q - p.xy) * vec2(1., squash)) / away + slope * 5.;
    ring += (1. - smoothstep(1.5, 4., abs(r - 6. - p.z * 52.))) * exp(-p.z * 1.5) * p.w;
    bloom += exp(-r * r / (260. + p.z * 2600.)) * exp(-p.z * 1.25) * p.w;
  }

  float white = clamp(lip + trail * .8 + foam, 0., 1.);
  vec3 bright = mix(col, vec3(.74, .96, .93), light * .45);
  bright = mix(bright, mix(mix(vec3(.84, .94, .96), vec3(.98, .97, .93), max(thin, exp(-d / 60.))), vec3(1.), smoothstep(.25, .6, ragged + rim * .4)), white * .96);
  bright = mix(bright, vec3(.93, 1., .99), clamp(ring, 0., 1.) * .6);

  bright *= mix(vec3(1.), vec3(1., .90, .83), low * .8);

  // At night, anything that moves the water makes the plankton glow
  float patchy = smoothstep(.34, .70, fbm(vec2(wx * 1.3 - time * .02, z * 2.2 + 11.)));
  float dust = smoothstep(.74, .95, noise(vec2(q.x * .33, q.y * .5) + time * .25)) * patchy * near;
  float halo = exp(-abs(f - .12) * 9.) * force * .34;
  float pulse = .55 + .75 * smoothstep(.25, .75, noise(vec2(u * 3.2 - time * .05, 4. + time * .06)));
  float glow = lip * .80 + trail * .34 + rim * .72 + lace * .34 * exp(-d / 26.) + second * .16 + halo * 1.25 + exp(-d / 30.) * .36;
  glow *= pulse;
  glow += light * (.12 + patchy * .30) + dust * .45 + patchy * near * .10 + lit * patchy * near * .12;
  glow += bloom * (.55 + slope * .3 + web * .35) + ring * .75;
  vec3 plankton = col + vec3(.01, .23, .56) * glow + vec3(.04, .60, .70) * glow * glow + vec3(.55, .5, .42) * pow(min(glow, 1.35), 4.) * .30;
  col = mix(bright, plankton, smoothstep(.35, 1., night));

  // Thin water at the edge is clear: the sand shows through it, moved about a little by the ripples, and it takes on colour as it gets deeper
  float deep = d * 900. / size.y;
  // Of a wave that runs up the beach, only the first quarter is deep enough to be blue. The rest is a clear film over the sand
  float along = (v - rest) / max(line - rest, .001) + (noise(vec2(u * 5., time * .12)) - .5) * .10, film = smoothstep(.08, .40, along) * smoothstep(0., .10, tide);
  if (deep > 84. && film <= 0.) return col;
  float body = mix(mix(.12, 1., smoothstep(-6., 70., deep + slope * 12.)), mix(.05, .13, smoothstep(0., 160., d)), film);
  body = max(body, night * smoothstep(0., 46., d) * mix(.8, .08, film));
  vec2 bent = q + vec2(noise(q / 13. + time * .5) - .5, noise(q / 11. - time * .4) - .5) * min(d * .12, 7.);
  vec3 under = sandAt(bent, u, line, dug) * (1. + (smoothstep(.55, .85, noise(bent / vec2(34., 9.) + vec2(time * .10, -time * .22)) * .6 + noise(bent / vec2(13., 5.) - time * .15) * .4) * .10 - .05) * film * smoothstep(0., 24., d));
  // Running back, the film thins away to nothing under its line of bubbles
  col = mix(col, vec3(.98, .97, .93) * mix(vec3(1.), vec3(1., .90, .83), low * .8), thin * (1. - smoothstep(.35, 1., night)) * smoothstep(.02, .2, foam));
  return mix(under, col, clamp(body * mix(1., smoothstep(0., 22., d), ebb) + max(foam, white), 0., 1.));
}

void main() {
  vec2 q = vec2(gl_FragCoord.x / scale, size.y - gl_FragCoord.y / scale);
  float u = q.x / size.y, v = q.y / size.y, line = waterline(u);
  vec3 col = vec3(0.);
  vec2 p = q;
  vec4 dug = vec4(.1935, .5, .5, 0.);
  bool reach = q.y > fieldTop - peak - 1.;
  if (reach) dug = look(q, p);
  // A heap of sand can stand up in front of the water behind it
  bool heaped = reach && p.y - q.y > 1.5 && p.y / size.y > line;
  if (v < horizon && !heaped) col = skyAt(q, u);
  else {
    float side = (line - v) * size.y;
    if (side > -1. && !heaped) col = seaAt(q, u, line, tide > 0. ? dug : vec4(.1935, .5, .5, 0.));
    if (side < 1. || heaped) {
      vec3 sand = sandAt(p, u, line, dug);
      // Shadow thrown to the left by taller sand
      float tall = size.y - fieldTop, here = dug.x * 124. - 24., shade = 0.;
      for (int i = 1; i < 6; i++) {
        float far = float(i) * 6.;
        vec2 at = vec2((p.x + far) / size.x, (p.y - far * .22 - fieldTop) / tall);
        if (at.y > 0.) shade = max(shade, smoothstep(1.5, 3.5, texture2D(field, at).x * 124. - 24. - here - far * .62));
      }
      sand *= mix(vec3(1.), mix(vec3(.87, .80, .78), vec3(.62, .62, .70), night), shade);
      col = heaped ? sand : mix(sand, col, side > -1. ? smoothstep(-1., 1., side) : 0.);
    }
  }
  col += (hash(gl_FragCoord.xy) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

export interface Drop { x: number; y: number; born: number; strength: number }
export interface View {
  width: number; height: number; scale: number; time: number; night: number;
  horizon: number; shore: number; tide: number; high: number; soak: number; ebb: number; left: number; seed: number; sun: [number, number]; drops: Drop[]; sand: Sand;
}

const fract = (v: number) => v - Math.floor(v), step = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const hash = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const noise = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), f = step(0, 1, x - i), g = step(0, 1, y - j), top = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * f, low = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * f;
  return top + (low - top) * g;
};
/** Where the water ends, as a share of the height: the same sum as `waterline` in the shader, for what stands in its way. `u` is the distance from the left, also in heights. */
export function waterline(u: number, { time, tide, shore, seed }: Pick<View, 'time' | 'tide' | 'shore' | 'seed'>) {
  const at = time * 0.066 + noise(u * 1.1, 7) * 0.55, k = fract(at), n = Math.floor(at), run = step(0, 0.42, k) * (1 - step(0.44, 1, k));
  const tongues = noise(u * 6.5, n * 3.7) * 0.6 + noise(u * 14, n * 5.1 + 40) * 0.3 + noise(u * 27, n * 2.3 + 80) * 0.1;
  const shape = (noise(u * 2.2, time * 0.04) - 0.5) * 0.04 + (noise(u * 6.8, u * 4.1 + 3) - 0.5) * 0.01;
  const lobes = step(0, 0.3, tide) * ((noise(u * 1.9, seed * 3.7 + 31) - 0.5) * 0.085 + (noise(u * 5.3, seed * 5.9 + 47) - 0.5) * 0.034);
  return shore + shape + run * (0.014 + 0.036 * tongues) + tide * (1.12 - shore) + lobes;
}

/** Returns a function that paints one frame, or null where WebGL is not available. */
export function createScene(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const names = ['size', 'scale', 'time', 'night', 'horizon', 'shore', 'tide', 'high', 'soak', 'ebb', 'left', 'seed', 'sun', 'drops', 'fieldTop', 'peak'] as const;
  const to = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<(typeof names)[number], WebGLUniformLocation>;
  const drops = new Float32Array(40);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR);

  return (view: View) => {
    const w = Math.round(view.width * view.scale), h = Math.round(view.height * view.scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(to.size, view.width, view.height);
    for (const n of ['scale', 'time', 'night', 'horizon', 'shore', 'tide', 'high', 'soak', 'ebb', 'left', 'seed'] as const) gl.uniform1f(to[n], view[n]);
    gl.uniform2f(to.sun, ...view.sun);
    gl.uniform1f(to.fieldTop, view.sand.top);
    gl.uniform1f(to.peak, view.sand.peak);
    const pixels = view.sand.pixels();
    if (pixels) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, view.sand.cols, view.sand.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    drops.fill(0);
    view.drops.slice(-10).forEach((d, i) => drops.set([d.x, d.y, view.time - d.born, d.strength], i * 4));
    gl.uniform4fv(to.drops, drops);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
