/* The living house (DESIGN.md v8): the light, on the page.
   What the light looks like and how it moves is light-draw.js's. This file
   stands the canvas in the hall, hands it over to a worker that draws on it,
   and tells that worker where the room stands and what happens in it. The
   page draws nothing and is asked for no frame. Where a canvas cannot be
   handed over, the same light-draw.js is loaded here and draws on the page. */
(function () {
'use strict';
if (!window.Motion || !window.whenLive) return;
var root = document.documentElement, M = window.Motion;
var DRAW = new URL('light-draw.js', document.currentScript.src).href;
// ?fx=0..2 holds what the machine is asked to carry (light-draw.js, weigh).
var held = new URLSearchParams(location.search).get('fx');
var tier = /^[012]$/.test(held || '') ? +held : 0;

/* ---- the canvas ----------------------------------------------------------- */
var cv = null, draws = null, tell = function () {}, losses = 0, onPage = false;
var can = 'transferControlToOffscreen' in HTMLCanvasElement.prototype && !!window.Worker;

function night() { return root.dataset.theme === 'onyx'; }
function build() {
  if (cv || !M.full() || tier > 1) return;
  var host = document.getElementById('concourse');
  if (!host) return;
  if (!can && !window.LightDraw) { borrow(); return; }
  cv = document.createElement('canvas');
  cv.className = 'fx fx-light';
  cv.setAttribute('aria-hidden', 'true');
  host.appendChild(cv);
  stood = false;
  onPage = !can;
  var begin = { k: 'begin', held: held !== null, tier: tier, night: night(), awake: M.awake() };
  if (onPage) tell = window.LightDraw(cv, begin, answered);
  else {
    draws = new Worker(DRAW);
    draws.onmessage = function (e) { answered(e.data); };
    draws.onerror = function () { answered({ k: 'none' }); };
    begin.canvas = cv.transferControlToOffscreen();
    draws.postMessage(begin, [begin.canvas]);
    tell = function (m) { draws.postMessage(m); };
  }
  measure();
}
/* light-draw.js as a script of the page's own. */
function borrow() {
  if (borrow.sent) return;
  borrow.sent = true;
  var s = document.createElement('script');
  s.src = DRAW;
  s.onload = build;
  document.head.appendChild(s);
}
function strike() {
  if (!cv) return;
  tell({ k: 'end' });
  tell = function () {};
  if (draws) draws.terminate();
  cv.remove();
  cv = draws = null;
}
function answered(m) {
  if (m.k === 'less') { tier = 2; strike(); }
  // A driver that resets once (a laptop waking, a GPU update) gets a second
  // canvas; one that keeps resetting is left alone.
  if (m.k === 'lost') { strike(); if (++losses < 3) setTimeout(build, 2500); }
  // No WebGL in a worker may still be WebGL on the page.
  if (m.k === 'none') { strike(); if (can) { can = false; build(); } }
}

/* ---- where the room stands ------------------------------------------------
   Read once per layout, never in a frame, and after the frame that laid it
   out has been drawn, when a read costs nothing. */
var stood = false, desk = null;
var room = { left: 0, top: 0, floor: 0, fh: 1, axis: 0, sill: 0, stage: 0, gw: 0, ui: 1,
             clock: null, run: [0, 0], plates: [], apse: { hinge: 0, edge: 1, fall: 0 } };
var GLASS = { amber: [1, 0.70, 0.36], rose: [0.98, 0.60, 0.44], celadon: [0.70, 0.84, 0.48],
              opal: [0.95, 0.88, 0.76], honey: [1, 0.77, 0.42], aqua: [0.54, 0.80, 0.70] };
var TINT = { honey: [1, 0.69, 0.33], rose: [1, 0.55, 0.36], smoke: [0.95, 0.66, 0.44] };

function measure() {
  if (cv) window.atRest(measureAtRest);
}
function measureAtRest() {
  if (!cv) return;
  var fp = document.getElementById('floorplane'), stage = document.getElementById('stage');
  var wall = document.getElementById('backwall'), clock = document.getElementById('clock');
  var c = cv.getBoundingClientRect(), f = fp.getBoundingClientRect(), s = stage.getBoundingClientRect();
  if (!c.width || !f.height) return;
  var W = c.width, H = c.height, lamps = [];
  function lamp(x, y0, y1, reach, half, rgb, up, amp) {
    var n = lamps.length;
    lamps.push({ x: x, y0: y0, y1: y1, reach: reach, half: half, rgb: rgb, up: up, amp: amp,
                 beat: 7000 + (n * 2371) % 4300, ph: n * 2.399 });
  }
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
  desk = b ? b.getBoundingClientRect() : null;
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
  }).slice(0, 10);

  Array.prototype.forEach.call(wall.querySelectorAll('.sconce .sc-body'), function (n) {
    var r = n.getBoundingClientRect(), x = r.left + r.width / 2 - c.left;
    if (x < -r.width || x > W + r.width) return;
    lamp(x, r.top - c.top, r.top + r.height * 0.18 - c.top, r.width * 4.6, r.width * 0.42, [1, 0.66, 0.36], 1, 0.44);
  });
  Array.prototype.forEach.call(wall.querySelectorAll('.wall-piers .pier'), function (n) {
    var r = n.querySelector('.pr-body').getBoundingClientRect(), x = r.left + r.width / 2 - c.left, y = r.top - c.top;
    lamp(x, y, y + r.height * 0.66, 150 * room.ui, Math.max(9, r.width * 0.42),
      TINT[n.dataset.tint] || GLASS.amber, 0, 0.30);
  });
  // The arches' own boxes are mid-swing during a throw; the slot each one is
  // bound for is written on it, and its size is the plan's.
  room.gw = plan ? plan.gateW : 0;
  tell({ k: 'room', W: W, H: H, room: room, lamps: lamps });
  gates(!stood);
  stood = true;
}
/* Every arch's place and state, from what is written on it: no layout. */
function gates(once) {
  if (!cv || !room.gw) return;
  var list = [];
  Array.prototype.forEach.call(document.querySelectorAll('#gates .gate'), function (a) {
    if (a.classList.contains('vacant') || !a.dataset.glass) return;
    list.push({ id: a.id, x: slot(a), k: parseFloat(a.style.getPropertyValue('--slot-k')) || 1,
                rgb: GLASS[a.dataset.glass] || GLASS.amber,
                lit: a.classList.contains('active') && a.dataset.state === 'open',
                late: parseFloat(a.style.getPropertyValue('--slot-delay')) || 0 });
  });
  tell({ k: 'gates', list: list, once: once });
}
function slot(a) { return room.stage + (parseFloat(a.style.getPropertyValue('--slot-x')) || 0); }
var settleT = 0;
function resettle(ms) {
  clearTimeout(settleT);
  settleT = setTimeout(function () {
    requestAnimationFrame(function () { setTimeout(measure, 0); });
  }, ms);
}

/* ---- the hand --------------------------------------------------------------- */
if (M.fine) {
  window.addEventListener('pointermove', function (e) {
    if (!cv || e.pointerType === 'touch') return;
    tell({ k: 'hand', x: e.pageX - room.left, y: e.pageY - room.top });
  }, { passive: true });
  root.addEventListener('pointerleave', function () { tell({ k: 'gone' }); });
  window.addEventListener('blur', function () { tell({ k: 'gone' }); });
}
window.addEventListener('pointerdown', function (e) {
  if (!cv || !M.awake() || e.button !== 0) return;
  if (e.target.closest && e.target.closest('a, button, input, select, [role], [tabindex], .hl-board, .board, .gate, .l-label, #ledger')) return;
  tell({ k: 'press', x: e.pageX - room.left, y: e.pageY - room.top });
}, { passive: true });

/* ---- what happens in the hall --------------------------------------------------- */
var GOLD = [1, 0.72, 0.34], NICKEL = [0.70, 0.82, 0.98];
M.hear('throw', function (d) {
  if (d.beat === 'releaf' || d.beat === 'landed') gates(false);
  if (d.beat !== 'make' || !desk || !M.awake()) return;
  var b = desk;
  tell({ k: 'wave',
    x: b.left + b.width * (d.to === 'bureau' ? 0.74 : 0.26) + window.scrollX - room.left,
    y: b.top + b.height * 0.62 + window.scrollY - room.top,
    o: { ms: 920, a: 1, w: 120, rgb: d.to === 'bureau' ? NICKEL : GOLD, push: 520, lift: 1 } });
});
M.hear('gate', function (d) {
  var a = d.el;
  if (d.beat === 'state') { setTimeout(function () { gates(false); }, 0); return; }
  if (!a || !cv || (d.beat !== 'open' && d.beat !== 'enter' && d.beat !== 'leave')) return;
  tell({ k: 'gate', id: d.id, beat: d.beat, x: slot(a), rgb: GLASS[a.dataset.glass] || GLASS.amber, lit: a.dataset.state === 'open' });
});
M.hear('dispatch', function () { if (M.awake()) tell({ k: 'dispatch' }); });
M.hear('hour', function (d) { tell({ k: 'hour', n: d.h % 12 || 12 }); });
M.hear('live', function (d) { tell({ k: 'live', landed: d.how === 'landed' }); });
M.hear('layout', function (d) {
  // A throw solves the stage again and moves nothing but the arches, which
  // `releaf` reads without a layout.
  if (!d.same) resettle(60);
});
window.addEventListener('resize', function () { resettle(140); });
window.addEventListener('atrium:motionchange', function () {
  if (M.full()) build(); else strike();
});
new MutationObserver(function () { tell({ k: 'night', on: night() }); })
  .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
/* Behind the Ledger and Preferences, and in a tab nobody sees, it stands. */
function air() { tell({ k: 'awake', on: M.awake() }); }
['ledger', 'prefs'].forEach(function (n) { M.hear(n, air); });
document.addEventListener('visibilitychange', air);

window.whenLive(build);
})();
