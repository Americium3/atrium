/* The living house (DESIGN.md v8): light, air and wax.
   One WebGL canvas between the room and what stands in it: over the wall
   and the floor (z 0), under the arches, the clock and the two cases (z 2),
   so nothing it draws can lie across a sign. It is written premultiplied.
   Colour with no alpha is pure added light, which is what a blend mode
   would have been for; alpha with a dark colour is shade.

   By night: haze lit by the lamps, the lamps' images broken up in the wax,
   a follow spot on the pointer, dust, rings in the wax where it is pressed,
   and the wave a throw of the lever sends through the room.
   By day nothing is lit. The skylight's panes lie over the wall and floor
   through leaves and creep with the sun, and the dust turns in them.

   The wall and the floor are one sheet here. unroll() folds the floor up
   level with the wall (the floor is a real projected plane, .fl-plane, and
   this is its inverse), so a ring drawn as a circle on the sheet runs over
   the wax in perspective, meets the skirting and climbs the wall. The
   skirting is not one level line: the canted walls (apse.js) come forward,
   and foot() is where each stands on the floor. */
(function () {
'use strict';
if (!window.Motion || !window.whenLive) return;
var root = document.documentElement, M = window.Motion;
var LAMPS = 14, WAVES = 5, RINGS = 6, POOLS = 3, PLATES = 10;

/* ---- what is drawn ------------------------------------------------------- */
var COMMON = [
  'precision highp float;',
  'uniform vec4 uF;',              // floor line at the clock, floor height, axis, foot of the cornice (CSS px)
  'uniform vec3 uAp;',             // where the canted walls begin and end out from the axis, and the fall of their foot
  'uniform float uT, uU, uN, uIn;',// seconds, the hall's scale, night 0..1, the fade in
  'uniform vec4 uLA[' + LAMPS + '];',   // a lamp: x, its top, its foot, how far it carries
  'uniform vec4 uLB[' + LAMPS + '];',   // its colour as it burns now, half its width
  'uniform float uLU[' + LAMPS + '];',  // 1 for an uplight
  'uniform int uLn;',
  'uniform vec4 uSp;',             // the spot on the sheet: x, y, radius, strength
  'uniform vec4 uW[' + WAVES + '];',    // a wave: centre on the sheet, radius, strength
  'uniform vec4 uWC[' + WAVES + '];',   // its colour and its width
  'uniform vec2 uPy;',             // the bay plates' height on the wall, and half theirs
  'uniform vec2 uPx[' + PLATES + '];',  // each plate's middle and half its width
  'float foot(float x) { return uF.x + uAp.z * clamp((abs(x - uF.z) - uAp.x) / max(1.0, uAp.y - uAp.x), 0.0, 1.0); }',
  'vec2 lay(vec2 p) {',
  '  float k = 2.0 * uF.y / (p.y - uF.x + uF.y);',
  '  return vec2(uF.z + (p.x - uF.z) * (k * 0.5), uF.x + 1.8865 * uF.y * (2.0 - k));',
  '}',
  'vec2 unroll(vec2 p) {',
  '  float f = foot(p.x);',
  '  if (p.y > f) return lay(p);',
  '  vec2 q = lay(vec2(p.x, f));',
  '  return vec2(q.x, q.y - (f - p.y));',
  '}',
  // The skylight's panes, thrown slanting: three lights wide, a bar every
  // hundred units, no two windows as bright as each other.
  'float panes(vec2 q) {',
  '  float P = 400.0 * uU, w = 58.0 * uU, y = q.y - uF.w;',
  '  float x = q.x + 0.42 * y - uT * 1.7 * uU + 9000.0 * uU;',
  '  float c = floor(x / P), f = x - c * P - 0.5 * P;',
  '  float s = (2.5 + 0.012 * max(0.0, y)) * max(1.0, uU);',
  '  float box = smoothstep(1.5 * w + s, 1.5 * w - s, abs(f));',
  '  float mx = abs(fract(f / w) - 0.5) * w;',
  '  float my = abs(fract(y / (118.0 * uU)) - 0.5) * 118.0 * uU;',
  '  float bar = smoothstep(2.2 * uU, 2.2 * uU + 1.6 * s, 0.5 * w - mx);',
  '  bar *= smoothstep(2.6 * uU, 2.6 * uU + 1.6 * s, 59.0 * uU - my);',
  '  float ends = smoothstep(0.0, 70.0 * uU, y) * (1.0 - smoothstep(0.9, 1.75, (q.y - uF.x) / uF.y));',
  '  return box * mix(0.30, 1.0, bar) * ends * (0.62 + 0.38 * fract(sin(c * 12.9898) * 437.58));',
  '}',
  // A wave seen in section: a clean front and a long fall behind it.
  'float crest(float x) { return x > 0.0 ? exp(-x * x * 3.0) : exp(x * 1.15); }',
  // The bay plates are the one lettering in the wall itself.
  'float unlettered(vec2 p, float r) {',
  '  float dy = abs(p.y - uPy.x) - uPy.y - r, m = 1.0;',
  '  if (dy > 3.0) return 1.0;',
  '  for (int i = 0; i < ' + PLATES + '; i++)',
  '    m *= smoothstep(-1.0, 3.0, max(dy, abs(p.x - uPx[i].x) - uPx[i].y - r));',
  '  return m;',
  '}'
].join('\n') + '\n';

var VS = 'attribute vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }';
var FS = COMMON + [
  'uniform vec2 uB;',              // backing height, backing px per CSS px
  'uniform vec4 uRn;',             // the runner: half its near width, its far end; and the spot on screen
  'uniform vec4 uR[' + RINGS + '];',    // a ring in the wax: centre on the sheet, radius, strength
  'uniform vec4 uPo[' + POOLS + '];',   // an arch's pool: x, half width, warmth, pour
  'uniform vec4 uPoC[' + POOLS + '];',  // its colour, how far the pour has run
  'uniform vec4 uFl;',             // the falling flare: x, y, size, strength
  'float hash(vec2 p) {',
  '  vec3 a = fract(vec3(p.xyx) * 0.1031);',
  '  a += dot(a, a.yzx + 33.33);',
  '  return fract((a.x + a.y) * a.z);',
  '}',
  'float noise(vec2 p) {',
  '  vec2 i = floor(p), f = p - i;',
  '  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),',
  '             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);',
  '}',
  'float fbm(vec2 p, vec2 d) {',
  '  float v = 0.54 * noise(p);',
  '  p = mat2(1.6, 1.2, -1.2, 1.6) * p + d;',
  '  v += 0.29 * noise(p);',
  '  p = mat2(1.6, 1.2, -1.2, 1.6) * p - d * 1.7;',
  '  return v + 0.17 * noise(p);',
  '}',
  'void main() {',
  '  vec2 p = vec2(gl_FragCoord.x, uB.x - gl_FragCoord.y) / uB.y;',
  '  float t = uT, U = uU;',
  '  float dn = p.y - foot(p.x);',
  '  bool wax = dn > 0.0;',
  '  float k = wax ? 2.0 * uF.y / (p.y - uF.x + uF.y) : 2.0;',
  '  vec2 q = unroll(p);',
  '  float night = smoothstep(0.5, 1.0, uN), day = 1.0 - smoothstep(0.0, 0.5, uN);',
  '  vec3 lit = vec3(0.0);',
  '  float shade = 0.0, slope = 0.0, line = 0.0, spec = 0.0, wool = 0.0;',

  // The wax. Its skin is never quite flat: long low waves lying across the
  // view, two sets sliding through each other, and the rings on top. The
  // slope is what bends every reflection below.
  '  if (wax) {',
  '    vec2 g = vec2((p.x - uF.z) * k, 3.773 * uF.y * (k - 1.0)) / U;',
  '    float a = noise(vec2(g.x / 120.0 + t * 0.10, g.y / 25.0 - t * 0.34));',
  '    float b = noise(vec2(g.x / 74.0 - t * 0.13, g.y / 17.0 + t * 0.27));',
  '    slope = (a - 0.5) * 1.15 + (b - 0.5) * 0.85;',
  '    line = smoothstep(0.50, 0.92, a * 0.6 + b * 0.55);',
  '    wool = smoothstep(uRn.x + 3.0, uRn.x - 3.0, abs(p.x - uF.z) * k) * step(uRn.y, p.y);',
  '    for (int i = 0; i < ' + RINGS + '; i++) {',
  '      if (uR[i].w <= 0.0) continue;',
  '      vec2 e = q - uR[i].xy;',
  '      float x = (length(e) - uR[i].z) / (15.0 * U);',
  '      float w = uR[i].w * exp(-x * x * 0.42);',
  '      slope += w * sin(x * 2.4) * 2.6;',
  '      spec += w * cos(x * 2.4);',
  '    }',
  '  }',

  // One smoke for the room: haze by night, the leaves between the sun and
  // the skylight by day.
  '  float h = uN > 0.5',
  '    ? fbm(p / (250.0 * U) + vec2(t * 0.021, t * 0.034), vec2(t * 0.03, -t * 0.045))',
  '    : fbm(q / vec2(96.0 * U, 74.0 * U) + vec2(0.16 * sin(t * 0.37) + t * 0.011, 0.09 * sin(t * 0.53)), vec2(0.11 * sin(t * 0.81), 0.10 * cos(t * 0.67)));',

  '  float dS = length(q - uSp.xy) / uSp.z;',
  '  float pool = 1.0 - smoothstep(0.66, 1.04, dS);',
  '  float rim = exp(-pow((dS - 0.86) / 0.085, 2.0));',

  '  if (night > 0.0) {',
  '    vec3 n = vec3(0.0);',
  '    float dens = 0.22 + 1.15 * smoothstep(0.30, 0.74, h);',
  '    float rise = noise(vec2(p.x / (17.0 * U), p.y / (58.0 * U) + t * 0.62));',
  '    float glint = (0.30 + 1.9 * line) * (1.0 - 0.9 * wool);',
  '    for (int i = 0; i < ' + LAMPS + '; i++) {',
  '      if (i >= uLn) break;',
  '      vec4 a = uLA[i], c = uLB[i];',
  '      float up = uLU[i], dx = p.x - a.x;',
  '      if (!wax) {',
  '        float dy = p.y - clamp(p.y, a.y, a.z);',
  '        dy *= dy < 0.0 ? 1.0 - 0.52 * up : 1.0 + 0.9 * up;',
  '        float wd = 1.0 - 0.25 * up;',
  '        float d = length(vec2(dx * wd, dy)) / a.w;',
  '        float f = exp(-d * d * 2.6) * 0.62 + exp(-d * 5.0) * 0.55;',
  '        f *= mix(1.0, 0.45 + 1.1 * rise, up * smoothstep(0.0, -30.0 * U, p.y - a.y));',
  '        n += c.rgb * f * dens;',
  '      } else {',
  // Its image hangs under it as deep as it stands high, and widens and
  // breaks up as it comes toward the reader.
  '        float len = foot(a.x) - a.y, wd = c.w * 1.05 + dn * 0.085;',
  '        float x = dx + slope * (5.0 * U + dn * 0.17);',
  '        float f = exp(-x * x / (wd * wd));',
  '        f *= smoothstep(-2.0, 26.0 * U, dn) * (1.0 - smoothstep(len * 0.45, len * 1.25, dn));',
  '        n += c.rgb * f * glint * 0.62;',
  '        vec2 o = lay(vec2(a.x, foot(a.x)));',
  '        float dp = (q.y - o.y) / a.w, dw = (q.x - o.x) / a.w;',
  '        n += c.rgb * exp(-(dp * dp + dw * dw) * 2.4) * (0.10 + 0.12 * line) * dens * (1.0 - 0.6 * wool);',
  '      }',
  '    }',
  '    n *= uIn;',

  // The follow spot, and the smoke its beam finds on the way down.
  '    if (uSp.w > 0.0) {',
  '      vec3 sc = vec3(1.0, 0.80, 0.58) * uSp.w;',
  '      n += sc * pool * (0.105 + 0.05 * dens + 0.10 * line * (1.0 - wool));',
  '      n += sc * rim * 0.055;',
  '      vec2 o = vec2(uF.z, -120.0 * U), to = uRn.zw - o;',
  '      float L = length(to), al = dot(p - o, to) / (L * L);',
  '      float ac = abs((p.x - o.x) * to.y - (p.y - o.y) * to.x) / L;',
  '      float bw = mix(10.0 * U, uSp.z * 0.82, al);',
  '      float beam = exp(-ac * ac / (bw * bw) * 1.7) * smoothstep(0.04, 0.3, al) * (1.0 - smoothstep(0.72, 1.0, al));',
  '      n += sc * beam * dens * 0.085;',
  '    }',

  '    for (int i = 0; i < ' + WAVES + '; i++) {',
  '      if (uW[i].w <= 0.0) continue;',
  '      float f = crest((length(q - uW[i].xy) + slope * 7.0 * U - uW[i].z) / uWC[i].w) * uW[i].w;',
  '      n += uWC[i].rgb * f * (wax ? 0.20 + 0.75 * line * (1.0 - 0.8 * wool) : 0.13 + 0.17 * dens);',
  '    }',
  '    if (wax) {',
  '      for (int i = 0; i < ' + POOLS + '; i++) {',
  '        vec4 a = uPo[i];',
  '        if (a.z + a.w <= 0.0) continue;',
  '        vec2 o = lay(vec2(a.x, foot(a.x)));',
  '        float dp = q.y - o.y, hw = a.y + dp * 0.24;',
  '        float x = abs(q.x + slope * 9.0 * U - o.x) / hw;',
  '        float f = exp(-x * x * 2.2) * smoothstep(-2.0, 10.0, dp);',
  '        float run = 1.0 - smoothstep(uPoC[i].w * 0.6, uPoC[i].w, dp);',
  '        n += uPoC[i].rgb * f * (a.z * 0.30 * exp(-dp / (a.y * 2.4)) + a.w * 0.72 * run * exp(-dp / (a.y * 4.5))) * (0.45 + 1.0 * line) * (1.0 - 0.6 * wool);',
  '      }',
  '      n += vec3(1.0, 0.80, 0.52) * max(0.0, spec) * (0.17 + 0.16 * line) * (1.0 - 0.8 * wool);',
  '      shade += max(0.0, -spec) * 0.34 * (1.0 - 0.8 * wool) * night;',
  '    }',
  '    lit += n * night;',
  '  }',

  '  if (day > 0.0) {',
  '    vec2 s = q + vec2(slope * 5.0, slope * 3.0) * U;',
  '    float leaf = smoothstep(0.36, 0.60, h);',
  '    float sun = panes(s) * mix(0.16, 1.0, leaf) * uIn;',
  '    float patch = max(sun, pool * 0.75 * uSp.w);',
  '    vec3 d = vec3(1.0, 0.84, 0.50) * patch * (0.17 + 0.10 * line);',
  '    d += vec3(1.0, 0.90, 0.68) * rim * uSp.w * 0.03;',
  '    float dk = 0.075 * uIn * (1.0 - patch);',
  '    for (int i = 0; i < ' + WAVES + '; i++) {',
  '      if (uW[i].w <= 0.0) continue;',
  '      float x = (length(q - uW[i].xy) + slope * 7.0 * U - uW[i].z) / uWC[i].w;',
  '      float f = crest(x * 1.25) * uW[i].w;',
  '      d += mix(vec3(1.0, 0.86, 0.52), uWC[i].rgb, 0.45) * f * (wax ? 0.24 + 0.16 * line : 0.20);',
  '      dk += exp(-(x + 2.1) * (x + 2.1) * 0.8) * uW[i].w * 0.17 + exp(-(x - 0.95) * (x - 0.95) * 9.0) * uW[i].w * 0.12;',
  '    }',
  '    if (wax) {',
  '      for (int i = 0; i < ' + POOLS + '; i++) {',
  '        vec4 a = uPo[i];',
  '        if (a.z + a.w <= 0.0) continue;',
  '        vec2 o = lay(vec2(a.x, foot(a.x)));',
  '        float dp = q.y - o.y, hw = a.y + dp * 0.24;',
  '        float x = abs(q.x + slope * 5.0 * U - o.x) / hw;',
  '        float f = exp(-x * x * 2.2) * smoothstep(-2.0, 10.0, dp);',
  '        float run = 1.0 - smoothstep(uPoC[i].w * 0.6, uPoC[i].w, dp);',
  '        d += vec3(1.0, 0.84, 0.52) * f * (a.z * 0.15 * exp(-dp / (a.y * 2.4)) + a.w * 0.34 * run * exp(-dp / (a.y * 4.5)));',
  '      }',
  '      d += vec3(1.0, 0.93, 0.76) * max(0.0, spec) * 0.24;',
  '      dk += max(0.0, -spec) * 0.24;',
  '    }',
  // Shade by day is umber, never grey: it is the wall's own colour, deeper.
  '    lit += d * day + vec3(0.30, 0.17, 0.06) * dk * day;',
  '    shade += dk * day;',
  '  }',

  '  if (uFl.w > 0.0) {',
  '    float dx = p.x - uFl.x, dy = p.y - uFl.y;',
  '    float f = exp(-dx * dx / (uFl.z * uFl.z)) * (dy > 0.0 ? exp(-dy * dy / (uFl.z * uFl.z)) : exp(dy / (uFl.z * 13.0)));',
  '    lit += vec3(1.0, 0.82, 0.52) * f * uFl.w * (wax ? 0.0 : 1.0);',
  '  }',

  '  float m = unlettered(p, 0.0);',
  '  lit = (1.0 - exp(-lit * 1.12)) * m;',
  // Light this faint steps visibly in eight bits; half a step of grain
  // breaks the bands.
  '  lit += (hash(gl_FragCoord.xy + fract(t) * 61.0) - 0.5) / 255.0 * step(0.0005, lit.r);',
  '  gl_FragColor = vec4(max(lit, 0.0), clamp(shade * m, 0.0, 0.6));',
  '}'
].join('\n');

/* The dust: each grain is lit where it floats, by the same lamps. */
var VS2 = COMMON + [
  'attribute vec4 aM;',            // where it is, its size, its own phase
  'uniform vec4 uC;',              // canvas width and height, backing px per CSS px, the least a point may be
  'varying vec4 vC;',
  'void main() {',
  '  vec2 p = aM.xy, q = unroll(p);',
  '  float night = smoothstep(0.5, 1.0, uN), day = 1.0 - smoothstep(0.0, 0.5, uN);',
  '  float turn = 0.5 + 0.5 * sin(uT * (0.5 + fract(aM.w) * 1.1) + aM.w * 6.283);',
  '  float spot = (1.0 - smoothstep(0.5, 1.25, length(q - uSp.xy) / uSp.z)) * uSp.w;',
  '  vec3 n = vec3(0.075, 0.055, 0.035);',
  '  for (int i = 0; i < ' + LAMPS + '; i++) {',
  '    if (i >= uLn) break;',
  '    float dy = p.y - clamp(p.y, uLA[i].y, uLA[i].z);',
  '    dy = max(dy, (p.y - foot(p.x)) * 0.9);',
  '    float d = length(vec2(p.x - uLA[i].x, dy)) / uLA[i].w;',
  '    n += uLB[i].rgb * exp(-d * d * 1.5) * 1.5;',
  '  }',
  '  n += vec3(1.0, 0.84, 0.62) * spot * 0.8;',
  '  float sun = panes(q);',
  '  for (int i = 0; i < ' + WAVES + '; i++) {',
  '    if (uW[i].w <= 0.0) continue;',
  '    float f = crest((length(q - uW[i].xy) - uW[i].z) / (uWC[i].w * 1.4)) * uW[i].w;',
  '    n += uWC[i].rgb * f * 1.1;',
  '    sun += f;',
  '  }',
  '  float size = aM.z * uU;',
  '  float px = max(uC.w, size * uC.z);',
  // A grain smaller than a pixel is drawn as one pixel, fainter.
  '  float keep = min(1.0, size * uC.z / px);',
  '  keep *= keep * uIn * unlettered(p, size) * step(uF.w, p.y);',
  '  float g = 0.35 + 0.65 * turn * turn;',
  '  float a = (0.16 + 0.84 * clamp(sun + spot, 0.0, 1.0)) * g * keep * day;',
  '  vC = vec4(n * g * keep * night * 0.85 + vec3(1.0, 0.93, 0.70) * a, a * 0.72);',
  '  gl_Position = vec4(p.x / uC.x * 2.0 - 1.0, 1.0 - p.y / uC.y * 2.0, 0.0, 1.0);',
  '  gl_PointSize = px * 1.9;',
  '}'
].join('\n');
var FS2 = 'precision mediump float; varying vec4 vC; void main() {' +
  ' float d = length(gl_PointCoord - 0.5) * 2.0;' +
  ' float f = smoothstep(1.0, 0.0, d); gl_FragColor = vC * f * (0.35 + 0.65 * f); }';

/* ---- the canvas ----------------------------------------------------------- */
var cv = null, gl = null, lightP = null, dustP = null, quad = null, dustB = null;
var ready = false, losses = 0, W = 0, H = 0, scale = 0.6;

function build() {
  if (cv || !M.full() || M.tier() >= 2) return;
  var host = document.getElementById('concourse');
  if (!host) return;
  cv = document.createElement('canvas');
  cv.className = 'fx fx-light';
  cv.setAttribute('aria-hidden', 'true');
  // A machine that would draw this on its processor is better off without
  // it, unless the reader has asked for a tier by hand (?fx=).
  var ask = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
              failIfMajorPerformanceCaveat: !M.held };
  try { gl = cv.getContext('webgl', ask); } catch (e) { gl = null; }
  if (!gl) { cv = null; return; }
  cv.addEventListener('webglcontextlost', lost);
  host.appendChild(cv);
  // Compiled off this thread where the driver can. Asking a program for its
  // status waits for it, and on Windows that wait is a dropped frame.
  var par = gl.getExtension('KHR_parallel_shader_compile');
  lightP = program(VS, FS);
  dustP = program(VS2, FS2);
  var mine = gl;
  (function wait() {
    if (gl !== mine) return;
    if (par && !(gl.getProgramParameter(lightP, par.COMPLETION_STATUS_KHR) &&
                 gl.getProgramParameter(dustP, par.COMPLETION_STATUS_KHR))) { setTimeout(wait, 30); return; }
    if (!linked(lightP) || !linked(dustP)) { strike(); return; }
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    dustB = gl.createBuffer();
    lightP.u = {};
    dustP.u = {};
    gl.clearColor(0, 0, 0, 0);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    fade = 0;
    measure();
    ready = true;
    hot();
    run();
  })();
}
function program(vs, fs) {
  var p = gl.createProgram();
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
    var o = gl.createShader(s[0]);
    gl.shaderSource(o, s[1]);
    gl.compileShader(o);
    gl.attachShader(p, o);
  });
  gl.linkProgram(p);
  return p;
}
function linked(p) {
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) return true;
  if (!gl.isContextLost()) {
    console.warn('light: ' + gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(function (s) {
      return gl.getShaderInfoLog(s);
    }).join(''));
  }
  return false;
}
function strike() {
  if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
  var lose = gl && !gl.isContextLost() && gl.getExtension('WEBGL_lose_context');
  if (cv) cv.removeEventListener('webglcontextlost', lost);
  if (lose) lose.loseContext();
  cv = gl = lightP = dustP = null;
  ready = false;
}
/* A driver that resets once (a laptop waking, a GPU update) gets a second
   canvas; one that keeps resetting is left alone. */
function lost() {
  strike();
  if (++losses < 3) setTimeout(build, 2500);
}

/* ---- where the room stands ------------------------------------------------
   Read once per layout, never in a frame, and after the frame that laid it
   out has been drawn, when a read costs nothing. */
var room = { left: 0, top: 0, floor: 0, fh: 1, axis: 0, sill: 0, stage: 0, gw: 0, ui: 1,
             desk: null, clock: null, run: [0, 0], plates: [], apse: { hinge: 0, edge: 1, fall: 0 } };
var GLASS = { amber: [1, 0.70, 0.36], rose: [0.98, 0.60, 0.44], celadon: [0.70, 0.84, 0.48],
              opal: [0.95, 0.88, 0.76], honey: [1, 0.77, 0.42], aqua: [0.54, 0.80, 0.70] };
var TINT = { honey: [1, 0.69, 0.33], rose: [1, 0.55, 0.36], smoke: [0.95, 0.66, 0.44] };
var lamps = [], fans = {};

function lamp(x, y0, y1, reach, half, rgb, up, amp) {
  var n = lamps.length;
  return { x: x, y0: y0, y1: y1, reach: reach, half: half, rgb: rgb, up: up, amp: amp, on: 0, to: 1, wait: 0,
           lift: 0, beat: 7000 + (n * 2371) % 4300, ph: n * 2.399 };
}
function measure() {
  if (!cv) return;
  window.atRest(measureAtRest);
}
function measureAtRest() {
  var fp = document.getElementById('floorplane'), stage = document.getElementById('stage');
  var wall = document.getElementById('backwall'), clock = document.getElementById('clock');
  var c = cv.getBoundingClientRect(), f = fp.getBoundingClientRect(), s = stage.getBoundingClientRect();
  if (!c.width || !f.height) return;
  W = c.width;
  H = c.height;
  room.left = c.left + window.scrollX;
  room.top = c.top + window.scrollY;
  room.floor = f.top - c.top;
  room.fh = f.height;
  room.axis = f.left + f.width / 2 - c.left;
  room.stage = s.left + s.width / 2 - c.left;
  room.ui = parseFloat(getComputedStyle(root).getPropertyValue('--ui')) || 1;
  var plan = window.Apse.now;
  if (plan) room.apse = { hinge: plan.hinge, edge: plan.edge, fall: plan.near - 1 };
  var corn = wall.querySelector('[data-fold="far"] .wall-cornice');
  room.sill = corn ? corn.getBoundingClientRect().bottom - c.top : 0;
  var k = clock.getBoundingClientRect();
  room.clock = { x: k.left + k.width / 2 - c.left, y: k.top + k.height / 2 - c.top };
  // The board is fixed to the screen, not to the page.
  var b = document.querySelector('#signal-desk .assembly');
  room.desk = b ? b.getBoundingClientRect() : null;
  // Wool gives back nothing, so the wax stops where the runner lies. Its
  // near edge is the widest thing its projected box can hold.
  var rug = fp.querySelector('.fl-runner');
  if (rug) {
    var r = rug.getBoundingClientRect(), near = Math.max(1, r.bottom - f.top + f.height) / (2 * f.height);
    room.run = [r.width / 2 / near, r.top - c.top];
  }
  room.plates = Array.prototype.map.call(wall.querySelectorAll('.bay-plate'), function (n) {
    var r = n.getBoundingClientRect();
    return { x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top, w: r.width / 2, h: r.height / 2 };
  }).slice(0, PLATES);

  var old = lamps;
  lamps = [];
  Array.prototype.forEach.call(wall.querySelectorAll('.sconce .sc-body'), function (n) {
    var r = n.getBoundingClientRect(), x = r.left + r.width / 2 - c.left;
    if (x < -r.width || x > W + r.width) return;
    lamps.push(lamp(x, r.top - c.top, r.top + r.height * 0.18 - c.top, r.width * 4.6, r.width * 0.42, [1, 0.66, 0.36], 1, 0.44));
  });
  Array.prototype.forEach.call(wall.querySelectorAll('.wall-piers .pier'), function (n) {
    var r = n.querySelector('.pr-body').getBoundingClientRect(), x = r.left + r.width / 2 - c.left, y = r.top - c.top;
    lamps.push(lamp(x, y, y + r.height * 0.66, 150 * room.ui, Math.max(9, r.width * 0.42),
      TINT[n.dataset.tint] || GLASS.amber, 0, 0.30));
  });
  lamps.forEach(function (l, i) { l.on = old.length ? 1 : 0; l.ph = i * 2.399; });
  // The arches' own boxes are mid-swing during a throw; the slot each one is
  // bound for is written on it, and its size is the plan's.
  room.gw = plan ? plan.gateW : 0;
  gates(!old.length);
  size();
}
/* Every arch's place and state, from what is written on it: no layout. */
function gates(at_once) {
  if (!cv) return;
  Array.prototype.forEach.call(document.querySelectorAll('#gates .gate'), function (a) {
    if (a.classList.contains('vacant') || !a.dataset.glass || !room.gw) return;
    var x = room.stage + (parseFloat(a.style.getPropertyValue('--slot-x')) || 0);
    var k = parseFloat(a.style.getPropertyValue('--slot-k')) || 1;
    var gh = room.gw * k * 1.9, hub = foot(x) - gh * 0.70, l = fans[a.id];
    var lit = a.classList.contains('active') && a.dataset.state === 'open';
    if (!l) {
      l = fans[a.id] = lamp(x, 0, 0, 0, 0, GLASS[a.dataset.glass] || GLASS.amber, 0, 0.27);
      l.ph = 1.3 + Object.keys(fans).length * 1.9;
      l.beat = 8300 + Object.keys(fans).length * 910;
    }
    l.x = x;
    l.y0 = hub - gh * 0.12;
    l.y1 = hub;
    l.reach = room.gw * 0.86;
    l.half = room.gw * 0.17;
    if (l.to !== (lit ? 1 : 0)) {
      l.to = lit ? 1 : 0;
      // It comes up on its own arch's beat, as its streak on the floor does.
      l.wait = at_once || !lit ? 0 : (parseFloat(a.style.getPropertyValue('--slot-delay')) || 0) + 260;
    }
  });
}
function size() {
  if (!gl) return;
  var low = M.tier() > 0;
  scale = Math.min(low ? 0.4 : 0.6, Math.sqrt((low ? 0.6e6 : 1.4e6) / (W * H)));
  var bw = Math.max(1, Math.round(W * scale)), bh = Math.max(1, Math.round(H * scale));
  if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
  gl.viewport(0, 0, bw, bh);
  sow(Math.round(Math.max(120, Math.min(220, W * H / 8500)) * (low ? 0.45 : 1)));
}
var settleT = 0;
function resettle(ms) {
  clearTimeout(settleT);
  settleT = setTimeout(function () {
    requestAnimationFrame(function () { setTimeout(measure, 0); });
  }, ms);
}

/* Where a wall meets the floor, and how much nearer than the clock it is
   there; then a point of the room, in canvas px, laid on the sheet (foot()
   and unroll() above). */
function nearer(x) {
  var a = room.apse;
  return a.fall * Math.max(0, Math.min(1, (Math.abs(x - room.axis) - a.hinge) / Math.max(1, a.edge - a.hinge)));
}
function foot(x) { return room.floor + room.fh * nearer(x); }
function unroll(x, y) {
  var f = foot(x), up = Math.max(0, f - y);
  var k = 2 * room.fh / (y + up - room.floor + room.fh);
  return [room.axis + (x - room.axis) * k * 0.5, room.floor + 1.8865 * room.fh * (2 - k) - up];
}

/* ---- the dust --------------------------------------------------------------
   Kept here and not in the shader, so a grain the pointer has thrown keeps
   its own way and loses it to the air. */
var dust = [], dustA = null;
function sow(n) {
  while (dust.length > n) dust.pop();
  while (dust.length < n) {
    var r = Math.random();
    dust.push({ x: Math.random() * W, y: Math.random() * H, z: 0.5 + r * r * 1.1, vx: 0, vy: 0,
                ph: Math.random() * 40 });
  }
  dustA = new Float32Array(n * 4);
}
function stir(dt, t) {
  var s = dt / 1000, drag = Math.exp(-s * 1.5), px = spot.x.x, py = spot.y.x;
  var vx = wake.x * spot.seen, vy = wake.y * spot.seen, fast = Math.abs(vx) + Math.abs(vy) > 12;
  var R = 135 * room.ui, pad = 30;
  for (var i = 0; i < dust.length; i++) {
    var d = dust[i];
    if (fast) {
      var ex = d.x - px, ey = d.y - py, f = Math.exp(-(ex * ex + ey * ey) / (R * R)) * s * 3.4;
      if (f > 0.0004) {
        // carried along, and curled round behind the hand
        var turn = (vx * ey - vy * ex) / R * 0.9;
        d.vx += (vx + turn * ey / R) * f;
        d.vy += (vy - turn * ex / R) * f;
      }
    }
    for (var w = 0; w < waves.length; w++) {
      var v = waves[w];
      if (v.t < 0 || !v.push) continue;
      var u = unroll(d.x, d.y), gx = u[0] - v.x, gy = u[1] - v.y, g = Math.sqrt(gx * gx + gy * gy) + 1;
      if (Math.abs(g - v.r) < v.w) {
        d.vx += gx / g * v.push * v.a * s;
        d.vy += gy / g * v.push * v.a * s * 0.6;
      }
    }
    d.vx *= drag;
    d.vy *= drag;
    d.x += (d.vx + d.z * (5.5 * Math.sin(t * 0.11 + d.ph) + 2.2)) * s;
    d.y += (d.vy + d.z * (4.5 * Math.sin(t * 0.17 + d.ph * 1.7) - 2.6)) * s;
    if (d.x < -pad) d.x = W + pad; else if (d.x > W + pad) d.x = -pad;
    if (d.y < -pad) d.y = H + pad; else if (d.y > H + pad) d.y = -pad;
    dustA[i * 4] = d.x;
    dustA[i * 4 + 1] = d.y;
    dustA[i * 4 + 2] = 1 + d.z * 1.7;
    dustA[i * 4 + 3] = d.ph;
  }
}

/* ---- the follow spot ------------------------------------------------------- */
var spot = { x: new M.Spring(74, 11.5), y: new M.Spring(74, 11.5), amp: 0, seen: 0, swell: 0, moved: -1e9, here: false };
var wake = { x: 0, y: 0 };
if (M.fine) {
  window.addEventListener('pointermove', function (e) {
    if (!ready || e.pointerType === 'touch') return;
    var x = e.pageX - room.left, y = e.pageY - room.top;
    if (!spot.here && spot.amp < 0.02) {
      // It comes up where the pointer is. It does not fly in from where the
      // pointer last left the window.
      spot.x.x = x;
      spot.y.x = y;
      spot.x.v = spot.y.v = 0;
    }
    spot.x.to = x;
    spot.y.to = y;
    spot.here = y > -40;
    spot.moved = clock;
    hot();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { spot.here = false; hot(); });
  window.addEventListener('blur', function () { spot.here = false; });
}

/* ---- rings, waves, pools and the flare --------------------------------------- */
var rings = [], waves = [], pools = {}, flare = null;
var GOLD = [1, 0.72, 0.34], NICKEL = [0.70, 0.82, 0.98], CREAM = [1, 0.84, 0.60];

function ring(x, y, a) {
  var u = unroll(x, y);
  if (rings.length >= RINGS) rings.shift();
  rings.push({ x: u[0], y: u[1], a: a, t: 0 });
  hot();
}
/* A wave runs from a point of the room to its furthest corner in `ms`. */
function wave(x, y, o) {
  if (!ready || !M.awake()) return;
  var u = unroll(x, y), far = 0;
  [[0, room.sill], [W, room.sill], [0, H], [W, H]].forEach(function (c) {
    var e = unroll(c[0], c[1]);
    far = Math.max(far, Math.hypot(e[0] - u[0], e[1] - u[1]));
  });
  if (waves.length >= WAVES) waves.shift();
  waves.push({ x: u[0], y: u[1], far: Math.min(far, o.far || 1e9), ms: o.ms, a0: o.a, w: o.w * room.ui, rgb: o.rgb,
               push: o.push || 0, lift: o.lift || 0, t: 0, r: 0, a: 0 });
  hot();
}
window.addEventListener('pointerdown', function (e) {
  if (!ready || !M.awake() || e.button !== 0) return;
  var y = e.pageY - room.top;
  if (y < foot(e.pageX - room.left) + 3 || y > H) return;
  if (e.target.closest && e.target.closest('a, button, input, select, [role], [tabindex], .hl-board, .board, .gate, .l-label, #ledger')) return;
  ring(e.pageX - room.left, y, 1);
}, { passive: true });

M.hear('throw', function (d) {
  if (d.beat === 'releaf') { gates(false); hot(); }
  if (d.beat === 'landed') gates(false);
  if (d.beat !== 'make' || !room.desk) return;
  var b = room.desk;
  wave(b.left + b.width * (d.to === 'bureau' ? 0.74 : 0.26) + window.scrollX - room.left,
    b.top + b.height * 0.62 + window.scrollY - room.top,
    { ms: 920, a: 1, w: 120, rgb: d.to === 'bureau' ? NICKEL : GOLD, push: 520, lift: 1 });
});
M.hear('gate', function (d) {
  var a = d.el;
  if (d.beat === 'state') { setTimeout(function () { gates(false); hot(); }, 0); return; }
  if (!a || !cv || (d.beat !== 'open' && d.beat !== 'enter' && d.beat !== 'leave')) return;
  var p = pools[d.id];
  if (!p) {
    p = pools[d.id] = { x: 0, rgb: GLASS[a.dataset.glass] || GLASS.amber, warm: 0, to: 0, pour: -1 };
  }
  p.x = room.stage + (parseFloat(a.style.getPropertyValue('--slot-x')) || 0);
  if (d.beat === 'open') p.pour = 0;
  // A dark house has no light to spill, whoever stands at it.
  else p.to = d.beat === 'enter' && a.dataset.state === 'open' ? 1 : 0;
  hot();
});
M.hear('dispatch', function () {
  if (!ready || !M.awake()) return;
  // Down one of the clear strips between the arches, where it is seen.
  var strips = lamps.filter(function (l) { return l.x > 0 && l.x < W; });
  var l = strips[Math.floor(Math.random() * strips.length)];
  flare = { x: l ? l.x : W * (0.2 + Math.random() * 0.6), t: 0 };
  hot();
});
var strokes = 0, strokeT = 0;
function stroke() {
  if (strokes-- <= 0) return;
  if (room.clock) wave(room.clock.x, room.clock.y, { ms: 2300, a: 0.62, w: 105, rgb: CREAM, push: 130, lift: 0.4 });
  if (strokes > 0) strokeT = setTimeout(stroke, 1600);
}
M.hear('hour', function (d) {
  clearTimeout(strokeT);
  strokes = d.h % 12 || 12;
  stroke();
});
var arrive = false;
M.hear('live', function (d) { arrive = d.how === 'landed'; });
M.hear('layout', function (d) {
  // A throw solves the stage again and moves nothing but the arches, which
  // `releaf` reads without a layout.
  if (!d.same) resettle(60);
});
M.hear('tier', function (d) {
  if (d.tier >= 2) strike();
  else if (cv) size();
});
window.addEventListener('resize', function () { resettle(140); });
window.addEventListener('atrium:motionchange', function () {
  if (M.full()) build(); else strike();
});

/* ---- the frame ------------------------------------------------------------- */
var clock = 0, hotTill = 0, owed = 0, fade = 0, night = root.dataset.theme === 'onyx' ? 1 : 0;
var LA = new Float32Array(LAMPS * 4), LB = new Float32Array(LAMPS * 4), LU = new Float32Array(LAMPS);
var WA = new Float32Array(WAVES * 4), WC = new Float32Array(WAVES * 4), RA = new Float32Array(RINGS * 4);
var PA = new Float32Array(POOLS * 4), PC = new Float32Array(POOLS * 4), PX = new Float32Array(PLATES * 2);

function hot() { hotTill = clock + 2000; }
function toward(v, to, dt, tau) { return v + (to - v) * (1 - Math.exp(-dt / tau)); }
function easeOut(x) { x = 1 - Math.min(1, Math.max(0, x)); return 1 - x * x * x; }

/* At rest the room is drawn thirty times a second, which haze and a creeping
   sun never show, and the loop sleeps between. The pointer or an event buys
   two seconds of every frame, up to ninety a second: light this soft shows
   nothing more on a faster screen. */
var run = M.job(function (dt) {
  if (!gl || !ready) return false;
  clock += dt;
  owed += dt;
  var rest = clock > hotTill ? 30 : 0;
  if (owed < (rest || 11)) return rest ? rest - owed : true;
  step(Math.min(owed, 60));
  owed = 0;
  draw();
  return rest || true;
});

function step(dt) {
  var t = clock / 1000, i;
  fade = Math.min(1, fade + dt / 1200);
  var to = root.dataset.theme === 'onyx' ? 1 : 0;
  night += Math.max(-dt / 560, Math.min(dt / 560, to - night));
  if (arrive) {
    arrive = false;
    if (room.clock) wave(room.clock.x, room.floor + 2, { ms: 1250, a: 0.8, w: 130, rgb: CREAM, push: 380, lift: 0.8 });
  }

  spot.x.step(dt);
  spot.y.step(dt);
  var sp = Math.hypot(spot.x.v, spot.y.v);
  wake.x = toward(wake.x, spot.x.v, dt, 90);
  wake.y = toward(wake.y, spot.y.v, dt, 90);
  spot.swell = toward(spot.swell, Math.min(1, sp / 1700), dt, 160);
  spot.seen = toward(spot.seen, spot.here ? 1 : 0, dt, 260);
  var idle = clock - spot.moved;
  spot.amp = toward(spot.amp, !spot.here ? 0 : idle > 3200 ? 0.3 : 1, dt, !spot.here ? 260 : idle > 3200 ? 1300 : 220);

  for (i = waves.length - 1; i >= 0; i--) {
    var w = waves[i], was = w.r;
    w.t += dt;
    var x = w.t / w.ms;
    if (x > 1.35) { waves.splice(i, 1); continue; }
    // It leaves fast and is still moving when it meets the corners.
    w.r = w.far * 1.12 * (1 - Math.pow(1 - Math.min(1, x / 1.35), 1.7));
    w.a = w.a0 * Math.min(1, w.t / 60) * Math.pow(Math.max(0, 1 - x / 1.35), 0.75);
    if (w.lift) lamps.concat(Object.keys(fans).map(function (id) { return fans[id]; })).forEach(function (l) {
      var u = Math.hypot(l.x - w.x, (l.y0 + l.y1) / 2 - w.y);
      if (u > was && u <= w.r) l.lift = Math.max(l.lift, w.lift);
    });
  }
  for (i = rings.length - 1; i >= 0; i--) {
    rings[i].t += dt;
    if (rings[i].t > 2100) rings.splice(i, 1);
  }
  if (flare) {
    flare.t += dt;
    if (flare.t > 620) {
      ring(flare.x, foot(flare.x) + 14 * room.ui, 0.55);
      var hit = lamps.filter(function (l) { return l.x === flare.x; })[0];
      if (hit) hit.lift = 0.7;
      flare = null;
    }
  }
  Object.keys(pools).forEach(function (id) {
    var p = pools[id];
    p.warm = toward(p.warm, p.to, dt, p.to ? 170 : 420);
    if (p.pour >= 0 && (p.pour += dt / 760) > 1) p.pour = -1;
  });
  everyLamp(function (l) {
    if (l.wait > 0) l.wait -= dt;
    else l.on = toward(l.on, l.to, dt, l.to ? 260 : 90);
    l.lift = toward(l.lift, 0, dt, 520);
  });
  stir(dt, t);
}
function everyLamp(fn) {
  lamps.forEach(fn);
  Object.keys(fans).forEach(function (id) { fn(fans[id]); });
}

/* Each lamp as it burns now: its own slow breath, a flicker in the ones that
   throw their light upward, and what the last wave left in it. */
function burn(t) {
  var n = 0;
  everyLamp(function (l) {
    if (n >= LAMPS || l.on < 0.004) return;
    var b = 0.80 + 0.20 * Math.sin(t * 6283 / l.beat + l.ph);
    if (l.up) b *= 0.90 + 0.06 * Math.sin(t * 7.3 + l.ph) + 0.05 * Math.sin(t * 12.7 + l.ph * 3.1);
    b *= l.amp * l.on * (1 + l.lift * 1.5);
    LA[n * 4] = l.x;
    LA[n * 4 + 1] = l.y0;
    LA[n * 4 + 2] = l.y1;
    LA[n * 4 + 3] = l.reach;
    LB[n * 4] = l.rgb[0] * b;
    LB[n * 4 + 1] = l.rgb[1] * b;
    LB[n * 4 + 2] = l.rgb[2] * b;
    LB[n * 4 + 3] = l.half;
    LU[n] = l.up;
    n++;
  });
  return n;
}
function at(p, name) {
  if (!(name in p.u)) p.u[name] = gl.getUniformLocation(p, name);
  return p.u[name];
}
/* What the light and the dust both read, the same numbers for each. */
var lit = 0;
function common(p) {
  gl.uniform4f(at(p, 'uF'), room.floor, room.fh, room.axis, room.sill);
  gl.uniform3f(at(p, 'uAp'), room.apse.hinge, room.apse.edge, room.apse.fall * room.fh);
  gl.uniform1f(at(p, 'uT'), (clock / 1000) % 7200);
  gl.uniform1f(at(p, 'uU'), room.ui);
  gl.uniform1f(at(p, 'uN'), night);
  gl.uniform1f(at(p, 'uIn'), easeOut(fade));
  gl.uniform4fv(at(p, 'uLA'), LA);
  gl.uniform4fv(at(p, 'uLB'), LB);
  gl.uniform1fv(at(p, 'uLU'), LU);
  gl.uniform1i(at(p, 'uLn'), lit);
  var c = unroll(spot.x.x, spot.y.x);
  gl.uniform4f(at(p, 'uSp'), c[0], c[1], 168 * room.ui * (1 + 0.28 * spot.swell), spot.amp * easeOut(fade));
  gl.uniform4fv(at(p, 'uW'), WA);
  gl.uniform4fv(at(p, 'uWC'), WC);
  var b = room.plates[0];
  gl.uniform2f(at(p, 'uPy'), b ? b.y : -1e4, b ? b.h : 0);
  gl.uniform2fv(at(p, 'uPx'), PX);
}

function draw() {
  var i, l;
  lit = burn(clock / 1000);
  WA.fill(0);
  WC.fill(1);
  waves.forEach(function (w, n) {
    WA.set([w.x, w.y, w.r, w.a], n * 4);
    WC.set([w.rgb[0], w.rgb[1], w.rgb[2], w.w], n * 4);
  });
  PX.fill(-1e4);
  room.plates.forEach(function (b, n) { PX[n * 2] = b.x; PX[n * 2 + 1] = b.w; });
  gl.useProgram(lightP);
  common(lightP);
  gl.uniform2f(at(lightP, 'uB'), cv.height, scale);
  var sx = spot.x.x, sy = spot.y.x;
  gl.uniform4f(at(lightP, 'uRn'), room.run[0], room.run[1], sx, sy);
  RA.fill(0);
  rings.forEach(function (r, n) {
    var x = r.t / 2100;
    RA[n * 4] = r.x;
    RA[n * 4 + 1] = r.y;
    RA[n * 4 + 2] = 300 * room.ui * easeOut(x * 0.92);
    RA[n * 4 + 3] = r.a * Math.min(1, r.t / 50) * Math.pow(1 - x, 1.6);
  });
  gl.uniform4fv(at(lightP, 'uR'), RA);
  PA.fill(0);
  PC.fill(0);
  i = 0;
  Object.keys(pools).forEach(function (id) {
    var p = pools[id], pour = p.pour >= 0 ? Math.sin(Math.PI * Math.pow(p.pour, 0.62)) : 0;
    if (i >= POOLS || p.warm + pour < 0.004) return;
    PA.set([p.x, room.gw * 0.40, p.warm, pour], i * 4);
    PC.set(p.rgb.concat(room.fh * 1.9 * easeOut(Math.max(0, p.pour) * 1.4) + 1), i * 4);
    i++;
  });
  gl.uniform4fv(at(lightP, 'uPo'), PA);
  gl.uniform4fv(at(lightP, 'uPoC'), PC);
  if (flare) {
    var f = flare.t / 620;
    gl.uniform4f(at(lightP, 'uFl'), flare.x, room.sill + (foot(flare.x) - room.sill) * f * f, 7 * room.ui, 0.9 * Math.min(1, flare.t / 90));
  } else gl.uniform4f(at(lightP, 'uFl'), 0, 0, 1, 0);
  gl.disable(gl.BLEND);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  l = 0;
  gl.enableVertexAttribArray(l);
  gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.useProgram(dustP);
  common(dustP);
  gl.uniform4f(at(dustP, 'uC'), W, H, scale, 1.6);
  gl.enable(gl.BLEND);
  gl.bindBuffer(gl.ARRAY_BUFFER, dustB);
  gl.bufferData(gl.ARRAY_BUFFER, dustA, gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.POINTS, 0, dust.length);
}

window.whenLive(build);
})();
