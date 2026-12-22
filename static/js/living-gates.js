/* The living house (DESIGN.md v8): the arches.

   An arch is stone and stands still: it does not turn, lean, rise or give,
   whatever the pointer does. What moves is what is hung in it. The curtain
   hangs from its top corners and swings late, a hand going across it brushes
   it, and an opening, a throw and a lamp coming back are each played once.

   What is written here is what nothing else owns: the `translate` and
   `rotate` of the curtain's parts, which compose with the transforms the
   hall already poses them by. The slow breath of the cloth is CSS
   (living-gates.css), so it costs the page nothing at rest. */
(function () {
'use strict';
var M = window.Motion, Spring = M.Spring;
var root = document.documentElement;
var wrap = document.getElementById('gates');
if (!wrap) return;

var houses = [], px = null;
var run = M.job(step);

function night() { return root.dataset.theme === 'onyx'; }
function lamplit(h) { return night() && h.el.dataset.state === 'open'; }

/* ---- the houses --------------------------------------------------------- */
function House(el) {
  var q = function (s) { return el.querySelector(s); };
  this.el = el;
  this.vacant = el.classList.contains('vacant');
  this.shell = q('.g-shell');
  this.face = q('.face');
  this.left = q('.g-tab-l');
  this.right = q('.g-tab-r');
  this.valance = q('.g-valance');
  this.on = el.classList.contains('active');
  this.busy = false;
  this.open = false;
  this.slack = 0;                    // how far past its rest the cloth may fly
  this.said = {};                    // the last thing written to each part
  // The cloth is heavy and late, and no two tabs hang alike.
  this.tl = new Spring(30, 3.7);
  this.tr = new Spring(25, 3.3);
  this.drag = new Spring(17, 2.9);
  this.drop = new Spring(60, 5.6);
}

function collect() {
  var els = wrap.querySelectorAll('.gate'), next = [], opening = false;
  for (var i = 0; i < els.length; i++) {
    var h = null;
    for (var j = 0; j < houses.length; j++) if (houses[j].el === els[i]) h = houses[j];
    if (!h) {
      h = new House(els[i]);
      // Each house breathes on its own phase.
      els[i].style.setProperty('--gl-phase', (-(i * 3.7) % 11).toFixed(1) + 's');
    }
    var r = els[i].getBoundingClientRect();
    h.w = r.width;
    h.h = r.height;
    h.x = r.left + r.width / 2 + window.scrollX;
    h.y = r.top + r.height / 2 + window.scrollY;
    h.u = r.width / 270;
    opening = opening || h.open;
    next.push(h);
  }
  houses = next;
  // A registry change wipes the row, and an arch that was opening with it.
  if (!opening) wrap.classList.remove('gl-dim');
}
var measuring = 0;
function measure() {
  // In the next frame, where the page's own layout has just been done: a
  // read in the event would force it inside the handler that announced it.
  if (measuring) return;
  measuring = requestAnimationFrame(function () { measuring = 0; collect(); });
}
function of(el) {
  for (var i = 0; i < houses.length; i++) if (houses[i].el === el) return houses[i];
  return null;
}
function each(fn) { houses.forEach(function (h) { if (h.on) fn(h); }); }

/* ---- the frame ---------------------------------------------------------- */
function step(dt) {
  var any = false;
  for (var i = 0; i < houses.length; i++) {
    if (!houses[i].busy) continue;
    move(houses[i], dt);
    any = any || houses[i].busy;
  }
  return any;
}
function wake(h) { h.busy = true; run(); }

/* The tabs overlap by a few hundredths of the house, so at rest a swing
   stays under a degree, however hard it is pushed. Tied back by day there
   is no meeting line to open, and while the house is open it may fly. */
function reach(h) {
  var free = !night() && h.el.dataset.state === 'open' ? 1.8 : 0.95;
  return free + h.slack * 5;
}
function soft(x, most) { return most * Math.tanh(x / most); }

function move(h, dt) {
  h.slack += ((h.open ? 1 : 0) - h.slack) * (1 - Math.exp(-dt / (h.open ? 40 : 300)));
  h.drop.step(dt);
  h.tl.step(dt);
  h.tr.step(dt);
  // The valance is hung from the same rail and follows what the tabs did.
  h.drag.to = -(soft(h.tl.x, 1) + soft(h.tr.x, 1));
  h.drag.step(dt);
  if (h.drop.still(0.04) && h.tl.still(0.008) && h.tr.still(0.008) && h.drag.still(0.02) &&
      Math.abs((h.open ? 1 : 0) - h.slack) < 0.01) {
    [h.drop, h.tl, h.tr, h.drag].forEach(function (s) { s.rest(); });
    h.busy = false;
  }
  draw(h);
}

/* Everything is written in steps too small to see (a fiftieth of a degree, a
   tenth of a px), so a curtain that is all but at rest writes nothing. */
function draw(h) {
  if (h.vacant) return;
  var s = h.said, u = h.u, most = reach(h);
  var v = (h.drag.x * 1.3 * u).toFixed(1) + 'px ' + (h.drop.x * u).toFixed(1) + 'px';
  if (v !== s.valance) h.valance.style.translate = s.valance = v;
  v = fine(soft(h.tl.x, most)) + 'deg';
  if (v !== s.left) h.left.style.rotate = s.left = v;
  v = fine(soft(h.tr.x, most)) + 'deg';
  if (v !== s.right) h.right.style.rotate = s.right = v;
}
function fine(d) { return (Math.round(d * 50) / 50).toFixed(2); }

/* A push on the cloth. sway carries both hems to the right, part spreads
   them, and fall drops the valance: degrees and px a second. */
function push(h, sway, part, fall) {
  if (h.vacant || !M.full()) return;
  h.tl.v += part - sway;
  h.tr.v += -part - sway * 1.15;
  h.drop.v += fall || 0;
  wake(h);
}
function later(h, ms, fn) {
  setTimeout(function () { if (h.on && M.awake()) fn(h); }, Math.max(0, ms));
}

/* ---- the pointer ----------------------------------------------------------
   Only the curtain it is crossing knows of it: the air it drags along
   brushes the cloth. */
function follow(e) {
  var x = e.pageX, y = e.pageY, dx = px === null ? 0 : x - px;
  px = x;
  if (e.pointerType === 'touch' || !dx || !M.awake()) return;
  each(function (h) {
    if (Math.abs(x - h.x) < h.w * 0.5 && Math.abs(y - h.y) < h.h * 0.5)
      push(h, Math.max(-90, Math.min(90, dx)) * 0.028, 0);
  });
}

/* ---- light on the arcs ---------------------------------------------------
   By night the coves are lamp troughs, one to an arc, and a chase runs down
   them from the outermost in to the fanlight. By day no lamp is lit, and
   the sun slides once over the gilding instead. */
function lamps(h) {
  var out = [].slice.call(h.el.querySelectorAll('.lit.cove'));
  out.push(h.el.querySelector('.fg-lit'));
  return out;
}
/* The lamps burn low by law, too low for a dip in them to be seen from a
   chair, so the chase is a second light: each cove's own arc drawn again
   brighter, between the portal and the face, put in for the one run. */
function surge(h, wait, gap, len) {
  var ns = 'http://www.w3.org/2000/svg', box = document.createElementNS(ns, 'svg'), a = null;
  if (!M.full()) return;
  if (h.arcs) h.arcs.remove();
  h.arcs = box;
  box.setAttribute('class', 'gl-arcs fx');
  box.setAttribute('viewBox', '0 0 300 570');
  box.setAttribute('aria-hidden', 'true');
  [].forEach.call(h.el.querySelectorAll('.lit.cove'), function (c) {
    // Each arc is set back as far as the band it lies in.
    var g = c.cloneNode(true), at = c.parentNode.cloneNode(false);
    g.setAttribute('class', 'gl-arc');
    at.appendChild(g);
    box.appendChild(at);
  });
  h.shell.insertBefore(box, h.face);
  [].forEach.call(box.querySelectorAll('.gl-arc'), function (g, i) {
    a = M.play(g, [
      { opacity: 0, easing: 'cubic-bezier(.2,.7,.3,1)' },
      { opacity: 1, offset: 0.26, easing: 'cubic-bezier(.4,0,.6,1)' },
      { opacity: 0 }
    ], { duration: len, delay: wait + i * gap, fill: 'both' });
  });
  // The innermost is lit last, so it takes the drawing down with it.
  if (a) a.onfinish = a.oncancel = function () { box.remove(); };
  else box.remove();
}
function chase(h) {
  var now = performance.now();
  if (h.chased && now - h.chased < 1100) return;
  h.chased = now;
  if (!lamplit(h)) { sheen(h, 0); return; }
  var n = h.el.querySelectorAll('.lit.cove').length;
  surge(h, 0, 120, 500);
  M.play(h.el.querySelector('.fg-lit'), [{ opacity: 1 }, { opacity: 0.6, offset: 0.35 }, { opacity: 1 }],
    { duration: 620, delay: n * 60, easing: 'ease-in-out' });
}
/* Every arc struck in turn out of the dark, ending where the stylesheet's
   own fade (atrium.css, .lit) ends, so the handover shows nothing. */
function strike(h, wait) {
  if (!lamplit(h)) { sheen(h, wait); return; }
  var end = (parseFloat(h.el.style.getPropertyValue('--slot-delay')) || 0) + 1180;
  surge(h, wait, 130, 760);
  lamps(h).forEach(function (n, i) {
    var from = wait + i * 120, len = Math.max(420, end - from), up = 240 / len;
    M.play(n, [
      { opacity: 0, easing: 'ease-out' },
      { opacity: 1, offset: up, easing: 'ease-in-out' },
      { opacity: 0.6, offset: up * 1.5, easing: 'ease-in-out' },
      { opacity: 1, offset: Math.min(0.98, up * 2.3) },
      { opacity: 1 }
    ], { duration: len, delay: from, fill: 'backwards' });
  });
}
function fire(h) {
  if (!lamplit(h)) { sheen(h, 0); return; }
  surge(h, 90, 65, 520);
  lamps(h).forEach(function (n, i) {
    M.play(n, [
      { opacity: 0.1, easing: 'ease-in' },
      { opacity: 0.1, offset: 0.2, easing: 'ease-out' },
      { opacity: 1, offset: 0.5, easing: 'ease-in-out' },
      { opacity: 0.55, offset: 0.72, easing: 'ease-in-out' },
      { opacity: 1 }
    ], { duration: 420, delay: i * 65, fill: 'backwards' });
  });
}
/* Between the portal and the face, so it passes under the sign, the house
   and the apron and no light crosses their lettering. */
function sheen(h, wait) {
  if (night() || !M.full() || h.el.querySelector('.gl-sheen')) return;
  var box = document.createElement('div'), beam = document.createElement('i');
  box.className = 'gl-sheen fx';
  box.setAttribute('aria-hidden', 'true');
  box.appendChild(beam);
  h.shell.insertBefore(box, h.face);
  var a = M.play(beam, [
    { transform: 'translateX(-130%) skewX(-16deg)' },
    { transform: 'translateX(330%) skewX(-16deg)' }
  ], { duration: 1150, delay: wait, easing: 'cubic-bezier(.4,.05,.45,1)', fill: 'both' });
  a.onfinish = a.oncancel = function () { box.remove(); };
}

/* ---- the gate's beats --------------------------------------------------- */
var beats = {
  enter: function (h) {
    chase(h);
    // The contour curtain takes its swag (or the tied tabs take the air).
    push(h, 0, 2.2, -9);
  },
  leave: function (h) { push(h, 0, -2.4, 7); },
  press: function (h) { push(h, 0, 0, -16); },
  open: function (h) {
    h.open = true;
    h.slack = 1;
    wrap.classList.add('gl-dim');
    fire(h);
    // The rail whips the tabs apart and their hems are left behind.
    push(h, 0, -62, -26);
  },
  close: function (h) {
    h.open = false;
    if (!houses.some(function (o) { return o.open; })) wrap.classList.remove('gl-dim');
    push(h, 0, 34, 12);
    // They meet, and the weight carries on through the meeting line.
    later(h, 640, function () { push(h, 1.6, -3.2, 14); });
  },
  // The card is dropped on to its tacks and swings to rest.
  dark: function (h) {
    var n = h.el.querySelector('.g-notice');
    M.play(n, [{ translate: '0 -26px', opacity: 0, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { translate: '0 0', opacity: 1, offset: 0.75 }, { translate: '0 0', opacity: 1 }],
      { duration: 170 });
    M.play(n, M.ring('rotate', 'deg', 5, 3), { duration: 500 });
    push(h, 2.2, 0, 6);
  },
  state: function (h, d) {
    if (d.state === 'open') {
      M.play(h.el.querySelector('.lamp-d'), [{ scale: 1 }, { scale: 1.75, offset: 0.22 },
        { scale: 0.84, offset: 0.5 }, { scale: 1.1, offset: 0.75 }, { scale: 1 }],
        { duration: 620, easing: 'ease-out' });
      strike(h, 140);
      push(h, 0, 4, -8);
    } else if (d.state === 'dark') {
      push(h, 0, -3, 12);
    }
  }
};
M.hear('gate', function (d) {
  var h = d.el && of(d.el);
  if (!h || !beats[d.beat] || !M.full()) return;
  beats[d.beat](h, d);
});
/* ---- the throw ---------------------------------------------------------- */
M.hear('throw', function (d) {
  if (d.beat === 'pull') { each(function (h) { push(h, 0, 1.4, 0); }); return; }
  if (d.beat !== 'releaf') return;
  houses.forEach(function (h, i) {
    var lit = h.el.classList.contains('active');
    if (lit === h.on) return;
    h.on = lit;
    if (!lit) { push(h, 0, 5, -22); return; }
    if (!M.full()) return;
    var rise = Math.max(0, (h.el.riseAt || 0) - performance.now());
    if (!isFinite(rise)) rise = 0;
    strike(h, rise + 280);
    later(h, rise + 40, function () { push(h, i % 2 ? 5 : -5, -3, 26); });
  });
});

/* ---- live ---------------------------------------------------------------- */
function hush() { wrap.classList.toggle('gl-hush', !M.awake()); }

window.whenLive(function () {
  collect();
  // The doors have just swung to behind the reader: the draught reaches the
  // inner houses first and pushes each curtain outward from the axis.
  M.hear('live', function (d) {
    if (d.how !== 'landed') return;
    var mid = window.innerWidth / 2;
    each(function (h) {
      var far = Math.abs(h.x - mid), side = h.x < mid ? -1 : 1;
      later(h, 60 + far / mid * 420, function () { push(h, side * 6.5, 1.5, 16); });
    });
  });
  M.hear('layout', measure);
  if (M.fine) {
    window.addEventListener('pointermove', follow, { passive: true });
    root.addEventListener('pointerleave', function () { px = null; });
  }
  // The breath is CSS, and a loop under the scrim's blur is paid for in full.
  M.hear('ledger', hush);
  M.hear('prefs', hush);
  window.addEventListener('atrium:motionchange', function () {
    if (M.full()) return;
    // Everything back to the pose the stylesheet gives it.
    wrap.classList.remove('gl-dim');
    houses.forEach(function (h) {
      [h.drop, h.tl, h.tr, h.drag].forEach(function (s) { s.to = 0; s.rest(); });
      h.open = h.busy = false;
      h.slack = 0;
      draw(h);
    });
  });
});
})();
