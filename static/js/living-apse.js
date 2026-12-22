/* The living house (DESIGN.md v8): the eye.
   The hall is seen by one eye (apse.js), and the eye is alive: it leans the
   way the pointer goes. Only two things are ever written for it. The canted
   walls are real planes, so moving their vanishing point turns them; and a
   thing drawn k times nearer than the clock slides (k - 1) of the lean the
   other way, which is all the near walls and the arches need. The clock
   stands where the eye looks, and never moves. */
(function () {
'use strict';
var M = window.Motion;
if (!M || !window.whenLive) return;

var REACH = 64;                 // px the eye leans, at the hall's own scale
var LURCH = 340;                // px a second the lever's make gives it
var OFF_WALL = 1.08;            // how much nearer than its wall a bell hangs
var wall, near = [], arches = [], bells = [], reach = REACH, last = null;
var eye = new M.Spring(30, 9.6);

var run = M.job(function (dt) {
  if (!wall) return false;
  eye.step(dt);
  var still = eye.still(0.05);
  if (still) eye.rest();
  draw();
  return !still;
});
function draw() {
  var at = +eye.x.toFixed(2);
  if (at === last) return;
  last = at;
  wall.style.perspectiveOrigin = at ? 'calc(var(--axis) + ' + at + 'px) calc(100% - var(--eye))' : '';
  near.forEach(function (n) { slide(n.el, at, n.k); });
  arches.forEach(function (a) { slide(a.el, at, a.k); });
  bells.forEach(function (b) { slide(b.el, at, b.k); });
}
function slide(el, at, k) { el.style.translate = at ? (-at * (k - 1)).toFixed(2) + 'px 0px' : ''; }

function collect() {
  wall = document.getElementById('backwall');
  var plan = window.Apse && window.Apse.now;
  if (!wall || !plan || !plan.n) { wall = null; return; }
  reach = REACH * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1);
  near = [].map.call(wall.querySelectorAll('.wall-fold.near'), function (n) { return { el: n, k: plan.near }; });
  // Both wings: a throw changes which arches stand, and never where.
  arches = [].map.call(document.querySelectorAll('#gates .gate'), function (g) {
    return { el: g.querySelector('.g-pose'), k: parseFloat(g.style.getPropertyValue('--slot-k')) || 1 };
  });
  // The bells hang a little out from the walls, so they slide a little more.
  bells = [].map.call(document.querySelectorAll('#bells .bell'), function (b) {
    return { el: b, k: (parseFloat(b.style.getPropertyValue('--k')) || 1) * OFF_WALL };
  });
  last = null;
  draw();
}

window.whenLive(function () {
  collect();
  M.hear('layout', function (d) { if (!d.same) collect(); });
  if (M.fine) {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || !M.awake()) return;
      eye.to = (e.clientX / window.innerWidth - 0.5) * 2 * reach;
      run();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () { eye.to = 0; run(); });
  }
  // The current going home is felt through the floor, toward the lit side.
  M.hear('throw', function (d) {
    if (d.beat !== 'make' || !M.awake()) return;
    eye.v += LURCH * (d.to === 'bureau' ? 1 : -1);
    run();
  });
  // Coming in, the eye is still settling as the hall lands.
  M.hear('live', function (d) {
    if (d.how !== 'landed' || !M.awake()) return;
    eye.v -= LURCH * 0.7;
    run();
  });
  window.addEventListener('atrium:motionchange', function () {
    if (M.full()) return;
    eye.x = eye.to = eye.v = 0;
    draw();
  });
});
})();
