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
     tier      {tier}                      the machine asked for less (below)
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
var jobs = [], raf = 0, last = 0, nap = 0, asked = 0;
function ask() {
  clearTimeout(nap);
  nap = 0;
  asked = performance.now();
  raf = requestAnimationFrame(tick);
}
function tick(now) {
  raf = 0;
  var dt = last ? Math.min(50, now - last) : 16;
  if (last) weigh(performance.now() - asked);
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

/* ---- what the machine can carry ------------------------------------------
   Judged by how long a frame that is asked for takes to come.
   Tier 0 is everything, 1 a coarser canvas with less dust, 2 no canvas. It
   only ever goes down, after two seconds of late frames in a row's average,
   and ?fx=0..2 holds it (?fx=0 is also how a machine with no GPU, or a
   headless check, is made to draw the canvas). */
var held = new URLSearchParams(location.search).get('fx');
var tier = /^[012]$/.test(held || '') ? +held : 0;
var mean = 16, late = 0;
function weigh(gap) {
  if (held !== null || gap > 250) return;         // a tab coming back, not a slow frame
  mean += (gap - mean) * 0.05;
  late = mean > 26 ? late + gap : 0;
  if (late > 2000 && tier < 2) {
    tier++;
    late = 0;
    mean = 16;
    say('tier', { tier: tier });
  }
}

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
  document.querySelectorAll('.fx').forEach(function (n) {
    n.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
  });
});

window.Motion = {
  goLive: goLive, say: say, hear: hear, full: full, awake: awake, job: job,
  Spring: Spring, play: play, ring: ring,
  fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
  tier: function () { return tier; },
  held: held !== null
};
})();
