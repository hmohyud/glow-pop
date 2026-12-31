/* ═══════════════════════════════════════════════════════════════════════════
   Model Pops — what lies and lives on the beach at the pool's far end (beach.js)
   Classic script, loaded after assets/beach/things.js and before spill.js (works from file:// and over http). Its styles:
   site/beach.css.

   Under the hero's awning the pool ends in a small beach, deep in the page's left corner and thinning out to the right, with
   little waves running up it (drawn by the water engine in app.js; site/spill.js says where it lies). It lies under water until
   the cork goes and the pool runs out: then the water draws back over it.
   · What lies on it is what waves leave: a few shells, half in the sand, and bits of shell and pebbles strewn along the line
     the water last reached; thick in one place, thin in the next, nothing opposite anything. It is part of the water's own
     picture (Water.things): the water uncovers it as it goes, and the waves run over it.
   · A small crab lives there. Once the sand is dry it comes out from under the awning, sidles about in short runs, stops,
     waves its claw now and then, and scuttles off when a pointer comes close.
   · Pictures: site/assets/beach/ (drawn for this place, seen from straight above as the pool is, under its one sun, upper
     left). The crab is one strip of 14 frames: 0-9 a step, 10 at rest, 11-13 the wave of its claw.
   · Cost: one small box moved by a transform, and only while it can be seen.
   · No water, no beach (reduced motion, no WebGL, ?spill=0, the shelved seasons): then none of this is made.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var MP = window.__modelpops, doc = document, html = doc.documentElement, hero = doc.getElementById('top'), T = window.MP_THINGS;
  if (!MP || !hero || !MP.water) return;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ── the sand, as site/spill.js has laid it ── */
  var S = null, sc = 1, len = 0;
  function depth(x) { return S.y(x) - S.reach * 0.9 - S.hem; }        // (of dry sand, from the awning's hem down)
  // a place on it: `up` px up the beach from the line the waves reach (less than nothing: where they wash)
  function spot(x, up) { var s = (S.y(x + 4) - S.y(x - 4)) / 8, n = Math.sqrt(1 + s * s), r = S.reach * 0.9 + up; return [x + s / n * r, S.y(x) - r / n]; }

  /* ── what the waves have left ── */
  // [what, how far along the sand 0..1, px up the beach from the waves' line, how large]
  var WIDE = [['fan', 0.232, -5, 1], ['moon', 0.292, 9, 0.9], ['fanb', 0.075, 6, 0.82], ['auger', 0.60, -7, 0.94], ['fanc', 0.655, 8, 0.72]];
  var SLIM = [['fan', 0.27, -3, 0.92], ['moon', 0.50, 7, 0.72], ['fanb', 0.09, 24, 0.7]];
  var pic = null;
  function rng(a) { return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function strew() {
    if (!pic || !S || len < 40) return;
    var two = S.two, R = rng(two ? 11 : 5), g1 = function () { return (R() + R() + R() - 1.5) / 0.75; }, L = [], i;
    // along the line, in drifts: most of it near the large shell, a little by the far one, a few strays
    var near = two ? [[0.25, 0.055, 9], [0.63, 0.05, 6], [0.44, 0.06, 3]] : [[0.30, 0.10, 7], [0.62, 0.08, 3]], n = 0;
    near.forEach(function (d) { for (i = 0; i < d[2]; i++) L.push([(n++ % 3 === 2 ? 'stone' + (n % 5) : 'bit' + (n * 5 % 8)), d[0] + d[1] * g1(), 1 + 7 * g1(), 0.42 + 0.5 * R() * R()]); });
    for (i = 0; i < (two ? 6 : 3); i++) L.push([(i % 2 ? 'stone' + i % 5 : 'bit' + (i * 3 % 8)), 0.03 + 0.9 * R(), 4 + 22 * R(), 0.36 + 0.3 * R()]);
    L = L.concat(two ? WIDE : SLIM);
    var K = Math.min(2, Math.max(1, window.devicePixelRatio || 1)), w = Math.ceil(len + 60), top = S.hem - 24, h = Math.ceil(Math.max(S.y(0), S.y(len * 0.3), S.y(len * 0.5)) + 40 - top);
    var c = doc.createElement('canvas'); c.width = Math.round(w * K); c.height = Math.round(h * K); var g = c.getContext('2d'); if (!g) return;
    g.imageSmoothingQuality = 'high';
    L.forEach(function (o) {
      var a = T.at[o[0]], p = spot(o[1] * len, o[2] * sc), k = o[3] * sc * K / 2; if (!a) return;
      g.drawImage(pic, a[0], a[1], a[2], a[3], p[0] * K + a[4] * k, (p[1] - top) * K + a[5] * k, a[2] * k, a[3] * k);
    });
    MP.water.things(c, [0, top, w, h]); if (MP.kick) MP.kick();
  }
  if (T && MP.water.things) { var im = new Image(); im.onload = function () { pic = im; strew(); }; im.src = T.src; }

  /* ── the crab ── */
  var root = null, crab = null, strip = null, FW = 56, seen = true, out = false, called = false, up = false, x0 = 0, x1 = 0;
  function el(tag, cls) { var e = doc.createElement(tag); e.className = cls; return e; }
  function make() {
    root = el('div', 'strand'); root.setAttribute('aria-hidden', 'true');
    crab = el('div', 'strand__crab'); var win = el('div', 'strand__box'); strip = el('img', ''); strip.alt = ''; strip.decoding = 'async'; win.appendChild(strip); crab.appendChild(win); root.appendChild(crab);
    var pool = hero.querySelector('.water'); hero.insertBefore(root, pool ? pool.nextSibling : hero.firstChild);   // (over the water: it lies in the pool, site/app.js)
    if (window.IntersectionObserver) new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; wake(); }).observe(root);
    hero.addEventListener('pointermove', near, { passive: true }); hero.addEventListener('pointerdown', near, { passive: true });
  }
  function place() {
    S = MP.spill && MP.spill.shore ? MP.spill.shore() : null; if (!S) return;
    len = 0; while (len < S.w * 0.92 && depth(len) > 12) len += 8;
    sc = clamp(depth(len * 0.25) / 70, 0.72, 1);
    // its beat: where there is dry sand enough above the line of shells
    var need = 34 * sc; x0 = Math.max(len * (S.two ? 0.33 : 0.08), 26 * sc); x1 = Math.min(len * (S.two ? 0.82 : 0.62), S.pop - 32 * sc);   // (and clear of the pop, where that lies beside it)
    while (x1 - x0 > 60 && depth(x1) < need) x1 -= 6;
    while (x1 - x0 > 60 && depth(x0) < need) x0 += 6;
    if (crab) crab.style.setProperty('--k', sc * 0.88);
    strew();
  }
  function lane(x) { return S.hem + clamp(depth(x) * 0.44, 15 * sc, 62); }
  var c = { x: 0, y: 0, to: 0, v: 0, ph: 0, up: 0, mode: 'in', t: 0, f: 10, last: '' }, WAVE = [11, 12, 13, 12, 13, 12, 13, 12, 11];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function rest(a, b) { c.mode = 'rest'; c.t = rnd(a, b); c.f = 10; }
  function walk(to, v) { c.mode = 'walk'; c.to = clamp(to, x0, x1); c.v = v; }
  function next() {
    if (c.runs > 0) { c.runs--; walk(c.x + c.dir * rnd(18, 54) * sc, rnd(64, 120) * sc); return; }      // (a run is made of short dashes)
    if (Math.random() < 0.34 && c.did !== 'wave') { c.did = 'wave'; c.mode = 'wave'; c.t = 0; return; }
    c.did = 'walk'; c.dir = c.x - x0 > (x1 - x0) * rnd(0.3, 0.7) ? -1 : 1; c.runs = 1 + Math.floor(Math.random() * 3); next();
  }
  function near(e) {                                   // a pointer comes close: off it goes, away from it
    if (!out || !S || c.mode === 'in') return;
    var r = hero.getBoundingClientRect(), dx = c.x - (e.clientX - r.left), dy = c.y - (e.clientY - r.top);
    if (dx * dx + dy * dy > 70 * 70 || (c.mode === 'walk' && c.v > 180)) return;
    var right = dx >= 0; if (right && x1 - c.x < 40 * sc) right = false; else if (!right && c.x - x0 < 40 * sc) right = true;
    c.runs = 0; walk(right ? Math.min(x1, c.x + rnd(90, 190) * sc) : Math.max(x0, c.x - rnd(90, 190) * sc), 240 * sc); wake();
  }
  function tick(dt) {
    if (c.mode === 'rest') { c.t -= dt; if (c.t <= 0) next(); }
    else if (c.mode === 'wave') { c.t += dt; var i = Math.floor(c.t / 0.12); if (i >= WAVE.length) rest(0.8, 2.2); else c.f = WAVE[i]; }
    else {
      var d = c.to - c.x, st = c.v * dt;
      if (Math.abs(d) <= st) { c.x = c.to; if (c.mode === 'in') { c.runs = 0; c.did = 'walk'; rest(0.7, 1.1); } else if (c.runs > 0) rest(0.08, 0.4); else rest(c.v > 200 ? 1.4 : 0.9, 3.6); }
      else { c.x += d > 0 ? st : -st; c.ph += (d > 0 ? st : -st) / (17 * sc); c.f = Math.floor((((c.ph % 1) + 1) % 1) * 10); }
    }
    if (c.mode === 'in') c.up = clamp(1 - Math.abs(c.to - c.x) / c.way, 0, 1); else c.up = 1;
    c.y = lerp(S.hem - 26 * sc, lane(c.x), c.up);
    var tr = 'translate(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px)'; if (tr !== c.last) { c.last = tr; crab.style.transform = tr; }
    if (c.f !== c.shown) { c.shown = c.f; strip.style.transform = 'translateX(' + (-c.f * FW) + 'px)'; }
  }
  var raf = 0, was = 0;
  function frame(ts) { raf = 0; var dt = was ? clamp((ts - was) / 1000, 0, 0.05) : 0.016; was = ts; tick(dt); if (out && seen && !doc.hidden) raf = requestAnimationFrame(frame); else was = 0; }
  function wake() { if (!raf && out && seen && !doc.hidden) raf = requestAnimationFrame(frame); }
  doc.addEventListener('visibilitychange', wake);

  // it comes when there is a beach (the water has drawn back), out from under the awning
  function come() {
    up = true;
    if (called || !S || !S.out || x1 - x0 < 30) return; called = true;   // (no sand or no room yet: it is asked again when the sand is laid)
    strip.onload = function () { setTimeout(function () { out = true; c.mode = 'in'; c.way = Math.min(64 * sc, (x1 - x0) * 0.5); c.to = lerp(x0, x1, 0.62); c.x = c.to + c.way; c.v = 58 * sc; crab.classList.add('is-in'); wake(); }, 900); };
    strip.src = 'site/assets/beach/crab.webp';
  }
  function landed() { if (!window.MP_OPENED && (html.classList.contains('is-shut') || html.classList.contains('is-opening'))) window.addEventListener('mp:open', come, { once: true }); else come(); }

  MP.beach = {
    // the sand has been measured, or measured again (site/spill.js): everything takes its place on it
    lay: function () {
      var first = !root; if (first) make();
      place(); if (out && S) { c.x = clamp(c.x, x0, x1); wake(); } else if (up) come();
      if (first) { if (doc.readyState === 'complete') landed(); else window.addEventListener('load', landed); }
    },
    state: function () { return { out: out, x: Math.round(c.x), y: Math.round(c.y), mode: c.mode, frame: c.f, range: [Math.round(x0), Math.round(x1)], sand: Math.round(len), scale: +sc.toFixed(2), drawn: !!pic }; }
  };
})();
