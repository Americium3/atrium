/* The living house (DESIGN.md v8): the two wall cases.
   The needles ring like needles, the sky plate has weather in it, the sun
   rides its slot, the figures turn over on drums, the picture lamps feel the
   throw and the door's reflection moves with the reader.
   app.js says "reading" after every reading and "sky" after every plate it
   cuts; everything here is laid over what it drew and can be taken away.

   The cases hang only from 2800px up. Two states: `can` (live, full motion,
   the cases on the wall) decides whether our sheets are there at all, `on`
   (can, and nothing over the hall) whether anything on them runs. */
(function () {
'use strict';
var root = document.documentElement;
var SVG = 'http://www.w3.org/2000/svg';
var Motion = window.Motion;
var boards = [], concourse = null, wide = matchMedia('(min-width: 2800px)');
var can = false, on = false;
var loops = {};          // everything running or paused, by name

function mk(cls, tag) {
  var n = document.createElement(tag || 'i');
  n.className = cls;
  n.setAttribute('aria-hidden', 'true');
  return n;
}
function sv(tag, attrs, cls) {
  var n = document.createElementNS(SVG, tag);
  Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
  if (cls) n.setAttribute('class', cls);
  return n;
}
function night() { return root.dataset.theme !== 'ivory'; }

/* One animation per name: a new one takes the old one's place, and one made
   while the hall is covered waits for it. */
function hold(name, anim) {
  drop(name);
  if (!anim) return null;
  loops[name] = anim;
  if (!on) anim.pause();
  return anim;
}
function drop(name) {
  if (loops[name]) loops[name].cancel();
  delete loops[name];
}
/* A loop takes its phase from the wall clock, so the sheet app.js throws away
   every minute comes back where the last one was. */
function loop(name, node, frames, ms, shift) {
  var a = hold(name, Motion.play(node, frames, { duration: ms, iterations: Infinity }));
  if (a) a.currentTime = (Date.now() + (shift || 0)) % ms;
}

/* ---- the needles ---------------------------------------------------------
   The angle is app.js's, in --gauge under .wk-rotor's transform. What is
   added is the distance still to go, on the separate `rotate` property: a
   spring worked out ahead and handed to the compositor as samples, which is
   also how we know where a needle is when the next reading finds it moving. */
var dials = {};
var STEP = 40;                       // ms between samples
var OFF_X = 1.3, OFF_Y = 2.1;        // the shadow sheet's stand-off, in % (atrium.css)

function where(d) {
  if (!d.run || !d.run.anim) return { x: 0, v: 0 };
  var xs = d.run.xs, last = xs.length - 1;
  var at = (d.run.anim.currentTime || 0) / STEP;
  at = d.run.loop ? at % last : Math.min(at, last - 0.001);
  var i = Math.floor(at);
  return { x: xs[i] + (xs[i + 1] - xs[i]) * (at - i), v: (xs[i + 1] - xs[i]) / STEP * 1000 };
}
function drive(d, xs, round) {
  var opts = { duration: (xs.length - 1) * STEP, iterations: round ? Infinity : 1 };
  d.run = { xs: xs, loop: round, anim: null };
  d.rotors.forEach(function (n, k) {
    var shadow = n.classList.contains('nd-shadow');
    var a = hold(d.key + k, Motion.play(n, xs.map(function (x) {
      var f = { rotate: x.toFixed(3) + 'deg' };
      // `rotate` turns the stand-off along with the needle; this puts it
      // back, so the shadow falls the same way through the whole swing.
      if (shadow) {
        var r = x * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
        f.translate = (OFF_X - OFF_X * c + OFF_Y * s).toFixed(3) + '% ' +
                      (OFF_Y - OFF_X * s - OFF_Y * c).toFixed(3) + '%';
      }
      return f;
    }), opts));
    if (!shadow) d.run.anim = a;
  });
  if (!round && d.run.anim) d.run.anim.onfinish = function () { flutter(d); };
}
/* A small change rings half a dozen times and a long one arrives with a
   swing or two: the overshoot is held near fifteen degrees whatever the
   distance, as a damped movement's is. The stop pins bounce it. */
function swing(d, x, v) {
  var over = Math.min(0.56, 15 / Math.max(1, Math.abs(x)));
  var L = Math.log(over), z = -L / Math.sqrt(Math.PI * Math.PI + L * L);
  var k = 92, sp = new Motion.Spring(k, 2 * z * Math.sqrt(k), x);
  sp.v = v || 0;
  sp.to = 0;
  var xs = [x], lo = -122 - d.gauge, hi = 122 - d.gauge;
  for (var i = 0; i < 100 && !(i && sp.still(0.05)); i++) {
    sp.step(STEP);
    if (sp.x < lo) { sp.x = lo; sp.v *= -0.4; }
    if (sp.x > hi) { sp.x = hi; sp.v *= -0.4; }
    xs.push(sp.x);
  }
  xs.push(0);
  drive(d, xs, false);
}
/* At rest the pointer is never quite still, and a harder-worked machine
   shakes it more. It begins and ends at zero, where the swing left it. */
function flutter(d) {
  if (d.load === null) { d.run = null; drop(d.key + 0); drop(d.key + 1); return; }
  var amp = 0.12 + 0.7 * Math.pow(d.load / 100, 1.2);
  var n = 160 + d.i * 14, xs = [];    // 6.4 s and up, so no two dials agree
  for (var i = 0; i <= n; i++) {
    var a = i / n * Math.PI * 2;
    xs.push(amp * (0.5 * Math.sin(a) + 0.3 * Math.sin(a * 3) + 0.24 * Math.sin(a * (7 + d.i))));
  }
  drive(d, xs, true);
}
function kick(d, v) {
  if (!on || !d) return;
  var p = where(d);
  swing(d, p.x, p.v + v);
}
function kickAll(v) {
  Object.keys(dials).forEach(function (key, i) {
    setTimeout(function () { kick(dials[key], v); }, i * 45);
  });
}
/* A tap on the glass, as one taps a barometer: the needle jumps and the
   light on the crystal goes round with the knock. */
function tap(d, v) {
  if (!on) return;
  kick(d, v);
  hold(d.key + 'cap', Motion.play(d.cap, [
    { rotate: '0deg', easing: 'cubic-bezier(.2,.8,.3,1)' },
    { rotate: (v < 0 ? -26 : 26) + 'deg', offset: 0.32, easing: 'cubic-bezier(.45,0,.3,1)' },
    { rotate: '0deg' }
  ], { duration: 1300 }));
}
Motion.hear('reading', function (r) {
  if (r.key === 'tape') {
    r.el.querySelectorAll('.wk-sval').forEach(function (n, i) { figure('strip' + i, n); });
    return;
  }
  var d = dials[r.key];
  if (!d) {
    d = dials[r.key] = {
      // On its stop, which is where the drawing leaves it.
      key: r.key, i: Object.keys(dials).length, gauge: -120, load: null, run: null,
      rotors: [].slice.call(r.el.querySelectorAll('.wk-rotor')), cap: r.el.querySelector('.wk-cap')
    };
    r.el.addEventListener('pointerenter', function (e) { tap(d, e.movementX < 0 ? -95 : 95); });
    r.el.addEventListener('pointerdown', function () { tap(d, 150); });
  }
  var p = on ? where(d) : { x: 0, v: 0 }, gone = d.gauge - r.gauge;
  var woke = (d.load === null) !== (r.pct === null);
  d.gauge = r.gauge;
  d.load = r.pct;
  if (!on) { d.run = null; drop(d.key + 0); drop(d.key + 1); }
  else if (gone || woke) swing(d, p.x + gone, p.v);
  figure(r.key, r.el.querySelector('.wk-read'));
});

/* ---- the figures ----------------------------------------------------------
   A digit that changed turns over on a drum, through the digits between. The
   new text is already in the page and stays there, unseen under the drum's
   window, so nothing moves on the line and a reader hears only the figure. */
var said = {};
function figure(name, node) {
  if (!node) return;
  var now = node.textContent, was = said[name];
  said[name] = now;
  if (on && was !== undefined && was !== now) roll(node, was, now);
}
function drum(was, now, down) {
  var rows = [was], n = +now;
  if (/\d/.test(was)) {
    for (var x = +was; x !== n;) { x = (x + (down ? 9 : 1)) % 10; rows.push(x); }
  } else rows.push(now);
  if (down) rows.reverse();
  var far = '0 ' + (-100 * (rows.length - 1) / rows.length).toFixed(3) + '%';
  var cell = mk('cs-digit', 'span'), win = mk('cs-window fx'), reel = mk('cs-reel');
  cell.removeAttribute('aria-hidden');
  var real = document.createElement('span');
  real.className = 'cs-under';
  real.textContent = now;
  reel.textContent = rows.join('\n');
  reel.style.translate = down ? '0 0%' : far;     // the finished pose
  win.appendChild(reel);
  cell.appendChild(real);
  cell.appendChild(win);
  return { cell: cell, reel: reel, from: down ? far : '0 0%', to: reel.style.translate, n: rows.length };
}
function roll(node, was, now) {
  var a = was.split(/(\s+)/), b = now.split(/(\s+)/), like = a.length === b.length;
  var frag = document.createDocumentFragment(), drums = [];
  b.forEach(function (word, i) {
    var old = like ? a[i] : '';
    if (word === old || !/\d/.test(word)) { frag.appendChild(document.createTextNode(word)); return; }
    var down = parseFloat(word.replace(/[^\d.]/g, '')) < parseFloat(old.replace(/[^\d.]/g, ''));
    for (var j = 0; j < word.length; j++) {
      var o = old.charAt(old.length - word.length + j);
      if (!/\d/.test(word.charAt(j)) || o === word.charAt(j)) {
        frag.appendChild(document.createTextNode(word.charAt(j)));
        continue;
      }
      var dr = drum(o || ' ', word.charAt(j), down);
      drums.push(dr);
      frag.appendChild(dr.cell);
    }
  });
  if (!drums.length) return;
  node.textContent = '';
  node.appendChild(frag);
  var left = drums.length;
  drums.reverse().forEach(function (dr, i) {      // the units turn first
    var an = Motion.play(dr.reel, [{ translate: dr.from }, { translate: dr.to }],
      { duration: 420 + dr.n * 60, delay: i * 70, fill: 'backwards', easing: 'cubic-bezier(.3,.1,.2,1)' });
    var done = function () {
      // Plain text again, unless the next reading already wrote over it.
      if (!--left && dr.cell.parentNode === node) node.textContent = now;
    };
    if (an) an.onfinish = an.oncancel = done; else done();
  });
}

/* ---- the sky plate --------------------------------------------------------
   One sheet over the plate, measured from the plate's own centre in its own
   units, and handed from each minute's plate to the next. */
var plate = null, sheet = null, meteorT = null;

function lay(n, g, x, y, w, h) {       // a box in plate units, from the centre
  n.style.left = 'calc(50% + ' + ((x - g.W / 2) * g.ppu).toFixed(2) + 'px)';
  n.style.top = 'calc(50% + ' + ((y - g.H / 2) * g.ppu).toFixed(2) + 'px)';
  n.style.width = (w * g.ppu).toFixed(2) + 'px';
  n.style.height = (h * g.ppu).toFixed(2) + 'px';
}
function starAt(n) {
  if (n.tagName === 'circle') return [+n.getAttribute('cx'), +n.getAttribute('cy'), +n.getAttribute('r')];
  var xs = n.getAttribute('d').match(/-?[\d.]+/g).map(Number), x = 0, y = 0;
  for (var i = 0; i < xs.length; i += 2) { x += xs[i]; y += xs[i + 1]; }
  return [x / (xs.length / 2), y / (xs.length / 2), 1.7];
}
/* Twinkling the leaf stars themselves would repaint the whole enamel under
   its soft-light glaze. They stay leaf, and a brighter glint comes and goes
   over each: six sheets of three, none in step. */
function stars(box, g, horizonY, host) {
  var top = g.cy - g.ry, high = horizonY - top, sheets = [];
  for (var s = 0; s < 6; s++) {
    var n = sv('svg', { viewBox: (g.cx - g.rx) + ' ' + top + ' ' + 2 * g.rx + ' ' + high }, 'cs-glints');
    lay(n, g, g.cx - g.rx, top, 2 * g.rx, high);
    sheets.push(n);
    box.appendChild(n);
  }
  [].forEach.call(host.querySelectorAll('.sk-stars > *'), function (leaf, i) {
    var p = starAt(leaf), r = 2 + p[2] * 1.7, w = r * 0.12, d = '';
    [[0, -r], [w, -w], [r, 0], [w, w], [0, r], [-w, w], [-r, 0], [-w, -w]].forEach(function (q, k) {
      d += (k ? 'L' : 'M') + (p[0] + q[0]).toFixed(2) + ' ' + (p[1] + q[1]).toFixed(2);
    });
    var into = sheets[(i * 5) % 6];
    into.appendChild(sv('circle', { cx: p[0], cy: p[1], r: (r * 0.62).toFixed(2) }, 'gl-air'));
    into.appendChild(sv('circle', { cx: p[0], cy: p[1], r: (0.5 + p[2] * 0.35).toFixed(2) }));
    into.appendChild(sv('path', { d: d + 'Z' }));
  });
  sheets.forEach(function (n, s) {
    // Quick to catch the light, slow to lose it, and dark for a while.
    loop('star' + s, n, [
      { opacity: 0, offset: 0, easing: 'ease-in-out' },
      { opacity: 0.95, offset: 0.16 + s * 0.02, easing: 'ease-in-out' },
      { opacity: 0.25, offset: 0.36, easing: 'ease-in-out' },
      { opacity: 0.6, offset: 0.48, easing: 'ease-in-out' },
      { opacity: 0, offset: 0.78 },
      { opacity: 0, offset: 1 }
    ], 6100 + s * 830, s * 2370);
  });
}
function meteor() {
  if (!on || !sheet || !night()) return;
  var n = sheet.meteor, lean = Math.random() < 0.5 ? -1 : 1, slope = 14 + Math.random() * 16;
  n.style.left = (lean > 0 ? 12 + Math.random() * 30 : 58 + Math.random() * 30) + '%';
  n.style.top = (8 + Math.random() * 24) + '%';
  n.style.rotate = (lean > 0 ? slope : 180 - slope) + 'deg';
  // The translate is in the hall's axes, so it is worked out along the lean.
  var run = sheet.g.rx * sheet.g.ppu * 0.95, a = slope * Math.PI / 180;
  hold('meteor', Motion.play(n, [
    { translate: '0 0', opacity: 0, scale: '0.2 1' },
    { opacity: 1, scale: '1 1', offset: 0.25 },
    { opacity: 0.9, offset: 0.6 },
    { translate: (lean * run * Math.cos(a)).toFixed(1) + 'px ' + (run * Math.sin(a)).toFixed(1) + 'px', opacity: 0, scale: '0.7 1' }
  ], { duration: 950, easing: 'cubic-bezier(.3,.2,.5,1)' }));
}
function armMeteor(ms) {
  clearTimeout(meteorT);
  if (!on || !night()) return;
  meteorT = setTimeout(function () { meteor(); armMeteor(60000 + Math.random() * 60000); }, ms);
}

/* The bead. app.js's own is one more shape in the plate, and moving it
   repaints the plate; the same drawing on a sheet of its own rides the slot
   along the ring's curve, never across it. */
function ringAt(g, deg) {
  var a = deg * Math.PI / 180;
  return ((g.cx + g.rx * Math.sin(a) - g.W / 2) * g.ppu).toFixed(2) + 'px ' +
         ((g.cy - g.ry * Math.cos(a) - g.H / 2) * g.ppu).toFixed(2) + 'px';
}
function ride(phi) {
  var g = sheet.g, from = sheet.phi, run = loops.ride;
  if (run && run.effect) {
    var done = run.effect.getComputedTiming().progress;
    if (done !== null) from = sheet.from + (sheet.phi - sheet.from) * done;
  }
  drop('ride');
  sheet.phi = phi;
  sheet.sun.style.translate = ringAt(g, phi);
  // Midnight is the ring's seam: the bead goes on through it, not back round.
  while (from - phi > 180) from -= 360;
  if (!on || Math.abs(phi - from) < 0.02) return;
  sheet.from = from;
  var n = Math.max(2, Math.ceil(Math.abs(phi - from) / 4)), frames = [];
  for (var i = 0; i <= n; i++) frames.push({ translate: ringAt(g, from + (phi - from) * i / n) });
  hold('ride', Motion.play(sheet.sun, frames, {
    duration: Math.min(3200, 1200 + Math.abs(phi - from) * 14), easing: 'cubic-bezier(.4,0,.15,1)'
  }));
}

function cut(p, host, key) {
  var g = p.g, box = mk('cs-sky fx', 'div'), i;
  lift();
  sheet = { el: box, key: key, g: g, phi: p.phi, from: p.phi };
  // The sky over the horizon, inside the bezel: what drifts or falls is
  // clipped to the enamel it is in.
  var top = g.cy - g.ry, heaven = mk('cs-heaven', 'div');
  lay(heaven, g, g.cx - g.rx, top, 2 * g.rx, p.horizonY - top);
  heaven.style.clipPath = 'ellipse(' + (g.rx * g.ppu).toFixed(1) + 'px ' + (g.ry * g.ppu).toFixed(1) +
    'px at 50% ' + (g.ry * g.ppu).toFixed(1) + 'px)';
  box.appendChild(heaven);
  if (night()) {
    stars(box, g, p.horizonY, host);
    sheet.meteor = heaven.appendChild(mk('cs-meteor'));
  } else {
    for (i = 0; i < 3; i++) {
      var c = heaven.appendChild(mk('cs-cirrus cs-cirrus-' + i));
      loop('cloud' + i, c, [{ translate: '-110% 0' }, { translate: '210% 0' }], 46000 + i * 17000, i * 21000);
    }
  }
  // The halo keeps inside the bezel's own width near the crossings, where
  // RISE and SET stand; elsewhere there is only enamel round it.
  var R = Math.min(Math.abs(p.phi - p.half), Math.abs(p.phi + p.half)) > 28 ? 19 : 10;
  sheet.sun = box.appendChild(mk('cs-sun' + (p.up ? '' : ' down'), 'div'));
  var halo = sheet.sun.appendChild(mk('cs-halo'));
  halo.style.width = halo.style.height = (2 * R * g.ppu).toFixed(1) + 'px';
  halo.style.margin = (-R * g.ppu).toFixed(1) + 'px';
  loop('halo', halo, [
    { opacity: 0.4, scale: '0.78', easing: 'ease-in-out' },
    { opacity: 1, scale: '1', easing: 'ease-in-out' },
    { opacity: 0.4, scale: '0.78' }
  ], 6400);
  // .al-arc is what the bead's colours in palace-cabinetry.css hang from.
  var bead = sv('svg', { viewBox: '-12 -12 24 24' }, 'al-arc cs-bead-on');
  bead.style.width = bead.style.height = (24 * g.ppu).toFixed(1) + 'px';
  bead.style.margin = (-12 * g.ppu).toFixed(1) + 'px';
  window.Cabinet.sunBead(bead, 0, 0, p.up);
  sheet.sun.appendChild(bead);
}
function lift() {
  if (!sheet) return;
  Object.keys(loops).forEach(function (n) { if (/^(star|cloud|halo|ride|meteor)/.test(n)) drop(n); });
  if (sheet.el.parentNode) sheet.el.parentNode.classList.remove('cs-own');
  sheet.el.remove();
  sheet = null;
}
function layPlate(first) {
  if (!can || !plate) return;
  var p = plate.plate, host = plate.el;
  if (!p) { lift(); return; }
  var g = p.g, key = [g.W, g.H, g.ppu.toFixed(3), p.horizonY.toFixed(1), root.dataset.theme, p.up].join();
  var phi = sheet ? sheet.phi : p.phi;
  if (!sheet || sheet.key !== key) cut(p, host, key);
  sheet.phi = phi;
  // On the first showing the sun comes round to now from where its half of
  // the day began.
  if (first) sheet.phi = p.up ? -p.half : p.phi > 0 ? p.half : -180;
  host.classList.add('cs-own');
  host.appendChild(sheet.el);
  ride(p.phi);
}

/* ---- the moon -------------------------------------------------------------
   The seas go on a sheet of their own between the lit ball and the crystal.
   The clip is the terminator, on the sheet's parent, and stands still while
   they rock under it. */
function moon() {
  var disc = document.querySelector('#al-tape .al-disc');
  if (!can || !disc || disc.parentNode.classList.contains('cs-orb')) return;
  var seas = disc.querySelector('.mn-maria'), edge = disc.querySelector('#mn-clip path');
  if (!seas || !edge) return;
  // M 0 -r A r r 0 0 1 0 r A x r 0 0 s 0 -r Z (moonDisc). Every point it
  // names is on the axis, so the waning moon's mirror is the two sweeps.
  var q = edge.getAttribute('d').match(/-?[\d.]+/g).map(Number);
  var r = q[2], half = r + 6, wane = edge.hasAttribute('transform') ? 1 : 0;
  var orb = mk('cs-orb', 'span'), lit = mk('cs-seas fx', 'span');
  lit.style.width = lit.style.height = 2 * half + 'px';
  lit.style.margin = -half + 'px';
  lit.style.clipPath = 'path("M ' + half + ' ' + (half - r) +
    ' A ' + r + ' ' + r + ' 0 0 ' + (1 ^ wane) + ' ' + half + ' ' + (half + r) +
    ' A ' + q[9] + ' ' + r + ' 0 0 ' + (q[13] ^ wane) + ' ' + half + ' ' + (half - r) + ' Z")';
  var view = { viewBox: disc.getAttribute('viewBox') };
  var under = sv('svg', view), over = sv('svg', view, 'al-disc cs-orb-top');
  seas.removeAttribute('clip-path');
  under.appendChild(seas);
  lit.appendChild(under);
  ['.m-bezel', '.mn-xtal', '.d-glint'].forEach(function (s) {
    [].forEach.call(disc.querySelectorAll(s), function (n) { if (n.tagName !== 'stop') over.appendChild(n); });
  });
  disc.parentNode.insertBefore(orb, disc);
  orb.appendChild(disc);
  orb.appendChild(lit);
  orb.appendChild(over);
  loop('moon', under, [
    { rotate: '-9deg', translate: '-4% 1.5%', easing: 'ease-in-out' },
    { rotate: '3deg', translate: '1% -2.5%', easing: 'ease-in-out' },
    { rotate: '9deg', translate: '4.5% 0.5%', easing: 'ease-in-out' },
    { rotate: '-2deg', translate: '-0.5% 3%', easing: 'ease-in-out' },
    { rotate: '-9deg', translate: '-4% 1.5%' }
  ], 28000);
}

Motion.hear('sky', function (s) {
  plate = s;
  layPlate();
  moon();
  document.querySelectorAll('#al-tape .al-sval, #al-read .al-vval').forEach(function (n, i) {
    figure('almanac' + i, n);
  });
});

/* ---- the picture lamps ----------------------------------------------------
   They are on the hall's one circuit: they strike when the hall goes live,
   sag when the throw breaks the contact and surge when it makes. */
function lamps(name, levels, ms, gap) {
  if (!on || !night()) return;
  boards.forEach(function (b, k) {
    ['.cs-cone', '.cs-pool', '.la-spill', '.la-slot'].forEach(function (s, i) {
      hold('lamp' + k + i, Motion.play(b.querySelector(s), levels.map(function (l) {
        // The tube itself never goes quite out: it is glowing glass.
        return { offset: l[0], opacity: i === 3 ? 0.3 + l[1] * 0.7 : l[1] };
      }), { duration: ms, delay: k * gap }));
    });
    if (name === 'break') return;
    hold('flare' + k, Motion.play(b.querySelector('.cs-flare'),
      [{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 0.35, offset: 0.3 }, { opacity: 0 }],
      { duration: 900, delay: k * gap + (name === 'live' ? ms * 0.55 : 40) }));
  });
}
var STRIKE = [[0, 1], [0.03, 0.1], [0.13, 0.1], [0.15, 0.62], [0.2, 0.2], [0.33, 0.16], [0.36, 0.8],
  [0.42, 0.38], [0.52, 0.5], [0.56, 1], [0.64, 0.72], [1, 1]];
// Brings itself back if the contact is never made.
var SAG = [[0, 1], [0.05, 0.4], [0.09, 0.62], [0.16, 0.14], [0.75, 0.18], [1, 1]];
var SURGE = [[0, 0.16], [0.1, 1], [0.2, 0.55], [0.32, 1], [1, 1]];

/* ---- the door's glass -----------------------------------------------------
   The reflection is the room's, so it goes the other way from the reader.
   The knock of the throw shakes it. */
var bands = [], glass = new Motion.Spring(70, 8.5, 0), span = innerWidth;
var slide = Motion.job(function (dt) {
  if (!on) return false;
  var x = glass.step(dt).toFixed(2) + 'px';
  bands.forEach(function (n) { n.style.translate = x; });
  return !glass.still(0.05);
});
function knock(v) { if (on) { glass.v += v; slide(); } }

/* ---- hanging and taking down ---------------------------------------------- */
function dress() {
  boards.forEach(function (b) {
    var r = b.querySelector('.cs-reflect'), top = b.querySelector('.cs-top');
    if (r && !r.firstChild) {
      r.classList.add('cs-loose');
      bands.push(r.appendChild(mk('cs-band fx')));
    }
    if (top && !top.querySelector('.cs-flare')) top.appendChild(mk('cs-flare fx'));
  });
}
function check() {
  var b = boards[0];
  can = Motion.full() && wide.matches && !!b && b.dataset.fold !== 'away' &&
        concourse.dataset.aisles !== 'shut';
  var was = on;
  on = can && Motion.awake() && !b.closest('[inert]');
  if (!can) {
    // The hall as app.js drew it, with nothing of ours over it.
    lift();
    Object.keys(loops).forEach(drop);
    Object.keys(dials).forEach(function (k) { dials[k].run = null; });
    bands.forEach(function (n) { n.style.translate = ''; });
  }
  if (on === was) return;
  Object.keys(loops).forEach(function (n) {
    if (on && loops[n].playState === 'paused') loops[n].play();
    else if (!on && loops[n].playState === 'running') loops[n].pause();
  });
  if (!on) { clearTimeout(meteorT); return; }
  dress();
  if (!sheet) layPlate();
  moon();
  Object.keys(dials).forEach(function (k) { if (!dials[k].run) flutter(dials[k]); });
  armMeteor(20000 + Math.random() * 40000);
}

window.whenLive(function () {
  boards = ['works', 'almanac'].map(function (id) { return document.getElementById(id); });
  concourse = document.getElementById('concourse');
  if (!boards[0] || !boards[1] || !concourse) { boards = []; return; }
  check();
  if (on) {
    layPlate(true);
    lamps('live', STRIKE, 1500, 260);
    kickAll(120);
    knock(240);
  }
  var eye = new MutationObserver(check);
  boards.concat(concourse).forEach(function (n) {
    eye.observe(n, { attributes: true, attributeFilter: ['data-fold', 'data-aisles', 'inert'] });
  });
  // The plate's sky is another sky by the other light.
  new MutationObserver(function () { layPlate(); armMeteor(30000); })
    .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  ['ledger', 'prefs', 'layout', 'motionchange'].forEach(function (n) { Motion.hear(n, check); });
  document.addEventListener('visibilitychange', check);
  wide.addEventListener('change', check);
  window.addEventListener('resize', function () { span = innerWidth; });

  Motion.hear('throw', function (d) {
    if (d.beat === 'break') { lamps('break', SAG, 1300, 0); kickAll(-60); }
    if (d.beat === 'make') { lamps('make', SURGE, 800, 0); kickAll(85); knock(320); }
  });
  // The bell is heavy enough to feel through the wall.
  Motion.hear('hour', function () { kickAll(32); knock(90); });
  // Something fell to earth: a dispatch.
  Motion.hear('dispatch', meteor);
  if (Motion.fine) {
    window.addEventListener('pointermove', function (e) {
      if (!on) return;
      glass.to = (0.5 - e.clientX / span) * 44;
      slide();
    }, { passive: true });
  }
});
})();
