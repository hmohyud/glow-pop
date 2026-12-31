/* ═══════════════════════════════════════════════════════════════════════════
   Model Pops — the pop that rides the page (rider.js)
   Classic script, loaded after app.js (works from file:// and over http). Its styles: site/rider.css.

   ONE POP, ONE MOVE. As the hero scrolls away, its own 3D candy (no second WebGL context) leaves the pool, passes under
   the pool's spout, through the falling water (the tap: [data-tap] in index.html, placed by cards.css), and lands in the
   stop: the centre of the club emblem ([data-dock], placed by rider.css), which becomes a stamp around it. Scroll back and
   it glides home the same way.
   · It is tied to the scroll, the way the archived Sweet Riot page did it: how far along it is depends only on how
     far you have scrolled (from the top, until the emblem sits in the middle of the view), eased at both ends, so
     it leaves the pool moving with the page and settles into the emblem moving with the page. Nothing chases
     anything: stop scrolling and it stops, scroll back and it goes back.
   · It lives on the page, not on the window: its place is worked out in page coordinates, so the browser itself
     scrolls it with everything else and it cannot drift out of step. Only its progress is softened a touch (SOFT,
     a few hundredths of a second), which takes the steps out of a mouse wheel.
   · Leaving the pool is seamless: the same bob and the same water shadow as the hero's, both easing away as it
     goes; over the page it has a soft shadow down-right (the one sun, upper left) instead.
   · It can be touched all the way (a tap for a bite, a drag to turn it): its own shape takes the pointer, not the large
     box it is drawn in, so the words and buttons beside it stay free. Over the pool the water ripples under the
     pointer, as in the hero. The pool's hint fades as it leaves.
   · The water comes on a clock (site/spill.js), the pop with the scroll: it is never held up on its way. The falling water
     pushes it (MP.rider.push): it dips and sways on a small spring.
   · On one column (phones, tablets) the hero's words lie between the pool and the stop: there the pop sets off as it leaves
     the view at the top, and comes down behind the words (rider.css).
   · The product is the product: this file only moves it, sways it and scales it (uniformly, never above its own size).
   · No stop (another product, no 3D, the shelved seasons on one column) or reduced motion: nothing happens, the
     pop stays in the pool and the emblem keeps its words.
   · Cost: it plugs into app.js's one frame loop (window.__modelpops.plugRider) and asks for frames only while its
     progress is catching up. At rest, anywhere, it rides with the page for free.
   QA: ?rs=<ms> sets SOFT (0 = rigid, 80 = the default, 200 = very soft).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var MP = window.__modelpops, doc = document, html = doc.documentElement;
  if (!MP || typeof MP.plugRider !== 'function' || !MP.hero) return;
  var heroSec = doc.querySelector('.hero'), heroFig = doc.querySelector('.hero__candy'), heroFloat = doc.getElementById('heroFloat'), mount = doc.getElementById('heroCandy');
  var stopEl = doc.querySelector('[data-dock]'), tapEl = doc.querySelector('[data-tap]');
  if (!heroSec || !heroFig || !heroFloat || !mount || !stopEl) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // no travel
  var mid = window.matchMedia('(min-width: 700px)'), wide = window.matchMedia('(min-width: 1024px)');   // the layout, as the styles have it

  var HERO = MP.hero;                                   // { state, cast } (app.js module 6)
  var emblem = stopEl.parentNode;
  var takes = (stopEl.getAttribute('data-for') || '').split(/\s+/).filter(Boolean);
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  var softQ = parseFloat(new URLSearchParams(location.search).get('rs'));
  var SOFT = isFinite(softQ) ? clamp(softQ, 0, 400) : 80;   // ms: how softly its progress follows the scroll

  // the sheet it rides in (it scrolls with the page), and its box (the hero's mount goes in there, then is scaled)
  var layer = doc.createElement('div'), box = doc.createElement('div');
  layer.className = 'rider'; layer.setAttribute('aria-hidden', 'true');
  box.className = 'rider__box';
  var host = doc.getElementById('main') || doc.body;     // (inside the page's main column, so words can be laid above it: rider.css)
  layer.appendChild(box); host.appendChild(layer);
  // (the box is outside .hero: over the pool, hand its pointer moves and presses to it, so the water still ripples under the pop)
  ['pointermove', 'pointerdown'].forEach(function (type) { box.addEventListener(type, function (e) { if (overPool) heroSec.dispatchEvent(new PointerEvent(type, { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType, bubbles: false })); }, { passive: true }); });

  // what takes the pointer: two unseen pieces that follow the drawn ball and stick (drawn(), below). A press on them is
  // handed to the canvas, which then keeps the pointer until it is let go
  var ball = doc.createElement('i'), stick = doc.createElement('i');
  ball.className = 'rider__hit rider__hit--ball'; stick.className = 'rider__hit';
  [stick, ball].forEach(function (el) {
    box.appendChild(el);
    el.addEventListener('mousedown', function (e) { e.preventDefault(); });   // (or Safari marks the page's words as it is dragged)
    el.addEventListener('pointerdown', function (e) {
      var cv = mount.querySelector('canvas');
      if (cv) cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary, button: e.button, buttons: e.buttons }));
    });
  });

  var api = null;                  // the hero's candy, once it is ready (window.__modelpops.heroCandy)
  var on = false, wasOn = false;   // is the stop there to glide to?
  var away = false;                // is the mount out of the pool, in the sheet?
  var u = 0, us = 0;               // how far the scroll says it is (0 pool, 1 stop), and how far it is
  var sy = 0, vh = 0, MW = 0, MH = 0, home = null, stop = null, poolEdge = 0, s0 = 0, s1 = 1;
  var dirty = true, frames = 0, measuredAt = -99, arrive = -1, held = false, sh = null;
  var X = 0, Y = 0, K = 1, LIFT = 0;   // what shows: its footprint's centre (page px), scale, lift
  var overPool = false;            // out of the hero, but still wholly over its water
  var va = null, vb = null, fitAt = -1e9, hand = '';   // (drawn)
  var leaveV = -1;                 // --leave on the hero (0 in the pool, 1 once it has set off): its hint fades
  var HG = 0, opV = '';            // the hero's drop-in, if it is still landing when the pop sets off (carried over)
  var printing = false;
  var marginV = '';                // the section's scroll margin, as last set

  function chosen() { return html.getAttribute('data-product') || 'strawberry-pop'; }
  // where the candy shows inside its mount (mount px, scale 1), in the unit app.js's heroZones() uses
  function foot() {
    var m = Math.min(MH / 6.48, MW / 3.67), kind = api ? api.product.kind : 'lollipop';
    return kind === 'capsule' ? { cx: MW / 2 + 0.05 * m, cy: MH / 2 + 0.12 * m, w: 4.3 * m, h: 2.6 * m }
      : { cx: MW / 2, cy: MH / 2, w: 3.4 * m, h: 5.75 * m };
  }

  var secEl = stopEl.closest('section'), headEl = secEl ? secEl.querySelector('.eyebrow') : null, navEl = doc.getElementById('nav');
  function pageTop(n) { var y = 0, o; while (n) { y += n.offsetTop; o = n.offsetParent; if (o) y += o.clientTop; n = o; } return y; }
  function pageLeft(n) { var x = 0, o; while (n) { x += n.offsetLeft; o = n.offsetParent; if (o) x += o.clientLeft; n = o; } return x; }

  // ── its way: where the middle of its footprint is, and its scale, at a few places along the scroll ({ s, x, y, k }).
  // Between them it runs on smoothly (at(), below); at both ends it is at rest on the page: it leaves with the page and
  // lands with the page. ──
  // Under the tap it does not only cross the water: it comes round the spout (D), slips in beneath its mouth (C) and goes down
  // along the fall for a stretch (to E), drifting a little across it, then swings over to the stop. Down the fall it moves a third
  // as fast as the page is scrolled: any faster, and a brisk reader's pop would run away from the falling water, never touched.
  var way = [], tapAt = -1, hostTop = 0;    // tapAt: which place is C (E is the next)
  function plan() {
    var f = foot(), m = Math.min(MH / 6.48, MW / 3.67), up = 1.47 * m, R = 1.27 * m, one = !wide.matches;   // (the ball: how far above the footprint's middle, its radius)
    var A = { x: home.x + f.cx, y: home.y + f.cy, k: 1 }, B = { x: stop.x + stop.w / 2, y: stop.y + stop.h / 2, k: Math.min(1, stop.w / f.w, stop.h / f.h) };   // (never above its own size: the canvas would blur)
    way = [A, B]; tapAt = -1;
    if (tapEl && tapEl.offsetParent !== null) {
      var sc = mid.matches ? 1 : 0.84, tx = pageLeft(tapEl), ty = pageTop(tapEl) + 44 * sc;    // the spout's mouth (spill.js draws it at this size)
      if (one) {                    // from above, it has to come round the spout: past its left side, then under it
        s0 = Math.max(0, home.y + f.cy - up - navH() - R * 0.4);
        s1 = Math.max(s0 + vh * 0.7, Math.min(s1, pageTop(emblem.closest('figure') || emblem) + (emblem.closest('figure') || emblem).offsetHeight + 30 - vh));
      }
      var kc = lerp(1, B.k, 0.62), ke = lerp(1, B.k, 0.8), yc = ty + R * kc + 44 * sc;         // (yc: where the middle of its ball is as it comes in)
      var C = { x: tx + 0.3 * R * kc, k: kc, s: lerp(s0, s1, one ? 0.58 : 0.42) }, E = { x: tx - 0.3 * R * ke, k: ke, s: lerp(s0, s1, one ? 0.77 : 0.68) };
      C.y = yc + up * kc; E.y = Math.min(yc + 0.35 * (E.s - C.s) + up * ke, lerp(C.y, B.y, 0.9));
      var kq = lerp(1, B.k, one ? 0.55 : 0.45), off = 38 * sc + R * kq, D = { y: ty - 4 + up * kq, k: kq, s: lerp(s0, C.s, 0.74) };   // (round the spout: past its left side on one column, its right side on two)
      D.x = one ? Math.min(tx - off, lerp(A.x, tx, 0.6)) : Math.max(tx + off, lerp(A.x, tx, 0.74));
      way = [A, D, C, E, B]; tapAt = 2;
    }
    A.s = s0; B.s = s1;
    for (var i = 0; i < way.length; i++) {           // how fast it is going at each place
      var P = way[i], a = way[i - 1], b = way[i + 1], d = a && b ? b.s - a.s : 1;
      P.vx = a && b ? (b.x - a.x) / d : 0; P.vy = a && b ? (b.y - a.y) / d : 0; P.vk = a && b ? (b.k - a.k) / d : 0;
    }
    if (tapAt > 0) {                                 // (along the water it neither swings wide nor rushes)
      var q = 1.2 * (E.x - C.x) / (E.s - C.s), w = 1.3 * (E.y - C.y) / (E.s - C.s);
      C.vx = E.vx = q; C.vy = Math.min(C.vy, w); E.vy = Math.min(E.vy, w);
    }
  }
  function navH() { return navEl ? navEl.offsetHeight : 0; }
  function part(i) { return tapAt < 0 ? 1 : (way[tapAt + (i || 0)].s - s0) / (s1 - s0); }     // how far along the tap is (1: where it leaves the water)
  var pt = { x: 0, y: 0, k: 1, last: 0 };
  function at(p) {
    var s = lerp(s0, s1, p), i = 0; while (i < way.length - 2 && s > way[i + 1].s) i++;
    var P = way[i], Q = way[i + 1], d = Q.s - P.s, t = clamp((s - P.s) / d, 0, 1), t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * d, c = 3 * t2 - 2 * t3, e = (t3 - t2) * d;
    pt.x = a * P.x + b * P.vx + c * Q.x + e * Q.vx; pt.y = a * P.y + b * P.vy + c * Q.y + e * Q.vy; pt.k = a * P.k + b * P.vk + c * Q.k + e * Q.vk;
    pt.last = i === way.length - 2 ? t : 0;          // (how far along its last stretch, into the stop)
    return pt;
  }

  // ── read phase (app.js's loop, after its own reads) ──
  function measure() {
    var fr = heroFig.getBoundingClientRect(), hr = heroSec.getBoundingClientRect();
    home = { x: fr.left, y: fr.top + sy, w: fr.width, h: fr.height };
    poolEdge = hr.bottom + sy - 24;                      // where the water ends (the coping lies along the hero's foot)
    var w = heroFloat.offsetWidth, h = heroFloat.offsetHeight;
    if (w && h && (w !== MW || h !== MH)) {
      MW = w; MH = h;
      if (away) { box.style.width = MW + 'px'; box.style.height = MH + 'px'; }
    }
    on = (!takes.length || takes.indexOf(chosen()) >= 0) && stopEl.offsetParent !== null && MW > 0;
    if (on) {   // (its place in the layout, not where it is drawn: the postcard is still sliding into view as the pop sets off)
      var x = 0, y = 0, n = stopEl, o;
      while (n) { x += n.offsetLeft; y += n.offsetTop; o = n.offsetParent; if (o) { x += o.clientLeft; y += o.clientTop; } n = o; }
      stop = stopEl.offsetWidth && stopEl.offsetHeight ? { x: x, y: y, w: stopEl.offsetWidth, h: stopEl.offsetHeight } : null; on = !!stop;
    }
    // the stretch of scrolling the move is spread over: it sets off as the pop's own middle passes a line a little
    // below the middle of the view (at once, on most screens) and has landed when the emblem's middle is just above it
    if (on) {
      s0 = Math.max(0, home.y + foot().cy - vh * 0.56);
      var pad = parseFloat(getComputedStyle(html).scrollPaddingTop) || 0;
      var nh = navH(), ringH = emblem.offsetHeight, ringTop = pageTop(emblem);
      s1 = Math.max(s0 + vh * 0.45, Math.min(stop.y + stop.h / 2 - vh * 0.46, headEl ? pageTop(headEl) - pad : 1e9, ringH + 32 <= vh - nh ? ringTop - nh - 16 : 1e9));
      hostTop = host === doc.body ? 0 : pageTop(host); layer.style.top = -hostTop + 'px';
      plan();
      var sm = Math.round(pageTop(secEl || stopEl) - pad - s1 - 1) + 'px'; if (secEl && sm !== marginV) { marginV = sm; secEl.style.scrollMarginTop = sm; }   // (a link to the section finds the pop landed)
    } else if (secEl && marginV !== '') { marginV = ''; secEl.style.scrollMarginTop = ''; }
  }
  function read(st) {
    if (printing) return;
    if (!api) { api = MP.heroCandy || null; if (!api) return; dirty = true; }
    sy = st.sy; vh = window.innerHeight; frames++;
    if (dirty || frames - measuredAt >= 40) { measure(); dirty = false; measuredAt = frames; }
    u = on ? clamp((sy - s0) / (s1 - s0), 0, 1) : 0;
    if (on && !wasOn) {             // (a page opened part-way down, or the stop just appeared: it is simply there, and so is the stamp)
      us = u;
    }
    wasOn = on;
  }

  // ── the water pushes it: what falls on it makes it dip and sway ──
  var jig = { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, on: false };
  function push(x, y, a) { if (!away) return; jig.vx += x; jig.vy += y; jig.va += a; jig.on = true; if (MP.kick) MP.kick(); }
  function sway(dt) {
    if (!jig.on) return;
    for (var h = Math.min(dt, 0.05), st = Math.max(1, Math.ceil(h / 0.009)), i = 0; i < st; i++) {
      var q = h / st;
      jig.vx += (-190 * jig.x - 6.5 * jig.vx) * q; jig.vy += (-190 * jig.y - 6.5 * jig.vy) * q; jig.va += (-150 * jig.a - 5 * jig.va) * q;
      jig.x += jig.vx * q; jig.y += jig.vy * q; jig.a += jig.va * q;
    }
    if (Math.abs(jig.x) + Math.abs(jig.y) < 0.05 && Math.abs(jig.vx) + Math.abs(jig.vy) < 1 && Math.abs(jig.a) + Math.abs(jig.va) * 0.1 < 0.0006) { jig.x = jig.y = jig.a = jig.vx = jig.vy = jig.va = 0; jig.on = false; }
  }

  // ── moves ──
  function leave() {                // out of the pool, into the sheet
    away = true; HERO.state.away = true;
    box.style.width = MW + 'px'; box.style.height = MH + 'px';
    box.insertBefore(mount, box.firstChild); box.classList.add('is-on');
    if (api) api.resume();
  }
  function goHome(keep) {           // back in the pool: the hero as it always is (keep: this frame's water shadow stays)
    away = false;
    if (mount.parentNode !== heroFloat) heroFloat.insertBefore(mount, heroFloat.firstChild);
    box.classList.remove('is-on'); overPool = false; shadeTo(0, 0);
    if (opV !== '') { opV = ''; box.style.opacity = ''; }
    HERO.state.away = false; HERO.state.sil = false;
    if (api) api.resume();
    if (!keep && MP.water && MP.water.shadow === sh) MP.water.shadow = null;
  }
  var poolHint = heroSec.querySelector('.hero__hint');   // the pool's hint (rider.css)
  function setLeave(v) {
    v = Math.round(v * 50) / 50; if (v === leaveV) return;
    leaveV = v; if (poolHint) poolHint.style.setProperty('--leave', v);   // (on it alone: set on the hero, all of it would be styled anew each time)
  }
  // the emblem turns into a stamp around the pop as it arrives (style.css reads --arrive, 0 to 1)
  function setArrive(v) {
    v = Math.round(v * 200) / 200; if (v === arrive) return;
    arrive = v; emblem.style.setProperty('--arrive', v); emblem.classList.toggle('is-arriving', v > 0 && v < 1);
  }
  // while it rests in the stop the stop is marked (.is-held): the archive pill (app.js) steps aside for it as for any picture
  function hold(v) {
    if (v === held) return;
    held = v; stopEl.classList.toggle('is-held', v);
    if (MP.archive && MP.archive.settle) MP.archive.settle();
  }

  // ── write phase (after the hero's, before the water renders) ──
  function write(st) {
    if (!api || printing) return;
    if (!on) { if (away) goHome(); us = 0; setArrive(0); setLeave(0); hold(false); return; }
    // its progress follows the scroll's, softened a touch (the same however fast the screen refreshes)
    var dt = clamp(st.dt || 16, 1, 100);
    if (us !== u) {
      us += (u - us) * (SOFT > 0 ? 1 - Math.exp(-dt / SOFT) : 1);
      if (Math.abs(u - us) < 0.0004) us = u;
    }
    sway(dt / 1000);
    var e = smooth(us), P = at(us);
    setArrive(tapAt < 0 ? clamp((e - 0.55) / 0.4, 0, 1) : clamp((P.last - 0.4) / 0.5, 0, 1));
    setLeave(clamp(e / 0.1, 0, 1));
    hold(us === 1);
    if (us === 0) {   // home: this frame's water shadow is cast first (the hero's own takes over on its next write)
      if (away) { if (MP.water) { LIFT = 0; HG = 0; poolShadow(home.x, home.y - sy, 1, Math.sin(st.t * 0.9) * 7, 1); } goHome(true); }
      return;
    }
    if (!away) leave();

    var f = foot();
    X = P.x + jig.x; Y = P.y + jig.y; K = P.k; LIFT = 0.5 * Math.sin(Math.PI * e);
    var dp = HERO.state.drop0 ? clamp((performance.now() - HERO.state.drop0) / 1250, 0, 1) : 1, hg = Math.pow(1 - dp, 3);   // the hero's drop-in (app.js heroWrite)
    var k0 = K * (1 + 0.06 * LIFT), kk = k0 * (1 + hg * 0.14); HG = hg;
    var bob = Math.sin(st.t * 0.9) * 7 * clamp(1 - e / 0.2, 0, 1);   // the pool's own gentle bob, easing away as it leaves the water
    var tx = X - f.cx * kk, ty = Y - f.cy * kk;
    var rx = f.cx * kk, ry = (f.cy - 0.2 * f.h) * kk, turn = jig.a ? ' translate(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px) rotate(' + jig.a.toFixed(4) + 'rad) translate(' + (-rx).toFixed(1) + 'px,' + (-ry).toFixed(1) + 'px)' : '';   // (it sways about its ball)
    box.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + (ty + bob - hg * 26).toFixed(1) + 'px,0)' + turn + ' scale(' + kk.toFixed(4) + ')';
    put.x = tx; put.y = ty + bob - hg * 26; put.k = kk; put.rx = rx; put.ry = ry; put.a = jig.a;
    var op = hg > 0 ? Math.min(1, (1 - hg) * 2.5).toFixed(3) : ''; if (op !== opV) { opV = op; box.style.opacity = op; }

    // its shadow: the water's while it is over the pool (the hero's own way), a soft one on the page after that
    var wet = clamp((poolEdge - (Y - 0.08 * f.h * kk)) / (0.4 * f.h * kk), 0, 1);
    // wholly over the water a bite's ripple starts under the ball; past the pool's edge a bite sends none
    overPool = wet === 1;
    HERO.state.head = overPool && HERO.cast.lensN ? [tx + HERO.cast.lens[0] * MW * kk, ty - sy + bob + HERO.cast.lens[1] * MH * kk] : null;
    shadeTo(api.film ? 0 : Math.round((1 - wet) * 20) / 20, Math.round(LIFT * 20) / 20);   // (the recorded pop brings its own: site/film.js)
    HERO.state.sil = wet > 0;
    if (api.water) api.water(wet);   // (it mirrors the pool only while it is over it)
    if (MP.water) { if (wet > 0) poolShadow(X - f.cx * k0, Y - f.cy * k0 - sy, k0, bob, wet); else if (MP.water.shadow === sh) MP.water.shadow = null; }
  }
  // ── its shadow on the page: its own outline, right after it has been drawn, laid down twice in a small canvas behind it, close
  // and soft, then further off and softer (dry: how much of it, 0 over the pool; l: how high it floats). Thirty times a second
  // while it moves, eight while it only turns in the stamp. (As filters over its whole box the same two kept a tablet's card busy
  // without end: every one of its frames had to be blurred twice.) ──
  var shade = null, sg = null, SH = { dry: 0, l: 0, at: -1e9, ver: -1, w: 0, h: 0 }, SK = 0.4;   // (SK: its dots to a px of the mount)
  function shadeTo(dry, l) {
    if (dry === SH.dry && l === SH.l) return;
    if (!dry !== !SH.dry) { if (!shade) { shade = doc.createElement('canvas'); shade.className = 'rider__shade'; sg = shade.getContext('2d'); box.insertBefore(shade, box.firstChild); } shade.style.display = dry ? '' : 'none'; if (!dry) SH.w = 0; }
    SH.dry = dry; SH.l = l; SH.at = -1e9;
  }
  function shadeOf(a, t, outline) {
    if (!SH.dry || !sg || !MW) return;
    var on = a.interaction.active, still = us === u && !jig.on && !on.shards && !on.regrowing && !on.omega && !a.interaction.dragging;
    if (t - SH.at < (still ? 120 : 30)) return;
    var src = outline(a), ver = HERO.cast.ver; if (!src) return;           // (small: site/app.js)
    if (SH.at > 0 && SH.ver === ver) return;         // (neither it nor how it lies has changed)
    SH.at = t; SH.ver = ver;
    var f = foot(), H = f.h, x0 = f.cx - 0.48 * H, y0 = f.cy - 0.62 * H, w = Math.ceil(1.16 * H * SK), h = Math.ceil(1.54 * H * SK);
    if (SH.w !== w || SH.h !== h || shade.width !== w) {
      SH.w = w; SH.h = h; shade.width = w; shade.height = h;
      shade.style.cssText = 'left:' + x0.toFixed(1) + 'px;top:' + y0.toFixed(1) + 'px;width:' + (w / SK) + 'px;height:' + (h / SK) + 'px';
    } else sg.clearRect(0, 0, w, h);
    var r = src.height / MH, L = Math.max(0, x0), T = Math.max(0, y0), R = Math.min(MW, x0 + w / SK), B = Math.min(MH, y0 + h / SK), l = SH.l, off = 4 * w;
    var lay = function (d, blur, alpha) {            // (the outline itself is drawn far off to the side: only its shadow falls into the picture; blur: how far the blur reaches, a canvas counts twice that)
      sg.shadowColor = 'rgba(74,13,46,' + (alpha * SH.dry).toFixed(3) + ')'; sg.shadowBlur = 2 * blur * H * SK; sg.shadowOffsetX = off + 0.61 * d * H * SK; sg.shadowOffsetY = 0.79 * d * H * SK;
      sg.drawImage(src, L * src.width / MW, T * r, (R - L) * src.width / MW, (B - T) * r, (L - x0) * SK - off, (T - y0) * SK, (R - L) * SK, (B - T) * SK);
    };
    lay(0.085 + 0.16 * l, 0.05 + 0.08 * l, 0.17 * (1 - 0.4 * l)); lay(0.026 + 0.1 * l, 0.011 + 0.05 * l, 0.36 * (1 - 0.6 * l));
  }
  // ── its shape for the pointer (app.js calls this after every frame the pop has drawn) ──
  // It leans as it turns, so ball and stick both swing to and fro: some ten times a second (at every frame while there is water
  // about, for site/spill.js) their places are read from the model itself, as it was just drawn. (mount px; each piece is 100 px square about its own middle: no layout, only a transform)
  var pose = { on: 0, x: 0, y: 0, r: 0, o: 0, dx: 0, dy: 0, dz: 0, w: 0, spin: 0, at: -1e9 }, put = { x: 0, y: 0, k: 1, rx: 0, ry: 0, a: 0 }, bod = { x: 0, y: 0, r: 0, o: 0, dx: 0, dy: 0, dz: 0, w: 0, spin: 0, live: false, at: 0 };   // (pose: in the mount, as last read from the model; put: how the mount lies on the page)
  // where its ball and its stick are, as they are drawn now (page px): the ball's middle, its radius and its rim's; from there to
  // the stick's foot (dz: towards the reader); half the stick's width; how far it is turned about its stick (spin, rad); live: read
  // this very moment (at: when). What the falling water meets (site/spill.js)
  function body() {
    if (!away || !MW) return null;
    var m = Math.min(MH / 6.48, MW / 3.67), p = pose, k = put.k, c = Math.cos(put.a), s = Math.sin(put.a);
    if (pose.on !== MW) { p = rest; rest.x = MW / 2; rest.y = MH / 2 - 1.47 * m; rest.r = 1.27 * m; rest.o = 1.36 * m; rest.dx = m; rest.dy = 4 * m; rest.dz = -1.1 * m; rest.w = 0.153 * m; }   // (the recorded pop, or one not drawn yet: about so)
    var x = p.x * k - put.rx, y = p.y * k - put.ry;
    bod.x = put.x + put.rx + x * c - y * s; bod.y = put.y + put.ry + x * s + y * c; bod.r = p.r * k; bod.o = p.o * k; bod.w = p.w * k;
    bod.dx = (p.dx * c - p.dy * s) * k; bod.dy = (p.dx * s + p.dy * c) * k; bod.dz = p.dz * k; bod.spin = pose.spin; bod.at = pose.at; bod.live = performance.now() - pose.at < 50;
    return bod;
  }
  var rest = { x: 0, y: 0, r: 0, o: 0, dx: 0, dy: 0, dz: 0, w: 0 };
  function drawn(a, outline) {
    if (!away) return;
    var c = a.renderer.domElement.style.cursor; if (c !== hand) { hand = c; box.style.cursor = c; }   // (grab, grabbing)
    var t = performance.now(), fit = t - fitAt >= 90; shadeOf(a, t, outline); if (!fit && !(MP.spill && MP.spill.busy && MP.spill.busy())) return;
    if (fit) fitAt = t;
    var lean = a.root.children[0], spin = lean && lean.children[0], model = spin && spin.children[0], ud = model ? model.userData : {};
    if (!ud.candy || !ud.stick) { ball.style.transform = stick.style.transform = ''; return; }
    if (!va) { va = new a.THREE.Vector3(); vb = new a.THREE.Vector3(); }
    var g = ud.candy.geometry.userData, S = ud.stick.geometry, cam = a.camera;
    if (!S.boundingBox) S.computeBoundingBox();
    ud.candy.localToWorld(va.set(0, 0, 0)); ud.candy.getWorldScale(vb);
    var far = cam.position.distanceTo(va), k = vb.y * MH / (2 * Math.tan(cam.fov * Math.PI / 360) * far);   // px to a unit of the model
    va.project(cam); ud.stick.localToWorld(vb.set(0, S.boundingBox.min.y, 0)); far -= cam.position.distanceTo(vb); vb.project(cam);
    var x = (va.x + 1) / 2 * MW, y = (1 - va.y) / 2 * MH, dx = (vb.x + 1) / 2 * MW - x, dy = (1 - vb.y) / 2 * MH - y;
    pose.on = MW; pose.x = x; pose.y = y; pose.r = g.radius * k || (g.outerRadius || 0) * k; pose.o = (g.outerRadius || g.radius) * k; pose.dx = dx; pose.dy = dy; pose.dz = far * k; pose.w = S.boundingBox.max.x * k; pose.spin = spin.rotation.y; pose.at = t;
    if (!fit) return;
    ball.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + (((g.outerRadius || g.radius) * k + 4) / 50).toFixed(3) + ')';
    stick.style.transform = 'translate(' + (x + dx / 2).toFixed(1) + 'px,' + (y + dy / 2).toFixed(1) + 'px) rotate(' + Math.atan2(dy, dx).toFixed(3) + 'rad) scale(' + ((Math.hypot(dx, dy) + 8) / 100).toFixed(3) + ',' + ((S.boundingBox.max.x * k + 5) / 50).toFixed(3) + ')';
  }
  // the water's shadow of the pop: the same as the hero's (app.js heroWrite), from where it floats now (window px)
  function poolShadow(vx, vy, kk, bob, wet) {
    var C = HERO.cast;
    if (!C || !C.n) { if (MP.water.shadow === sh) MP.water.shadow = null; return; }
    if (!sh) sh = { box: [0, 0, 1, 1], blur: 0, wide: 0, a: 0, clip: 1e5, lens: new Float32Array(12), leak: new Float32Array(12) };
    var SW = MW * kk, SH = MH * kk, fh = SH, hgt = LIFT + HG;
    var off = 1 + hgt * 0.9 + (bob + 7) / 80, soft = 1 + hgt * 1.1 + (bob + 7) / 110;
    var reach = C.kind === 'lollipop' ? 0.263 : 0.18;
    var ox = 0.61 * reach * fh * off, oy = 0.79 * reach * fh * off;
    sh.box[0] = vx + ox; sh.box[1] = vy + oy; sh.box[2] = SW; sh.box[3] = SH;
    sh.blur = fh * (0.012 + hgt * 0.07 + (bob + 7) / 4200);
    sh.wide = fh * (0.06 + hgt * 0.09);
    sh.a = 0.28 * wet * Math.min(1, (1 - HG) * 1.4);
    sh.clip = HERO.state.clip != null ? HERO.state.clip : 1e5;
    for (var i = 0; i < 3; i++) {
      var L = sh.lens, j = i * 4;
      if (i >= C.lensN) { L[j + 3] = 0; continue; }
      var R = 1.54 * C.lens[i * 3 + 2] * SH * soft;
      L[j] = vx + C.lens[i * 3] * SW + ox + 0.1 * R; L[j + 1] = vy + C.lens[i * 3 + 1] * SH + oy + 0.08 * R;
      L[j + 2] = Math.max(R, 1); L[j + 3] = C.kind === 'lollipop' ? 1 : 0;
    }
    for (i = 0; i < 3; i++) {
      var Q = sh.leak, q = i * 4;
      if (!C.leak || i >= C.leakN) { Q[q + 3] = 0; continue; }
      Q[q] = vx + C.leak[i * 3] * SW + ox; Q[q + 1] = vy + C.leak[i * 3 + 1] * SH + oy;
      Q[q + 2] = Math.max(C.leak[i * 3 + 2] * SH * (1 + hgt * 0.5), 1); Q[q + 3] = C.leakS * wet;
    }
    MP.water.shadow = sh;
  }
  function busy() { return !!api && on && (us !== u || jig.on); }   // frames are needed only while its progress catches up, or it sways

  // ── what moves things without a scroll: a resize, the main column changing height, the product, the fonts ──
  var kick = function () { dirty = true; if (MP.kick) MP.kick(); };
  window.addEventListener('resize', kick, { passive: true });
  window.addEventListener('load', kick);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(kick);
  if (window.ResizeObserver) { var main = doc.getElementById('main'); if (main) new ResizeObserver(kick).observe(main); }
  if (window.MutationObserver) new MutationObserver(kick).observe(html, { attributes: true, attributeFilter: ['data-product', 'data-season', 'class'] });

  window.addEventListener('beforeprint', function () { printing = true; if (away) goHome(); setArrive(0); setLeave(0); hold(false); wasOn = false; });
  window.addEventListener('afterprint', function () { printing = false; kick(); });

  var broken = false;
  function safe(fn) {
    return function (st, more) {
      if (broken) return false;
      try { return fn(st, more); } catch (e) {
        broken = true;
        try { goHome(); setArrive(0); } catch (e2) { /* nothing more to do */ }
        if (window.console) console.warn('[rider] stopped: ' + (e && e.message));
        return false;
      }
    };
  }
  var move = safe(write);
  MP.plugRider({ read: safe(read), write: function (st) { move(st); if (MP.spill && MP.spill.follow) MP.spill.follow(st.t * 1000); }, busy: safe(busy), drawn: safe(drawn) });   // (the water that clings to it is drawn once it has moved: site/spill.js)
  // QA: where it is, and the stop it knows
  MP.rider = {
    push: push, body: body,         // (site/spill.js)
    state: function () {
      return { at: !away ? 'hero' : us === 1 ? stopEl.getAttribute('data-dock') : 'between', flying: away && us < 1, glued: away && us === 1, shown: away, away: !!HERO.state.away,
        p: +u.toFixed(4), ps: +us.toFixed(4), sy: sy, soft: SOFT, k: +K.toFixed(3), lift: +LIFT.toFixed(3), x: Math.round(X), y: Math.round(Y), from: Math.round(s0), span: Math.round(s1), mount: [MW, MH],
        tap: tapAt < 0 ? null : +part().toFixed(4), till: tapAt < 0 ? null : +part(1).toFixed(4), way: way.map(function (P) { return [P.s, P.x, P.y, P.k].map(function (v) { return Math.round(v * 100) / 100; }); }) };
    },
    docks: function () {
      return [{ id: stopEl.getAttribute('data-dock'), on: on, takes: takes.join(' ') || 'all', r: stop ? [Math.round(stop.x), Math.round(stop.y), Math.round(stop.w), Math.round(stop.h)] : null }];
    }
  };
})();
