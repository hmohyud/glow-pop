/* ═══════════════════════════════════════════════════════════════════════════
   Model Pops — made ready before it is needed (warm.js)

   The first time a browser draws a kind of paint (a gradient on a rounded box, a striped pattern in a curved shape, a
   photograph with its warm filter …) it has to build a small graphics program for it. Chrome on Windows and Mac builds
   it at that very moment, and the whole page stands still until it is done: a first visit had some fifteen such stops on
   the way down the page. The programs are kept afterwards, so a second visit has none.
   So one small sample of each kind this page uses is drawn once, while the landing is still behind its closed awning
   (site/opening.js asks for them). What is drawn together is built side by side, so it takes a few tenths of a second
   instead of two and a half; and it is done in three goes, not one, or the little sun on the awning's sign would stand
   still all that time. Without the awning (a link to a section further down, reduced motion) a go at a time is done in
   quiet moments after loading. The samples lie on strips 110 px high at one per cent opacity, taken away afterwards; a
   browser that has had them once is left alone.
   Nothing depends on it: if it does nothing, the page is as it was. To measure it: _qa/s8/lag/pipes.mjs, needless.py
   (samples the page has no use for), scroll.mjs and turn.mjs.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var html = document.documentElement, KEY = 'mp-warm', MARK = '2 ' + navigator.userAgent;   // (the number goes up with every new sample)
  if (!window.chrome || !window.matchMedia || !matchMedia('(min-width: 768px) and (pointer: fine)').matches) return;   // (phones and other browsers draw another way)
  function known() { try { return localStorage.getItem(KEY) === MARK; } catch (e) { return false; } }

  var PHOTO = 'data:image/webp;base64,UklGRlQAAABXRUJQVlA4IEgAAABwAwCdASogACAAPrVSo02nJKMiKAgA4BaJQBdmWqiEA8hBXwAA/uKmz3ooPv1EbvGvEYlZc1OWpvb++KnyCUREJul2awmAAAA=';
  var CLEAR = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAFklEQVR42mP8//+/DQMewMRAAAwPBQBVUwNJWtaCxQAAAABJRU5ErkJggg==';
  var FILM = 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMtbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAAPoAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAnx0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAAPoAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAEAAAAAwAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAD6AAAIAAABAAAAAAH0bWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAwAAAAEABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABn21pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAV9zdGJsAAAAs3N0c2QAAAAAAAAAAQAAAKNhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAEAAMABIAAAASAAAAAAAAAABDExhdmMgbGlieDI2NAAAAAAAAAAAAAAAAAAAAAAAAAAAGP//AAAAOWF2Y0MBZAAK/+EAG2dkAAqscgREemoCGgKAAAADAIAAAAwHiRLCMAEAB2joQ4OSyLD9+PgAAAAAFGJ0cnQAAAAAAAAKAAAAAAAAAAAYc3R0cwAAAAAAAAABAAAAAwAABAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAAChjdHRzAAAAAAAAAAMAAAABAAAIAAAAAAEAAAwAAAAAAQAABAAAAAAcc3RzYwAAAAAAAAABAAAAAQAAAAMAAAABAAAAIHN0c3oAAAAAAAAAAAAAAAMAAAAuAAAAFwAAAAsAAAAUc3RjbwAAAAAAAAABAAADXQAAAD11ZHRhAAAANW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAACGlsc3QAAAAIZnJlZQAAAFhtZGF0AAAAKmWIgQAf/xPEwSt5sRQ3rjCI994TJ/WODCOSItP+tLA+yOUMQwHCqSSrgQAAABNBmghNj//EAiEkep+e0TNgJYLgAAAABwGeECc/mIE=';   // (three pictures of 64 by 48)
  // n colours (a: see-through; m: mixed in another colour space, as color-mix() does)
  function g(n, a, m) {
    for (var o = [], i = 0; i < n; i++) o.push(m ? 'color(srgb ' + (0.9 - i * 0.05).toFixed(2) + ' .4 ' + (0.3 + i * 0.05).toFixed(2) + (a ? ' / .8' : '') + ')' : 'rgba(' + (240 - i * 9) + ',' + (90 + i * 9) + ',120,' + (a ? 0.8 : 1) + ')');
    return o.join(',');
  }
  function sheet(inner, i, n) {
    var d = document.createElement('div');
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:fixed;left:0;top:' + i * 112 + 'px;width:' + n * 152 + 'px;height:110px;overflow:hidden;opacity:.01;pointer-events:none;z-index:9999;contain:strict;will-change:transform,opacity';
    d.innerHTML = inner; document.body.appendChild(d); return d;
  }
  function boxes(list) {
    return list.map(function (css, i) { return '<i style="position:absolute;width:12px;height:12px;left:' + (i % 9) * 16 + 'px;top:' + Math.floor(i / 9) * 16 + 'px;' + css + '"></i>'; }).join('');
  }
  var R = 'border-radius:4px;', O = 'border-radius:50%;', F = 'opacity:.9;', lin = function (n, a, m) { return 'background:linear-gradient(' + g(n, a, m) + ');'; }, rad = function (n, a, m) { return 'background:radial-gradient(' + g(n, a, m) + ');'; }, con = function (n, a, m) { return 'background:conic-gradient(' + g(n, a, m) + ');'; };

  var photo = 'background:url(' + PHOTO + ');', shift = 'transform:translate(.4px,.3px);', tint = 'filter:saturate(1.04) contrast(1.03) sepia(.07) brightness(1.02);';
  function grain() { var sand = document.querySelector('.beach__sand'); return 'background:' + (sand ? getComputedStyle(sand, '::after').backgroundImage : 'none') + ';'; }   // (the sand's own)
  function at(x, y, css, inner) { return '<i style="position:absolute;width:12px;height:12px;left:' + x + 'px;top:' + y + 'px;' + css + '">' + (inner || '') + '</i>'; }
  // ── the samples ──
  var PORTIONS = [
    // plain boxes: pictures
    function () { var sandy = grain(); return boxes([R + photo, photo, photo + shift, R + F + 'background:url(' + CLEAR + ');', photo + 'mix-blend-mode:soft-light;', sandy, sandy + shift, sandy + 'mix-blend-mode:multiply;opacity:.32;', photo + tint]) +
      at(0, 66, R + 'overflow:hidden;', at(0, 0, photo + tint)) + at(16, 66, R + 'overflow:hidden;', at(0, 0, sandy)) +
      at(80, 66, R + 'overflow:hidden;', '<img src="' + CLEAR + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;' + tint + '">') +
      '<img src="' + CLEAR + '" alt="" style="position:absolute;left:128.4px;top:66.3px;width:12px;height:12px;opacity:.8">'; },
    // shades of colour, on rounded boxes and on plain ones
    function () { return boxes([R + lin(3, 1), R + lin(3), O + rad(3), O + rad(7), O + con(4)]); },
    function () { return boxes([O + rad(5, 0, 1), R + 'overflow:hidden;box-shadow:inset 0 0 0 1px rgba(74,13,46,.2),0 10px 18px -8px rgba(74,13,46,.4);' + lin(3)]); },
    function () { return boxes([F + lin(3), rad(7, 1), rad(3, 1), lin(6), lin(3), con(4, 1)]); },
    // shadows and soft edges
    // (the first: the awning's three shadows on the water, on a thing that is larger than the sheet, as the awning is)
    function () { return at(-60, -60, 'width:900px;height:400px;filter:drop-shadow(0 0 .55px rgba(74,13,46,.55)) drop-shadow(4px 7px 4px rgba(3,44,74,.2)) drop-shadow(12px 21px 15px rgba(3,44,74,.2));', at(0, 0, 'width:100%;height:30%;background:#f39;') + at(0, 130, 'width:100%;height:20px;background:#fff;')) + boxes([R + 'box-shadow:0 2px 6px rgba(0,0,0,.3);', 'background:#f39;transform:rotate(3deg);', 'background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.3);', 'background:#f39;filter:blur(.6px);opacity:.9;']) +
      at(40, 72, 'filter:drop-shadow(0 26px 30px rgba(74,13,46,.2)) drop-shadow(0 2px 2px rgba(74,13,46,.08));', at(0, 0, photo + '-webkit-mask:radial-gradient(2.5px at 50% 50%,#000 96%,#0000);mask:radial-gradient(2.5px at 50% 50%,#000 96%,#0000);')) +
      // (a pill's wide, soft one)
      at(70, 24, 'width:46px;height:14px;border-radius:99px;background:#fff;box-shadow:0 0 0 1px rgba(74,13,46,.1),0 12px 26px -8px rgba(74,13,46,.45);') + at(70, 44, 'width:46px;height:14px;border-radius:99px;overflow:hidden;', at(4, 2, 'width:30px;height:9px;border-radius:99px;background:#c06;box-shadow:0 6px 14px rgba(200,0,110,.4);')) +
      at(96, 66, 'text-shadow:0 1px 2px rgba(0,0,0,.4);color:#c06;font:12px serif;', 'g') + at(112, 66, 'text-shadow:0 2px 10px rgba(0,0,0,.4);color:#c06;font:12px serif;', 'g') +
      at(0, 90, 'left:.4px;top:90.3px;width:12.5px;height:.5px;background:#c06;') + at(20, 90, 'background:#c06;transform:translate(.4px,.3px) scale(.97);') +
      // (the gliding pop's own shadow, site/rider.js, at each softness it passes through: worked out live, since the pop is a layer of its own)
      [1, 2, 3, 4, 6, 9, 14, 24].map(function (n, i) { return at(40 + i * 13, 92, 'width:9px;height:9px;filter:drop-shadow(1px 1px ' + n + 'px rgba(74,13,46,.3));', '<b style="position:absolute;inset:0;background:#c06;border-radius:3px;will-change:transform"></b>'); }).join(''); },
    // drawn shapes (whatever lies on a sheet with a curve is drawn another way, with programs of its own): the curves and
    // patterns of the cabanas' canvas …
    function () { return svg(['wm4', 'wm8', 'wmN', 'wmp', 'wmq'].map(function (f, i) { return '<path d="' + bulge(i * 15, 0) + '" fill="url(#' + f + ')"/><path d="' + hollow(i * 15, 18) + '" fill="url(#' + f + ')"/>'; }).join('') +
      '<path d="' + bulge(75, 18) + '" fill="url(#wmp)" opacity=".6"/><path d="' + hollow(90, 18) + '" fill="url(#wmp)" opacity=".6"/>'); },
    function () { return svg('<path d="' + bulge(0, 0) + '" fill="#c06"/><rect y="36" width="12" height="12" rx="4" fill="url(#wmp)" opacity=".6"/><rect x="15" y="36" width="12" height="12" rx="4" fill="url(#wm4)"/><rect x="30" y="36" width="12" height="12" rx="4" fill="url(#wmR)"/><rect x="45" y="36" width="12" height="12" fill="url(#wmp)" opacity=".6"/><rect x="60" y="36" width="12" height="12" fill="url(#wmq)"/><path d="M75 40q6 8 12 0t12 0" fill="none" stroke="#f39" stroke-width="1.5"/>' +
      '<g clip-path="url(#wmc)"><path d="M60 64q6 8 12 0t12 0" fill="none" stroke="#f39" stroke-width="1.5"/><rect x="62" y="61" width="12" height="9" rx="3" fill="url(#wm4)"/><path d="M64 63l14 1l2 6l-16 1z" fill="rgba(60,26,36,.4)" filter="url(#wmb)"/></g><path d="M68 80l14 1l2 6l-16 1z" fill="rgba(60,26,36,.4)" filter="url(#wmb)"/><path d="M76 94l14 1l2 6l-16 1z" fill="rgba(60,26,36,.4)" filter="url(#wmd)"/><path d="M2 96c4-8 8 6 12-1s-2-6 6-3 4 9-3 8-9 3-15-4zM6 97a3 3 0 1 0 6 0a3 3 0 1 0-6 0" fill="#c06"/>') +
      at(15, 60, R + photo) + at(0, 78, grain()) + at(16, 78, R + 'overflow:hidden;', at(0, 0, grain())) + at(48, 78, grain() + 'mix-blend-mode:multiply;opacity:.32;'); },
    // … and one real cabana, very small
    cabana,
    // the sky in the big sunglasses: a photograph that slides behind a window cut to the lens (site/pieces.css says how)
    function () { var lens = '<b><i style="background-image:url(' + PHOTO + ')"></i></b>'; return at(0, 0, '--sw:120px;width:150px;height:110px;', '<span class="shades__sky">' + lens + lens + '</span>'); },
    // a film: whole, cut by its box, faded out at the foot (the ingredient cards' water), and with soft edges (the parasol, the beach bag)
    function () { var film = function (css) { return '<video src="' + FILM + '" muted autoplay playsinline style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:fill;' + (css || '') + '"></video>'; }, cut = 'object-fit:cover;object-position:20% 30%;', foot = '-webkit-mask:linear-gradient(#000,#0000);mask:linear-gradient(#000,#0000);overflow:hidden;width:60px;height:22px;';
      return at(0, 0, 'width:64px;height:48px;', film()) + at(70, 0, foot, film()) + at(70, 26, foot, film(cut)) + at(0, 52, 'width:60px;height:22px;overflow:hidden;', film(cut)) + at(70.4, 52.3, 'width:40px;height:30px;opacity:.9;', film()); }
  ];
  function svg(inner) {
    function stops(n, a) { for (var o = '', i = 0; i < n; i++) o += '<stop offset="' + (i / (n - 1)).toFixed(2) + '" stop-color="rgb(' + (240 - i * 9) + ',' + (90 + i * 9) + ',120)" stop-opacity="' + (a ? 0.5 : 1) + '"/>'; return o; }
    var id = 'w' + (++svgs), s = '<svg width="150" height="110" style="position:absolute;left:0;top:0"><defs><linearGradient id="wm4">' + stops(4, 1) + '</linearGradient><linearGradient id="wm8">' + stops(6, 1) + '</linearGradient><linearGradient id="wmN">' + stops(12, 1) + '</linearGradient><radialGradient id="wmR">' + stops(4) + '</radialGradient>' +
      '<pattern id="wmp" patternUnits="userSpaceOnUse" width="8" height="8"><image href="' + CLEAR + '" width="8" height="8"/></pattern><pattern id="wmq" patternUnits="userSpaceOnUse" width="8" height="8"><rect width="4" height="8" fill="#f39"/><rect x="4" width="4" height="8" fill="#fff"/></pattern><filter id="wmb" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.6"/></filter><filter id="wmd" x="-90%" y="-90%" width="280%" height="280%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="4"/></filter><clipPath id="wmc"><rect x="60" y="60" width="30" height="12" rx="4"/></clipPath></defs>' + inner + '</svg>';
    return s.replace(/(id="|url\(#)wm/g, '$1' + id);        // (each sheet's own names)
  }
  var svgs = 0;
  function bulge(x, y) { return 'M' + x + ' ' + (y + 2) + 'Q' + (x + 6) + ' ' + (y - 3) + ' ' + (x + 12) + ' ' + (y + 2) + 'L' + (x + 12) + ' ' + (y + 9) + 'Q' + (x + 6) + ' ' + (y + 15) + ' ' + x + ' ' + (y + 9) + 'Z'; }
  function hollow(x, y) { return 'M' + x + ' ' + y + 'Q' + (x + 6) + ' ' + (y + 7) + ' ' + (x + 12) + ' ' + y + 'L' + (x + 12) + ' ' + (y + 12) + 'Q' + (x + 6) + ' ' + (y + 5) + ' ' + x + ' ' + (y + 12) + 'Z'; }
  function cabana() {
    var out = '';
    Array.prototype.slice.call(document.querySelectorAll('.cabana'), 0, 1).forEach(function (c) {
      c.querySelectorAll('svg.cabana__svg').forEach(function (v, i) { var k = v.cloneNode(true); k.setAttribute('style', 'position:absolute;left:' + (100 + i * 3) + 'px;top:52px;width:44px;height:55px'); k.removeAttribute('class'); out += k.outerHTML; });
    });
    return out;
  }

  var BATCHES = window.MP_BATCHES || [[0, 4, 9], [1, 2, 3], [5, 6, 7, 8]], at_ = 0, sheets = [];   // (which of them go together; QA can set it)
  function portion() {                                   // the next go; true as long as there are more
    if (at_ >= BATCHES.length || known()) return false;
    try { var B = BATCHES[at_]; sheets.push(sheet(B.map(function (k, i) { return '<div style="position:absolute;left:' + i * 152 + 'px;top:0;width:150px;height:110px;' + (k < 0 ? 'opacity:.99;' : '') + '">' + PORTIONS[Math.abs(k)]() + '</div>'; }).join(''), at_, B.length)); } catch (e) { at_ = BATCHES.length; }
    if (++at_ < BATCHES.length) return true;
    setTimeout(function () { sheets.forEach(function (d) { d.remove(); }); sheets = []; try { localStorage.setItem(KEY, MARK); } catch (e) {} }, 1500);
    return false;
  }
  // or, on a first visit without it, when the page has loaded and nobody is scrolling: a go at each quiet moment
  function later() {
    if (at_ >= BATCHES.length || known()) return;
    var still = performance.now(), idle = window.requestIdleCallback || function (f) { return setTimeout(f, 200); };
    window.addEventListener('scroll', function () { still = performance.now(); }, { passive: true });
    (function wait() {
      if (document.readyState === 'complete' && performance.now() - still > 700 && !document.hidden) idle(function () { if (portion()) setTimeout(wait, 60); }, { timeout: 2000 }); else setTimeout(wait, 250);
    })();
  }
  window.MP_WARM = portion;                              // (behind the closed awning site/opening.js calls it: true while there is more)
  if (html.classList.contains('is-shut')) window.addEventListener('mp:open', later, { once: true }); else later();   // (what is left, should the awning have gone up early)
})();
