/* The living house (DESIGN.md v8): the call bells.
   Each is a pendulum on its cord with a second one, the clapper and its
   plate, hung in its mouth, so a plate always follows its bell a little
   late. A bell is moved by whatever would move it: a hand going past, its
   own stroke, the lever's shock running out along the ceiling, the clock's
   hour. Only `rotate` is ever written, and nothing at all once they hang
   still. */
(function () {
'use strict';
var M = window.Motion;
if (!M || !window.whenLive) return;

var K = 17, C = 1.3;            // the bell: a second and a half to a swing, slow to settle
var TK = 78, TC = 3.4;          // its plate: twice as quick, sooner still
var HELD = 7;                   // the drag of a hand on it, so its leaf can be read
var REACH = 74, MOST = 100;     // px a hand's wind carries; degrees a second it can give

var nav, bells = [];

var run = M.job(function (dt) {
  var going = false;
  bells.forEach(function (b) {
    if (!b.on) return;
    for (var left = dt; left > 0; left -= 4) {
      var h = Math.min(4, left) / 1000;
      var a = -K * b.x - (b.held ? HELD : C) * b.v;
      b.v += a * h; b.x += b.v * h;
      b.tv += (-TK * b.t - TC * b.tv - a * 1.2) * h; b.t += b.tv * h;
    }
    if (Math.abs(b.x) + Math.abs(b.t) < 0.04 && Math.abs(b.v) + Math.abs(b.tv) < 0.4) {
      b.on = false;
      b.x = b.v = b.t = b.tv = 0;
      b.swing.style.rotate = b.tag.style.rotate = '';
      return;
    }
    b.swing.style.rotate = b.x.toFixed(2) + 'deg';
    b.tag.style.rotate = b.t.toFixed(2) + 'deg';
    going = true;
  });
  return going;
});
function push(b, v) {
  if (!b) return;
  b.v = Math.max(-MOST, Math.min(MOST, b.v + v));
  b.on = true;
  run();
}
function of(el) { return bells.filter(function (b) { return b.a === el; })[0]; }

/* The clapper strikes: the bell is thrown one way, the lamp jumps, and one
   ring of light leaves the lip. */
function stroke(b, v) {
  if (!b) return;
  push(b, v);
  M.play(b.wave, [{ opacity: 0.9, scale: 0.7, easing: 'cubic-bezier(.1,.6,.3,1)' }, { opacity: 0, scale: 2.9 }], { duration: 1000 });
  M.play(b.halo, [{ opacity: 1, scale: 1.5, easing: 'cubic-bezier(.37,0,.63,1)' }, { opacity: 1, scale: 1 }], { duration: 900 });
}

function collect() {
  nav = document.getElementById('bells');
  bells = [].map.call(nav.querySelectorAll('.bell'), function (li, i) {
    var was = bells[i] && bells[i].li === li ? bells[i] : null;
    var idle = li.querySelector('.bl-idle'), wave = li.querySelector('.bl-wave');
    if (!wave) {
      wave = document.createElement('i');
      wave.className = 'bl-wave fx';
      idle.appendChild(wave);
    }
    var b = was || { li: li, a: li.querySelector('.bl-hang'), swing: li.querySelector('.bl-swing'),
      tag: li.querySelector('.bl-tag'), halo: li.querySelector('.bl-halo'), wave: wave, x: 0, v: 0, t: 0, tv: 0, on: false };
    b.fresh = !was;
    b.k = parseFloat(li.style.getPropertyValue('--k')) || 1;
    b.at = parseFloat(li.style.left) || 0;
    return b;
  });
  var r = nav.getBoundingClientRect(), u = parseFloat(getComputedStyle(nav).getPropertyValue('--ui')) || 1;
  bells.forEach(function (b) {
    b.cx = r.left + b.at;
    b.cy = r.top + (parseFloat(b.li.style.top) || 0) + 34 * u * b.k;
    b.reach = REACH * u * b.k;
    if (!b.fresh) return;
    b.a.addEventListener('pointerenter', function (e) { b.held = e.pointerType !== 'touch'; });
    b.a.addEventListener('pointerleave', function () { b.held = false; });
  });
  axis = window.innerWidth / 2;
}
var axis = 0;

/* A shock from the middle of the ceiling, running out both ways. */
function shock(v) {
  bells.forEach(function (b) {
    var off = b.cx - axis;
    setTimeout(function () { push(b, (off < 0 ? -v : v) * (0.85 + 0.3 * ((b.at * 7.3) % 1))); }, Math.abs(off) * 0.35);
  });
}

window.whenLive(function () {
  collect();
  M.hear('layout', collect);
  function rest() { nav.classList.toggle('still', !M.awake()); }
  ['ledger', 'prefs'].forEach(function (n) { M.hear(n, rest); });
  document.addEventListener('visibilitychange', rest);
  if (M.fine) window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || !e.movementX || !M.awake()) return;
    for (var i = 0; i < bells.length; i++) {
      var b = bells[i], dx = e.clientX - b.cx, dy = e.clientY - b.cy, d = Math.sqrt(dx * dx + dy * dy);
      if (d < b.reach && !b.held) push(b, Math.max(-14, Math.min(14, e.movementX)) * 1.3 * (1 - d / b.reach));
    }
  }, { passive: true });
  M.hear('bell', function (d) {
    if (!M.awake()) return;
    var b = of(d.el);
    if (d.beat === 'enter') { if (d.key) push(b, 30); }
    else if (d.beat === 'ring') stroke(b, 95 * (b.cx < axis ? 1 : -1));
    else if (d.beat === 'answer') stroke(b, 60 * (b.cx < axis ? 1 : -1));
  });
  M.hear('throw', function (d) { if (d.beat === 'make' && M.awake()) shock(34); });
  M.hear('hour', function () { if (M.awake()) shock(14); });
  // Coming in: whatever is waiting is rung for once, from the left.
  M.hear('live', function (d) {
    if (!M.awake()) return;
    bells.filter(function (b) { return b.li.dataset.state === 'calling'; }).forEach(function (b, i) {
      setTimeout(function () { stroke(b, 30 * (b.cx < axis ? 1 : -1)); }, (d.how === 'landed' ? 500 : 250) + i * 170);
    });
  });
  window.addEventListener('atrium:motionchange', function () {
    if (M.full()) return;
    bells.forEach(function (b) { b.on = false; b.x = b.v = b.t = b.tv = 0; b.swing.style.rotate = b.tag.style.rotate = ''; });
  });
});
})();
