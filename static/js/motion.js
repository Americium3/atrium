/* The living house, its engine room (DESIGN.md "The living house (v8)").
   Loaded before everything else. It holds the one gate every effect waits
   behind (whenLive), the one frame loop they share, the one spring they
   move on, and the one voice the hall announces events with. It draws
   nothing itself.

   What app.js announces, as CustomEvents on window named "atrium:<name>":
     live      {how}                       the hall stands, once per load
     layout    {}                          the stage was solved again
     throw     {beat, to}                  pull, break, make, seat, releaf, landed
     gate      {beat, el, id, state}       enter, leave, press, open, close, dark, state
     ledger    {beat, el, n}               open, close, dwell, still, read, stamp, chip, drop
     prefs     {beat, pref, value}         open, close, set
     theme     {to, x, y}                  the iris opens, from the control pressed
     bell      {beat, el, id}              enter, ring, answer
     dispatch  {n}                         n lines arrived since the last poll
     reading   {key, el, gauge, pct}       a dial of the works took a new reading
     sky       {el, plate, at}             the Almanac's sky was drawn again
     hour      {h}                         the clock strikes (0 to 23)
     plate     {open}                      the key plate
   plus atrium:motionchange, which was here first. */
(function () {
'use strict';
var root = document.documentElement;

/* ---- live ---------------------------------------------------------------
   The entrance counts calm frames, times the GPU's first drawing and poses
   the hall's boxes, so nothing of ours may run before it has landed. A
   function given late runs at once: whoever loads last still hears it. */
var live = false, waiting = [];
window.whenLive = function (fn) { if (live) fn(); else waiting.push(fn); };
function goLive(how) {
  if (live) return;
  live = true;
  root.classList.add('is-live');
  var fns = waiting;
  waiting = [];
  fns.forEach(function (fn) {
    // One effect that throws takes itself out, not the ones behind it.
    try { fn(); } catch (e) { console.error(e); }
  });
  say('live', { how: how });
}

function say(name, detail) {
  window.dispatchEvent(new CustomEvent('atrium:' + name, { detail: detail || {} }));
}
function hear(name, fn) {
  window.addEventListener('atrium:' + name, function (e) { fn(e.detail || {}); });
}

/* ---- a throw ------------------------------------------------------------
   What a throw of the lever fades or re-leafs is lifted on to surfaces of
   its own as a hand comes to the switch, or with the key, and laid down
   again when all is still (.astir, atrium.css). Both draw the whole floor
   again, and the switch stands in the middle of the way from arch to arch:
   a pointer that only crosses it lifts nothing. It has to come to rest there
   (REST_MS) or to press. */
var REST_MS = 90, LAY_MS = 2600, QUIET_MS = 350;
var astirT = 0, handT = 0, atHand = false, lastMove = 0;
function layDown() {
  // Not under a moving pointer: that is the one moment a held frame shows.
  if (performance.now() - lastMove < QUIET_MS) { astirT = setTimeout(layDown, QUIET_MS); return; }
  root.classList.remove('astir');
}
function stir() {
  root.classList.add('astir');
  clearTimeout(astirT);
  if (!atHand) astirT = setTimeout(layDown, LAY_MS);
}
function settle() {
  if (performance.now() - lastMove < REST_MS) { handT = setTimeout(settle, REST_MS); return; }
  atHand = true;
  stir();
}
hear('throw', stir);
var desk = document.getElementById('signal-desk');
if (desk) {
  desk.addEventListener('pointerenter', function () {
    clearTimeout(handT);
    handT = setTimeout(settle, REST_MS);
  });
  desk.addEventListener('pointerdown', function () { clearTimeout(handT); atHand = true; stir(); });
  desk.addEventListener('pointerleave', function () {
    clearTimeout(handT);
    atHand = false;
    if (root.classList.contains('astir')) stir();
  });
  window.addEventListener('pointermove', function () { lastMove = performance.now(); }, { passive: true });
}

/* ---- the loop -----------------------------------------------------------
   One requestAnimationFrame for the house. A job is a function of (dt ms,
   now); it stays until it returns false. One that has nothing to do for a
   while returns the ms it can wait, and when they all can, no frame is asked
   for until the first is due: a 174Hz screen used to run the page 174 times
   a second for a light that is drawn thirty. Hall jobs stop behind the
   Ledger and Preferences (the scrim blurs whatever moves behind it, every
   frame); a job given a layer runs while that layer is up. */
var layers = { ledger: false, prefs: false };
function full() { return root.dataset.motion !== 'reduced'; }
function awake(layer) {
  if (!live || !full() || document.visibilityState === 'hidden') return false;
  if (layer) return layers[layer];
  return !layers.ledger && !layers.prefs;
}
var jobs = [], raf = 0, last = 0, nap = 0;
function ask() {
  clearTimeout(nap);
  nap = 0;
  raf = requestAnimationFrame(tick);
}
function tick(now) {
  raf = 0;
  var dt = last ? Math.min(50, now - last) : 16;
  last = now;
  var due = jobs, keep = [], ran = false, rest = 1000;
  jobs = [];
  for (var i = 0; i < due.length; i++) {
    var j = due[i];
    if (!awake(j.layer)) { keep.push(j); continue; }
    ran = true;
    var stay = true;
    try { stay = j.fn(dt, now); } catch (e) { stay = false; console.error(e); }
    if (stay === false) { j.on = false; continue; }
    keep.push(j);
    rest = Math.min(rest, stay > 1 ? stay : 0);
  }
  if (jobs.length) rest = 0;                      // one started by another
  jobs = keep.concat(jobs);
  if (!ran || !jobs.length) { last = 0; return; }
  if (rest > 8) nap = setTimeout(ask, rest - 4);
  else ask();
}
function wake() {
  if (raf || !jobs.length) return;
  if (!nap) last = 0;
  ask();
}
function job(fn, layer) {
  var j = { fn: fn, layer: layer || '', on: false };
  return function () {
    if (j.on || !full()) return;
    j.on = true;
    jobs.push(j);
    wake();
  };
}
document.addEventListener('visibilitychange', wake);
window.addEventListener('atrium:motionchange', wake);
hear('ledger', function (d) {
  if (d.beat === 'open') layers.ledger = true;
  else if (d.beat === 'close') layers.ledger = false;
  else return;
  wake();
});
hear('prefs', function (d) {
  if (d.beat === 'open') layers.prefs = true;
  else if (d.beat === 'close') layers.prefs = false;
  else return;
  wake();
});

/* ---- the spring ---------------------------------------------------------- */
function Spring(k, c, x) { this.k = k; this.c = c; this.x = x || 0; this.v = 0; this.to = this.x; }
Spring.prototype.step = function (dt) {
  // Fixed 4 ms steps: a stiff spring stepped by a whole late frame explodes.
  for (var left = dt; left > 0; left -= 4) {
    var h = Math.min(4, left) / 1000;
    this.v += (this.k * (this.to - this.x) - this.c * this.v) * h;
    this.x += this.v * h;
  }
  return this.x;
};
Spring.prototype.still = function (eps) {
  return Math.abs(this.v) < eps * 8 && Math.abs(this.to - this.x) < eps;
};
Spring.prototype.rest = function () { this.x = this.to; this.v = 0; };

/* ---- a swing, handed over -------------------------------------------------
   A spring written into the page frame by frame makes the browser gather the
   whole picture again in every one of them: fifteen thousand parts, for a
   curtain's half degree. So a swing is worked out ahead, to where it hangs
   still, and played by the compositor, and the page does nothing while it
   runs. A push in mid-swing works it out again from where it is by then. A
   hand going across a cloth pushes it at every move of the mouse: the first
   push is answered at once, the rest are gathered for PLAN_MS.

   o.parts   what swings: [node, the one property it swings on]
   o.state   the numbers it is made of: Springs, or any plain objects
   o.step    carries them on by dt ms
   o.still   true once they may be laid to rest, and o.rest lays them
   o.pose    the pose they are in, one value to a part */
var PLAN_MS = 50, FRAME_MS = 32, MOST_MS = 9000;
var sways = [];
function Sway(o) {
  this.o = o;
  this.due = [];
  this.from = null;                 // the state the swing that is playing set out in
  this.runs = [];
  this.at = -1e9;
  this.timer = 0;
  sways.push(this);
}
Sway.prototype.push = function (fn) {
  if (!full()) return;
  if (fn) this.due.push(fn);
  if (this.timer) return;
  var self = this, wait = this.at + PLAN_MS - performance.now();
  if (wait <= 0) this.plan();
  else this.timer = setTimeout(function () { self.plan(); }, wait);
};
/* Brings the numbers to where the swing is by now. */
Sway.prototype.now = function () {
  var o = this.o, on = this.runs[0];
  if (!this.from) return;
  this.from.forEach(function (was, i) { Object.assign(o.state[i], was); });
  for (var left = Math.min(MOST_MS, on ? on.currentTime || 0 : 0); left > 0; left -= FRAME_MS) o.step(Math.min(FRAME_MS, left));
};
Sway.prototype.plan = function () {
  var o = this.o, self = this, old = this.runs, ms = 0, still = false;
  clearTimeout(this.timer);
  this.timer = 0;
  this.at = performance.now();
  this.now();
  this.due.forEach(function (fn) { fn(); });
  this.due = [];
  this.from = o.state.map(function (s) { return Object.assign({}, s); });
  var poses = o.parts.map(function () { return []; });
  for (; !still && ms < MOST_MS; ms += FRAME_MS) {
    if (ms) o.step(FRAME_MS);
    still = ms && o.still();
    if (still) o.rest();
    o.pose().forEach(function (v, i) { poses[i].push(v); });
  }
  this.runs = [];
  o.parts.forEach(function (p, i) {
    // What never leaves its rest is not given a swing to run.
    if (poses[i].every(function (v) { return v === poses[i][0]; })) return;
    var f = {};
    f[p[1]] = poses[i];
    var a = play(p[0], f, { duration: ms - FRAME_MS });
    if (!a) return;
    self.runs.push(a);
    if (!awake()) a.pause();
  });
  old.forEach(function (a) { a.onfinish = null; a.cancel(); });
  if (this.runs.length) this.runs[0].onfinish = function () { self.stop(); };
  else this.stop();
};
Sway.prototype.stop = function () {
  clearTimeout(this.timer);
  this.timer = 0;
  this.due = [];
  this.from = null;
  this.runs.forEach(function (a) { a.onfinish = null; a.cancel(); });
  this.runs = [];
  this.o.rest();
};
Sway.prototype.drop = function () {
  this.stop();
  sways.splice(sways.indexOf(this), 1);
};
/* Behind a layer a swing waits where it is. */
function holdSways() {
  var on = awake();
  sways.forEach(function (s) { s.runs.forEach(function (a) { if (on) a.play(); else a.pause(); }); });
}
['ledger', 'prefs'].forEach(function (n) { hear(n, holdSways); });
document.addEventListener('visibilitychange', holdSways);

/* ---- one-shot animations ------------------------------------------------
   WAAPI, so the compositor runs them. Returns null when motion is reduced,
   and every caller's resting style is the finished pose. */
function play(node, frames, opts) {
  if (!node || !node.animate || !full()) return null;
  return node.animate(frames, opts);
}
/* A damped swing as keyframes, for a part with nothing to follow: it leaves
   `from` and rings down to 0 in `n` half swings. */
function ring(prop, unit, from, n) {
  var out = [{ offset: 0 }];
  out[0][prop] = from + unit;
  for (var i = 1; i <= n; i++) {
    var f = { offset: i / (n + 1), easing: 'cubic-bezier(.37,0,.63,1)' };
    f[prop] = (from * (i % 2 ? -1 : 1) * Math.pow(0.52, i)).toFixed(3) + unit;
    out.push(f);
  }
  out[0].easing = 'cubic-bezier(.37,0,.63,1)';
  var end = { offset: 1 };
  end[prop] = '0' + unit;
  out.push(end);
  return out;
}

window.addEventListener('atrium:motionchange', function () {
  if (full()) return;
  sways.forEach(function (s) { s.stop(); });
  document.querySelectorAll('.fx').forEach(function (n) {
    n.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
  });
});

window.Motion = {
  goLive: goLive, say: say, hear: hear, full: full, awake: awake, job: job,
  Spring: Spring, Sway: Sway, play: play, ring: ring,
  fine: matchMedia('(hover: hover) and (pointer: fine)').matches
};
})();
