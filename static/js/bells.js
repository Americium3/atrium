/* The call bells (DESIGN.md, "The call bells").

   One brass bell to each service that is given one (`bell`, server.py), hung
   in the room in front of the walls: the Salon's in gilt and then the
   Bureau's in nickel, whichever wing is lit, evenly to both sides of the
   clock. app.js says what each is rung for (callOf); this file draws them
   and hangs them where the hall's own eye would see them (apse.js), all at
   one height over the floor, so the nearer a bell stands the larger and the
   higher it is on the screen. living-bells.js swings them. */
(function () {
'use strict';

var DROP = 5;             // of cord to be seen over the nearest bell, in --ui units
var LEAF = 178;           // the widest a leaf opens (palace-bells.css), with its margins
var DEEP = 82;            // a bell with its plate and a count on it, from crown to foot, in the same
var ROOM = 112;           // a plate's room, in the same: under it the plates give up their names

function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/* Seen from below, as everything over the eye is: the near edge of each
   course stands higher than its ends, and the mouth is open to the reader. */
var BODY = 'M3.5 29.5C6.5 27.6 9.8 25.6 11.2 22C12.8 18 12.6 14 13.6 9.5C14.6 5.2 17.5 3 22 3S29.4 5.2 30.4 9.5C31.4 14 31.2 18 32.8 22C34.2 25.6 37.5 27.6 40.5 29.5A18.5 4.2 0 0 0 3.5 29.5Z';
function bell(id) {
  var g = 'bl-' + id;
  return '<svg class="bl-art" viewBox="0 0 44 36" aria-hidden="true"><defs>' +
    '<linearGradient id="' + g + '" x1="0" x2="1"><stop offset="0" class="blg s0"/><stop offset=".2" class="blg s1"/>' +
      '<stop offset=".33" class="blg s2"/><stop offset=".46" class="blg s1"/><stop offset=".72" class="blg s3"/>' +
      '<stop offset=".9" class="blg s0"/><stop offset="1" class="blg s3"/></linearGradient>' +
    '<linearGradient id="' + g + '-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="blv s0"/><stop offset=".35" class="blv s1"/>' +
      '<stop offset=".8" class="blv s1"/><stop offset="1" class="blv s2"/></linearGradient></defs>' +
    '<path class="bl-crown" d="M20.4 4V1.6A1.6 1.6 0 0 1 23.6 1.6V4Z" fill="url(#' + g + ')"/>' +
    '<ellipse class="bl-rim" cx="22" cy="29.6" rx="18.6" ry="4.3" fill="url(#' + g + ')"/>' +
    '<ellipse class="bl-mouth" cx="22" cy="30" rx="16.6" ry="3.2"/>' +
    '<ellipse class="bl-mouth-lit" cx="22" cy="30" rx="16.6" ry="3.2"/>' +
    '<path class="bl-body" d="' + BODY + '" fill="url(#' + g + ')"/>' +
    '<path class="bl-band" d="M12.95 13.2Q22 10.6 31.05 13.2L31.3 17.4Q22 14.7 12.7 17.4Z"/>' +
    '<path class="bl-body" d="' + BODY + '" fill="url(#' + g + '-v)"/>' +
    '<path class="bl-line" d="M12.95 13.2Q22 10.6 31.05 13.2M12.7 17.4Q22 14.7 31.3 17.4M8.6 25.4Q22 20.9 35.4 25.4"/>' +
    '<path class="bl-shine" d="M16.7 6.6C15.6 10.4 16 16 14.6 21.6"/></svg>';
}

/* A bell on its cord, its clapper, and the plate the clapper swings. The
   nesting is the mechanism: the cord turns at the ceiling (.bl-swing), the
   clapper and its plate at the crown (.bl-tag), the leaf at the plate's own
   foot (.bl-leaf). */
function build(svc, glass) {
  var li = el('li', 'bell');
  li.dataset.id = svc.id;
  li.dataset.wing = svc.wing;
  li.dataset.glass = glass || '';
  li.appendChild(el('i', 'bl-cast'));
  var a = el('a', 'bl-hang');
  a.draggable = false;
  a.href = svc.url;
  a.setAttribute('target', 'atrium-' + svc.id);
  var swing = el('span', 'bl-swing'), idle = el('span', 'bl-idle');
  swing.appendChild(idle);
  idle.appendChild(el('i', 'bl-halo'));
  idle.appendChild(el('i', 'bl-cord'));
  idle.insertAdjacentHTML('beforeend', bell(svc.id));
  var tag = el('span', 'bl-tag'), plate = el('span', 'bl-plate');
  tag.appendChild(el('i', 'bl-clap'));
  var name = el('span', 'bl-name', svc.short || svc.name);
  name.lang = 'en';                                // signage, in either language
  plate.appendChild(name);
  plate.appendChild(el('span', 'bl-call num'));
  plate.appendChild(el('span', 'bl-leaf'));
  tag.appendChild(plate);
  idle.appendChild(tag);
  a.appendChild(swing);
  li.appendChild(a);
  return li;
}

function hang(services, glassOf) {
  var row = document.querySelector('#bells .bl-row');
  if (!row) return [];
  row.textContent = '';
  // Left to right as they hang, which is also the order Tab takes them in.
  services.slice().sort(function (a, b) { return side(a.wing) - side(b.wing) || a.order - b.order; })
    .forEach(function (svc) { row.appendChild(build(svc, glassOf(svc))); });
  return Array.prototype.slice.call(row.children);
}
function side(wing) { return wing === 'bureau' ? 1 : -1; }

/* Where they hang: an odd one over the clock and the rest in pairs, in the
   gaps of the row, clear of every arch's crown: by the clock, over each pier
   light, and past the last arch. One pair takes the middle gap. More than
   the wall has gaps are spaced evenly along it. The one over the clock has a
   shorter cord, or its plate would lie on the clock's crest. */
function lay(g) {
  var nav = document.getElementById('bells'), wall = document.getElementById('backwall'), plan = g && g.plan;
  if (!nav || !wall || !plan || !plan.n) return;
  var u = parseFloat(getComputedStyle(nav).getPropertyValue('--ui')) || 1;
  var eye = parseFloat(getComputedStyle(wall).getPropertyValue('--eye')) || 0;
  var nr = nav.getBoundingClientRect(), wr = wall.getBoundingClientRect();
  var axis = wr.left + g.axis - nr.left, half = Math.min(axis + nr.left, window.innerWidth - axis - nr.left);
  var gaps = [plan.at(0)].concat(plan.piers, [plan.at(plan.run)]), spots = [];
  var all = nav.querySelectorAll('.bell'), pairs = Math.floor(all.length / 2), odd = all.length % 2;
  // The outer pair keeps its plates on the screen, the longest name's too and
  // with the sway it hangs in. Both go by the same measure, so they stay a pair.
  var wide = [].reduce.call(all, function (w, b) {
    var plate = b.querySelector('.bl-plate');
    return Math.max(w, plate ? plate.offsetWidth / (parseFloat(b.style.getPropertyValue('--k')) || 1) : 0);
  }, ROOM * u);
  [].forEach.call(all, function (b, i) {
    var out = i - (all.length - 1) / 2, way = Math.sign(out);
    if (!way) { spots.push({ el: b, way: 0, k: 1, x: 0 }); return; }
    var j = Math.abs(out) - (odd ? 1 : 0.5), last = gaps.length - 1, at;        // counted from the clock out
    if (pairs === 1) at = gaps[Math.round(last / 2)];
    else if (pairs <= gaps.length) at = gaps[Math.round(j * last / (pairs - 1))];
    else at = plan.at(plan.run * j / (pairs - 1));
    spots.push({ el: b, way: way, k: at.k, x: Math.min(at.x, half - (wide / 2 + 10 * u) * at.k) });
  });
  if (!spots.length) return;
  var kMax = Math.max.apply(null, spots.map(function (s) { return s.k; }));
  var room = Infinity;
  spots.forEach(function (s) {
    spots.forEach(function (o) {
      if (o !== s) room = Math.min(room, Math.abs(o.x * o.way - s.x * s.way) / (o.k + s.k) * 2);
    });
  });
  nav.classList.toggle('tight', room < ROOM * u);
  var up = wr.bottom - eye - nr.top, h = (up - DROP * u) / kMax;
  // What hangs over the clock clears it: the odd bell its crest, and a pair
  // near enough to reach the case with a plate, the case.
  var crest = document.querySelector('.n-crest'), over = crest ? crest.getBoundingClientRect().top - nr.top : Infinity;
  var box = document.getElementById('clock'), cr = box && box.getBoundingClientRect();
  spots.forEach(function (s) {
    var top = up - h * s.k;
    var under = !s.way ? over : cr && s.x - ROOM / 2 * u * s.k < cr.width / 2 ? cr.top - nr.top : Infinity;
    top = Math.max(DROP * u, Math.min(top, under - (DEEP + 6) * u * s.k));
    s.el.style.left = (axis + s.way * s.x).toFixed(2) + 'px';
    s.el.style.top = top.toFixed(2) + 'px';
    s.el.style.setProperty('--k', s.k.toFixed(4));
    // A leaf is wider than its plate: by the screen's edge it opens inward.
    var past = s.x + (LEAF / 2 + 6) * u * s.k - half;
    s.el.style.setProperty('--in', (past > 0 ? -s.way * past : 0).toFixed(1) + 'px');
  });
}

window.Bells = { hang: hang, lay: lay };
})();
