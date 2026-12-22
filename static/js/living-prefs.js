/* The living house (DESIGN.md v8): Preferences, the key plate and the change of theme.
   The iris itself is app.js's (openIris), because it has to stand inside the
   hold that waits for the new hall; its rim, the panel's entrance and exit,
   the spark, the bloom and the plate's swing are here and in
   living-prefs.css. Everything answers an event app.js has already acted
   on, so the panel works the same without this file. */
(function () {
'use strict';
var M = window.Motion;
var prefs = document.getElementById('prefs');
var plate = document.getElementById('keyplate');
if (!M || !prefs) return;
var sheet = prefs.querySelector('.p-sheet');

function part(tag, cls, host) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  n.setAttribute('aria-hidden', 'true');
  if (host) host.appendChild(n);
  return n;
}
function still(node) { if (node.getAnimations) node.getAnimations().forEach(function (a) { a.cancel(); }); }

/* ----- The lacquer --------------------------------------------------------- */
var gloss = part('i', 'fx p-gloss');
var band = part('b', '', gloss), glint = part('s', '', gloss);
sheet.insertBefore(gloss, sheet.firstChild);

/* ----- In and out ---------------------------------------------------------- */
var leaving = null;
function enter() {
  // Opened again on its way out: focus lands in the panel in this same task,
  // before the cancelled animation has said so.
  var going = leaving;
  leaving = null;
  prefs.inert = false;
  if (going) { going.cancel(); still(sheet); }
  M.play(prefs, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  M.play(sheet, [{ translate: '0 16px', scale: '0.975' }, { translate: '0 0', scale: '1' }],
    { duration: 420, easing: 'cubic-bezier(.2, 1.3, .4, 1)' });
  // The wells land one after another in reading order, and each one's pilot
  // comes up as it touches the lacquer.
  Array.prototype.forEach.call(sheet.querySelectorAll('.p-group'), function (well, i) {
    var at = 90 + i * 40;
    M.play(well, [
      { opacity: 0, translate: '0 -16px', scale: '1.04' },
      { opacity: 1, offset: 0.4 },
      { opacity: 1, translate: '0 0', scale: '1' }
    ], { duration: 340, delay: at, easing: 'cubic-bezier(.25, 1.4, .45, 1)', fill: 'backwards' });
    var lit = well.querySelector('[aria-checked="true"] > .p-jewel .p-jewel-lit');
    M.play(lit, [{ opacity: 0, scale: '0.2' }, { opacity: 1, scale: '1.25', offset: 0.55 }, { opacity: 1, scale: '1' }],
      { duration: 360, delay: at + 190, easing: 'ease-out', fill: 'backwards' });
  });
  M.play(band, [
    { transform: 'translateX(-110%) skewX(-18deg)', opacity: 0 },
    { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 },
    { transform: 'translateX(290%) skewX(-18deg)', opacity: 0 }
  ], { duration: 950, delay: 240, easing: 'cubic-bezier(.4, 0, .3, 1)' });
}
/* The panel is hidden, and focus is back in the hall, before this has drawn
   a frame. The animation alone keeps the box on the screen, by its own
   display, and it is inert meanwhile: no press, caret or reader finds it. A
   browser that cannot animate display shuts the panel at once. */
function leave() {
  if (prefs.hidden) return;
  var a = M.play(prefs, [{ display: 'flex', opacity: 1 }, { display: 'flex', opacity: 0 }],
    { duration: 220, easing: 'cubic-bezier(.4, 0, 1, 1)' });
  if (!a) return;
  leaving = a;
  prefs.inert = true;
  a.onfinish = a.oncancel = function () {
    if (leaving !== a) return;
    leaving = null;
    prefs.inert = false;
  };
  M.play(sheet, [{ translate: '0 0', scale: '1' }, { translate: '0 12px', scale: '0.965' }],
    { duration: 220, easing: 'cubic-bezier(.4, 0, 1, 1)' });
}
window.addEventListener('atrium:motionchange', function () {
  if (!M.full() && leaving) leaving.cancel();
});

/* ----- The switchgear answers ---------------------------------------------- */
var bloom = part('i', 'fx p-bloom');
function light(radio) {
  var jewel = radio.querySelector('.p-jewel');
  if (!jewel) return;
  still(bloom);
  jewel.appendChild(bloom);
  M.play(bloom, [{ opacity: 0.95, scale: '0.7' }, { opacity: 0, scale: '4' }],
    { duration: 620, delay: 60, easing: 'cubic-bezier(.15, .7, .3, 1)' });
}
var arcs = {};
function arc(side) {
  if (arcs[side]) return arcs[side];
  var knife = prefs.querySelector('.p-knife');
  if (!knife) return null;
  var a = arcs[side] = part('i', 'fx kn-spark kn-spark-' + side, knife);
  part('b', '', a);
  for (var i = 0; i < 7; i++) part('s', '', a);
  return a;
}
/* `force` 1 where the blade lands; less where it leaves, a break's small arc. */
function spark(side, delay, force) {
  var a = arc(side), ui = a && a.parentNode.offsetHeight / 54;   // the slate is 54 x --ui tall
  if (!a) return;
  Array.prototype.forEach.call(a.children, function (n, i) {
    still(n);
    if (!i) {
      M.play(n, [{ opacity: 0, scale: '0.3' }, { opacity: force, scale: String(force), offset: 0.12 },
        { opacity: force * 0.4, scale: String(force * 0.7), offset: 0.3 },
        { opacity: force * 0.9, scale: String(force * 0.9), offset: 0.42 }, { opacity: 0, scale: '0.5' }],
        { duration: 230, delay: delay });
      return;
    }
    // Thrown up and out of the jaws, not down through the slate.
    var turn = 'rotate(' + (-84 + (i - 1) * 28 + (Math.random() * 16 - 8)).toFixed(1) + 'deg) translateY(';
    var out = (12 + Math.random() * 12) * force * ui;
    M.play(n, [{ opacity: 1, transform: turn + (-3 * ui).toFixed(1) + 'px) scaleY(.5)' },
      { opacity: 1, transform: turn + (-out * 0.75).toFixed(1) + 'px) scaleY(1)', offset: 0.45 },
      { opacity: 0, transform: turn + (-out).toFixed(1) + 'px) scaleY(.3)' }],
      { duration: 260 + Math.random() * 120, delay: delay, easing: 'cubic-bezier(.1, .7, .4, 1)' });
  });
}
function set(d) {
  if (d.same || !d.el) return;
  light(d.el);
  if (d.pref === 'lang') {
    // The blade is in the far jaws half way through its 480ms (--sp-blade).
    var zh = d.value === 'zh';
    spark(zh ? 'l' : 'r', 0, 0.55);
    spark(zh ? 'r' : 'l', 240, 1);
  } else if (d.pref === 'ui') {
    // The whole panel is engraved again at the new size: it swells or
    // shrinks into it from the size it had, not in one cut.
    var was = sheet.offsetWidth;
    requestAnimationFrame(function () {
      var now = sheet.offsetWidth;
      if (!now || now === was) return;
      M.play(sheet, [{ scale: String(was / now) }, { scale: '1' }],
        { duration: 380, easing: 'cubic-bezier(.2, 1.35, .4, 1)' });
    });
  }
}

/* ----- The reflection under the pointer ------------------------------------ */
var box = null, shown = false;
var gx = new M.Spring(90, 17), gy = new M.Spring(90, 17);
var follow = M.job(function (dt) {
  glint.style.transform = 'translate(' + gx.step(dt).toFixed(1) + 'px, ' + gy.step(dt).toFixed(1) + 'px)';
  return !(gx.still(0.3) && gy.still(0.3));
}, 'prefs');
function dim() {
  if (!shown) return;
  shown = false;
  M.play(glint, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: 'ease-out' });
  glint.style.opacity = '0';
}
if (M.fine) {
  sheet.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || !M.awake('prefs')) return;
    if (!box) box = sheet.getBoundingClientRect();
    gx.to = e.clientX - box.left;
    gy.to = e.clientY - box.top;
    if (!shown) {
      shown = true;
      gx.rest(); gy.rest();
      glint.style.opacity = '1';
      M.play(glint, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' });
    }
    follow();
  }, { passive: true });
  sheet.addEventListener('pointerleave', dim);
  // The sheet stands somewhere else once it is laid out or has stopped moving.
  sheet.addEventListener('pointerenter', function () { box = null; });
  window.addEventListener('resize', function () { box = null; });
}

/* ----- The key plate --------------------------------------------------------
   It hangs by the two gilt clips at its ends, so it drops onto the marquee
   and swings on the line between them until it is still. */
var lifting = null;
function drop() {
  if (lifting) lifting.cancel();
  // A plate as wide as the hall swings no steeper to the eye than a short one.
  var P = 'perspective(' + Math.max(1100, Math.round(window.innerWidth * 0.6)) + 'px) ';
  M.play(plate, [
    { opacity: 0, transform: P + 'translateY(-44px) rotateX(48deg)', easing: 'cubic-bezier(.5, 0, .9, .6)' },
    { opacity: 1, transform: P + 'translateY(0) rotateX(26deg)', offset: 0.17, easing: 'cubic-bezier(.2, .6, .4, 1)' },
    { transform: P + 'translateY(3px) rotateX(-22deg)', offset: 0.34, easing: 'cubic-bezier(.37, 0, .63, 1)' },
    { transform: P + 'translateY(0) rotateX(13deg)', offset: 0.51, easing: 'cubic-bezier(.37, 0, .63, 1)' },
    { transform: P + 'translateY(0) rotateX(-6deg)', offset: 0.67, easing: 'cubic-bezier(.37, 0, .63, 1)' },
    { transform: P + 'translateY(0) rotateX(2.4deg)', offset: 0.83, easing: 'cubic-bezier(.37, 0, .63, 1)' },
    { opacity: 1, transform: P + 'translateY(0) rotateX(0deg)' }
  ], { duration: 980 });
}
/* Taken off its clips: up and away, over a plate already hidden. It takes no
   press while it goes. */
function lift() {
  var a = M.play(plate, [
    { display: 'grid', pointerEvents: 'none', opacity: 1, transform: 'perspective(1100px) translateY(0) rotateX(0deg)' },
    { display: 'grid', pointerEvents: 'none', opacity: 0, transform: 'perspective(1100px) translateY(-26px) rotateX(38deg)' }
  ], { duration: 180, easing: 'cubic-bezier(.4, 0, .9, .6)' });
  if (!a) return;
  lifting = a;
  a.onfinish = a.oncancel = function () { if (lifting === a) lifting = null; };
}

/* The engraved key goes down with the reader's own. A digit inside the range
   the plate shows by its two ends takes both of them. */
var LEGEND = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Escape: 'ESC' };
var held = {};
function letGo(code) {
  (held[code] || []).forEach(function (n) { n.classList.remove('kp-down'); });
  delete held[code];
}
function engraved(k) {
  var keys = Array.prototype.slice.call(plate.querySelectorAll('.kp-key'));
  if (k === 'Enter') return keys.filter(function (n) { return n.classList.contains('kp-wide') && n.textContent !== 'ESC'; });
  var want = LEGEND[k] || (k.length === 1 ? k.toUpperCase() : '');
  var hit = keys.filter(function (n) { return n.textContent === want; });
  if (hit.length || !/^[1-9]$/.test(k)) return hit;
  var ends = keys.filter(function (n) { return /^[1-9]$/.test(n.textContent); });
  return ends.length > 1 && +k < +ends[1].textContent ? ends : [];
}

window.whenLive(function () {
  M.hear('prefs', function (d) {
    if (d.beat === 'open') { box = null; enter(); }
    else if (d.beat === 'close') { dim(); leave(); }
    else if (d.beat === 'set') { box = null; set(d); }
  });
  if (!plate) return;
  M.hear('plate', function (d) { if (d.open) drop(); else lift(); });
  // On the way down, before app.js: "?" and Esc put the plate away.
  window.addEventListener('keydown', function (e) {
    if (plate.hidden || e.repeat || !M.full()) return;
    letGo(e.code);
    held[e.code] = engraved(e.key);
    held[e.code].forEach(function (n) { n.classList.add('kp-down'); });
  }, true);
  window.addEventListener('keyup', function (e) { letGo(e.code); }, true);
  window.addEventListener('blur', function () { Object.keys(held).forEach(letGo); });
});
})();
