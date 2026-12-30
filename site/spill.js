/* ═══════════════════════════════════════════════════════════════════════════
   Model Pops — the pool is uncorked (spill.js)
   Classic script, loaded after app.js (works from file:// and over http). Its styles: site/spill.css.

   Under the hero pool's lower edge sits a short brass spout with a cork in it, above the far corner of the large postcard
   (the tap: site/cards.css). The first time the page is scrolled far enough to see it (and is not just racing past), the
   cork works loose, pops, and water runs out through the spout and falls down the page. The hero's pop, riding down the page
   (site/rider.js), comes by: in front of the spout first, with the water falling behind it, then in under it. The water lands on
   its ball, runs round it, spills over its sides, runs down the stick and off its end, and pushes it about; and where the pop moves fast, part of it is flung off.
   It all runs on a clock, not with the scroll, and the pop's path is free: nothing holds it under the tap. The cork takes its
   time: it works loose for about a second, in three pushes, and the water squeezes out past it, harder with each one, so a pop
   that is quicker than the cork goes through water too. About five seconds after it has popped the tap has run dry, whatever
   the reader does. If the pop has not been through the water by then (somebody lingered at the pool), it gets one short splash
   as it comes by.
   After that the tap is the reader's: it is a button. A press turns its wheel and lets the water run again for as long, as often as
   they like (turn); before the first press it stirs now and then, with a drop, so one sees that it can be turned (ask).
   Until then the pool is full, from edge to edge. As it runs out the water draws back from its far end: its line comes out
   from under the awning and uncovers a small beach, with little waves running up it, a few shells on it and, once there is
   sand to walk on, a crab (the water engine in app.js draws it: Water.drain; site/beach.js). It does not fill again that visit.

   · The water is real falling water: a few hundred particles under gravity, kept together by a small position-based
     fluid step (density relaxation), broken by the boxes of the section below (OBSTACLES: steps it tumbles over).
   · The pop has depth (skin: a ball and a stick, as they are drawn), and so has the water near it. What lands on it is a thin, quick
     film from then on: it runs out over the ball every way, draws together into streams lower down, spills over the sides in part
     (it lets go there, in threads and in bigger globs that keep together: whole; and where the fall lands a glob leaps off now and
     then), and runs down the stick and off its
     end, in line with it: a thin thread that beads farther on (leave). It never stands thick on the candy or the stick. What is behind
     the pop is hidden by it.
   · It goes where the pop goes, but it has its own weight (carry): when the pop sets off, stops, swings or spins, the water lags and
     slides, and where that is more than it can hold on to, it flies off the way it was going (step: jolt), in patches: some as globs,
     some as fine drops (patch, glob, shed). A gentle move costs hardly any of it, a flick most of it.
   · What comes off the pop, what is left on its own, and what has fallen far goes to pieces: fine drops (spray). The falling water is
     drawn as one surface: the particles' fields, drawn out along their fall, are summed in a half-size buffer (how much water,
     how much of it behind the pop, how it runs), and shaded as clear rounded water: a slope from the amount, dark where an edge bends the light
     away, bright where it lands, the sun from the upper left, long fine ridges running down the fall, no white in it, a soft
     shadow on the page. The film on the pop is drawn apart from it, into a small picture that covers the pop alone (drawFilm): short
     streaks along its run, clear, so it is only seen where it stands in ridges and at the edge. The fine drops are drawn sharp on top, each a small lens. It comes from inside the spout: it fills the dark of its mouth, no wider than
     that, and is cut off where the brass is in front of it (keep, front).
   · One fixed canvas above the page, made at idle after the page has loaded and only drawn while there is water on
     the page (scissored to it). Pointer events pass through. The spout and its cork are two small canvases, painted
     once (turned brass; natural cork).
   · Off: reduced motion, no WebGL, ?spill=0, the shelved seasonal editions, and wherever the water engine is off.
     Then there is no spout and the pool stays full. Nothing here is needed for the page to work.
   QA: window.__modelpops.spill = { state(), pop(), reset(), tick(dt) }; window.MP_SPILL_TUNE (set before this file
   runs) overrides the numbers, and { manual: true } stops the clock so tick(dt) steps it.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var MP = window.__modelpops, doc = document, html = doc.documentElement;
  var hero = doc.getElementById('top'), club = doc.getElementById('club');
  if (!MP || !MP.water || !hero || !club || !window.requestAnimationFrame) return;
  var params = new URLSearchParams(location.search);
  if (params.get('spill') === '0') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (html.getAttribute('data-season') !== 'summer') return;   // (the shelved seasonal editions keep their own pools: leaves and snow float on them)
  var Water = MP.water;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var mid = window.matchMedia('(min-width: 700px)'), wide = window.matchMedia('(min-width: 1024px)');   // the layout, as the styles have it (a scrollbar counts there, and not in W)

  /* ── the numbers ── */
  var TUNE = window.MP_SPILL_TUNE || {};
  var T_LOOSE = 1.1;                  // s: the cork works loose before it goes, counted from when it can be seen
  var T_DRAIN = TUNE.T || 3.8;        // s: the pool runs out (fast at first, slower as its level falls)
  var T_RUN = 3.6, T_SPLASH = 0.9, STEADY = 0.62;   // s: the tap begins to close (a second and a half later it is dry): after the cork, and when it runs once more, for a pop that comes by later; and how hard it runs, once the first gush is over
  var DRIPS = [0.3, 0.8, 1.6];        // s after that: the spout's last drops
  var G = TUNE.G || 1300, DRAG = TUNE.DRAG || 1.2;   // px/s², 1/s: falling water (it settles near 1080 px/s)
  var HR = TUNE.HR || 26, REST = TUNE.REST || 4.6, K = TUNE.K || 0.45, KN = TUNE.KN || 0.65;   // a particle's reach; rest density; pressure and near pressure (px of push a step)
  var STEP = 1 / 90, PR = 7;          // s: the fluid's own step; px: a particle's body against the cork
  var RS = TUNE.RS || 17;             // px: the radius of a particle's field (what is drawn)
  var MAXP = 1050, MAXS = 1500, LIFE = 3.2;   // particles; drops of spray; s: water still on the page by then dries away (a fall down the window takes 1 to 2; a drop would go on beside whoever scrolls as fast as it falls)
  var OBSTACLES = '#club .postcard--club .postcard__card, #club-title, #club .club__copy .lede, #club .perks li';
  var CORK_R = 13;                    // px: the cork, as a ball, against the boxes

  /* ── where things are (page px) ── */
  var top0 = 0, H = 1, W = 1, VH = 1, DH = 1e9, lipY = 0, spoutX = 0, mouthY = 0, sc = 1;
  function pageTop(el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
  function measure() {
    top0 = pageTop(hero); H = hero.offsetHeight || 1; W = html.clientWidth || 1; VH = window.innerHeight || 1; DH = Math.max(html.scrollHeight || 0, VH);
    lipY = top0 + H; sc = mid.matches ? 1 : 0.84;
    // the spout hangs at the tap (site/cards.css), and the pop's way leads under it (site/rider.js)
    var tap = doc.querySelector('[data-tap]');
    spoutX = Math.round(tap && tap.offsetParent !== null ? tap.getBoundingClientRect().left : W * 0.5); mouthY = lipY + 44 * sc;
    if (spout) { spout.style.left = spoutX + 'px'; spout.style.setProperty('--sc', sc); }
  }

  /* ── the pool's level: a clock, started by the cork ── */
  var state = 'full', tLoose = 0, tPour = 0, amt = 0, dripN = 0, weep = 0, hiss = 0, lure = 0, body = 1;   // (body: how thick the water is drawn: thin while it squeezes past the cork)
  // The beach at the pool's far end (px from its top), under the awning. It belongs to the page's left edge: deep there, coming down
  // along the margin, and thinning out towards the right, where it goes in under the awning behind the pop. With two columns it
  // stays above the small line of type and puts out a tongue of sand past the end of it; on one column it fills the corner beside
  // the pop. reach: how far a wave runs up the sand; from: where its line starts from as the pool runs out, all of it, the pale
  // shallows below it too, still out of sight behind the awning. (All of it by the layout, not by where things show: the awning
  // and the words are still on their way when this is first asked.)
  var B = { hem: 0, y: 0, edge: [0, 1, 0], tongue: [0, 1, 0], fall: 0, k: 1, reach: 0, from: 0, pop: 1e9 }, laid = -1, awn = hero.querySelector('.awning--hero'), kick0 = hero.querySelector('.hero__copy .eyebrow'), line1 = hero.querySelector('.hero__l1'), floatEl = doc.getElementById('heroFloat'), drain = { el: hero, line: 0, amt: 0, reach: 0, k: 1, shore: [0, 1, 0, 0], shoreB: [0, 1, 0, 0] };
  function spot(el) { var x = 0, e = el; if (!el || !el.offsetWidth) return null; while (e) { x += e.offsetLeft; e = e.offsetParent; } return { left: x, top: pageTop(el) - top0, width: el.offsetWidth, height: el.offsetHeight }; }
  function beach() {
    var f = spot(floatEl), k = spot(kick0), l = spot(line1), a0 = spot(awn), R = f ? 1.27 * Math.min(f.height / 6.48, f.width / 3.67) : 100, d;   // (R: the pop's ball)
    B.hem = a0 ? a0.top + a0.height : 0;
    if (wide.matches && k && l) {
      var end = k.left + Math.min(k.width, 290);       // (the end of the small line)
      d = clamp(k.top - 20 - B.hem, 40, 112);          // (as deep as there is room above it)
      B.fall = (d + 6) / Math.min(W * 0.86, 1300); B.y = B.hem + d;
      B.edge = [-40, Math.max(k.left * 0.95, 110), clamp(k.left * 0.62, 22, 130)];
      B.tongue = [end + 96, 118, clamp(l.top + l.height * 0.09 - 14 - (B.y - B.fall * (end + 96)), 0, 40)];
      B.reach = clamp(d * 0.24, 12, 24); B.k = 1440 / W; B.pop = 1e9;
    } else {
      var side = f ? f.left + f.width / 2 - R : W * 0.3;   // (the room at the left of the pop)
      d = mid.matches ? 34 : 24; B.y = B.hem + d; B.fall = (d - 6) / W;
      B.edge = [-26, side * 1.12, clamp(side * 1.05, 96, 190)]; B.tongue = [W * 0.8, W * 0.12, mid.matches ? 16 : 10];
      B.reach = mid.matches ? 20 : 14; B.k = mid.matches ? 1.3 : 2; B.pop = side;
    }
    B.from = B.hem - 165 - B.reach - B.edge[2] - B.tongue[2];
  }
  function applyDrain() {
    var still = (amt === 0 || amt === 1) && (amt !== laid || state === 'full' || state === 'empty');   // (nothing up there is measured again while the water runs)
    if (still) { beach(); laid = amt; }
    drain.line = lerp(B.from, B.y, amt); drain.amt = amt > 0 ? 1 : 0; drain.reach = B.reach; drain.k = B.k;
    drain.shore = [B.edge[0], B.edge[1], B.edge[2], B.fall]; drain.shoreB = [B.tongue[0], B.tongue[1], B.tongue[2], 0];
    Water.drain = drain;
    if (still && MP.beach) MP.beach.lay();
  }
  // (as the water's own program has it, shoreAt: where the waves rest once the water has drawn back, px from its top)
  function shoreY(x) { var a = (x - B.edge[0]) / B.edge[1], b = (x - B.tongue[0]) / B.tongue[1], u = x * B.k; return B.y + B.edge[2] * Math.exp(-a * a) + B.tongue[2] * Math.exp(-b * b) - B.fall * x + 5.5 * Math.sin(u * 0.0131 + 0.9) + 3.2 * Math.sin(u * 0.0317 + 2.2) + 1.7 * Math.sin(u * 0.0713 + 0.4); }

  /* ── the spout and its cork ── */
  var spout = null, cork = null;
  // Both are painted once, pixel by pixel (paint: 3 device px to the px, 4 samples each), as things under the page's one
  // sun (upper left), seen a little from below: the spout hangs under the pool's edge.
  function hash(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vn(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
  }
  function bell(x, c, w) { x = (x - c) / w; return Math.exp(-x * x); }
  function paint(w, h, fn) {
    var S = 3, c = doc.createElement('canvas'); c.width = w * S; c.height = h * S; c.style.width = w + 'px'; c.style.height = h + 'px';
    var g = c.getContext('2d'); if (!g) return c;
    var im = g.createImageData(c.width, c.height), d = im.data, o = [0, 0, 0, 0], i = 0;
    for (var y = 0; y < c.height; y++) for (var x = 0; x < c.width; x++, i += 4) {
      var r = 0, gg = 0, b = 0, a = 0;
      for (var k = 0; k < 4; k++) { o[3] = 0; fn((x + 0.25 + 0.5 * (k & 1)) / S, (y + 0.25 + 0.5 * (k >> 1)) / S, o); r += o[0] * o[3]; gg += o[1] * o[3]; b += o[2] * o[3]; a += o[3]; }
      if (a > 0) { d[i] = clamp(r / a, 0, 1) * 255; d[i + 1] = clamp(gg / a, 0, 1) * 255; d[i + 2] = clamp(b / a, 0, 1) * 255; d[i + 3] = a * 63.75; }
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  // turned brass. u: where across the round (-1 .. 1); v: where down a bead (-1 .. 1), or null on a plain length of pipe;
  // dim: shade it sits in. A bright band where it faces the sun, a darker one beside it, a softer light on its far
  // flank, a thread of light on each edge; a bead takes the light on its upper shoulder; a faint grain of the lathe.
  function brass(u, v, dim, x, y, o) {
    var nz = Math.sqrt(Math.max(0, 1 - u * u));
    var e = 0.3 + 0.95 * bell(u, -0.42, 0.17) + 0.3 * bell(u, 0.52, 0.2) - 0.16 * bell(u, 0.08, 0.13);
    e = e * (0.32 + 0.68 * Math.pow(nz, 0.7)) + 0.26 * bell(Math.abs(u), 0.94, 0.035) * (u > 0 ? 0.8 : 0.4);
    if (v != null) e *= 0.8 + 0.6 * bell(v, -0.42, 0.34) - 0.28 * Math.max(0, v);
    e *= (0.96 + 0.08 * vn(x * 2.6, y * 0.35)) * dim;
    var t = clamp(e, 0, 1.4), k = t < 0.6 ? t / 0.6 : (t - 0.6) / 0.8;
    o[0] = t < 0.6 ? lerp(0.3, 0.8, k) : lerp(0.8, 1, k); o[1] = t < 0.6 ? lerp(0.19, 0.6, k) : lerp(0.6, 0.95, k); o[2] = t < 0.6 ? lerp(0.05, 0.24, k) : lerp(0.24, 0.72, k);
    o[3] = 1;
  }
  // the spout, in a box 72 x 52: a wall plate, a neck, a collar, a length of pipe, the bead of its mouth; the mouth
  // itself is an ellipse (its bore left clear: the cork, or the dark of the pipe, shows through from behind)
  function spoutPx(x, y, o) {
    bodyPx(x, y, o);
    if (!o[3]) return;                                 // (the wheel's shade on the brass behind it: right and down)
    var d = Math.abs(Math.sqrt((x - 38.4) * (x - 38.4) + (y - 21.4) * (y - 21.4)) - WR), c = Math.sqrt((x - 38) * (x - 38) + (y - 21) * (y - 21));
    var s = 1 - Math.max(0.5 * clamp(1 - (d - 1.2) / 3, 0, 1), 0.42 * clamp(1 - (c - 3) / 3.4, 0, 1)); o[0] *= s; o[1] *= s; o[2] *= s;
  }
  function bodyPx(x, y, o) {
    var dx = x - 36, ax = Math.abs(dx), my = 44, ex = dx / 16, ey = (y - my) / 3.7, ee = ex * ex + ey * ey, v, hw;
    if (ee <= 1 && y > 39.5) {                         // the mouth: only the NEAR half of its rim is painted here (the far half
      var bx = dx / 12.6, by = (y - my) / 2.75;        // and the bore are behind the cork: borePx)
      if (y < my && bx * bx + by * by >= 1) brass(ex, 0.8, 0.78, x, y, o);
      return;
    }
    if (y >= my) return;
    if (y >= 37 && ax <= 16) {                         // the bead of the mouth (its lower edge is the mouth's near rim)
      var arc = my - 3.7 * Math.sqrt(Math.max(0, 1 - ex * ex));
      if (y < arc) { v = lerp(-1, 1, (y - 37) / Math.max(arc - 37, 0.5)); hw = 13.5 + 2.5 * Math.sqrt(Math.max(0, 1 - v * v * 0.8)); if (ax <= hw) brass(dx / hw, v, 1, x, y, o); }
      return;
    }
    if (y >= 29 && ax <= 13.5) { brass(dx / 13.5, null, 0.8 + 0.2 * clamp((y - 29) / 3, 0, 1), x, y, o); return; }      // pipe (in the collar's shade at its top)
    if (y >= 22 && y < 29) {                           // the collar
      v = (y - 25.5) / 3.5; hw = 13.5 + 2.4 * Math.sqrt(Math.max(0, 1 - v * v));
      if (ax <= hw) brass(dx / hw, v, 1, x, y, o);
      return;
    }
    if (y >= 8.6 && y < 22 && ax <= 12) { brass(dx / 12, null, 0.62 + 0.38 * clamp((y - 8.6) / 5, 0, 1), x, y, o); return; }   // neck (in the plate's shade)
    if (y < 9 && y >= 0 && ax <= 28) {                 // the wall plate, face on: a bevel that takes the light above and falls to shade below
      var qx = ax - 25.4, qy = Math.abs(y - 4.5) - 1.9;
      if (qx > 0 && qy > 0 && qx * qx + qy * qy > 6.8) return;         // rounded corners
      var e = 0.52 + 0.2 * bell(dx, -9, 14) + (y < 1.3 ? 0.36 : 0) - (y > 7.6 ? 0.26 : 0) + 0.05 * (vn(x * 0.5, y * 2.4) - 0.5);
      var sx = ax - 21, sy = y - 4.5, sr = sx * sx + sy * sy;          // two screws
      if (sr < 3.4) e = Math.abs(sy + sx * (dx > 0 ? 0.6 : -0.6)) < 0.42 ? 0.2 : 0.5 + 0.28 * bell(sx + sy, -1, 0.9);
      else if (sr < 5.2) e -= 0.2;
      o[0] = lerp(0.3, 0.98, e); o[1] = lerp(0.19, 0.8, e); o[2] = lerp(0.05, 0.4, e); o[3] = 1;
    }
  }
  // behind the cork, in the same box as the spout: the far half of the mouth's rim, and the dark of the pipe inside it
  // (a little light on its far wall)
  function borePx(x, y, o) {
    var dx = x - 36, my = 44, ex = dx / 16, ey = (y - my) / 3.7;
    if (ex * ex + ey * ey > 1 || y <= 39.5) return;
    var bx = dx / 12.6, by = (y - my) / 2.75, bb = bx * bx + by * by;
    if (bb >= 1) { brass(ex, 0.8, y > my ? 0.7 : 0.78, x, y, o); return; }
    var k = clamp(0.1 + 0.5 * clamp(by, 0, 1) * (1 - 0.5 * bx * bx), 0, 1);
    o[0] = lerp(0.07, 0.42, k); o[1] = lerp(0.045, 0.3, k); o[2] = lerp(0.02, 0.12, k); o[3] = 1;
  }
  // the cork, in a box 32 x 40: it tapers toward the end that goes in (up); its outer end is seen a little from below.
  // Natural cork: a warm, mottled ground, small dark pores drawn out across it, a few pale flecks; matt.
  function corkTone(x, y, sh, o) {
    var m = vn(x * 0.55, y * 0.55) * 0.6 + vn(x * 1.7 + 5, y * 1.7) * 0.4;
    var r = lerp(0.72, 0.9, m), g = lerp(0.53, 0.72, m), b = lerp(0.31, 0.49, m);
    var p = vn(x * 2.3 + 11, y * 1.05 + 4);
    if (p > 0.7) { var k = clamp((p - 0.7) * 5, 0, 1) * 0.55; r *= 1 - k * 0.5; g *= 1 - k * 0.6; b *= 1 - k * 0.68; }
    var f = vn(x * 3.1 + 2, y * 3.1 + 9); if (f > 0.8) { f = (f - 0.8) * 1.6; r += f * 0.3; g += f * 0.27; b += f * 0.22; }
    o[0] = r * sh; o[1] = g * sh; o[2] = b * sh; o[3] = 1;
  }
  function corkPx(x, y, o) {
    var dx = x - 16, cy = 35.2, ex = dx / 14.5, ey = (y - cy) / 3.7, ee = ex * ex + ey * ey;
    if (ee <= 1) { corkTone(x * 1.3 + 40, y * 3.2, 1.02 + 0.07 * (1 - ee) - 0.07 * ex - 0.05 * ey, o); return; }    // its end
    if (y < 1 || y > cy) return;
    var hw = lerp(11, 14.5, (y - 1) / (cy - 1)), u = dx / hw;
    if (Math.abs(u) > 1) return;
    if (y < 1 + 1.3 * (1 - Math.sqrt(1 - u * u * 0.9))) return;                      // (the corners of its inner end are eased)
    var nz = Math.sqrt(1 - u * u), sh = 0.52 + 0.4 * clamp(-0.5 * u + 0.86 * nz, 0, 1) + 0.1 * bell(u, -0.45, 0.3);
    var arc = cy - 3.7 * Math.sqrt(Math.max(0, 1 - ex * ex));
    if (y > arc - 1) sh *= 1.09;                                                      // the worn edge of its end
    corkTone(x, y, sh * (0.9 + 0.1 * (y - 1) / (cy - 1)), o);
  }
  // the wheel one turns it by, in front of the neck: pink enamel on five spokes, a brass nut. (nx, ny: the slope; the page's one
  // sun, upper left.) Its rim keeps still, being the same all round, with the sun always on its upper left; only the spokes turn
  var WR = 11.9;
  function lit(nx, ny, o, brassy) {
    var nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), d = Math.max(0, -0.46 * nx - 0.62 * ny + 0.64 * nz), h = Math.pow(Math.max(0, -0.254 * nx - 0.342 * ny + 0.905 * nz), brassy ? 26 : 46);
    var e = 0.36 + 0.78 * d + 0.12 * Math.max(0, 0.6 * nx + 0.6 * ny);
    if (brassy) { o[0] = 0.86 * e + 0.5 * h; o[1] = 0.64 * e + 0.5 * h; o[2] = 0.26 * e + 0.4 * h; } else { o[0] = 0.99 * e + 0.75 * h; o[1] = 0.03 * e + 0.8 * h; o[2] = 0.54 * e + 0.78 * h; }
    o[3] = 1;
  }
  function rimPx(x, y, o) {
    var dx = x - 18, dy = y - 18, r = Math.sqrt(dx * dx + dy * dy) + 1e-4, q = (r - WR) / 2.6;
    if (q > -1 && q < 1) lit(dx / r * q, dy / r * q, o);
  }
  function handPx(x, y, o) {
    var dx = x - 18, dy = y - 18, r = Math.sqrt(dx * dx + dy * dy);
    if (r < 4.1) { lit(dx / 4.1 * 0.86, dy / 4.1 * 0.86, o, true); return; }
    if (r > WR) return;
    for (var k = 0; k < 5; k++) {
      var a = (k * 0.4 - 0.5) * Math.PI, c = Math.cos(a), s = Math.sin(a), u = dx * c + dy * s, q = (dy * c - dx * s) / lerp(1.9, 1.45, (u - 4) / 8);
      if (u > 0 && q > -1 && q < 1) { lit(-s * q * 0.9, c * q * 0.9, o); return; }
    }
  }
  function makeSpout() {
    if (spout) return;
    spout = doc.createElement('button'); spout.type = 'button'; spout.className = 'spout is-turned'; spout.setAttribute('aria-label', 'Turn the tap: the water runs');
    var bore = paint(72, 52, borePx); bore.className = 'spout__bore';
    cork = doc.createElement('span'); cork.className = 'cork'; cork.setAttribute('aria-hidden', 'true'); cork.appendChild(paint(32, 40, corkPx));
    var body = paint(72, 52, spoutPx); body.className = 'spout__body';
    var hand = paint(36, 36, handPx); hand.className = 'spout__hand'; var rim = paint(36, 36, rimPx); rim.className = 'spout__rim';
    spout.appendChild(bore); spout.appendChild(cork); spout.appendChild(body);       // (the cork stands in the mouth: before the far rim and the bore, behind the near rim)
    spout.appendChild(hand); spout.appendChild(rim);
    spout.addEventListener('click', turn);
    club.appendChild(spout);
    measure();
  }
  // the cork in flight: a ball that falls, knocks once on each edge it meets and on the pop, and is carried by the water
  var ck = { on: false, back: false, top: 0, x: 0, y: 0, vx: 0, vy: 0, a: 0, w: 0, t: 0, hit: -1, lx: 0, ly: 0, la: 0 };
  function freeCork() {
    if (!cork) return;
    cork.classList.remove('is-loose'); cork.style.animationDuration = ''; cork.classList.add('is-free');
    ck.back = ball.on && ball.z > 0.5 * ball.r;       // (the pop is in front of the tap just then: the cork falls behind it)
    var host = ck.back && doc.getElementById('main') || doc.body; ck.top = host === doc.body ? 0 : pageTop(host);
    host.appendChild(cork);                          // (absolute, in the page's own coordinates: it scrolls with the page, as the water's canvas does)
    ck.on = true; ck.x = spoutX; ck.y = mouthY + 16 * sc; ck.a = -0.05; ck.t = 0; ck.hit = -1; ck.lx = ck.x; ck.ly = ck.y; ck.la = ck.a;
    ck.vx = (rnd() < 0.5 ? -1 : 1) * (50 + rnd() * 70); ck.vy = 640; ck.w = (ck.vx > 0 ? 1 : -1) * (7 + rnd() * 5);
    placeCork();
  }
  function placeCork() {
    if (cork && ck.on) cork.style.transform = 'translate3d(' + lerp(ck.lx, ck.x, part).toFixed(2) + 'px,' + (lerp(ck.ly, ck.y, part) - ck.top).toFixed(2) + 'px,0) rotate(' + lerp(ck.la, ck.a, part).toFixed(3) + 'rad) scale(' + sc + ')';
  }
  function stepCork(h, sy) {
    ck.t += h; ck.lx = ck.x; ck.ly = ck.y; ck.la = ck.a;
    ck.vy += G * 1.1 * h; ck.vx *= 1 - 0.5 * h; ck.vy *= 1 - 0.5 * h;
    // the water carries it: what is near it drags it along, and goes round it
    var ax = 0, ay = 0, m = 0, i, R2 = 34 * 34, rr = CORK_R + PR;
    for (i = 0; i < n; i++) {
      var dx = px[i] - ck.x, dy = py[i] - ck.y, d2 = dx * dx + dy * dy;
      if (d2 > R2) continue;
      ax += vx[i] - ck.vx; ay += vy[i] - ck.vy; m++;
      if (d2 < rr * rr && d2 > 1e-4) { var d = Math.sqrt(d2), q = (rr - d) / d; px[i] += dx * q; py[i] += dy * q; }
    }
    if (m) { var kf = Math.min(1, m * 0.05) * 5 * h; ck.vx += ax / m * kf; ck.vy += ay / m * kf * 0.5; }
    ck.x += ck.vx * h; ck.y += ck.vy * h; ck.a += ck.w * h;
    for (var k = 0; k < boxes.length; k++) {         // it knocks once on each edge it meets, and tumbles on
      var b = boxes[k];
      if (ck.hit === k || ck.x <= b[0] - CORK_R || ck.x >= b[2] + CORK_R || ck.y <= b[1] - CORK_R || ck.y >= b[3]) continue;
      ck.hit = k;
      if (ck.vy > 120 && ck.y < b[1] + 40) { ck.vy = -ck.vy * 0.34; ck.vx += (rnd() < 0.5 ? -1 : 1) * (60 + rnd() * 120); ck.w = ck.vx / CORK_R * 1.4; }
    }
    if (ball.on && !ck.back) {                       // and off the pop's ball
      var bx = ck.x - ball.x, by = ck.y - ball.y, bd = Math.sqrt(bx * bx + by * by) + 1e-4, br = ball.r + CORK_R;
      if (bd < br) {
        bx /= bd; by /= bd; ck.x = ball.x + bx * br; ck.y = ball.y + by * br;
        var vn = ck.vx * bx + ck.vy * by; if (vn < 0) { ck.vx -= 1.5 * vn * bx; ck.vy -= 1.5 * vn * by; ck.w += (bx > 0 ? 1 : -1) * 4; }
      }
    }
    if (ck.y > Math.min(sy + VH + 90, DH - 40) || ck.y < sy - 600 || ck.x < -80 || ck.x > W + 80 || ck.t > 14) {   // (never past the foot of the page: it must not lengthen it)
      ck.on = false; if (cork && cork.parentNode) cork.parentNode.removeChild(cork);
    }
  }

  /* ── the water on the page: particles (page px) ── */
  var px = new Float32Array(MAXP), py = new Float32Array(MAXP), ox = new Float32Array(MAXP), oy = new Float32Array(MAXP);
  var lx = new Float32Array(MAXP), ly = new Float32Array(MAXP);   // where each was a step ago (draw: between the two)
  var vx = new Float32Array(MAXP), vy = new Float32Array(MAXP), age = new Float32Array(MAXP), den = new Float32Array(MAXP), torn = new Float32Array(MAXP), over = new Int8Array(MAXP);
  var pz = new Float32Array(MAXP), oz = new Float32Array(MAXP), vz = new Float32Array(MAXP), on = new Int8Array(MAXP), hold = new Float32Array(MAXP), fine = new Float32Array(MAXP), nz = new Float32Array(MAXP), la = new Float32Array(MAXP);   // depth (towards the reader; the tap's water falls at 0); on: it clings to the pop, and moves with it (its speed is then the speed along it); how far round the ball it lets go (9: it does not); how much of a particle it is; which way the skin under it faces (1: towards the reader); la: how long ago it landed, s
  var n = 0, emitAcc = 0, quality = 1;
  var hitX = 0, hitY = 0, hitA = 0, wetT = 0;          // what the water has done to the pop since the last frame (its push), and how long the pop has stood in it
  // spray: small drops thrown up where the water lands; they only fall
  var sx = new Float32Array(MAXS), sy_ = new Float32Array(MAXS), svx = new Float32Array(MAXS), svy = new Float32Array(MAXS), sage = new Float32Array(MAXS), slife = new Float32Array(MAXS), ssz = new Float32Array(MAXS), sz = new Float32Array(MAXS);
  var ns = 0;
  var seed = 9137;
  var FILM = 1.5, SPILL = TUNE.SPILL || 0.62, SPREAD = TUNE.SPREAD || 0.8, SLIP = 0.55;   // px: how far off the pop's skin its water lies; how much of what runs out to the sides spills over them; how much of its fall goes into running out where it lands; how much of a jolt it slides with
  var ballN = 0, ballG = 1.1, stemN = 0, stemG = 1.5, endK = 0, endGo = false, beat = 0;      // the ball and the stick: how much water is on each, its drag (thin water runs slower), and the beat of the thread that leaves its end
  var lumpT = 0.3, lumpM = 5, lumpS = 1, lumpY = 0, jetC = 0, jetB = false;   // now and then a bigger lump lets go at a side of the ball: in how long, how much of it, on which side, how far down; and the stretches of the fall that hold together
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  function gauss() { return (rnd() + rnd() + rnd() + rnd() - 2) / 0.58; }
  function add(x, y, ux, uy, z) {
    if (n >= MAXP) return;
    px[n] = lx[n] = x; py[n] = ly[n] = y; pz[n] = oz[n] = z || 0; vx[n] = ux; vy[n] = uy; vz[n] = 0; age[n] = 0; den[n] = 3; torn[n] = 0; over[n] = -1; on[n] = 0; hold[n] = 9; fine[n] = 1; nz[n] = 0; la[n] = 9; n++;
  }
  function move(i, j) {                              // (j's place is taken over by i)
    px[i] = px[j]; py[i] = py[j]; pz[i] = pz[j]; ox[i] = ox[j]; oy[i] = oy[j]; oz[i] = oz[j]; lx[i] = lx[j]; ly[i] = ly[j]; vx[i] = vx[j]; vy[i] = vy[j]; vz[i] = vz[j];
    age[i] = age[j]; den[i] = den[j]; torn[i] = torn[j]; over[i] = over[j]; on[i] = on[j]; hold[i] = hold[j]; fine[i] = fine[j]; nz[i] = nz[j]; la[i] = la[j];
  }
  function spray(x, y, ux, uy, life, size, z) {
    if (ns >= MAXS || quality < 0.8) return;
    sz[ns] = z || 0; sx[ns] = x; sy_[ns] = y; svx[ns] = ux; svy[ns] = uy; sage[ns] = 0; slife[ns] = life; ssz[ns] = size; ns++;
  }
  // the stream out of the spout: its speed, its width and how much of it there is all fall with the pool's level
  var emitK = 0;                                     // (evenly over the mouth, not at random: a calm column)
  function emitJet(dt, k) {
    var v = 250 + 430 * k, w = (4 + 24 * Math.pow(k, 0.8)) * sc, corked = state === 'loose', burst = first && !corked ? Math.exp(-tPour / 0.22) : 0;
    emitAcc += v * (w + 5) / 88 * quality * dt;
    while (emitAcc >= 1) {
      emitAcc -= 1;
      var n0 = n, at = corked ? (rnd() < 0.5 ? -1 : 1) * (12.5 + 3 * rnd()) * sc : ((emitK = (emitK + 0.618034) % 1) - 0.5) * Math.min(w, 17 * sc);   // (past the cork: down both its sides)
      add(spoutX + at, mouthY - 16 * sc + rnd() * v * dt, gauss() * (3 + 60 * burst), v * (0.97 + 0.06 * rnd()), gauss() * 0.24 * Math.min(w, 17 * sc));
      if (n > n0 && !corked) { if (jetC-- <= 0) { jetC = 5 + rnd() * 7; jetB = rnd() < (ball.on ? 0.36 * clamp(ball.r * ball.r / 5184, 0.42, 1) : 0.36); } if (jetB) hold[n0] = 1; }
      if (n > n0 && corked) fine[n0] = lerp(0.56, 0.74, lure);
      else if (n > n0 && k < 0.2) fine[n0] = 0.7;
      if (n > n0) age[n0] = 0.1;                     // (it starts up inside the pipe, out of sight: whole by the time it shows)
    }
  }
  function pop() {                                   // the instant the cork goes: a burst round it
    for (var i = 0; i < 20; i++) { var n0 = n; add(spoutX + gauss() * 9 * sc, mouthY + 4 + rnd() * 16, gauss() * 110, 300 + rnd() * 320, gauss() * 7); if (n > n0) { fine[n0] = 0.3 + 0.25 * rnd(); torn[n0] = 0.02; } }
    for (i = 0; i < 80; i++) { var an = (rnd() - 0.5) * 3, q = rnd(); spray(spoutX + gauss() * 9 * sc, mouthY + 4 + rnd() * 26, Math.sin(an) * (160 + q * 420), Math.cos(an) * (120 + q * 460) - 70, 0.6 + rnd() * 0.6, 0.1 + 0.4 * rnd() * rnd()); }
  }
  // what the water meets, read while water is on the page (page px). The boxes [left, top, right, bottom] are steps:
  // the water breaks on each one's upper edge, is thrown about, and tumbles on down its face. The pop (it may be riding down the
  // page just then) is a ball on a stick, in depth too: the water runs round it, and along it.
  // ball: where it is drawn now (site/rider.js: body); was: where it was at the water's last step (what clings is carried along).
  // (x, y, z: the ball's middle; r: its radius; o: its rim's; ax, ay, az: the stick's direction; len: from the middle to its foot; w: half its width; vx, vy: how
  // fast it goes, px/s; ox, oy, oz: how fast it turns, rad/s, about that axis; sp: of that, about its stick; spin: how far it is turned about it; at, wait: when that was read, and how long ago)
  var boxes = [], ball = { on: false, x: 0, y: 0, z: 0, r: 1, o: 1, ax: 0, ay: 1, az: 0, len: 1, w: 1, vx: 0, vy: 0, ox: 0, oy: 0, oz: 0, sp: 0, spin: 0, at: 0, wait: 0 }, was = { on: false, x: 0, y: 0, z: 0, r: 1, ax: 0, ay: 1, az: 0, len: 1, w: 1, vx: 0, vy: 0, ox: 0, oy: 0, oz: 0 };
  // In front of the tap or under it? As long as it covers any of the spout's mouth the pop is in front of the spout, and so in front of what
  // comes out of it: the water falls behind it. Clear of the mouth, it is under it, and the water falls on it.
  function depth() {
    for (var g = 1e9, k = -1; k < 2; k++) { var d = clamp(spoutX + k * 15 * sc - ball.x, -ball.r, ball.r); g = Math.min(g, ball.y - Math.sqrt(ball.r * ball.r - d * d) - mouthY); }
    g = clamp((g - 3) / 20, 0, 1); return lerp(ball.r + 16 * sc, -0.16 * ball.r, g * g * (3 - 2 * g));
  }
  function readBoxes(dt) {
    var els = doc.querySelectorAll(OBSTACLES), sy = window.scrollY || 0;
    boxes.length = 0;
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.width > 8 && r.height > 8) boxes.push([r.left, r.top + sy, r.right, r.bottom + sy]);
    }
    var b = MP.rider && MP.rider.body ? MP.rider.body() : null, had = ball.on;
    ball.on = !!b; if (!b) return;
    var l = Math.sqrt(b.dx * b.dx + b.dy * b.dy + b.dz * b.dz) || 1, q = had && !b.live ? 1 - Math.exp(-dt / 0.06) : 1, x0 = ball.x, y0 = ball.y, ax = ball.ax, ay = ball.ay, az = ball.az;   // (where the stick's place is not read at every frame: eased)
    ball.x = b.x; ball.y = b.y; ball.r = b.r; ball.o = b.o; ball.w = b.w; ball.len = l;
    ball.ax = lerp(ax, b.dx / l, q); ball.ay = lerp(ay, b.dy / l, q); ball.az = lerp(az, b.dz / l, q);
    ball.z = lerp(ball.z, depth(), had ? 1 - Math.exp(-dt / 0.045) : 1);
    // how fast it goes and turns, over some 20 ms
    var k = had ? 1 / Math.max(dt, 0.004) : 0, e = had ? 1 - Math.exp(-dt / 0.02) : 1;
    ball.vx += (clamp((b.x - x0) * k, -2600, 2600) - ball.vx) * e; ball.vy += (clamp((b.y - y0) * k, -2600, 2600) - ball.vy) * e;
    // (its turn: from one picture of it to the next, of which there may be fewer than the page has frames)
    ball.wait += dt; if (had && b.at === ball.at && ball.wait < 0.05) return;
    k = had ? 1 / Math.max(ball.wait, 0.004) : 0; e = had ? 1 - Math.exp(-ball.wait / 0.02) : 1; ball.wait = 0; ball.at = b.at;
    var da = had ? (b.spin || 0) - ball.spin : 0; ball.spin = b.spin || 0; ball.sp += (clamp(Math.abs(da) > 2.5 ? 0 : da * k, -45, 45) - ball.sp) * e;
    ball.ox += ((ay * ball.az - az * ball.ay) * k + ball.sp * ball.ax - ball.ox) * e; ball.oy += ((az * ball.ax - ax * ball.az) * k + ball.sp * ball.ay - ball.oy) * e; ball.oz += ((ax * ball.ay - ay * ball.ax) * k + ball.sp * ball.az - ball.oz) * e;
  }
  // how far a point is off the pop's skin (sD), which way is out (sX, sY, sZ), and how far along the stick it is, from the ball's
  // middle (sA). The ball and the stick run into each other in a small hollow, as they do.
  var sD = 0, sX = 0, sY = 0, sZ = 0, sA = 0;
  function skin(x, y, z) {
    var X = x - was.x, Y = y - was.y, Z = z - was.z, e = Math.sqrt(X * X + Y * Y + Z * Z) + 1e-4, a = e - was.r;
    sA = X * was.ax + Y * was.ay + Z * was.az;
    var s = clamp(sA, 0, was.len), U = X - was.ax * s, V = Y - was.ay * s, T = Z - was.az * s, f = Math.sqrt(U * U + V * V + T * T) + 1e-4, b = f - was.w;
    var k = was.r * 0.16, h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1);
    sD = lerp(b, a, h) - k * h * (1 - h); sX = lerp(U / f, X / e, h); sY = lerp(V / f, Y / e, h); sZ = lerp(T / f, Z / e, h);
    var l = Math.sqrt(sX * sX + sY * sY + sZ * sZ) + 1e-4; sX /= l; sY /= l; sZ /= l;
  }
  // The pop goes a part (t) of the way from where the last step had it to where it is now, and turns. What clings to it goes along, but it
  // has its own weight: it would rather keep the speed it had. So it gets a jolt whenever the pop sets off, stops, swings or spins (fx, fy,
  // fz: what that does to its speed along the pop); it slides, and where the jolt is harder than its hold it flies off (step)
  var fx = new Float32Array(MAXP), fy = new Float32Array(MAXP), fz = new Float32Array(MAXP), uX = 0, uY = 0, uZ = 0;
  function skinV(X, Y, Z) { uX = was.vx + was.oy * Z - was.oz * Y; uY = was.vy + was.oz * X - was.ox * Z; uZ = was.ox * Y - was.oy * X; }   // how fast the pop's skin itself goes there (from the ball's middle)
  function off(i) { on[i] = 0; skinV(px[i] - was.x, py[i] - was.y, pz[i] - was.z); vx[i] += uX; vy[i] += uY; vz[i] += uZ; }   // it comes off, and goes on with the speed it has
  function carry(t, h) {
    var i, X, Y, Z;
    if (!ball.on) { if (was.on) { for (i = 0; i < n; i++) if (on[i]) { off(i); age[i] = 0.3; loose(i); } was.on = false; } return; }
    if (!n) was.on = false;                          // (no water on the way: nothing to carry, and the pop has not moved since the last of it)
    var fresh = !was.on, x = fresh ? ball.x : lerp(was.x, ball.x, t), y = fresh ? ball.y : lerp(was.y, ball.y, t), z = fresh ? ball.z : lerp(was.z, ball.z, t), r = fresh ? ball.r : lerp(was.r, ball.r, t);
    var ax = fresh ? ball.ax : lerp(was.ax, ball.ax, t), ay = fresh ? ball.ay : lerp(was.ay, ball.ay, t), az = fresh ? ball.az : lerp(was.az, ball.az, t), l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
    ax /= l; ay /= l; az /= l;
    if (!fresh) {                                    // (its turn in this step, as an axis with the angle for a length: from the stick's old direction to the new, and about the stick)
      var a = ball.sp * h, rx = was.ay * az - was.az * ay + a * ax, ry = was.az * ax - was.ax * az + a * ay, rz = was.ax * ay - was.ay * ax + a * az;
      var th = Math.sqrt(rx * rx + ry * ry + rz * rz), c = Math.cos(th), s = th > 1e-5 ? Math.sin(th) / th : 1, m = th > 1e-5 ? (1 - c) / (th * th) : 0.5, g = r / was.r;
      for (i = 0; i < n; i++) if (on[i]) {
        X = px[i] - was.x; Y = py[i] - was.y; Z = pz[i] - was.z; skinV(X, Y, Z); fx[i] = uX; fy[i] = uY; fz[i] = uZ;
        var d = (rx * X + ry * Y + rz * Z) * m, X1 = (X * c + (ry * Z - rz * Y) * s + rx * d) * g, Y1 = (Y * c + (rz * X - rx * Z) * s + ry * d) * g, Z1 = (Z * c + (rx * Y - ry * X) * s + rz * d) * g;
        px[i] = x + X1; py[i] = y + Y1; pz[i] = z + Z1;
        fx[i] -= ball.vx + ball.oy * Z1 - ball.oz * Y1; fy[i] -= ball.vy + ball.oz * X1 - ball.ox * Z1; fz[i] -= ball.ox * Y1 - ball.oy * X1;
      }
    }
    was.x = x; was.y = y; was.z = z; was.r = r; was.ax = ax; was.ay = ay; was.az = az; was.len = ball.len; was.w = ball.w; was.on = true;
    was.vx = ball.vx; was.vy = ball.vy; was.ox = ball.ox; was.oy = ball.oy; was.oz = ball.oz;
  }
  // it lands on the pop, and is film from then on
  function land(i, h) {
    var ux = (px[i] - ox[i]) / h, uy = (py[i] - oy[i]) / h, hit = ux * sX + uy * sY + vz[i] * sZ, full = fine[i] === 1;
    if (hit < -40) { var hk = full ? 1 : 0.2; hitX += sX * hit * hk; hitY += sY * hit * hk; hitA -= sX * hit * hk * (sY < 0 ? 1 : -1); }
    skinV(px[i] - was.x, py[i] - was.y, pz[i] - was.z); ux -= uX; uy -= uY; var uz = vz[i] - uZ, into = Math.min(0, ux * sX + uy * sY + uz * sZ);
    px[i] += sX * (FILM - sD); py[i] += sY * (FILM - sD); pz[i] += sZ * (FILM - sD);
    ux -= into * sX; uy -= into * sY; uz -= into * sZ;
    on[i] = 1; nz[i] = sZ; torn[i] = 0; hold[i] = 9; la[i] = 0;
    if (full && into < -120) {
      // now and then a whole glob of it leaps off again, out over a side
      if (leapT < 0 && leapM >= 1 && sX * leapS > -0.2) {
        leapM--; on[i] = 0; age[i] = 0.2; whole(i, 0.8 + 0.19 * rnd()); vz[i] = leapZ;
        ox[i] = px[i] - (was.vx + leapS * leapV + gauss() * 16) * h; oy[i] = py[i] - (was.vy - leapU + gauss() * 16) * h; return;
      }
      // what drove it in is spent on running out from there, every way over the ball, thinner and thinner (one of the fall makes three of the film)...
      var X0 = px[i], Y0 = py[i], Z0 = pz[i], many = quality >= 0.8 && n < MAXP - 130 ? 3 : 1;
      for (var c = 0; c < many; c++) {
        var j = c ? n : i, ex = X0 - spoutX + gauss() * 7, ez = 1.5 * Z0 + gauss() * 8, en = ex * sX + ez * sZ, ey = -en * sY, el, k;
        ex -= en * sX; ez -= en * sZ; el = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-3; ex /= el; ey /= el; ez /= el;
        if (c) { add(X0 + ex * 3 * c, Y0 + ey * 3 * c, 0, 0, Z0 + ez * 3 * c); if (j === n) break; on[j] = 1; nz[j] = sZ; age[j] = age[i]; la[j] = 0.05; }
        k = -into * SPREAD * (0.55 + 0.75 * rnd()); fine[j] = 0.6;
        // (some of what runs out to the sides spills over them: it lets go somewhere past the widest part)
        hold[j] = Math.abs(ex) > 0.5 && rnd() < SPILL ? -0.3 + 0.8 * rnd() : 9;
        var wx = ux + ex * k, wy = uy + ey * k, wz = uz + ez * k; ox[j] = px[j] - wx * h; oy[j] = py[j] - wy * h; oz[j] = pz[j] - wz * h;
        // ...and some of it leaps off at once: fine drops, thrown out low
        if (rnd() < 0.8) { var s1 = 130 + 430 * rnd(), s2 = 40 + 260 * rnd() * rnd(); spray(X0, Y0, ex * s1 + sX * s2 + gauss() * 40, ey * s1 + sY * s2 + gauss() * 40, 0.45 + rnd() * 0.45, 0.07 + 0.2 * rnd() * rnd(), Z0 + ez * 30); }
      }
      return;
    }
    fine[i] = Math.min(fine[i], 0.6);
    ox[i] = px[i] - ux * h; oy[i] = py[i] - uy * h; oz[i] = pz[i] - uz * h;
  }
  function loose(i) { torn[i] = rnd() < 0.35 ? 0.06 : 0.001; fine[i] = (0.36 + 0.2 * rnd()) * clamp(ball.r / 72, 0.62, 1.1); den[i] = 0.5; }   // (what is off the pop is small, and goes to pieces before long)
  function whole(i, f) { hold[i] = 1; torn[i] = 0; den[i] = 2.4; fine[i] = f * clamp(ball.r / 72, 0.66, 1.1); }   // (hold 1, off the pop: it keeps together with what is round it, a lump or a big drop, and only sheds drops)
  // What reaches the end of the stick goes on the way the stick points, with the speed it has: what came down all round it closes to one
  // thread, thinner than the stick, and that draws into beads farther on, as a thin jet does (its speed beats a little: what leaves
  // faster catches up with what went before). When there is little of it left it comes slowly, and falls drop by drop.
  function leave(i) {
    var al = vx[i] * was.ax + vy[i] * was.ay + vz[i] * was.az, ux = px[i] - was.x - was.ax * sA, uy = py[i] - was.y - was.ay * sA, x = was.x + was.ax * (was.len + 1) + ux * 0.5, y = was.y + was.ay * (was.len + 1) + uy * 0.5;
    if (++endK % 2 || endGo) { on[i] = 0; age[i] = LIFE + 1; return; }   // (one of the fall made three of the film; and one at a time: a thread, however much comes)
    endGo = true;
    vx[i] = was.ax * al - ux * 14; vy[i] = was.ay * al - uy * 14; vz[i] = was.az * al; off(i);
    if (al < 250) { age[i] = LIFE + 1; spray(x - ux * 0.4, y - uy * 0.4, vx[i], vy[i], 1.4, 0.24 + 0.18 * rnd(), pz[i]); return; }
    al *= 0.09 * Math.sin(beat); vx[i] += was.ax * al; vy[i] += was.ay * al; whole(i, 0.46); age[i] = 0.1; px[i] = lx[i] = ox[i] = x; py[i] = ly[i] = oy[i] = y;
  }
  // What is thrown off goes in patches: what lies side by side flies off together, at one speed, and pulls itself into a glob; other patches
  // are fine drops. gA, gB: this patch's own chance and kind; gX, gY, gZ: its middle, on the skin (or on the stick)
  var patchS = 0.3, patchT = 0, gX = 0, gY = 0, gZ = 0, gA = 0, gB = 0;
  function patch(X, Y, Z, round) {
    var a, b = 0, d = 0, q, c = was.r * 0.62;
    if (round) {
      a = Math.floor(X / c + patchS); b = Math.floor(Y / c + patchS * 1.7); d = Math.floor(Z / c + patchS * 2.3);
      gX = (a + 0.5 - patchS) * c; gY = (b + 0.5 - patchS * 1.7) * c; gZ = (d + 0.5 - patchS * 2.3) * c;
      q = was.r / (Math.sqrt(gX * gX + gY * gY + gZ * gZ) + 1); gX *= q; gY *= q; gZ *= q;
    } else { c = was.r * 0.5; a = Math.floor(sA / c + patchS); q = (a + 0.5 - patchS) * c; gX = was.ax * q; gY = was.ay * q; gZ = was.az * q; }
    q = Math.sin(a * 127.1 + b * 311.7 + d * 74.7 + patchS * 43.3) * 43758.5453; gA = q - Math.floor(q);
    q = Math.sin(a * 269.5 + b * 183.3 + d * 246.1 + patchS * 17.7) * 43758.5453; gB = q - Math.floor(q);
  }
  function glob(i, wx, wy, wz, f) {
    on[i] = 0; skinV(gX, gY, gZ); wx = wx * 0.4 + uX; wy = wy * 0.4 + uY; wz = wz * 0.4 + uZ;
    var k = (0.75 * Math.abs(wz) + 10 * Math.min(Math.abs(ball.sp), 40)) / (Math.sqrt(gX * gX + gY * gY) + 1); wx += gX * k; wy += gY * k; wz *= 0.35;   // (what would fly at the reader, or away, goes out to the sides instead, the farther the harder the pop spins: clear of the candy)
    var s = 1 / Math.sqrt(1 + (wx * wx + wy * wy + wz * wz) / 1e6);   // (never so fast that it is gone before it is seen)
    vx[i] = wx * s; vy[i] = wy * s; vz[i] = wz * s; age[i] = 0.2; whole(i, f);
  }
  var leapT = 0.1, leapM = 5, leapS = 1, leapV = 300, leapU = 200, leapZ = 0;   // in how long the next one leaps, how much of it, to which side, how fast out and up
  var thrown = 0;                                    // (QA: how much has been thrown off so far)
  function shed(i, m) {                              // it is fine drops at once
    for (; m >= 1; m--) spray(px[i] + gauss() * 3, py[i] + gauss() * 3, vx[i] * (0.8 + 0.4 * rnd()) + gauss() * 24, vy[i] * (0.8 + 0.4 * rnd()) + gauss() * 24, 0.9 + 0.6 * rnd(), (0.13 + 0.36 * rnd() * rnd()) * clamp(ball.r / 72, 0.75, 1.1), pz[i]);
    age[i] = LIFE + 1;
  }
  function drop(i, h, a) { on[i] = 0; skinV(px[i] - was.x, py[i] - was.y, pz[i] - was.z); ox[i] -= uX * h; oy[i] -= uY * h; vz[i] += uZ; age[i] = a; loose(i); }      // it comes off the pop, with the pop's own speed added to its own
  // neighbours: a grid of cells HR wide (rebuilt each step)
  var cellHead = new Int32Array(1), cellNext = new Int32Array(MAXP), gx0 = 0, gy0 = 0, gw = 1, gh = 1;
  function grid() {
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, i;
    for (i = 0; i < n; i++) { if (px[i] < minX) minX = px[i]; if (px[i] > maxX) maxX = px[i]; if (py[i] < minY) minY = py[i]; if (py[i] > maxY) maxY = py[i]; }
    gx0 = minX - HR; gy0 = minY - HR; gw = Math.max(1, Math.ceil((maxX - minX) / HR) + 3); gh = Math.max(1, Math.ceil((maxY - minY) / HR) + 3);
    if (gw * gh > 60000) { gh = Math.max(1, Math.floor(60000 / gw)); }
    if (cellHead.length < gw * gh) cellHead = new Int32Array(gw * gh);
    for (i = 0; i < gw * gh; i++) cellHead[i] = -1;
    for (i = 0; i < n; i++) {
      var c = clamp(((py[i] - gy0) / HR) | 0, 0, gh - 1) * gw + clamp(((px[i] - gx0) / HR) | 0, 0, gw - 1);
      cellNext[i] = cellHead[c]; cellHead[c] = i;
    }
  }
  var nb = new Int32Array(64), nq = new Float32Array(64), ndx = new Float32Array(64), ndy = new Float32Array(64);
  function step(h, sy) {
    var i, j, k, f;
    var big = clamp(was.r * was.r / 5184, 0.42, 1.15);   // (a small pop has smaller globs)
    stemG = lerp(9, 1.5, clamp(stemN / 16, 0, 1)); ballG = lerp(6, 1.1, clamp(ballN / (was.r * 1.4), 0, 1)); stemN = ballN = 0; endGo = false;
    beat += h * (60 + 60 * rnd());
    lumpT -= h; if (lumpT < -0.1 || lumpM < 1) { lumpT = 0.02 + 0.2 * rnd(); lumpM = (5 + 11 * rnd() * rnd()) * big; lumpS = rnd() < 0.5 ? -1 : 1; lumpY = -0.35 + 0.65 * rnd(); }
    leapT -= h; if (leapT < -0.08 || leapM < 1) { leapT = 0.05 + 0.26 * rnd(); leapM = Math.max(3, (3.5 + 9 * rnd() * rnd()) * big); leapS = rnd() < 0.5 ? -1 : 1; leapV = (230 + 240 * rnd()) * Math.sqrt(was.r / 72); leapU = 110 + 220 * rnd(); leapZ = gauss() * 80; }
    if ((patchT -= h) < 0) { patchT = 0.1 + 0.1 * rnd(); patchS = 8 * rnd(); }
    for (i = 0; i < n; i++) {
      lx[i] = px[i]; ly[i] = py[i]; ox[i] = px[i]; oy[i] = py[i]; oz[i] = pz[i]; age[i] += h;
      if (on[i]) {                                    // along the pop: gravity, the drag of its skin, and the pull that holds it there (against the speed that would throw it off)
        skin(px[i], py[i], pz[i]);
        var grip = 420000 / was.r, lump = lumpT < 0 && lumpM >= 1 && sX * lumpS > 0.42 && sY > lumpY && sY < lumpY + 0.42; la[i] += h; if (sA > was.r) stemN++; else ballN++;
        var low = sA < was.r ? clamp((sY + 0.05) / 0.6, 0, 1) : 0, kk = low * clamp((was.ay - 0.5) / 0.3, 0, 1);   // (how far round the underside it is, and how much the stick draws it there)
        // the jolt: outwards, with what its own run round the ball takes, it is more than some of the water holds on to (each a little differently): that flies off, on the way it was going
        var out = fx[i] * sX + fy[i] * sY + fz[i] * sZ, wx = vx[i] + fx[i], wy = vy[i] + fy[i], wz = vz[i] + fz[i], round = sA < was.r, jolt = (out / h + (round ? (wx * wx + wy * wy + wz * wz) / was.r : 0)) * Math.sqrt(was.r / 72), flies = jolt > (round ? 8500 : 2400);
        if (flies) { patch(px[i] - was.x, py[i] - was.y, pz[i] - was.z, round); flies = jolt > (round ? 8500 + 27000 * (0.7 * gA + 0.3 * rnd()) : 2400 + 10500 * (0.7 * gA + 0.3 * rnd())); }
        if (flies) { thrown++; if (gB < (round ? 0.68 : 0.45)) glob(i, wx, wy, wz, round ? 0.74 + 0.25 * rnd() : 0.6 + 0.2 * rnd()); else { vx[i] = wx; vy[i] = wy; vz[i] = wz; off(i); var ux = px[i] - was.x, uy = py[i] - was.y, uk = (0.6 * Math.abs(vz[i]) + 6 * Math.min(Math.abs(ball.sp), 40)) / (Math.sqrt(ux * ux + uy * uy) + 1); vx[i] += ux * uk; vy[i] += uy * uk; shed(i, 1 + 1.4 * rnd()); } }
        else {
          // the rest slides (its skin takes some of it along), and is drawn round when the pop spins
          vx[i] += out * sX + (fx[i] - out * sX) * SLIP; vy[i] += out * sY + (fy[i] - out * sY) * SLIP; vz[i] += out * sZ + (fz[i] - out * sZ) * SLIP;
          if (ball.sp > 1 || ball.sp < -1) {
            var X = px[i] - was.x, Y = py[i] - was.y, Z = pz[i] - was.z, ex = was.ay * Z - was.az * Y, ey = was.az * X - was.ax * Z, ez = was.ax * Y - was.ay * X, sq = (vx[i] * ex + vy[i] * ey + vz[i] * ez) / (ex * ex + ey * ey + ez * ez + 1) * 22 * h * Math.min(1, Math.abs(ball.sp) / 5);
            vx[i] -= ex * sq; vy[i] -= ey * sq; vz[i] -= ez * sq;
          }
          if (sA > was.len - 1) leave(i);             // off the end of the stick
          else if (round && (lump || sY > hold[i])) { off(i); age[i] = 0.12; if (lump) { lumpM--; whole(i, 0.74 + 0.25 * rnd()); vx[i] += gauss() * 22; vy[i] += gauss() * 22; } else loose(i); }   // it spills over the side
          else if (low > 0.95 && rnd() < (0.7 + 7 * (1 - kk)) * h) { off(i); age[i] = 0.12; if (rnd() < 0.4) whole(i, 0.6 + 0.3 * rnd()); else loose(i); }   // (and a little of it drips from the candy's own lowest place)
        }
        if (on[i]) {
          // The underside: here the film is slow. It creeps down to the lowest place, which is where the stick begins (water draws to it; with
          // the pop lying over, it is the lowest place itself, and it drips from there), and what still has speed does not swing up the far
          // side: there is nothing to it but skin, and that holds it
          var gx = 0, gy = 1, gz = 0;
          if (low > 0) {
            gx = was.ax * kk; gy = lerp(1, was.ay, kk); gz = was.az * kk; var gk = 1 / Math.sqrt(gx * gx + gy * gy + gz * gz); gx *= gk; gy *= gk; gz *= gk;
            var gn = gx * sX + gy * sY + gz * sZ, tx = gx - gn * sX, ty = gy - gn * sY, tz = gz - gn * sZ, tl = Math.sqrt(tx * tx + ty * ty + tz * tz) + 1e-3, up;
            tx /= tl; ty /= tl; tz /= tl; up = vx[i] * tx + vy[i] * ty + vz[i] * tz;                       // (its speed towards there; less than nothing: it climbs)
            if (up < 0) { up *= 1 - Math.exp(-45 * low * h); vx[i] -= up * tx; vy[i] -= up * ty; vz[i] -= up * tz; }
            up = TUNE.WICK == null ? 1100 * kk * h : TUNE.WICK * kk * h; vx[i] += up * tx; vy[i] += up * ty; vz[i] += up * tz;       // (the stick draws it in: it does not stand and wait round its foot)
          }
          f = 1 - (sA > was.r ? stemG : ballG + 7 * low) * h;
          // lower down the ball the film draws together into streams, that wander a little
          var bx = (px[i] - was.x) / was.r, by = (py[i] - was.y) / was.r, bz = (pz[i] - was.z) / was.r, ramp = clamp((by + 0.55) / 0.8, 0, 1);
          if (ramp > 0 && sA < was.r) {
            var ro = Math.sqrt(bx * bx + bz * bz) + 0.12, ph = Math.atan2(bz, bx), ps = 9 * ph + 1.9 * Math.sin(2 * ph + 0.6 * clock) + 1.2 * Math.sin(3 * ph - 0.4 * clock + 2), side = (bx * vz[i] - bz * vx[i]) / ro, pull = (-2600 * Math.sin(ps) - 5 * side) * ramp * h / ro;
            vx[i] -= bz * pull; vz[i] += bx * pull;
          }
          else if (sA >= was.r) { var al = vx[i] * was.ax + vy[i] * was.ay + vz[i] * was.az, ca = 13 * h; vx[i] -= (vx[i] - al * was.ax) * ca; vy[i] -= (vy[i] - al * was.ay) * ca; vz[i] -= (vz[i] - al * was.az) * ca; }   // (down the stick it runs straight)
          vx[i] = vx[i] * f + (gx * G - sX * grip) * h; vy[i] = vy[i] * f + (gy * G - sY * grip) * h; vz[i] = vz[i] * f + (gz * G - sZ * grip) * h;
          px[i] += vx[i] * h; py[i] += vy[i] * h; pz[i] += vz[i] * h;
          continue;
        }
      }
      vy[i] += G * h; f = 1 - DRAG * h; vx[i] *= f; vy[i] *= f; vz[i] *= f;
      px[i] += vx[i] * h; py[i] += vy[i] * h; pz[i] += vz[i] * h;
    }
    grid();
    // density relaxation: each particle pushes its neighbours until the water is neither squeezed nor torn
    for (i = 0; i < n; i++) {
      if (on[i]) continue;
      var cx = clamp(((px[i] - gx0) / HR) | 0, 0, gw - 1), cy = clamp(((py[i] - gy0) / HR) | 0, 0, gh - 1), m = 0, rho = 0, rhoN = 0;
      for (var yy = cy - 1; yy <= cy + 1; yy++) {
        if (yy < 0 || yy >= gh) continue;
        for (var xx = cx - 1; xx <= cx + 1; xx++) {
          if (xx < 0 || xx >= gw) continue;
          for (j = cellHead[yy * gw + xx]; j >= 0; j = cellNext[j]) {
            if (j === i || on[j]) continue;
            var dx = px[j] - px[i], dy = py[j] - py[i], r2 = dx * dx + dy * dy;
            if (r2 >= HR * HR || m >= 64 || pz[j] - pz[i] > 70 || pz[i] - pz[j] > 70) continue;
            var r = Math.sqrt(r2) + 1e-4, q = 1 - r / HR;
            nb[m] = j; nq[m] = q; ndx[m] = dx / r; ndy[m] = dy / r; m++;
            rho += q * q; rhoN += q * q * q;
          }
        }
      }
      if (!torn[i] && age[i] > 0.11 && (m < 2 || (hold[i] === 1 && fine[i] === 1 && vy[i] < 40))) { torn[i] = 0.045; fine[i] = Math.min(fine[i], 0.4 * clamp(ball.r / 72, 0.7, 1)); }   // (what is flung out on its own is drops at once)
      den[i] += (rho - den[i]) * 0.16;               // (how much water is round it: draw)
      var P = K * (rho - REST), PN = KN * rhoN, mx = 0, my = 0;
      var low = hold[i] === 1 && (fine[i] < 1 || age[i] > 0.34) ? -0.9 : -0.35; if (P < low) P = low;   // (it hardly pulls itself together: a fall thins and breaks; but here and there a stretch of it does, and stays a lump)
      for (k = 0; k < m; k++) {
        var D = (P * nq[k] + PN * nq[k] * nq[k]) * 0.5;
        j = nb[k];
        px[j] += ndx[k] * D; py[j] += ndy[k] * D; mx -= ndx[k] * D; my -= ndy[k] * D;
      }
      px[i] += mx; py[i] += my;
    }
    // the steps: each breaks the fall once (some of the water leaps back up and out, the rest is slowed and thrown
    // sideways), and lets it go on down its face. The pop: what meets it lands on it; what clings to it is kept on its skin, or comes off.
    var far = was.len + 40;
    for (i = 0; i < n; i++) {
      if (on[i]) {
        skin(px[i], py[i], pz[i]);
        if (sD < FILM || (hold[i] > 8 && sD < FILM + 20)) { px[i] += sX * (FILM - sD); py[i] += sY * (FILM - sD); pz[i] += sZ * (FILM - sD); }
        else if (sD > FILM + 5) drop(i, h, 0.12);
        nz[i] = sZ;
        continue;
      }
      if (was.on && Math.abs(px[i] - was.x) < far && Math.abs(py[i] - was.y) < far) { skin(px[i], py[i], pz[i]); if (sD < FILM && sA < was.len - 3) { land(i, h); continue; } }
      for (k = 0; k < boxes.length; k++) {
        var b = boxes[k];
        if (over[i] === k || px[i] <= b[0] || px[i] >= b[2] || py[i] <= b[1] || py[i] >= b[3]) continue;
        over[i] = k;
        if (oy[i] > b[1] + 16) continue;              // (it came in over the side: nothing to break on)
        var fall = (py[i] - oy[i]) / h, run = (px[i] - ox[i]) / h, sgn = rnd() < 0.5 ? -1 : 1;
        if (fall < 110) continue;
        if (rnd() < 0.34) { oy[i] = py[i] + fall * (0.14 + 0.26 * rnd()) * h; ox[i] = px[i] - (run * 0.4 + sgn * (80 + rnd() * (110 + fall * 0.3))) * h; }   // leaps
        else { oy[i] = py[i] - fall * (0.36 + 0.3 * rnd()) * h; ox[i] = px[i] - (run * 0.5 + sgn * rnd() * (110 + fall * 0.24)) * h; }
        torn[i] = Math.max(torn[i], 0.04); fine[i] = Math.min(fine[i], 0.26 + 0.18 * rnd());
        if (fall > 300) for (var q = rnd() < 0.5 ? 1 : 2; q > 0; q--) spray(px[i], b[1], sgn * (30 + rnd() * 270), -fall * (0.12 + 0.36 * rnd()), 0.4 + rnd() * 0.5, 0.1 + 0.34 * rnd() * rnd());
      }
    }
    for (i = 0; i < n; i++) { vx[i] = (px[i] - ox[i]) / h; vy[i] = (py[i] - oy[i]) / h; if (on[i]) vz[i] = (pz[i] - oz[i]) / h; }
    // gone: off the foot of the window, off its sides, far above it, or old; or gone to pieces: what was knocked off a step tears into
    // fine drops as it flies
    for (i = n - 1; i >= 0; i--) {
      var bits = 0;
      if (on[i]) bits = 0;
      else if (torn[i]) { torn[i] += h; if (torn[i] > 0.05 && rnd() < h * (fine[i] < 1 ? 30 : 11)) bits = 2 + ((rnd() * 2.4) | 0); }
      else if (hold[i] === 1) { if (age[i] > 0.3 && rnd() < h * 1.1) bits = 2 + ((rnd() * 3) | 0); }   // (a lump only sheds drops)
      else if (age[i] > 0.36 && rnd() < h * (den[i] < 2.4 ? 9 : 3) * (1 + 5 * (age[i] - 0.36))) bits = 2 + ((rnd() * 3) | 0);   // (and the farther it falls, the more of it does)
      for (k = 0; k < bits; k++) spray(px[i] + gauss() * 5, py[i] + gauss() * 12, vx[i] * (0.75 + 0.5 * rnd()) + gauss() * 46, vy[i] * (0.8 + 0.35 * rnd()) + gauss() * 40, 1.5, 0.08 + (fine[i] < 1 ? 0.2 : 0.34) * Math.pow(rnd(), 2.2), pz[i]);
      if (bits || py[i] > sy + VH + 130 || py[i] < sy - 500 || px[i] < -70 || px[i] > W + 70 || age[i] > LIFE) {
        n--; move(i, n);
      }
    }
    for (i = ns - 1; i >= 0; i--) {
      svy[i] += G * h; svx[i] *= 1 - 0.8 * h; sx[i] += svx[i] * h; sy_[i] += svy[i] * h; sage[i] += h;
      if (sage[i] > slife[i] || sy_[i] > sy + VH + 60) { ns--; sx[i] = sx[ns]; sy_[i] = sy_[ns]; svx[i] = svx[ns]; svy[i] = svy[ns]; sage[i] = sage[ns]; slife[i] = slife[ns]; ssz[i] = ssz[ns]; sz[i] = sz[ns]; }
    }
    if (ck.on) stepCork(h, sy);
  }

  /* ── drawing: the particles' fields summed (half size), then shaded as one surface ── */
  var cv = null, gl = null, G1 = null, G2 = null, fbo = null, ftex = null, fw = 1, fh = 1, vbuf = null, qbuf = null, dead = false, dpr = 1, maxPt = 256;
  var FPV = 7, verts = new Float32Array((MAXP + MAXS) * FPV), L1 = null, L2 = null, G3 = null, L3 = null, half = 0;   // (half: the kind of number the field is kept in, where the card can: it does not fill up, so thick water stays round)
  // where the pop itself is drawn (window px): the ball, its rim, its stick. Water that is behind it does not show there
  var POP = [
    'uniform vec3 uBall; uniform vec4 uStick; uniform float uRim;',      // (uStick: its direction, its length from the ball's middle, half its width)
    'float ballAt(vec2 p){ return uBall.z > 0.0 ? 1.0 - smoothstep(uBall.z - 0.8, uBall.z + 0.8, distance(p, uBall.xy)) : 0.0; }',
    'float popAt(vec2 p){ if (uBall.z <= 0.0) return 0.0; vec2 q = p - uBall.xy; float a = dot(q, uStick.xy), c = abs(dot(q, vec2(-uStick.y, uStick.x)));',
    '  float st = step(0.0, a) * (1.0 - smoothstep(uStick.w - 0.7, uStick.w + 0.7, c)) * (1.0 - smoothstep(uStick.z - 0.7, uStick.z + 0.7, a));',
    '  float ri = (1.0 - smoothstep(uRim - 1.2, uRim + 0.4, c)) * (1.0 - smoothstep(0.13 * uBall.z, 0.2 * uBall.z, abs(a)));',
    '  return max(ballAt(p), max(st, ri)); }'].join('\n');
  var VS1 = [
    'attribute vec4 aP; attribute vec3 aV; uniform vec2 uView; uniform float uSize; uniform float uMaxPt; uniform vec3 uDraw;',
    'varying float vS; varying vec3 vDir; varying float vStr; varying float vBack;',
    'void main(){',
    '  float sp = length(aV.xy), str = 1.0 + min(sp * uDraw.x, uDraw.y) * (aP.z < 0.5 ? uDraw.z : 1.0), size = uSize * aP.z * str;',   // a field is drawn out along its fall: a stream, not a string of beads
    '  if (size > uMaxPt) { str = max(1.0, str * uMaxPt / size); size = uMaxPt; }',
    '  vDir = vec3(sp > 1.0 ? aV.xy / sp : vec2(0.0, 1.0), min(sp / 1000.0, 1.0)); vStr = str; vS = aP.w; vBack = aV.z;',
    '  gl_Position = vec4(aP.x / uView.x * 2.0 - 1.0, 1.0 - aP.y / uView.y * 2.0, 0.0, 1.0); gl_PointSize = size;',
    '}'].join('\n');
  var FS1 = [                                        // r: how much water; g: of it, behind the pop; b: of it, running sideways; a: how fast
    'precision mediump float; varying float vS; varying vec3 vDir; varying float vStr; varying float vBack;',
    'void main(){',
    '  vec2 c = gl_PointCoord * 2.0 - 1.0; float al = dot(c, vDir.xy), ac = dot(c, vec2(-vDir.y, vDir.x)) * vStr;',
    '  float q = 1.0 - (al * al + ac * ac); if (q <= 0.0) discard;',
    '  float w = q * q * 0.6 * vS; gl_FragColor = vec4(w, w * vBack, w * abs(vDir.x), w * vDir.z);',
    '}'].join('\n');
  // the fine drops: each its own small lens, drawn sharp over the water
  var VS3 = [
    'attribute vec4 aP; attribute vec3 aV; uniform vec2 uView; uniform float uSize; varying vec2 vDir; varying float vStr; varying float vA; varying vec4 vAt; uniform float uKx;',
    'void main(){ float sp = length(aV.xy), str = 1.0 + min(sp / 520.0, 1.1); vDir = sp > 1.0 ? aV.xy / sp : vec2(0.0, 1.0); vStr = str; vA = aP.w;',
    '  gl_Position = vec4(aP.x / uView.x * 2.0 - 1.0, 1.0 - aP.y / uView.y * 2.0, 0.0, 1.0); gl_PointSize = max(uSize * aP.z * str, 2.0); vAt = vec4(aP.xy, gl_PointSize / uKx, aV.z); }'].join('\n');
  var FS3 = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform vec3 uShallow; uniform vec3 uDeep; varying vec2 vDir; varying float vStr; varying float vA; varying vec4 vAt;',
    POP,
    'void main(){',
    '  vec2 c = gl_PointCoord * 2.0 - 1.0; vec2 k = vec2(dot(c, vec2(-vDir.y, vDir.x)) * vStr, dot(c, vDir)); float r2 = dot(k, k); if (r2 >= 1.0) discard;',
    '  float cover = 1.0 - smoothstep(0.62, 1.0, r2), side = dot(c, vec2(-0.63, -0.77));',     // side: + towards the sun (up, left)
    '  vec3 col = mix(uShallow, uDeep, 0.3) * 0.16; float al = 0.16;',
    '  float dk = smoothstep(0.12, 0.9, r2) * (0.26 + 0.42 * max(side, 0.0)); col = col * (1.0 - dk) + vec3(0.03, 0.25, 0.37) * dk; al = al + dk * (1.0 - al);',
    '  float lt = smoothstep(0.1, 0.75, -side) * 0.75; col = col * (1.0 - lt) + vec3(0.93, 0.99, 1.0) * lt; al = al + lt * (1.0 - al);',
    '  float gl = 1.0 - smoothstep(0.05, 0.3, length(c - vec2(-0.3, -0.36))); col = col * (1.0 - gl) + vec3(gl); al = al + gl * (1.0 - al);',
    '  gl_FragColor = vec4(col, al) * cover * vA * (1.0 - (vAt.w > 0.0 ? popAt(vAt.xy + (gl_PointCoord - 0.5) * vAt.z) : 0.0));',
    '}'].join('\n');
  var VS2 = 'attribute vec2 aQ; varying vec2 vUv; void main(){ vUv = aQ * 0.5 + 0.5; gl_Position = vec4(aQ, 0.0, 1.0); }';
  var FS2 = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 vUv; uniform sampler2D uF; uniform vec2 uPx; uniform vec3 uShallow; uniform vec3 uDeep; uniform float uT; uniform vec2 uView; uniform float uScroll;',
    /* the spout (uTap: the middle of its mouth, window px, and its scale), in its own units as spoutPx has them. keep: the water is as
       wide as the pipe where it comes out, and spreads from there; lip: the inner edge of the near half of the rim */
    'uniform vec3 uTap; uniform float uCork;',
    POP,
    'vec2 tap(vec2 u){ return (vec2(u.x * uView.x, (1.0 - u.y) * uView.y) - uTap.xy) / uTap.z; }',
    'float keep(vec2 u){ vec2 m = tap(u); if (abs(m.x) > 60.0 || m.y > 48.0 || m.y < -50.0) return 1.0; float b = 10.5 + max(m.y, 0.0) * 0.5;',
    '  return max(1.0 - smoothstep(b - 2.0, b + 5.0, abs(m.x)), max(smoothstep(30.0, 48.0, m.y), smoothstep(40.0, 60.0, abs(m.x)))); }',
    'float lip(vec2 m){ float e = m.x / 12.6; return -2.75 * sqrt(max(1.0 - e * e, 0.0)); }',
    'float front(vec2 m){ return m.y < -45.0 || abs(m.x) > (m.y > -35.4 ? 16.2 : 28.2) ? 1.0 : smoothstep(-0.5, 0.5, m.y - lip(m)); }',
    'vec4 F(vec2 o){ vec2 u = vUv + o * uPx; return texture2D(uF, u) * keep(u); }',
    'float hash21(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }',
    'float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y); }',
    'void over(inout vec3 c, inout float a, vec3 sc, float sa){ sa = clamp(sa, 0.0, 1.0); c = sc * sa + c * (1.0 - sa); a = sa + a * (1.0 - sa); }',   // (premultiplied)
    /* the film on the pop (uG: how much of it; uBox: where that picture lies, window px, and its px as a part of the whole) */
    'uniform sampler2D uG; uniform vec4 uBox; uniform vec2 uBoxS;',
    'float film(vec2 q){ vec2 u = q - uBox.xy; if (uBox.z <= 0.0 || u.x < 0.0 || u.y < 0.0 || u.x > uBoxS.x || u.y > uBoxS.y) return 0.0; return texture2D(uG, vec2(u.x, uBoxS.y - u.y) * uBox.zw).r; }',
    'float hid = 0.0;',                                 // (1 where the pop is)
    'float D(vec2 o){ vec4 c = F(o); return c.r - c.g * hid; }',
    'void main(){',
    '  const float T = 0.5;',
    '  vec2 q0 = vec2(vUv.x * uView.x, (1.0 - vUv.y) * uView.y); hid = popAt(q0);',
    '  vec2 p = vec2(vUv.x * uView.x, (1.0 - vUv.y) * uView.y + uScroll);',         // page px: what is inside the water rides with the page
    '  vec4 c0 = F(vec2(0.0)); float fast = c0.a / max(c0.r, 0.04), y0 = p.y - uT * 640.0;',
    '  vec2 wob = vec2((vnoise(vec2(1.7, y0 / 31.0)) - 0.5) * 2.6 + (vnoise(vec2(p.x / 14.0, y0 / 13.0)) - 0.5) * 1.7, 0.0) * smoothstep(0.35, 0.8, fast);',   // (its sides are never straight)
    '  c0 = F(wob); float d = c0.r - c0.g * hid;',
    '  float sh = smoothstep(T - 0.16, T + 0.1, 0.5 * (D(vec2(-1.3, 1.7)) + D(vec2(-2.4, 3.2))));',   // its shadow falls down-right (the sun is up-left)
    '  float fh = film(q0);',
    '  if (d < T - 0.45 && sh <= 0.0 && fh <= 0.02) { gl_FragColor = vec4(0.0); return; }',
    /* its shape: the more water, the higher it stands. The slope of that is what the light falls on */
    '  float inn = max(d - T, 0.0), up = 8.6 / (1.0 + 6.0 * inn);',
    '  vec2 g = 0.25 * vec2(D(wob + vec2(2.0, 0.0)) - D(wob - vec2(2.0, 0.0)), D(wob + vec2(0.0, 2.0)) - D(wob - vec2(0.0, 2.0)));',
    '  float aw = clamp(0.4 * length(g), 0.05, 0.4), a = smoothstep(T - aw, T + aw, d);',      // (its edge: about a pixel wide, however steeply the water stands there)
    '  vec2 s = g * up * 2.6;',
    '  float side = c0.b / max(c0.r, 0.04);',
    /* the fall: long fine ridges in its skin, running down with it; on a slow film or where it runs sideways they are only a tremble */
    '  float run = smoothstep(0.25, 0.7, fast) * (1.0 - smoothstep(0.35, 0.8, side)) * smoothstep(0.35, 1.2, inn);',
    '  float bend = 0.9 * sin(y0 / 88.0) + 0.5 * sin(y0 / 37.0 + 1.0) + 2.6 * vnoise(vec2(p.x / 17.0, y0 / 75.0)), some = smoothstep(0.22, 0.62, vnoise(vec2(p.x / 15.0 + 5.0, y0 / 95.0)));',
    '  run *= 0.6 + 0.4 * some;',
    '  float w1 = vnoise(vec2(p.x / 4.0 + bend, y0 / 66.0)), w2 = vnoise(vec2(p.x / 4.0 + bend + 0.35, y0 / 66.0)), w3 = vnoise(vec2(p.x / 1.8 + 1.6 * bend, y0 / 34.0 + 7.0));',
    '  float q1 = vnoise(p / 9.0 + vec2(uT * 1.3, -uT * 3.0)), q2 = vnoise(p / 9.0 + vec2(uT * 1.3 + 0.3, -uT * 3.0));',
    '  float deep = smoothstep(0.0, 0.5, inn);',
    '  s.x += (w2 - w1) * 2.2 * run * deep + (q2 - q1) * 0.9 * (1.0 - run) * deep;',
    '  vec3 n = normalize(vec3(-s, 1.0));',
    '  float slope = 1.0 - n.z, sun = dot(n.xy, normalize(vec2(-0.52, 0.64)));',   // (uv: y up) + on the side that faces the sun (up, left), - on the far one
    '  vec3 col = vec3(0.0); float al = 0.0;',
    '  float onPop = ballAt(q0), onStick = hid * (1.0 - onPop);',
    '  float body = (0.075 + 0.18 * (1.0 - exp(-inn * 0.8))) * (1.0 - 0.72 * onPop - 0.3 * onStick) * mix(0.5, 1.0, smoothstep(0.25, 0.5, fast));',        // clear: the pool\'s colour only where it is thick, and hardly any before the candy
    '  over(col, al, mix(uShallow, uDeep, 0.3), body);',
    '  over(col, al, mix(vec3(0.02, 0.29, 0.44), vec3(0.2, 0.02, 0.14), onPop), smoothstep(0.12, 0.8, slope) * (0.3 + 0.35 * max(sun, 0.0)) * (1.0 - 0.5 * onPop));',   // dark where its edge bends the light away
    '  over(col, al, mix(vec3(0.9, 0.985, 1.0), vec3(1.0, 0.7, 0.85), onPop), smoothstep(0.03, 0.4, slope) * smoothstep(0.1, 0.85, -sun) * (0.46 - 0.16 * onPop));',   // and bright where that light lands: inside the far edge (on the candy a lighter pink, never white)
    '  over(col, al, vec3(0.02, 0.33, 0.5), run * deep * 0.26 * smoothstep(0.46, 0.22, w1));',   // dark and light drawn out along the fall
    '  over(col, al, vec3(1.0), run * deep * (0.42 * smoothstep(0.56, 0.78, w1) + 0.4 * smoothstep(0.6, 0.86, w3) * smoothstep(0.35, 0.6, w1)));',
    '  over(col, al, vec3(1.0), run * deep * 0.9 * smoothstep(0.8, 0.93, vnoise(vec2(p.x / 2.3 + bend, (p.y - uT * 760.0) / 11.0))));',   // sparks of sun
    '  float sh1 = smoothstep(0.05, 0.16, slope) * (1.0 - smoothstep(0.24, 0.5, slope)) * smoothstep(0.35, 0.85, sun);',
    '  over(col, al, vec3(1.0), sh1 * mix(smoothstep(0.4, 0.6, q1), smoothstep(0.42, 0.62, vnoise(vec2(p.x / 9.0, y0 / 37.0))), run) * (0.8 - 0.4 * onPop));',   // the sun on the shoulder that faces it: glints, not an outline
    '  float gl = pow(max(dot(n, normalize(vec3(-0.36, 0.44, 0.82))), 0.0), 70.0);',        // the sun itself on it
    '  over(col, al, vec3(1.0), smoothstep(0.25 + 0.3 * onPop, 0.7 + 0.25 * onPop, gl) * (0.9 - 0.25 * onPop));',
    '  vec2 m = tap(vUv); float ml = m.y - lip(m), mo = step(abs(m.x), 17.0) * step(-46.0, m.y);',
    '  over(col, al, mix(uShallow, uDeep, 0.62) * 0.9, mo * (1.0 - smoothstep(1.0, 15.0, ml)) * (0.66 - 0.5 * uCork));',      // it fills the mouth of the pipe (not over the cork)...
    '  over(col, al, vec3(0.01, 0.11, 0.19), mo * (1.0 - smoothstep(0.0, 6.0, ml)) * 0.55);',                  // ...and comes out of its shade
    '  float br = front(m); a *= br; sh *= br;',
    '  col *= a; al *= a;',
    '  vec4 c = vec4(col, al);',
    /* the film: clear, so it is only seen where it stands in ridges: a little darker on the side of the sun, lighter on the far one, and glints */
    '  if (fh > 0.02) { vec3 fc = vec3(0.0); float fa = 0.0; const float E = 1.1;',
    '    vec2 gh = vec2(film(q0 + vec2(E, 0.0)) - film(q0 - vec2(E, 0.0)), film(q0 - vec2(0.0, E)) - film(q0 + vec2(0.0, E))) / (2.0 * E) * mix(3.2, 2.7, onPop) / (1.0 + 1.6 * fh);',
    '    float wet = smoothstep(0.12, 0.3, fh), sl = length(gh), su = dot(-gh, vec2(-0.63, 0.776)) / (sl + 0.001); vec2 b = vec2(q0.x - uBall.x, uBall.y - q0.y) / uBall.z; sl = sl / (0.35 + sl);',
    '    over(fc, fa, mix(uShallow, uDeep, 0.3), wet * 0.1 * (1.0 - onPop));',
    '    over(fc, fa, mix(vec3(0.02, 0.29, 0.44), vec3(0.5, 0.0, 0.26), onPop), wet * sl * (0.15 + 0.3 * max(su, 0.0)));',
    '    over(fc, fa, mix(vec3(0.94, 0.99, 1.0), vec3(1.0, 0.74, 0.87), onPop), wet * sl * max(-su, 0.0) * 0.5);',
    '    vec3 nf = normalize(vec3(onPop * 0.5 * b - gh, 1.0));',
    '    over(fc, fa, vec3(1.0), wet * smoothstep(0.4, 0.85, pow(max(dot(nf, normalize(vec3(-0.36, 0.44, 0.82))), 0.0), 50.0)) * 0.85);',
    '    c += vec4(fc, fa) * (1.0 - c.a); }',
    '  c += vec4(vec3(0.03, 0.13, 0.22), 1.0) * sh * (1.0 - a) * 0.12 * (1.0 - c.a);',
    '  gl_FragColor = c;',
    '}'
  ].join('\n');
  function prog(vs, fs) {
    var p = gl.createProgram(), s;
    s = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(s, vs); gl.compileShader(s); gl.attachShader(p, s);
    s = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(s, fs); gl.compileShader(s); gl.attachShader(p, s);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (window.console) console.warn('[spill] shader: ' + gl.getProgramInfoLog(p)); return null; }
    return p;
  }
  function locs(p, names) { var o = {}; names.forEach(function (k) { o[k] = k.charAt(0) === 'a' ? gl.getAttribLocation(p, k) : gl.getUniformLocation(p, k); }); return o; }
  function build() {                                 // what the context owns (made again if the context comes back)
    G1 = prog(VS1, FS1); G2 = prog(VS2, FS2); G3 = prog(VS3, FS3);
    if (!G1 || !G2 || !G3) return false;
    var hx = gl.getExtension('OES_texture_half_float');
    half = hx && gl.getExtension('OES_texture_half_float_linear') && gl.getExtension('EXT_color_buffer_half_float') ? hx.HALF_FLOAT_OES : 0;
    L1 = locs(G1, ['aP', 'aV', 'uView', 'uSize', 'uMaxPt', 'uDraw']); L2 = locs(G2, ['aQ', 'uF', 'uPx', 'uShallow', 'uDeep', 'uT', 'uView', 'uScroll', 'uTap', 'uCork', 'uBall', 'uStick', 'uRim', 'uG', 'uBox', 'uBoxS']); L3 = locs(G3, ['aP', 'aV', 'uView', 'uSize', 'uKx', 'uShallow', 'uDeep', 'uBall', 'uStick', 'uRim']);
    var rng = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE); maxPt = rng && rng[1] ? Math.min(rng[1], 512) : 64;
    vbuf = gl.createBuffer(); qbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    ftex = gl.createTexture(); fbo = gl.createFramebuffer(); gtex = gl.createTexture(); gfbo = gl.createFramebuffer();
    return true;
  }
  function makeCanvas() {
    if (cv || dead) return !!gl && !dead;
    cv = doc.createElement('canvas'); cv.className = 'spill'; cv.setAttribute('aria-hidden', 'true');
    try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'default' }); } catch (e) { gl = null; }
    if (!gl) { dead = true; cv = null; return false; }
    if (!build()) { dead = true; gl = null; cv = null; return false; }
    // The GPU may take the context back (a phone in the background, a laptop asleep). The water on the page is gone
    // with it and nothing is drawn (nor does the cork pop: begin) until it returns, when everything is made again.
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!cv) return; dead = true; n = 0; ns = 0; shown = false; cv.style.display = 'none'; }, false);
    cv.addEventListener('webglcontextrestored', function () { if (!cv || !gl) return; dead = !build(); if (!dead) size(); }, false);
    cv.style.display = 'none';
    doc.body.appendChild(cv);
    size();
    return true;
  }
  function target(t, f, w, h) {
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, half || gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  }
  function size() {
    if (!gl || dead) return;
    cv.style.height = VH + 'px';                      // (the canvas is as tall as the window, and laid in the page: see draw)
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(2, Math.round(W * dpr)), h = Math.max(2, Math.round(VH * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    fw = Math.max(2, w >> 1); fh = Math.max(2, h >> 1);   // (half size: the fields are soft, their sum is read back smoothly)
    target(gtex, gfbo, GW, GH);
    gl.bindTexture(gl.TEXTURE_2D, ftex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fw, fh, 0, gl.RGBA, half || gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ftex, 0);
    if (half && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { half = 0; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  var shown = false;
  // The film on the pop: drawn small and quick, as streaks along its run, into a picture that covers the pop alone (GW x GH, k of its px to
  // one of the page). Only its front: what runs down the back is out of sight.
  var GW = 384, GH = 768, gtex = null, gfbo = null, fverts = new Float32Array(MAXP * FPV), bxf = { x: 0, y: 0, w: 1, h: 1, k: 1 };
  function drawFilm(sy, cl, ca, cs, cg) {
    if (!cl) return false;
    var o = 0, k = clamp(ball.r / 72, 0.72, 1.2), fx = ball.x + ball.ax * ball.len, fy = ball.y + ball.ay * ball.len, m = ball.r * 1.16 + 6;
    bxf.x = Math.min(ball.x - m, fx - 16); bxf.y = Math.min(ball.y - m, fy - 16) - sy; bxf.w = Math.max(ball.x + m, fx + 16) - bxf.x; bxf.h = Math.max(ball.y + m, fy + 16) - sy - bxf.y; bxf.k = Math.min(GW / bxf.w, GH / bxf.h, 2.4);
    for (var i = 0; i < n; i++) {
      if (!on[i]) continue;
      var X = lx[i] + (px[i] - lx[i]) * part - was.x, Y = ly[i] + (py[i] - ly[i]) * part - was.y, x = ball.x + X * ca - Y * cs, y = ball.y + X * cs + Y * ca - sy, st = X * was.ax + Y * was.ay > was.r;
      var a = age[i], s = (a > LIFE - 1 ? Math.max(0, LIFE - a) : 1) * clamp(la[i] / 0.04, 0, 1) * clamp((nz[i] + (st ? 0.7 : 0.3)) / 0.4, 0, 1);
      if (s <= 0) continue;
      fverts[o] = x - bxf.x; fverts[o + 1] = y - bxf.y; fverts[o + 2] = (st ? 3.8 : 3.4 + 2.2 * Math.max(0, nz[i])) * k; fverts[o + 3] = s * (st ? 0.9 : 0.7 + 0.35 * Math.max(0, nz[i])); fverts[o + 4] = vx[i] + was.oy * (pz[i] - was.z) - was.oz * Y; fverts[o + 5] = vy[i] + was.oz * X - was.ox * (pz[i] - was.z); fverts[o + 6] = 0; o += FPV;
    }
    if (!o) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, gfbo); gl.viewport(0, 0, Math.ceil(bxf.w * bxf.k), Math.ceil(bxf.h * bxf.k)); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, fverts.subarray(0, o), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(L1.aP, 4, gl.FLOAT, false, FPV * 4, 0); gl.vertexAttribPointer(L1.aV, 3, gl.FLOAT, false, FPV * 4, 16);
    gl.uniform2f(L1.uView, Math.ceil(bxf.w * bxf.k) / bxf.k, Math.ceil(bxf.h * bxf.k) / bxf.k); gl.uniform1f(L1.uSize, 2 * bxf.k); gl.uniform3f(L1.uDraw, 1 / 130, 3.5, 1);
    gl.drawArrays(gl.POINTS, 0, o / FPV);
    gl.enable(gl.SCISSOR_TEST); gl.bufferData(gl.ARRAY_BUFFER, verts.subarray(0, filmAt), gl.DYNAMIC_DRAW);
    return true;
  }
  var filmAt = 0;                                    // (how much of verts is in use: it is put back after the film)
  function behind(x, y, z) {                         // how much of what is there is behind the pop
    if (!ball.on) return 0;
    var s = ((x - ball.x) * ball.ax + (y - ball.y) * ball.ay) / (ball.ax * ball.ax + ball.ay * ball.ay), k = clamp((s / ball.r - 0.8) / 0.6, 0, 1);
    return clamp(0.5 - (z - ball.z - ball.az * Math.min(s, ball.len) * k) / (0.28 * ball.r), 0, 1);
  }
  function popTo(L, sy) {                            // the pop, for the two programs that hide what is behind it
    var l = Math.sqrt(ball.ax * ball.ax + ball.ay * ball.ay) || 1;
    gl.uniform3f(L.uBall, ball.x, ball.y - sy, ball.on ? ball.r : 0); gl.uniform4f(L.uStick, ball.ax / l, ball.ay / l, ball.len * l, ball.w); gl.uniform1f(L.uRim, ball.o);
  }
  function draw(sy, t) {
    if (!gl || dead) return;
    if (!n && !ns) { if (shown) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); shown = false; cv.style.display = 'none'; } return; }
    if (!shown) { shown = true; cv.style.display = 'block'; }
    sy = clamp(sy, 0, Math.max(0, DH - VH));         // the canvas lies in the page, where the window is (so it scrolls with the page between frames)
    cv.style.transform = 'translate3d(0,' + sy + 'px,0)';
    var i, o = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, x, y, back = (1 - part) * STEP;   // (part: how far the time is between the last two steps)
    // (what clings to the pop is drawn on it where it is now, not where the last step had it)
    var cl = was.on && ball.on, ca = 1, cs = 0, cg = 1; if (cl) { ca = Math.atan2(ball.ay, ball.ax) - Math.atan2(was.ay, was.ax); cg = ball.r / was.r; cs = Math.sin(ca) * cg; ca = Math.cos(ca) * cg; }
    for (i = 0; i < n; i++) {
      var a = age[i], s = a < 0.1 ? 0.4 + 6 * a : a > LIFE - 1 ? Math.max(0, LIFE - a) : 1, foot = 1;
      if (on[i]) { foot = 1 - la[i] / 0.055; if (foot <= 0) continue; foot = Math.sqrt(foot) * 1.3; } else if (fine[i] === 1) foot = lerp(0.8, hold[i] === 1 ? 0.72 : 0.5, clamp((a - 0.12) / 0.45, 0, 1));   // (on the pop only the foot of the fall stands up: the rest is film, below; and the fall grows thinner as it goes)
      x = lx[i] + (px[i] - lx[i]) * part; y = ly[i] + (py[i] - ly[i]) * part;
      if (cl && on[i]) { var X = x - was.x, Y = y - was.y; x = ball.x + X * ca - Y * cs; y = ball.y + X * cs + Y * ca; }
      y -= sy;
      var near = clamp((den[i] - 0.5) / 2.6, 0, 1), long = on[i] ? 1 : (hold[i] === 1 ? lerp(1, 0.4, clamp((a - 0.22) / 0.25, 0, 1)) : 1) * lerp(0.45, 1, near);   // (alone: small and round; in the stream: whole. A lump is rounder than the fall: not so drawn out)
      verts[o] = x; verts[o + 1] = y; verts[o + 2] = body * fine[i] * foot * (on[i] ? 1 : 0.44 + 0.56 * near); verts[o + 3] = s * (on[i] ? 1 : 1.8 - 0.8 * near); verts[o + 4] = vx[i] * long; verts[o + 5] = vy[i] * long; verts[o + 6] = on[i] ? clamp(0.5 - 1.6 * nz[i], 0, 1) : behind(x, y + sy, pz[i]); o += FPV;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    var o1 = o;
    for (i = 0; i < ns; i++) {
      x = sx[i] - svx[i] * back; y = sy_[i] - svy[i] * back - sy;
      verts[o] = x; verts[o + 1] = y; verts[o + 2] = ssz[i]; verts[o + 3] = Math.min(1, (slife[i] - sage[i]) / 0.16); verts[o + 4] = svx[i]; verts[o + 5] = svy[i]; verts[o + 6] = behind(x, y + sy, sz[i]) > 0.5 ? 1 : 0; o += FPV;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    // only the part of the window that has water in it is drawn
    var pad = RS * 2.8 + 16, bx = clamp(x0 - pad, 0, W), by = clamp(y0 - pad, 0, VH), bw = clamp(x1 + pad, 0, W) - bx, bh = clamp(y1 + pad, 0, VH) - by;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (bw <= 0 || bh <= 0) return;
    gl.enable(gl.SCISSOR_TEST);
    // 1 · the fields, summed
    var kx = fw / W, ky = fh / VH;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, fw, fh);
    gl.scissor(Math.floor(bx * kx), Math.floor((VH - by - bh) * ky), Math.ceil(bw * kx) + 1, Math.ceil(bh * ky) + 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(G1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbuf); gl.bufferData(gl.ARRAY_BUFFER, verts.subarray(0, o), gl.DYNAMIC_DRAW); filmAt = o;
    gl.enableVertexAttribArray(L1.aP); gl.vertexAttribPointer(L1.aP, 4, gl.FLOAT, false, FPV * 4, 0);
    gl.enableVertexAttribArray(L1.aV); gl.vertexAttribPointer(L1.aV, 3, gl.FLOAT, false, FPV * 4, 16);
    gl.uniform2f(L1.uView, W, VH); gl.uniform1f(L1.uSize, 2 * RS * kx); gl.uniform1f(L1.uMaxPt, maxPt); gl.uniform3f(L1.uDraw, 1 / 480, 1.6, 1.5);
    if (o1) gl.drawArrays(gl.POINTS, 0, o1 / FPV);
    var film = drawFilm(sy, cl, ca, cs, cg);
    gl.disableVertexAttribArray(L1.aV);
    // 2 · the surface, and the film on the pop
    kx = cv.width / W; ky = cv.height / VH;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    gl.scissor(Math.floor(bx * kx), Math.floor((VH - by - bh) * ky), Math.ceil(bw * kx) + 1, Math.ceil(bh * ky) + 1);
    gl.useProgram(G2); gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, qbuf);
    gl.enableVertexAttribArray(L2.aQ); gl.vertexAttribPointer(L2.aQ, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gtex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ftex);
    gl.uniform1i(L2.uG, 1); gl.uniform4f(L2.uBox, bxf.x, bxf.y, film ? bxf.k / GW : 0, bxf.k / GH); gl.uniform2f(L2.uBoxS, bxf.w, bxf.h);
    var tn = Water.tints ? Water.tints() : { shallow: [0.55, 0.89, 0.94], deep: [0.1, 0.56, 0.8] };
    gl.uniform1i(L2.uF, 0); gl.uniform2f(L2.uPx, 1 / fw, 1 / fh);
    gl.uniform3f(L2.uShallow, tn.shallow[0], tn.shallow[1], tn.shallow[2]); gl.uniform3f(L2.uDeep, tn.deep[0], tn.deep[1], tn.deep[2]);
    gl.uniform1f(L2.uT, t); gl.uniform2f(L2.uView, W, VH); gl.uniform1f(L2.uScroll, sy); gl.uniform3f(L2.uTap, spoutX, mouthY - sy, sc); gl.uniform1f(L2.uCork, state === 'loose' ? 1 : 0); popTo(L2, sy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // 3 · the fine drops
    if (o > o1) {
      gl.useProgram(G3); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbuf);
      gl.enableVertexAttribArray(L3.aP); gl.vertexAttribPointer(L3.aP, 4, gl.FLOAT, false, FPV * 4, 0);
      gl.enableVertexAttribArray(L3.aV); gl.vertexAttribPointer(L3.aV, 3, gl.FLOAT, false, FPV * 4, 16);
      gl.uniform2f(L3.uView, W, VH); gl.uniform1f(L3.uSize, 1.1 * RS * kx); gl.uniform1f(L3.uKx, kx); popTo(L3, sy);
      gl.uniform3f(L3.uShallow, tn.shallow[0], tn.shallow[1], tn.shallow[2]); gl.uniform3f(L3.uDeep, tn.deep[0], tn.deep[1], tn.deep[2]);
      gl.drawArrays(gl.POINTS, o1 / FPV, (o - o1) / FPV);
      gl.disableVertexAttribArray(L3.aV); gl.disable(gl.BLEND);
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  /* ── the clock: only while the cork is working loose, the pool is running out or water is still on the page ── */
  var raf = 0, last = 0, acc = 0, part = 1, clock = 0, ripT = 0, slow = 0;
  function begin() {                                 // the cork has been seen: it works loose
    if (state !== 'full' || !Water.ready || !spout || !makeCanvas()) return false;   // (Water.ready: the pool itself is being drawn)
    measure();
    state = 'loose'; tLoose = 0; weep = 0; hiss = 0; lure = 0; wetT = 0; emitAcc = 0;
    cork.style.animationDuration = T_LOOSE + 's'; cork.classList.add('is-loose');
    wake();
    return true;
  }
  function advance(dt) {
    clock += dt;
    var sy = window.scrollY || 0;
    if (state === 'loose') {
      tLoose += dt;
      var lq = clamp(tLoose / T_LOOSE, 0, 1);        // the water squeezes past it, harder and harder
      var push = Math.max(bell(lq, 0.12, 0.09), bell(lq, 0.42, 0.1), clamp((lq - 0.56) / 0.12, 0, 1));   // (the cork's three pushes: spill.css)
      lure += ((near() ? 1 : 0) - lure) * (1 - Math.exp(-dt / 0.08));
      body = lerp(0.68, 0.9, lure); flow = lerp((0.1 + 0.26 * lq) * (0.5 + 0.5 * push), 0.78, lure);   // (harder while the pop is on its way through)
      emitJet(dt, flow);
      for (hiss += dt * (30 + 60 * push + 260 * lure) * lq; hiss >= 1; hiss--) { var ha = (rnd() - 0.5) * 2, hv = 200 + 380 * rnd(); spray(spoutX + ha * 14 * sc, mouthY + 1 + 3 * rnd(), Math.sin(ha * 0.75) * hv, Math.cos(ha * 0.75) * hv, 0.5 + 0.5 * rnd(), 0.07 + 0.2 * rnd() * rnd(), gauss() * 14); }
      if (weep < 11 * lq * (0.4 + 0.6 * lq)) {       // and spits out at its sides
        var ws = weep % 2 ? 1 : -1; weep++;
        spray(spoutX + ws * 13 * sc, mouthY + 2, ws * (50 + rnd() * (60 + 130 * lq)), 10 + rnd() * 60 - 70 * lq, 0.7, 0.3 + rnd() * 0.12);
      }
      if (tLoose >= T_LOOSE && !corkNear()) {        // it goes only where it can be seen: a little late, or another time
        if (performance.now() - lastT > 800) { state = 'full'; flow = 0; cork.classList.remove('is-loose'); }
      } else if (tLoose >= T_LOOSE) { state = 'pour'; first = true; lim = T_RUN; flow = 1; wetT = 0; tPour = 0; emitAcc = 0; freeCork(); pop(); spout.classList.add('is-open'); }
    } else if (state === 'pour') {
      tPour += dt; body += (1 - body) * (1 - Math.exp(-dt / 0.07));
      var u = first ? clamp(tPour / T_DRAIN, 0, 1) : 1;
      amt = 1 - (1 - u) * (1 - u);                   // (the level falls as the square of the time left: the head drives the flow)
      var want = tPour < lim || (tPour < lim + 2 && coming()), full = !want ? 0 : first ? lerp(1, STEADY, clamp((tPour - 1) / 1.4, 0, 1)) : STEADY;
      if (want !== turned) { turned = want; spout.classList.toggle('is-turned', want); }   // (the wheel closes as the water does)
      flow += (full - flow) * (1 - Math.exp(-dt / (full > flow ? 0.1 : 0.55)));
      emitJet(dt, flow);
      ripT -= dt;                                    // the pool is drawn in at its outlet
      if (ripT <= 0 && Water.ripple) { ripT = 0.3; var ry = lipY - 34 - sy; if (ry > 0 && ry < VH) Water.ripple(spoutX + gauss() * 14, ry, 0.5 * (1 - u) + 0.15); }
      if (u >= 1 && !want && flow < 0.05) { state = 'drip'; tPour = 0; dripN = 0; amt = 1; first = false; flow = 0; }
      if (first || u < 1) applyDrain();
    } else if (state === 'drip') {
      tPour += dt;
      while (dripN < DRIPS.length && tPour >= DRIPS[dripN]) {
        dripN++;
        for (var q = 0; q < 3; q++) add(spoutX + gauss() * 2.5, mouthY - 3 + q * 5, gauss() * 4, 70 + rnd() * 30, 0);
      }
      if (dripN >= DRIPS.length) { state = 'empty'; ask(1600); }
    }
    if (n || ns || ck.on) {
      readBoxes(dt);
      acc += dt; var steps = 0, due = Math.min(4, Math.floor(acc / STEP));
      hitX = hitY = hitA = 0;
      while (steps < due) { carry(1 / (due - steps), STEP); step(STEP, sy); acc -= STEP; steps++; }
      if (hitY || hitX) { wetT += dt; if (wetT > 0.08) met = true; if (MP.rider && MP.rider.push) MP.rider.push(hitX * 0.004, hitY * 0.0062, clamp(hitA * 0.000022, -0.12, 0.12)); }
      if (steps === 4) acc = 0;
      part = steps === 4 ? 1 : acc / STEP;           // the screen refreshes more often (or at another beat) than the water steps: it is drawn where it is now, between two steps
      placeCork();
    }
    draw(sy, clock);
    if (state === 'pour' || state === 'drip') { if (MP.kick) MP.kick(); }   // the pool is drawn by app.js's own loop: keep it awake while its line moves
    // a machine that cannot keep up gets less water and no spray
    if (dt > 0.04 && n > 150) { if (++slow > 20) quality = 0.6; } else if (slow > 0) slow--;   // (under 25 frames a second: a 30 fps cap, as in a phone's low-power mode, is keeping up)
  }
  // the pop is just coming to the water, and has not been in it yet: the tap waits for it a moment, or runs once more, shortly.
  // Only while the page is moving: a pop left standing there keeps nothing open
  var first = true, flow = 0, stirred = 0, met = false, lim = T_RUN, turned = true;   // (lim: when the tap begins to close; turned: its wheel stands open)
  function rides() { return MP.rider && MP.rider.state ? MP.rider.state() : null; }
  function coming() { return !met && near(); }
  function near() {
    if (performance.now() - stirred > 400 || speed > 2400) return false;
    var s = rides(); if (!s || !s.shown || s.tap == null) return false;
    var L = s.span - s.from, a = (s.p - s.tap) * L, b = (s.p - s.till) * L, lead = 40 + speed * 0.45;   // (px of scroll: past the tap, past where it leaves the water; and how far ahead the tap must open)
    return down ? a > -lead && b < 0 : b < lead && a > 0;
  }
  function again() {
    if ((state !== 'empty' && state !== 'drip') || !coming() || !spout || dead) return;
    var y = mouthY - (window.scrollY || 0); if (y < -40 || y > VH + 40) return;
    state = 'pour'; first = false; lim = T_SPLASH; tPour = 0; flow = 0.2; emitAcc = 0; wetT = 0; wake();
  }
  // a press on the tap (its wheel, the brass, the cork, or a little beside them: spill.css) lets the water run for as long as it did
  // after the cork; pressed while it runs, it goes on for as long from then. As often as one likes
  function turn() {
    asked = 9; if (dead || !spout) return;
    if (state === 'full') { begin(); return; }       // (the cork is still in: it works loose at once)
    if (state === 'loose') return;
    if (state === 'pour') lim = Math.max(lim, tPour + T_RUN);
    else { state = 'pour'; first = false; lim = T_RUN; tPour = 0; flow = 0.2; emitAcc = 0; wetT = 0; }
    wake();
  }
  // dry, and not yet turned by hand: now and then a drop falls and the wheel stirs, so one sees that it turns. A few times, only while
  // it can be seen, and never again once it has been turned
  var asked = 0, askT = 0;
  function ask(ms) {
    clearTimeout(askT); if (asked > 5 || TUNE.manual) return;
    askT = setTimeout(function () {
      var y = mouthY - (window.scrollY || 0);
      if (state !== 'empty' || dead) return;         // (it asks again when it is next dry)
      if (!doc.hidden && y > 96 && y < VH - 40) {
        asked++; for (var q = 0; q < 3; q++) add(spoutX + gauss() * 2, mouthY - 3 + q * 5, gauss() * 4, 60 + rnd() * 30, 0);
        spout.classList.remove('is-asking'); void spout.offsetWidth; spout.classList.add('is-asking'); wake();
      }
      ask(6500);
    }, ms);
  }
  function busy() { return state === 'loose' || state === 'pour' || state === 'drip' || n > 0 || ns > 0 || ck.on; }
  // Each frame of the page's own loop calls here once the pop has been moved (follow: site/rider.js), so what clings to it is drawn
  // where it is. While that loop is at rest the water goes by its own beat (frame).
  var fed = false;
  function run(ts) { var dt = last ? clamp((ts - last) / 1000, 0, 0.05) : 0.016; last = ts; try { advance(dt); } catch (e) { fail(); } }
  function follow(ts) { if (TUNE.manual || !busy()) return; fed = true; run(ts); }
  function frame(ts) {
    raf = 0;
    if (!fed) run(ts);
    fed = false;
    if (busy()) raf = window.requestAnimationFrame(frame); else last = 0;
  }
  // something went wrong in a frame: the show ends cleanly (the pool as it would have ended, no water or cork left
  // hanging on the page) rather than freezing half-way
  function fail() {
    n = 0; ns = 0; ck.on = false; last = 0; dead = true;
    if (cork && cork.parentNode && cork.classList.contains('is-free')) cork.parentNode.removeChild(cork);
    if (cv) cv.style.display = 'none';
    if (spout) spout.disabled = true;
    shown = false;
    if (state !== 'full') { state = 'empty'; amt = 1; try { applyDrain(); if (MP.kick) MP.kick(); } catch (e) {} }
  }
  function wake() { if (!raf && !TUNE.manual && busy()) raf = window.requestAnimationFrame(frame); }
  // the first scroll down that brings the cork into the window works it loose. Not while the page is racing past it (a link's
  // smooth scroll, a fling), nor for someone passing it on the way up, unless they stop there
  var seen = 0, lastY = 0, lastT = 0, speed = 0, down = false, linked = -1e9;
  doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href^="#"]')) linked = performance.now(); });
  function corkAt() { return mouthY + 26 * sc - (window.scrollY || 0); }   // (its foot, in the window)
  function corkInView() { var cy = corkAt(); return cy < VH - 36 && cy > 96; }
  function corkNear() { var cy = corkAt(); return cy < VH - 36 && cy > -0.25 * VH; }   // (just above the window will do: the cork and the water come falling down into it)
  function look(again) {
    seen = 0;
    if (state !== 'full' || !spout || !corkInView()) return;
    if (performance.now() - linked < 1200 || (performance.now() - lastT < 90 && speed > 2400)) { seen = setTimeout(look, 120); return; }
    if (!down && again !== true) { seen = setTimeout(function () { look(true); }, 140); return; }   // still there in a moment? then it is being looked at (not passed on the way to the top)
    begin();
  }
  function onScroll() {
    var now = performance.now(), y = window.scrollY || 0;
    if (lastT && now > lastT) speed = Math.abs(y - lastY) / (now - lastT) * 1000;
    if (y !== lastY) down = y > lastY;
    lastY = y; lastT = now; stirred = now; again();
    if (state === 'full' && spout && !TUNE.manual && !seen) look();
    wake();
  }

  var tries = 0;
  function ready() {                                 // at idle, well before the first scroll: the canvas, its two small shaders, the spout
    if (spout) return;
    // (no spout under a pool that is only a picture: it waits for the pool's first drawn frame, and gives up if there is to be none)
    if (!Water.ready) { if (++tries < 40 && !html.classList.contains('no-water')) setTimeout(ready, 500); return; }
    if (makeCanvas()) { makeSpout(); applyDrain(); }
  }
  function init() {
    measure();
    applyDrain();
    if (MP.kick) MP.kick();
  }
  init();
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1500); };
  if (doc.readyState === 'complete') idle(ready, { timeout: 4000 });
  else window.addEventListener('load', function () { measure(); applyDrain(); idle(ready, { timeout: 4000 }); });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); size(); laid = -1; applyDrain(); if (MP.kick) MP.kick(); wake(); }, { passive: true });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { measure(); applyDrain(); });
  // (the hero's height follows its copy: another pop's longer words on a phone move the pool's edge, and the spout with it)
  if (window.ResizeObserver) new ResizeObserver(function () { measure(); if (state === 'full' || state === 'empty') applyDrain(); }).observe(hero);

  MP.spill = {
    follow: follow, busy: busy,                      // (site/rider.js)
    state: function () { return { state: state, amt: +amt.toFixed(3), flow: +flow.toFixed(2), wet: +wetT.toFixed(2), met: met, particles: n, spray: ns, thrown: thrown, cork: ck.on, quality: quality, canvas: !!cv, dead: dead, spout: !!spout, x: spoutX, mouthY: mouthY, boxes: boxes.length }; },
    shore: function () { return { out: amt === 1, y: shoreY, reach: B.reach, hem: B.hem, w: W, two: wide.matches, pop: B.pop }; },   // (site/beach.js)
    turn: turn,
    pop: function () { if (state !== 'full') return false; if (!spout) ready(); return begin(); },
    reset: function () {                             // QA and demos: the pool full again, the cork back in
      state = 'full'; amt = 0; n = 0; ns = 0; ck.on = false; quality = 1; slow = 0;
      first = true; flow = 0; wetT = 0; met = false; body = 1; lim = T_RUN; turned = true; asked = 0; clearTimeout(askT); if (spout) { spout.classList.add('is-turned'); spout.classList.remove('is-asking'); }
      if (spout && cork) { cork.classList.remove('is-free', 'is-loose'); cork.style.transform = ''; spout.insertBefore(cork, spout.querySelector('.spout__body')); spout.classList.remove('is-open'); }
      applyDrain(); draw(window.scrollY || 0, clock); if (MP.kick) MP.kick();
    },
    tick: function (dt) { advance(dt == null ? 1 / 60 : dt); }
  };
})();
