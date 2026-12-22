/* The plan of the hall (DESIGN.md, "The apse").

   The arches used to hang on one flat wall, square to the reader. The wall
   is folded now: a short far wall behind the clock, a canted wall coming
   forward from each side of it with that side's arches in it, and a near
   wall, square again, running from the last arch out to the screen's edge.

   One eye sees all of it. It stands on the clock's axis, as high over the
   floor line as the floor is deep on the screen, which is where the floor's
   own lines already meet. A point `s` along a canted wall from its hinge
   stands at x = hinge + s cos(TURN), nearer by z = s sin(TURN), and is drawn
   k = depth / (depth - z) times the size it has at the clock.

   Every length is in the units it is given, and all of them are linear in
   the arch's width, so the row can still be fitted to a screen by one
   factor. Nothing here touches the page. */
(function () {
'use strict';

var TURN = 40;          // degrees each canted wall comes round
var NEAR = 1.25;        // how much nearer its outer end is than the clock
var PITCH = 1.16;       // arch centre to arch centre, in arch widths
var MARGIN = 0.06;      // wall left between an end of the row and the fold
var CLEAR = 0.05;       // from the clock's case to the fold

var cos = Math.cos(TURN * Math.PI / 180), sin = Math.sin(TURN * Math.PI / 180);

/* The hall for a clock c wide and n arches g wide to each side of it. */
function plan(c, g, n) {
  var hinge = c / 2 + CLEAR * g;
  var run = n ? (2 * MARGIN + 1 + (n - 1) * PITCH) * g : 0;
  var near = n ? NEAR : 1;
  var depth = n ? run * sin * near / (near - 1) : 1e5;
  function k(s) { return depth / (depth - s * sin); }
  function x(s) { return (hinge + s * cos) * k(s); }
  function at(s) { return { s: s, x: x(s), k: k(s) }; }
  var arches = [], piers = [];
  for (var i = 0; i < n; i++) {
    arches.push(at((MARGIN + 0.5 + i * PITCH) * g));
    if (i) piers.push(at((MARGIN + 0.5 + (i - 0.5) * PITCH) * g));
  }
  // How far a point set back into the wall is seen to slide along it, per
  // unit of its depth, by the eye on the axis.
  arches.forEach(function (a) { a.lean = Math.tan(TURN * Math.PI / 180 - Math.atan(a.x / depth)); });
  return { hinge: hinge, run: run, near: near, depth: depth, edge: x(run), turn: n ? TURN : 0,
           gateW: g, gap: (PITCH - 1) * g, n: n, arches: arches, piers: piers, at: at };
}

window.Apse = { plan: plan, now: null };
})();
