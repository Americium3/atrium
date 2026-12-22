/* The living house (DESIGN.md v8): the masthead.
   The lantern in the crown and its searchlights, the light that runs along
   the two gilt mouldings, the word that lights letter by letter, and the
   three medallions that turn under the hand. Everything drawn here is
   scenery laid over parts that already stand; the drawing itself is
   room.js's. */
(function () {
'use strict';

var M = window.Motion, root = document.documentElement;
var $ = function (s, c) { return (c || document).querySelector(s); };
var SINE = 'cubic-bezier(.37,0,.63,1)';

/* Every part of ours is scenery: hidden from speech, dead to the pointer,
   and named .fx so motion.js can stop it. */
function part(host, cls, before) {
  var e = document.createElement('div');
  e.className = 'fx lm ' + cls;
  e.setAttribute('aria-hidden', 'true');
  if (before) host.insertBefore(e, before); else host.appendChild(e);
  return e;
}
function night() { return root.dataset.theme === 'onyx'; }
function day() { return !night(); }

/* ---- idle loops -----------------------------------------------------------
   The browser runs them, so they have to be told when to stop: behind the
   Ledger and Preferences, in a hidden tab, in the other half of the day,
   and for good under reduced motion. */
var loops = [];
function loop(node, frames, opts, when) {
  loops.push({ node: node, frames: frames, opts: opts, when: when, a: null });
}
function tend() {
  loops.forEach(function (l) {
    if (!M.full() || (l.when && !l.when())) {
      if (l.a) { l.a.cancel(); l.a = null; }
    } else if (!M.awake()) {
      if (l.a) l.a.pause();
    } else if (l.a) {
      l.a.play();
    } else {
      l.a = l.node.animate(l.frames, l.opts);
    }
  });
}
window.whenLive(function () {
  var mast = $('#masthead');
  var fascia = mast && $('.m-fascia', mast), crown = mast && $('.m-crown', mast);
  if (!mast || !fascia || !crown) return;
  var under = $('.m-underline', mast), h1 = $('.m-title h1', mast);

  /* ---- measures ---- read after a layout, never in a frame ------------- */
  var box = { u: 1, vw: 0 };
  function measure() {
    var u = parseFloat(getComputedStyle(root).getPropertyValue('--ui')) || 1;
    box.u = u;
    box.vw = document.documentElement.clientWidth;
    aim();
    lettering();
    tend();
  }
  var measureT = 0;
  function measureSoon() {
    clearTimeout(measureT);
    measureT = setTimeout(measure, 140);
  }

  /* ==== THE CROWN =========================================================
     A lantern that breathes and a fan of beams that turn behind it. Nothing
     is animated inside the crown's own drawing (its bloom is a blur under a
     blend): the light is laid over it and behind it as layers. */
  var beams = part(fascia, 'mf-beams', $('.mf-crest', fascia));
  var halo = part(fascia, 'mf-halo', beams);
  /* A flare never plays on a part that is already looping on the same
     property: Chrome takes the loop off the compositor for it and does not
     put it back, and one lantern then held the main thread at every frame
     for good. What flares is a second one laid over the first. */
  var blaze = part(fascia, 'mf-halo', beams);
  var lamp = part(crown, 'mc-lit lamp');
  var core = part(lamp, 'mc-core'), hot = part(lamp, 'mc-hot');
  var pane = part(crown, 'mc-pane'), shine = part(pane, 'mc-shine'), glint = part(pane, 'mc-shine');
  // [bearing from the horizon, how far it swings, how long it takes]
  var FAN = [[-7, 5, 12000], [-26, 8, 9500], [-47, 9, 13500], [-133, -9, 11000], [-154, -8, 14500], [-173, -5, 10500]];
  var arms = FAN.map(function (b, i) {
    var arm = part(beams, 'mb-arm'), beam = part(arm, 'mb');
    arm.style.transform = 'rotate(' + b[0] + 'deg)';
    function standing() { return !crown.classList.contains('stowed'); }
    loop(beam, [{ rotate: -b[1] + 'deg', easing: SINE }, { rotate: b[1] + 'deg', easing: SINE }, { rotate: -b[1] + 'deg' }],
      { duration: b[2], iterations: Infinity, delay: -b[2] * ((i * 0.37) % 1) }, standing);
    return { el: arm, way: b[1] < 0 ? 1 : -1 };
  });
  loop(core, [{ opacity: 0.12, easing: SINE }, { opacity: 0.72, easing: SINE }, { opacity: 0.12 }],
    { duration: 7000, iterations: Infinity }, night);
  loop(halo, [{ opacity: 0.3, easing: SINE }, { opacity: 0.85, easing: SINE }, { opacity: 0.3 }],
    { duration: 7000, iterations: Infinity }, night);
  // By day the same glass is dark, and the sky slides across it.
  loop(shine, [{ translate: '-130% 0' }, { translate: '130% 0', offset: 0.34 }, { translate: '130% 0' }],
    { duration: 11000, iterations: Infinity, easing: 'linear' }, day);

  /* The beam, worked out once a theme: bright at the lantern, spreading and
     thinning with distance, soft at both flanks, and gone before its end.
     A gradient cannot spread, and a mask turned every frame costs a surface
     each. The last level is dithered, or the long fade bands on the black
     stone. */
  function beamPicture(r, g, b) {
    var W = 400, H = 84, c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    var x2 = c.getContext('2d'), im = x2.createImageData(W, H), d = im.data, seed = 7;
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var t = (x + 0.5) / W, half = 1.5 + t * H * 0.36;
        var v = (y + 0.5 - H / 2) / half;
        var a = Math.exp(-v * v * 1.6) * Math.pow(1 - t, 1.35) * Math.min(1, t * 7) * (0.55 + 0.45 / (1 + t * 5));
        seed = (seed * 16807) % 2147483647;
        var i = (y * W + x) * 4;
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
        d[i + 3] = Math.max(0, a * 255 + seed / 2147483647 - 0.5);
      }
    }
    x2.putImageData(im, 0, 0);
    return 'url(' + c.toDataURL() + ')';
  }
  var pictures = {};
  function aim() {
    if (crown.classList.contains('stowed')) return;
    var mr = mast.getBoundingClientRect(), cr = crown.getBoundingClientRect();
    var title = $('.m-title', mast).getBoundingClientRect();
    var date = $('#dateline'), right = date && date.offsetWidth ? date : $('.m-right', mast);
    var mid = mr.left + mr.width / 2;
    // The beams may reach as far as the nearer lettering, and are spent
    // before it: no light crosses a word.
    var reach = Math.max(0, Math.min(mid - title.right, right.getBoundingClientRect().left - mid) - 14 * box.u);
    beams.style.setProperty('--reach', reach.toFixed(1) + 'px');
    beams.style.setProperty('--sill', (mr.bottom - cr.bottom + cr.height * 0.36).toFixed(1) + 'px');
    [halo, blaze].forEach(function (e) { e.style.setProperty('--sill', (mr.bottom - cr.bottom + cr.height * 0.36).toFixed(1) + 'px'); });
  }
  function paintBeams() {
    var k = root.dataset.theme;
    if (!pictures[k]) pictures[k] = night() ? beamPicture(255, 226, 172) : beamPicture(255, 253, 246);
    beams.style.setProperty('--beam', pictures[k]);
  }
  /* The searchlights thrown wide and back, and the lantern at full. */
  function flare(ms) {
    if (crown.classList.contains('stowed')) return;
    var o = { duration: ms || 1900, easing: 'cubic-bezier(.2,.7,.3,1)' };
    M.play(hot, [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1.12, offset: 0.1 }, { opacity: 0, scale: 1.3 }], o);
    M.play(beams, [{ opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.35 }], o);
    M.play(blaze, [{ opacity: 0 }, { opacity: 0.65, offset: 0.1 }, { opacity: 0.65, offset: 0.3 }, { opacity: 0 }], o);
    arms.forEach(function (a, i) {
      M.play(a.el, [
        { rotate: '0deg', easing: 'cubic-bezier(.2,.8,.3,1)' },
        { rotate: a.way * (9 + (i % 3) * 5) + 'deg', offset: 0.32, easing: SINE },
        { rotate: '0deg' }
      ], { duration: (ms || 1900) * 1.25 });
    });
    if (day()) M.play(glint, [{ translate: '-130% 0' }, { translate: '130% 0' }], { duration: 900, easing: SINE });
  }

  /* ==== THE GILT SWEEP ====================================================
     A lamp carried past a rolled moulding shows as one bright point running
     along its bead: out along the crest, home along the underline. */
  var crestRun = part(fascia, 'mf-gleam');
  var underRun = part(part(under, 'mu-slot'), 'mu-gleam');
  function sweep() {
    var len = 360 * box.u, far = box.vw, ms = 900 + far * 0.38;
    var e = 'cubic-bezier(.45,.05,.4,1)';
    M.play(crestRun, [
      { translate: -len + 'px', opacity: 1 }, { translate: far + 'px', opacity: 1 }
    ], { duration: ms, easing: e });
    M.play(underRun, [
      { translate: far + 'px', opacity: 1 }, { translate: -len + 'px', opacity: 1 }
    ], { duration: ms, delay: ms * 0.82, easing: e });
  }
  (function again() {
    setTimeout(function () {
      if (M.awake()) sweep();
      again();
    }, 25000);
  })();

  /* ==== THE WORD ==========================================================
     Each letter lights in its own metal, one after the next. Six whole words
     are laid over the drawn one, each cut down to a letter: letters set one
     by one would lose the kerning between them and stand off the word. The
     cuts are read off the drawn word, in ems, so they hold at any size. */
  var faces = [];
  for (var n = 0; n < 6; n++) faces.push(part(h1, 'wm-face'));
  function lettering() {
    var t = h1.firstChild, hr = h1.getBoundingClientRect();
    if (!t || t.nodeType !== 3 || !hr.width) return;
    var em = parseFloat(getComputedStyle(h1).fontSize), cuts = [], r = document.createRange();
    for (var i = 0; i < 6; i++) {
      r.setStart(t, i);
      r.setEnd(t, i + 1);
      var b = r.getBoundingClientRect();
      cuts.push([(b.left - hr.left) / em, (b.right - hr.left) / em]);
    }
    faces.forEach(function (f, i) {
      // Half the tracking either side, so a serif that leans past its own
      // advance is not shaved.
      f.style.setProperty('--cl', (cuts[i][0] - 0.12).toFixed(3) + 'em');
      f.style.setProperty('--cr', (cuts[i][1] - 0.12).toFixed(3) + 'em');
    });
  }
  function spell(back, gap, ms) {
    faces.forEach(function (f, i) {
      M.play(f, [
        { opacity: 0, easing: 'cubic-bezier(.2,.6,.4,1)' }, { opacity: 1, offset: 0.24, easing: SINE }, { opacity: 0 }
      ], { duration: ms, delay: (back ? 5 - i : i) * gap });
    });
  }
  h1.addEventListener('pointerenter', function (e) {
    if (e.pointerType !== 'touch') spell(false, 60, 900);
  });

  /* ==== THE MEDALLIONS ====================================================
     Turned by hand: a knob gives a little when it is taken hold of, goes in
     under a press, and springs past its stop when it is let go. */
  function knob(btn, disc, ring, lean) {
    if (!btn || !disc) return null;
    var turn = new M.Spring(210, 11), sink = new M.Spring(520, 24);
    function put() {
      disc.style.rotate = turn.x.toFixed(2) + 'deg';
      disc.style.scale = (1 - sink.x * 0.075).toFixed(4);
      if (ring) ring.style.rotate = (-turn.x * 0.3).toFixed(2) + 'deg';
    }
    function clear() {
      [disc, ring].forEach(function (n) { if (n) { n.style.rotate = ''; n.style.scale = ''; } });
    }
    var move = M.job(function (dt) {
      turn.step(dt);
      sink.step(dt);
      if (turn.still(0.05) && sink.still(0.004)) {
        turn.rest();
        sink.rest();
        if (turn.x || sink.x) put(); else clear();
        return false;
      }
      put();
      return true;
    });
    function to(deg, kick) { turn.to = deg; turn.v += kick || 0; move(); }
    function hold(on) {
      if (sink.to === (on ? 1 : 0)) return;
      sink.to = on ? 1 : 0;
      turn.v += on ? -90 : 260;
      move();
    }
    btn.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch') return;
      to(lean, 190);
    });
    btn.addEventListener('pointerleave', function () { hold(false); to(0); });
    btn.addEventListener('pointerdown', function (e) { if (e.button === 0) hold(true); });
    ['pointerup', 'pointercancel'].forEach(function (ev) { btn.addEventListener(ev, function () { hold(false); }); });
    btn.addEventListener('focus', function () { if (btn.matches(':focus-visible')) to(lean, 120); });
    btn.addEventListener('blur', function () { hold(false); to(0); });
    btn.addEventListener('keydown', function (e) { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) hold(true); });
    btn.addEventListener('keyup', function () { hold(false); });
    /* A press opens a drawer, and the hall's springs stop behind it. The
       knob is let go there and then, on the browser's own time. */
    return function () {
      var from = turn.x;
      turn.to = 0;
      sink.to = 0;
      turn.rest();
      sink.rest();
      clear();
      if (Math.abs(from) > 0.5) M.play(disc, M.ring('rotate', 'deg', from, 3), { duration: 620 });
    };
  }
  var knurl = $('#ledger-btn .hatch-knurl');
  var letGo = [
    knob($('#ledger-btn'), $('#ledger-btn .hatch-disc'), knurl, 15),
    knob($('#prefs-btn'), $('#prefs-btn .pk-turn'), $('#prefs-btn .md-bezel'), 6)
  ];
  function drawer(d) {
    if (d.beat !== 'open' && d.beat !== 'close') return;
    if (d.beat === 'open') letGo.forEach(function (fn) { if (fn) fn(); });
    tend();
  }

  /* The monogram's engine turning, under its enamel. It winds up to speed
     while the pointer is on the badge and runs down when it goes. */
  var badge = $('#monogram'), cut = badge && $('.md-guilloche', badge), glint = badge && $('.md-glint', badge);
  if (cut) {
    var spin = new M.Spring(9, 6), over = false, wheel = null, wound = 0;
    var wind = M.job(function (dt) {
      spin.to = over ? 1 : 0;
      spin.step(dt);
      if (!wheel || wheel.playState === 'idle') {
        wheel = M.play(cut, [{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 26000, iterations: Infinity });
        wound = 1;
      }
      if (!wheel) return false;
      var v = Math.round(spin.x * 25) / 25;
      if (v !== wound) { wound = v; wheel.updatePlaybackRate(v); }
      if (!spin.still(0.02)) return true;
      spin.rest();
      if (!over) wheel.pause();
      return false;
    });
    badge.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch') return;
      over = true;
      if (wheel) wheel.play();
      wind();
      // the light on the glass over it slips aside and comes back
      M.play(glint, [
        { rotate: '0deg', easing: SINE }, { rotate: '34deg', offset: 0.45, easing: SINE }, { rotate: '0deg' }
      ], { duration: 1500 });
    });
    badge.addEventListener('pointerleave', function () { over = false; wind(); });
    // The wheel is the drawing's own part, so motion.js does not stop it.
    window.addEventListener('atrium:motionchange', function () {
      if (M.full() || !wheel) return;
      wheel.cancel();
      wheel = null;
      over = false;
      spin.to = 0;
      spin.rest();
    });
  }

  /* The jewel in the hatch: one flash, one ring. */
  var jewel = $('#ledger-badge');
  var spark = jewel && part(jewel, 'lj-flash'), ripple = jewel && part(jewel, 'lj-ring');
  function strike() {
    M.play(spark, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1.5, offset: 0.12 }, { opacity: 0, scale: 1 }], { duration: 900 });
    M.play(ripple, [
      { opacity: 0.95, scale: 0.8, easing: 'cubic-bezier(.1,.6,.3,1)' }, { opacity: 0, scale: 3.1 }
    ], { duration: 1000 });
    M.play(knurl, M.ring('rotate', 'deg', 13, 5), { duration: 900 });
    M.play($('#ledger-btn .hatch-housing'), M.ring('rotate', 'deg', -5, 4), { duration: 900 });
  }

  /* ==== WHAT THE HOUSE SAYS =============================================== */
  M.hear('ledger', drawer);
  M.hear('prefs', drawer);
  M.hear('throw', function (d) {
    if (d.beat !== 'make' || !M.awake()) return;
    flare();
    sweep();
    spell(d.to === 'salon', 70, 1100);
  });
  M.hear('dispatch', function () {
    if (!M.awake()) return;
    strike();
    flare(1500);
    sweep();
  });
  M.hear('hour', function () { if (M.awake()) { flare(3200); sweep(); } });
  M.hear('layout', measureSoon);
  document.addEventListener('visibilitychange', tend);
  window.addEventListener('resize', measureSoon);
  window.addEventListener('atrium:motionchange', function () {
    // a knob caught half turned is let go: its spring has stopped too
    if (!M.full()) letGo.forEach(function (fn) { if (fn) fn(); });
    tend();
  });
  if (window.MutationObserver) {
    new MutationObserver(function () { paintBeams(); tend(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    // room.js fits the crown and the panels to the lettering; the beams follow.
    new MutationObserver(measureSoon).observe(crown, { attributes: true, attributeFilter: ['class', 'style'] });
    new MutationObserver(measureSoon).observe(root, { attributes: true, attributeFilter: ['lang', 'data-ui'] });
  }
  paintBeams();
  measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureSoon);

  /* The curtain is up: the canopy says so once. */
  M.hear('live', function () {
    if (!M.awake()) return;
    flare(2600);
    sweep();
    spell(false, 95, 1500);
  });
});
})();
