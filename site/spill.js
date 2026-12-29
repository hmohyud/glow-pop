/* ═══════════════════════════════════════════════════════════════════════════
   Model Pops — the pool is uncorked (spill.js)
   Classic script, loaded after app.js (works from file:// and over http). Its styles: site/spill.css.

   Under the hero pool's lower edge sits a short brass spout with a cork in it, above the far corner of the large postcard
   (the tap: site/cards.css). The first time the page is scrolled far enough to see it (and is not just racing past), the
   cork works loose, pops, and water runs out through the spout and falls down the page. The hero's pop, riding down the page
   (site/rider.js), comes by under it: the water breaks on its ball, runs down its front and round it, and pushes it about.
   It all runs on a clock, not with the scroll, and the pop's path is free: nothing holds it under the tap. So the cork works
   loose as soon as the pop sets off, and about five seconds later the tap has run dry, whatever the reader does. If the pop
   has not been through the water by then (somebody lingered at the pool), it gets one short splash as it comes by. After that
   the tap stays dry.
   Until then the pool is full, from edge to edge. As it runs out the water draws back from its far end: its line comes out
   from under the awning and uncovers a small beach, with little waves running up it, a few shells on it and, once there is
   sand to walk on, a crab (the water engine in app.js draws it: Water.drain; site/beach.js). It does not fill again that visit.

   · The water is real falling water: a few hundred particles under gravity, kept together by a small position-based
     fluid step (density relaxation), broken by the boxes of the section below (OBSTACLES: steps it tumbles over)
     and parted by the pop's ball, with spray where it lands. It is drawn as one surface: the particles'
     fields, drawn out along their fall, are summed in a half-size buffer and shaded (the pool's own colours, the sun
     from the upper left on its edge, white where it churns, a soft shadow on the page). It comes from inside the spout: it fills
     the dark of its mouth, no wider than that, and is cut off where the brass is in front of it (keep, front).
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
  var T_LOOSE = 0.42;                 // s: the cork works loose before it goes
  var T_DRAIN = TUNE.T || 3.8;        // s: the pool runs out (fast at first, slower as its level falls)
  var T_RUN = 3.6, T_SPLASH = 0.9, STEADY = 0.62;   // s: the tap begins to close (a second and a half later it is dry): after the cork, and when it runs once more, for a pop that comes by later; and how hard it runs, once the first gush is over
  var DRIPS = [0.3, 0.8, 1.6];        // s after that: the spout's last drops
  var G = TUNE.G || 1300, DRAG = TUNE.DRAG || 1.2;   // px/s², 1/s: falling water (it settles near 1080 px/s)
  var HR = TUNE.HR || 26, REST = TUNE.REST || 4.6, K = TUNE.K || 0.45, KN = TUNE.KN || 0.65;   // a particle's reach; rest density; pressure and near pressure (px of push a step)
  var STEP = 1 / 90, PR = 7;          // s: the fluid's own step; px: a particle's body against the cork
  var RS = TUNE.RS || 17;             // px: the radius of a particle's field (what is drawn)
  var MAXP = 700, MAXS = 260, LIFE = 3.2;   // particles; drops of spray; s: water still on the page by then dries away (a fall down the window takes 1 to 2; a drop would go on beside whoever scrolls as fast as it falls)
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
  var state = 'full', tLoose = 0, tPour = 0, amt = 0, dripN = 0, weep = 0;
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
  function makeSpout() {
    if (spout) return;
    spout = doc.createElement('div'); spout.className = 'spout'; spout.setAttribute('aria-hidden', 'true');
    var bore = paint(72, 52, borePx); bore.className = 'spout__bore';
    cork = doc.createElement('span'); cork.className = 'cork'; cork.setAttribute('aria-hidden', 'true'); cork.appendChild(paint(32, 40, corkPx));
    var body = paint(72, 52, spoutPx); body.className = 'spout__body';
    spout.appendChild(bore); spout.appendChild(cork); spout.appendChild(body);       // (the cork stands in the mouth: before the far rim and the bore, behind the near rim)
    club.appendChild(spout);
    measure();
  }
  // the cork in flight: a ball that falls, knocks once on each edge it meets and on the pop, and is carried by the water
  var ck = { on: false, x: 0, y: 0, vx: 0, vy: 0, a: 0, w: 0, t: 0, hit: -1, lx: 0, ly: 0, la: 0 };
  function freeCork() {
    if (!cork) return;
    cork.classList.remove('is-loose'); cork.style.animationDuration = ''; cork.classList.add('is-free');
    doc.body.appendChild(cork);                      // (absolute, in the page's own coordinates: it scrolls with the page, as the water's canvas does)
    ck.on = true; ck.x = spoutX; ck.y = mouthY + 16 * sc; ck.a = -0.05; ck.t = 0; ck.hit = -1; ck.lx = ck.x; ck.ly = ck.y; ck.la = ck.a;
    ck.vx = (rnd() < 0.5 ? -1 : 1) * (50 + rnd() * 70); ck.vy = 640; ck.w = (ck.vx > 0 ? 1 : -1) * (7 + rnd() * 5);
    placeCork();
  }
  function placeCork() {
    if (cork && ck.on) cork.style.transform = 'translate3d(' + lerp(ck.lx, ck.x, part).toFixed(2) + 'px,' + lerp(ck.ly, ck.y, part).toFixed(2) + 'px,0) rotate(' + lerp(ck.la, ck.a, part).toFixed(3) + 'rad) scale(' + sc + ')';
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
    if (ball.on) {                                   // and off the pop's ball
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
  var vx = new Float32Array(MAXP), vy = new Float32Array(MAXP), age = new Float32Array(MAXP), foam = new Float32Array(MAXP), over = new Int8Array(MAXP), face = new Int8Array(MAXP);   // (face: it is running down the front of the pop)
  var n = 0, emitAcc = 0, quality = 1;
  var hitX = 0, hitY = 0, hitA = 0, wetT = 0;          // what the water has done to the pop since the last frame (its push), and how long the pop has stood in it
  // spray: small drops thrown up where the water lands; they only fall
  var sx = new Float32Array(MAXS), sy_ = new Float32Array(MAXS), svx = new Float32Array(MAXS), svy = new Float32Array(MAXS), sage = new Float32Array(MAXS), slife = new Float32Array(MAXS), ssz = new Float32Array(MAXS);
  var ns = 0;
  var seed = 9137;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  function gauss() { return (rnd() + rnd() + rnd() + rnd() - 2) / 0.58; }
  function add(x, y, ux, uy, fo) {
    if (n >= MAXP) return;
    px[n] = lx[n] = x; py[n] = ly[n] = y; vx[n] = ux; vy[n] = uy; age[n] = 0; foam[n] = fo; over[n] = -1; face[n] = 0; n++;
  }
  function spray(x, y, ux, uy, life, size) {
    if (ns >= MAXS || quality < 0.8) return;
    sx[ns] = x; sy_[ns] = y; svx[ns] = ux; svy[ns] = uy; sage[ns] = 0; slife[ns] = life; ssz[ns] = size; ns++;
  }
  // the stream out of the spout: its speed, its width and how much of it there is all fall with the pool's level
  function emitJet(dt, k) {
    var v = 250 + 430 * k, w = (4 + 24 * Math.pow(k, 0.8)) * sc, burst = first ? Math.exp(-tPour / 0.22) : 0;
    emitAcc += v * (w + 5) / 88 * quality * dt;
    while (emitAcc >= 1) {
      emitAcc -= 1;
      var n0 = n; add(spoutX + (rnd() - 0.5) * Math.min(w, 17 * sc), mouthY - 16 * sc + rnd() * v * dt, gauss() * (7 + 60 * burst), v * (0.92 + 0.16 * rnd()), 0.7 * burst);
      if (n > n0) age[n0] = 0.1;                     // (it starts up inside the pipe, out of sight: whole by the time it shows)
    }
  }
  function pop() {                                   // the instant the cork goes: a burst round it
    for (var i = 0; i < 22; i++) add(spoutX + gauss() * 9 * sc, mouthY + 4 + rnd() * 16, gauss() * 120, 300 + rnd() * 320, 0.9);
    for (i = 0; i < 26; i++) { var an = (rnd() - 0.5) * 2.5; spray(spoutX + gauss() * 8, mouthY + 6, Math.sin(an) * (180 + rnd() * 320), Math.cos(an) * (120 + rnd() * 380) - 60, 0.5 + rnd() * 0.5, 0.3 + rnd() * 0.22); }
  }
  // what the water meets, read while water is on the page (page px). The boxes [left, top, right, bottom] are steps:
  // the water breaks on each one's upper edge, is thrown about, and tumbles on down its face. The pop's ball (it may
  // be riding down the page just then) is a ball: the water runs round it.
  var boxes = [], ball = { on: false, x: 0, y: 0, r: 0 };
  function readBoxes() {
    var els = doc.querySelectorAll(OBSTACLES), sy = window.scrollY || 0;
    boxes.length = 0;
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.width > 8 && r.height > 8) boxes.push([r.left, r.top + sy, r.right, r.bottom + sy]);
    }
    ball.on = false;
    var s = MP.rider && MP.rider.state ? MP.rider.state() : null;
    if (s && s.shown && s.mount && s.mount[0]) {
      var m = Math.min(s.mount[1] / 6.48, s.mount[0] / 3.67) * s.k;   // px to one unit of the pop's model (as app.js's heroZones)
      ball.x = s.x; ball.y = s.y - 1.47 * m; ball.r = 1.27 * m; ball.on = true;
    }
  }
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
    var i, j, k, fd = Math.exp(-h / 0.3);
    for (i = 0; i < n; i++) {
      lx[i] = px[i]; ly[i] = py[i];
      vy[i] += G * h; var f = 1 - DRAG * h; vx[i] *= f; vy[i] *= f;
      ox[i] = px[i]; oy[i] = py[i];
      px[i] += vx[i] * h; py[i] += vy[i] * h; age[i] += h; foam[i] *= fd;
    }
    grid();
    // density relaxation: each particle pushes its neighbours until the water is neither squeezed nor torn
    for (i = 0; i < n; i++) {
      var cx = clamp(((px[i] - gx0) / HR) | 0, 0, gw - 1), cy = clamp(((py[i] - gy0) / HR) | 0, 0, gh - 1), m = 0, rho = 0, rhoN = 0;
      for (var yy = cy - 1; yy <= cy + 1; yy++) {
        if (yy < 0 || yy >= gh) continue;
        for (var xx = cx - 1; xx <= cx + 1; xx++) {
          if (xx < 0 || xx >= gw) continue;
          for (j = cellHead[yy * gw + xx]; j >= 0; j = cellNext[j]) {
            if (j === i) continue;
            var dx = px[j] - px[i], dy = py[j] - py[i], r2 = dx * dx + dy * dy;
            if (r2 >= HR * HR || m >= 64) continue;
            var r = Math.sqrt(r2) + 1e-4, q = 1 - r / HR;
            nb[m] = j; nq[m] = q; ndx[m] = dx / r; ndy[m] = dy / r; m++;
            rho += q * q; rhoN += q * q * q;
          }
        }
      }
      var P = K * (rho - REST), PN = KN * rhoN, mx = 0, my = 0;
      if (P < -0.9) P = -0.9;                        // (a lone drop is not pulled hard: it only keeps its neighbours)
      for (k = 0; k < m; k++) {
        var D = (P * nq[k] + PN * nq[k] * nq[k]) * 0.5;
        j = nb[k];
        px[j] += ndx[k] * D; py[j] += ndy[k] * D; mx -= ndx[k] * D; my -= ndy[k] * D;
      }
      px[i] += mx; py[i] += my;
    }
    // the steps: each breaks the fall once (some of the water leaps back up and out, the rest is slowed and thrown
    // sideways), whitens it, and lets it go on down its face. The ball: the water is kept outside it, and runs round.
    var br = ball.r - 3, bq = (ball.r + HR) * (ball.r + HR);
    for (i = 0; i < n; i++) {
      for (k = 0; k < boxes.length; k++) {
        var b = boxes[k];
        if (over[i] === k || px[i] <= b[0] || px[i] >= b[2] || py[i] <= b[1] || py[i] >= b[3]) continue;
        over[i] = k;
        if (oy[i] > b[1] + 16) continue;              // (it came in over the side: nothing to break on)
        var fall = (py[i] - oy[i]) / h, run = (px[i] - ox[i]) / h, sgn = rnd() < 0.5 ? -1 : 1;
        if (fall < 110) continue;
        if (rnd() < 0.34) { oy[i] = py[i] + fall * (0.14 + 0.26 * rnd()) * h; ox[i] = px[i] - (run * 0.4 + sgn * (80 + rnd() * (110 + fall * 0.3))) * h; }   // leaps
        else { oy[i] = py[i] - fall * (0.36 + 0.3 * rnd()) * h; ox[i] = px[i] - (run * 0.5 + sgn * rnd() * (110 + fall * 0.24)) * h; }
        foam[i] = 0.9;
        if (fall > 300 && rnd() < 0.3) spray(px[i], b[1], sgn * (40 + rnd() * 260), -fall * (0.16 + 0.3 * rnd()), 0.45 + rnd() * 0.5, 0.28 + rnd() * 0.22);
      }
      if (ball.on) {
        var ex = px[i] - ball.x, ey = py[i] - ball.y, e2 = ex * ex + ey * ey;
        if (face[i]) {                                // a film down the front of the ball: held back by it, drawn in towards its stick
          if (e2 < br * br * 1.05) { ox[i] = px[i] - ((px[i] - ox[i]) * 0.94 - ex * 0.9 * h); oy[i] = py[i] - Math.min((py[i] - oy[i]) * 0.965, 330 * h); }
          else face[i] = 0;
        } else if (e2 < bq && e2 < br * br) {
          var ed = Math.sqrt(e2) + 1e-4, hitV = ((px[i] - ox[i]) * ex + (py[i] - oy[i]) * ey) / (ed * h);
          if (hitV < -40) { hitX += ex / ed * hitV; hitY += ey / ed * hitV; hitA += ex / ed * -hitV * (ey < 0 ? 1 : -1); }
          if (ey < -0.55 * ed && hitV < -200 && rnd() < 0.42) { face[i] = 1; foam[i] = 0.08; continue; }
          px[i] = ball.x + ex / ed * br; py[i] = ball.y + ey / ed * br;
          if (hitV < -320) { foam[i] = Math.max(foam[i], 0.42); if (rnd() < 0.08) spray(px[i], py[i], ex / ed * (120 + rnd() * 200) + gauss() * 60, ey / ed * (120 + rnd() * 200) - 80, 0.4 + rnd() * 0.4, 0.28 + rnd() * 0.2); }
        }
      }
    }
    for (i = 0; i < n; i++) { vx[i] = (px[i] - ox[i]) / h; vy[i] = (py[i] - oy[i]) / h; }
    // gone: off the foot of the window, off its sides, far above it, or old
    for (i = n - 1; i >= 0; i--) {
      if (py[i] > sy + VH + 130 || py[i] < sy - 500 || px[i] < -70 || px[i] > W + 70 || age[i] > LIFE) {
        n--; px[i] = px[n]; py[i] = py[n]; ox[i] = ox[n]; oy[i] = oy[n]; lx[i] = lx[n]; ly[i] = ly[n]; vx[i] = vx[n]; vy[i] = vy[n]; age[i] = age[n]; foam[i] = foam[n]; over[i] = over[n]; face[i] = face[n];
      }
    }
    for (i = ns - 1; i >= 0; i--) {
      svy[i] += G * h; svx[i] *= 1 - 0.8 * h; sx[i] += svx[i] * h; sy_[i] += svy[i] * h; sage[i] += h;
      if (sage[i] > slife[i] || sy_[i] > sy + VH + 60) { ns--; sx[i] = sx[ns]; sy_[i] = sy_[ns]; svx[i] = svx[ns]; svy[i] = svy[ns]; sage[i] = sage[ns]; slife[i] = slife[ns]; ssz[i] = ssz[ns]; }
    }
    if (ck.on) stepCork(h, sy);
  }

  /* ── drawing: the particles' fields summed (half size), then shaded as one surface ── */
  var cv = null, gl = null, G1 = null, G2 = null, fbo = null, ftex = null, fw = 1, fh = 1, vbuf = null, qbuf = null, dead = false, dpr = 1, maxPt = 256;
  var FPV = 7, verts = new Float32Array((MAXP + MAXS) * FPV), L1 = null, L2 = null;
  var VS1 = [
    'attribute vec4 aP; attribute vec3 aV; uniform vec2 uView; uniform float uSize; uniform float uMaxPt;',
    'varying float vS; varying vec2 vDir; varying float vStr; varying float vFoam;',
    'void main(){',
    '  float sp = length(aV.xy), str = 1.0 + min(sp / 480.0, 1.6), size = uSize * aP.z * str;',   // a field is drawn out along its fall: a stream, not a string of beads
    '  if (size > uMaxPt) { str = max(1.0, str * uMaxPt / size); size = uMaxPt; }',
    '  vDir = sp > 1.0 ? aV.xy / sp : vec2(0.0, 1.0); vStr = str; vS = aP.w; vFoam = aV.z;',
    '  gl_Position = vec4(aP.x / uView.x * 2.0 - 1.0, 1.0 - aP.y / uView.y * 2.0, 0.0, 1.0); gl_PointSize = size;',
    '}'].join('\n');
  var FS1 = [
    'precision mediump float; varying float vS; varying vec2 vDir; varying float vStr; varying float vFoam;',
    'void main(){',
    '  vec2 c = gl_PointCoord * 2.0 - 1.0; float al = dot(c, vDir), ac = dot(c, vec2(-vDir.y, vDir.x)) * vStr;',
    '  float q = 1.0 - (al * al + ac * ac); if (q <= 0.0) discard;',
    '  float w = q * q * 0.6 * vS; gl_FragColor = vec4(w, w * vFoam, 0.0, 1.0);',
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
    'uniform vec3 uTap;',
    'vec2 tap(vec2 u){ return (vec2(u.x * uView.x, (1.0 - u.y) * uView.y) - uTap.xy) / uTap.z; }',
    'float keep(vec2 u){ vec2 m = tap(u); if (abs(m.x) > 60.0 || m.y > 48.0 || m.y < -50.0) return 1.0; float b = 10.5 + max(m.y, 0.0) * 0.5;',
    '  return max(1.0 - smoothstep(b - 2.0, b + 5.0, abs(m.x)), max(smoothstep(30.0, 48.0, m.y), smoothstep(40.0, 60.0, abs(m.x)))); }',
    'float lip(vec2 m){ float e = m.x / 12.6; return -2.75 * sqrt(max(1.0 - e * e, 0.0)); }',
    'float front(vec2 m){ return m.y < -45.0 || abs(m.x) > (m.y > -35.4 ? 16.2 : 28.2) ? 1.0 : smoothstep(-0.5, 0.5, m.y - lip(m)); }',
    'vec2 F(vec2 o){ vec2 u = vUv + o * uPx; return texture2D(uF, u).rg * keep(u); }',
    'float hash21(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }',
    'vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }',
    'float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y); }',
    /* the pool's own net of light (as in app.js's water): animated cell edges */
    'float vedge(vec2 p, float t){',
    '  vec2 i = floor(p), fr = fract(p); float d1 = 8.0, d2 = 8.0;',
    '  for (int y = -1; y <= 1; y++) { for (int x = -1; x <= 1; x++) {',
    '    vec2 g = vec2(float(x), float(y)); vec2 h = hash22(i + g);',
    '    vec2 o = 0.5 + 0.42 * sin(t * (0.6 + 0.5 * h.yx) + 6.2831 * h);',
    '    vec2 r = g + o - fr; float d = dot(r, r);',
    '    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }',
    '  } }',
    '  return sqrt(d2) - sqrt(d1); }',
    'void over(inout vec3 c, inout float a, vec3 sc, float sa){ sa = clamp(sa, 0.0, 1.0); c = sc * sa + c * (1.0 - sa); a = sa + a * (1.0 - sa); }',   // (premultiplied)
    'void main(){',
    '  const float T = 0.5;',
    '  vec2 c0 = F(vec2(0.0)); float d = c0.r;',
    '  float sh = smoothstep(T - 0.16, T + 0.06, 0.5 * (F(vec2(-2.0, 2.6)).r + F(vec2(-4.0, 5.4)).r));',   // its shadow falls down-right (the sun is up-left)
    '  float a = smoothstep(T - 0.04, T + 0.04, d);',
    '  if (a <= 0.0 && sh <= 0.0) { gl_FragColor = vec4(0.0); return; }',
    '  vec2 g = vec2(F(vec2(2.5, 0.0)).r - F(vec2(-2.5, 0.0)).r, F(vec2(0.0, 2.5)).r - F(vec2(0.0, -2.5)).r);',   // (a broad slope: the bevel is wide)
    '  float inn = max(d - T, 0.0);',                                               // how far inside the surface
    '  float h = smoothstep(0.0, 0.42, inn), rim = 1.0 - h;',                       // 0 at the water\'s edge, 1 in its flat middle
    '  float edge = 1.0 - smoothstep(0.0, 0.07, inn);',                             // the very edge
    '  float gn = length(g), sun = gn > 0.004 ? -dot(g / gn, normalize(vec2(-0.52, 0.64))) : 0.0;',   // (uv: y up) + on the side that faces the sun (up, left), - on the far one
    '  float lit = max(sun, 0.0), far = max(-sun, 0.0);',
    '  vec2 p = vec2(vUv.x * uView.x, (1.0 - vUv.y) * uView.y + uScroll);',         // page px: what is inside the water rides with the page
    '  vec3 col = vec3(0.0); float al = 0.0;',
    '  over(col, al, mix(uShallow, uDeep, 0.5), 0.24 + 0.1 * h);',                 // the water itself: the pool\'s, and nearly clear
    '  over(col, al, vec3(0.02, 0.3, 0.47), lit * rim * 0.4 + edge * (0.2 + 0.24 * lit));',   // dark where its curve bends the light away: inside the rim that faces the sun, and the thread of its edge
    '  over(col, al, vec3(0.86, 0.975, 1.0), far * rim * 0.5);',                    // and bright where that light lands: inside the far rim
    '  float gl1 = smoothstep(0.08, 0.14, inn) * (1.0 - smoothstep(0.2, 0.3, inn)) * smoothstep(0.22, 0.7, lit);',
    '  gl1 *= smoothstep(0.2, 0.42, vnoise(p / 15.0 + vec2(1.7, -uT * 1.6)));',    // the sun on the shoulder that faces it: glints, not an outline
    '  over(col, al, vec3(1.0), gl1 * 0.95);',
    '  float veins = exp(-vedge((p - vec2(0.0, uT * 70.0)) / 40.0, uT * 1.4) * 10.0);',
    '  over(col, al, vec3(1.0), veins * h * 0.1);',                                 // a little of the pool\'s net of light in its broad sheets
    /* where it churns (the burst, where it lands) it is white with air */
    '  float fo = clamp(c0.g / max(c0.r, 0.04), 0.0, 1.0);',
    '  float fn = vnoise(p / 6.0 + vec2(0.0, -uT * 4.0)) * 0.62 + vnoise(p / 2.3 + vec2(uT * 2.0, 0.0)) * 0.38;',
    '  over(col, al, vec3(0.95, 0.985, 1.0), smoothstep(0.42, 0.78, fo * (0.16 + 1.15 * fn)) * 0.8);',
    '  vec2 m = tap(vUv); float ml = m.y - lip(m), mo = step(abs(m.x), 17.0) * step(-46.0, m.y);',
    '  over(col, al, mix(uShallow, uDeep, 0.62) * 0.9, mo * (1.0 - smoothstep(1.0, 15.0, ml)) * 0.66);',      // it fills the mouth of the pipe...
    '  over(col, al, vec3(0.01, 0.11, 0.19), mo * (1.0 - smoothstep(0.0, 6.0, ml)) * 0.55);',                  // ...and comes out of its shade
    '  float br = front(m); a *= br; sh *= br;',
    '  col *= a; al *= a;',
    '  float sa = sh * (1.0 - a) * 0.17;',
    '  gl_FragColor = vec4(col + vec3(0.03, 0.13, 0.22) * sa * (1.0 - al), al + sa * (1.0 - al));',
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
    G1 = prog(VS1, FS1); G2 = prog(VS2, FS2);
    if (!G1 || !G2) return false;
    L1 = locs(G1, ['aP', 'aV', 'uView', 'uSize', 'uMaxPt']); L2 = locs(G2, ['aQ', 'uF', 'uPx', 'uShallow', 'uDeep', 'uT', 'uView', 'uScroll', 'uTap']);
    var rng = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE); maxPt = rng && rng[1] ? Math.min(rng[1], 512) : 64;
    vbuf = gl.createBuffer(); qbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    ftex = gl.createTexture(); fbo = gl.createFramebuffer();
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
  function size() {
    if (!gl || dead) return;
    cv.style.height = VH + 'px';                      // (the canvas is as tall as the window, and laid in the page: see draw)
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(2, Math.round(W * dpr)), h = Math.max(2, Math.round(VH * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    fw = Math.max(2, w >> 1); fh = Math.max(2, h >> 1);   // (half size: the fields are soft, their sum is read back smoothly)
    gl.bindTexture(gl.TEXTURE_2D, ftex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ftex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  var shown = false;
  function draw(sy, t) {
    if (!gl || dead) return;
    if (!n && !ns) { if (shown) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); shown = false; cv.style.display = 'none'; } return; }
    if (!shown) { shown = true; cv.style.display = 'block'; }
    sy = clamp(sy, 0, Math.max(0, DH - VH));         // the canvas lies in the page, where the window is (so it scrolls with the page between frames)
    cv.style.transform = 'translate3d(0,' + sy + 'px,0)';
    var i, o = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, x, y, back = (1 - part) * STEP;   // (part: how far the time is between the last two steps)
    for (i = 0; i < n; i++) {
      var a = age[i], s = a < 0.1 ? 0.4 + 6 * a : a > LIFE - 1 ? Math.max(0, LIFE - a) : 1;
      x = lx[i] + (px[i] - lx[i]) * part; y = ly[i] + (py[i] - ly[i]) * part - sy;
      verts[o] = x; verts[o + 1] = y; verts[o + 2] = 1; verts[o + 3] = s; verts[o + 4] = vx[i]; verts[o + 5] = vy[i]; verts[o + 6] = foam[i]; o += FPV;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    for (i = 0; i < ns; i++) {
      x = sx[i] - svx[i] * back; y = sy_[i] - svy[i] * back - sy;
      verts[o] = x; verts[o + 1] = y; verts[o + 2] = ssz[i]; verts[o + 3] = Math.min(1, (slife[i] - sage[i]) / 0.18) * 1.5; verts[o + 4] = svx[i] * 0.5; verts[o + 5] = svy[i] * 0.5; verts[o + 6] = 0.35; o += FPV;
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
    gl.bindBuffer(gl.ARRAY_BUFFER, vbuf); gl.bufferData(gl.ARRAY_BUFFER, verts.subarray(0, o), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(L1.aP); gl.vertexAttribPointer(L1.aP, 4, gl.FLOAT, false, FPV * 4, 0);
    gl.enableVertexAttribArray(L1.aV); gl.vertexAttribPointer(L1.aV, 3, gl.FLOAT, false, FPV * 4, 16);
    gl.uniform2f(L1.uView, W, VH); gl.uniform1f(L1.uSize, 2 * RS * kx); gl.uniform1f(L1.uMaxPt, maxPt);
    gl.drawArrays(gl.POINTS, 0, o / FPV);
    gl.disableVertexAttribArray(L1.aV);
    // 2 · the surface
    kx = cv.width / W; ky = cv.height / VH;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    gl.scissor(Math.floor(bx * kx), Math.floor((VH - by - bh) * ky), Math.ceil(bw * kx) + 1, Math.ceil(bh * ky) + 1);
    gl.useProgram(G2); gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, qbuf);
    gl.enableVertexAttribArray(L2.aQ); gl.vertexAttribPointer(L2.aQ, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ftex);
    var tn = Water.tints ? Water.tints() : { shallow: [0.55, 0.89, 0.94], deep: [0.1, 0.56, 0.8] };
    gl.uniform1i(L2.uF, 0); gl.uniform2f(L2.uPx, 1 / fw, 1 / fh);
    gl.uniform3f(L2.uShallow, tn.shallow[0], tn.shallow[1], tn.shallow[2]); gl.uniform3f(L2.uDeep, tn.deep[0], tn.deep[1], tn.deep[2]);
    gl.uniform1f(L2.uT, t); gl.uniform2f(L2.uView, W, VH); gl.uniform1f(L2.uScroll, sy); gl.uniform3f(L2.uTap, spoutX, mouthY - sy, sc);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  /* ── the clock: only while the cork is working loose, the pool is running out or water is still on the page ── */
  var raf = 0, last = 0, acc = 0, part = 1, clock = 0, ripT = 0, slow = 0;
  function begin() {                                 // the cork has been seen: it works loose
    if (state !== 'full' || !Water.ready || !spout || !makeCanvas()) return false;   // (Water.ready: the pool itself is being drawn)
    measure();
    state = 'loose'; tLoose = 0; weep = 0;
    cork.style.animationDuration = T_LOOSE + 's'; cork.classList.add('is-loose');
    wake();
    return true;
  }
  function advance(dt) {
    clock += dt;
    var sy = window.scrollY || 0;
    if (state === 'loose') {
      tLoose += dt;
      if (weep < 3 && tLoose > T_LOOSE * (0.3 + 0.22 * weep)) {   // it weeps a drop or two first
        var ws = weep % 2 ? 1 : -1; weep++;
        spray(spoutX + ws * 12 * sc, mouthY + 3, ws * (30 + rnd() * 50), 20 + rnd() * 40, 0.7, 0.36);
      }
      var ripe = tLoose >= T_LOOSE || (tLoose > 0.12 && due());
      if (ripe && !corkInView()) {                   // it goes only where it can be seen: a little late, or another time
        if (performance.now() - lastT > 800) { state = 'full'; cork.classList.remove('is-loose'); }
      } else if (ripe) { state = 'pour'; first = true; flow = 1; wetT = 0; tPour = 0; emitAcc = 0; freeCork(); pop(); spout.classList.add('is-open'); }
    } else if (state === 'pour') {
      tPour += dt;
      var u = first ? clamp(tPour / T_DRAIN, 0, 1) : 1;
      amt = 1 - (1 - u) * (1 - u);                   // (the level falls as the square of the time left: the head drives the flow)
      var lim = first ? T_RUN : T_SPLASH, want = tPour < lim || (tPour < lim + 2 && coming()), full = !want ? 0 : first ? lerp(1, STEADY, clamp((tPour - 1) / 1.4, 0, 1)) : STEADY;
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
      if (dripN >= DRIPS.length) state = 'empty';
    }
    if (n || ns || ck.on) {
      readBoxes();
      acc += dt; var steps = 0;
      hitX = hitY = hitA = 0;
      while (acc >= STEP && steps < 4) { step(STEP, sy); acc -= STEP; steps++; }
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
  var first = true, flow = 0, stirred = 0, met = false;
  function rides() { return MP.rider && MP.rider.state ? MP.rider.state() : null; }
  function coming() {
    if (met || performance.now() - stirred > 400 || speed > 2400) return false;
    var s = rides(); if (!s || !s.shown || s.tap == null) return false;
    var L = s.span - s.from, a = (s.p - s.tap) * L, b = (s.p - s.till) * L, lead = 40 + speed * 0.45;   // (px of scroll: past the tap, past where it leaves the water; and how far ahead the tap must open)
    return down ? a > -lead && b < 0 : b < lead && a > 0;
  }
  // the reader scrolls briskly and the pop is nearly there: the cork goes at once, so there is water for it
  function due() {
    var s = rides(); if (!s || s.tap == null || !down || speed < 60 || performance.now() - lastT > 120) return false;
    return (s.tap - s.p) * (s.span - s.from) / speed < 0.12;
  }
  function again() {
    if ((state !== 'empty' && state !== 'drip') || !coming() || !spout || dead) return;
    var y = mouthY - (window.scrollY || 0); if (y < -40 || y > VH + 40) return;
    state = 'pour'; first = false; tPour = 0; flow = 0.2; emitAcc = 0; wetT = 0; wake();
  }
  function busy() { return state === 'loose' || state === 'pour' || state === 'drip' || n > 0 || ns > 0 || ck.on; }
  function frame(ts) {
    raf = 0;
    var dt = last ? clamp((ts - last) / 1000, 0, 0.05) : 0.016; last = ts;
    try { advance(dt); } catch (e) { fail(); return; }
    if (busy()) raf = window.requestAnimationFrame(frame); else last = 0;
  }
  // something went wrong in a frame: the show ends cleanly (the pool as it would have ended, no water or cork left
  // hanging on the page) rather than freezing half-way
  function fail() {
    n = 0; ns = 0; ck.on = false; last = 0; dead = true;
    if (cork && cork.parentNode === doc.body) doc.body.removeChild(cork);
    if (cv) cv.style.display = 'none';
    shown = false;
    if (state !== 'full') { state = 'empty'; amt = 1; try { applyDrain(); if (MP.kick) MP.kick(); } catch (e) {} }
  }
  function wake() { if (!raf && !TUNE.manual && busy()) raf = window.requestAnimationFrame(frame); }
  // the first scroll down that brings the cork up to the window's edge works it loose, so the water is falling by the time the
  // pop comes by. Not while the page is racing past it (a link's smooth scroll, a fling), nor for someone passing it on the
  // way up, unless they stop there
  var seen = 0, lastY = 0, lastT = 0, speed = 0, down = false, linked = -1e9;
  doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href^="#"]')) linked = performance.now(); });
  function corkAt() { return mouthY + 26 * sc - (window.scrollY || 0); }   // (its foot, in the window)
  function corkInView() { var cy = corkAt(); return cy < VH - 36 && cy > 96; }
  function look(again) {
    seen = 0;
    if (state !== 'full' || !spout || !(corkInView() || (down && corkAt() > 96 && corkAt() < VH + 150))) return;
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
    state: function () { return { state: state, amt: +amt.toFixed(3), flow: +flow.toFixed(2), wet: +wetT.toFixed(2), particles: n, spray: ns, cork: ck.on, quality: quality, canvas: !!cv, dead: dead, spout: !!spout, x: spoutX, mouthY: mouthY, boxes: boxes.length }; },
    shore: function () { return { out: amt === 1, y: shoreY, reach: B.reach, hem: B.hem, w: W, two: wide.matches, pop: B.pop }; },   // (site/beach.js)
    pop: function () { if (state !== 'full') return false; if (!spout) ready(); return begin(); },
    reset: function () {                             // QA and demos: the pool full again, the cork back in
      state = 'full'; amt = 0; n = 0; ns = 0; ck.on = false; quality = 1; slow = 0;
      first = true; flow = 0; wetT = 0; met = false;
      if (spout && cork) { cork.classList.remove('is-free', 'is-loose'); cork.style.transform = ''; spout.insertBefore(cork, spout.querySelector('.spout__body')); spout.classList.remove('is-open'); }
      applyDrain(); draw(window.scrollY || 0, clock); if (MP.kick) MP.kick();
    },
    tick: function (dt) { advance(dt == null ? 1 / 60 : dt); }
  };
})();
