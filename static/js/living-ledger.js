/* The living house (DESIGN.md v8): the Ledger. The drawer is a pneumatic
   dispatch main with cards hung from it, and it moves as that would: a
   capsule goes down the tube and knocks each hook it passes, the cards swing
   from their hooks, a filtered card is drawn into the tube, the dater
   splashes, and a dwell closes a ring round the jewel it puts out.

   Everything here dresses what app.js has already done or is doing. It
   answers atrium:ledger and changes no state of the drawer's. What it adds
   lies outside the list (#plaques holds dispatches and their days, and
   app.js counts its children), and in the list it only turns and shifts
   cards by the individual rotate, translate and scale, which app.js and the
   stylesheets leave alone. */
(function () {
'use strict';
var M = window.Motion;
var ledger = document.querySelector('#ledger');
if (!M || !ledger) return;
var root = document.documentElement;
var col = ledger.querySelector('.l-col');
var spine = ledger.querySelector('.spine');
var ol = document.querySelector('#plaques');
var stampBtn = document.querySelector('#mark-all');
var closeBtn = document.querySelector('#ledger-close');

function fx(parent, cls, tag) {
  var n = document.createElement(tag || 'i');
  n.className = cls + ' fx';
  n.setAttribute('aria-hidden', 'true');
  parent.appendChild(n);
  return n;
}
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/* A spring let go, written out as keyframes, so a card with nobody's hand on
   it swings on the compositor. `write` makes the value out of a number. */
function bake(prop, write, k, c, x, v, ms) {
  var s = new M.Spring(k, c, x), out = [], n = Math.round(ms / 20);
  s.to = 0;
  s.v = v;
  for (var i = 0; i <= n; i++) {
    var f = {};
    // It lands on its rest exactly, whatever is left of the swing.
    f[prop] = write(i === n ? 0 : s.x * Math.min(1, (n - i) / 6));
    out.push(f);
    s.step(20);
  }
  return out;
}
function deg(x) { return x.toFixed(3) + 'deg'; }
function across(x) { return x.toFixed(2) + 'px 0px'; }
function down(x) { return '0px ' + x.toFixed(2) + 'px'; }

/* Parts of the drawer's own that are moving. motion.js stops what carries
   .fx when motion is reduced; these carry no mark, so they are stopped here. */
var moving = [];
function run(node, frames, opts) {
  var a = M.play(node, frames, opts);
  if (!a) return null;
  moving.push(a);
  a.onfinish = a.oncancel = function () {
    var i = moving.indexOf(a);
    if (i >= 0) moving.splice(i, 1);
  };
  return a;
}
function stopAll() {
  moving.slice().forEach(function (a) { a.cancel(); });
}

/* ---- where everything hangs ----------------------------------------------
   Measured once and kept until the column changes. y is in the column's own
   coordinates; what is on screen follows from the scroll, which the scroll
   event reports. */
var ui = 1, H = 0, W = 0, colTop = 0, cardX = 0, top = 0;
var cards = [], breaks = [], stale = true;
function measure() {
  if (!stale) return;
  stale = false;
  ui = parseFloat(getComputedStyle(root).getPropertyValue('--ui')) || 1;
  H = ledger.clientHeight;
  W = ledger.offsetWidth;
  colTop = col.offsetTop;
  top = ledger.scrollTop;
  cards = [];
  breaks = [];
  Array.prototype.forEach.call(ol.children, function (li) {
    if (li.classList.contains('daybreak')) {
      breaks.push(li.offsetTop + li.offsetHeight / 2);
      return;
    }
    if (!li.classList.contains('plaque') || li.classList.contains('ghost')) return;
    var c = li._hung;
    if (!c) {
      // No two hooks are quite alike, so no two cards keep the same time.
      c = li._hung = {
        li: li, wrap: li.querySelector('.pl-shadow-wrap'), medal: li.querySelector('.medal'),
        lean: parseFloat(li.style.getPropertyValue('--lean')) || 0,
        own: Math.random(), baked: null,
        sway: new M.Spring(84 + Math.random() * 40, 6.4, 0), nod: new M.Spring(140, 8.5, 0),
        swayAt: 0, nodAt: 0
      };
    }
    c.y = li.offsetTop;
    c.h = li.offsetHeight;
    c.w = li.offsetWidth;
    cardX = li.offsetLeft;
    cards.push(c);
  });
}
function foot(y) { return y + colTop - top; }     // from the column to the drawer's window
function onScreen(c) { return foot(c.y + c.h) > -20 && foot(c.y) < H + 20; }
new MutationObserver(function () { stale = true; }).observe(ol, { childList: true });
if (window.ResizeObserver) {
  var sized = new ResizeObserver(function () { stale = true; });
  sized.observe(col);
  sized.observe(ledger);
}
M.hear('layout', function () { stale = true; });

/* ---- what is added -------------------------------------------------------- */
var hold = fx(ledger, 'lv-hold', 'div');
ledger.insertBefore(hold, ledger.firstChild);
var glass = document.createElement('div');
glass.className = 'lv-glass';
var sheen = document.createElement('div');
sheen.className = 'lv-sheen';
var drift = document.createElement('div');
drift.className = 'lv-drift';
hold.appendChild(glass).appendChild(sheen).appendChild(drift);
ledger.classList.add('lv-glazed');

var bore = fx(spine, 'lv-bore', 'div');
var puff = fx(bore, 'lv-puff');
var car = fx(bore, 'lv-car');
var over = fx(col, 'lv-over', 'div');
var arm = fx(over, 'lv-arm', 'div');
var ring = document.createElement('div');
ring.className = 'lv-ring';
ring.innerHTML = '<span class="lv-half lv-half-r"><i></i></span><span class="lv-half lv-half-l"><i></i></span>';
arm.appendChild(ring);
var ink = stampBtn ? fx(stampBtn, 'lv-ink', 'span') : null;
if (closeBtn) {
  var knurl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  knurl.setAttribute('class', 'lv-knurl fx');
  knurl.setAttribute('viewBox', '0 0 32 32');
  knurl.setAttribute('aria-hidden', 'true');
  var teeth = '';
  for (var t = 0; t < 16; t++) {
    var a = t * Math.PI / 8, cs = Math.cos(a), sn = Math.sin(a);
    teeth += 'M' + (16 + cs * 8.4).toFixed(2) + ' ' + (16 + sn * 8.4).toFixed(2) +
      'L' + (16 + cs * 10.6).toFixed(2) + ' ' + (16 + sn * 10.6).toFixed(2);
  }
  knurl.innerHTML = '<path d="' + teeth + '"/><path class="lv-slot" d="M12.4 16H19.6"/>';
  closeBtn.appendChild(knurl);
}

/* A mark made once and taken away again. */
function mark(cls, parent, x, y, frames, ms, delay) {
  if (!M.awake('ledger')) return;
  var n = fx(parent, cls);
  // Placed by left and top: a transform is applied inside scale and rotate,
  // which would carry the mark off from where it belongs.
  n.style.left = x.toFixed(1) + 'px';
  n.style.top = y.toFixed(1) + 'px';
  var a = M.play(n, frames, { duration: ms, delay: delay || 0, easing: 'cubic-bezier(.2,.7,.3,1)' });
  if (!a) { n.remove(); return; }
  a.onfinish = a.oncancel = function () { n.remove(); };
}
function spark(x, y, delay, embers, size) {
  mark('lv-spark', over, x, y, [
    { opacity: 0, scale: 0.15, rotate: '0deg' },
    { opacity: 1, scale: size || 1, rotate: '24deg', offset: 0.3 },
    { opacity: 0, scale: 0.3, rotate: '58deg' }
  ], 420, delay);
  for (var i = 0; i < embers; i++) {
    var way = (i + Math.random()) / embers * Math.PI * 2, far = (13 + Math.random() * 12) * ui;
    mark('lv-ember', over, x, y, [
      { opacity: 1, translate: '0px 0px' },
      { opacity: 1, offset: 0.4 },
      { opacity: 0, translate: (Math.cos(way) * far).toFixed(1) + 'px ' + (Math.sin(way) * far + 7 * ui).toFixed(1) + 'px' }
    ], 460 + Math.random() * 160, (delay || 0) + 40);
  }
}
function jewelX(c) { return cardX + c.w - 19 * ui; }
function jewelY(c) { return c.y + 17 * ui; }
function hookX() { return cardX - 31.5 * ui; }
function hookY(c) { return c.y + 31 * ui; }

/* ---- hooks ----------------------------------------------------------------
   Two springs to a card. The card itself (medal and all, about the medal's
   centre) sways when the column moves under it; its holder nods under the
   pointer. The card's own box must not move on a hover, since the dwell and
   :hover live on it. A swing that nobody follows is baked instead, on the
   card's box, and the sway waits until that has run. */
function swing(c, x, v, delay, ms) {
  if (c.baked) c.baked.cancel();
  c.sway.x = c.sway.v = 0;
  c.baked = run(c.li, bake('rotate', deg, c.sway.k, c.sway.c, x, v, ms || 1000),
    { duration: ms || 1000, delay: delay || 0, fill: 'backwards' });
  var mine = c.baked;
  if (mine) mine.finished.then(function () { if (c.baked === mine) c.baked = null; }, function () {});
}
function kick(c, delay, v) {
  run(c.medal, bake('rotate', deg, 230, 9, 0, v, 900), { duration: 900, delay: delay });
}

var vel = 0, px = NaN, py = NaN, over1 = null, inside = false, dwelt = null;
var gleam = new M.Spring(46, 9, 0);
var FAR = 1.1;                 // degrees: past this, neighbours could touch
function put(c, swayTo, nodTo, dt) {
  c.sway.to = swayTo;
  c.nod.to = nodTo;
  if (c.baked) c.sway.rest(); else c.sway.step(dt);
  c.nod.step(dt);
  var live = !(c.sway.still(0.01) && c.nod.still(0.01));
  if (!live) { c.sway.rest(); c.nod.rest(); }
  var a = clamp(c.sway.x, -FAR, FAR), b = clamp(c.nod.x, -FAR, FAR);
  if (a !== c.swayAt) {
    c.swayAt = a;
    c.li.style.willChange = live ? 'rotate' : '';
    c.li.style.rotate = a ? deg(a) : '';
  }
  if (b !== c.nodAt) {
    c.nodAt = b;
    c.wrap.style.willChange = live ? 'rotate' : '';
    c.wrap.style.rotate = b ? deg(b) : '';
  }
  return live;
}
var hang = M.job(function (dt) {
  var busy = false, reach = 120 * ui;
  // A wheel's last event is not the last of the column's speed.
  vel *= Math.pow(0.84, dt / 16);
  if (Math.abs(vel) < 0.01) vel = 0;
  var pull = clamp(vel * 0.42, -FAR, FAR);
  for (var i = 0; i < cards.length; i++) {
    var c = cards[i], seen = onScreen(c), lean = 0;
    if (seen && inside) {
      // The free end leans toward the pointer, less the farther off it is.
      var d = py - foot(c.y + c.h / 2);
      lean = clamp(d / (c.h * 0.5), -1, 1) * Math.exp(-(d * d) / (reach * reach)) * 0.34;
    }
    if (put(c, seen ? pull * (0.8 + c.own * 0.3) : 0, lean, dt)) busy = true;
  }
  gleam.to = inside ? (0.5 - (px - (innerWidth - W)) / W) * 64 * ui : 0;
  gleam.step(dt);
  var slid = gleam.still(0.1);
  if (slid) gleam.rest(); else busy = true;
  sheen.style.translate = across(gleam.x);
  if (dwelt) arm.style.rotate = deg(dwelt.lean + dwelt.swayAt + dwelt.nodAt);
  return busy || vel !== 0;
}, 'ledger');

function letGo() {
  vel = 0;
  inside = false;
  over1 = null;
  gleam.to = 0;
  gleam.rest();
  sheen.style.translate = '';
  cards.forEach(function (c) {
    c.sway.to = c.nod.to = 0;
    c.sway.rest();
    c.nod.rest();
    c.swayAt = c.nodAt = 0;
    c.li.style.rotate = c.li.style.willChange = '';
    c.wrap.style.rotate = c.wrap.style.willChange = '';
  });
}

var heardAt = 0;
ledger.addEventListener('scroll', function () {
  var now = performance.now(), y = ledger.scrollTop, gap = now - heardAt;
  var gone = y - top;
  top = y;
  heardAt = now;
  if (!M.awake('ledger')) return;
  measure();
  // A jump (the drawer opened again at its head, a column grown shorter) is
  // a long way in no time, and swings no farther than a hard wheel does.
  vel = clamp(vel * 0.5 + gone / clamp(gap, 8, 60) * 0.5, -2.8, 2.8);
  hang();
}, { passive: true });

ledger.addEventListener('pointermove', function (e) {
  if (e.pointerType === 'touch' || !M.awake('ledger')) return;
  if (e.clientX === px && e.clientY === py) return;      // the column moved, not the hand
  measure();
  px = e.clientX;
  py = e.clientY;
  inside = true;
  var y = py + top - colTop, x = px - (innerWidth - W), at = null;
  for (var i = 0; i < cards.length && !at; i++) {
    if (y >= cards[i].y && y < cards[i].y + cards[i].h && x > cardX - 50 * ui) at = cards[i];
  }
  if (at !== over1) {
    over1 = at;
    // The hand brushes the card on its way in. On its upper half that
    // presses the free end down, on its lower half up, and more the farther
    // from the hook it lands.
    if (at) {
      var arm1 = clamp((x - hookX()) / at.w, 0.3, 1);
      at.nod.v += (y < at.y + at.h / 2 ? 1 : -1) * 16 * arm1;
    }
  }
  hang();
}, { passive: true });
ledger.addEventListener('pointerleave', function () {
  inside = false;
  over1 = null;
  px = py = NaN;
  hang();
});

/* ---- the carrier ------------------------------------------------------------
   It keeps one speed whatever the window: the visible length of the main in
   560 ms, which is also the pace the cards come out at. So where it will be
   when is a division, and every knock is set off with it. */
var RUN = 560;
function pace() { return Math.max(300, H - foot(0)) / RUN; }
function carry(from, to, delay, stops) {
  var ms = Math.max(stops ? 260 : 0, Math.abs(to - from) / pace());
  M.play(car, [
    { translate: down(from), opacity: 0 },
    { opacity: 1, offset: 0.04 },
    { translate: down(from + (to - from) * 0.94), opacity: 1, offset: 0.94 },
    { translate: down(to), opacity: stops ? 1 : 0 }
  ], { duration: ms, delay: delay });
  if (stops) {
    M.play(car, [
      { translate: down(to), opacity: 1, scale: '1 1' },
      { translate: down(to), opacity: 0, scale: '1.5 0.5' }
    ], { duration: 160, delay: delay + ms, easing: 'ease-out' });
  }
  return ms;
}
function flash(y, delay) {
  mark('lv-flash', over, hookX(), y, [
    { opacity: 0, scale: 0.6 },
    { opacity: 1, scale: 1.1, offset: 0.16 },
    { opacity: 0, scale: 1.3 }
  ], 520, delay);
}
function breath(up, ms, delay) {
  var far = Math.max(200, H - foot(0)) + 140 * ui, at = Math.max(0, -foot(0));
  M.play(puff, [
    { translate: down(at + (up ? far : 0)), opacity: 0 },
    { opacity: 1, offset: 0.2 },
    { opacity: 1, offset: 0.75 },
    { translate: down(at + (up ? 0 : far)), opacity: 0 }
  ], { duration: ms, delay: delay || 0, easing: 'linear' });
}

/* ---- the drawer opens -------------------------------------------------------- */
var loops = [];
function idle() {
  if (loops.length || !M.awake('ledger')) return;
  // The reflection wanders while the drawer stands open, and now and then a
  // little light goes down the main. Both are slower than the eye follows.
  var a = M.play(drift, [
    { translate: '0px 0px' }, { translate: across(20 * ui) }, { translate: '0px 0px' },
    { translate: across(-20 * ui) }, { translate: '0px 0px' }
  ], { duration: 19000, iterations: Infinity, easing: 'ease-in-out' });
  var far = Math.max(200, H - foot(0)) + 140 * ui;
  var b = M.play(puff, [
    { translate: down(0), opacity: 0 },
    { opacity: 0.7, offset: 0.05 },
    { opacity: 0.7, offset: 0.2 },
    { translate: down(far), opacity: 0, offset: 0.26 },
    { translate: down(far), opacity: 0 }
  ], { duration: 11000, delay: 5000, iterations: Infinity });
  loops = [a, b];
}
function still() {
  loops.forEach(function (a) { if (a) a.cancel(); });
  loops = [];
}

function open(cascading) {
  if (!M.awake('ledger')) return;
  stale = true;
  measure();
  letGo();
  hook();
  idle();
  var u = ui;
  if (cascading) {
    // The slide has all but landed at 260 ms. It runs on into its stop and
    // comes back; what stands on the drawer runs on a little farther.
    run(ledger, [
      { translate: '0px 0px' },
      { translate: '0px 0px', offset: 0.36, easing: 'cubic-bezier(.3,.6,.5,1)' },
      { translate: across(-9 * u), offset: 0.58, easing: 'cubic-bezier(.4,0,.5,1)' },
      { translate: across(2.2 * u), offset: 0.8, easing: 'cubic-bezier(.4,0,.5,1)' },
      { translate: '0px 0px' }
    ], { duration: 720 });
    [['.l-head h2', 30, 90], ['.chips', 44, 130], ['.l-tools', 58, 170]].forEach(function (p) {
      run(ledger.querySelector(p[0]), bake('translate', across, 130, 13, p[1] * u, 0, 800),
        { duration: 800, delay: p[2], fill: 'backwards' });
    });
    M.play(sheen, [{ translate: across(-190 * u) }, { translate: '0px 0px' }],
      { duration: 1150, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  var speed = pace(), start = cascading ? 400 : 60;
  carry(0, H - foot(0), start, false);
  breaks.forEach(function (y) { if (foot(y) < H) flash(y, start + y / speed); });
  cards.forEach(function (c) {
    if (!onScreen(c)) return;
    var pass = start + hookY(c) / speed;
    kick(c, pass, 230 + c.own * 110);
    if (cascading) {
      // The same delay the cascade gives it (atrium.css): it swings as it
      // comes out. They all go the same way, each its own distance.
      var ci = parseFloat(c.li.style.getPropertyValue('--ci')) || 0;
      swing(c, -(1.7 + c.own * 0.9), 0, Math.min(280 + ci * 48, 820), 1300);
    } else {
      swing(c, 0, 8 + c.own * 5, pass, 1000);
    }
  });
}

/* A dispatch comes down the main to its own hook. */
function drop(li) {
  if (!M.awake('ledger') || !li) return;
  stale = true;
  measure();
  var c = li._hung;
  if (!c || !onScreen(c)) return;
  var from = Math.max(0, top - colTop), ms = carry(from, hookY(c), 0, true);
  breaks.forEach(function (y) { if (y > from && y < hookY(c)) flash(y, ms * (y - from) / (hookY(c) - from)); });
  flash(hookY(c), ms);
  kick(c, ms, 420);
  swing(c, -2.4, 0, 0, 1400);
  spark(jewelX(c), jewelY(c), ms + 90, 3);
  // The knock goes on down the main, and dies as it goes.
  var past = cards.slice(cards.indexOf(c) + 1).filter(onScreen);
  past.forEach(function (n, i) {
    var left = Math.pow(0.72, i);
    kick(n, ms + 40 + i * 45, 170 * left);
    swing(n, 0, 11 * left, ms + 40 + i * 45, 1000);
  });
}

/* ---- the chips ------------------------------------------------------------------
   The column is measured either side of the change, once each, and every card
   that can be seen goes from the one to the other. Under 300 ms: the reader
   pressed the key to read, not to watch. */
var was = [];
function placeOf(n) {
  // A card still gliding from the last chip starts from where it is.
  var g = n._glide, on = g && g.a.effect ? g.a.effect.getComputedTiming().progress : null;
  return n.offsetTop - top + (on === null || on === undefined ? 0 : g.dy * (1 - on));
}
function chipBefore(chip) {
  was = [];
  if (!M.awake('ledger')) return;
  top = ledger.scrollTop;
  stale = true;
  measure();
  Array.prototype.forEach.call(ol.children, function (n) {
    if (n.classList.contains('ghost') || n.classList.contains('l-empty')) return;
    var y = placeOf(n);
    was.push({ n: n, y: y, h: n.offsetHeight, w: n.offsetWidth });
    n._was = y;
  });
  run(chip, bake('translate', down, 520, 15, 3 * ui, 0, 500), { duration: 500 });
}
function chipAfter() {
  if (!was.length && !M.awake('ledger')) return;
  hook();
  top = ledger.scrollTop;      // a shorter column may have pulled it back
  stale = true;
  measure();
  var plan = [];
  Array.prototype.forEach.call(ol.children, function (n) {
    plan.push({ n: n, y: n.offsetTop - top, h: n.offsetHeight });
  });
  function seen(p, y) { return y + p.h + colTop > 0 && y + colTop < H; }
  var gone = was.filter(function (p) { return !p.n.isConnected && seen(p, p.y); });
  var came = 0;
  plan.forEach(function (p) {
    var from = p.n._was, c = p.n._hung;
    delete p.n._was;
    if (p.n._glide) { p.n._glide.a.cancel(); p.n._glide = null; }
    if (from === undefined) {
      if (!seen(p, p.y)) return;
      // Back out of the tube, onto its hook, in a swing.
      run(p.n, c ? [
        { opacity: 0, scale: 0.08 }, { opacity: 1, offset: 0.35 }, { opacity: 1, scale: 1 }
      ] : [{ opacity: 0 }, { opacity: 1 }],
        { duration: 260, delay: Math.min(came * 24, 120), easing: 'cubic-bezier(.2,.9,.3,1.12)', fill: 'backwards' });
      if (c) {
        swing(c, -2, 0, Math.min(came * 24, 120), 1100);
        kick(c, Math.min(came * 24, 120) + 60, 300);
      }
      came++;
      return;
    }
    var dy = clamp(from - p.y, -H, H);
    if (Math.abs(dy) < 1 || !(seen(p, p.y) || seen(p, from))) return;
    var a = run(p.n, [{ translate: down(dy) }, { translate: '0px 0px' }],
      { duration: 285, easing: 'cubic-bezier(.25,.9,.3,1.06)' });
    if (a) p.n._glide = { a: a, dy: dy };
    if (c) swing(c, 0, clamp(dy / H * 40, -14, 14), 170, 1000);
  });
  gone.forEach(function (p, i) { if (M.awake('ledger')) leave(p, Math.min(i * 16, 60)); });
  if (gone.length || came) breath(gone.length > 0, 380);
  was = [];
}
/* The card itself is app.js's to keep and hang again, so a copy goes into
   the tube: no link in it for Tab or the arrows to find, and no unread mark
   for the stamp to count. */
function leave(p, delay) {
  if (!p.n.classList.contains('plaque')) return;
  var n = document.createElement('div');
  n.className = 'plaque lv-out fx';
  n.style.cssText = p.n.style.cssText;
  n.style.rotate = '';
  var copy = p.n.cloneNode(true), link = copy.querySelector('a.pl-in');
  if (link) {
    var card = document.createElement('div');
    card.className = 'pl-in';
    while (link.firstChild) card.appendChild(link.firstChild);
    link.parentNode.replaceChild(card, link);
  }
  var said = copy.querySelector('.pl-name'), jewel = copy.querySelector('.pl-jewel-lit');
  if (said) said.remove();
  if (jewel && p.n.classList.contains('new')) jewel.style.opacity = 1;
  while (copy.firstChild) n.appendChild(copy.firstChild);
  n.style.left = cardX + 'px';
  n.style.width = p.w + 'px';
  n.style.top = (p.y + top) + 'px';
  over.appendChild(n);
  var a = M.play(n, [
    { opacity: 1, scale: '1 1', rotate: '0deg', translate: '0px 0px' },
    { opacity: 1, scale: '0.6 0.5', rotate: '-6deg', offset: 0.5 },
    { opacity: 0, scale: '0.05 0.12', rotate: '-14deg', translate: '0px ' + (-26 * ui) + 'px' }
  ], { duration: 230, delay: delay, easing: 'cubic-bezier(.4,.1,.8,.7)', fill: 'both' });
  if (!a) { n.remove(); return; }
  a.onfinish = a.oncancel = function () { n.remove(); };
}

/* ---- the dater ------------------------------------------------------------------ */
function slam(d) {
  if (!M.awake('ledger') || !stampBtn) return;
  measure();
  // The press already has it down (:active). It hits, throws back off the
  // pad and sits down again.
  ['.s-head', '.s-grip', '.s-base'].forEach(function (s, i) {
    var give = i * 0.5;
    stampBtn.querySelectorAll(s).forEach(function (n) {
      run(n, [
        { translate: '0px 1px' },
        { translate: '0px 4.4px', offset: 0.09, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { translate: '0px ' + (-7.5 + give) + 'px', offset: 0.42, easing: 'cubic-bezier(.6,0,.9,.5)' },
        { translate: '0px 2.6px', offset: 0.64, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { translate: '0px -1.4px', offset: 0.8 },
        { translate: '0px 0px' }
      ], { duration: 640 });
    });
  });
  mark('lv-blot', ink, 0, 0, [
    { opacity: 0, scale: '0.3 0.5' },
    { opacity: 0.95, scale: '1.1 1', offset: 0.18 },
    { opacity: 0.6, scale: '1.35 1.1', offset: 0.5 },
    { opacity: 0, scale: '1.6 1.15' }
  ], 760, 45);
  for (var i = 0; i < 16; i++) {
    // Out along the pad and up a little, then down: ink has weight. The
    // caption stands to the right, so the drops keep short of it.
    var side = i % 2 ? 1 : -1, far = (side > 0 ? 9 + Math.random() * 15 : 10 + Math.random() * 34) * ui * side;
    var up = (6 + Math.random() * 26) * ui, big = 0.6 + Math.random() * 1.1;
    mark('lv-drop', ink, 0, 0, [
      { opacity: 1, translate: '0px 0px', scale: big },
      { opacity: 1, translate: (far * 0.62).toFixed(1) + 'px ' + (-up).toFixed(1) + 'px', scale: big, offset: 0.4, easing: 'cubic-bezier(.4,0,.9,.6)' },
      { opacity: 0, translate: far.toFixed(1) + 'px ' + (9 * ui).toFixed(1) + 'px', scale: big * 0.6 }
    ], 420 + Math.random() * 260, 45 + Math.random() * 40);
  }
  // The shock goes down the main in step with the drain, and each jewel
  // goes out with a spark as its own drain ends.
  var due = cards.filter(function (c) { return c.li.classList.contains('new'); });
  var last = 0;
  due.forEach(function (c, i) {
    if (!onScreen(c)) return;
    var at = i * d.step;
    last = at;
    swing(c, 0, 15 + c.own * 4, at + 60, 1000);
    kick(c, at + 60, 260);
    spark(jewelX(c), jewelY(c), at + d.ms - 60, 3, 0.85);
  });
  breath(false, Math.max(320, last + 220), 30);
}

/* ---- the dwell ---------------------------------------------------------------------
   The ring closes over exactly the time the read takes, and app.js says when
   that is. Left early, it runs back the way it came. */
var half = ring.querySelectorAll('.lv-half i'), closing = [];
/* The arm hangs from the card's own hook and turns with it, so the ring
   stays round the jewel while the card swings. */
function reachFor(c) {
  arm.style.translate = hookX().toFixed(1) + 'px ' + hookY(c).toFixed(1) + 'px';
  arm.style.rotate = deg(c.lean + c.swayAt + c.nodAt);
  ring.style.translate = (jewelX(c) - hookX()).toFixed(1) + 'px ' + (jewelY(c) - hookY(c) - 2).toFixed(1) + 'px';
}
function hook() {
  dwelt = null;
  closing.forEach(function (a) { if (a) a.cancel(); });
  closing = [];
}
function dwell(li, ms) {
  if (!M.awake('ledger') || !li.classList.contains('new')) return;
  measure();
  if (!li._hung) return;
  hook();
  dwelt = li._hung;
  if (dwelt.baked) {
    // Still swinging from the opening. The ring has to follow the card, and
    // only a sway tells it how, so the sway takes over from where it hangs.
    dwelt.sway.x = parseFloat(getComputedStyle(li).rotate) || 0;
    dwelt.baked.cancel();
    dwelt.baked = null;
  }
  reachFor(dwelt);
  var how = { duration: ms, fill: 'both' };
  closing = [
    M.play(half[0], [{ rotate: '-135deg' }, { rotate: '45deg', offset: 0.5 }, { rotate: '45deg' }], how),
    M.play(half[1], [{ rotate: '45deg' }, { rotate: '45deg', offset: 0.5 }, { rotate: '225deg' }], how),
    M.play(ring, [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1 }], how)
  ];
  hang();
}
function leftEarly(li) {
  if (!dwelt || dwelt.li !== li || !closing[2]) return;
  closing.forEach(function (a) { if (a) a.updatePlaybackRate(-1.7); });
  var a = closing[2];
  a.onfinish = function () { if (closing[2] === a) hook(); };
}
function read(li) {
  var c = dwelt;
  if (!c || c.li !== li) return;
  spark(jewelX(c), jewelY(c), 0, 6, 1.25);
  c.nod.v -= 9;                // the light goes, and the card gives a little
  hang();
  if (closing[2]) closing[2].cancel();
  closing[2] = M.play(ring, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.55 }],
    { duration: 300, easing: 'cubic-bezier(.2,.7,.3,1)' });
  var a = closing[2];
  if (a) a.onfinish = function () { if (closing[2] === a) hook(); };
}

/* ---- the drawer's own word ------------------------------------------------------------ */
function shut() {
  still();
  hook();
  stopAll();
  letGo();
}
window.whenLive(function () {
  M.hear('ledger', function (d) {
    if (d.beat === 'open') open(true);
    else if (d.beat === 'close') shut();
    else if (d.beat === 'dwell') dwell(d.el, d.ms);
    else if (d.beat === 'still') leftEarly(d.el);
    else if (d.beat === 'read') read(d.el);
    else if (d.beat === 'stamp') slam(d);
    else if (d.beat === 'drop') drop(d.el);
    else if (d.beat === 'chip' && d.phase === 'before') chipBefore(d.el);
    else if (d.beat === 'chip') chipAfter();
  });
  // ?ledger=1 opens the drawer under the entrance: its cards have long since
  // come out by now, so only the carrier runs.
  if (ledger.classList.contains('open')) open(false);
});
window.addEventListener('atrium:motionchange', function () {
  if (M.full()) { idle(); return; }
  shut();
});
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') still(); else idle();
});
})();
