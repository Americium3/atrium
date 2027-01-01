/* The living house (DESIGN.md v8): the room: rope, torchieres, streaks.
   What is built here hangs on what room.js and app.js build: they lay the
   wall and the floor again on a resize, and everything below is found and
   dressed again after them. Take this file away and the room stands still. */
(function () {
'use strict';
var M = window.Motion;
if (!M || !window.whenLive) return;
var root = document.documentElement;
var IN_OUT = 'cubic-bezier(.37,0,.63,1)', OUT = 'cubic-bezier(.2,.7,.3,1)';
var wall, floor, rail, streaks, ui = 1;
var ropes = [], flanks = [], lamps = [], loops = [], board = null, dial = null;

function find(sel, host) { return Array.prototype.slice.call((host || document).querySelectorAll(sel)); }
function night() { return root.dataset.theme === 'onyx'; }
function put(host, tag, cls) {
  var n = document.createElement(tag);
  n.className = 'fx ' + cls;
  n.setAttribute('aria-hidden', 'true');
  host.appendChild(n);
  return n;
}
/* A loop on the compositor. Every one leaves from the resting pose, so a room
   dressed again after a resize never jumps, and falls out of step with its
   neighbours by its own length and its own late start. A `dark` one is a
   lamp's, and stands by day: a loop on something that is not drawn is not
   the compositor's any more, and has the page run every frame for nothing. */
function loop(node, frames, ms, late, dark) {
  frames.forEach(function (f) { f.easing = IN_OUT; });
  var a = M.play(node, frames, { duration: ms, delay: late, iterations: Infinity });
  if (a) loops.push({ a: a, dark: dark });
  if (a && dark && !night()) a.pause();
}
function sync() {
  var on = M.awake();
  loops.forEach(function (l) { if (on && (!l.dark || night())) l.a.play(); else l.a.pause(); });
  pass.forEach(function (a) { if (a && a.playState !== 'finished') { if (on) a.play(); else a.pause(); } });
}

/* ---- the velvet rope -------------------------------------------------------
   Each rope is lifted out of the posts' drawing into a layer of its own,
   behind them. It hangs from two hooks on one level, so a skew and a stretch
   about that level swing the belly and leave both ends on the posts. The
   layer keeps the slow sway, the drawing inside it takes the knocks. */
function hang() {
  flanks.forEach(function (f) { if (f) f.drop(); });
  flanks = [];
  ropes = [];
  var svg = rail.querySelector('.st-ropes');
  svg = svg && svg.ownerSVGElement;
  if (!svg) return;
  // The drawing is a whole number of pixels high and the rail is not, so it is
  // drawn a hair under size, about its middle. Each rope keeps that same frame.
  var r = rail.getBoundingClientRect(), k = Math.min(1, r.height / svg.viewBox.baseVal.height);
  find('.st-span', svg).forEach(function (g) {
    var box = put(rail, 'div', 'rm-rope'), own = svg.cloneNode(false);
    rail.insertBefore(box, svg);
    own.style.transformOrigin = box.style.transformOrigin = '50% ' + (+g.dataset.hang.split(' ')[2] * k).toFixed(2) + 'px';
    own.appendChild(g);
    box.appendChild(own);
  });
  var left = r.left + window.scrollX, top = r.top + window.scrollY;
  find('.rm-rope', rail).forEach(function (box, i, all) {
    var at = box.querySelector('.st-span').dataset.hang.split(' ').map(Number), dir = i % 2 ? -1 : 1;
    ropes.push({ node: box.firstChild, x0: left + at[0], x1: left + at[1], y: top + at[2] + at[3] * 0.5,
                 side: at[0] < r.width / 2 ? 0 : 1, due: { wait: -1, blow: 0 },
                 swing: new M.Spring(23, 1.5), sag: new M.Spring(52, 3.2) });
    var a = 15 + (i * 37 % 6), pose = function (q, s, o) {
      return { transform: 'skewX(' + (q * a * dir).toFixed(2) + 'deg) scaleY(' + s + ')', offset: o };
    };
    loop(box, [pose(0, 1, 0), pose(1, 1.12, 0.17), pose(-0.8, 0.9, 0.38), pose(0.55, 1.14, 0.58),
               pose(-0.7, 0.94, 0.8), pose(0, 1, 1)], 11600 + (i * 2371) % 4700, (i * 830) % 2100);
  });
  flanks = [0, 1].map(function (side) {
    var on = ropes.filter(function (r) { return r.side === side; });
    return on.length ? string(on) : null;
  });
}
/* A knock runs on through the posts: each rope is drawn a little after the
   ropes beside it, so one brushed end stirs the whole flank. A flank is one
   swing, worked out ahead and played by the compositor (Motion.Sway). */
function string(flank) {
  var state = [];
  flank.forEach(function (r) { state.push(r.swing, r.sag, r.due); });
  return new M.Sway({
    parts: flank.map(function (r) { return [r.node, 'transform']; }),
    state: state,
    step: function (dt) {
      flank.forEach(function (r, i) {
        var a = flank[i - 1], b = flank[i + 1];
        if (r.due.wait >= 0 && (r.due.wait -= dt) < 0) knock(r, r.due.blow, Math.abs(r.due.blow) * 0.0125);
        r.swing.to = ((a ? a.swing.x : 0) + (b ? b.swing.x : 0)) * 0.2;
        r.swing.step(dt);
        r.sag.step(dt);
      });
    },
    still: function () {
      return flank.every(function (r) {
        return r.due.wait < 0 && r.swing.still(0.05) && r.sag.still(0.002) && Math.abs(r.swing.to) < 0.05;
      });
    },
    rest: function () {
      flank.forEach(function (r) { r.swing.to = 0; r.swing.rest(); r.sag.rest(); r.due.wait = -1; });
    },
    pose: function () {
      return flank.map(function (r) {
        return 'skewX(' + r.swing.x.toFixed(2) + 'deg) scaleY(' + (1 + r.sag.x).toFixed(4) + ')';
      });
    }
  });
}
function knock(r, swing, sag) {
  r.swing.v = Math.max(-230, Math.min(230, r.swing.v + swing));
  r.sag.v = Math.max(-2.8, Math.min(2.8, r.sag.v + sag));
}
/* The pointer brushes a rope with the way it moved since it was last seen,
   so a fast pass that leaves no event over the rope still catches it. */
var px = null, py = null;
function brush(x, y) {
  if (px !== null && M.awake()) {
    var dx = x - px, dy = y - py, reach = 40 * ui;
    ropes.forEach(function (r) {
      if (Math.max(x, px) < r.x0 || Math.min(x, px) > r.x1) return;
      var off = (py - r.y) * (y - r.y) <= 0 ? 0 : Math.min(Math.abs(py - r.y), Math.abs(y - r.y));
      if (off > reach) return;
      var near = 1 - off / reach;
      flanks[r.side].push(function () { knock(r, dx * 3.4 * near, dy * 0.034 * near); });
    });
  }
  px = x;
  py = y;
}

/* ---- the lamps ----------------------------------------------------------------
   .lamp's own opacity is the house lights' (--lamp-on), so a lamp is moved by
   what is laid on it: a warmth that breathes, a flash the current sends, and
   the dark it falls into while the blades are off. */
function dress(host, art, x, y) {
  var l = { x: x + window.scrollX, y: y + window.scrollY, i: lamps.length, fall: null };
  ['breath', 'surge', 'dim'].forEach(function (k) {
    find('.rm-' + k, host).forEach(function (n) { n.remove(); });
    l[k] = art(k);
  });
  lamps.push(l);
  var i = l.i;
  loop(l.breath, [{ opacity: 0, offset: 0 }, { opacity: 0.62, offset: 0.24 }, { opacity: 0.2, offset: 0.46 },
                  { opacity: 0.5, offset: 0.7 }, { opacity: 0, offset: 1 }],
    9200 + (i * 2371) % 4300, (i * 1370) % 4100, true);
}
function light() {
  lamps = [];
  find('.sconce', wall).forEach(function (s) {
    var r = s.querySelector('.sc-body').getBoundingClientRect();
    dress(s, function (k) { return put(s, 'i', 'rm-lamp rm-' + k); }, r.left + r.width / 2, r.top + r.height * 0.25);
  });
  find('.pier', wall).forEach(function (p) {
    var body = p.querySelector('.pr-body'), onyx = p.querySelector('.pr-onyx'), halo = p.querySelector('.pr-halo');
    var core = p.querySelector('.pr-lamp');
    if (!onyx || !halo || !core) return;
    var r = body.getBoundingClientRect();
    dress(p, function (k) {
      // the pier's own silhouette and its own bloom, cut again
      var s = body.cloneNode(false), d = ' d="' + onyx.getAttribute('d') + '"';
      s.setAttribute('class', 'fx rm-lamp rm-' + k);
      s.innerHTML = '<path class="rm-bloom"' + d + ' stroke-width="' + halo.getAttribute('stroke-width') +
          '" filter="' + halo.getAttribute('filter') + '"/>' +
        '<path class="rm-glass"' + d + '/>' +
        (k === 'dim' ? '' : '<path' + d + ' fill="' + core.getAttribute('fill') + '"/>');
      p.appendChild(s);
      return s;
    }, r.left + r.width / 2, r.top);
  });
}
/* When light.js's wave, thrown from the same place, reaches a lamp: its own
   law of travel solved for the time. */
function reached(l, from, ms) {
  var far = Math.hypot(Math.max(from.x, window.innerWidth - from.x), from.y);
  return ms * 1.35 * (1 - Math.pow(1 - Math.min(0.98, Math.hypot(l.x - from.x, l.y - from.y) / (far * 1.12)), 1 / 1.7));
}
function dip() {
  lamps.forEach(function (l) {
    l.fall = M.play(l.dim, [{ opacity: 0, easing: OUT }, { opacity: 0.86, offset: 0.03 }, { opacity: 0.8, offset: 0.85 }, { opacity: 0 }],
      { duration: 2800 });
  });
  sunk = M.play(streaks, [{ opacity: 1, easing: OUT }, { opacity: 0.4, offset: 0.03 }, { opacity: 0.4, offset: 0.85 }, { opacity: 1 }],
    { duration: 2800 });
}
var sunk = null;
function surge(from, ms) {
  lamps.forEach(function (l) {
    var late = reached(l, from, ms);
    if (l.fall && l.fall.playState === 'running') {
      l.fall.cancel();
      M.play(l.dim, [{ opacity: 0.8 }, { opacity: 0 }], { duration: 110, delay: late, fill: 'backwards' });
    }
    l.fall = null;
    M.play(l.surge, [{ opacity: 0, easing: OUT }, { opacity: 1, offset: 0.09, easing: IN_OUT }, { opacity: 0.42, offset: 0.27, easing: IN_OUT },
                     { opacity: 0.68, offset: 0.42, easing: IN_OUT }, { opacity: 0.16, offset: 0.72, easing: IN_OUT }, { opacity: 0 }],
      { duration: 1500, delay: late });
  });
  if (sunk && sunk.playState === 'running') {
    sunk.cancel();
    M.play(streaks, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 620, delay: 120, fill: 'backwards', easing: OUT });
  }
  sunk = null;
}

/* ---- the cornice and the day ------------------------------------------------- */
/* One glint at a time along the gilt, and by day one soft band of sun down
   the wall. Both lie under the pilasters and the bay plates, and above no
   lettering at all. Each of the five walls carries its own stretch of them,
   handed on at the corners: `at` and `run` are a wall's place on the way
   across the hall and its share of it. */
var walls = [], pass = [], glintT = 0, turns = 0;
function run(kind, dir, ms, top) {
  return walls.map(function (w) {
    var a = '-105% 0px', b = (100 * w.wide + 5) + '% 0px', from = dir < 0 ? 1 - w.at - w.run : w.at;
    return M.play(w[kind], [{ translate: dir < 0 ? b : a, opacity: top }, { translate: dir < 0 ? a : b, opacity: top }],
      { duration: Math.max(1, ms * w.run * 1.3), delay: ms * from * 0.8, easing: 'linear' });
  });
}
function glide(dir, ms) {
  pass.forEach(function (a) { if (a) a.cancel(); });
  pass = run('glint', dir, ms, 1);
}
function daylight(dir, ms, top) { if (!night()) run('sun', dir, ms, top); }
/* The band is as wide on every wall as on the canted ones. */
function measure() {
  var all = 0;
  walls = ['nw', 'west', 'far', 'east', 'ne'].map(function (n) {
    var f = wall.querySelector('.wall-fold[data-fold="' + n + '"]'), w = f ? f.clientWidth : 0;
    return { f: f, w: w };
  }).filter(function (w) { return w.w > 2; });
  var band = Math.min(window.innerWidth * 0.3, 620);
  walls.forEach(function (w) {
    w.at = all;
    all += w.w;
    ['glint', 'sun'].forEach(function (k) {
      var host = w.f.querySelector(k === 'glint' ? '.wall-cornice' : '.wall-bays');
      w[k] = w.f.querySelector('.rm-' + k) || put(host, 'div', 'rm-' + k);
      w[k].style.width = band + 'px';
    });
    w.wide = w.w / band;
  });
  walls.forEach(function (w) { w.at /= all; w.run = w.w / all; });
}
function again() {
  clearTimeout(glintT);
  if (!M.full()) return;
  glintT = setTimeout(function () {
    if (M.awake()) {
      var dir = turns++ % 2 ? -1 : 1;
      glide(dir, 7600);
      if (turns % 2) daylight(dir, 9000, 0.5);
    }
    again();
  }, 20000);
}

/* ---- dressing the room ----------------------------------------------------------- */
function strike() {
  loops.forEach(function (l) { l.a.cancel(); });
  loops = [];
  pass.forEach(function (a) { if (a) a.cancel(); });
  if (sunk) sunk.cancel();
  pass = [];
  sunk = null;
}
function build() {
  wall = document.getElementById('backwall');
  floor = document.getElementById('floorplane');
  rail = floor && floor.querySelector('.fl-rail');
  if (!wall || !rail || !M.full()) return;
  window.atRest(function () {
    strike();
    ui = parseFloat(getComputedStyle(root).getPropertyValue('--ui')) || 1;
    streaks = floor.querySelector('.fl-streaks');
    measure();
    hang();
    light();
    var b = document.querySelector('#signal-desk .assembly'), c = document.getElementById('clock');
    board = b && b.getBoundingClientRect();
    c = c && c.getBoundingClientRect();
    dial = c && { x: c.left + c.width / 2 + window.scrollX, y: c.top + c.height / 2 + window.scrollY };
  });
  sync();
}
var buildT = 0;
function rebuild() {
  clearTimeout(buildT);
  buildT = setTimeout(build, 90);
}
function jaw(side) {
  return board && { x: board.left + board.width * (side === 'bureau' ? 0.74 : 0.26) + window.scrollX,
                    y: board.top + board.height * 0.62 + window.scrollY };
}
/* The board's jolt goes out through the floor and takes the ropes in turn. */
function jolt(from, force, dir) {
  flanks.forEach(function (f, side) {
    if (f) f.push(function () {
      ropes.forEach(function (r) {
        if (r.side !== side) return;
        var away = Math.abs((r.x0 + r.x1) / 2 - from.x);
        r.due.wait = away * 0.32;
        r.due.blow = force * Math.max(0.35, 1 - away / 2600) * (dir || (side ? 1 : -1));
      });
    });
  });
}

whenLive(function () {
  build();
  again();
  // Whatever lays the aisles again hangs the rope again too, some of it
  // without a word (a face that loads late, a language).
  new MutationObserver(function () {
    if (rail.querySelector('.st-ropes .st-span')) rebuild();
  }).observe(rail, { childList: true });
  M.hear('layout', function (d) { if (!d.same) rebuild(); });
  window.addEventListener('resize', rebuild);

  window.addEventListener('pointermove', function (e) {
    brush(e.pageX, e.pageY);
  }, { passive: true });

  M.hear('throw', function (d) {
    var from = jaw(d.to), dir = d.to === 'bureau' ? 1 : -1;
    if (!from || !M.awake()) return;
    if (d.beat === 'break') {
      if (night()) dip();
      jolt(from, 80, -dir);
    }
    if (d.beat === 'make') {
      if (night()) surge(from, 920);
      daylight(dir, 1900, 1);
      jolt(from, 210, dir);
      glide(dir, 2100);
      again();
    }
  });
  M.hear('live', function (d) {
    if (d.how !== 'landed' || !dial || !M.awake()) return;
    if (night()) surge(dial, 1250);
    daylight(1, 2600, 1);
    jolt(dial, 110, 0);
  });
  M.hear('ledger', function (d) { if (d.beat === 'open' || d.beat === 'close') sync(); });
  M.hear('prefs', function (d) { if (d.beat === 'open' || d.beat === 'close') sync(); });
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('atrium:motionchange', function () {
    if (M.full()) { build(); again(); return; }
    clearTimeout(glintT);
    strike();
  });
});
})();
