/* ═══════════════════════════════════════════════════════════════════════════
   Model Pops — the opening (opening.js, with site/opening.css)

   The page's head hangs the landing's awning closed (html.is-shut) before the first paint. This file rolls it up as soon
   as what is behind it is ready: the fonts, the pool's first frame, the 3D pop, and the screen running evenly again (a
   first visit's drawing programs are built meanwhile: site/warm.js). The little sun on the sign goes round until then. A
   reader who scrolls, taps or types is not kept waiting: it goes up at once. The pop drops in as the hem passes it
   ('mp:open', app.js).
   ?open=hold keeps it closed (to look at it), ?open=1 plays it whatever the visit, ?open=0 goes without.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var html = document.documentElement;
  if (!html.classList.contains('is-shut') || !window.MP_OPEN) return;
  var LONGEST = 2600;                  // ms from here: with or without the pool and the pop, up it goes
  var t0 = performance.now(), last = 0, even = 0, evenSince = 0, up = false, step = 0, seen = 0, more = true;

  function ready() {
    var MP = window.__modelpops, c = html.classList;
    return step === 2 && (!document.fonts || document.fonts.status === 'loaded') && (c.contains('has-water') || c.contains('no-water')) && (c.contains('no-3d') || !!(MP && MP.heroCandy));
  }
  function open() {
    if (up) return;
    up = true; window.MP_OPEN();          // (in the page's head, so the awning goes up even if this file never comes)
    ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach(function (k) { window.removeEventListener(k, now); });
  }
  function now() { if (step === 2) open(); }
  // Once the cloth is on the screen (.is-seen, app.js): first the samples (site/warm.js), a batch at a time with a picture or
  // two in between, so the little sun on the sign goes on; then what hangs behind the cloth, which finds its programs made
  function paint() {
    if (step === 2 || !html.classList.contains('is-seen') || (step && ++seen < 3)) return;
    seen = 0; step = 1;
    if (more && window.MP_WARM) { more = window.MP_WARM(); return; }
    step = 2; html.classList.add('is-behind');
  }
  ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach(function (k) { window.addEventListener(k, now, { passive: true }); });

  function look(t) {
    if (up) return;
    paint();
    if (last && t - last < 40 && ready()) { if (!even++) evenSince = t; } else even = 0;
    last = t;
    if ((even > 5 && t - evenSince > 70) || performance.now() - t0 > LONGEST) open(); else requestAnimationFrame(look);
  }
  requestAnimationFrame(look);
  setTimeout(open, LONGEST + 400);     // (a window in the background draws no frames)
})();
