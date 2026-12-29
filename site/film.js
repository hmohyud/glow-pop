/* ═══════════════════════════════════════════════════════════════════════════
   Model Pops — the page without a graphics card (film.js)
   Fetched by app.js only where the browser would have to draw the 3D on the processor (or can't draw it at all): the live pool
   and pop come to a few frames a second there. This plays them instead, worked out beforehand by the same programs: the
   same water, the same pop in the same light.

   · The pool: a silent loop of 10 seconds that ends as it begins, laid in the hero under everything (its first picture is there
     at once). One for the wide layout, one for the single column.
   · The pops: each flavour swaying in the hero's own pose, 10 seconds, cut out by its still picture's outline, with its shadow
     on the water. It has the few functions of the 3D library's own that the page uses, so it lands, changes flavour and rides
     down the page (site/rider.js) like the live one. In the cabanas it is the still picture.
   · Reduced motion, saving data, or a browser that starts no films by itself: the still pictures. A page opened straight from
     a folder (file://) too, for the pops: browsers refuse it the outline their film is cut out by.
   ?gpu=0 shows the page this way anywhere; ?gpu=1 never does. Pictures and loops: site/assets/film/. Styles: style.css (.film, .popfilm).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var doc = document, DIR = 'site/assets/film/', still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
  // the pop's picture and its shadow's, in the unit the page measures the pop by (app.js heroWrite): left, top (from the middle of its box), width, height
  var POP = [-1.8103, -2.808, 2.88, 5.4583], SHADE = [-2.4883, -3.5897, 5.5543, 7.8171];

  function el(tag, cls) { var e = doc.createElement(tag); if (cls) e.className = cls; return e; }
  function picture(name) { var i = el('img'); i.alt = ''; i.decoding = 'async'; i.draggable = false; i.src = DIR + name + '.webp'; return i; }
  function up(img) { return img.decode ? img.decode() : new Promise(function (ok, no) { img.onload = ok; img.onerror = no; }); }
  // a loop that runs only while its box can be seen, and shows itself once it runs
  function loop(name, box) {
    var v = el('video'); v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.tabIndex = -1; v.src = DIR + name + '.mp4';
    v.addEventListener('playing', function () { v.classList.add('is-on'); }, { once: true });
    var seen = false, go = function () { if (seen && !doc.hidden) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); };
    var io = new IntersectionObserver(function (en) { seen = en[en.length - 1].isIntersecting; go(); }); io.observe(box);
    doc.addEventListener('visibilitychange', go);
    v.end = function () { io.disconnect(); doc.removeEventListener('visibilitychange', go); v.pause(); v.removeAttribute('src'); v.load(); v.remove(); };
    return v;
  }

  var laid = null;
  function pool(hero) {
    if (laid) return laid;
    var box = el('div', 'film'), one = window.matchMedia('(max-width: 1023.98px)'), run = null;
    box.setAttribute('aria-hidden', 'true');
    function lay() {
      var n = one.matches ? 'pool-tall' : 'pool', im = picture(n);
      if (run) run.end(); box.textContent = ''; box.appendChild(im);
      if (!still) box.appendChild(run = loop(n, box));
      return up(im);
    }
    hero.insertBefore(box, hero.firstChild);
    if (one.addEventListener) one.addEventListener('change', function () { lay().catch(function () {}); });
    return (laid = lay());
  }

  // which picture: by the colour asked for (pink, green, mango), whatever the look
  function flavour(p) { var h = String((p && p.color) || ''), c = [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) || 0; }); return c[1] > c[0] ? 'green' : c[1] > c[2] ? 'mango' : 'pink'; }
  function pop(mount, o) {
    var root = el('div', 'popfilm'); root.setAttribute('aria-hidden', 'true');
    var shade = o.wet ? el('div', 'popfilm__shade') : null, on = null, wet = -1;
    if (shade) { shade.appendChild(el('i')); shade.appendChild(el('i')); root.appendChild(shade); }
    function put(e, b, u) { e.style.left = b[0] * u + 'px'; e.style.top = b[1] * u + 'px'; e.style.width = b[2] * u + 'px'; e.style.height = b[3] * u + 'px'; }
    function fit() {
      var W = mount.clientWidth, H = mount.clientHeight, u = Math.min(H / 6.48, W / 3.67); if (!u) return;
      root.style.setProperty('--u', u + 'px'); [].forEach.call(root.querySelectorAll('.popfilm__one'), function (e) { put(e, POP, u); }); if (shade) put(shade, SHADE, u);
    }
    function show(p, quick) {
      var n = 'pop-' + flavour(p), was = on; api.product = p; if (was && was.n === n) return Promise.resolve();
      var one = el('div', 'popfilm__one'), im = picture(o.wet ? n : n + '-dry'), v = null; one.n = n; on = one;
      one.appendChild(im); root.appendChild(one); fit();
      if (o.wet && !still && location.protocol !== 'file:') {
        v = loop(n, mount); v.style.webkitMaskImage = v.style.maskImage = 'url(' + im.src + ')'; one.appendChild(v);
        v.addEventListener('playing', function () { im.style.visibility = 'hidden'; }, { once: true });      // (the two outlines would add up)
      }
      return up(im).then(function () {
        void one.offsetWidth; one.classList.add('is-in');
        if (was) { was.classList.remove('is-in'); setTimeout(function () { var w = was.querySelector('video'); if (w) w.end(); was.remove(); }, quick ? 60 : 700); }
      });
    }
    var api = {
      film: true, product: o.product,
      setProduct: function (p, q) { show(p, q && q.duration < 0.2).catch(function () {}); },
      // how much of the pool is behind it (site/rider.js): its shadow lies on the water, then closer under it, on the page
      water: function (w) { w = Math.round(w * 40) / 40; if (shade && w !== wet) { wet = w; shade.style.setProperty('--wet', w); } },
      pause: function () {}, resume: function () {}, prepare: function () {},
      // (it only stood in for the live pop, which is back: app.js standIn)
      end: function () { [].forEach.call(root.querySelectorAll('video'), function (v) { v.end(); }); if (ro) ro.disconnect(); root.remove(); }
    }, ro = window.ResizeObserver ? new ResizeObserver(fit) : null;
    mount.appendChild(root); if (ro) ro.observe(mount); else window.addEventListener('resize', fit);
    return Promise.all([show(o.product, true), (laid || Promise.resolve()).catch(function () {})]).then(function () { return api; });   // (not before the pool is there)
  }

  window.MPFilm = { pool: pool, pop: pop };
})();
