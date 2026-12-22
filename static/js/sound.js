/* The living house (DESIGN.md v8): sound.
   Every sound is struck here from the material that makes it, through one
   small hall and one ceiling. There are no sound files. The house hears what
   happened from the events in motion.js and reads data-sound (off, fx, full);
   it never reaches into another module, and the hall works without it.

   One key for the whole house. Everything pitched is one of F G A C D, and
   the bell is a D, whose own third and fifth are F and A, so any two sounds
   that happen to fall together agree. The salon is F major, the bureau its
   relative D minor: the warm side and the cool side of the same five notes.

   Nobody writes a level by ear here: each sound's `db` was set by rendering
   it (Sound.render, at the foot) and measuring the peak. */
(function () {
'use strict';
var root = document.documentElement;
var hear = window.Motion.hear;
// The context is held to the rate the sounds were measured at. The tables
// below can then be cut before there is a context to ask.
var RATE = 48000;
var VOICES = 24;        // struck at once, over the whole house

function near(x, by) { return x * (1 + (Math.random() * 2 - 1) * by); }
function hz(note) { return 440 * Math.pow(2, (note - 69) / 12); }
function level(db) { return Math.pow(10, db / 20); }
function spread(by) { return (Math.random() * 2 - 1) * by; }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

/* ---- what is cut once ----------------------------------------------------
   Noise, the hall's echo, and the small hard sounds. An AudioBuffer needs no
   AudioContext, so these are cut while the hall is idle and the reader's
   first press does not pay for them. */
var cut = {};
function table(name) { return cut[name] || (cut[name] = CUTS[name]()); }

function buffer(channels, length, rate) {
  return new AudioBuffer({ numberOfChannels: channels, length: length, sampleRate: rate || RATE });
}

/* A small hard thing, struck: a few modes that each die at their own rate and
   the scrape of the contact. Written straight into a buffer, because a
   curtain rail or a stamp needs dozens of them inside half a second. Three
   castings of each, and the player varies pitch and level on top. */
var GRAINS = {
  // modes are [Hz, amplitude, seconds to -60 dB]; contact is [amplitude, seconds, Hz it stops at]
  tick: { modes: [[610, 0.5, 0.06], [930, 0.8, 0.055], [1480, 0.5, 0.045], [2380, 0.25, 0.06], [3860, 0.1, 0.11]],
    contact: [0.4, 0.007, 3000] },
  detent: { modes: [[420, 0.55, 0.05], [1690, 0.6, 0.035], [2610, 0.4, 0.03], [3720, 0.15, 0.03]],
    contact: [0.45, 0.004, 3800] },
  relay: { modes: [[330, 0.75, 0.055], [1120, 0.6, 0.032], [2280, 0.4, 0.025], [3350, 0.18, 0.02]],
    contact: [0.6, 0.005, 4200] },
  ring: { modes: [[2210, 0.4, 0.17], [3320, 0.7, 0.21], [4480, 0.32, 0.15], [5890, 0.1, 0.09]],
    contact: [0.12, 0.003, 5000] },
  key: { modes: [[285, 0.85, 0.055], [455, 0.6, 0.05], [1310, 0.4, 0.03], [2120, 0.2, 0.02]],
    contact: [0.4, 0.008, 2400] },
  feather: { modes: [[1170, 0.8, 0.028], [1960, 0.35, 0.02], [2900, 0.08, 0.015]],
    contact: [0.2, 0.004, 2600], soft: 0.0016 }
};
function cast(g) {
  var longest = g.modes.reduce(function (m, x) { return Math.max(m, x[2]); }, 0) * 1.2;
  var len = Math.ceil(longest * RATE), out = new Float32Array(len), i;
  g.modes.forEach(function (m) {
    var w = 2 * Math.PI * near(m[0], 0.012) / RATE, k = Math.exp(-6.908 / (near(m[2], 0.15) * RATE));
    var b = 2 * k * Math.cos(w), c = k * k, y2 = 0, y1 = near(m[1], 0.2) * k * Math.sin(w);
    for (i = 1; i < len; i++) {
      out[i] += y1;
      var y = b * y1 - c * y2;
      y2 = y1;
      y1 = y;
    }
  });
  var q = 1 - Math.exp(-2 * Math.PI * g.contact[2] / RATE), a = 0, d = 0;
  var fall = Math.exp(-6.908 / (g.contact[1] * RATE)), e = g.contact[0];
  var up = Math.ceil((g.soft || 0.0004) * RATE), peak = 0;
  for (i = 0; i < len; i++) {
    a += q * (Math.random() * 2 - 1 - a);
    d += q * (a - d);
    out[i] += d * e * 2;
    e *= fall;
    if (i < up) out[i] *= i / up;
    if (i > len * 0.85) out[i] *= (len - 1 - i) / (len * 0.15);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  var buf = buffer(1, len), data = buf.getChannelData(0);
  for (i = 0; i < len; i++) data[i] = out[i] / peak;
  return buf;
}

/* The echo of a small marble hall with velvet in it: nine early reflections,
   then a tail that thickens over 50 ms and loses its top as it dies. Each ear
   is scaled to unit energy, so a send of 0.5 is half as loud as it says. */
function echo() {
  var len = Math.round(1.6 * RATE), buf = buffer(2, len);
  var taps = [9.1, 13.7, 18.9, 23.3, 30.1, 37.7, 46.3, 57.1, 70.9];
  for (var ch = 0; ch < 2; ch++) {
    var early = new Float32Array(len), late = new Float32Array(len), out = buf.getChannelData(ch);
    var a = 0, b = 0, rumble = 0, i;
    taps.forEach(function (ms, n) {
      var at = Math.round((ms + (ch ? 0.43 : 0) * (n % 3)) * RATE / 1000);
      var g = Math.pow(0.84, n) * (n % 2 === ch ? 1 : 0.45) * (n % 3 === 1 ? -1 : 1);
      // a wall is not a mirror: each reflection is spread over 0.3 ms, more as it goes
      var w = 7 + n * 2;
      for (var k = -w; k <= w; k++) early[at + k] += g * (0.5 + 0.5 * Math.cos(Math.PI * k / w)) / w;
    });
    for (i = 0; i < len; i++) {
      var t = i / RATE;
      var c = 1 - Math.exp(-2 * Math.PI * (850 + 5200 * Math.exp(-t / 0.26)) / RATE);
      a += c * (Math.random() * 2 - 1 - a);
      b += c * (a - b);
      rumble += 0.013 * (b - rumble);
      var on = clamp((t - 0.012) / 0.045, 0, 1);
      late[i] = (b - rumble) * Math.exp(-6.908 * t / 1.5) * on * on * Math.min(1, (len - 1 - i) / (0.08 * RATE));
    }
    var ee = 0, el = 0;
    for (i = 0; i < len; i++) { ee += early[i] * early[i]; el += late[i] * late[i]; }
    ee = Math.sqrt(0.24 / ee);
    el = Math.sqrt(0.76 / el);
    for (i = 0; i < len; i++) out[i] = early[i] * ee + late[i] * el;
  }
  return buf;
}

var CUTS = {
  white: function () {
    var b = buffer(1, RATE * 3), d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  },
  // Equal energy an octave: the noise cloth and air make, where white hisses.
  pink: function () {
    var b = buffer(1, RATE * 5), d = b.getChannelData(0), x = 0, y = 0, z = 0, n = d.length;
    // Run in from the end of the same noise, so the loop has no seam.
    var w = new Float32Array(n);
    for (var i = 0; i < n; i++) w[i] = Math.random() * 2 - 1;
    for (i = -9600; i < n; i++) {
      var v = w[(i + n) % n];
      x = 0.99765 * x + v * 0.0990460;
      y = 0.96300 * y + v * 0.2965164;
      z = 0.57000 * z + v * 1.0526913;
      if (i >= 0) d[i] = (x + y + z + v * 0.1848) * 0.22;
    }
    return b;
  },
  echo: echo,
  grains: function () {
    var out = {};
    Object.keys(GRAINS).forEach(function (k) { out[k] = [cast(GRAINS[k]), cast(GRAINS[k]), cast(GRAINS[k])]; });
    return out;
  },
  /* The last thing before the speaker. Straight to half scale, then it leans
     over and never passes 0.84, so however many sounds pile up nothing
     clips. */
  ceiling: function () {
    var c = new Float32Array(4097);
    for (var i = 0; i < c.length; i++) {
      var x = i / 2048 - 1, m = Math.abs(x);
      c[i] = m < 0.5 ? x : (x < 0 ? -1 : 1) * (0.5 + 0.4 * Math.tanh((m - 0.5) / 0.4));
    }
    return c;
  }
};

/* ---- the house: a bus, a hall, a gentle hand on the level ------------------
   Built the same over a live context and an offline one, so what the check
   renders is what the reader hears. */
function House(ctx) {
  this.ctx = ctx;
  this.voices = [];
  var bus = this.bus = ctx.createGain();
  var hall = this.hall = ctx.createConvolver();
  hall.normalize = false;
  hall.buffer = table('echo');
  // Below 28 Hz there is nothing to hear, only a cone being pushed.
  var floor = ctx.createBiquadFilter();
  floor.type = 'highpass';
  floor.frequency.value = 28;
  var hand = ctx.createDynamicsCompressor();
  // One sound passes under it untouched; only a pile of them is held.
  hand.threshold.value = -14;
  hand.knee.value = 12;
  hand.ratio.value = 5;
  hand.attack.value = 0.004;
  hand.release.value = 0.2;
  var top = ctx.createBiquadFilter();
  top.type = 'lowpass';
  top.frequency.value = 7600;
  top.Q.value = -3;     // in dB for a lowpass: no lift at the corner
  var ceiling = ctx.createWaveShaper();
  ceiling.curve = table('ceiling');
  this.out = ctx.createGain();
  bus.connect(floor);
  hall.connect(floor);
  floor.connect(hand);
  hand.connect(top);
  top.connect(ceiling);
  ceiling.connect(this.out);
  this.out.connect(ctx.destination);
}
House.prototype.play = function (name, d, x, t) {
  var s = SOUNDS[name];
  if (!s) return null;
  // A voice already on its way out keeps its place until it has gone, but it
  // does not count against the next one.
  var sounding = this.voices.filter(function (v) { return !v.hushed; });
  if (sounding.length >= VOICES) {
    // A hover gives way; anything else takes the oldest one's place.
    if (s.slight) return null;
    sounding[0].hush(0.03);
  }
  var v = new Voice(this, x || 0, level(s.db) * near(1, 0.12), s.wet);
  s.play(v, t === undefined ? this.ctx.currentTime + 0.005 : t, d || {});
  if (!v.left) v.end();
  return v;
};

/* ---- a voice: one thing that made a sound, and where it stands ------------- */
function Voice(house, x, gain, wet) {
  var c = this.ctx = house.ctx;
  this.house = house;
  this.x = x;
  this.left = 0;        // sources still to finish
  this.sources = [];
  this.pans = [];
  this.out = c.createGain();
  this.out.gain.value = gain;
  this.send = c.createGain();
  this.send.gain.value = wet;
  this.out.connect(house.bus);
  this.out.connect(this.send);
  this.send.connect(house.hall);
  this.mid = this.at(0);
  house.voices.push(this);
}
/* A place beside where the thing stands, or a way from one to another. */
Voice.prototype.at = function (dx, to, t, secs) {
  var p = this.ctx.createStereoPanner(), x = this.x;
  p.pan.value = clamp(x + dx, -0.9, 0.9);
  if (to !== undefined) {
    p.pan.setValueAtTime(clamp(x + dx, -0.9, 0.9), t);
    p.pan.linearRampToValueAtTime(clamp(x + to, -0.9, 0.9), t + secs);
  }
  p.connect(this.out);
  this.pans.push(p);
  return p;
};
Voice.prototype.run = function (src, t, end) {
  var v = this;
  v.left++;
  v.sources.push(src);
  src.onended = function () {
    src.disconnect();
    if (!--v.left) v.end();
  };
  src.stop(end);
};
Voice.prototype.end = function () {
  this.sources.concat(this.pans, this.out, this.send).forEach(function (n) { n.disconnect(); });
  this.sources = [];
  var i = this.house.voices.indexOf(this);
  if (i >= 0) this.house.voices.splice(i, 1);
};
Voice.prototype.hush = function (secs) {
  var t = this.ctx.currentTime, g = this.out.gain;
  if (this.hushed) return;
  this.hushed = true;
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(0, t + secs);
  this.sources.forEach(function (s) { s.stop(t + secs + 0.01); });
};

/* Two shapes in time. A strike leaps up and dies away by a fixed number of
   decibels a second; a swell comes and goes without a corner. */
function strike(g, t, a, up, d) {
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(a, t + up);
  g.exponentialRampToValueAtTime(a * 0.001, t + up + d);
  g.linearRampToValueAtTime(0, t + up + d + 0.01);
  return t + up + d + 0.02;
}
function swell(g, t, a, secs, peak) {
  var c = new Float32Array(65);
  for (var i = 1; i < 64; i++) {
    var u = i / 64, s = u < peak ? 0.5 - 0.5 * Math.cos(Math.PI * u / peak)
      : Math.pow(0.5 + 0.5 * Math.cos(Math.PI * (u - peak) / (1 - peak)), 1.6);
    c[i] = a * s;
  }
  g.setValueCurveAtTime(c, t, secs);
  return t + secs + 0.01;
}
Voice.prototype.shape = function (t, o, into) {
  var g = this.ctx.createGain();
  g.gain.value = 0;
  this.till = o.swell ? swell(g.gain, t, o.a, o.swell, o.peak || 0.4)
    : strike(g.gain, t, o.a, o.up || 0.002, o.d);
  g.connect(into || o.into || this.mid);
  return g;
};
/* tone: {f, to, glide, a, type} with a shape: {up, d} or {swell, peak} */
Voice.prototype.tone = function (t, o) {
  var s = this.ctx.createOscillator(), g = this.shape(t, o);
  if (o.type) s.type = o.type;
  s.frequency.setValueAtTime(o.f, t);
  if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || o.d * 0.3));
  s.connect(g);
  s.start(t);
  this.run(s, t, this.till);
};
/* air: noise through one filter. f is a frequency or a path [[seconds, Hz]].
   buzz chops it at that many hertz. */
Voice.prototype.air = function (t, o) {
  var c = this.ctx, s = c.createBufferSource(), q = c.createBiquadFilter(), g = this.shape(t, o);
  var till = this.till, path = typeof o.f === 'number' ? [[0, o.f]] : o.f;
  s.buffer = table(o.white ? 'white' : 'pink');
  s.loop = true;
  s.playbackRate.value = near(1, 0.06);
  q.type = o.type || 'lowpass';
  q.Q.value = o.q === undefined ? 0.7 : o.q;
  path.forEach(function (p, i) {
    var f = near(p[1], 0.05);
    if (i) q.frequency.exponentialRampToValueAtTime(f, t + p[0]);
    else q.frequency.setValueAtTime(f, t);
  });
  s.connect(q);
  if (o.buzz) {
    var m = c.createGain(), l = c.createOscillator(), depth = c.createGain();
    m.gain.value = 0.55;
    depth.gain.value = 0.45;
    l.type = 'triangle';
    l.frequency.value = o.buzz;
    l.connect(depth);
    depth.connect(m.gain);
    q.connect(m);
    m.connect(g);
    l.start(t);
    this.run(l, t, till);
  } else q.connect(g);
  s.start(t, Math.random() * (s.buffer.duration - 0.1));
  this.run(s, t, till);
};
Voice.prototype.tap = function (t, grain, a, rate, into) {
  var s = this.ctx.createBufferSource(), g = this.ctx.createGain(), set = table('grains')[grain];
  s.buffer = set[Math.floor(Math.random() * set.length)];
  s.playbackRate.value = near(rate || 1, 0.03);
  g.gain.value = near(a, 0.15);
  s.connect(g);
  g.connect(into || this.mid);
  s.start(t);
  this.run(s, t, t + s.buffer.duration / s.playbackRate.value + 0.005);
};
/* A body heard as separate modes, each with its own death: [ratio, amplitude,
   seconds to -60 dB]. This, and not the notes, is what says brass or glass. */
Voice.prototype.struck = function (t, f, modes, a, o) {
  o = o || {};
  var v = this, drift = near(1, 0.002);
  modes.forEach(function (m) {
    v.tone(t, { f: f * m[0] * drift * near(1, 0.0012), a: near(m[1] * a, 0.12), up: o.up || 0.0015,
      d: near(m[2] * (o.d || 1), 0.08), into: o.into });
  });
};
/* Weight landing: a low note that drops as it dies, with the dust it shakes. */
Voice.prototype.thud = function (t, from, to, a, d, into) {
  this.tone(t, { f: near(from, 0.04), to: near(to, 0.04), glide: d * 0.35, a: a, up: 0.004, d: d, into: into });
};
/* Warmth: a chord of soft reeds, two to a note a few cents apart and set
   either side, through a shutter that opens as the chord swells. */
Voice.prototype.pad = function (t, notes, o) {
  var v = this, c = v.ctx;
  var end = t + o.swell + (notes.length - 1) * (o.stagger || 0);
  var sides = [-0.3, 0.3].map(function (dx) {
    var q = c.createBiquadFilter();
    q.type = 'lowpass';
    q.Q.value = -2;
    q.frequency.setValueAtTime(o.dim, t);
    q.frequency.exponentialRampToValueAtTime(o.bright, t + o.swell * (o.peak || 0.4));
    q.frequency.exponentialRampToValueAtTime(o.dim, end);
    q.connect(v.at(dx));
    return q;
  });
  notes.forEach(function (n, i) {
    sides.forEach(function (q, k) {
      v.tone(t + i * (o.stagger || 0), { type: 'triangle', f: hz(n) * (1 + (k ? 1 : -1) * near(0.0017, 0.4)),
        a: near(o.a * Math.pow(0.88, i), 0.1), swell: o.swell, peak: o.peak, into: q });
    });
  });
};
/* Stick and slip: a slow saw whose rate wanders, heard through the leaf spring
   it shakes. */
Voice.prototype.creak = function (t, secs, from, to, a) {
  var v = this, c = v.ctx, s = c.createOscillator(), g = v.shape(t, { a: a, swell: secs, peak: 0.55 }), till = v.till;
  s.type = 'sawtooth';
  for (var k = 0; k <= 8; k++) s.frequency.setValueAtTime(near(from + (to - from) * k / 8, 0.16), t + secs * k / 9);
  [[620, 1], [1430, 0.7]].forEach(function (m) {
    var q = c.createBiquadFilter(), w = c.createGain();
    q.type = 'bandpass';
    q.frequency.value = near(m[0], 0.06);
    q.Q.value = 8;
    w.gain.value = m[1];
    s.connect(q);
    q.connect(w);
    w.connect(g);
  });
  s.start(t);
  v.run(s, t, till);
};

/* ---- the materials --------------------------------------------------------- */
// a copper bar, free at both ends, and the sheet it is cut from
var COPPER = [[1, 0.5, 0.5], [1.83, 0.3, 0.3], [2.756, 0.75, 0.4], [3.61, 0.25, 0.26], [5.404, 0.32, 0.2], [8.2, 0.07, 0.09]];
// a steel plate over a wooden box, felt on the hammer
var CELESTA = [[1, 1, 1.15], [2.0, 0.09, 0.6], [4.03, 0.1, 0.26], [6.7, 0.02, 0.1]];
// a nickel cup on a desk
var CUP = [[1, 1, 1.5], [1.004, 0.35, 1.4], [2.02, 0.1, 0.7], [2.74, 0.3, 0.6], [4.6, 0.08, 0.22]];
var GLASS = [[1, 0.8, 0.55], [1.004, 0.3, 0.5], [2.32, 0.18, 0.16]];
// a cast bell on its prime: hum, prime (split, so it warbles), minor third,
// fifth, the octave the ear takes for the note, and the crown
var BELL = [[0.5, 0.5, 5], [1, 0.7, 3.2], [1.0031, 0.26, 3], [1.186, 0.4, 2.5], [1.5, 0.18, 1.4], [2, 0.8, 2],
  [2.52, 0.18, 0.9], [3.01, 0.28, 0.8], [4.16, 0.14, 0.45], [5.4, 0.05, 0.25]];
var BRASS = [[1, 0.6, 0.32], [2.14, 0.4, 0.24], [3.42, 0.22, 0.15], [4.9, 0.07, 0.08]];

function warm(d) { return d.to !== 'bureau'; }

/* ---- the sounds ------------------------------------------------------------
   db was set so the rendered peak stands about -14 dBFS for an act, -18 for a
   small control, and -27 to -30 for whatever a passing pointer sets off; wet
   is how much of it the hall hears. v is the voice, t the moment, d what the
   event carried. */
var SOUNDS = {
  /* the arches */
  'gate.enter': { db: -26.6, wet: 0.5, gap: 90, as: 'hover', slight: true, play: function (v, t, d) {
    v.air(t, { type: 'bandpass', f: [[0, 380], [0.14, 900], [0.34, 420]], q: 0.6, a: 0.42, swell: 0.36, peak: 0.35 });
    v.air(t + 0.02, { f: 700, a: 0.2, up: 0.004, d: 0.03 });
    v.struck(t + near(0.024, 0.3), hz(d.note || 77), CELESTA, 0.6, { up: 0.007 });
  } },
  'gate.press': { db: -6.4, wet: 0.22, play: function (v, t) {
    v.tap(t, 'tick', 0.9, 0.92);
    v.thud(t, 210, 160, 0.3, 0.06);
  } },
  'gate.open': { db: -16.3, wet: 0.45, play: function (v, t, d) {
    // The rings leave the middle for both jambs, bunching as the cloth gathers.
    // Most of it before the service's own tab covers the hall, 420 ms after
    // the press; the chord rings on over the change of tabs (LET_RING).
    for (var i = 0; i < 16; i++) {
      var p = i / 15, side = i % 2 ? 1 : -1;
      v.tap(t + near(0.015 + 0.42 * Math.pow(p, 0.82), 0.05), 'ring', 0.1 + 0.07 * Math.random(),
        near(1 - 0.05 * p, 0.08), v.at(side * (0.04 + 0.28 * p)));
    }
    [-1, 1].forEach(function (side) {
      v.air(t, { type: 'bandpass', f: [[0, 420], [0.2, 1150], [0.6, 480]], q: 0.55, a: 0.5, swell: 0.64, peak: 0.3,
        into: v.at(side * 0.05, side * 0.35, t, 0.6) });
    });
    v.pad(t + 0.02, warm(d) ? [53, 60, 65, 69, 72] : [50, 57, 62, 65, 69],
      { a: 0.17, swell: 0.9, peak: 0.36, stagger: 0.035, dim: 420, bright: 2300 });
    v.thud(t + 0.46, 96, 62, 0.34, 0.2);
  } },
  'gate.dark': { db: -6.7, wet: 0.2, play: function (v, t) {
    v.thud(t, 118, 74, 0.9, 0.17);
    v.air(t, { f: 260, a: 0.8, up: 0.004, d: 0.08 });
    // The relay is thrown, and thrown again, and nothing lights.
    v.tap(t + 0.085, 'relay', 0.3, 0.66);
    v.tap(t + 0.21, 'relay', 0.14, 0.6);
  } },
  'gate.up': { db: -20, wet: 0.5, gap: 140, as: 'state', play: function (v, t) {
    v.tap(t, 'relay', 0.42, 0.95);
    v.struck(t + 0.09, hz(72), CELESTA, 0.45, { up: 0.008 });
    v.struck(t + near(0.25, 0.04), hz(77), CELESTA, 0.5, { up: 0.008 });
  } },
  'gate.down': { db: -18.1, wet: 0.5, gap: 140, as: 'state', play: function (v, t) {
    v.struck(t, hz(77), CELESTA, 0.45, { up: 0.012, d: 0.7 });
    v.struck(t + near(0.17, 0.04), hz(72), CELESTA, 0.45, { up: 0.012, d: 0.8 });
    v.tap(t + 0.36, 'relay', 0.36, 0.72);
  } },

  /* the lever */
  'throw.pull': { db: -7.7, wet: 0.2, play: function (v, t) {
    v.tap(t, 'key', 0.6, 0.72);
    v.thud(t, 205, 150, 0.4, 0.09);
    v.creak(t + 0.03, 0.2, 36, 64, 0.9);
  } },
  'throw.break': { db: -3.5, wet: 0.3, play: function (v, t) {
    v.air(t, { white: true, type: 'bandpass', f: 2300, q: 0.5, a: 0.9, up: 0.0008, d: 0.02 });
    v.tap(t, 'relay', 0.6, 1.2);
    // The arc hangs on for a tenth of a second, chopped by the mains.
    v.air(t + 0.006, { white: true, type: 'bandpass', f: [[0, 3500], [0.18, 1900]], q: 0.9, a: 0.36, up: 0.004, d: 0.24, buzz: 120 });
    v.struck(t, 1190, [[1, 0.5, 0.14], [1.72, 0.3, 0.09]], 0.4);
  } },
  'throw.make': { db: -16.3, wet: 0.42, play: function (v, t, d) {
    var salon = warm(d), f = salon ? 392 : 440;
    // Two blades, a hair apart in pitch and in time.
    v.struck(t, near(f, 0.01), COPPER, 0.7);
    v.struck(t + near(0.012, 0.3), near(f * 1.021, 0.006), COPPER, 0.46);
    v.air(t, { white: true, type: 'bandpass', f: 2100, q: 0.5, a: 0.7, up: 0.0006, d: 0.016 });
    // The slab under them takes the weight. A laptop's speaker drops all of
    // this, so the copper and the lamps have to be enough on their own.
    v.thud(t + 0.003, 108, 47, 0.85, 0.45);
    v.thud(t + 0.003, 190, 124, 0.4, 0.13);
    v.air(t, { f: 320, a: 0.9, up: 0.002, d: 0.11 });
    // Relays answer outward from the lever to both walls.
    for (var i = 0, at = 0.075; i < 9; i++) {
      v.tap(t + at, 'relay', 0.4 * Math.pow(0.9, i), near(1 - 0.02 * i, 0.06), v.at((i % 2 ? 1 : -1) * (0.08 + 0.08 * i)));
      at += near(0.052, 0.4);
    }
    v.pad(t + 0.09, salon ? [53, 57, 60, 65] : [50, 57, 62, 67],
      { a: 0.26, swell: 1.25, peak: 0.36, dim: 360, bright: salon ? 1500 : 2700 });
    v.tone(t + 0.09, { f: hz(salon ? 41 : 38), a: 0.26, swell: 1.2, peak: 0.36 });
  } },
  'throw.seat': { db: -8.1, wet: 0.3, play: function (v, t) {
    v.struck(t, near(560, 0.02), COPPER, 0.5, { d: 0.45 });
    v.tap(t, 'relay', 0.4, 0.85);
    v.thud(t, 128, 82, 0.55, 0.11);
  } },
  // Cut short by the landing: the hall knows how long the arches take, this does not.
  'throw.releaf': { db: -26.0, wet: 0.3, play: function (v, t) {
    [-1, 1].forEach(function (side) {
      v.air(t, { f: [[0, 90], [0.4, 170], [1.3, 110]], a: 1.5, swell: 1.5, peak: 0.34, into: v.at(side * 0.5) });
    });
    v.air(t, { type: 'bandpass', f: [[0, 340], [0.6, 560]], q: 1.2, a: 0.95, swell: 1.4, peak: 0.3, buzz: 17 });
  } },
  'throw.landed': { db: -12.5, wet: 0.4, play: function (v, t) {
    v.thud(t, 92, 54, 0.8, 0.3);
    v.thud(t, 195, 130, 0.4, 0.12);
    v.air(t, { f: 800, a: 1, up: 0.003, d: 0.1 });
    v.thud(t + near(0.05, 0.3), 118, 76, 0.32, 0.16, v.at(-0.45));
    v.thud(t + near(0.1, 0.3), 110, 72, 0.26, 0.16, v.at(0.45));
    v.tap(t, 'key', 0.42, 0.6);
    v.tap(t + near(0.06, 0.2), 'key', 0.2, 0.55, v.at(-0.45));
    v.tap(t + near(0.11, 0.2), 'key', 0.16, 0.58, v.at(0.45));
  } },

  /* the Ledger */
  'ledger.open': { db: -16.8, wet: 0.32, play: function (v, t) {
    for (var i = 0; i < 7; i++) v.tap(t + near(0.02 + 0.3 * Math.pow(i / 6, 0.8), 0.08), 'detent', 0.13, 0.55);
    v.air(t, { type: 'bandpass', f: 560, q: 1, a: 0.32, swell: 0.4, peak: 0.4 });
    // The carrier comes down the tube from the hall to the drawer.
    var tube = v.at(-0.7, 0.1, t, 0.45), land = t + 0.53;
    v.air(t + 0.04, { type: 'bandpass', f: [[0, 260], [0.24, 1250], [0.52, 380]], q: 1.5, a: 1.25, swell: 0.55, peak: 0.52, into: tube });
    v.air(t + 0.04, { type: 'bandpass', f: [[0, 520], [0.24, 2300], [0.52, 760]], q: 3, a: 0.45, swell: 0.55, peak: 0.52, into: tube });
    v.thud(land, 152, 92, 0.7, 0.15);
    v.air(land, { f: 460, a: 0.45, up: 0.004, d: 0.06 });
    v.tap(land, 'key', 0.22, 0.66);
  } },
  'ledger.close': { db: -14.1, wet: 0.28, play: function (v, t) {
    v.tap(t, 'key', 0.25, 0.8);
    v.air(t, { type: 'bandpass', f: [[0, 340], [0.08, 980], [0.32, 300]], q: 1.3, a: 1, swell: 0.36, peak: 0.24, into: v.at(0, -0.5, t, 0.34) });
    for (var i = 0; i < 4; i++) v.tap(t + near(0.05 + 0.055 * i, 0.1), 'detent', 0.1, 0.52);
    v.thud(t + 0.3, 138, 88, 0.6, 0.12);
    v.tap(t + 0.3, 'relay', 0.4, 0.8);
  } },
  'ledger.drop': { db: -6.6, wet: 0.3, gap: 70, play: function (v, t) {
    v.air(t, { white: true, type: 'bandpass', f: 1900, q: 0.6, a: 0.16, up: 0.003, d: 0.04 });
    v.tap(t + 0.015, 'tick', 0.75, 1.12);
    v.tap(t + near(0.07, 0.15), 'ring', 0.14, 0.62);
  } },
  // Rises a fifth to the note the glass answers an octave up, if the reader stays.
  'ledger.dwell': { db: -35.1, wet: 0.35, slight: true, play: function (v, t, d) {
    var secs = (d.ms || 420) / 1000;
    v.tone(t, { f: hz(65), to: hz(72), glide: secs, a: 0.8, swell: secs + 0.06, peak: 0.86 });
    v.tone(t, { f: hz(77), to: hz(84), glide: secs, a: 0.12, swell: secs + 0.06, peak: 0.86 });
  } },
  'ledger.read': { db: -18.2, wet: 0.45, gap: 60, play: function (v, t) {
    v.struck(t, hz(96), GLASS, 0.7, { up: 0.001 });
  } },
  'ledger.stamp': { db: -7, wet: 0.24, play: function (v, t, d) {
    v.thud(t, 172, 64, 0.85, 0.17);
    v.air(t, { f: 900, a: 1, up: 0.0015, d: 0.05 });
    v.thud(t, 112, 88, 0.4, 0.24);
    v.tap(t, 'key', 0.6, 0.52);
    // One tick to a card, in step with the column. A long column runs faster
    // than ticks can be told apart, so past 60 a second some are let go.
    var step = d.step || 40, n = d.n || 1, gap = Math.max(step, 16), k = Math.ceil(n * step / gap);
    for (var i = 0; i < k; i++) v.tap(t + 0.04 + near(i * gap / 1000, 0.02), 'detent', 0.15, near(1 + 0.3 * i / k, 0.05), i % 3 ? v.mid : v.at(spread(0.3)));
  } },
  'ledger.chip': { db: -5.9, wet: 0.16, play: function (v, t) {
    v.tap(t, 'key', 0.85, 1);
    v.tap(t + near(0.075, 0.12), 'key', 0.3, 1.25);
  } },

  /* Preferences and the key plate */
  'prefs.open': { db: -16.6, wet: 0.26, play: function (v, t) {
    v.tap(t, 'relay', 0.55, 0.82);
    v.tap(t + 0.035, 'tick', 0.25, 0.8);
    v.air(t + 0.02, { type: 'bandpass', f: [[0, 260], [0.18, 620]], q: 0.7, a: 0.5, swell: 0.32, peak: 0.45 });
    v.thud(t + 0.17, 122, 78, 0.75, 0.16);
    v.struck(t + 0.17, near(530, 0.03), [[1, 0.5, 0.08], [2.3, 0.2, 0.05]], 0.4);
  } },
  'prefs.close': { db: -16.5, wet: 0.24, play: function (v, t) {
    v.air(t, { type: 'bandpass', f: [[0, 560], [0.16, 250]], q: 0.7, a: 0.4, swell: 0.22, peak: 0.35 });
    v.thud(t + 0.11, 132, 84, 0.65, 0.13);
    v.tap(t + 0.12, 'relay', 0.55, 0.9);
    v.tap(t + 0.16, 'relay', 0.28, 1.08);
  } },
  // The rotary walks over its stops.
  'set.theme': { db: -15.4, wet: 0.2, play: function (v, t) {
    [0.7, 0.55, 0.85].forEach(function (a, i) { v.tap(t + near(i * 0.052, 0.12), 'detent', a, 0.86 + 0.05 * i); });
    v.thud(t + 0.104, 230, 170, 0.3, 0.05);
  } },
  // A small knife switch: the slide of the blade, then the jaw.
  'set.lang': { db: -14.6, wet: 0.24, play: function (v, t) {
    v.air(t, { white: true, type: 'bandpass', f: 1700, q: 0.8, a: 0.14, swell: 0.06, peak: 0.6 });
    v.struck(t + 0.05, near(820, 0.02), COPPER, 0.42, { d: 0.35 });
    v.tap(t + 0.05, 'relay', 0.5, 0.95);
    v.thud(t + 0.05, 170, 120, 0.3, 0.07);
  } },
  'set.ui': { db: -6.3, wet: 0.16, play: function (v, t) {
    v.tap(t, 'key', 0.9, 0.86);
    v.thud(t, 165, 130, 0.3, 0.06);
    v.tap(t + near(0.09, 0.12), 'key', 0.28, 1.1);
  } },
  // The bat goes over centre: nothing, then all at once.
  'set.motion': { db: -10.7, wet: 0.2, play: function (v, t) {
    v.tap(t, 'detent', 0.3, 0.7);
    v.tap(t + near(0.03, 0.15), 'relay', 0.85, 0.74);
    v.thud(t + 0.03, 215, 140, 0.45, 0.07);
  } },
  'set.sound': { db: -7, wet: 0.2, play: function (v, t) {
    v.tap(t, 'detent', 0.75, 0.74);
    v.thud(t, 190, 150, 0.3, 0.05);
    v.tone(t, { f: hz(53), a: 0.16, swell: 0.4, peak: 0.3 });
  } },
  // Pressed where it already stands: it only knocks on its stop.
  'set.same': { db: -6.6, wet: 0.16, play: function (v, t) { v.tap(t, 'detent', 0.7, 0.66); } },
  // Sound comes on: what the house can do, in one breath.
  'sound.on': { db: -17.0, wet: 0.5, play: function (v, t) {
    v.tap(t, 'detent', 0.4, 0.74);
    v.pad(t + 0.05, [53, 60, 65, 69], { a: 0.14, swell: 1.7, peak: 0.24, stagger: 0.05, dim: 420, bright: 1900 });
    [72, 77, 81, 84].forEach(function (n, i) { v.struck(t + 0.09 + near(i * 0.085, 0.06), hz(n), CELESTA, 0.3, { up: 0.007 }); });
  } },
  'theme.onyx': { db: -14.5, wet: 0.45, play: function (v, t) {
    // Filaments take the current one by one, then the bank warms.
    for (var i = 0; i < 6; i++) {
      v.struck(t + near(0.03 + i * 0.085, 0.1), hz([84, 89, 86, 91, 93, 96][i]), GLASS, 0.075, { up: 0.004, d: 0.6, into: v.at((i % 2 ? 1 : -1) * (0.7 - i * 0.1)) });
    }
    v.pad(t, [41, 53, 57, 60, 65], { a: 0.17, swell: 1.7, peak: 0.45, stagger: 0.04, dim: 260, bright: 1700 });
  } },
  'theme.ivory': { db: -18.5, wet: 0.6, play: function (v, t) {
    [77, 81, 84, 86, 89, 91, 93].forEach(function (n, i) {
      var at = t + near(0.02 + i * 0.075, 0.2), into = v.at(spread(0.1) + (i % 2 ? 1 : -1) * (0.15 + 0.09 * i));
      v.tone(at, { f: hz(n) * near(1, 0.0015), a: 0.2 * Math.pow(0.86, i), swell: near(1.15, 0.12), peak: 0.24, into: into });
      v.tone(at, { f: hz(n) * near(1.0045, 0.0015), a: 0.12 * Math.pow(0.86, i), swell: near(1.05, 0.12), peak: 0.3, into: into });
    });
    v.air(t, { type: 'bandpass', f: [[0, 1200], [0.6, 3200], [1.4, 2000]], q: 0.7, a: 0.16, swell: 1.4, peak: 0.4 });
  } },
  'plate.open': { db: -5.3, wet: 0.32, play: function (v, t) {
    v.struck(t, near(870, 0.02), BRASS, 0.5, { up: 0.002 });
    v.tap(t, 'tick', 0.4, 1);
    // It swings and touches twice more, each less.
    v.struck(t + near(0.13, 0.08), near(880, 0.02), BRASS, 0.16, { up: 0.003, d: 0.7 });
    v.struck(t + near(0.23, 0.08), near(885, 0.02), BRASS, 0.07, { up: 0.003, d: 0.6 });
  } },
  'plate.close': { db: -6.3, wet: 0.24, play: function (v, t) {
    v.struck(t, near(760, 0.02), BRASS, 0.4, { up: 0.002, d: 0.35 });
    v.tap(t, 'tick', 0.5, 0.82);
    v.thud(t, 180, 130, 0.35, 0.07);
  } },

  /* the call bells: small, cast, each on its own note */
  'bell.enter': { db: -22.2, wet: 0.5, gap: 90, as: 'hover', slight: true, play: function (v, t, d) {
    // The clapper only grazes the lip.
    v.struck(t, hz(d.note || 81), CUP, 0.34, { up: 0.012, d: 0.6 });
  } },
  'bell.ring': { db: -17.5, wet: 0.5, gap: 700, play: function (v, t, d) {
    var f = hz(d.note || 81);
    v.tap(t, 'tick', 0.1, 1.3);
    v.struck(t, f, CUP, 0.5, { up: 0.003 });
    v.struck(t, f / 2, BELL, 0.12, { up: 0.004, d: 0.5 });
    // It swings back, and the clapper comes home on the other lip.
    v.struck(t + near(0.31, 0.04), f, CUP, 0.4, { up: 0.003, d: 1.15 });
    v.struck(t + near(0.66, 0.05), f, CUP, 0.16, { up: 0.004, d: 0.9 });
  } },
  'bell.answer': { db: -16.5, wet: 0.5, play: function (v, t, d) {
    var f = hz(d.note || 81);
    v.tap(t, 'tick', 0.3, 1.1);
    v.struck(t, f, CUP, 0.55, { up: 0.002, d: 1.2 });
    v.struck(t + near(0.09, 0.05), f * 1.5, CUP, 0.3, { up: 0.004, d: 1.1 });
  } },

  /* the clock, the door */
  'hour': { db: -15.5, wet: 0.55, play: function (v, t) {
    v.air(t, { f: 900, a: 0.35, up: 0.002, d: 0.03 });
    v.struck(t, hz(62), BELL, 0.42, { up: 0.004 });
  } },
  'live': { db: -17.4, wet: 0.55, play: function (v, t) {
    v.thud(t, 88, 56, 0.5, 0.3);
    v.pad(t, [41, 53, 60, 65, 69], { a: 0.17, swell: 2.1, peak: 0.17, stagger: 0.035, dim: 300, bright: 1700 });
    v.struck(t + 0.16, hz(72), CELESTA, 0.16, { up: 0.012, d: 1.3 });
    v.struck(t + 0.3, hz(81), CELESTA, 0.12, { up: 0.012, d: 1.3 });
  } },
  // The finger finding the edge of a button.
  'hover': { db: -18.9, wet: 0.12, gap: 90, as: 'hover', slight: true, play: function (v, t) {
    v.tap(t, 'feather', 0.9, near(1, 0.05));
  } }
};

/* ---- FULL HOUSE: the room itself --------------------------------------------
   Lamps, air, people a long way off and the clock. It loops, but each part
   on its own length, so the whole does not come round. */

/* A dozen seconds of talk with no words in it: eight people, each a throaty
   buzz through two vowels that shape and unshape it, syllable by syllable. It
   is heard only by the hall, which takes away what was left of the sense.
   Cut one person at a time, so choosing FULL HOUSE never holds a frame. */
function murmur(done) {
  var rate = 12000, n = rate * 13, buf = buffer(2, n, rate), L = buf.getChannelData(0), R = buf.getChannelData(1);
  var who = 0;
  function one() {
    var pitch = 92 + 90 * Math.random(), pan = 0.5 + 0.42 * Math.sin(who * 2.4), x = new Float32Array(n), at = Math.random() * n;
    var stop = at + n - rate, ph = 0;
    while (at < stop) {
      var len = Math.floor(rate * near(0.19, 0.5)), f = pitch * near(1, 0.12), loud = near(0.7, 0.5);
      for (var i = 0; i < len; i++) {
        ph += f * (1 - 0.12 * i / len) / rate;
        x[Math.floor(at + i) % n] += ((ph % 1) - 0.5 + 0.35 * (Math.random() - 0.5)) * loud * Math.pow(Math.sin(Math.PI * i / len), 1.5);
      }
      // a breath between phrases, a hair between syllables
      at += len + rate * (Math.random() < 0.16 ? near(0.9, 0.6) : near(0.035, 0.8));
    }
    [[near(480, 0.25), 5, 1], [near(1150, 0.2), 7, 0.4]].forEach(function (m) {
      var w = 2 * Math.PI * m[0] / rate, al = Math.sin(w) / (2 * m[1]), a0 = 1 + al;
      var x1 = 0, x2 = 0, y1 = 0, y2 = 0, c = 2 * Math.cos(w);
      for (var i = -1200; i < n; i++) {
        var v = x[(i + n) % n], y = (al * (v - x2) + c * y1 - (1 - al) * y2) / a0;
        x2 = x1;
        x1 = v;
        y2 = y1;
        y1 = y;
        if (i >= 0) { L[i] += y * m[2] * (1 - pan); R[i] += y * m[2] * pan; }
      }
    });
    if (++who < 8) setTimeout(one, 0); else done(cut.murmur = buf);
  }
  if (cut.murmur) done(cut.murmur); else one();
}
/* The regulator's escapement: eight seconds of tick and tock, no two the
   same. Looped, and started on the wall clock's own second. */
CUTS.escapement = function () {
  var b = buffer(1, RATE * 8), d = b.getChannelData(0), g = table('grains').detent;
  for (var s = 0; s < 8; s++) {
    var src = g[Math.floor(Math.random() * 3)].getChannelData(0), rate = (s % 2 ? 0.78 : 0.9) * near(1, 0.02), a = near(s % 2 ? 0.8 : 1, 0.12);
    for (var i = 0; i * rate < src.length - 2; i++) {
      var p = i * rate, k = Math.floor(p);
      d[s * RATE + i] = a * (src[k] + (src[k + 1] - src[k]) * (p - k));
    }
  }
  return b;
};

var HUM = 0.003, VENT = 0.004, MURMUR = 0.0055, CLOCK = 0.003, BREEZE = 0.0045;

function Room(house, day) {
  var c = house.ctx, me = this, t = c.currentTime;
  me.ctx = c;
  me.nodes = [];
  me.sources = [];
  function node(n, into) { me.nodes.push(n); if (into) n.connect(into); return n; }
  function gain(a, into) { var g = node(c.createGain(), into); g.gain.value = a; return g; }
  function filter(type, f, q, into) {
    var b = node(c.createBiquadFilter(), into);
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }
  me.run = function (s, into, when, offset) {
    s.connect(into);
    s.start(when || t, offset || 0);
    me.sources.push(s);
  };
  me.loop = function (buf, rate, into, when, offset) {
    var s = c.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.playbackRate.value = rate;
    me.run(s, into, when, offset);
  };
  me.out = gain(0, house.bus);
  me.far = gain(0, house.hall);     // heard only by the hall
  me.night = gain(day ? 0 : 1, me.out);
  // The lamps hum an F, not the mains' flat B, or every note struck over
  // them would sour. Two pairs beat, once in eight seconds and in eleven.
  [[87.31, 0.42], [87.43, 0.2], [174.61, 0.3], [174.7, 0.16], [261.63, 0.05], [349.23, 0.035]].forEach(function (h) {
    var o = c.createOscillator();
    o.frequency.value = h[0];
    me.run(o, gain(h[1] * HUM, me.night));
  });
  me.vents = [-0.75, 0.75].map(function (x, i) {
    var p = node(c.createStereoPanner(), me.out);
    p.pan.value = x;
    var v = filter('lowpass', 300, 0, filter('highpass', 90, 0, gain(VENT, p)));
    me.loop(table('pink'), i ? 0.93 : 1.06, v, t, i * 2);
    return v;
  });
  me.breeze = gain(0, me.out);
  me.loop(table('pink'), 0.99, filter('bandpass', 1700, 0.5, me.breeze), t, 1);
  me.crowd = gain(0, me.far);
  murmur(function (buf) {
    if (me.gone) return;
    var now = c.currentTime;
    me.loop(buf, 0.97, filter('lowpass', 1100, 0, me.crowd), now);
    me.crowd.gain.setTargetAtTime(MURMUR, now, 1);
  });
  var clock = gain(CLOCK, me.out);
  clock.connect(me.far);
  // Set by the wall clock, so the tick falls on the hand's own second.
  me.loop(table('escapement'), 1, clock, t, me.offset === undefined ? (Date.now() / 1000) % 8 : me.offset);
  me.dress(day, 0);
}
/* By day the lamps are out: the hum goes and the air has the street in it. */
Room.prototype.dress = function (day, secs) {
  var t = this.ctx.currentTime, k = Math.max(0.001, secs / 3);
  this.night.gain.setTargetAtTime(day ? 0 : 1, t, k);
  this.breeze.gain.setTargetAtTime(day ? BREEZE : BREEZE / 5, t, k);
  this.vents.forEach(function (v) { v.frequency.setTargetAtTime(day ? 620 : 300, t, k); });
};
Room.prototype.fade = function (to, secs) {
  var t = this.ctx.currentTime;
  [this.out.gain, this.far.gain].forEach(function (g) {
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(to, t + secs);
  });
};
Room.prototype.leave = function (secs) {
  var me = this, end = me.ctx.currentTime + secs + 0.02;
  if (me.gone) return;
  me.gone = true;
  me.fade(0, secs);
  me.sources.forEach(function (s, i) {
    if (!i) s.onended = function () { me.clear(); };
    s.stop(end);
  });
};
Room.prototype.clear = function () {
  this.gone = true;
  this.sources.concat(this.nodes).forEach(function (n) { n.disconnect(); });
  this.sources = [];
  this.nodes = [];
};

/* ---- the live house --------------------------------------------------------- */
var mode = asked();
var house = null, ctx = null, room = null;
var mute = !window.AudioContext || !window.StereoPannerNode;    // nothing to play it on
var standing = false;   // the hall has landed
var waking = 0, hideT = 0;
var struckAt = {};

function asked() {
  var s = root.dataset.sound;
  return s === 'off' || s === 'full' ? s : 'fx';
}
function hidden() { return document.visibilityState === 'hidden'; }
function calm() { return root.dataset.motion === 'reduced'; }
// Escape and a touch that has only landed are presses the browser does not
// count, and a context opened on one of those is refused with a warning.
function pressed() { return !navigator.userActivation || navigator.userActivation.isActive; }

function open() {
  if (house || mute) return;
  try {
    ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE });
    house = new House(ctx);
  } catch (e) {
    mute = true;        // no device, or the rate refused: a silent house, not a broken one
    if (ctx) ctx.close();
    ctx = house = null;
    return;
  }
  wake();
}
function wake() {
  if (ctx.state === 'running' || waking) { settle(); return; }
  waking = performance.now();
  function up() {
    var late = performance.now() - waking > 500;
    waking = 0;
    // The card took its time. What was struck meanwhile answers nothing now.
    if (late) house.voices.slice().forEach(function (v) { v.hush(0.02); });
    settle();
  }
  ctx.resume().then(up, function () { waking = 0; });
}
/* The room follows from the state of things, whoever changed it. */
function settle() {
  if (!house) return;
  var want = standing && mode === 'full' && !hidden();
  if (want && !room && ctx.state === 'running') {
    room = new Room(house, root.dataset.theme === 'ivory');
    room.fade(1, 2);
  } else if (!want && room) {
    room.leave(0.18);
    room = null;
  }
}
/* Everything down over `secs`, then the context with it. The levels fall on
   the audio clock, so a throttled timer can only be late to a silence. */
function strikeSet(secs) {
  clearTimeout(tollT);
  clearTimeout(hideT);
  if (!house) return;
  if (room) room.leave(secs);
  room = null;
  house.voices.slice().forEach(function (v) { v.hush(secs); });
  hideT = setTimeout(function () {
    house.voices.slice().forEach(function (v) { v.end(); });
    ctx.suspend();
  }, secs * 1000 + 30);
}

function play(name, d, x) {
  if (!house || mode === 'off' || hidden() || (!standing && name !== 'live')) return null;
  // Only a press wakes the house. Struck while it sleeps, a sound is let go:
  // kept, it would all come out at once at the next press.
  if (ctx.state !== 'running' && !waking) return null;
  var s = SOUNDS[name], now = performance.now(), as = s.as || name;
  if (s.gap && now - (struckAt[as] || -1e9) < s.gap) return null;
  struckAt[as] = now;
  return house.play(name, d, x || 0);
}

/* Where a thing stands, -1 to 1. An arch is read once and kept until the
   stage is solved again: gates are swept faster than anything else here. */
var places = new WeakMap(), solved = 0;
function restage() { solved++; }
function where(el) {
  if (!el || !el.getBoundingClientRect) return 0;
  var kept = places.get(el);
  if (kept && kept.solved === solved) return kept.x;
  var r = el.getBoundingClientRect(), x = r.width ? beside(r.left + r.width / 2) : 0;
  if (el.classList.contains('gate')) places.set(el, { x: x, solved: solved });
  return x;
}
function beside(px) { return clamp((px / window.innerWidth * 2 - 1) * 0.65, -0.65, 0.65); }

/* Each arch has its own note by its place from the left, so a pointer drawn
   along the wing plays its chord. */
var CHORD = { salon: [72, 77, 81, 84, 86], bureau: [69, 74, 77, 81, 84] };
function noteOf(el) {
  var wing = el.dataset.wing === 'bureau' ? 'bureau' : 'salon', chord = CHORD[wing];
  var all = document.querySelectorAll('.gate[data-wing="' + wing + '"]:not(.vacant)');
  var i = Math.max(0, Array.prototype.indexOf.call(all, el));
  return chord[i % chord.length] + 12 * Math.floor(i / chord.length);
}

var opened = -1e9;      // when a service was last opened from here
hear('gate', function (d) {
  if (d.beat === 'enter') play('gate.enter', { note: noteOf(d.el) }, where(d.el));
  else if (d.beat === 'press') play('gate.press', d, where(d.el));
  else if (d.beat === 'open') { play('gate.open', { to: d.el.dataset.wing }, where(d.el)); opened = performance.now(); }
  else if (d.beat === 'dark') play('gate.dark', d, where(d.el));
  else if (d.beat === 'state' && (d.state === 'open' || d.state === 'dark')) {
    // Said from the middle of writing every gate's state. Asking where the
    // arch stands there would lay the hall out once a gate; a moment later
    // costs nothing.
    setTimeout(function () { play(d.state === 'open' ? 'gate.up' : 'gate.down', d, where(d.el)); }, 0);
  }
});

var rolling = null;
hear('throw', function (d) {
  if (d.beat === 'releaf') {
    // Without motion the lever is simply over: no beat came before this one,
    // and the contact speaks for the whole throw.
    if (calm()) { play('throw.make', d, 0); return; }
    if (rolling) rolling.hush(0.1);
    rolling = play('throw.releaf', d, 0);
  } else if (d.beat === 'landed') {
    restage();
    if (rolling) rolling.hush(0.16);
    rolling = null;
    if (!calm()) play('throw.landed', d, 0);
  } else play('throw.' + d.beat, d, d.at === 'bureau' ? 0.12 : d.at === 'salon' ? -0.12 : 0);
});

var resting = null;
hear('ledger', function (d) {
  if (d.beat === 'dwell' || d.beat === 'still') {
    if (resting) resting.hush(0.06);
    resting = d.beat === 'dwell' ? play('ledger.dwell', d, where(d.el)) : null;
    return;
  }
  if (d.beat === 'chip' && d.phase === 'after') return;
  if (d.beat === 'read') resting = null;
  if (SOUNDS['ledger.' + d.beat]) play('ledger.' + d.beat, d, d.el ? where(d.el) : 0.5);
});

hear('prefs', function (d) {
  if (d.beat === 'set') play(d.same ? 'set.same' : SOUNDS['set.' + d.pref] ? 'set.' + d.pref : 'set.ui', d, where(d.el));
  else play('prefs.' + d.beat, d, 0);
});
hear('theme', function (d) {
  play(d.to === 'ivory' ? 'theme.ivory' : 'theme.onyx', d, 0);
  if (room) room.dress(d.to === 'ivory', 1.5);
});
hear('plate', function (d) { play(d.open ? 'plate.open' : 'plate.close', d, 0); });

/* The bells are tuned to one another, left to right as they hang. */
var PEAL = [69, 72, 74, 77, 81, 84];
hear('bell', function (d) {
  var all = document.querySelectorAll('#bells .bl-hang'), i = Math.max(0, Array.prototype.indexOf.call(all, d.el));
  var note = PEAL[i % PEAL.length] + 12 * Math.floor(i / PEAL.length);
  play('bell.' + d.beat, { note: note }, where(d.el));
  if (d.beat === 'answer') opened = performance.now();
});
hear('live', function (d) { if (d.how === 'landed') play('live', d, 0); });

/* The hour, a stroke at a time so that silence can fall between two. */
var tollT = 0;
hear('hour', function (d) {
  var n = d.h % 12 || 12, from = performance.now(), k = 0;
  clearTimeout(tollT);
  (function stroke() {
    if (!play('hour', d, 0) || ++k >= n) return;
    tollT = setTimeout(stroke, from + k * 1600 - performance.now());
  })();
});

/* Any button under a mouse. A gate has a voice of its own. */
document.addEventListener('pointerover', function (e) {
  if (!house || mode === 'off' || e.pointerType === 'touch' || !e.target.closest) return;
  var b = e.target.closest('button, [role=radio], .plaque a');
  if (!b || b.disabled || (e.relatedTarget && b.contains(e.relatedTarget))) return;
  play('hover', null, beside(e.clientX));
}, { passive: true });

hear('layout', restage);
window.addEventListener('resize', restage, { passive: true });

/* The reader's own press opens the house. In capture, because the entrance
   swallows the press that skips it, and on the pointer coming up as well,
   which is the half of a touch the browser counts. */
function onPress() {
  if (mode === 'off' || hidden() || !pressed()) return;
  clearTimeout(hideT);
  if (!house) open();
  else if (ctx.state !== 'running') wake();
}
['pointerdown', 'pointerup', 'keydown'].forEach(function (type) {
  window.addEventListener(type, onPress, { capture: true, passive: true });
});

window.addEventListener('atrium:soundchange', function () {
  var was = mode;
  mode = asked();
  if (mode === was) return;
  if (mode === 'off') { strikeSet(0.14); return; }
  // Another tab's Preferences can turn this one's sound on. It then waits
  // for a press here, like any other tab.
  if (pressed()) onPress();
  if (!house) return;
  settle();
  if (was === 'off') play('sound.on', null, 0);
});

/* A hidden tab is quiet within a fifth of a second, whatever was sounding,
   but for the one that the hall itself hid: a service opened from its
   arch or its bell covers it mid-chord, and the chord dies away behind the
   new tab. Coming
   back, the hall waits for the next press, as it did the first time. */
var LET_RING = 0.9;
document.addEventListener('visibilitychange', function () {
  if (hidden() && mode !== 'off') strikeSet(performance.now() - opened < 1200 ? LET_RING : 0.14);
});

window.whenLive(function () {
  standing = true;
  if (house) settle();
  if (mute || mode === 'off') return;
  // One table to an idle moment.
  var todo = ['white', 'pink', 'echo', 'grains', 'ceiling'];
  var idle = window.requestIdleCallback || function (fn) { setTimeout(fn, 200); };
  (function next() {
    if (!todo.length) return;
    idle(function () { table(todo.shift()); next(); });
  })();
});

/* For the checks only: a sound rendered with no speaker, as interleaved
   stereo at 48 kHz. 'room' is the room tone, {day: true} by day. */
window.Sound = {
  names: Object.keys(SOUNDS),
  render: function (name, d, seconds) {
    var off = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), h = new House(off);
    d = d || {};
    var ready = new Promise(function (go) {
      if (name === 'room') {
        murmur(function () { new Room(h, !!d.day).fade(1, 0.5); go(); });
      } else { h.play(name, d, d.x || 0, 0); go(); }
    });
    return ready.then(function () { return off.startRendering(); }).then(function (b) {
      var l = b.getChannelData(0), r = b.getChannelData(1), out = new Float32Array(l.length * 2);
      for (var i = 0; i < l.length; i++) { out[i * 2] = l[i]; out[i * 2 + 1] = r[i]; }
      return out;
    });
  },
  state: function () {
    return { mode: mode, context: ctx ? ctx.state : 'none', voices: house ? house.voices.length : 0, room: !!room };
  }
};
})();
