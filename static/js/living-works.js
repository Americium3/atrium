/* The living house (DESIGN.md v8): the clock and the house-lights board.
   What answers here: the arc and the embers of a throw, the marble's flash
   and its polish, the board's recoil, the meter's needle and the pilots;
   and on the clock the light going round the bezel, the two sapphires, the
   crystal and the strike. The throw itself, and the blades following the
   hand, are app.js's. */
(function () {
'use strict';
var M = window.Motion, D = window.Desk, root = document.documentElement;
var desk = document.getElementById('signal-desk'), assembly = desk && desk.querySelector('.assembly');
var niche = null, hands = null;   // clock.js builds them once the page is parsed
if (!M) return;

function night() { return root.dataset.theme === 'onyx'; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function put(cls, parent, before) {
  var e = document.createElement('div');
  e.className = cls + ' fx';
  e.setAttribute('aria-hidden', 'true');
  parent.insertBefore(e, before || null);
  return e;
}

/* ---- what never stops ----------------------------------------------------
   The slow loops: the bezel's light, the sapphires' twinkle, the needle's
   tremble. WAAPI does not know the Ledger is up, so they are held by hand. */
var loops = [];
function loop(node, frames, opts) {
  opts.iterations = Infinity;
  var a = M.play(node, frames, opts);
  if (a) loops.push(a);
}
function air() {
  var on = M.awake();
  loops.forEach(function (a) { if (on) a.play(); else a.pause(); });
}
M.hear('ledger', function (d) { if (d.beat === 'open' || d.beat === 'close') air(); });
M.hear('prefs', function (d) { if (d.beat === 'open' || d.beat === 'close') air(); });
document.addEventListener('visibilitychange', air);

/* ========================================================================
   The board
   ======================================================================== */
/* The marble: a sheet cut to the stone that shows, laid between the board
   and its plates, so nothing on it ever crosses a word. A band of polish
   slides over it against the pointer, and each pair of jaws throws its
   flash on it. */
var marble = null, polish = null, flash = {};
function layMarble() {
  marble = put('lw-marble', assembly, assembly.querySelector('.l-label'));
  marble.style.clipPath = 'path(evenodd, "' + D.marble() + '")';
  polish = put('lw-polish', marble);
  ['salon', 'bureau'].forEach(function (side) { flash[side] = put('lw-flash lw-flash-' + side, marble); });
}

/* The air round the board: one small canvas, a good deal larger than the
   board so an ember can leave it, drawn in board units. It is cleared and
   hidden the moment nothing is flying. */
var AIR = { x: -110, y: -96, w: 680, h: 404 };
var cv = null, g = null, scale = 1, plates = [];
function sizeAir() {
  var box = assembly.getBoundingClientRect();
  scale = Math.max(0.5, box.width / D.BOX_W * Math.min(window.devicePixelRatio || 1, 1.5));
  var w = Math.round(AIR.w * scale), h = Math.round(AIR.h * scale);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  // An ember falls behind the two name plates, never across the lettering.
  plates = Array.prototype.map.call(assembly.querySelectorAll('.l-label'), function (l) {
    return [l.offsetLeft - l.offsetWidth / 2, l.offsetTop, l.offsetWidth, l.offsetHeight];
  });
}
function hangAir() {
  cv = document.createElement('canvas');
  cv.className = 'lw-air fx';
  cv.setAttribute('aria-hidden', 'true');
  assembly.appendChild(cv);
  g = cv.getContext('2d');
  sizeAir();
}
function glowOf(rgb) {
  var c = document.createElement('canvas'), x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  c.width = c.height = 64;
  gr.addColorStop(0, 'rgba(' + rgb + ',1)');
  gr.addColorStop(0.3, 'rgba(' + rgb + ',.42)');
  gr.addColorStop(1, 'rgba(' + rgb + ',0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return c;
}
var GLOW = null, BLUE = null, DUST = null;

/* Embers are thrown in the board's own space (x across, y up, z out of the
   slab, in its units) and seen through its camera, so they pass in front of
   the slab, strike the plinth's top or the wool before it, jump once and
   die there. Hot copper: white, straw, orange, then the red it goes out at. */
var HOT = ['#fff6dc', '#ffdf9a', '#ffb457', '#f2812f', '#c9501b', '#7e2a0d'];
var PALE = ['#ffffff', '#fff3d2', '#f0c27a', '#d08a45', '#a9632f', '#8a4f2a'];
var G = 900, embers = [], puffs = [], arcs = [];
function burst(side, n, force) {
  var s = side === 'bureau' ? 1 : -1;
  for (var i = 0; i < n; i++) {
    var m = D.mouth(side, i % 2 === 0), a = rnd(-0.35, 1) * Math.PI / 2, sp = rnd(90, 330) * force;
    embers.push({
      x: m[0], y: m[1], z: m[2] + 4,
      // the blade lands outward, so most of it goes on that way
      vx: s * Math.cos(a) * sp * (Math.random() < 0.3 ? -0.8 : 1), vy: Math.sin(a) * sp + rnd(20, 110) * force, vz: rnd(-10, 150) * force,
      t: 0, life: rnd(0.55, 1.35), w: rnd(0.8, 1.9), hit: false, px: 0, py: 0
    });
  }
}
function puff(side) {
  for (var i = 0; i < 16; i++) {
    var m = D.mouth(side, i % 2 === 0);
    puffs.push({ x: m[0] + rnd(-14, 14), y: m[1] + rnd(-8, 8), z: m[2], vx: rnd(-46, 46), vy: rnd(-4, 40), t: 0, life: rnd(0.7, 1.5), r: rnd(12, 26) });
  }
}
/* The arc holds between a jaw and the blade that left it, on both poles, as
   long as the gap is short enough to jump; then it snaps, and its two ends
   shrink back to the copper. */
var REACH = 66;
function strikeArc(side) {
  arcs = [true, false].map(function (up) {
    return { side: side, up: up, t: 0, snap: 0, next: 0, pts: [] };
  });
}
function bolt(a, p, q, len) {
  var n = 9, nx = -(q[1] - p[1]) / (len || 1), ny = (q[0] - p[0]) / (len || 1);
  a.pts = [];
  for (var i = 0; i <= n; i++) {
    var u = i / n, free = Math.sin(u * Math.PI), j = (Math.random() - 0.5) * (4 + len * 0.26) * free;
    // hot air carries the middle of it up
    a.pts.push([p[0] + (q[0] - p[0]) * u + nx * j, p[1] + (q[1] - p[1]) * u + ny * j - len * 0.2 * free]);
  }
}
function stroke(pts, from, to, w, colour, alpha) {
  g.globalAlpha = alpha;
  g.strokeStyle = colour;
  g.lineWidth = w;
  g.beginPath();
  for (var i = from; i <= to; i++) { if (i === from) g.moveTo(pts[i][0], pts[i][1]); else g.lineTo(pts[i][0], pts[i][1]); }
  g.stroke();
}
function drawArc(a, dt, dark) {
  var p = D.proj(D.mouth(a.side, a.up)), q = D.proj(D.blade(D.now(), a.up, 93));
  var len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  a.t += dt;
  a.next -= dt;
  if (!a.snap && (len > REACH || a.t > 0.9)) a.snap = 0.001;
  if (a.snap) a.snap += dt;
  if (a.snap > 0.13) return false;
  if (a.next <= 0 && !a.snap) { a.next = 0.03; bolt(a, p, q, len); }
  if (!a.pts.length) return true;
  // the bolt was drawn for the gap a moment ago: its far end follows the blade
  var last = a.pts.length - 1;
  if (!a.snap) a.pts[last] = q;
  var cut = a.snap ? Math.max(1, Math.round(last / 2 * (1 - a.snap / 0.13))) : last;
  var al = (a.snap ? 1 - a.snap / 0.14 : rnd(0.7, 1)) * (dark ? 1 : 0.75);
  [[0, cut], a.snap ? [last - cut, last] : null].forEach(function (r) {
    if (!r) return;
    if (dark) stroke(a.pts, r[0], r[1], 8, 'rgb(96,128,255)', 0.2 * al);
    stroke(a.pts, r[0], r[1], 2.8, 'rgb(150,178,255)', 0.62 * al);
    stroke(a.pts, r[0], r[1], 1.1, '#fbfcff', al);
  });
  g.globalAlpha = 0.85 * al * (dark ? 1 : 0.4);
  g.drawImage(BLUE, p[0] - 24, p[1] - 24, 48, 48);
  g.globalAlpha = 0.6 * al * (dark ? 1 : 0.4);
  g.drawImage(BLUE, q[0] - 17, q[1] - 17, 34, 34);
  return true;
}
function drawEmber(e, dt, dark) {
  var from = D.proj([e.x, e.y, e.z]);
  e.t += dt;
  if (e.t > e.life) return false;
  var drag = Math.exp(-1.1 * dt);
  e.vx *= drag;
  e.vz *= drag;
  e.vy = e.vy * drag - G * dt;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.z += e.vz * dt;
  if (e.z < 6 && e.y > 10) { e.z = 6; e.vz = Math.abs(e.vz) * 0.4; }   // off the slab
  var floor = Math.abs(e.x) < D.PLINTH.x && e.z < 40 ? D.PLINTH.y : 0;
  if (e.y < floor && e.vy < 0) {
    if (e.hit) return false;
    e.hit = true;
    e.y = floor;
    e.vy *= -rnd(0.25, 0.46);
    e.vx *= 0.6;
    e.life = Math.min(e.life, e.t + 0.42);
  }
  var to = D.proj([e.x, e.y, e.z]), cold = e.t / e.life, i = Math.min(5, Math.floor(cold * 6));
  g.globalAlpha = cold > 0.75 ? (1 - cold) * 4 : 1;
  if (dark && i < 4) {
    var r = e.w * (7 - i);
    g.globalAlpha *= 0.5;
    g.drawImage(GLOW, to[0] - r, to[1] - r, r * 2, r * 2);
    g.globalAlpha *= 2;
  }
  // a streak as long as the ember went in the frame, and never less than a point
  var dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy), k = l > 0.01 ? Math.max(1, 1.4 / l) : 1;
  g.strokeStyle = (dark ? HOT : PALE)[i];
  g.lineWidth = e.w;
  g.beginPath();
  g.moveTo(to[0] - dx * k, to[1] - dy * k - (l > 0.01 ? 0 : 1));
  g.lineTo(to[0], to[1]);
  g.stroke();
  return true;
}
function drawPuff(p, dt) {
  p.t += dt;
  if (p.t > p.life) return false;
  var u = p.t / p.life, drag = Math.exp(-2.6 * dt);
  p.vx *= drag;
  p.vy *= drag;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  var c = D.proj([p.x, p.y, p.z]), r = p.r * (0.7 + 1.9 * Math.sqrt(u));
  g.globalAlpha = 0.6 * (1 - u) * Math.min(1, u * 8);
  g.drawImage(DUST, c[0] - r, c[1] - r, r * 2, r * 2);
  return true;
}
function stillAir() {
  arcs = [];
  embers = [];
  puffs = [];
  if (!g) return;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  cv.style.visibility = 'hidden';
}
var fly = M.job(function (dt) {
  var s = dt / 1000, dark = night();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(scale, 0, 0, scale, -AIR.x * scale, -AIR.y * scale);
  g.lineCap = g.lineJoin = 'round';
  puffs = puffs.filter(function (p) { return drawPuff(p, s); });
  // light on light adds up by night; by day the sparks are only pale
  g.globalCompositeOperation = dark ? 'lighter' : 'source-over';
  arcs = arcs.filter(function (a) { return drawArc(a, s, dark); });
  embers = embers.filter(function (e) { return drawEmber(e, s, dark); });
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  plates.forEach(function (p) { g.clearRect(p[0], p[1], p[2], p[3]); });
  if (arcs.length || embers.length || puffs.length) return true;
  stillAir();
  return false;
});
function light() { cv.style.visibility = 'visible'; fly(); }

/* A lamp's filament does not come on: it catches, falls back and holds. */
var CATCH = [
  { opacity: 0 }, { opacity: 0.55, offset: 0.06 }, { opacity: 0.12, offset: 0.14 }, { opacity: 0.7, offset: 0.24 },
  { opacity: 0.3, offset: 0.33 }, { opacity: 0.86, offset: 0.48 }, { opacity: 0.66, offset: 0.6 }, { opacity: 1 }
];
var warming = [];
function warm(side) {
  cool();
  ['.sw-lit-', '.sw-pool-'].forEach(function (c) {
    var a = M.play(desk.querySelector(c + side), CATCH, { duration: 860, easing: 'ease-in-out' });
    if (a) warming.push(a);
  });
}
function cool() {
  warming.forEach(function (a) { a.cancel(); });
  warming = [];
}
var needle = null;
function kick(deg, ms) {
  M.play(needle, M.ring('rotate', 'deg', deg, 7), { duration: ms, composite: 'add' });
}
function flare(side, amount, ms) {
  M.play(flash[side], [
    { opacity: 0 }, { opacity: amount, offset: 0.1 }, { opacity: amount * 0.35, offset: 0.24 },
    { opacity: amount * 0.7, offset: 0.36 }, { opacity: 0 }
  ], { duration: ms });
}
/* The blades land hard enough to shove the board they are bolted to. */
function recoil(side) {
  var s = side === 'bureau' ? 1 : -1;
  M.play(assembly, [
    { translate: '0 0', easing: 'cubic-bezier(.1,.7,.4,1)' },
    { translate: 2 * s + 'px 1.4px', offset: 0.13, easing: 'cubic-bezier(.37,0,.63,1)' },
    { translate: -1.1 * s + 'px -.6px', offset: 0.36, easing: 'cubic-bezier(.37,0,.63,1)' },
    { translate: 0.5 * s + 'px .3px', offset: 0.62, easing: 'cubic-bezier(.37,0,.63,1)' },
    { translate: '0 0' }
  ], { duration: 460 });
}
function onThrow(d) {
  if (!M.awake() || !cv) return;
  var dark = night();
  if (d.beat === 'break') {
    cool();
    strikeArc(d.at);
    burst(d.at, dark ? 8 : 3, 0.6);
    flare(d.at, 0.6, 420);
    kick(-14, 700);
    light();
  } else if (d.beat === 'make') {
    arcs = [];
    burst(d.at, dark ? 34 : 12, 1);
    if (!dark) puff(d.at);
    flare(d.at, 1, 520);
    warm(d.at);
    kick(20, 1500);
    recoil(d.at);
    light();
  }
}

function openBoard() {
  if (!assembly || !D || !D.marble) return;
  GLOW = glowOf('255,138,44');
  BLUE = glowOf('150,176,255');
  DUST = glowOf('250,242,226');
  needle = desk.querySelector('.sw-needle');
  layMarble();
  hangAir();
  M.hear('throw', onThrow);
  // A name plate gives under the finger, and its screws bring it back.
  assembly.addEventListener('pointerdown', function (e) {
    var l = e.button === 0 && e.target.closest && e.target.closest('.l-label');
    if (!l) return;
    M.play(l, [
      { translate: '0 0', scale: '1' }, { translate: '0 1.8px', scale: '.972', offset: 0.22 },
      { translate: '0 -.5px', scale: '1.006', offset: 0.6 }, { translate: '0 0', scale: '1' }
    ], { duration: 340, easing: 'ease-out' });
  });
}

/* ========================================================================
   The clock
   ======================================================================== */
var DS = 0.855;                 // the dial's scale in the case (clock.js)
var run = null, opal = null, cove = null, glass = null, stars = [];
function ck(u) { return (50 + (u - 500) * DS / 10).toFixed(3) + '%'; }
/* Where the opal may brighten: the field between the four subdials, inside
   the numerals and clear of the maker's line, and the fret outside the
   chapter ring. Everything engraved stands in the gaps. */
function opalSvg() {
  var holes = [[500, 295], [705, 500], [500, 705], [295, 500]].map(function (c) {
    return 'M' + (c[0] - 91) + ' ' + c[1] + 'a91 91 0 1 0 182 0a91 91 0 1 0 -182 0Z';
  }).join('');
  return '<svg class="dh-svg" viewBox="0 0 1000 1000" focusable="false"><defs>' +
    '<radialGradient id="lw-opal-g" gradientUnits="userSpaceOnUse" cx="500" cy="500" r="306">' +
    '<stop offset=".34" class="lw-op" stop-opacity="0"/><stop offset=".7" class="lw-op" stop-opacity=".95"/><stop offset="1" class="lw-op" stop-opacity="0"/>' +
    '</radialGradient></defs><g transform="translate(500,500) scale(' + DS + ') translate(-500,-500)">' +
    '<path fill="url(#lw-opal-g)" fill-rule="evenodd" d="M194 500a306 306 0 1 0 612 0a306 306 0 1 0 -612 0Z' + holes + '"/>' +
    '<circle class="lw-fret" cx="500" cy="500" r="457"/></g></svg>';
}
/* A star of light on a polished stone: four rays and its halo. */
function star(cls, left, top) {
  var s = put('lw-star ' + cls, hands, hands.firstChild);
  s.style.left = left;
  s.style.top = top;
  s.innerHTML = '<svg viewBox="-50 -50 100 100" focusable="false"><circle class="lw-halo" r="30"/>' +
    '<path d="M0-48L4-4L48 0L4 4L0 48L-4 4L-48 0L-4-4Z"/></svg>';
  stars.push(s);
}
function openClock() {
  niche = document.querySelector('#clock .niche');
  hands = niche && niche.querySelector('.dial-hands');
  if (!hands) return;
  var bezel = put('lw-bezel', hands);
  put('lw-bezel-arc', bezel);
  run = put('lw-bezel-run', bezel);
  // on the dial, under the hands and their shadows
  opal = put('dh-sheet lw-opal', hands, hands.firstChild);
  opal.innerHTML = opalSvg();
  star('lw-star-moon', ck(464), ck(257));
  star('lw-star-crown', '49.35%', '2.95%');
  cove = put('lw-cove', niche, niche.querySelector('.n-step'));
  glass = hands.querySelector('.dh-glass');
}

/* The hour. The train lets go of the hammer once a stroke: the hands give a
   hair, the opal and the lamp over the case swell and fall, and with the
   first of them one bright glint goes all the way round the bezel. */
var strokeT = 0;
function strikeOnce(first) {
  if (!M.awake() || !hands) return;
  hands.querySelectorAll('.dh-rotor').forEach(function (r) {
    var give = { h: -1.5, m: 1.1 }[r.dataset.r];
    if (give) M.play(r, [{ rotate: '0deg', easing: 'cubic-bezier(.1,.8,.4,1)' }].concat(
      M.ring('rotate', 'deg', give, 4).map(function (f) { f.offset = 0.07 + f.offset * 0.93; return f; })), { duration: 900 });
  });
  M.play(opal, [{ opacity: 0 }, { opacity: 1, offset: 0.09, easing: 'cubic-bezier(.2,.6,.4,1)' }, { opacity: 0 }], { duration: 1450 });
  M.play(cove, [{ opacity: 0 }, { opacity: 1, offset: 0.09, easing: 'cubic-bezier(.2,.6,.4,1)' }, { opacity: 0 }], { duration: 1450 });
  if (first) {
    M.play(run, [{ rotate: '-50deg' }, { rotate: '330deg' }], { duration: 3000, easing: 'cubic-bezier(.4,.05,.25,1)' });
    M.play(run, [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 3000 });
  }
}
M.hear('hour', function (d) {
  var n = d.h % 12 || 12;
  clearTimeout(strokeT);
  strikeOnce(true);
  (function next() {
    if (--n < 1) return;
    strokeT = setTimeout(function () { strikeOnce(false); next(); }, 1600);
  })();
});

/* ---- the reader moves -----------------------------------------------------
   Polish and glass give back the room from wherever they are seen: the band
   on the marble goes with the pointer, the crystal's reflection against it. */
var wide = window.innerWidth, high = window.innerHeight;
var slide = new M.Spring(46, 12, 0.5), turn = new M.Spring(38, 11, 0);
var glide = M.job(function (dt) {
  slide.step(dt);
  turn.step(dt);
  if (polish) polish.style.transform = 'translateX(' + (-150 + 520 * slide.x).toFixed(1) + 'px) skewX(-24deg)';
  if (glass) glass.style.rotate = turn.x.toFixed(2) + 'deg';
  return !(slide.still(0.001) && turn.still(0.01));
});
function look(e) {
  slide.to = e.clientX / wide;
  turn.to = -3.6 * (e.clientX / wide - 0.5) * 2 + 1.4 * (e.clientY / high - 0.5) * 2;
  glide();
}

function wakeUp() {
  if (!M.full()) return;
  if (hands) {
    loop(hands.querySelector('.lw-bezel-arc'), [{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 38000 });
    stars.forEach(function (s, i) {
      loop(s, [
        { opacity: 0, scale: '.2', rotate: '-20deg', offset: 0 }, { opacity: 0, scale: '.2', rotate: '-20deg', offset: 0.88 },
        { opacity: 1, scale: '1', rotate: '8deg', offset: 0.93 }, { opacity: 0.35, scale: '.6', rotate: '14deg', offset: 0.955 },
        { opacity: 0.8, scale: '.85', rotate: '20deg', offset: 0.97 }, { opacity: 0, scale: '.2', rotate: '34deg', offset: 1 }
      ], { duration: i ? 9000 : 14000, delay: i ? -4000 : -7000, easing: 'linear' });
    });
  }
  if (needle) {
    // The mains is never quite steady: a hunting needle, no two swings alike.
    var f = [], k, sway = [0, 1.6, -0.9, 0.7, -1.4, 0.3, 2.2, 0.6, -0.4, 1.1, -1.8, -0.5, 0.9, -0.7, 1.9, 0.2, -1.1, 0.4, 0];
    for (k = 0; k < sway.length; k++) f.push({ rotate: sway[k] + 'deg', easing: 'ease-in-out' });
    loop(needle, f, { duration: 7600 });
  }
  air();
}
window.addEventListener('atrium:motionchange', function () {
  loops.forEach(function (a) { a.cancel(); });
  loops = [];
  if (M.full()) { wakeUp(); return; }
  // motion.js stops what is .fx; the hall's own parts are let go of here
  clearTimeout(strokeT);
  cool();
  stillAir();
  if (glass) glass.style.rotate = '';
  [needle, assembly].concat(hands ? Array.prototype.slice.call(hands.querySelectorAll('.dh-rotor')) : []).forEach(function (n) {
    if (n) n.getAnimations().forEach(function (a) { if (!a.effect.getKeyframes()[0].transform) a.cancel(); });
  });
});

whenLive(function () {
  openBoard();
  openClock();
  wakeUp();
  if (M.fine) window.addEventListener('pointermove', look, { passive: true });
  var again = 0;
  function measure() {
    clearTimeout(again);
    again = setTimeout(function () {
      wide = window.innerWidth;
      high = window.innerHeight;
      if (cv) sizeAir();
    }, 160);
  }
  window.addEventListener('resize', measure);
  M.hear('layout', measure);
});
})();
