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
/* How hard the hand was this time, about 1. A harder blow is a shorter one, so
   it is brighter as well as louder; make() draws it and finish() heeds it. */
var hand = 1;
/* One contact: a push that rises and falls over `ms`. Its area is what it
   gives to the body, so a short one and a long one of the same weight move
   the low modes alike and only the short one reaches the high ones. */
function touch(F, at, ms, a, grit) {
  ms /= Math.sqrt(hand);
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
    t += clamp(heavy(0.55), 0.35, 3) / hz;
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
    var at = f * p[0] * near(1, o.out || 0.004), g = Math.pow(10, p[1] / 20), split = o.apart ? from(o.apart[0], o.apart[1]) / at : from(0.0012, 0.006) * (o.split || 1);
    m.push({ f: at, g: g * from(0.6, 0.8), t: p[2] * from(0.85, 1.15) });
    m.push({ f: at * (1 + split), g: -g * from(o.beat || 0.15, o.beat ? 0.8 : 0.45), t: p[2] * from(0.75, 1.1) });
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
/* The same thing with a hand on it, or packed full, or hung with cloth: it
   gives back as much and holds none of it. */
function damped(name, k) {
  var id = name + '/' + k;
  return cast[id] || (cast[id] = B(name).map(function (m) { return { f: m.f, g: m.g / Math.sqrt(k), t: m.t * k }; }));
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
  flat:     { lo: 60, hi: 6000, n: 110, t: 0.16, s: 0.3, tone: [-9, -5, -5, -8, -13, -18, -24, -32, -42] },
  // stone
  slate:    { lo: 170, hi: 12000, n: 130, t: 0.14, s: 0.4, tone: [-30, -16, -8, -6, -6, -8, -10, -14, -24] },
  // soft things
  palm:     { lo: 70, hi: 2600, n: 40, t: 0.02, s: 0.4, tone: [-8, -3, -4, -9, -16, -26, -40, -50, -60] },
  rope:     { lo: 200, hi: 9000, n: 70, t: 0.014, s: 0.3, tone: [-40, -20, -10, -5, -4, -6, -11, -18, -30] },
  board:    { lo: 120, hi: 9500, n: 240, t: 0.034, s: 0.3, tone: [-24, -12, -5, -4, -6, -9, -14, -20, -30] },
  card:     { lo: 260, hi: 16000, n: 120, t: 0.028, s: 0.3, tone: [-40, -26, -16, -11, -8, -7, -7, -7, -12] },
  rubber:   { lo: 60, hi: 3000, n: 50, t: 0.03, s: 0.5, tone: [-6, -3, -5, -10, -18, -28, -40, -50, -60] },
  // brass
  rail:     { lo: 500, hi: 17000, n: 130, even: true, t: 0.3, s: 0.5, tone: [-60, -60, -40, -28, -18, -13, -5, -4, -9] },
  tube:     { lo: 300, hi: 15000, n: 170, even: true, t: 0.12, s: 0.5, tone: [-60, -40, -22, -12, -8, -7, -7, -11, -20] },
  hook:     { lo: 600, hi: 16000, n: 90, even: true, t: 0.17, s: 0.5, tone: [-60, -60, -40, -22, -14, -9, -4, -5, -12] },
  leaf:     { lo: 420, hi: 17000, n: 230, even: true, t: 0.17, s: 0.3, tone: [-60, -50, -36, -24, -18, -13, -5, -4, -8] },
  copper:   { lo: 380, hi: 16000, n: 130, even: true, t: 0.15, s: 0.5, tone: [-60, -40, -28, -16, -11, -9, -6, -6, -13] },
  iron:     { lo: 260, hi: 13000, n: 160, even: true, t: 0.075, s: 0.4, tone: [-50, -36, -24, -14, -8, -6, -7, -11, -20] },
  // a lamp's shade and its wire, too light to hold a note
  shade:    { lo: 500, hi: 13000, n: 80, t: 0.007, s: 0.3, tone: [-60, -40, -28, -16, -9, -5, -5, -9, -18] }
};
function ringBody(i) { return body('ring' + i, { lo: 1500 + 170 * i, hi: 17000, n: 60, even: true, t: 0.13, s: 0.35, tone: [-60, -60, -60, -44, -28, -18, -7, -3, -6] }); }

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
  ms *= from(0.78, 1.28);
  a *= from(0.75, 1.25);
  touch(F, 0.0004, ms, 1, grit === undefined ? 0.25 : grit);
  touch(F, 0.0004 + ms / 1000 * from(0.5, 0.9), ms * from(0.5, 0.8), from(0.15, 0.4), 0.4);
  ring(out, at, F, typeof name === 'string' ? B(name) : name, a, 0.8);
}
/* A blow is never the last of it: a moment later something small and loose
   answers, a part settles, the hand comes away. Quiet, and never on time. */
function after(out, at, a, from_, to, things) {
  for (var k = 0, n = 2 + Math.floor(rnd() * 3), t; k < n; k++) {
    t = at + from_ + (to - from_) * Math.pow(rnd(), 1.4);
    clack(out, t, a * Math.pow(10, from(-34, -23) / 20) * 1.6, { ms: from(0.1, 0.5), n: 1 + Math.floor(rnd() * 4), gap: from(0.004, 0.016), loss: 0.6, grit: 0.8, in: [[things[Math.floor(rnd() * things.length)], 1]], edge: 0.15 });
  }
}
/* Heavy cloth does not hiss, it folds: each fold goes over at once, drags, and
   there is nothing until the next. [when, how long, how hard] */
function folds(out, list, a, bright, soft) {
  list.forEach(function (f) {
    var secs = f[1], F = tape(secs + 0.02), rise = soft ? from(0.009, 0.02) * soft : secs / 14, i;
    rub(F, 0, secs, { folds: 55, depth: 1, tail: 1.05, ms: function (u) { return 0.12 + 0.5 * u; },
      rate: function (u) { return 250 + 3600 * Math.pow(1 - u, 2); }, size: function (u) { return ease(u * secs / rise) * Math.pow(1 - u, 1.8); } });
    low(F, function (t) { return (700 + 5200 * Math.pow(1 - clamp(t / secs, 0, 1), 1.5)) * (bright || 1) * Math.sqrt(f[2]); });
    high(F, 200);
    if (soft) {
      // Light cloth: no weight behind it, and less of an edge.
      high(F, 430);
      high(F, 430);
      var dull = low(F.slice(), 6500);
      for (i = 0; i < F.length; i++) F[i] = 0.35 * F[i] + 0.65 * dull[i];
    }
    lay(out, F, f[0], a * f[2] * 2.2);
    if (!soft) thump(out, f[0] + 0.004, a * f[2] * 0.5, from(9, 15), 'flat', 0.6);
  });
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
/* A lamp taking current: the contact spits for a moment, each time by another
   amount, and that is all. A held hum is a chord, however it is dressed. */
function fizz(out, at, secs, a) {
  var F = tape(secs + 0.01);
  for (var t = 0.0005; t < secs; t += -Math.log(1 - rnd()) * mix(0.0011, 0.016, Math.pow(t / secs, 0.7))) {
    touch(F, t, from(0.03, 0.09), heavy(1) * Math.pow(1 - t / secs, 1.6) * (rnd() < 0.5 ? -1 : 1), 0.9);
  }
  ring(out, at, F, B('shade'), a);
  edge(out, at, F, a * 0.5);
}
/* An arc: air torn open twice a cycle, each time by a different amount, and
   splutter on top. */
function arc(out, at, secs, a) {
  // It spits faster than anything can be counted, and shorter every moment.
  var n = Math.floor(secs * SR), x = new Float32Array(n), ph = rnd(), burst = 1, y = 0;
  for (var i = 0; i < n; i++) {
    var u = i / n, before = Math.floor(ph), left = Math.pow(1 - u, 2);
    ph += 120 / SR;
    if (Math.floor(ph) !== before || !i) burst = heavy(0.45);
    x[i] = gauss() * (0.4 + 0.6 * Math.abs(Math.sin(Math.PI * ph))) * burst * left;
    if (rnd() < 1500 / SR) y = heavy(1.1) * (rnd() < 0.5 ? -1 : 1) * left * 3;
    x[i] += y;
    y *= 0.5;
  }
  high(x, 1400);
  low(x, 9500);
  lay(out, x, at, a);
}

/* ---- the ringing things ---------------------------------------------------- */
/* Six call bells, turned one by one, so no two are the same cup. A cup rings
   in fours, sixes, eights round its lip, and each of those again with a still
   line below the lip; how fast the notes climb is the flare of its wall, and
   how far apart the two families sit is its depth. */
function cup(i) {
  var keep = seed, t = [], m;
  sow(4093 * (i + 3));
  var flare = from(2.36, 2.5), depth = from(1.5, 1.72), life = from(2.2, 2.9), HZ = BELL_HZ[i];
  // As a hand bell does: what is heard is the second note and the ones above
  // it, bright and gone in half a second, over a low first note that is quiet
  // and stays. A loud low note under dull high ones is a mallet on a bar.
  function add(f, db) { t.push([f * near(1, 0.015), db + 1.5 * gauss(), life / (1 + Math.pow(f * HZ / (3600 * Math.sqrt(HZ / 1050)), 3)) * near(1, 0.2)]); }
  for (m = 2; m < 7; m++) add(Math.pow(m / 2, flare), [-9, -2, 0, -12, -20][m - 2]);
  for (m = 2; m < 6; m++) add(Math.pow((m + depth) / 2, flare), [-6, -9, -16, -20][m - 2]);
  // The crown and the loop it hangs by.
  add(from(3.1, 4.6), -9);
  add(from(5.6, 8.2), -9);
  seed = keep;
  return t;
}
var BELL_HZ = [1180, 1290, 1410, 1540, 1690, 1850];
function bellOf(i) { i = (i || 0) % 6; return ringing('bell' + i, BELL_HZ[i], cup(i), { apart: [1, 4], beat: 0.4 }); }
var GONG = (function () {
  // A wire coil is a long bar: its partials go as the odd numbers squared.
  var t = [];
  for (var n = 1; n < 21; n++) {
    var r = Math.pow((2 * n + 1) / 3, 2), f = 58 * r;
    t.push([r, f < 150 ? -15 : f < 500 ? -4 : f < 1500 ? 0 : -4.2 * Math.log(f / 1500) / Math.LN2, 6.4 * Math.pow(Math.max(f, 120) / 300, -0.6)]);
  }
  return t;
})();
/* The jewel is a small round plate of glass, free at its edge. These are the
   ways such a disc can bend, as the theory of plates has them, lowest first;
   a tap near the edge wakes the middle ones most. */
var JEWEL_HZ = 2400;
var GLASS = [5.36, 9.0, 12.4, 20.5, 21.8, 33.5, 35.3, 38.4, 47.4, 53.0, 59.8].map(function (k) {
  var r = k / 5.36, f = JEWEL_HZ * r;
  return [r, -5.5 * Math.abs(Math.log(f / 5200) / Math.LN2), 0.52 * Math.pow(r, -0.45)];
});
/* The clapper on the lip. slow is a graze. */
function peal(out, at, i, a, ms, tick) {
  // Iron on bronze, and less of it in a small bell: a tenth of a millisecond,
  // and it comes back or does not.
  var F = tape(0.04);
  bounce(F, 0.0005, ms * Math.pow(1000 / BELL_HZ[(i || 0) % 6], 0.7), 1, { n: 1 + Math.floor(rnd() * 3), gap: from(0.002, 0.008), loss: from(0.2, 0.55), grit: 0.4 });
  ring(out, at, F, bellOf(i), a, 0.5);
  ring(out, at, F, B('iron'), a * tick, 0.5);
}

/* ---- the takes -------------------------------------------------------------
   lufs is the loudest 400 ms of the finished take; `peak` the most it may
   reach on the way. Each make() returns one channel, or two when the thing is
   wide. The moments inside are those of the movement on the page. */
var ACT = -26, SMALL = -33, HAND = -30, PASS = -41;
var TAKES = {
  /* the arches */
  'gate.enter': { lufs: PASS + 1, make: function () {
    var x = tape(0.6), list = [], t = 0.004, n = 2 + Math.floor(rnd() * 3), k;
    for (k = 0; k < n && t < 0.44; k++) { var d = from(0.07, 0.14); list.push([t, d, clamp(heavy(0.6), 0.3, 1.8)]); t += d + from(0.02, 0.13); }
    folds(x, list, 1, 0.75, 2.8);
    return [x];
  } },
  'gate.press': { lufs: SMALL, make: function () {
    var x = tape(0.36), F = tape(0.3), y = tape(0.36), secs = from(0.1, 0.17);
    // A palm closes on it, once and softly.
    thump(x, 0.001, 0.22, from(2.6, 4), 'palm');
    // The cord takes the strain: hundreds of fibres, none of them in step.
    rub(F, 0.006, secs, { folds: 13, depth: 0.6, tail: 1.7, ms: 0.11, rate: function (u) { return 320 + 1100 * Math.pow(1 - u, 1.5); }, size: function (u) { return 0.3 * ease(u * secs / 0.012) * Math.pow(1 - u, 1.3); } });
    ring(y, 0, F, B('rope'), 1.5);
    edge(y, 0, F, 0.35);
    high(y, 260);
    high(y, 260);
    lay(x, y, 0, 1);
    nearby(x, 0.2);
    return [x];
  } },
  'gate.open': { lufs: ACT, make: function () {
    // Rings do not hiss along a rod. They hang, the cord jerks the cloth, and a few
    // knock each other bright and hard; then nothing, till it jerks again. One cord
    // draws both halves, so both are jerked at once.
    var st = stage(0.95), rings = 7, fast = near(1, 0.06), jerks = [], t = from(0.025, 0.045);
    while (t < 0.16) { jerks.push([t, clamp(heavy(0.6), 0.3, 1.6) * ease(0.2 + t / 0.13)]); t += clamp(0.055 * heavy(0.4), 0.032, 0.1); }
    // They pile up against the bracket, are thrown back off it, and hang.
    jerks.push([0.2 * fast, 1], [from(0.29, 0.34), from(0.12, 0.3)], [from(0.39, 0.48), from(0.05, 0.14)]);
    [-1, 1].forEach(function (side) {
      var x, k, far = [];
      for (k = 0; k < rings; k++) far.push(tape(0.8));
      jerks.forEach(function (jerk, n) {
        var at = jerk[0] + from(0, 0.009), w = Math.floor(rnd() * rings), hits = n === jerks.length - 3 ? 4 : n > jerks.length - 3 ? 1 + Math.floor(rnd() * 2) : Math.floor(rnd() * 4), hard = jerk[1];
        for (k = 0; k < hits; k++, w = (w + 1) % rings, hard *= from(0.45, 0.95)) {
          clack(far[w], at, hard, { ms: from(0.04, 0.08), n: 1 + Math.floor(rnd() * 3), gap: from(0.0025, 0.006), loss: 0.35, in: [[ringBody(w), 1], ['rail', 0.05]], edge: 0.12 });
          at += from(0.003, 0.012);
        }
      });
      for (k = 0; k < rings; k++) put(st, far[k], 0, (function (home, end) { return function (u) { return side * mix(home, end, ease(u / 0.21)); }; })(0.05 + 0.02 * k, 0.5 - 0.045 * (rings - k)), 1);
      x = tape(0.95);
      folds(x, [[0.001, 0.15, 0.8], [0.19 * fast, 0.19, 0.7], [from(0.4, 0.46), 0.16, 0.6]], 0.075, 0.7, 1.3);
      thump(x, 0.2 * fast, 0.03, from(12, 18), 'flat', 0.6);
      put(st, x, 0, function (u) { return side * mix(0.08, 0.5, ease(u / 0.22)); }, 1);
    });
    return st;
  } },
  // They run home slower than they flew, and meet at 640 ms.
  'gate.close': { lufs: HAND - 2, make: function () {
    var st = stage(1.15), rings = 5, jerks = [], t = from(0.17, 0.22);
    while (t < 0.56) { jerks.push([t, clamp(heavy(0.6), 0.3, 1.6) * ease(0.12 + (t - 0.17) / 0.16) * (1 - 0.5 * t)]); t += clamp(0.095 * heavy(0.45), 0.05, 0.2); }
    jerks.push([from(0.6, 0.65), 0.4]);
    [-1, 1].forEach(function (side) {
      var x = tape(1.1), k, far = [];
      for (k = 0; k < rings; k++) far.push(tape(0.9));
      jerks.forEach(function (jerk) {
        var at = jerk[0] + from(0, 0.014), w = Math.floor(rnd() * rings), hits = Math.floor(rnd() * 4), hard = jerk[1];
        for (k = 0; k < hits; k++, w = (w + 1) % rings, hard *= from(0.4, 0.9)) {
          clack(far[w], at, hard, { ms: from(0.06, 0.12), n: 1 + Math.floor(rnd() * 2), gap: from(0.003, 0.007), loss: 0.3, in: [[ringBody(w), 1], ['rail', 0.05]], edge: 0.1 });
          at += from(0.004, 0.018);
        }
      });
      for (k = 0; k < rings; k++) put(st, far[k], 0, (function (home, end) { return function (u) { return side * mix(end, home, ease(u / 0.66)); }; })(0.05 + 0.05 * k, 0.5 - 0.04 * (rings - k)), 1);
      folds(x, [[from(0.1, 0.14), 0.2, 0.7], [from(0.34, 0.42), 0.18, 0.6]], 0.09, 0.7, 1.6);
      folds(x, [[from(0.62, 0.64), 0.24, 0.9]], 0.1, 0.6, 1.6);
      thump(x, 0.64, 0.025, from(12, 18), 'flat', 0.6);
      put(st, x, 0, function (u) { return side * mix(0.5, 0.06, ease(u / 0.66)); }, 1);
    });
    return st;
  } },
  'gate.dark': { lufs: HAND, make: function () {
    var x = tape(0.95), F, t = 0.127, k;
    // Slipping down, then flat on to the board, one corner before the other.
    F = tape(0.17);
    rub(F, 0.008, 0.11, { folds: 30, ms: 0.12, rate: function (u) { return 300 + 2600 * u; }, size: function (u) { return 0.012 * u; } });
    ring(x, 0, F, B('card'), 1);
    clack(x, t, 1, { ms: 0.4, n: 3, gap: from(0.004, 0.011), loss: 0.5, grit: 0.9, in: [['card', 1], ['board', 0.5]], edge: 0.35 });
    clack(x, t + from(0.014, 0.034), from(0.3, 0.6), { ms: from(0.5, 1), n: 2, gap: from(0.004, 0.012), loss: 0.5, grit: 0.9, in: [['card', 0.8], ['board', 1]], edge: 0.2 });
    F = tape(0.16);
    rub(F, 0, 0.14, { folds: 45, depth: 1, ms: 0.1, rate: function (u) { return 3000 * (1 - u); }, size: function (u) { return 0.03 * Math.pow(1 - u, 1.5); } });
    ring(x, t + 0.004, F, B('card'), 1);
    // It swings on its tacks, dragging as much as it taps, and they rattle.
    for (k = 0, t += from(0.12, 0.2); k < 3 && t < 0.7; k++, t += from(0.08, 0.24)) {
      var a = from(0.03, 0.16) * Math.pow(0.72, k);
      F = tape(0.1);
      rub(F, 0, from(0.03, 0.09), { folds: 50, depth: 1.2, tail: 1.4, ms: 0.14, rate: function (u) { return 1500 * (1 - u) + 100; }, size: function (u) { return 0.06 * hill(u, 0.3); } });
      ring(x, t, F, B('card'), a * 3);
      if (rnd() < 0.7) clack(x, t + from(0.01, 0.05), a, { ms: from(0.2, 0.8), n: 1 + Math.floor(rnd() * 3), gap: from(0.004, 0.014), loss: 0.6, grit: 0.9, in: [['card', 1], ['board', from(0.1, 0.7)]], edge: 0.2 });
    }
    clack(x, from(0.2, 0.27), 0.07, { ms: 0.09, n: 5, gap: 0.009, loss: 0.75, in: [['contact', 1], ['board', 0.3]], edge: 0.2 });
    nearby(x, 0.25);
    return [x];
  } },
  'gate.up': { lufs: SMALL + 1, make: function () {
    var x = tape(0.5);
    snap(x, 0.002, 1);
    // Tungsten stretches as it warms; the glass and its wires say so.
    fizz(x, 0.006, from(0.03, 0.07), 0.12);
    pings(x, [0.06, 0.14, 0.26], 0.04);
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
    var x = tape(0.6), F = tape(0.45);
    thump(x, 0.001, 1, 6, 'palm');
    clack(x, 0.006, 0.4, { ms: 0.4, n: 4, gap: 0.006, in: [['iron', 1], ['slate', 0.4]], edge: 0.2 });
    // The hinge is dry. It starts, it runs out of breath, and then it gives.
    var end = from(0.24, 0.32);
    creak(F, 0.05, end, { from: 105, to: 20, ms: 0.16, size: function (u) { return 0.1 * Math.min(1, u * 9) * Math.pow(1 - u, 1.1); } });
    rub(F, 0.04, end, { folds: 30, depth: 1.2, tail: 1.4, ms: 0.15, rate: function (u) { return 1600 * (1 - u) + 60; }, size: function (u) { return 0.008 * Math.min(1, u * 8) * Math.pow(1 - u, 1.2); } });
    clack(x, 0.05 + end + from(0.005, 0.03), 0.16, { ms: 0.3, n: 3, gap: 0.007, in: [['iron', 1], ['carcase', 0.5]], edge: 0.15 });
    ring(x, 0, F, B('iron'), 1);
    ring(x, 0, F, B('slate'), 0.6);
    edge(x, 0, F, 0.15);
    nearby(x, 0.25);
    return [x];
  } },
  'throw.break': { lufs: ACT + 1, make: function () {
    var x = tape(0.6), F = tape(0.12);
    // Dragged out of spring jaws, then free all at once.
    rub(F, 0, 0.034, { folds: 20, ms: 0.06, tail: 1.3, rate: function () { return 9000; }, size: function (u) { return 0.035 * (0.3 + u); } });
    bounce(F, 0.035, 0.09, 1, { n: 4, gap: 0.0035, loss: 0.5 });
    ring(x, 0, F, B('copper'), 1);
    ring(x, 0, F, B('slate'), 0.6);
    edge(x, 0, F, 0.6);
    arc(x, 0.034, from(0.07, 0.13), 0.16);
    thump(x, 0.036, 0.5, 2.5, 'carcase');
    after(x, 0.036, 1, 0.09, 0.4, ['iron', 'latch', 'slate']);
    nearby(x, 0.2);
    return [x];
  } },
  'throw.make': { lufs: ACT + 1, make: function (bureau) {
    var st = stage(1.2), x = tape(1.1), F = tape(0.1), n = 6 + Math.floor(rnd() * 4), at = 0.07, i;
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
      at += clamp(0.05 * heavy(0.6), 0.018, 0.13);
    }
    // The gate's lamps take current; the last of them tick as they warm.
    var h = tape(0.9);
    fizz(h, 0, from(0.12, 0.22), bureau ? 0.14 : 0.18);
    pings(h, [0.12, 0.2, 0.33, 0.52, 0.76], 0.05);
    put(st, h, 0.03, -0.05, 1);
    return st;
  } },
  'throw.seat': { lufs: HAND + 1, make: function () {
    // The blade goes in between two jaws, and they do not take it together.
    var x = tape(0.6), lag = from(0.008, 0.02), rest = from(0.12, 0.19), first = from(0.55, 0.8);
    [[0.001, first], [0.001 + lag, 1]].forEach(function (p) {
      var F = tape(0.08);
      bounce(F, 0, from(0.11, 0.2), p[1], { n: 2 + Math.floor(rnd() * 3), gap: from(0.004, 0.009), loss: 0.4 });
      ring(x, p[0], F, B('copper'), 0.7);
      ring(x, p[0], F, B('slate'), 1.2);
      edge(x, p[0], F, 0.35);
    });
    thump(x, 0.002 + lag, 1.4, 3, 'carcase');
    // Then the arm leans back on its stop.
    thump(x, rest, 0.4, 3.5, 'carcase');
    clack(x, rest + 0.001, 0.14, { ms: 0.5, n: 3, gap: 0.011, loss: 0.5, in: [['iron', 1], ['slate', 0.5]], edge: 0.15 });
    after(x, 0.002, 1.6, 0.06, 0.4, ['iron', 'latch', 'copper', 'panel']);
    nearby(x, 0.2);
    return [x];
  } },
  'throw.releaf': { sure: true, lufs: ACT - 7, make: function () {
    var st = stage(1.7);
    [-0.5, 0.45, 0.02].forEach(function (pan, k) {
      // Flats on castors over boards: wheels, planks, and the cloth on them.
      var lurch = stroll(1.5, 3.2), x = tape(1.65), F = tape(1.6), pace = function (u) { return clamp(hill(u, 0.3) * (1 + 0.55 * lurch(u * 1.5)), 0, 1.4); }, t = 0.02 + 0.03 * k;
      rub(F, t, 1.45, { folds: 9, depth: 0.9, tail: 1.5, ms: 1.1, rate: function (u) { return 50 + 260 * pace(u); }, size: function (u) { return 0.07 * pace(u); } });
      // The boards are not one floor: a wheel drops at every joint, and the next wheel after it.
      for (t = 0.08; t < 1.4; t += from(0.06, 0.2)) { bounce(F, t, 1.2, 0.55 * pace(t / 1.5) * heavy(0.8), { n: 3, gap: 0.014 }); bounce(F, t + near(0.045, 0.2), 1.2, 0.3 * pace(t / 1.5) * heavy(0.8), { n: 2, gap: 0.012 }); }
      ring(x, 0, F, damped(k === 1 ? 'door' : 'flat', 0.3), 1);
      ring(x, 0, F, damped('panel', 0.4), 0.3);
      cloth(x, 0, 1.5, pace, 0.0012, 5, 0.2);
      creak(F = tape(0.7), 0, 0.45, { from: 30, to: 55, ms: 0.7, size: function (u) { return 0.06 * hill(u, 0.5); } });
      ring(x, from(0.25, 0.7), F, damped('panel', 0.3), 0.9);
      put(st, x, 0, pan, 1);
    });
    return st;
  } },
  'throw.landed': { sure: true, lufs: ACT - 2, make: function () {
    var st = stage(0.85);
    [[0, 0, 1], [near(0.052, 0.3), -0.55, 0.45], [near(0.105, 0.25), 0.55, 0.38]].forEach(function (p, k) {
      var x = tape(0.7), F;
      thump(x, 0.001, 1.6, 6, damped('door', 0.35));
      thump(x, 0.003, 1.2, 3, damped(k ? 'flat' : 'carcase', 0.35));
      // Dust and grit under it: a thud with nothing in it is a drum.
      F = tape(0.24);
      rub(F, 0.002, 0.2, { folds: 26, depth: 1.3, tail: 1.6, ms: 0.35, rate: function (u) { return 100 + 1500 * Math.pow(1 - u, 1.6); }, size: function (u) { return 0.1 * Math.pow(1 - u, 1.5); } });
      ring(x, 0.004, F, B('board'), 0.3);
      ring(x, 0.004, F, damped('panel', 0.4), 0.2);
      clack(x, 0.001, 1.1, { ms: 1.1, n: 4, gap: 0.016, loss: 0.5, in: [[damped('panel', 0.45), 1], [damped('carcase', 0.45), 0.8]], edge: 0.6 });
      clack(x, from(0.02, 0.05), 0.12, { ms: 0.2, n: 5, gap: 0.014, loss: 0.7, in: [['iron', 1]] });
      after(x, 0.02, 2.2, 0.1, 0.5, ['iron', 'board', 'latch', 'case']);
      put(st, x, p[0], p[1], p[2]);
    });
    return st;
  } },

  /* the Ledger */
  'ledger.open': { lufs: ACT - 4, make: function () {
    var st = stage(1.5), x = tape(0.75), F = tape(0.4);
    clack(x, 0.001, 0.3, { ms: 0.12, n: 3, gap: 0.004, in: [['latch', 0.8], ['carcase', 0.6]], edge: 0.3 });
    runners(x, F, 0.012, 0.248);
    thump(x, 0.26, 1.2, 3.4, damped('carcase', 0.35));
    settling(x, 0.262, from(0.14, 0.22), 1);
    clack(x, 0.26, 2, { ms: 0.8, n: 4, gap: 0.012, loss: 0.45, in: [[damped('panel', 0.55), 1], [damped('carcase', 0.55), 0.7]], edge: 0.4 });
    clack(x, 0.264, 0.12, { ms: 0.4, n: 6, gap: 0.013, loss: 0.75, in: [['card', 1], ['latch', 0.2]], edge: 0.4 });
    nearby(x, 0.2);
    put(st, x, 0, 0.12, 1);
    capsule(st, 0.4, 0.56, [0.22, 0.47, 0.7, 0.9], 0.62);
    return st;
  } },
  'ledger.close': { lufs: ACT - 5, make: function () {
    var x = tape(0.95), F = tape(0.4);
    runners(x, F, 0.002, 0.292);
    thump(x, 0.3, 2, 4.2, damped('carcase', 0.35));
    settling(x, 0.302, from(0.22, 0.34), 1);
    clack(x, 0.3, 1.6, { ms: 1, n: 3, gap: 0.011, loss: 0.35, in: [[damped('panel', 0.35), 1], [damped('carcase', 0.35), 0.7]], edge: 0.4 });
    clack(x, near(0.322, 0.02), 0.26, { ms: 0.16, n: 4, gap: 0.004, loss: 0.55, in: [['latch', 0.8], ['bezel', 0.7]], edge: 0.3 });
    after(x, 0.32, 2, 0.06, 0.45, ['card', 'latch', 'panel']);
    nearby(x, 0.2);
    return [x];
  } },
  'ledger.drop': { lufs: HAND, make: function () {
    var x = tape(1.0), fall = tape(0.27), F = tape(0.2), secs = from(0.09, 0.16);
    // It slides down on its leather, faster as it comes,
    tubeAir(x, 0.01, 0.25, 0.01, function (u) { return Math.pow(u, 0.8) * (1 - Math.pow(u, 7)); }, 0.4);
    rub(fall, 0.01, 0.24, { folds: 24, depth: 1, tail: 1.4, ms: 0.5, rate: function (u) { return 150 + 900 * u; }, size: function (u) { return 0.03 * (0.15 + u); } });
    ring(x, 0, fall, damped('tube', 0.3), 0.7);
    ring(x, 0, fall, B('board'), 0.8);
    // meets the end of its run: a dull knock, and brass a long way behind it,
    thump(x, 0.257, 0.42, from(1.2, 1.9), damped('panel', 0.6));
    thump(x, 0.258, 0.3, from(2, 3), 'rubber');
    clack(x, 0.2575, 0.9, { ms: 0.7, n: 2, gap: 0.009, loss: 0.3, in: [[damped('tube', 0.4), 1], ['board', 0.8]], edge: 0.15 });
    // the card in it slips forward,
    rub(F, 0, secs, { folds: 28, depth: 1, ms: 0.2, tail: 1.2, rate: function (u) { return 1800 * (1 - u) + 150; }, size: function (u) { return 0.02 * Math.pow(1 - u, 1.4); } });
    ring(x, 0.268, F, B('card'), 1.1);
    // and it settles once.
    clack(x, 0.258 + from(0.11, 0.24), from(0.06, 0.14), { ms: from(0.9, 1.6), n: 2, gap: from(0.008, 0.02), loss: 0.5, in: [[damped('tube', 0.4), 0.5], ['board', 1], ['rubber', 0.5]], edge: 0.1 });
    high(x, 90);
    low(x, 7000);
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
    ring(x, g, F, ringing('jewel', JEWEL_HZ, GLASS, { split: 1.6 }), 0.03, 0.5);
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
    clack(x, 0.0585, 1, { ms: 1.5, n: 3, gap: 0.009, loss: 0.35, in: [['panel', 1], ['bezel', 0.3]], edge: 0.3 });
    clack(x, 0.063, 0.3, { ms: 0.12, n: 4, gap: 0.005, loss: 0.6, in: [['latch', 1], ['hook', 0.4]], edge: 0.3 });
    S = body('spring', { lo: 640, hi: 14000, n: 70, even: true, t: 0.24, s: 0.4, tone: [-60, -60, -40, -20, -9, -7, -7, -10, -20] });
    rub(F, 0, 0.04, { folds: 50, ms: 0.12, rate: function () { return 2500; }, size: function (u) { return 0.012 * (1 - u); } });
    ring(x, 0.075, F, S, 0.6);
    clack(x, 0.41, 0.42, { ms: 0.9, n: 3, gap: 0.013, loss: 0.45, in: [['panel', 1], ['carcase', 1]], edge: 0.5 });
    clack(x, 0.414, 0.1, { ms: 0.12, n: 4, gap: 0.006, loss: 0.6, in: [['latch', 1]], edge: 0.3 });
    after(x, 0.07, 2, 0.08, 0.3, ['latch', 'panel', 'card']);
    after(x, 0.42, 0.7, 0.05, 0.3, ['panel', 'rubber']);
    nearby(x, 0.2);
    return [x];
  } },
  // One card answering the stamp. sound.js lays as many as the column has.
  'card.tick': { lufs: SMALL - 6, make: function (far) {
    var x = tape(0.11);
    // Near ones flick; further down the column it is only card on card.
    clack(x, 0.001, 1, { ms: far ? from(0.2, 0.55) : from(0.06, 0.16), n: 3 + Math.floor(rnd() * 3), gap: from(0.0015, 0.0045), loss: from(0.45, 0.75), grit: 0.9,
      in: far ? [['card', 1], ['panel', 0.25]] : [['card', 0.6], ['latch', 0.2], ['click', 0.8]], edge: 0.15 });
    if (far) low(x, 3800);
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
    var x = tape(0.7);
    blow(x, 0.03, 0.17, { gust: 14, bottom: 60, amp: function (u) { return 0.08 * u * u; }, top: function (u) { return 200 + 500 * u; } });
    thump(x, 0.19, 2.2, 3.8, 'panel');
    thump(x, 0.191, 1.4, 6, 'carcase');
    clack(x, 0.191, 0.7, { ms: 0.8, n: 3, gap: 0.01, loss: 0.35, in: [['panel', 1], ['bezel', 0.3]], edge: 0.6 });
    var c = tape(0.12);
    clack(c, 0.001, 0.42, { ms: 0.2, n: 4, gap: 0.0035, loss: 0.5, in: [['latch', 0.8], ['bezel', 0.7], ['panel', 0.4]], edge: 0.2 });
    low(c, 6000);
    lay(x, c, near(0.212, 0.02), 1);
    after(x, 0.2, 1.8, 0.05, 0.4, ['bezel', 'panel', 'case', 'contact']);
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
  // The bat goes over centre: slack, the spring, then all of it at once; and
  // it falls back on its stop when the finger leaves it.
  'set.motion': { lufs: SMALL, make: function () {
    var x = tape(0.36);
    clack(x, 0.001, 0.2, { ms: 0.3, n: 2, gap: 0.003, in: [['bezel', 1], ['case', 0.5]], edge: 0.2 });
    snap(x, near(0.03, 0.12), 1);
    clack(x, near(0.085, 0.1), 0.4, { ms: 0.25, n: 3, gap: 0.004, loss: 0.5, in: [['bezel', 1], ['case', 0.6]], edge: 0.25 });
    nearby(x, 0.25);
    return [x];
  } },
  // The dimmer: a wiper over brass studs, and a quadrant that rubs.
  'set.sound': { lufs: SMALL, make: function () {
    var x = tape(0.42), F = tape(0.12), i, t = 0.004;
    rub(F, 0, 0.1, { folds: 40, ms: 0.13, rate: function (u) { return 600 + 2600 * hill(u, 0.4); }, size: function (u) { return 0.02 * hill(u, 0.4); } });
    ring(x, 0, F, B('bezel'), 1);
    for (i = 0; i < 4; i++, t += near(0.022, 0.2)) clack(x, t, near(0.3, 0.4), { ms: 0.1, n: 2, gap: 0.002, in: [['contact', 0.7], ['bezel', 1.1], ['case', 0.2]], edge: 0.25 });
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
    peal(x, near(0.13, 0.05), 2, 0.3, 0.48, 0.05);
    return [x];
  } },
  'theme.onyx': { lufs: ACT - 2, make: function () {
    // A hand goes down a board of tumblers: two together, a pause, one it nearly missed.
    var st = stage(1.3), n = 5 + Math.floor(rnd() * 3), i, t = 0.004;
    for (i = 0; i < n; i++) {
      var x = tape(0.4), pan = (i % 2 ? 1 : -1) * (0.62 - i * 0.09);
      snap(x, 0.007, clamp(heavy(0.45), 0.35, 1.8), i);
      if (rnd() < 0.5) clack(x, from(0.02, 0.04), 0.09, { ms: 0.2, n: 2, gap: 0.006, in: [['case', 1], ['bezel', 0.6]], edge: 0.1 });
      nearby(x, 0.2);
      put(st, x, t, pan, 1);
      t += clamp(0.082 * heavy(0.75), 0.026, 0.21);
    }
    var h = tape(1.2);
    fizz(h, 0.05, from(0.1, 0.18), 0.08);
    pings(h, [0.16, 0.25, 0.41, 0.6, 0.9], 0.045);
    put(st, h, 0.04, 0, 1);
    return st;
  } },
  'theme.ivory': { lufs: ACT - 3, make: function () {
    // Roller blinds: the catch lets go, the spring winds, the slat comes to rest.
    var st = stage(1.6);
    [-0.6, 0.55, -0.15].forEach(function (pan, k) {
      var x = tape(1.3), F = tape(0.9), secs = near(0.62, 0.14), t, u, list = [], turns = near(4.5, 0.15), n;
      clack(x, 0.001, 0.26, { ms: 0.25, n: 3, gap: 0.005, in: [['latch', 0.5], ['panel', 1]], edge: 0.15 });
      for (t = 0.02; t < secs; t += clamp(mix(0.05, 0.022, t / secs) * heavy(0.7), 0.006, 0.14)) bounce(F, t, 0.25, 0.05 * heavy(0.8), { n: 1 + Math.floor(rnd() * 2), gap: 0.003 });
      ring(x, 0, F, damped('bezel', 0.5), 0.8);
      ring(x, 0, F, damped('panel', 0.35), 0.7);
      // The cloth goes over the roller once a turn, and the turns get shorter.
      for (n = 0; n < turns; n++) { u = Math.pow(n / turns, 0.72); list.push([0.012 + u * secs * near(1, 0.2), from(0.07, 0.13) * (1.25 - 0.5 * u), clamp(heavy(0.4), 0.4, 1.7) * (0.45 + 0.55 * u)]); }
      folds(x, list, 0.13, 0.55, 1.8);
      // Its slat meets the box softly, twice or three times.
      clack(x, 0.01 + secs, 0.24, { ms: 1.9, n: 4, gap: 0.034, loss: 0.5, close: 0.75, in: [[damped('panel', 0.5), 1], [damped('carcase', 0.5), 0.3]], edge: 0.1 });
      after(x, secs, 0.7, 0.1, 0.5, ['panel', 'bezel', 'case']);
      put(st, x, 0.13 * k * near(1, 0.35), pan, [1, 0.75, 0.55][k]);
    });
    return st;
  } },
  'plate.open': { lufs: SMALL + 3, make: function () {
    var x = tape(0.9), F = tape(0.7), t, a = 0.3, gap = near(0.115, 0.15);
    clack(x, 0.001, 0.6, { ms: 0.12, n: 3, gap: 0.004, in: [['latch', 1]], edge: 0.4 });
    bounce(F, 0.008, 0.09, 1, { n: 4, gap: 0.009, loss: 0.5 });
    // It swings on its hooks and touches the wall, less each time.
    for (t = near(0.125, 0.12); t < 0.6 && a > 0.012; t += gap * from(0.75, 1.2), gap *= 0.84, a *= from(0.35, 0.8)) bounce(F, t, from(0.1, 0.25), a, { n: 1 + Math.floor(rnd() * 3), gap: from(0.004, 0.009) });
    ring(x, 0, F, damped('leaf', 0.55), 0.9);
    ring(x, 0, F, B('board'), 0.16);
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
    peal(x, 0.001, i, 1, 0.13, 0.15);
    return [fade(x, 0.4)];
  } },
  'bell.ring': { lufs: ACT + 1, make: function (i) {
    var x = tape(2.8);
    peal(x, 0.001, i, 1, from(0.1, 0.14), 0.5);
    peal(x, near(0.31, 0.12), i, from(0.3, 0.72), from(0.12, 0.2), 0.4);
    peal(x, near(0.68, 0.13), i, from(0.07, 0.3), from(0.18, 0.3), 0.3);
    return [fade(x, 0.8)];
  } },
  'bell.answer': { lufs: ACT, make: function (i) {
    var x = tape(2.6);
    peal(x, 0.001, i, 1, from(0.1, 0.14), 0.6);
    thump(x, 0.001, 3, 6, 'palm');
    return [fade(x, 0.8)];
  } },

  /* the clock, the door, the finger */
  'hour': { sure: true, lufs: ACT - 2, make: function () {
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
    blow(x, 0.03, 1.1, { gust: 3, depth: 0.95, bottom: 35, amp: function (u) { return 0.028 * hill(u, 0.12); }, top: function (u) { return 420 - 240 * u; } });
    put(st, x, 0, 0, 1);
    return st;
  } },
  'hover': { lufs: PASS - 5, make: function () {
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
  'room.tick': { sure: true, lufs: -59, make: function (tock) {
    var x = tape(0.16), t = 0.002, k, n = 3 + Math.floor(rnd() * 3), hits = tock ? [0.34, 1, 0.2, 0.12, 0.06] : [1, 0.32, 0.22, 0.1, 0.05];
    // The pallet drops, the wheel is caught, the crutch follows, the case hears it all.
    for (k = 0; k < n; k++) {
      clack(x, t, hits[k] * near(1, 0.3), { ms: tock ? 0.09 : 0.06, n: 3, gap: 0.0016, loss: 0.5, in: [[body(tock ? 'tock' : 'tick', { lo: 600, hi: 16000, n: 60, even: true, t: tock ? 0.1 : 0.088, s: 0.35, tone: [-54, -44, -36, -26, -12, -6, -5, -6, -13] }), 1], ['bezel', 0.2], ['carcase', 0.05]], edge: 0.25 });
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
  'room.air': { sure: true, lufs: -50, loop: true, thin: 4, make: function (day) {
    var secs = day ? 12.5 : 10.9, x = tape(secs);
    blow(x, 0, secs, { gust: 0.45, depth: 0.35, bottom: 70, amp: function () { return 1; }, top: function () { return day ? 760 : 330; } });
    return [round(x, 1.2)];
  } },
  // The night circuit: a transformer behind a wall. Breath with the line's rate
  // just in it, wandering in and out of hearing; no note to hold on to.
  'room.hum': { sure: true, lufs: -64, loop: true, thin: 4, make: function () {
    var x = tape(9), g = stroll(9, 0.7), d = stroll(9, 2.3), ph = 0, i;
    blow(x, 0, 9, { gust: 0.8, depth: 0.5, bottom: 95, amp: function () { return 1; }, top: function () { return 420; } });
    for (i = 0; i < x.length; i++) {
      if (!(i & 63)) ph += 0.05 * d(i / SR);
      x[i] *= Math.exp(0.6 * g(i / SR)) * (1 + 0.3 * Math.sin(TAU * 120 * i / SR + ph));
    }
    return [round(x, 1)];
  } },
  // The two echoes, for the page's convolvers.
  near: { make: function () { return hall(NEAR); } },
  echo: { make: function () { return hall(FAR); } }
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
  for (k = 0; k < 9; k++) t.push([Math.pow(from(1, 2.1), 1.7), from(-16, 0), from(0.008, 0.032)]);
  seed = keep;
  return ringing('wire' + i, 3100 + 420 * i, t, { split: 2 });
}
/* Air in a brass pipe: turbulence, coloured by the pipe's own lengths. */
function tubeAir(out, at, secs, a, amp, pipe) {
  blow(out, at, secs, { gust: 11, depth: 0.55, bottom: 300, amp: function (u) { return a * amp(u); }, top: function (u) { return 900 + 4200 * amp(u); },
    through: function (x) {
      var y = new Float32Array(x.length);
      [310, 640, 985, 1500, 2230, 3100].forEach(function (f, i) {
        var w = TAU * near(f, 0.03) / SR, r = Math.exp(-Math.PI * (f / 5) / SR), b1 = 2 * r * Math.cos(w), b2 = r * r, y1 = 0, y2 = 0, g = (1 - r) * [1, 0.9, 0.8, 0.6, 0.5, 0.4][i];
        for (var k = 0; k < x.length; k++) { var v = g * x[k] + b1 * y1 - b2 * y2; y2 = y1; y1 = v; y[k] += v; }
      });
      for (var k = 0; k < x.length; k++) x[k] = 0.8 * x[k] + (pipe === undefined ? 1.7 : pipe) * y[k];
    } });
}
/* A drawer on wooden runners: it sticks, starts with a jerk, runs in lurches and
   slows. Most of what is heard is the box, below a kilohertz. */
function runners(out, F, at, secs) {
  var pace = function (u) { return u < 0 || u > 1 ? 0 : Math.min(1, u * 8) * Math.pow(1 - u, 0.6); }, lurch = stroll(secs, 13), t;
  function go(u) { return pace(u) * clamp(0.75 + 0.75 * lurch(u * secs), 0.12, 2); }
  bounce(F, at, 0.9, 0.2, { n: 3, gap: 0.009, loss: 0.5, grit: 0.7 });
  // Mostly it drags. Knocks far enough apart to be counted are a drum, and a
  // fold deep enough to be heard by itself is louder than the stop.
  for (t = at + from(0.01, 0.02); t < at + secs; t += clamp(0.009 * heavy(0.8), 0.002, 0.05)) bounce(F, t, from(0.25, 1.1), 0.1 * go((t - at) / secs) * heavy(0.9), { n: 1 + Math.floor(rnd() * 3), gap: from(0.002, 0.007), grit: 0.8 });
  rub(F, at, secs, { folds: 40, depth: 0.6, tail: 1.2, ms: 0.3, rate: function (u) { return 250 + 2000 * go(u); }, size: function (u) { return 0.16 * go(u); } });
  ring(out, 0, F, damped('carcase', 0.35), 0.17);
  ring(out, 0, F, damped('panel', 0.4), 0.26);
  ring(out, 0, F, B('board'), 0.43);
  edge(out, 0, F, 0.2);
}
/* What lies in it goes on sliding when the drawer has stopped. */
function settling(out, at, secs, a) {
  var F = tape(secs + 0.02);
  rub(F, 0.002, secs, { folds: 28, depth: 0.8, tail: 1.3, ms: 0.16, rate: function (u) { return 120 + 2600 * Math.pow(1 - u, 1.6); }, size: function (u) { return 0.1 * Math.pow(1 - u, 1.4); } });
  ring(out, at, F, B('card'), a);
  ring(out, at, F, B('board'), a * 0.6);
}
/* The carrier comes down the main and knocks on every hook it passes. */
function capsule(st, at, secs, hooks, a) {
  // It is pushed off, coasts, and drags wherever the pipe bends.
  var x = tape(secs + 0.5), F = tape(secs), bend = stroll(secs, 6), pace = function (u) { return Math.min(1, u * 11) * Math.pow(1 - u, 0.8) * clamp(0.6 + 0.8 * bend(u * secs), 0.05, 1.7); };
  tubeAir(x, 0, secs, 0.008, pace);
  rub(F, 0, secs, { folds: 16, depth: 1.4, tail: 1.6, ms: 0.3, rate: function (u) { return 40 + 420 * pace(u); }, size: function (u) { return 0.03 * pace(u); } });
  ring(x, 0, F, damped('tube', 0.5), 0.7);
  hooks.forEach(function (u, k) {
    clack(x, u * secs * near(1, 0.03), near(0.62, 0.45), { ms: 0.25, n: 2 + Math.floor(rnd() * 3), gap: from(0.004, 0.01), in: [[damped('tube', 0.6), 1], ['hook', 0.2], ['board', 0.5]], edge: 0.2, point: 0.7 });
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

/* What the hall sends back: early returns, each a little rougher than the last,
   which say how near the walls are, and behind them the many that say how large
   the room is. Both halves differ, so it stands round the reader. o.bands are
   [from Hz, to Hz, seconds to die by 60 dB, share]; o.late is the energy of the
   many against the early few. */
function hall(o) {
  var len = Math.round(o.secs * SR);
  return [0, 1].map(function (ch) {
    var out = new Float32Array(len), i, k, late = new Float32Array(len), early = new Float32Array(len);
    o.bands.forEach(function (b) {
      var x = new Float32Array(len), r = Math.exp(-6.908 / (b[2] * SR)), e = 1;
      for (i = 0; i < len; i++) { x[i] = gauss() * e; e *= r; }
      if (b[0]) { high(x, b[0]); high(x, b[0]); }
      low(x, b[1]);
      low(x, b[1]);
      // What dies slower is louder, by itself; velvet and dust take a little more off the top.
      for (i = 0; i < len; i++) late[i] += x[i] * b[3];
    });
    [7.3, 9.1, 12.2, 13.7, 17.4, 21.3, 26.9, 30.1, 35.2, 41.7, 49.3, 57.1, 66.4, 74.9].slice(0, o.taps).forEach(function (ms, n) {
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
    ee = Math.sqrt((1 - o.late) / ee);
    el = Math.sqrt(o.late / el);
    for (i = 0; i < len; i++) out[i] = early[i] * ee + late[i] * el;
    return out;
  });
}
/* A long smooth tail behind a small dry thing is the surest mark of a machine,
   however faint it is. So what stands in the room hears its near walls and its
   curtains, which are quiet again in under half a second, and only what rings
   up in the vault has the whole hall behind it. */
var NEAR = { secs: 0.45, taps: 12, late: 0.2, bands: [[0, 180, 0.46], [180, 700, 0.44], [700, 2500, 0.4], [2500, 6000, 0.34], [6000, 16000, 0.24]] };
var FAR = { secs: 1.2, taps: 14, late: 0.5, bands: [[0, 180, 1.1], [180, 700, 1], [700, 2500, 0.9], [2500, 6000, 0.6], [6000, 16000, 0.34]] };
[0.8, 0.95, 1, 0.9, 0.7].forEach(function (a, n) { NEAR.bands[n].push(a); FAR.bands[n].push(a); });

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
  // One stray grain does not turn the whole thing down: the ear, like tape, leans
  // over a moment that is too much for it. Twice over is as far as that goes.
  var over = g * most > CEILING;
  g = Math.min(g, 2 * CEILING / (most || 1));
  chs.forEach(function (x) {
    var n = x.length, tail = loop ? 0 : Math.min(n, 480);
    for (i = 0; i < n; i++) x[i] = over ? CEILING * Math.tanh(x[i] * g / CEILING) : x[i] * g;
    for (i = 0; i < tail; i++) x[n - 1 - i] *= i / tail;
  });
  return chs;
}

/* A take: 'name' or 'name@argument'. */
function make(id) {
  var p = id.split('@'), t = TAKES[p[0]];
  if (!t) return null;
  // What a hand or a loose thing does varies; what is wound or falls by its own weight hardly does.
  hand = Math.exp(clamp(gauss(), -2, 2) * (t.sure ? 0.06 : 0.28));
  var chs = t.make(p[1] === undefined ? undefined : +p[1]);
  return t.lufs === undefined ? chs : finish(chs, t.lufs + 14 * Math.log(hand) / Math.LN10, t.loop);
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
