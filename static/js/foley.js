/* The living house (DESIGN.md v8): the foley room.
   Every sound the hall makes is made here, sample by sample, out of what
   happens when things touch. Nothing is recorded and nothing is played back
   twice: each call makes a new take of the same object.

   Four things make a sound.
     A touch has a length. Steel on steel lasts a tenth of a millisecond, a
     finger five. The shorter it is the brighter it rings what it hits, and
     hardly anything touches only once.
     A body answers. It has dozens of ways to ring, close together and
     unrelated, and the high ones die first. An object keeps its own set for
     good; a take only changes where and how hard it was struck.
     Rubbing is thousands of small touches, uneven in time and in size, that
     come faster as the hand does.
     Air is noise whose edge never holds still.

   No DOM and no Web Audio: sound.js runs this in a worker, and node runs it
   for the bench (scripts/sound/render.js). */
(function (host) {
'use strict';
var SR = 48000, TAU = 2 * Math.PI;

/* ---- chance ---------------------------------------------------------------- */
var seed = 1;
function sow(n) { seed = n >>> 0; }
function rnd() {
  seed = seed + 0x6D2B79F5 | 0;
  var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function near(x, by) { return x * (1 + (rnd() * 2 - 1) * by); }
function from(a, b) { return a + (b - a) * rnd(); }
function gauss() { return Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd()); }
// Mean 1, with a long tail: most touches are small and a few are not.
function heavy(s) { return Math.min(6, Math.exp(s * gauss() - s * s / 2)); }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function mix(a, b, u) { return a + (b - a) * u; }
function ease(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
function hill(u, peak) {        // 0 to 1 and back to 0, highest at `peak`
  if (u <= 0 || u >= 1) return 0;
  return u < peak ? 0.5 - 0.5 * Math.cos(Math.PI * u / peak) : 0.5 + 0.5 * Math.cos(Math.PI * (u - peak) / (1 - peak));
}
/* A value that strolls: about `hz` changes of mind a second, mean 0, one wide. */
function stroll(secs, hz) {
  var n = Math.ceil(secs * hz) + 3, v = [], i;
  for (i = 0; i < n; i++) v.push(gauss() * 0.8);
  return function (t) {
    var x = clamp(t * hz, 0, n - 2), k = Math.floor(x), u = x - k;
    u = u * u * (3 - 2 * u);
    return v[k] + (v[k + 1] - v[k]) * u;
  };
}

/* ---- tape ------------------------------------------------------------------ */
function tape(secs) { return new Float32Array(Math.ceil(secs * SR)); }
function lay(out, x, at, a) {
  var o = Math.round(at * SR), n = Math.min(x.length, out.length - o);
  for (var i = Math.max(0, -o); i < n; i++) out[o + i] += x[i] * a;
}
/* Two channels, and a place for each thing in them: louder in the near ear and
   there first. x runs from -1 to 1, or is a path over the seconds of the tape. */
function stage(secs) { return [tape(secs), tape(secs)]; }
function put(st, x, at, pan, a) {
  var o = Math.round((at || 0) * SR), n = x.length, len = st[0].length, moving = typeof pan === 'function';
  a = a === undefined ? 1 : a;
  var p = moving ? 0 : pan, gl = 0, gr = 0, late = 0;
  for (var i = 0; i < n; i++) {
    if (!(i & 63)) {
      if (moving) p = pan(i / SR);
      gl = a * Math.cos((p + 1) * Math.PI / 4) * Math.SQRT2;
      gr = a * Math.sin((p + 1) * Math.PI / 4) * Math.SQRT2;
      late = Math.round(p * 14);
    }
    var j = o + i, l = j + Math.max(0, late), r = j + Math.max(0, -late);
    if (l >= 0 && l < len) st[0][l] += x[i] * gl;
    if (r >= 0 && r < len) st[1][r] += x[i] * gr;
  }
}

/* ---- touches --------------------------------------------------------------- */
/* One contact: a push that rises and falls over `ms`. Its area is what it
   gives to the body, so a short one and a long one of the same weight move
   the low modes alike and only the short one reaches the high ones. */
function touch(F, at, ms, a, grit) {
  var o = at * SR, n = Math.max(1.6, ms * SR / 1000), i0 = Math.max(0, Math.ceil(o)), i1 = Math.min(F.length - 1, Math.floor(o + n));
  var sum = 0, i, w, k;
  if (i1 < i0) { if (i0 < F.length) F[i0] += a; return; }
  for (i = i0; i <= i1; i++) sum += Math.pow(Math.sin(Math.PI * (i - o + 0.02) / (n + 0.04)), 1.5) || 0;
  if (!(sum > 0)) { F[i0] += a; return; }
  k = a / sum;
  for (i = i0; i <= i1; i++) {
    w = Math.pow(Math.sin(Math.PI * (i - o + 0.02) / (n + 0.04)), 1.5) || 0;
    // Two real surfaces meet at their high spots, and those give way unevenly.
    F[i] += k * w * (grit ? Math.max(0, 1 + grit * gauss()) : 1);
  }
}
/* It comes back, sooner and weaker each time, and never by the same amount. */
function bounce(F, at, ms, a, o) {
  o = o || {};
  var n = o.n || 3, gap = o.gap || 0.004, t = at;
  for (var k = 0; k < n; k++) {
    touch(F, t, ms * from(0.8, 1.3), a, o.grit === undefined ? 0.5 : o.grit);
    t += gap * from(0.6, 1.4);
    gap *= o.close || 0.62;
    a *= (o.loss || 0.45) * from(0.6, 1.4);
  }
  return t;
}
/* Rubbing. rate, size and ms are functions of how far along it is (0 to 1). */
function rub(F, at, secs, o) {
  var t = at, end = Math.min(at + secs, F.length / SR), folds = stroll(secs, o.folds || 16), depth = o.depth === undefined ? 0.8 : o.depth;
  while (true) {
    var u = (t - at) / secs, r = Math.max(30, o.rate(u));
    t += -Math.log(1 - rnd()) / r;
    if (t >= end) return;
    u = (t - at) / secs;
    var fold = Math.exp(depth * folds(t - at));
    touch(F, t, (typeof o.ms === 'function' ? o.ms(u) : o.ms) * heavy(0.5), o.size(u) * fold * heavy(o.tail || 1) * (rnd() < 0.5 ? -1 : 1));
  }
}
/* Dry friction: it holds, lets go, and holds again. The body hears a row of
   small jerks whose spacing wanders. */
function creak(F, at, secs, o) {
  var t = at, w = stroll(secs, 11), hold = stroll(secs, 6);
  while (t < at + secs) {
    var u = (t - at) / secs, hz = mix(o.from, o.to, u) * Math.exp(0.35 * w(t - at));
    var a = o.size(u) * clamp(0.75 + 0.7 * hold(t - at), 0, 2);
    if (a > 0.02) bounce(F, t, o.ms, a, { n: 2, gap: 0.0011, loss: 0.5, grit: 0.8 });
    t += from(0.72, 1.28) / hz;
  }
}

/* ---- bodies ---------------------------------------------------------------- */
/* What an object can ring at. Cast once from its own name, so it is the same
   object in every take. `even` spaces the modes by hertz, as a plate does;
   without it they crowd toward the bottom, as in a box of parts.
   t is the seconds a 1 kHz mode takes to fall 60 dB, s how much sooner the
   high ones go. tone is its colour: the decibels of energy it gives back in
   each octave, 63 Hz to 16 kHz, whatever the number of modes there. */
var OCT = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
function colour(tone, f) {
  var x = clamp(Math.log(f / 63) / Math.LN2, 0, 7.999), k = Math.floor(x);
  return mix(tone[k], tone[k + 1], x - k);
}
var cast = {};
function body(name, o) {
  if (cast[name]) return cast[name];
  var keep = seed, h = 2166136261, m = [], i;
  for (i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  sow(h);
  for (i = 0; i < o.n; i++) {
    var u = (i + rnd()) / o.n, f = o.even ? o.lo + (o.hi - o.lo) * u : o.lo * Math.pow(o.hi / o.lo, u);
    var t = o.t * Math.pow(f / 1000, -(o.s || 0.5)) * from(0.65, 1.45), crowd = o.even ? f : 1;
    m.push({ f: f, g: (rnd() < 0.5 ? -1 : 1) * (0.35 + 0.75 * Math.abs(gauss())) * Math.pow(10, colour(o.tone, f) / 20) / Math.sqrt(t * crowd), t: t });
  }
  // Every body gives back the same energy for the same blow.
  var e = 0;
  m.forEach(function (x) { e += x.g * x.g * x.t; });
  e = Math.sqrt(4 * 6.908 / (SR * e));
  m.forEach(function (x) { x.g *= e; });
  seed = keep;
  return (cast[name] = m);
}
/* Things that ring on purpose: a table of [ratio, dB, seconds], every partial
   a close pair, because nothing cast or turned is quite round. */
function ringing(name, f, table, o) {
  if (cast[name]) return cast[name];
  o = o || {};
  var keep = seed, h = 2166136261, m = [];
  for (var i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  sow(h);
  table.forEach(function (p) {
    var at = f * p[0] * near(1, o.out || 0.004), g = Math.pow(10, p[1] / 20), split = from(0.0012, 0.006) * (o.split || 1);
    m.push({ f: at, g: g * from(0.6, 0.8), t: p[2] * from(0.85, 1.15) });
    m.push({ f: at * (1 + split), g: -g * from(0.35, 0.65), t: p[2] * from(0.75, 1.1) });
  });
  var e = 0;
  m.forEach(function (x) { e += x.g * x.g; });
  m.forEach(function (x) { x.g /= Math.sqrt(e); });
  seed = keep;
  return (cast[name] = m);
}
/* A push F, at `at`, through a body. `point` is how much the place it was
   struck changes from take to take. */
function ring(out, at, F, modes, a, point) {
  var o = Math.round(at * SR), nF = F.length, room = out.length - o;
  point = point === undefined ? 0.45 : point;
  var first = 0;
  while (first < nF && !F[first]) first++;
  for (var k = 0; k < modes.length; k++) {
    var m = modes[k];
    if (m.f > SR * 0.45) continue;
    var w = TAU * m.f / SR, r = Math.exp(-6.908 / (m.t * SR)), b1 = 2 * r * Math.cos(w), b2 = r * r;
    var g = a * m.g * r * Math.sin(w) * (1 + point * (rnd() * 2 - 1));
    var stop = Math.min(room, nF + Math.ceil(m.t * SR * 1.1)), y1 = 0, y2 = 0, x1 = 0;
    for (var i = first; i < stop; i++) {
      var y = b1 * y1 - b2 * y2 + g * x1;
      x1 = i < nF ? F[i] : 0;
      y2 = y1;
      y1 = y;
      out[o + i] += y;
    }
  }
}
/* The air the contact itself pushes: no pitch, all edge. */
function edge(out, at, F, a) {
  var o = Math.round(at * SR), n = Math.min(F.length, out.length - o);
  for (var i = 1; i < n; i++) out[o + i] += a * (F[i] - F[i - 1]);
}

/* ---- filters and air ------------------------------------------------------- */
function low(x, hz) {        // one pole; hz may be a function of seconds
  var y = 0, k = 0, moving = typeof hz === 'function';
  if (!moving) k = 1 - Math.exp(-TAU * hz / SR);
  for (var i = 0; i < x.length; i++) {
    if (moving && !(i & 31)) k = 1 - Math.exp(-TAU * hz(i / SR) / SR);
    y += k * (x[i] - y);
    x[i] = y;
  }
  return x;
}
function high(x, hz) {
  var y = 0, k = 1 - Math.exp(-TAU * hz / SR);
  for (var i = 0; i < x.length; i++) { y += k * (x[i] - y); x[i] -= y; }
  return x;
}
/* Turbulence. `amp` and `top` are functions of 0 to 1; both wander besides, the
   edge with the force, because harder air is brighter air. */
function blow(out, at, secs, o) {
  var n = Math.floor(secs * SR), x = new Float32Array(n), g1 = stroll(secs, o.gust || 9), g2 = stroll(secs, (o.gust || 9) * 3.7), e = stroll(secs, 23);
  var a = 0, k = 0, y1 = 0, y2 = 0, y3 = 0, hp = 0, kh = 1 - Math.exp(-TAU * (o.bottom || 60) / SR), dep = o.depth === undefined ? 0.45 : o.depth;
  for (var i = 0; i < n; i++) {
    if (!(i & 31)) {
      var t = i / SR, u = i / n, g = dep * g1(t) + 0.5 * dep * g2(t);
      a = o.amp(u) * Math.exp(g);
      k = 1 - Math.exp(-TAU * clamp(o.top(u) * Math.exp(0.5 * g + 0.12 * e(t)), 30, 18000) / SR);
    }
    var w = gauss();
    y1 += k * (w - y1);
    y2 += k * (y1 - y2);
    y3 += Math.min(1, k * 2.6) * (y2 - y3);
    hp += kh * (y3 - hp);
    x[i] = (y3 - hp) * a;
  }
  if (o.through) o.through(x);
  lay(out, x, at, 1);
}
/* The desk, the wall, the panel it is screwed to: a handful of returns inside
   six milliseconds. Without them a thing hangs in nothing. */
function nearby(x, a) {
  var src = low(x.slice(), 5200), taps = [0.0007, 0.0013, 0.0021, 0.0034, 0.0056];
  taps.forEach(function (t, i) { lay(x, src, near(t, 0.12), a * Math.pow(0.8, i) * (i % 2 ? -1 : 1)); });
}

/* ---- what the house is made of --------------------------------------------- */
function B(name) {
  var o = STUFF[name];
  return body(name, o);
}
var STUFF = {
  //                                                                 63  125  250  500   1k   2k   4k   8k  16k
  // small steel: springs, blades and contacts inside a switch
  contact:  { lo: 900, hi: 17000, n: 110, even: true, t: 0.034, s: 0.4, tone: [-60, -60, -50, -34, -22, -10, -2, -4, -12] },
  latch:    { lo: 500, hi: 17000, n: 120, even: true, t: 0.09, s: 0.45, tone: [-60, -60, -40, -24, -15, -10, -4, -3, -10] },
  click:    { lo: 1300, hi: 17500, n: 100, even: true, t: 0.04, s: 0.4, tone: [-60, -60, -60, -40, -26, -10, -3, -2, -9] },
  // the plate or box a small part is screwed to
  bezel:    { lo: 300, hi: 12000, n: 130, t: 0.036, s: 0.5, tone: [-50, -40, -24, -13, -7, -2, -8, -15, -28] },
  case:     { lo: 90, hi: 6000, n: 90, t: 0.04, s: 0.2, tone: [-20, -8, -4, -4, -7, -10, -18, -28, -40] },
  // timber
  panel:    { lo: 90, hi: 9000, n: 120, t: 0.12, s: 0.3, tone: [-14, -7, -4, -5, -8, -12, -18, -25, -34] },
  carcase:  { lo: 58, hi: 6500, n: 120, t: 0.14, s: 0.25, tone: [-6, -3, -5, -10, -14, -20, -26, -34, -44] },
  door:     { lo: 38, hi: 5500, n: 120, t: 0.17, s: 0.25, tone: [-2, -4, -8, -12, -17, -22, -28, -36, -46] },
  flat:     { lo: 48, hi: 5000, n: 100, t: 0.13, s: 0.3, tone: [-4, -3, -6, -10, -15, -20, -26, -36, -46] },
  // stone
  slate:    { lo: 170, hi: 12000, n: 130, t: 0.14, s: 0.4, tone: [-30, -16, -8, -6, -6, -8, -10, -14, -24] },
  // soft things
  palm:     { lo: 70, hi: 2600, n: 40, t: 0.02, s: 0.4, tone: [-8, -3, -4, -9, -16, -26, -40, -50, -60] },
  rope:     { lo: 200, hi: 9000, n: 70, t: 0.014, s: 0.3, tone: [-40, -20, -10, -5, -4, -6, -11, -18, -30] },
  card:     { lo: 260, hi: 16000, n: 120, t: 0.028, s: 0.3, tone: [-40, -26, -16, -11, -8, -7, -7, -7, -12] },
  rubber:   { lo: 60, hi: 3000, n: 50, t: 0.03, s: 0.5, tone: [-6, -3, -5, -10, -18, -28, -40, -50, -60] },
  // brass
  rail:     { lo: 500, hi: 17000, n: 130, even: true, t: 0.3, s: 0.5, tone: [-60, -60, -40, -28, -18, -13, -5, -4, -9] },
  tube:     { lo: 300, hi: 15000, n: 130, even: true, t: 0.2, s: 0.55, tone: [-60, -40, -22, -12, -8, -7, -7, -11, -20] },
  hook:     { lo: 600, hi: 16000, n: 90, even: true, t: 0.17, s: 0.5, tone: [-60, -60, -40, -22, -14, -9, -4, -5, -12] },
  leaf:     { lo: 420, hi: 17000, n: 150, even: true, t: 0.42, s: 0.45, tone: [-60, -50, -36, -24, -16, -12, -4, -4, -9] },
  copper:   { lo: 380, hi: 16000, n: 130, even: true, t: 0.15, s: 0.5, tone: [-60, -40, -28, -16, -11, -9, -6, -6, -13] },
  iron:     { lo: 200, hi: 13000, n: 120, even: true, t: 0.1, s: 0.45, tone: [-50, -26, -14, -9, -7, -7, -8, -12, -22] },
  // a lamp's shade and its wire, too light to hold a note
  shade:    { lo: 110, hi: 5200, n: 60, t: 0.016, s: 0.3, tone: [-20, -8, -5, -6, -8, -12, -18, -28, -40] }
};
function ringBody(i) { return body('ring' + i, { lo: 1500 + 170 * i, hi: 17000, n: 60, even: true, t: 0.3, s: 0.35, tone: [-60, -60, -60, -40, -22, -14, -5, -4, -8] }); }

/* One small mechanical event: a row of touches through a few bodies. */
function clack(out, at, a, o) {
  var span = 0.012 + (o.n || 3) * (o.gap || 0.003) * 2.2, F = tape(span + (o.ms || 0.1) / 1000 + 0.002);
  bounce(F, 0.0006, o.ms || 0.1, 1, o);
  o.in.forEach(function (b) { ring(out, at, F, typeof b[0] === 'string' ? B(b[0]) : b[0], a * b[1], o.point); });
  if (o.edge) edge(out, at, F, a * o.edge);
}
/* Weight arriving: long soft contact, into something big. */
function thump(out, at, a, ms, name, grit) {
  var F = tape(ms / 1000 + 0.03);
  touch(F, 0.0004, ms, 1, grit === undefined ? 0.25 : grit);
  touch(F, 0.0004 + ms / 1000 * from(0.5, 0.9), ms * from(0.5, 0.8), from(0.15, 0.4), 0.4);
  ring(out, at, F, B(name), a);
}
/* Cloth: dry fibre over fibre, and the weight of air it carries. speed(u) runs
   0 to 1; weight is how much of it is air. */
function cloth(out, at, secs, speed, a, weight, bright) {
  var F = tape(secs + 0.02);
  rub(F, 0, secs, { folds: 15, depth: 0.75, tail: 1.1, ms: function (u) { return 0.09 + 0.3 * (1 - speed(u)); },
    rate: function (u) { return 500 + 7000 * speed(u); }, size: function (u) { return 0.02 + Math.pow(speed(u), 1.4); } });
  low(F, function (t) { return (900 + 6500 * speed(t / secs)) * (bright || 1); });
  high(F, 240);
  lay(out, F, at, a * 2.2);
  if (weight) blow(out, at, secs, { gust: 7, depth: 0.55, bottom: 45, amp: function (u) { return a * weight * Math.pow(speed(u), 1.2); },
    top: function (u) { return 130 + 420 * speed(u); } });
}
/* Lamps on the mains: twice the line's frequency and its multiples, none of
   them quite steady. */
var MAINS = [[120, 1], [240, 0.42], [360, 0.3], [180, 0.07], [480, 0.13], [600, 0.12], [720, 0.05], [840, 0.045], [1080, 0.025], [1320, 0.012]];
/* What is heard is not the current but what it shakes: wire on its hooks, a
   shade in its ring. Those rattle once a half cycle, never twice the same, so
   most of it is a soft buzz with the line's rate in it, and little is a note. */
function hum(out, at, secs, amp, a) {
  var n = Math.min(Math.floor(secs * SR), out.length - Math.round(at * SR)), x = new Float32Array(Math.max(0, n)), F = new Float32Array(x.length);
  MAINS.slice(0, 4).forEach(function (h) {
    var ph = rnd() * TAU, w = TAU * h[0] / SR, lev = 0.5 * h[1] * near(1, 0.25), s = stroll(secs, 7), d = stroll(secs, 5), g = 0;
    for (var i = 0; i < n; i++) {
      if (!(i & 63)) { g = lev * amp(i / n) * (1 + 0.45 * s(i / SR)); ph += 0.12 * d(i / SR); }
      x[i] += g * Math.sin(ph + w * i);
    }
  });
  for (var k = 0, t = rnd() / 120, loose = stroll(secs, 9); t < secs; k++, t += (k % 2 ? 0.9 : 1.1) * near(1 / 120, 0.03)) {
    touch(F, t, near(0.5, 0.4), amp(t / secs) * heavy(0.7) * (k % 2 ? 1 : -0.7) * Math.exp(0.5 * loose(t)), 0.9);
  }
  ring(x, 0, F, B('shade'), 5);
  lay(out, x, at, a);
}
/* An arc: air torn open twice a cycle, each time by a different amount, and
   splutter on top. */
function arc(out, at, secs, a) {
  var n = Math.floor(secs * SR), x = new Float32Array(n), ph = rnd(), burst = 0, y = 0, width = 0.3;
  for (var i = 0; i < n; i++) {
    var u = i / n, before = ph;
    ph += 120 / SR * (1 + 0.02 * gauss() * 0.1);
    if (Math.floor(ph) !== Math.floor(before) || !i) { burst = heavy(0.8) * Math.pow(1 - u, 1.5); width = from(0.12, 0.45); }
    var c = ph % 1, gate = c < width ? Math.pow(Math.sin(Math.PI * c / width), 0.6) : 0.03;
    x[i] = gauss() * gate * burst;
    if (rnd() < 900 / SR) y = heavy(1.2) * (rnd() < 0.5 ? -1 : 1) * Math.pow(1 - u, 1.2) * 3;
    x[i] += y;
    y *= 0.55;
  }
  high(x, 900);
  low(x, 9500);
  lay(out, x, at, a);
}

/* ---- the ringing things ---------------------------------------------------- */
/* Six call bells. Turned brass and nickel silver, each its own size and cast.
   [ratio, dB, seconds], after small bells that were measured. */
var BELLS = [
  [[1, -11, 2.6], [2.67, 0, 1.9], [3.85, -5, 0.85], [4.05, -7, 0.5], [4.89, 1, 0.55], [5.85, -3, 0.42], [6.7, -3, 0.4], [7.5, -4, 0.36], [8.7, -5, 0.3], [10.2, -7, 0.24], [11.1, -9, 0.2], [12.4, -9, 0.17], [14.1, -11, 0.13]],
  [[1, -9, 1.6], [2.78, 0, 1.2], [4.1, -4, 0.4], [4.33, -6, 0.34], [5.25, 0, 0.62], [6.2, -4, 0.36], [7.4, -4, 0.32], [8.4, -5, 0.28], [9.4, -6, 0.24], [10.9, -8, 0.2], [12.1, -8, 0.19], [13.8, -11, 0.14]],
  [[1, -10, 3], [2.5, 0, 2.3], [3.3, -12, 0.5], [4.75, -1, 0.65], [4.9, -4, 0.45], [6.1, -7, 0.3], [7.25, -4, 0.22], [8.2, -7, 0.18], [9.6, -9, 0.14]]
];
var BELL_HZ = [980, 1130, 1290, 1480, 1690, 1930];
function bellOf(i) { return ringing('bell' + i, BELL_HZ[i % 6], BELLS[i % 3], { split: 1.1, out: 0.012 }); }
var GONG = (function () {
  // A wire coil is a long bar: its partials go as the odd numbers squared.
  var t = [];
  for (var n = 1; n < 21; n++) {
    var r = Math.pow((2 * n + 1) / 3, 2), f = 58 * r;
    t.push([r, f < 150 ? -15 : f < 500 ? -4 : f < 1500 ? 0 : -4.2 * Math.log(f / 1500) / Math.LN2, 6.4 * Math.pow(Math.max(f, 120) / 300, -0.6)]);
  }
  return t;
})();
var GLASS = [[1, -4, 0.45], [1.31, -9, 0.4], [1.73, -14, 0.3], [2.71, 0, 0.36], [2.88, -3, 0.33], [3.1, -2, 0.28], [3.72, -4, 0.26], [4.03, -3, 0.24], [4.5, -8, 0.2], [5.1, -6, 0.18], [6.3, -8, 0.14]];
/* The clapper on the lip. slow is a graze. */
function peal(out, at, i, a, ms, tick) {
  var F = tape(0.02);
  bounce(F, 0.0005, ms, 1, { n: 2, gap: 0.0016, loss: 0.25, grit: 0.4 });
  ring(out, at, F, bellOf(i), a, 0.5);
  ring(out, at, F, B('click'), a * tick, 0.5);
  edge(out, at, F, a * tick * 0.5);
}

/* ---- the takes -------------------------------------------------------------
   lufs is the loudest 400 ms of the finished take; `peak` the most it may
   reach on the way. Each make() returns one channel, or two when the thing is
   wide. The moments inside are those of the movement on the page. */
var ACT = -26, SMALL = -33, HAND = -30, PASS = -41;
var TAKES = {
  /* the arches */
  'gate.enter': { lufs: PASS, make: function () {
    var x = tape(0.55), top = from(0.28, 0.42);
    cloth(x, 0, 0.5, function (u) { return 0.5 * hill(u, top); }, 1, 0.5, 0.7);
    return [x];
  } },
  'gate.press': { lufs: SMALL, make: function () {
    var x = tape(0.36), F = tape(0.3);
    thump(x, 0.001, 1, from(5, 8), 'palm');
    thump(x, from(0.012, 0.02), 0.45, from(4, 6), 'palm');
    // The fibres take the strain: a few sharp give-ways inside a dry rustle.
    rub(F, 0.012, 0.13, { folds: 34, depth: 1.1, tail: 1.3, ms: 0.35, rate: function (u) { return 2600 * (1 - u) + 200; }, size: function (u) { return 0.05 * hill(u, 0.3); } });
    creak(F, 0.03, 0.1, { from: 95, to: 48, ms: 0.3, size: function (u) { return 0.05 * hill(u, 0.4); } });
    ring(x, 0, F, B('rope'), 1.5);
    edge(x, 0, F, 0.25);
    nearby(x, 0.2);
    return [x];
  } },
  'gate.open': { lufs: ACT, make: function () {
    var st = stage(0.95), rings = 7;
    function pace(t) { return t < 0.42 ? hill(t / 0.42, 0.36) : 0; }
    [-1, 1].forEach(function (side) {
      var fast = near(1, 0.06), k;
      for (k = 0; k < rings; k++) {
        // A ring slides until the one ahead of it stops it. The outer ones stop first.
        var x = tape(0.8), stop = (0.1 + 0.31 * Math.pow((k + 1) / rings, 0.8)) * fast * near(1, 0.04), F = tape(0.5);
        rub(F, 0.004 + 0.01 * k * rnd(), stop, { folds: 40, depth: 1, tail: 1.2, ms: 0.07,
          rate: function (u) { return 150 + 1500 * pace(u * stop); }, size: function (u) { return 0.013 * Math.pow(pace(u * stop), 1.3); } });
        // Two or three hard skips on the way, where the rail has a joint or a dent.
        for (var j = 0; j < 3; j++) { var s = from(0.25, 0.95) * stop; bounce(F, s, 0.07, 0.16 * pace(s) * heavy(0.7), { n: 3, gap: 0.006 }); }
        bounce(F, stop, 0.07, from(0.15, 0.4) * (0.5 + pace(stop * 0.9)), { n: 4, gap: 0.011, loss: 0.5 });
        ring(x, 0, F, ringBody(k), 1);
        ring(x, 0, F, B('rail'), 0.4);
        edge(x, 0, F, 0.25);
        put(st, x, 0, (function (home, far) { return function (t) { return side * mix(home, far, ease(t / stop)); }; })(0.05 + 0.02 * k, 0.5 - 0.045 * (rings - k)), 1);
      }
      var c = tape(0.8);
      cloth(c, 0, 0.62, function (u) { var t = u * 0.62; return t < 0.42 ? pace(t) : 0.42 * hill((t - 0.4) / 0.22, 0.45); }, 0.03, 1.5, 0.8);
      // It arrives, and folds up on itself.
      thump(c, 0.452 * fast, 0.07, 18, 'flat', 0.5);
      thump(c, 0.5 * fast, 0.04, 22, 'flat', 0.5);
      put(st, c, 0, function (t) { return side * mix(0.08, 0.5, ease(t / 0.45)); }, 1);
    });
    return st;
  } },
  'gate.dark': { lufs: HAND, make: function () {
    var x = tape(0.95), F, t;
    // Slipping down, then flat on to the board, then hanging from its tacks.
    F = tape(0.17);
    rub(F, 0.01, 0.15, { folds: 30, ms: 0.12, rate: function (u) { return 300 + 2600 * u; }, size: function (u) { return 0.012 * u; } });
    ring(x, 0, F, B('card'), 1);
    clack(x, 0.168, 1, { ms: 0.22, n: 4, gap: 0.007, loss: 0.6, grit: 0.9, in: [['card', 1.2], ['panel', 0.4]], edge: 0.5 });
    F = tape(0.12);
    rub(F, 0, 0.11, { folds: 45, depth: 1, ms: 0.1, rate: function (u) { return 3000 * (1 - u); }, size: function (u) { return 0.03 * Math.pow(1 - u, 1.5); } });
    ring(x, 0.172, F, B('card'), 1);
    clack(x, near(0.181, 0.02), 0.35, { ms: 0.08, n: 3, gap: 0.002, in: [['click', 0.6], ['panel', 0.25]], edge: 0.4 });
    clack(x, near(0.196, 0.03), 0.22, { ms: 0.08, n: 2, gap: 0.002, in: [['click', 0.6], ['panel', 0.2]], edge: 0.4 });
    for (t = 0.33; t < 0.75; t += from(0.1, 0.15)) {
      clack(x, t, near(0.3, 0.4) * Math.pow(0.8 - t, 1.1), { ms: 0.25, n: 5, gap: 0.006, loss: 0.7, grit: 0.9, in: [['card', 1], ['panel', 0.25]], edge: 0.4 });
    }
    nearby(x, 0.25);
    return [x];
  } },
  'gate.up': { lufs: SMALL + 1, make: function () {
    var x = tape(0.95);
    snap(x, 0.002, 1);
    // Tungsten stretches as it warms; the glass and its wires say so.
    pings(x, [0.05, 0.12, 0.23], 0.05);
    hum(x, 0.01, 0.9, function (u) { return Math.min(1, u * 14) * (0.35 + 0.65 * Math.exp(-u * 5)) * Math.pow(1 - u, 1.6); }, 0.02);
    nearby(x, 0.2);
    return [x];
  } },
  'gate.down': { lufs: SMALL + 1, make: function () {
    var x = tape(1.0);
    snap(x, 0.002, 0.85);
    pings(x, [0.17, 0.36, 0.66], 0.04);
    nearby(x, 0.2);
    return [x];
  } },

  /* the lever */
  'throw.pull': { lufs: HAND - 1, make: function () {
    var x = tape(0.5), F = tape(0.4);
    thump(x, 0.001, 1, 6, 'palm');
    clack(x, 0.006, 0.4, { ms: 0.4, n: 4, gap: 0.006, in: [['iron', 1], ['slate', 0.4]], edge: 0.2 });
    creak(F, 0.05, near(0.2, 0.15), { from: 62, to: 118, ms: 0.16, size: function (u) { return 0.09 * hill(u, 0.6); } });
    rub(F, 0.04, 0.23, { folds: 30, ms: 0.15, rate: function (u) { return 900 + 1500 * hill(u, 0.5); }, size: function (u) { return 0.008 * hill(u, 0.5); } });
    ring(x, 0, F, B('iron'), 1);
    ring(x, 0, F, B('slate'), 0.6);
    edge(x, 0, F, 0.15);
    nearby(x, 0.25);
    return [x];
  } },
  'throw.break': { lufs: ACT + 1, make: function () {
    var x = tape(0.6), F = tape(0.12);
    // Dragged out of spring jaws, then free all at once.
    rub(F, 0, 0.034, { folds: 60, ms: 0.06, tail: 1.3, rate: function () { return 9000; }, size: function (u) { return 0.035 * (0.3 + u); } });
    bounce(F, 0.035, 0.09, 1, { n: 4, gap: 0.0035, loss: 0.5 });
    ring(x, 0, F, B('copper'), 1);
    ring(x, 0, F, B('slate'), 0.6);
    edge(x, 0, F, 0.6);
    arc(x, 0.034, from(0.14, 0.24), 0.16);
    thump(x, 0.036, 0.5, 2.5, 'carcase');
    nearby(x, 0.2);
    return [x];
  } },
  'throw.make': { lufs: ACT + 1, make: function (bureau) {
    var st = stage(1.9), x = tape(1.2), F = tape(0.1), n = 6 + Math.floor(rnd() * 4), at = 0.07, i;
    // Two blades, a hair apart, wiping into the jaws before they seat.
    rub(F, 0, 0.012, { folds: 90, ms: 0.05, rate: function () { return 12000; }, size: function () { return 0.03; } });
    bounce(F, 0.011, 0.14, 1, { n: 4, gap: 0.006, loss: 0.42 });
    bounce(F, 0.011 + from(0.003, 0.007), 0.12, 0.7, { n: 3, gap: 0.005, loss: 0.42 });
    ring(x, 0, F, B('copper'), 0.8);
    ring(x, 0, F, B('slate'), 1.3);
    edge(x, 0, F, 0.4);
    thump(x, 0.012, 3.6, 3.2, 'carcase');
    thump(x, 0.013, 2.6, 7, 'door');
    clack(x, 0.034, 0.18, { ms: 0.3, n: 5, gap: 0.012, loss: 0.7, in: [['iron', 1]], edge: 0.1 });
    put(st, x, 0, 0, 1);
    for (i = 0; i < n; i++) {
      var c = tape(0.4), side = i % 2 ? 1 : -1, far = (i + 1) / n;
      relay(c, 0.001, 'relay' + (i % 5), 1);
      low(c, mix(11000, 4200, far));
      put(st, c, at, side * mix(0.12, 0.85, far), near(0.42, 0.3) * mix(1, 0.4, far));
      at += near(0.056, 0.5);
    }
    var h = tape(1.8);
    hum(h, 0, 1.8, function (u) { return ease(u * 9) * (0.4 + 0.6 * Math.exp(-Math.pow((u - 0.16) * 6, 2))) * Math.pow(1 - u, 1.3); }, bureau ? 0.09 : 0.11);
    pings(h, [0.16, 0.24, 0.37, 0.52, 0.8], 0.05);
    put(st, h, 0.08, -0.05, 1);
    return st;
  } },
  'throw.seat': { lufs: HAND + 1, make: function () {
    var x = tape(0.55), F = tape(0.08);
    bounce(F, 0.001, 0.13, 1, { n: 4, gap: 0.007, loss: 0.5 });
    ring(x, 0, F, B('copper'), 0.7);
    ring(x, 0, F, B('slate'), 1.2);
    edge(x, 0, F, 0.4);
    thump(x, 0.002, 1.4, 3, 'carcase');
    nearby(x, 0.2);
    return [x];
  } },
  'throw.releaf': { lufs: ACT - 7, make: function () {
    var st = stage(1.7);
    [-0.5, 0.45, 0.02].forEach(function (pan, k) {
      // Flats on castors over boards: wheels, planks, and the cloth on them.
      var lurch = stroll(1.5, 3.2), x = tape(1.65), F = tape(1.6), pace = function (u) { return clamp(hill(u, 0.3) * (1 + 0.55 * lurch(u * 1.5)), 0, 1.4); }, t = 0.02 + 0.03 * k;
      rub(F, t, 1.45, { folds: 9, depth: 0.7, tail: 1.2, ms: 1.6, rate: function (u) { return 120 + 700 * pace(u); }, size: function (u) { return 0.05 * pace(u); } });
      for (t = 0.08; t < 1.4; t += from(0.05, 0.17)) bounce(F, t, 1.4, 0.35 * pace(t / 1.5) * heavy(0.7), { n: 2, gap: 0.014 });
      ring(x, 0, F, B(k === 1 ? 'door' : 'flat'), 1);
      ring(x, 0, F, B('panel'), 0.3);
      cloth(x, 0, 1.5, pace, 0.006, 3, 0.35);
      creak(F = tape(0.7), 0, 0.45, { from: 30, to: 55, ms: 0.7, size: function (u) { return 0.06 * hill(u, 0.5); } });
      ring(x, from(0.25, 0.7), F, B('panel'), 0.9);
      put(st, x, 0, pan, 1);
    });
    return st;
  } },
  'throw.landed': { lufs: ACT - 2, make: function () {
    var st = stage(0.85);
    [[0, 0, 1], [near(0.052, 0.3), -0.55, 0.45], [near(0.105, 0.25), 0.55, 0.38]].forEach(function (p, k) {
      var x = tape(0.7);
      thump(x, 0.001, 3, 6, 'door');
      thump(x, 0.003, 1.6, 3, k ? 'flat' : 'carcase');
      clack(x, 0.001, 0.8, { ms: 1.1, n: 4, gap: 0.016, loss: 0.5, in: [['panel', 1], ['carcase', 0.8]], edge: 0.6 });
      clack(x, from(0.02, 0.05), 0.12, { ms: 0.2, n: 5, gap: 0.014, loss: 0.7, in: [['iron', 1]] });
      put(st, x, p[0], p[1], p[2]);
    });
    return st;
  } },

  /* the Ledger */
  'ledger.open': { lufs: ACT - 4, make: function () {
    var st = stage(1.5), x = tape(0.75), F = tape(0.4), pace = function (u) { return hill(u, 0.42); }, t;
    clack(x, 0.001, 0.3, { ms: 0.12, n: 3, gap: 0.004, in: [['latch', 0.8], ['carcase', 0.6]], edge: 0.3 });
    // Full of cards, on worn runners.
    rub(F, 0.006, 0.255, { folds: 26, depth: 0.7, tail: 1.2, ms: 0.5, rate: function (u) { return 500 + 3000 * pace(u); }, size: function (u) { return 0.028 * Math.pow(pace(u), 1.2); } });
    for (t = 0.03; t < 0.25; t += from(0.018, 0.045)) bounce(F, t, 0.5, 0.12 * pace(t / 0.26) * heavy(0.6), { n: 2, gap: 0.004 });
    ring(x, 0, F, B('carcase'), 1.1);
    ring(x, 0, F, B('panel'), 0.8);
    edge(x, 0, F, 0.35);
    thump(x, 0.26, 1.5, 3.4, 'carcase');
    clack(x, 0.26, 1, { ms: 0.7, n: 4, gap: 0.012, loss: 0.45, in: [['panel', 1], ['carcase', 0.7]], edge: 0.7 });
    clack(x, 0.264, 0.12, { ms: 0.4, n: 6, gap: 0.013, loss: 0.75, in: [['card', 1], ['latch', 0.3]], edge: 0.5 });
    nearby(x, 0.2);
    put(st, x, 0, 0.12, 1);
    capsule(st, 0.4, 0.62, [0.3, 0.52, 0.71, 0.87], 0.62);
    return st;
  } },
  'ledger.close': { lufs: ACT - 5, make: function () {
    var x = tape(0.85), F = tape(0.4), pace = function (u) { return hill(u, 0.55); }, t;
    rub(F, 0.002, 0.29, { folds: 26, depth: 0.7, tail: 1.2, ms: 0.5, rate: function (u) { return 500 + 3000 * pace(u); }, size: function (u) { return 0.026 * Math.pow(pace(u), 1.2); } });
    for (t = 0.03; t < 0.28; t += from(0.02, 0.05)) bounce(F, t, 0.5, 0.1 * pace(t / 0.29) * heavy(0.6), { n: 2, gap: 0.004 });
    ring(x, 0, F, B('carcase'), 1.1);
    ring(x, 0, F, B('panel'), 0.8);
    edge(x, 0, F, 0.35);
    thump(x, 0.3, 2.6, 4.2, 'carcase');
    clack(x, 0.3, 0.9, { ms: 0.9, n: 3, gap: 0.011, loss: 0.35, in: [['panel', 1], ['carcase', 0.8]], edge: 0.6 });
    clack(x, near(0.322, 0.02), 0.34, { ms: 0.1, n: 4, gap: 0.004, loss: 0.55, in: [['latch', 1], ['bezel', 0.5]], edge: 0.4 });
    nearby(x, 0.2);
    return [x];
  } },
  'ledger.drop': { lufs: HAND, make: function () {
    var x = tape(1.0), F = tape(0.16), i, a = 0.4;
    tubeAir(x, 0, 0.1, 0.05, function (u) { return Math.pow(u, 0.7) * (1 - Math.pow(u, 6)); });
    clack(x, 0.088, 1, { ms: 0.16, n: 4, gap: 0.006, loss: 0.45, in: [['tube', 1], ['hook', 0.6]], edge: 0.35 });
    thump(x, 0.089, 0.8, 1.8, 'panel');
    rub(F, 0, 0.14, { folds: 28, ms: 0.14, tail: 1.2, rate: function (u) { return 2600 * (1 - u) + 200; }, size: function (u) { return 0.02 * Math.pow(1 - u, 1.4); } });
    ring(x, 0.1, F, B('card'), 1.2);
    edge(x, 0.1, F, 0.3);
    // The knock goes on down the pipe, from clip to clip.
    for (i = 1; i < 6; i++, a *= 0.56) {
      var far = tape(0.3);
      clack(far, 0.001, 1, { ms: 0.2 + 0.05 * i, n: 2, gap: 0.004, in: [['tube', 1]], edge: 0.1 });
      low(far, 6500 / i);
      lay(x, far, 0.088 + 0.045 * i * near(1, 0.05), a);
    }
    high(x, 90);
    nearby(x, 0.15);
    return [x];
  } },
  'ledger.dwell': { lufs: PASS, make: function () {
    var x = tape(0.5), t = 0.006, u;
    while (t < 0.415) {
      u = t / 0.42;
      clack(x, t, near(mix(0.55, 1, u), 0.4), { ms: 0.05, n: 2 + Math.floor(rnd() * 3), gap: 0.0019, loss: 0.55, in: [['click', 1], ['bezel', 0.45], ['hook', 0.25]], edge: 0.2 });
      t += near(mix(0.034, 0.02, u), 0.18);
    }
    var F = tape(0.42);
    rub(F, 0, 0.42, { folds: 40, ms: 0.06, rate: function () { return 1800; }, size: function (u) { return 0.018 * hill(u, 0.8); } });
    ring(x, 0, F, B('click'), 1);
    return [x];
  } },
  'ledger.read': { lufs: SMALL + 1, make: function () {
    var x = tape(0.6), F = tape(0.02);
    clack(x, 0.001, 0.6, { ms: 0.07, n: 5, gap: 0.0042, loss: 0.7, in: [['latch', 1.2], ['bezel', 0.25]], edge: 0.2 });
    bounce(F, 0.0005, 0.05, 1, { n: 3, gap: 0.003, loss: 0.4 });
    var g = near(0.021, 0.2);
    ring(x, g, F, ringing('jewel', 2480, GLASS, { split: 1.6 }), 0.018, 0.5);
    ring(x, g, F, body('jewelbed', { lo: 1800, hi: 17000, n: 60, even: true, t: 0.12, s: 0.3, tone: [-60, -60, -60, -40, -20, -9, -6, -3, -7] }), 0.4);
    nearby(x, 0.2);
    return [x];
  } },
  'ledger.stamp': { lufs: ACT - 2, make: function () {
    var x = tape(0.85), F = tape(0.05), S;
    // Lifted, driven down at 58 ms, thrown back by its spring, set down at 410.
    clack(x, 0.004, 0.14, { ms: 0.2, n: 2, gap: 0.004, in: [['latch', 1]], edge: 0.2 });
    thump(x, 0.058, 3.4, 4.5, 'carcase');
    thump(x, 0.058, 2, 5.5, 'rubber');
    clack(x, 0.0585, 1, { ms: 1.2, n: 3, gap: 0.009, loss: 0.35, in: [['panel', 1], ['bezel', 0.3]], edge: 0.7 });
    clack(x, 0.063, 0.3, { ms: 0.12, n: 4, gap: 0.005, loss: 0.6, in: [['latch', 1], ['hook', 0.4]], edge: 0.3 });
    S = body('spring', { lo: 640, hi: 14000, n: 70, even: true, t: 0.24, s: 0.4, tone: [-60, -60, -40, -20, -9, -7, -7, -10, -20] });
    rub(F, 0, 0.04, { folds: 50, ms: 0.12, rate: function () { return 2500; }, size: function (u) { return 0.012 * (1 - u); } });
    ring(x, 0.075, F, S, 0.6);
    clack(x, 0.41, 0.42, { ms: 0.9, n: 3, gap: 0.013, loss: 0.45, in: [['panel', 1], ['carcase', 1]], edge: 0.5 });
    clack(x, 0.414, 0.1, { ms: 0.12, n: 4, gap: 0.006, loss: 0.6, in: [['latch', 1]], edge: 0.3 });
    nearby(x, 0.2);
    return [x];
  } },
  // One card answering the stamp. sound.js lays as many as the column has.
  'card.tick': { lufs: SMALL - 6, make: function () {
    var x = tape(0.09);
    clack(x, 0.001, 1, { ms: from(0.12, 0.3), n: 2 + Math.floor(rnd() * 2), gap: from(0.002, 0.005), loss: 0.6, grit: 0.9, in: [['card', 0.7], ['click', 0.9]], edge: 0.2 });
    return [x];
  } },
  'ledger.chip': { lufs: SMALL, make: function () {
    var x = tape(0.42), F = tape(0.1);
    key(x, 0.001, near(0.074, 0.12), 'a');
    // A slip of card drawn into the tube.
    rub(F, 0, 0.09, { folds: 40, ms: 0.12, tail: 1.2, rate: function (u) { return 3600 * hill(u, 0.6) + 200; }, size: function (u) { return 0.011 * hill(u, 0.6); } });
    ring(x, 0.05, F, B('card'), 1);
    edge(x, 0.05, F, 0.35);
    nearby(x, 0.2);
    return [x];
  } },

  /* Preferences and the key plate */
  'prefs.open': { lufs: ACT - 3, make: function () {
    var x = tape(0.95), F = tape(0.3), i, t;
    clack(x, 0.001, 0.75, { ms: 0.08, n: 5, gap: 0.0045, loss: 0.65, in: [['latch', 1.2], ['panel', 0.35]], edge: 0.25 });
    creak(F, 0.02, 0.16, { from: 70, to: 38, ms: 0.25, size: function (u) { return 0.035 * hill(u, 0.4); } });
    ring(x, 0, F, B('panel'), 1);
    ring(x, 0, F, B('hook'), 0.25);
    blow(x, 0.02, 0.26, { gust: 14, bottom: 50, amp: function (u) { return 0.05 * hill(u, 0.5); }, top: function () { return 260; } });
    thump(x, 0.17, 1.7, 4, 'panel');
    clack(x, 0.171, 0.5, { ms: 0.8, n: 3, gap: 0.011, in: [['panel', 1]], edge: 0.5 });
    // The instruments come home on their boards, one after another.
    for (i = 0, t = 0.2; i < 7; i++, t += near(0.04, 0.25)) {
      clack(x, t, near(0.3, 0.45) * Math.pow(0.9, i), { ms: from(0.07, 0.2), n: 3, gap: from(0.002, 0.005), loss: 0.5,
        in: [[i % 2 ? 'latch' : 'contact', 1], ['panel', 0.6], ['bezel', 0.4]], edge: 0.3 });
    }
    nearby(x, 0.25);
    return [x];
  } },
  'prefs.close': { lufs: ACT - 5, make: function () {
    var x = tape(0.6);
    blow(x, 0, 0.13, { gust: 14, bottom: 60, amp: function (u) { return 0.08 * u * u; }, top: function (u) { return 200 + 500 * u; } });
    thump(x, 0.11, 2.2, 3.8, 'panel');
    thump(x, 0.111, 1.4, 6, 'carcase');
    clack(x, 0.111, 0.7, { ms: 0.8, n: 3, gap: 0.01, loss: 0.35, in: [['panel', 1], ['bezel', 0.3]], edge: 0.6 });
    clack(x, near(0.131, 0.02), 0.5, { ms: 0.1, n: 4, gap: 0.0035, loss: 0.5, in: [['latch', 1], ['panel', 0.4]], edge: 0.4 });
    clack(x, near(0.166, 0.03), 0.13, { ms: 0.12, n: 4, gap: 0.008, loss: 0.65, in: [['contact', 1], ['panel', 0.5]], edge: 0.3 });
    nearby(x, 0.25);
    return [x];
  } },
  // A rotary walks over its stops: a leaf climbs each tooth and drops off it.
  'set.theme': { lufs: SMALL, make: function () {
    var x = tape(0.4), i;
    for (i = 0; i < 3; i++) {
      var t = 0.004 + near(i * 0.052, 0.1);
      if (i) { var F = tape(0.03); rub(F, 0, 0.026, { folds: 80, ms: 0.1, rate: function () { return 2200; }, size: function (u) { return 0.01 * u; } }); ring(x, t - 0.026, F, B('bezel'), 0.8); }
      clack(x, t, [0.75, 0.6, 1][i] * near(1, 0.15), { ms: 0.09, n: 4, gap: 0.0028, loss: 0.5, in: [['contact', 0.7], ['bezel', 1.1], ['case', 0.35]], edge: 0.35 });
    }
    thump(x, 0.11, 0.2, 4, 'palm');
    nearby(x, 0.25);
    return [x];
  } },
  // The bat goes over centre: slack, the spring, then all of it at once.
  'set.motion': { lufs: SMALL, make: function () {
    var x = tape(0.36);
    clack(x, 0.001, 0.2, { ms: 0.3, n: 2, gap: 0.003, in: [['bezel', 1], ['case', 0.5]], edge: 0.2 });
    snap(x, near(0.03, 0.12), 1);
    nearby(x, 0.25);
    return [x];
  } },
  // The dimmer: a wiper over brass studs, and a quadrant that rubs.
  'set.sound': { lufs: SMALL, make: function () {
    var x = tape(0.42), F = tape(0.12), i, t = 0.004;
    rub(F, 0, 0.1, { folds: 40, ms: 0.13, rate: function (u) { return 600 + 2600 * hill(u, 0.4); }, size: function (u) { return 0.02 * hill(u, 0.4); } });
    ring(x, 0, F, B('bezel'), 1);
    for (i = 0; i < 4; i++, t += near(0.022, 0.2)) clack(x, t, 0.45, { ms: 0.12, n: 2, gap: 0.002, in: [['contact', 0.6], ['bezel', 1.1], ['case', 0.3]], edge: 0.25 });
    clack(x, t, 0.9, { ms: 0.14, n: 3, gap: 0.0025, in: [['bezel', 1.2], ['case', 0.45]], edge: 0.3 });
    nearby(x, 0.25);
    return [x];
  } },
  // A small double-throw knife: out of one jaw, over, into the other.
  'set.lang': { lufs: SMALL, make: function () {
    var x = tape(0.42), F = tape(0.09), S = body('smallslate', { lo: 300, hi: 14000, n: 120, t: 0.07, s: 0.45, tone: [-50, -30, -16, -9, -6, -7, -7, -9, -18] });
    rub(F, 0.001, 0.014, { folds: 90, ms: 0.06, rate: function () { return 7000; }, size: function (u) { return 0.03 * (1 - u); } });
    rub(F, 0.046, 0.009, { folds: 90, ms: 0.06, rate: function () { return 8000; }, size: function () { return 0.03; } });
    bounce(F, 0.055, 0.1, 1, { n: 3, gap: 0.004, loss: 0.45 });
    ring(x, 0, F, B('copper'), 0.6);
    ring(x, 0, F, S, 1.1);
    ring(x, 0, F, B('case'), 0.8);
    edge(x, 0, F, 0.35);
    nearby(x, 0.25);
    return [x];
  } },
  'set.ui': { lufs: SMALL, make: function () {
    var x = tape(0.4);
    key(x, 0.001, near(0.09, 0.12), 'b');
    // The one that was down comes up.
    clack(x, near(0.012, 0.2), 0.4, { ms: 0.12, n: 3, gap: 0.004, in: [['latch', 1], ['case', 0.8]], edge: 0.3 });
    nearby(x, 0.25);
    return [x];
  } },
  'set.same': { lufs: SMALL - 1, make: function () {
    var x = tape(0.2);
    clack(x, 0.001, 1, { ms: 0.24, n: 3, gap: 0.003, loss: 0.4, grit: 0.7, in: [['bezel', 1.2], ['case', 0.6]], edge: 0.35 });
    nearby(x, 0.25);
    return [x];
  } },
  'sound.on': { lufs: SMALL + 4, make: function () {
    var x = tape(2.0);
    lay(x, TAKES['set.sound'].make()[0], 0, 1);
    peal(x, near(0.13, 0.05), 2, 0.3, 0.45, 0.05);
    return [x];
  } },
  'theme.onyx': { lufs: ACT - 2, make: function () {
    // A bank of tumblers down a board, and the lamps that go with them.
    var st = stage(1.8), n = 6, i, t = 0.004;
    for (i = 0; i < n; i++) {
      var x = tape(0.4), pan = (i % 2 ? 1 : -1) * (0.62 - i * 0.1);
      snap(x, 0.001, near(1, 0.25), i);
      nearby(x, 0.2);
      put(st, x, t, pan, 1);
      t += near(0.085, 0.25);
    }
    var h = tape(1.7);
    hum(h, 0, 1.7, function (u) { return ease(u * 3) * Math.pow(1 - u, 1.3); }, 0.02);
    pings(h, [0.12, 0.2, 0.31, 0.44, 0.6, 0.85, 1.1], 0.045);
    put(st, h, 0.04, 0, 1);
    return st;
  } },
  'theme.ivory': { lufs: ACT - 2, make: function () {
    // Roller blinds: the catch lets go, the spring winds, the slat knocks home.
    var st = stage(1.6);
    [-0.6, 0.55, -0.15].forEach(function (pan, k) {
      var x = tape(1.3), F = tape(0.8), secs = near(0.62, 0.12), t, pace = function (u) { return Math.min(1, u * 7) * (0.35 + 0.65 * u); };
      clack(x, 0.001, 0.4, { ms: 0.12, n: 3, gap: 0.004, in: [['latch', 1], ['panel', 0.5]], edge: 0.3 });
      for (t = 0.02; t < secs; t += from(0.7, 1.3) * mix(0.026, 0.011, t / secs)) bounce(F, t, 0.12, near(0.06, 0.5), { n: 2, gap: 0.0016 });
      ring(x, 0, F, B('latch'), 0.6);
      ring(x, 0, F, B('panel'), 0.7);
      // The cloth slaps the roller once a turn, and the turns get shorter.
      var turns = near(4, 0.1);
      cloth(x, 0.01, secs, function (u) { var c = Math.cos(TAU * turns * Math.pow(u, 1.5)); return pace(u) * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * c, 2)); }, 0.028, 1.6, 0.7);
      clack(x, 0.01 + secs, 0.75, { ms: 0.6, n: 5, gap: 0.03, loss: 0.55, close: 0.72, in: [['panel', 1], ['carcase', 0.5]], edge: 0.5 });
      put(st, x, 0.1 * k * near(1, 0.3), pan, [1, 0.8, 0.6][k]);
    });
    var a = tape(1.5);
    blow(a, 0.1, 1.4, { gust: 3, bottom: 120, depth: 0.5, amp: function (u) { return 0.028 * hill(u, 0.45); }, top: function (u) { return 700 + 1800 * hill(u, 0.4); } });
    put(st, a, 0, 0.1, 1);
    return st;
  } },
  'plate.open': { lufs: SMALL + 3, make: function () {
    var x = tape(0.9), F = tape(0.7), t, a = 0.3;
    clack(x, 0.001, 0.6, { ms: 0.12, n: 3, gap: 0.004, in: [['latch', 1]], edge: 0.4 });
    bounce(F, 0.008, 0.09, 1, { n: 4, gap: 0.009, loss: 0.5 });
    // It swings on its hooks and touches the wall, less each time.
    for (t = 0.13; t < 0.6; t += near(0.1, 0.15), a *= 0.55) bounce(F, t, 0.13, a, { n: 3, gap: 0.006 });
    ring(x, 0, F, B('leaf'), 0.9);
    ring(x, 0, F, B('panel'), 0.16);
    edge(x, 0, F, 0.25);
    nearby(x, 0.2);
    return [x];
  } },
  'plate.close': { lufs: SMALL + 1, make: function () {
    var x = tape(0.55), F = tape(0.2), held = body('heldleaf', { lo: 420, hi: 17000, n: 120, even: true, t: 0.1, s: 0.45, tone: [-60, -50, -34, -20, -13, -9, -5, -6, -12] });
    bounce(F, 0.001, 0.09, 1, { n: 5, gap: 0.006, loss: 0.55 });
    ring(x, 0, F, held, 1);
    ring(x, 0, F, B('panel'), 0.25);
    edge(x, 0, F, 0.3);
    clack(x, near(0.036, 0.1), 0.6, { ms: 0.09, n: 3, gap: 0.003, in: [['latch', 1], [held, 0.4]], edge: 0.4 });
    clack(x, near(0.074, 0.12), 0.45, { ms: 0.09, n: 3, gap: 0.003, in: [['latch', 1], [held, 0.4]], edge: 0.4 });
    nearby(x, 0.2);
    return [x];
  } },

  /* the call bells, one to a cord */
  'bell.enter': { lufs: PASS + 5, make: function (i) {
    var x = tape(1.1);
    peal(x, 0.001, i, 1, 0.22, 1);
    return [fade(x, 0.4)];
  } },
  'bell.ring': { lufs: ACT + 1, make: function (i) {
    var x = tape(2.8);
    peal(x, 0.001, i, 1, 0.055, 4);
    peal(x, near(0.31, 0.07), i, near(0.62, 0.15), 0.075, 3);
    peal(x, near(0.68, 0.09), i, near(0.24, 0.3), 0.12, 2);
    return [fade(x, 0.8)];
  } },
  'bell.answer': { lufs: ACT, make: function (i) {
    var x = tape(2.6);
    peal(x, 0.001, i, 1, 0.045, 5);
    thump(x, 0.001, 3, 6, 'palm');
    return [fade(x, 0.8)];
  } },

  /* the clock, the door, the finger */
  'hour': { lufs: ACT - 2, make: function () {
    var x = tape(5.2), F = tape(0.03), g = ringing('gong', 58, GONG, { split: 0.8, out: 0.02 });
    clack(x, 0.001, 1.6, { ms: 0.4, n: 2, gap: 0.005, in: [['carcase', 1], ['latch', 0.3]] });
    // Leather on the hammer: it stays a moment, and takes the edge off.
    touch(F, 0.0005, 0.42, 1, 0.5);
    ring(x, 0.012, F, g, 1, 0.4);
    ring(x, 0.012, F, B('carcase'), 9);
    ring(x, 0.012, F, B('hook'), 5);
    return [fade(x, 1.6)];
  } },
  'live': { lufs: ACT - 2, make: function () {
    var st = stage(1.8), x = tape(1.2), k;
    for (k = 0; k < 2; k++) {
      var y = tape(1.1);
      thump(y, 0.001, 5, 9, 'door');
      thump(y, 0.004, 2, 4, 'carcase');
      clack(y, 0.002, 0.7, { ms: 1.6, n: 3, gap: 0.018, loss: 0.4, in: [['door', 1], ['panel', 0.6]], edge: 0.4 });
      put(st, y, k * near(0.043, 0.2), k ? 0.2 : -0.2, k ? 0.6 : 1);
    }
    clack(x, near(0.16, 0.04), 0.5, { ms: 0.14, n: 5, gap: 0.009, loss: 0.55, in: [['iron', 1], ['latch', 0.5], ['door', 0.8]], edge: 0.25 });
    blow(x, 0.03, 1.1, { gust: 4, bottom: 35, amp: function (u) { return 0.09 * hill(u, 0.12); }, top: function (u) { return 420 - 240 * u; } });
    put(st, x, 0, 0, 1);
    return st;
  } },
  'hover': { lufs: PASS, make: function () {
    var x = tape(0.09), F = tape(0.04);
    touch(F, 0.0005, from(2, 3.5), 1, 0.9);
    rub(F, 0.002, 0.022, { folds: 90, ms: 0.2, rate: function () { return 3200; }, size: function (u) { return 0.05 * (1 - u); } });
    ring(x, 0, F, B('bezel'), 1);
    ring(x, 0, F, B('contact'), 0.7);
    ring(x, 0, F, B('palm'), 0.5);
    edge(x, 0, F, 0.35);
    return [x];
  } },

  /* FULL HOUSE */
  'room.tick': { lufs: -59, make: function (tock) {
    var x = tape(0.16), t = 0.002, k, n = 3 + Math.floor(rnd() * 3), hits = tock ? [0.5, 1, 0.35, 0.2, 0.1] : [1, 0.55, 0.4, 0.15, 0.1];
    // The pallet drops, the wheel is caught, the crutch follows, the case hears it all.
    for (k = 0; k < n; k++) {
      clack(x, t, hits[k] * near(1, 0.3), { ms: tock ? 0.09 : 0.06, n: 3, gap: 0.0016, loss: 0.5, in: [[body(tock ? 'tock' : 'tick', { lo: 600, hi: 16000, n: 44, even: true, t: tock ? 0.12 : 0.1, s: 0.2, tone: [-60, -50, -34, -22, -8, -6, -6, -6, -14] }), 1], ['bezel', 0.5], ['carcase', tock ? 0.3 : 0.2]], edge: 0.2 });
      t += from(0.003, 0.0085);
    }
    return [x];
  } },
  'room.far': { lufs: -57, make: function (what) {
    var x = tape(1.6), k, t;
    if (!what) {           // a door, two rooms off
      thump(x, 0.01, 4, 12, 'door');
      clack(x, near(0.09, 0.2), 0.3, { ms: 0.5, n: 3, gap: 0.01, in: [['iron', 1], ['door', 0.6]] });
    } else {               // somebody crossing a floor
      for (k = 0, t = 0.01; k < 3; k++, t += near(0.52, 0.06)) {
        thump(x, t, 1.4, 6, 'flat');
        thump(x, t + near(0.085, 0.2), 0.7, 4, 'panel');
      }
    }
    low(x, 900);
    return [x];
  } },
  // Air that does not come round: two lengths of it, laid over one another.
  'room.air': { lufs: -50, loop: true, thin: 4, make: function (day) {
    var secs = day ? 12.5 : 10.9, x = tape(secs);
    blow(x, 0, secs, { gust: 0.45, depth: 0.35, bottom: 70, amp: function () { return 1; }, top: function () { return day ? 760 : 330; } });
    return [round(x, 1.2)];
  } },
  'room.hum': { lufs: -55, loop: true, make: function () {
    var x = tape(9);
    hum(x, 0, 9, function () { return 1; }, 1);
    return [round(x, 1)];
  } },
  echo: { make: hall }
};

/* ---- parts that several things share --------------------------------------- */
/* A tumbler goes over: it slips, the blade lands and shivers, the dolly stops
   against the plate. */
function snap(x, at, a, i) {
  var small = i === undefined ? 'contact' : null, set = small ? B(small) : body('tumbler' + i, STUFF.contact);
  clack(x, Math.max(0, at - from(0.0035, 0.006)), a * 0.16, { ms: 0.12, n: 2, gap: 0.0014, in: [[set, 1]], edge: 0.2 });
  clack(x, at, a, { ms: 0.08, n: 4, gap: 0.0019, loss: 0.55, in: [[set, 1], ['bezel', 0.3], ['case', 0.22]], edge: 0.3 });
  clack(x, at + from(0.004, 0.009), a * 0.6, { ms: 0.16, n: 3, gap: 0.0022, loss: 0.45, in: [[set, 0.6], ['bezel', 0.5], ['case', 0.3]], edge: 0.25 });
}
/* A push key: the finger arrives, the cap bottoms, and it all comes back. */
function key(x, at, back, which) {
  var K = body('key' + which, { lo: 350, hi: 13000, n: 120, t: 0.036, s: 0.5, tone: [-50, -30, -20, -12, -6, -3, -8, -16, -28] });
  thump(x, at, 0.22, 4, 'palm');
  clack(x, at + from(0.003, 0.005), 0.5, { ms: 0.1, n: 3, gap: 0.0018, loss: 0.5, in: [['contact', 0.6], [K, 0.9]], edge: 0.3 });
  clack(x, at + from(0.007, 0.012), 1, { ms: 0.18, n: 3, gap: 0.003, loss: 0.4, in: [[K, 1.1], ['case', 0.45]], edge: 0.3 });
  clack(x, at + back, 0.42, { ms: 0.16, n: 3, gap: 0.003, loss: 0.5, in: [[K, 1], ['contact', 0.4], ['case', 0.3]], edge: 0.3 });
}
/* A contactor: an iron armature the size of a matchbox, pulled home. */
function relay(x, at, name, a) {
  var own = body(name, { lo: 300, hi: 15000, n: 120, even: true, t: 0.07, s: 0.4, tone: [-50, -30, -18, -11, -8, -8, -6, -8, -16] });
  clack(x, at, a, { ms: 0.16, n: 4, gap: 0.0042, loss: 0.5, in: [[own, 1], ['case', 1.4], ['panel', 0.7]], edge: 0.35 });
  clack(x, at + from(0.009, 0.016), a * 0.35, { ms: 0.1, n: 3, gap: 0.002, in: [[own, 1], ['contact', 0.4]], edge: 0.3 });
}
/* Hot glass and wire. */
function pings(x, at, a) {
  at.forEach(function (t) {
    var F = tape(0.01);
    bounce(F, 0.0003, 0.07, 1, { n: 1 + Math.floor(rnd() * 2), gap: 0.002 });
    ring(x, near(t, 0.3), F, wire(Math.floor(rnd() * 6)), a * heavy(0.6), 0.8);
  });
}
function wire(i) {
  if (cast['wire' + i]) return cast['wire' + i];
  var keep = seed, t = [], k;
  sow(977 * (i + 1));
  for (k = 0; k < 9; k++) t.push([Math.pow(from(1, 2.1), 1.7), from(-16, 0), from(0.02, 0.09)]);
  seed = keep;
  return ringing('wire' + i, 3100 + 420 * i, t, { split: 2 });
}
/* Air in a brass pipe: turbulence, coloured by the pipe's own lengths. */
function tubeAir(out, at, secs, a, amp) {
  blow(out, at, secs, { gust: 11, depth: 0.4, bottom: 420, amp: function (u) { return a * amp(u); }, top: function (u) { return 1500 + 5200 * amp(u); },
    through: function (x) {
      var y = new Float32Array(x.length);
      [310, 640, 985, 1500, 2230, 3100].forEach(function (f, i) {
        var w = TAU * near(f, 0.03) / SR, r = Math.exp(-Math.PI * (f / 5) / SR), b1 = 2 * r * Math.cos(w), b2 = r * r, y1 = 0, y2 = 0, g = (1 - r) * [1, 0.9, 0.8, 0.6, 0.5, 0.4][i];
        for (var k = 0; k < x.length; k++) { var v = g * x[k] + b1 * y1 - b2 * y2; y2 = y1; y1 = v; y[k] += v; }
      });
      for (var k = 0; k < x.length; k++) x[k] = 0.8 * x[k] + 1.7 * y[k];
    } });
}
/* The carrier comes down the main and knocks on every hook it passes. */
function capsule(st, at, secs, hooks, a) {
  var x = tape(secs + 0.5), F = tape(secs), pace = function (u) { return ease(u * 5) * (1 - Math.pow(u, 5)); };
  tubeAir(x, 0, secs, 0.09, pace);
  rub(F, 0, secs, { folds: 22, depth: 0.9, tail: 1.3, ms: 0.25, rate: function (u) { return 100 + 1100 * pace(u); }, size: function (u) { return 0.02 * pace(u); } });
  ring(x, 0, F, B('tube'), 0.7);
  hooks.forEach(function (u, k) {
    clack(x, u * secs, near(0.42, 0.3), { ms: 0.2, n: 3, gap: 0.004, in: [['tube', 1], ['hook', 0.5]], edge: 0.2, point: 0.7 });
    if (k === hooks.length - 1) thump(x, u * secs + 0.05, 0.6, 5, 'rubber');
  });
  put(st, x, at, function (t) { return mix(-0.62, 0.2, clamp(t / secs, 0, 1)); }, a);
}
/* Its own end laid under its beginning, so that it can run round. */
function round(x, over) {
  var m = Math.floor(over * SR), n = x.length - m, out = x.slice(0, n), i;
  for (i = 0; i < m; i++) out[i] = x[i] * Math.sqrt(i / m) + x[n + i] * Math.sqrt(1 - i / m);
  return out;
}
function fade(x, secs) {
  var n = Math.min(x.length, Math.floor(secs * SR)), o = x.length - n;
  for (var i = 0; i < n; i++) x[o + i] *= 0.5 + 0.5 * Math.cos(Math.PI * i / n);
  return x;
}

/* The echo of a small marble hall with velvet in it: a dozen early returns,
   each off a wall that is not a mirror, then a tail that thickens and whose
   top dies first. */
function hall() {
  var len = Math.round(1.9 * SR), bands = [[0, 180, 1.75], [180, 700, 1.6], [700, 2500, 1.4], [2500, 6000, 0.95], [6000, 16000, 0.5]];
  return [0, 1].map(function (ch) {
    var out = new Float32Array(len), i, k, late = new Float32Array(len);
    bands.forEach(function (b, n) {
      var x = new Float32Array(len), r = Math.exp(-6.908 / (b[2] * SR)), e = 1;
      for (i = 0; i < len; i++) { x[i] = gauss() * e; e *= r; }
      if (b[0]) { high(x, b[0]); high(x, b[0]); }
      low(x, b[1]);
      low(x, b[1]);
      // What dies slower is louder, by itself; velvet and dust take a little more off the top.
      for (i = 0; i < len; i++) late[i] += x[i] * [0.8, 0.95, 1, 0.9, 0.7][n];
    });
    var taps = [7.3, 9.1, 12.2, 13.7, 17.4, 21.3, 26.9, 30.1, 35.2, 41.7, 49.3, 57.1, 66.4, 74.9];
    var early = new Float32Array(len);
    taps.forEach(function (ms, n) {
      var at = Math.round((ms + (ch ? 0.61 : 0) * (n % 3) + from(-0.3, 0.3)) * SR / 1000), g = Math.pow(0.88, n) * (n % 2 === ch ? 1 : 0.5) * (rnd() < 0.4 ? -1 : 1);
      var spread = 10 + n * 5, w = 0, c = [];
      for (k = 0; k < spread; k++) { c.push(gauss() * Math.exp(-3 * k / spread)); w += c[k] * c[k]; }
      w = g / Math.sqrt(w);
      for (k = 0; k < spread; k++) early[at + k] += c[k] * w;
    });
    low(early, 7800);
    var ee = 0, el = 0;
    for (i = 0; i < len; i++) {
      var on = clamp((i / SR - 0.012) / 0.05, 0, 1);
      late[i] *= on * on * Math.min(1, (len - 1 - i) / (0.1 * SR));
      ee += early[i] * early[i];
      el += late[i] * late[i];
    }
    ee = Math.sqrt(0.3 / ee);
    el = Math.sqrt(0.7 / el);
    for (i = 0; i < len; i++) out[i] = early[i] * ee + late[i] * el;
    return out;
  });
}

/* ---- the level --------------------------------------------------------------
   How loud a take is to an ear: the loudest 400 ms of it, weighted as BS.1770
   weights it. A short sound is heard inside a window longer than itself, as
   an ear hears it. */
function loudness(chs) {
  var n = chs[0].length, win = Math.floor(0.4 * SR), sum = new Float64Array(n + 1);
  chs.forEach(function (x) {
    var x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0, v1 = 0, v2 = 0, acc = 0;
    for (var i = 0; i < n; i++) {
      var y = 1.53512485958697 * x[i] - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
      var v = y - 2 * u1 + u2 + 1.99004745483398 * v1 - 0.99007225036621 * v2;
      u2 = u1; u1 = y; v2 = v1; v1 = v;
      acc += v * v;
      sum[i + 1] += acc;
    }
  });
  var most = 0;
  for (var i = Math.min(win, n); ; i += 480) {
    if (i > n) i = n;
    most = Math.max(most, sum[i] - sum[Math.max(0, i - win)]);
    if (i === n) break;
  }
  // One channel is shared between two speakers, so it counts once.
  return -0.691 + 10 * Math.log(most / win + 1e-20) / Math.LN10;
}
var CEILING = 0.5;
function finish(chs, lufs, loop) {
  if (!loop) chs.forEach(function (x) { high(x, 24); });
  var g = Math.pow(10, (lufs - loudness(chs)) / 20), most = 0, i;
  chs.forEach(function (x) { for (i = 0; i < x.length; i++) most = Math.max(most, Math.abs(x[i])); });
  g = Math.min(g, CEILING / (most || 1));
  chs.forEach(function (x) {
    var n = x.length, tail = loop ? 0 : Math.min(n, 480);
    for (i = 0; i < n; i++) x[i] *= g;
    for (i = 0; i < tail; i++) x[n - 1 - i] *= i / tail;
  });
  return chs;
}

/* A take: 'name' or 'name@argument'. */
function make(id) {
  var p = id.split('@'), t = TAKES[p[0]];
  if (!t) return null;
  var chs = t.make(p[1] === undefined ? undefined : +p[1]);
  return id === 'echo' ? chs : finish(chs, t.lufs, t.loop);
}
/* Air has nothing above a few kilohertz, so it need not be kept as if it had. */
function thinned(id, chs) {
  var k = TAKES[id.split('@')[0]].thin || 1;
  return { rate: SR / k, chs: k === 1 ? chs : chs.map(function (x) { return Float32Array.from({ length: Math.floor(x.length / k) }, function (_, i) { return x[i * k]; }); }) };
}
var Foley = { rate: SR, names: Object.keys(TAKES), make: make, sow: sow, loudness: loudness };

if (typeof module !== 'undefined' && module.exports) module.exports = Foley;
else if (typeof host.importScripts === 'function') {
  sow((Math.random() * 4294967296) ^ Date.now());
  host.onmessage = function (e) {
    var chs = make(e.data), t = chs ? thinned(e.data, chs) : {};
    host.postMessage({ id: e.data, chs: t.chs || null, rate: t.rate }, chs ? t.chs.map(function (x) { return x.buffer; }) : []);
  };
} else host.Foley = Foley;
})(typeof self !== 'undefined' ? self : this);
