/* The living house (DESIGN.md v8): the call bells.
   Each is a pendulum on its cord with a second one, the clapper and its
   plate, hung in its mouth, so a plate always follows its bell a little
   late. A bell is moved by whatever would move it: a hand laid on it, its
   own stroke, the lever's shock running out along the ceiling, the clock's
   hour. Only `rotate` is ever swung, and nothing at all once they hang
   still. */
(function () {
'use strict';
var M = window.Motion;
if (!M || !window.whenLive) return;

var K = 17, C = 1.6;            // the bell: a second and a half to a swing, slow to settle
var TK = 78, TC = 3.4;          // its plate: twice as quick, sooner still
var HELD = 7;                   // the drag of a hand on it, so its leaf can be read
var MOST = 100;                 // degrees a second any push can give

var nav, bells = [];

/* Worked out ahead and played by the compositor (Motion.Sway): a bell may
   swing for ten seconds, and the page has no part in it. */
function hang(b) {
  return new M.Sway({
    parts: [[b.swing, 'rotate'], [b.tag, 'rotate']],
    state: [b.now],
    step: function (dt) {
      var s = b.now;
      for (var left = dt; left > 0; left -= 4) {
        var h = Math.min(4, left) / 1000;
        var a = -K * s.x - (s.held ? HELD : C) * s.v;
        s.v += a * h; s.x += s.v * h;
        s.tv += (-TK * s.t - TC * s.tv - a * 1.2) * h; s.t += s.tv * h;
      }
    },
    still: function () {
      var s = b.now;
      return Math.abs(s.x) + Math.abs(s.t) < 0.12 && Math.abs(s.v) + Math.abs(s.tv) < 0.6;
    },
    rest: function () { b.now.x = b.now.v = b.now.t = b.now.tv = 0; },
    pose: function () { return [b.now.x.toFixed(3) + 'deg', b.now.t.toFixed(3) + 'deg']; }
  });
}
function push(b, v) {
  if (!b) return;
  b.sway.push(function () { b.now.v = Math.max(-MOST, Math.min(MOST, b.now.v + v)); });
}
function hold(b, on) {
  if (b.sway.from) b.sway.push(function () { b.now.held = on; });
  else b.now.held = on;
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
  var old = bells;
  bells = [].map.call(nav.querySelectorAll('.bell'), function (li, i) {
    var was = bells[i] && bells[i].li === li ? bells[i] : null;
    var idle = li.querySelector('.bl-idle'), wave = li.querySelector('.bl-wave');
    if (!wave) {
      wave = document.createElement('i');
      wave.className = 'bl-wave fx';
      idle.appendChild(wave);
    }
    var b = was || { li: li, a: li.querySelector('.bl-hang'), swing: li.querySelector('.bl-swing'),
      tag: li.querySelector('.bl-tag'), halo: li.querySelector('.bl-halo'), wave: wave,
      now: { x: 0, v: 0, t: 0, tv: 0, held: false } };
    if (!was) b.sway = hang(b);
    b.fresh = !was;
    b.k = parseFloat(li.style.getPropertyValue('--k')) || 1;
    b.at = parseFloat(li.style.left) || 0;
    return b;
  });
  old.forEach(function (b) { if (bells.indexOf(b) < 0) b.sway.drop(); });
  var r = nav.getBoundingClientRect();
  bells.forEach(function (b) {
    b.cx = r.left + b.at;
    if (!b.fresh) return;
    b.a.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch') return;
      hold(b, true);
      if (M.awake()) push(b, Math.max(-1, Math.min(1, e.movementX / 12)) * 26);
    });
    b.a.addEventListener('pointerleave', function () { hold(b, false); });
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
});
})();
