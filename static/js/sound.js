/* The living house (DESIGN.md v8): sound.
   foley.js makes the sounds, in a worker, out of what the hall is made of.
   This file is the house they are heard in: a shelf of takes made ahead of
   time, one small hall, one ceiling, and who may be heard when. There are no
   sound files, and no take is played twice while a fresh one can be had. The
   house hears what happened from the events in motion.js and reads data-sound
   (off, fx, full); it never reaches into another module, and the hall works
   without it.

   Nobody writes a level by ear here: each take leaves foley.js at the
   loudness its kind of sound has there. */
(function () {
'use strict';
var root = document.documentElement;
var hear = window.Motion.hear;
var RATE = 48000;       // what foley.js writes at
var VOICES = 24;        // struck at once, over the whole house
var FOLEY = (document.currentScript ? document.currentScript.src : '/static/js/sound.js').replace(/sound\.js/, 'foley.js');

function near(x, by) { return x * (1 + (Math.random() * 2 - 1) * by); }
function level(db) { return Math.pow(10, db / 20); }
function spread(by) { return (Math.random() * 2 - 1) * by; }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

/* ---- the shelf --------------------------------------------------------------
   The worker makes one take at a time while the page does something else, and
   the page only copies it into a buffer. What is played is taken off the shelf
   and a fresh one ordered. An id is a sound's name, with @n where there are
   several of the thing: the third bell, the tock. */
var shelf = {};         // id: takes not yet heard
var lent = {};          // id: the one heard last, until a fresh one is in
var waits = {};         // id: who asked for it before it was there
var errand = null;      // the id the worker is on
var urgent = [];
var worker = null;
var broken = false;     // no worker to be had: a silent house, not a broken one
var STOCK = ['near', 'echo', 'gate.enter', 'hover', 'gate.press', 'gate.open', 'gate.close', 'throw.pull', 'throw.break', 'throw.make', 'throw.releaf',
  'throw.landed', 'throw.seat', 'ledger.open', 'ledger.close', 'prefs.open', 'prefs.close', 'bell.enter', 'ledger.dwell', 'ledger.read',
  'card.tick@0', 'card.tick@1', 'ledger.stamp', 'ledger.chip', 'set.same', 'set.theme', 'set.sound', 'set.motion', 'set.lang', 'set.ui', 'theme.ivory',
  'theme.onyx', 'plate.open', 'plate.close', 'bell.answer', 'bell.ring', 'gate.dark', 'gate.up', 'gate.down', 'ledger.drop', 'sound.on', 'hour'];
var MORE = { 'card.tick': 6, 'gate.enter': 3, 'hover': 3, 'room.tick': 3 };    // wanted in quick succession
var BELLS = 6;          // as many as foley.js has cast

function has(id) { return (shelf[id] || []).length; }
function order(id) {
  if (broken || errand === id || urgent.indexOf(id) >= 0) return;
  urgent.push(id);
  next();
}
function next() {
  if (errand || broken) return;
  var id = urgent.shift() || short();
  if (!id) return;
  if (!worker) {
    try { worker = new Worker(FOLEY); } catch (e) { broken = true; return; }
    worker.onmessage = function (e) { arrive(e.data.id, e.data.chs, e.data.rate); };
    worker.onerror = function (e) { e.preventDefault(); broken = true; };
  }
  errand = id;
  worker.postMessage(id);
}
/* The first thing the shelf is short of. */
function short() {
  if (mode === 'off') return null;
  var list = STOCK, bells = Math.min(BELLS, document.querySelectorAll('#bells .bl-hang').length);
  if (mode === 'full') list = list.concat(ROOM);
  for (var i = 0; i < list.length; i++) {
    var n = list[i], many = /^bell/.test(n) ? bells : 0;
    for (var k = 0; k < (many || 1); k++) {
      if (/^bell/.test(n) && !many) break;
      var id = many ? n + '@' + k : n;
      if (has(id) < (MORE[n.split('@')[0]] || 1)) return id;
    }
  }
  return null;
}
function arrive(id, chs, rate) {
  errand = null;
  if (chs) {
    var b = new AudioBuffer({ numberOfChannels: chs.length, length: chs[0].length, sampleRate: rate });
    chs.forEach(function (x, i) { b.copyToChannel(x, i); });
    (shelf[id] = shelf[id] || []).push(b);
    delete lent[id];
    var who = waits[id] || [];
    delete waits[id];
    who.forEach(function (fn) { fn(); });
  }
  restock();
}
var idle = window.requestIdleCallback || function (fn) { setTimeout(fn, 60); };
var stocking = false;
function restock() {
  if (urgent.length) { next(); return; }
  if (stocking || !standing) return;
  stocking = true;
  // A page that is never idle (a render running beside it) still gets its
  // sounds: all this does here is copy one take into a buffer.
  idle(function () { stocking = false; next(); }, { timeout: 300 });
}
/* A take to play, or null and `then` once there is one. */
function take(id, then) {
  var b = has(id) ? shelf[id].shift() : lent[id];
  if (b) {
    lent[id] = b;
    restock();
    return b;
  }
  if (then) {
    (waits[id] = waits[id] || []).push(then);
    order(id);
  }
  return null;
}
function clearShelf() {
  if (worker) worker.terminate();
  worker = errand = null;
  urgent = [];
  shelf = {};
  lent = {};
  waits = {};
}

/* The last thing before the speaker. Straight to half scale, then it leans
   over and never passes 0.84, so however many sounds pile up nothing clips. */
function ceilingCurve() {
  var c = new Float32Array(4097);
  for (var i = 0; i < c.length; i++) {
    var x = i / 2048 - 1, m = Math.abs(x);
    c[i] = m < 0.5 ? x : (x < 0 ? -1 : 1) * (0.5 + 0.4 * Math.tanh((m - 0.5) / 0.4));
  }
  return c;
}

/* ---- the house: a bus, a hall, a gentle hand on the level ------------------
   Built the same over a live context and an offline one, so what the check
   renders is what the reader hears. */
function House(ctx) {
  this.ctx = ctx;
  this.voices = [];
  var bus = this.bus = ctx.createGain();
  // What stands in the room hears its near walls; what rings up in the vault
  // hears the whole hall. With nothing sent to it a convolver rests.
  var near = this.near = echo('near'), hall = this.hall = echo('echo');
  function echo(id) {
    var v = ctx.createConvolver();
    v.normalize = false;
    // Pressed before the echo is made, the first sound is heard without it.
    (function hang() { if (has(id)) v.buffer = shelf[id][0]; else { (waits[id] = waits[id] || []).push(hang); order(id); } })();
    return v;
  }
  // Below 28 Hz there is nothing to hear, only a cone being pushed.
  var floor = ctx.createBiquadFilter();
  floor.type = 'highpass';
  floor.frequency.value = 28;
  var hand = ctx.createDynamicsCompressor();
  // One sound passes under it untouched; only a pile of them is held.
  hand.threshold.value = -12;
  hand.knee.value = 12;
  hand.ratio.value = 5;
  hand.attack.value = 0.006;
  hand.release.value = 0.2;
  var ceiling = ctx.createWaveShaper();
  ceiling.curve = ceilingCurve();
  this.out = ctx.createGain();
  bus.connect(floor);
  near.connect(floor);
  hall.connect(floor);
  floor.connect(hand);
  hand.connect(ceiling);
  ceiling.connect(this.out);
  this.out.connect(ctx.destination);
}
var LATE = 120;         // ms a sound may wait for its take before the moment has gone
House.prototype.play = function (name, d, x, t) {
  var s = SOUNDS[name], me = this;
  if (!s) return null;
  var id = typeof s.of === 'function' ? s.of(d || {}) : s.of || name;
  var asked = performance.now(), held = null, stub = { hushed: false, hush: function () { stub.hushed = true; if (held) held.hush(0.05); } };
  var b = take(id, function () {
    if (!stub.hushed && t === undefined && performance.now() - asked < LATE && me.ctx.state !== 'closed') held = me.play(name, d, x, t);
  });
  if (!b) return stub;
  // A voice already on its way out keeps its place until it has gone, but it
  // does not count against the next one.
  var sounding = this.voices.filter(function (v) { return !v.hushed; });
  if (sounding.length >= VOICES) {
    // A hover gives way; anything else takes the oldest one's place.
    if (s.slight) return null;
    sounding[0].hush(0.03);
  }
  var v = new Voice(this, x || 0, level(s.db || 0) * near(1, 0.12), s.wet, s.far), at = t === undefined ? this.ctx.currentTime + 0.003 : t;
  v.lay(b, at, 1, near(1, s.bend === undefined ? 0.012 : s.bend));
  if (s.also) s.also(v, at, d || {});
  return v;
};

/* ---- a voice: one thing that made a sound, and where it stands ------------- */
function Voice(house, x, gain, wet, far) {
  var c = this.ctx = house.ctx;
  this.house = house;
  this.x = x;
  this.left = 0;        // sources still to finish
  this.sources = [];
  this.nodes = [];
  this.out = c.createGain();
  this.out.gain.value = gain;
  this.send = c.createGain();
  this.send.gain.value = wet;
  this.out.connect(house.bus);
  this.out.connect(this.send);
  this.send.connect(far ? house.hall : house.near);
  house.voices.push(this);
}
Voice.prototype.lay = function (buf, t, a, rate, dx) {
  var v = this, c = v.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
  s.buffer = buf;
  s.playbackRate.value = rate;
  g.gain.value = a;
  p.pan.value = clamp(v.x + (dx || 0), -0.9, 0.9);
  s.connect(g);
  g.connect(p);
  p.connect(v.out);
  v.left++;
  v.sources.push(s);
  v.nodes.push(g, p);
  s.onended = function () {
    s.disconnect();
    if (!--v.left) v.end();
  };
  s.start(t);
};
Voice.prototype.end = function () {
  this.sources.concat(this.nodes, this.out, this.send).forEach(function (n) { n.disconnect(); });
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

/* ---- the sounds ------------------------------------------------------------
   Each is a take of the same name in foley.js, where the thing that makes it
   is written down. wet is how much of it the walls hear: what a hand holds is
   close to the ear, what hangs on a wall is not. far has the whole hall behind
   it and not only the near walls. gap is the least number of
   ms between two, `as` whom it shares that with, and slight gives way to
   anything else. */
function bell(kind) { return function (d) { return 'bell.' + kind + '@' + (d.i || 0) % BELLS; }; }
var SOUNDS = {
  /* the arches */
  'gate.enter': { wet: 0.2, gap: 90, as: 'hover', slight: true },
  'gate.press': { wet: 0.17 },
  'gate.open': { wet: 0.22 },
  'gate.close': { wet: 0.22 },
  'gate.dark': { wet: 0.2 },
  'gate.up': { wet: 0.2, gap: 140, as: 'state' },
  'gate.down': { wet: 0.2, gap: 140, as: 'state' },
  /* the lever */
  'throw.pull': { wet: 0.17 },
  'throw.break': { wet: 0.18 },
  'throw.make': { wet: 0.22 },
  'throw.seat': { wet: 0.18 },
  // Cut short by the landing: the hall knows how long the arches take, this does not.
  'throw.releaf': { wet: 0.25 },
  'throw.landed': { wet: 0.24 },
  /* the Ledger */
  'ledger.open': { wet: 0.18 },
  'ledger.close': { wet: 0.17 },
  'ledger.drop': { wet: 0.18, gap: 70 },
  'ledger.dwell': { wet: 0.15, slight: true },
  'ledger.read': { wet: 0.18, gap: 60 },
  'ledger.stamp': { wet: 0.17, also: function (v, t, d) {
    // A card answers 60 ms after its turn in the column. A long column runs
    // faster than ticks can be told apart, so past 60 a second some are let go.
    var step = d.step || 40, n = d.n || 1, gap = Math.max(step, 16), k = Math.ceil(n * step / gap), sharp = shelf['card.tick@0'] || [], dull = shelf['card.tick@1'] || [];
    // The first few flick; the rest are further off and only pat.
    for (var i = 0; i < k; i++) {
      var set = i < 2 || Math.random() < 0.5 * Math.exp(-i / 4) ? sharp : dull;
      if (set.length) v.lay(set[Math.floor(Math.random() * set.length)], t + 0.06 + near(i, 0.02) * gap / 1000 + 0.004 * Math.random(),
        (0.16 + 0.36 * Math.exp(-i / 5)) * Math.exp(spread(1)), near(1, 0.12), spread(0.22));
    }
    sharp.splice(0, 1);
    dull.splice(0, 2);
    restock();
  } },
  'ledger.chip': { wet: 0.15 },
  /* Preferences and the key plate */
  'prefs.open': { wet: 0.17 },
  'prefs.close': { wet: 0.18 },
  'set.theme': { wet: 0.15 },
  'set.motion': { wet: 0.15 },
  'set.sound': { wet: 0.15 },
  'set.lang': { wet: 0.16 },
  'set.ui': { wet: 0.15 },
  'set.same': { wet: 0.15 },
  'sound.on': { wet: 0.22 },
  'theme.onyx': { wet: 0.22 },
  'theme.ivory': { wet: 0.22 },
  'plate.open': { wet: 0.18 },
  'plate.close': { wet: 0.17 },
  /* the call bells: each hangs in its place and has its own voice */
  'bell.enter': { of: bell('enter'), wet: 0.22, far: true, bend: 0, gap: 90, as: 'hover', slight: true },
  'bell.ring': { of: bell('ring'), wet: 0.25, far: true, bend: 0, gap: 700 },
  'bell.answer': { of: bell('answer'), wet: 0.25, far: true, bend: 0 },
  /* the clock, the door, the finger */
  'hour': { wet: 0.3, far: true, bend: 0 },
  'live': { wet: 0.28, far: true },
  'hover': { wet: 0.12, gap: 90, as: 'hover', slight: true }
};

/* ---- FULL HOUSE: the room itself --------------------------------------------
   Air, the lamps by night, the regulator, and now and then something two rooms
   off. The air and the hum run round, each on its own length; the ticks and
   what is far away are struck one at a time, so nothing comes round that an
   ear could wait for. */
var ROOM = ['room.tick@0', 'room.tick@1', 'room.air@0', 'room.air@1', 'room.hum', 'room.far@0', 'room.far@1'];

function Room(house, day) {
  var c = house.ctx, me = this;
  me.ctx = c;
  me.nodes = [];
  me.sources = [];
  function node(n, into) { me.nodes.push(n); if (into) n.connect(into); return n; }
  function gain(a, into) { var g = node(c.createGain(), into); g.gain.value = a; return g; }
  me.out = gain(0, house.bus);
  me.far = gain(0, house.hall);     // heard only by the hall
  me.night = gain(day ? 0 : 1, me.out);
  me.day = gain(day ? 1 : 0, me.out);
  me.clock = gain(1, me.out);
  me.near = gain(0, house.near);
  me.clock.connect(gain(0.2, me.near));
  function loop(id, rate, x, into, offset) {
    var b = (shelf[id] || [])[0];
    if (!b) {
      (waits[id] = waits[id] || []).push(function () { if (!me.gone) loop(id, rate, x, into, offset); });
      order(id);
      return;
    }
    var s = c.createBufferSource(), p = node(c.createStereoPanner(), into);
    p.pan.value = x;
    s.buffer = b;
    s.loop = true;
    s.playbackRate.value = rate;
    s.connect(p);
    s.start(c.currentTime, offset);
    me.sources.push(s);
  }
  [-0.8, 0.8].forEach(function (x, i) {
    loop('room.air@0', i ? 0.93 : 1.05, x, me.night, i * 4);
    loop('room.air@1', i ? 0.95 : 1.04, x, me.day, i * 5);
  });
  loop('room.hum', 1, 0.15, me.night, 0);
}
/* One tick, or one tock, on the wall clock's own second. */
Room.prototype.tick = function (at, tock) {
  this.once('room.tick@' + (tock ? 1 : 0), this.clock, at, near(1, 0.18));
};
Room.prototype.once = function (id, into, at, a) {
  var set = shelf[id] || [], me = this, c = me.ctx;
  if (!set.length) { order(id); return; }
  var s = c.createBufferSource(), g = c.createGain();
  s.buffer = set.length > 1 ? set.shift() : set[0];
  s.playbackRate.value = near(1, 0.012);
  g.gain.value = a;
  s.connect(g);
  g.connect(into);
  s.onended = function () { s.disconnect(); g.disconnect(); };
  s.start(at);
  restock();
};
/* The clock is wound a second at a time. */
Room.prototype.wind = function () {
  var me = this, away = near(30, 0.6);
  (function second() {
    if (me.gone) return;
    var now = Date.now(), left = 1000 - now % 1000;
    me.tick(me.ctx.currentTime + left / 1000, Math.round((now + left) / 1000) % 2);
    if (--away < 0) {
      away = near(55, 0.6);
      me.once('room.far@' + (Math.random() < 0.5 ? 0 : 1), me.far, me.ctx.currentTime + Math.random(), near(1, 0.4));
    }
    me.beat = setTimeout(second, left + 500);
  })();
};
/* By day the lamps are out: the hum goes and the air has the street in it. */
Room.prototype.dress = function (day, secs) {
  var t = this.ctx.currentTime, k = Math.max(0.001, secs / 3);
  this.night.gain.setTargetAtTime(day ? 0 : 1, t, k);
  this.day.gain.setTargetAtTime(day ? 1 : 0, t, k);
};
Room.prototype.fade = function (to, secs) {
  var t = this.ctx.currentTime;
  [this.out.gain, this.near.gain, this.far.gain].forEach(function (g) {
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(to, t + secs);
  });
};
Room.prototype.leave = function (secs) {
  var me = this, end = me.ctx.currentTime + secs + 0.02;
  if (me.gone) return;
  me.gone = true;
  clearTimeout(me.beat);
  me.fade(0, secs);
  me.sources.forEach(function (s) { s.stop(end); });
  setTimeout(function () { me.clear(); }, secs * 1000 + 60);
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
var mute = !window.AudioContext || !window.StereoPannerNode || !window.Worker;    // nothing to play it on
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
    if (!standing) order('live');       // the doors are about to open, and once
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
    room.wind();
    restock();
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
    if (mode === 'off') clearShelf();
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

/* Where a thing stands, -1 to 1. An arch or a bell is read once and kept until
   the stage is solved again: they are swept faster than anything else here,
   and the read comes in the middle of a hover, where it has the whole hall
   laid out a second time in that frame. Nobody asks in a silent house. */
var places = new WeakMap(), solved = 0;
function restage() { solved++; }
function where(el) {
  if (!house || mode === 'off' || !el || !el.getBoundingClientRect) return 0;
  var kept = places.get(el);
  if (kept && kept.solved === solved) return kept.x;
  var r = el.getBoundingClientRect(), x = r.width ? beside(r.left + r.width / 2) : 0;
  if (el.classList.contains('gate') || el.classList.contains('bl-hang')) places.set(el, { x: x, solved: solved });
  return x;
}
function beside(px) { return clamp((px / window.innerWidth * 2 - 1) * 0.65, -0.65, 0.65); }

var opened = -1e9;      // when a service was last opened from here
hear('gate', function (d) {
  if (d.beat === 'enter') play('gate.enter', d, where(d.el));
  else if (d.beat === 'press') play('gate.press', d, where(d.el));
  else if (d.beat === 'open') { play('gate.open', { to: d.el.dataset.wing }, where(d.el)); opened = performance.now(); }
  else if (d.beat === 'close') play('gate.close', d, where(d.el));
  else if (d.beat === 'dark') play('gate.dark', d, where(d.el));
  else if (d.beat === 'state' && (d.state === 'open' || d.state === 'dark')) {
    // Said from the middle of writing every gate's state. Asking where the
    // arch stands there would lay the hall out once a gate; a moment later
    // costs nothing.
    setTimeout(function () { play(d.state === 'open' ? 'gate.up' : 'gate.down', d, where(d.el)); }, 0);
  }
});

var rolling = null, pulled = null;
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
  } else {
    // The hinge creaks while the jaws still hold; out of them the arm is free.
    if (pulled) pulled.hush(0.07);
    pulled = null;
    var v = play('throw.' + d.beat, d, d.at === 'bureau' ? 0.12 : d.at === 'salon' ? -0.12 : 0);
    if (d.beat === 'pull') pulled = v;
  }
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

/* The bells go from the largest to the smallest, left to right as they hang. */
hear('bell', function (d) {
  var all = document.querySelectorAll('#bells .bl-hang'), i = Math.max(0, Array.prototype.indexOf.call(all, d.el));
  play('bell.' + d.beat, { i: i }, where(d.el));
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
  restock();
  if (!house) return;
  settle();
  if (was === 'off') play('sound.on', null, 0);
});

/* A hidden tab is quiet within a fifth of a second, whatever was sounding,
   but for the one that the hall itself hid: a service opened from its
   arch or its bell covers it in the middle, and the rest is heard behind
   the new tab. Coming back, the hall waits for the next press, as it did the first time. */
var LET_RING = 0.9;
document.addEventListener('visibilitychange', function () {
  if (hidden() && mode !== 'off') strikeSet(performance.now() - opened < 1200 ? LET_RING : 0.14);
});

window.whenLive(function () {
  standing = true;
  if (house) settle();
  if (!mute) restock();
});

/* For the checks only: a sound rendered with no speaker, as interleaved
   stereo at 48 kHz. 'room' is the room tone, {day: true} by day. */
window.Sound = {
  names: Object.keys(SOUNDS),
  render: function (name, d, seconds) {
    d = d || {};
    var s = SOUNDS[name], ids = ['near', 'echo'];
    if (name === 'room') ids = ids.concat(ROOM);
    else ids.push(typeof s.of === 'function' ? s.of(d) : name);
    if (name === 'ledger.stamp') ids.push('card.tick@0', 'card.tick@1');
    return Promise.all(ids.map(function (id) {
      return new Promise(function (go) {
        (function ask() {
          if (has(id) >= (/^card/.test(id) ? 4 : 1)) { go(); return; }
          (waits[id] = waits[id] || []).push(ask);
          order(id);
        })();
      });
    })).then(function () {
      var off = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), h = new House(off);
      if (name === 'room') {
        var r = new Room(h, !!d.day);
        r.fade(1, 0.5);
        for (var i = 0; i < seconds - 1; i++) r.tick(i + 0.4, i % 2);
        r.once('room.far@0', r.far, seconds * 0.3, 1);
        r.once('room.far@1', r.far, seconds * 0.6, 1);
      } else h.play(name, d, d.x || 0, 0);
      return off.startRendering();
    }).then(function (b) {
      var l = b.getChannelData(0), r = b.getChannelData(1), out = new Float32Array(l.length * 2);
      for (var i = 0; i < l.length; i++) { out[i * 2] = l[i]; out[i * 2 + 1] = r[i]; }
      return out;
    });
  },
  state: function () {
    var takes = 0, bytes = 0;
    [shelf, { lent: Object.keys(lent).map(function (k) { return lent[k]; }) }].forEach(function (o) {
      Object.keys(o).forEach(function (k) { o[k].forEach(function (b) { takes++; bytes += b.length * b.numberOfChannels * 4; }); });
    });
    return { mode: mode, context: ctx ? ctx.state : 'none', voices: house ? house.voices.filter(function (v) { return !v.hushed; }).length : 0, room: !!room, takes: takes, bytes: bytes, broken: broken };
  }
};
})();
