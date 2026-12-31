/* ═══════════════════════════════════════════════════════════════════════════
   Model Pops — the lifelike pop (pop-real.js), drawn by site/candy3d.js as its look 'real'
   Classic script, loaded before candy3d.js (works from file:// and over http). Needs only THREE, handed in.

   How it can look like a photograph and still be cheap. The pop was first rendered by following light through it (rays
   that enter the sugar, scatter and come out again: _qa/pophd). What is slow there, where the light goes inside the candy,
   was worked out once and is kept as a small 3D map (site/pop-light.js): soft light, shade in the creases, the glow low on
   the right, all baked in. What moves is done live, and is simple:
   · the body: each pixel looks a little way into the candy along its bent ray (STEPS samples), past streaks of milkier
     sugar, and adds up the baked light it meets. So the streaks lie at different depths and slide past each other as it turns
   · the shine: the mirrored ray is held against eight lamps (LAMPS: rectangles and discs, no picture of a room), so the
     highlights stay sharp at any size and stay put while the pop turns under them; the skin's fine relief breaks them up
   · the film: bright light runs to white, the glow in the sugar keeps its pink (develop)
   · the stick: white, its light baked too, with the pink the ball throws on it
   The streaks and the skin's relief are painted by the visitor's own graphics card when the pop is made (one pass each).
   No shadow map, no environment picture, no downloads but the baked light.

   Lengths: the ball's radius is 1.243, its centre the mesh's origin, the stick runs down -y (as in candy3d.js).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var smooth = function (a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ── the numbers of the approved render ── */
  var SHAPE = { rb: 1.243, ob: 0.975, ro: 1.332, hh: 0.2275, e: 0.056, f: 0.048, rs: 0.15, uneven: 0.8, flare: 0.13 };
  var EXT = 1.36;                          // half the side of the cube the baked light covers; half the height of the streaks' map
  // the lamps as the skin mirrors them: at, its half sides over their length squared, what it faces, light x its share on the film; soft < 1: a box with
  // that soft an edge, 1 and up: a round glow; fall: how its light falls off
  var LAMPS = [
    { at: [-4.75, 5.9, 5.5], w: 0.8, h: 0.8, e: [330, 324, 316], k: 1, soft: 1, fall: 0 },                          // the sun ...
    { at: [-4.0, 6.0, 5.2], w: 11.5, h: 6.0, e: [18, 18, 18], k: 1, soft: 0.09, fall: -1.25, roll: 14 },              // ... in a broad arch of sky
    { at: [-5.2, 2.6, -4.7], w: 2.4, h: 6.0, e: [11, 10.9, 10.8], k: 0.6, soft: 0.2, fall: -0.8 },                    // behind, left: the left rim
    { at: [4.4, 3.9, -4.9], w: 3.2, h: 3.6, e: [11, 10.8, 10.6], k: 0.46, soft: 0.2, fall: -0.8 },                    // behind, right: the shoulder
    { at: [6.4, 1.5, 2.8], w: 1.3, h: 2.6, e: [6, 6, 6.1], k: 0.12, soft: 0.2, fall: 0.3 },                           // a dim strip only the band sees
    { at: [4.7, -4.6, -2.4], w: 5, h: 5, e: [12, 9.4, 9.0], k: 0.108, soft: 1.2, fall: 0 },                           // low on the far side: the warm glow
    { at: [0, 0.6, -8.5], w: 15, h: 15, e: [1, 0.96, 0.97], k: 0.54, soft: 0.3, fall: 0.55 }                          // the ground the pop is seen against
  ];
  var cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  var unit = function (a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function lampNumbers() {                 // -> 4 x vec4 a lamp: centre + soft, u / |u|2 + fall, v / |v|2 + the length of u's, light + the length of v's
    var out = [];
    LAMPS.forEach(function (l) {
      var n = unit([-l.at[0], -l.at[1], -l.at[2]]), up = Math.abs(n[1]) > 0.97 ? [0, 0, 1] : [0, 1, 0], u = unit(cross(n, up)), v = cross(u, n);
      if (l.roll) { var c = Math.cos(l.roll * Math.PI / 180), s = Math.sin(l.roll * Math.PI / 180), u2 = u.map(function (x, i) { return x * c + v[i] * s; }); v = v.map(function (x, i) { return x * c - u[i] * s; }); u = u2; }
      if (v[1] < 0) v = v.map(function (x) { return -x; });
      var t = cross(u, v); if (t[0] * n[0] + t[1] * n[1] + t[2] * n[2] < 0) u = u.map(function (x) { return -x; });
      out.push([l.at[0], l.at[1], l.at[2], l.soft], u.map(function (x) { return x * 2 / l.w; }).concat(l.fall), v.map(function (x) { return x * 2 / l.h; }).concat(2 / l.w), l.e.map(function (x) { return x * l.k; }).concat(2 / l.h));
    });
    return out;
  }

  /* ── the same noise in JavaScript and on the card (integer hashing: the streaks lie where they lay in the render) ── */
  var H = new Float64Array(3);
  function h3(x, y, z) {
    var a = (Math.imul(x, 1664525) + 1013904223) >>> 0, b = (Math.imul(y, 1664525) + 1013904223) >>> 0, c = (Math.imul(z, 1664525) + 1013904223) >>> 0;
    a = (a + Math.imul(b, c)) >>> 0; b = (b + Math.imul(c, a)) >>> 0; c = (c + Math.imul(a, b)) >>> 0;
    a = (a ^ (a >>> 16)) >>> 0; b = (b ^ (b >>> 16)) >>> 0; c = (c ^ (c >>> 16)) >>> 0;
    a = (a + Math.imul(b, c)) >>> 0; b = (b + Math.imul(c, a)) >>> 0; c = (c + Math.imul(a, b)) >>> 0;
    H[0] = a * 2.3283064e-10; H[1] = b * 2.3283064e-10; H[2] = c * 2.3283064e-10;
  }
  function noise(x, y, z) {
    var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, s = 0;
    var q = function (f) { return f * f * f * (f * (f * 6 - 15) + 10); }, ux = q(fx), uy = q(fy), uz = q(fz);
    for (var k = 0; k < 8; k++) {
      var ox = k & 1, oy = (k >> 1) & 1, oz = (k >> 2) & 1; h3(ix + ox, iy + oy, iz + oz);
      s += (ox ? ux : 1 - ux) * (oy ? uy : 1 - uy) * (oz ? uz : 1 - uz) * ((H[0] * 2 - 1) * (fx - ox) + (H[1] * 2 - 1) * (fy - oy) + (H[2] * 2 - 1) * (fz - oz));
    }
    return s * 1.35;
  }

  /* ── the shape: a slightly flattened ball in a broad moulded band, a little uneven all round ── */
  // the profile's signed distance at (r from the axis, y). u: this side's unevenness [outer radius x, half height +, shift +, fillet x]
  function sdf(S, r, y, u) {
    var ro = S.ro * (u ? u[0] : 1), hh = S.hh + (u ? u[1] : 0), y2 = y - (u ? u[2] : 0), k = S.f * (1 + 0.9 * smooth(0.12, -0.22, y)) * (u ? u[3] : 1);
    var a = (Math.sqrt(r * r + (y / S.ob) * (y / S.ob)) - S.rb) * S.ob;
    var qx = Math.abs(r - ro * 0.5) - ro * 0.5 + S.e, qy = Math.abs(y2) - hh + S.e, mx = qx > 0 ? qx : 0, my = qy > 0 ? qy : 0;
    var b = Math.sqrt(mx * mx + my * my) + Math.min(Math.max(qx, qy), 0) - S.e, ka = k - a > 0 ? k - a : 0, kb = k - b > 0 ? k - b : 0;
    var d = Math.max(k, Math.min(a, b)) - Math.sqrt(ka * ka + kb * kb); if (y > -0.95) return d;
    var f = S.flare * (u ? u[4] : 1.35), c = r - S.rs + 0.003, kd = f - d > 0 ? f - d : 0, kc = f - c > 0 ? f - c : 0;   // (where the stick goes in the candy climbs a little way down it)
    return Math.max(f, Math.min(d, c)) - Math.sqrt(kd * kd + kc * kc);
  }
  function slope(S, r, y, u) { var h = 1e-5, gx = sdf(S, r + h, y, u) - sdf(S, r - h, y, u), gy = sdf(S, r, y + h, u) - sdf(S, r, y - h, u), l = Math.hypot(gx, gy) || 1; return [gx / l, gy / l]; }
  function onto(S, r, y, u, n) { for (var k = 0; k < (n || 10); k++) { var d = sdf(S, r, y, u); if (Math.abs(d) < 1e-9) break; var g = slope(S, r, y, u); r -= d * g[0]; y -= d * g[1]; } return [r, y]; }
  // the profile from where the candy meets the stick to the upper pole: finer steps where it turns. Rows: [r, y, nr, ny, v]
  function profile(S) {
    var DS = 0.03, MIN = 0.002, TURN = 15 * Math.PI / 180, top = S.rb * S.ob, i, fl = S.flare * 1.35, lo = -top - fl, hi = -top + 0.02;
    var gap = function (y) { return (Math.sqrt((S.rs - 0.003) * (S.rs - 0.003) + (y / S.ob) * (y / S.ob)) - S.rb) * S.ob - fl; };   // (> 0: below the flare)
    for (i = 0; i < 40; i++) { var mid = (lo + hi) / 2; if (gap(mid) > 0) lo = mid; else hi = mid; }
    var p = [S.rs - 0.003, hi], n = [1, 0], pts = [[p[0], p[1], 1, 0, 0]], s = 0, ds = 0.008;
    for (var guard = 0; guard < 2000; guard++) {
      if (p[1] > 0.6 && p[0] < 1.6 * DS) {                                       // the last bit, straight onto the pole
        if (p[0] > 0.8 * DS) { var m = onto(S, p[0] / 2, p[1] + 0.001), nm = slope(S, m[0], m[1]); s += Math.hypot(m[0] - p[0], m[1] - p[1]); pts.push([m[0], m[1], nm[0], nm[1], s]); p = m; }
        s += Math.hypot(p[0], top - p[1]); pts.push([0, top, 0, 1, s]); break;
      }
      var q, nq;
      for (var t = 0; ; t++) {
        q = onto(S, p[0] - n[1] * ds, p[1] + n[0] * ds); nq = slope(S, q[0], q[1]);
        var turn = Math.acos(clamp(n[0] * nq[0] + n[1] * nq[1], -1, 1)); if (turn <= TURN || ds <= MIN || t > 40) break;
        ds = Math.max(MIN, ds * Math.max(0.25, 0.85 * TURN / turn));
      }
      s += Math.hypot(q[0] - p[0], q[1] - p[1]); pts.push([q[0], q[1], nq[0], nq[1], s]); p = q; n = nq; ds = Math.min(q[1] < -1.18 ? 0.014 : DS, ds * 1.6);
    }
    for (i = 0; i < pts.length; i++) pts[i][4] /= s;
    return pts;
  }
  function lathe(seg, rows, fn, skipPoles) {
    var cols = seg + 1, N = cols * rows.length, pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3), uv = new Float32Array(N * 2), idx = [];
    for (var j = 0; j < cols; j++) {
      var phi = (j % seg) / seg * Math.PI * 2, c = Math.cos(phi), s = Math.sin(phi);
      for (var k = 0; k < rows.length; k++) {
        var q = fn ? fn(rows[k], k, j % seg) : rows[k], i = k * cols + j;
        pos[i * 3] = q[0] * c; pos[i * 3 + 1] = q[1]; pos[i * 3 + 2] = q[0] * s;
        var t = q[5] || 0;                         // (how far the normal leans along the turn)
        var nx = q[2] * c - t * s, ny = q[3], nz = q[2] * s + t * c, l = Math.hypot(nx, ny, nz) || 1;
        nrm[i * 3] = nx / l; nrm[i * 3 + 1] = ny / l; nrm[i * 3 + 2] = nz / l;
        uv[i * 2] = j / seg; uv[i * 2 + 1] = rows[k][4];
      }
    }
    for (var a = 0; a < rows.length - 1; a++) for (var b = 0; b < seg; b++) {
      var A = a * cols + b, B = A + cols;
      if (!(skipPoles && rows[a][0] === 0)) idx.push(A, B, A + 1);
      if (!(skipPoles && rows[a + 1][0] === 0)) idx.push(B, B + 1, A + 1);
    }
    return { position: pos, normal: nrm, uv: uv, index: new Uint32Array(idx), cols: cols, rows: rows.length };
  }
  // A leaner way over the same corners: every third one round the axis, and of the rows only those the outline and its shine need: a
  // row is left out while the straight line past it runs within OFF of it and its normal within BENT of the one it would be given.
  // (A sphere of 58,000 triangles, each smaller than a dot or two, costs a card twice what its picture does.)
  function lean(a, rows, at) {
    var OFF = 0.00124, BENT = Math.cos(3 * Math.PI / 180), ROUND = 3, cols = a.cols, n = rows.length, keep = [0], out = [], k, j;
    var side = function (r, s) { return at[r] ? at[r][s] : rows[r]; };
    function fits(p, q) {
      for (var s = 0; s < cols - 1; s += 24) {
        var A = side(p, s), B = side(q, s), dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1e-9;
        for (var m = p + 1; m < q; m++) {
          var M = side(m, s), x = M[0] - A[0], y = M[1] - A[1], t = (x * dx + y * dy) / (l * l), nx = A[2] + (B[2] - A[2]) * t, ny = A[3] + (B[3] - A[3]) * t;
          if (Math.abs(x * dy - y * dx) / l > OFF || (nx * M[2] + ny * M[3]) < BENT * (Math.hypot(nx, ny) || 1)) return false;
        }
      }
      return true;
    }
    for (k = 0; k < n - 1; k = j) { j = k + 1; while (j + 1 < n && fits(k, j + 1)) j++; keep.push(j); }
    for (k = 0; k < keep.length - 1; k++) for (j = 0; j < cols - 1; j += ROUND) {
      var P = keep[k] * cols + j, Q = keep[k + 1] * cols + j;
      if (rows[keep[k]][0] !== 0) out.push(P, Q, P + ROUND);
      if (rows[keep[k + 1]][0] !== 0) out.push(Q, Q + ROUND, P + ROUND);
    }
    return out;
  }
  var made = null;
  // { head, stick, profile, dims }: made once a page. The head's index holds both ways over it: all of it first (head.fine: how many), the lean one after (head.lean)
  function arrays() {
    if (made) return made;
    var S = SHAPE, rows = profile(S), SEG = 192, sides = [], j, k;
    for (j = 0; j < SEG; j++) {                                                  // how the band varies on each side (as the render has it)
      var phi = j / SEG * Math.PI * 2, ax = Math.cos(phi), az = Math.sin(phi), w1 = noise(ax * 1.7, az * 1.7, 3.1), w2 = noise(ax * 4.3, az * 4.3, 9.7), w3 = noise(ax * 1.1, az * 1.1, 27.4);
      sides.push([1 + 0.0045 * w1 * S.uneven + 0.003 * w2 * S.uneven / S.ro, (0.012 * w1 + 0.007 * w2) * S.uneven, 0.006 * w2 * S.uneven, 1 + 0.45 * w1 * S.uneven, clamp(1 + 0.55 * w3, 0.65, 1.35)]);
    }
    var near = rows.map(function (q) { return Math.abs(q[1]) < S.hh + 0.16 || q[1] < -0.95; }), at = rows.map(function (q, r) {
      return near[r] ? sides.map(function (u) { var o = onto(S, q[0], q[1], u, 4), n = slope(S, o[0], o[1], u); return [o[0], o[1], n[0], n[1], q[4], 0]; }) : null;
    });
    for (k = 0; k < rows.length; k++) if (at[k]) for (j = 0; j < SEG; j++) {       // the normals follow the unevenness round the band
      var P = at[k][j], a = at[k][(j + SEG - 1) % SEG], b = at[k][(j + 1) % SEG];
      P[5] = -((b[0] - a[0]) * P[2] + (b[1] - a[1]) * P[3]) / (4 * Math.PI / SEG * Math.max(P[0], 0.2));
    }
    var head = lathe(SEG, rows, function (q, r, c) { return at[r] ? at[r][c] : q; }, true), few = lean(head, rows, at), all = new Uint32Array(head.index.length + few.length);
    all.set(head.index); all.set(few, head.index.length); head.fine = head.index.length; head.lean = few.length; head.index = all;
    // the stick: a plain rod, its foot softly rounded (its own space: candy3d.js puts the ball at y 1.5)
    var e = 0.014, rs = S.rs, B = -2.8, TOP = 0.6, st = [], len = 0, last = null;
    var add = function (r, y, nr, ny) { if (last) len += Math.hypot(r - last[0], y - last[1]); last = [r, y]; st.push([r, y, nr, ny, len]); };
    add(0, B, 0, -1); add(rs - e, B, 0, -1);
    for (k = 1; k <= 6; k++) { var w = -Math.PI / 2 + Math.PI / 2 * k / 6; add(rs - e + e * Math.cos(w), B + e + e * Math.sin(w), Math.cos(w), Math.sin(w)); }
    for (k = 1; k <= 2; k++) add(rs, B + e + (TOP - B - e) * k / 2, 1, 0);
    var stick = lathe(48, st, null, true);
    made = { head: head, stick: stick, profile: rows, spec: { rb: S.rb, ro: S.ro, yc: 0, hh: S.hh, e: S.e, f: S.f, ob: S.ob, low: 0.9 } };
    return made;
  }

  /* ── the shaders ── */
  var NOISE = [
    'vec3 h3(ivec3 i) { uvec3 v = uvec3(i) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v) * 2.3283064e-10; }',
    'float noise(vec3 p) {',
    '  vec3 fl = floor(p), f = p - fl, u = f * f * f * (f * (f * 6. - 15.) + 10.); ivec3 i = ivec3(fl); float s = 0.;',
    '  for (int k = 0; k < uN.y; k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 fo = vec3(o), w = mix(1. - u, u, fo); s += w.x * w.y * w.z * dot(h3(i + o) * 2. - 1., f - fo); }',
    '  return s * 1.35;',
    '}'].join('\n');
  // The painter of both maps. A pattern is a short table of noises (uO: how fine across, how fine along the stick, where, how much;
  // uK: what it does: 0 bends the lines, 1 a mask, 2 adds, 3 adds under the mask, 4 adds unbent). The loops' lengths are uniforms on
  // purpose: a compiler that cannot unroll them builds this in a moment.
  var PAINT_V = 'precision highp float; in vec3 position; in vec4 prof; out vec2 vUv; out vec4 vQ; void main() { vUv = position.xy * .5 + .5; vQ = prof; gl_Position = vec4(position.xy, 0., 1.); }';
  var PAINT_F = [
    'precision highp float; precision highp int; in vec2 vUv; in vec4 vQ; out vec4 o;',
    'uniform ivec4 uN; uniform vec4 uO[8]; uniform vec4 uK[8]; uniform vec4 uM; uniform vec4 uPit;',   // uN: noises, corners (8), tries, which map
    NOISE,
    'float field(vec3 p) {',
    '  float y = p.y, m = 1., h = uM.x;',
    '  for (int i = 0; i < uN.x; i++) { vec4 a = uO[i], k = uK[i]; float v = noise(vec3(p.x * a.x, (k.x < .5 || k.x > 3.5 ? p.y : y) * a.y, p.z * a.x) + a.z);',
    '    if (k.x < .5) y += a.w * v; else if (k.x < 1.5) m = smoothstep(k.y, k.z, v); else h += a.w * v * (k.x > 2.5 && k.x < 3.5 ? m : 1.); }',
    '  return h;',
    '}',
    // a few tiny air bubbles just under the skin (x: how far out from its middle, over its radius; y: its radius). R: the shell they are drawn on
    'vec4 bubble(vec3 p, float R) { vec3 q = p / .24; ivec3 i = ivec3(floor(q)); vec3 r = h3(i + 77), z = h3(i + 191), c = normalize((vec3(i) + .5 + (h3(i + 313) - .5) * .5) * .24) * R, e = abs(fract(c / .24) - .5);',
    '  if (r.x > uPit.w || any(greaterThan(e, vec3(.36))) || ivec3(floor(c / .24)) != i) return vec4(0., 0., 0., 0.); return vec4(c, .030 * (.2 + .8 * z.x * z.x)); }',
    'float pit(vec3 p) { vec3 c = p * uPit.x; ivec3 i = ivec3(floor(c)); vec3 r = h3(i), q = fract(c) - .5 - (r.zxy - .5) * .5; return r.x < uPit.y ? -uPit.z * (1. - smoothstep(0., .07 + .15 * r.y, length(q))) : 0.; }',
    'void main() {',
    '  float f = vUv.x * 6.28318531; vec2 cs = vec2(cos(f), sin(f));',
    '  if (uN.w == 0) {',                       // the streaks, at four depths under the skin
    '    float y = (vUv.y * 2. - 1.) * uM.y; vec4 v = vec4(0.);',
    '    for (int k = 0; k < uN.z; k++) { float R = 1.30 - (k == 0 ? .03 : k == 1 ? .15 : k == 2 ? .36 : .75), r = sqrt(max(R * R - y * y, .0004)); v[k] = clamp(field(vec3(r * cs.x, y, r * cs.y)) + -.5 * exp(-max(r - uM.z, 0.) / .16) * smoothstep(-.45, -1.00, y), 0., 1.); }',
    '    o = v; return;',
    '  }',
    '  vec3 p = vec3(vQ.x * cs.x, vQ.y, vQ.x * cs.y), n = normalize(vec3(vQ.z * cs.x, vQ.w, vQ.z * cs.y)), t = vec3(-cs.y, 0., cs.x), b = cross(n, t), g = vec3(0.);',   // the skin's slopes, along the turn and up the profile
    '  for (int i = 0; i < uN.z; i++) { vec3 e = .5773 * (2. * vec3(((i + 3) >> 1) & 1, (i >> 1) & 1, i & 1) - 1.), q = p + .0016 * e; g += e * (field(q) + pit(q)); }',
    '  g *= .75 / .0016; vec2 s = vec2(dot(g, t), dot(g, b)); float a = 0., ring = 0.; vec3 ps = normalize(p) * 1.243; vec4 u = bubble(ps, 1.243);',
    '  if (u.w > 0.) { float l = length(ps - u.xyz) / u.w, w = max(u.w * .13, .0026); vec3 e = ps - u.xyz - u.w * .40 * (t - b), h = ps - u.xyz - u.w * .34 * (b * .6 - t * .3); ring = smoothstep(1.2, .95, l) * smoothstep(.45, .92, l) - .3 * smoothstep(.8, .5, l); if (u.w > .008) a = exp(-dot(e, e) / (w * w)) + .5 * exp(-dot(h, h) / (w * w * .5)); }',   // a bubble under it: its ring (alpha) and its two glints (blue)
    '  o = vec4(clamp(s * uM.w * .5 + .5, 0., 1.), clamp(a, 0., 1.), clamp(.5 + .5 * ring, 0., 1.));',
    '}'].join('\n');
  var F = 4.6, SILK = 2.0, LN = 0.0026, WV = 0.0036, SLOPE = 8;                // (SLOPE: slopes up to 1/8 fit the map)
  var STREAKS = { o: [[1.2, 1.2, 40, 0.060], [3.1, 3.1, 51, 0.016], [0.9, F, 0, 0.61], [1.6, F * 2.3, 13, 0.42], [2.6, F * 3.2, 29, 0], [1.1, F * 7, 71, SILK], [1.9, F * 17, 93, SILK * 0.85], [3.0, F * 36, 7, SILK * 0.5]],
    k: [[0], [0], [2], [2], [1, -0.15, 0.55], [3], [3], [3]] };
  var RELIEF = { o: [[1.4, 1.4, 3, 0.077], [1.1, 3.1, 17, 0], [3.4, 6.2, 41, LN * 1.1], [2.4, 11, 0, LN], [5.2, 28.6, 7, LN * 0.22], [9, 67.1, 23, LN * 0.022], [2.6, 2.6, 11, WV], [5.5, 8.5, 31, WV * 0.45]],
    k: [[0], [1, -0.10, 0.60], [2], [3], [3], [3], [4], [4]] };

  var POP_V = [
    'precision highp float; in vec3 position; in vec3 normal; in vec2 uv; in vec3 gloBite; uniform mat4 modelViewMatrix, projectionMatrix;',
    'centroid out vec3 vP; centroid out vec3 vN; centroid out vec2 vUv; centroid out vec3 vB;',
    'void main() { vP = position; vN = normal; vUv = uv; vB = gloBite; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'].join('\n');
  var FILM = [
    'vec3 knee(vec3 x) { return mix(x, .62 + .38 * (1. - exp(-(x - .62) / .38)), step(.62, x)); }',
    // light on the skin runs to white, the glow in the body keeps its colour however bright. s: the shine, b: the body
    'vec3 develop(vec3 s, vec3 b) { vec3 c = (s + b) * 1.14; float mb = max(b.r, max(b.g, b.b)), ms = max(s.r + b.r, max(s.g + b.g, s.b + b.b)), k = .30 + .66 * clamp((mb / max(ms, 1e-5) - .45) / .5, 0., 1.), m = max(c.r, max(c.g, c.b));',
    '  c = mix(knee(c), c * (knee(vec3(m)).r / max(m, 1e-5)), k); c = clamp(c, 0., 1.); return mix(12.92 * c, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }'].join('\n');
  var LIGHTS = [
    'uniform vec4 uLamp[' + LAMPS.length * 4 + ']; const vec3 aim[' + LAMPS.length + '] = vec3[](' + LAMPS.map(function (l) { return 'vec3(' + unit([-l.at[0], -l.at[1], -l.at[2]]).map(function (x) { return x.toFixed(7); }).join(', ') + ')'; }).join(', ') + ');',   // (aim: what each faces)
    // what a mirrored ray sees. p, d: in the lamps' space; w: how wide the ray has become (its blur, in radians)
    'vec3 lamps(vec3 p, vec3 d, float w) {',
    '  vec3 sum = vec3(.033);',
    '  for (int i = 0; i < ' + LAMPS.length + '; i++) { vec4 C = uLamp[i * 4], U = uLamp[i * 4 + 1], V = uLamp[i * 4 + 2], E = uLamp[i * 4 + 3]; vec3 n = aim[i]; float dn = min(dot(d, n), -1e-4), t = dot(C.xyz - p, n) / dn;',
    '    vec3 q = p + d * t - C.xyz; float a = dot(q, U.xyz), b = dot(q, V.xyz), x = 0.; vec2 fw = min(vec2(length(vec2(dFdx(a), dFdy(a))), length(vec2(dFdx(b), dFdy(b)))), 2.) * .55 + w * t * vec2(V.w, E.w);',
    '    if (C.w >= 1.) { float g = max(fw.x, fw.y), R = 1. + g; x = pow(max(1. - (a * a + b * b) / (R * R), 0.), C.w) / (R * R); }',
    '    else { vec2 e = max(abs(vec2(a, b)) - .66, 0.); float l = length(e), g = l > 1e-4 ? dot(e, fw) / l : 0.; x = smoothstep(-g, C.w + g, .34 - l) * (U.w < 0. ? pow(clamp(.5 + .5 * b, 1e-4, 1.), -U.w) : 1. - U.w * .5 * (min(a * a, 1.) + min(b * b, 1.))); }',
    '    sum += E.rgb * x * step(0., t) * step(dot(d, n), -1e-4); }',
    '  vec3 h = normalize(uLamp[0].xyz - p); float z = 2. * (1. - clamp(dot(d, h), 0., 1.)) * .25, al = 7e-5; sum += uLamp[3].rgb * .0029 * al / (12.566 * (al + z) * (al + z)) * smoothstep(.0006, .0016, z);',     // the glow round the sun: the skin is not a perfect mirror
    '  return sum;',
    '}'].join('\n');
  // the pool behind the pop. p, d: in the page's own space (x right, y up, z to the eye). uTide: how much of it there is, the time;
  // uPoolA, uPoolB: its colour on the shallow side and on the deep one
  var POOL = [
    'uniform sampler2D uNet; uniform mat3 uPage; uniform vec4 uTide, uNetK; uniform vec3 uPoolA, uPoolB;',
    'float web(vec2 q, float soft) { float t = uTide.y; q += .10 * sin(q.yx * 2.3 + t * vec2(.9, 1.15)) + .05 * sin(q.yx * 5.1 - t * vec2(1.3, .8)); return texture(uNet, q * .21 + t * vec2(.012, .007), soft).r + .6 * texture(uNet, q * .34 + vec2(.37, .11) - t * vec2(.009, .014), soft).r; }',
    'vec3 pool(vec3 p, vec3 d, float F) { vec2 q = p.xy + d.xy * (uTide.z + p.z) / max(-d.z, .07); float n = web(q * uNetK.x, uNetK.y); return mix(uPoolA, uPoolB, smoothstep(-2.8, 2.6, q.x)) * mix(uNetK.z, 1.05, smoothstep(.18, .75, F)) + vec3(.86, 1., 1.) * n * n * uTide.w; }',
    'float bounce(vec3 n) { return smoothstep(-.25, .95, dot(n, vec3(.46, -.70, -.546))); }'].join('\n');   // (where the light comes back up from the water: the side away from the sun)
  function popF(steps, debug) {
    return [
      'precision highp float; precision highp int; precision highp sampler3D;',
      'centroid in vec3 vP; centroid in vec3 vN; centroid in vec2 vUv; centroid in vec3 vB; out vec4 o;',
      'uniform sampler3D uGlow; uniform sampler2D uRib, uSkin; uniform mat3 uL; uniform vec2 uTurn; uniform vec3 uEye, uAbs, uLow, uSpan, uGround; uniform mat3 uMix; uniform vec4 uMap, uPlay; uniform vec2 uMilk; uniform vec3 uWood; uniform vec2 uWarm; uniform float uPink;',
      debug ? 'uniform int uShow;' : '',
      FILM, LIGHTS, POOL,
      'const float EXT = ' + EXT.toFixed(2) + ';',
      'float body(vec3 p) { float r = length(p.xz), a = (length(vec2(r, p.y / .975)) - 1.243) * .975; vec2 q = vec2(r - 1.332, abs(p.y) - .2275) + .056; float b = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .056, k = .048; vec2 u = max(vec2(k - a, k - b), 0.); a = max(k, min(a, b)) - length(u); if (p.y > -.95) return a; b = r - ' + (SHAPE.rs - 0.003).toFixed(3) + '; k = ' + SHAPE.flare.toFixed(3) + '; u = max(vec2(k - a, k - b), 0.); return max(k, min(a, b)) - length(u); }',
      'vec3 glow(vec3 q) { q = vec3(q.x * uTurn.x + q.z * uTurn.y, q.y, q.z * uTurn.x - q.x * uTurn.y); return exp2(uMix * (textureLod(uGlow, q / (2. * EXT) + .5, 0.).rgb * uSpan + uLow)); }',
      // into the candy: the baked light met along the bent ray, thinned by the sugar's colour and by the milk in front of it
      'vec3 inside(vec3 p, vec3 d, float px, float lift, vec2 st) {',
      '  float T0[' + (steps.length + 1) + '] = float[](' + [0].concat(steps).map(function (x) { return x.toFixed(3); }).join(', ') + '); vec3 L = vec3(0.), T = vec3(1.); float end = mix(9., st.y, st.x);',
      '  for (int i = 0; i < ' + steps.length + '; i++) { float t0 = min(T0[i], end), dt = min(T0[i + 1], end) - t0; vec3 q = p + d * (t0 + dt * .5); float s = body(q), w = smoothstep(.012, -.012, s), z = max(-s, 0.);',
      '    vec4 r = textureLod(uRib, vec2(atan(q.z, q.x) * .15915494, q.y / (2. * EXT) + .5), log2(max(px, abs(d.y) * dt) * uMap.x + 1e-4));',
      '    float m = z < .15 ? mix(r.x, r.y, clamp((z - .03) / .12, 0., 1.)) : z < .36 ? mix(r.y, r.z, (z - .15) / .21) : mix(r.z, r.w, clamp((z - .36) / .39, 0., 1.));',
      '    float sc = (1. + uMilk.x * pow(m, uMilk.y)) * w; vec3 k = sc + uAbs * w, a = exp(-k * dt); L += T * (1. - a) * (sc / max(k, 1e-3)) * glow(q * (1. + lift / max(length(q), .3))); T *= a; }',
      '  return L + T * (st.x > 0. ? mix(uGround * .27, mix(uWood, glow(p + d * st.y), smoothstep(uWarm.x, uWarm.y, st.y)), st.x) : uGround * .27);',
      '}',
      // does a ray from the ball's foot (the bent one inside, the mirrored one outside) end on the stick (x: 0 to 1), and how far off (y)
      'vec2 rod(vec3 p, vec3 d) { float a = max(dot(d.xz, d.xz), 1e-4), b = dot(p.xz, d.xz), D = b * b - a * (dot(p.xz, p.xz) - .0225); return p.y > -.85 || b > 0. ? vec2(0.) : vec2(smoothstep(-.002, .006, D), max((-b - sqrt(max(D, 0.))) / a, 0.)); }',
      'void main() {',
      '  vec3 n = normalize(vN), v = normalize(uEye - vP), t = normalize(vec3(-vP.z, 0., vP.x) + vec3(1e-5, 0., 0.)), b = cross(n, t);',
      '  vec4 sk = texture(uSkin, vUv); vec2 s = (sk.xy - .5) * 2. * uMap.y; float cut = vB.x; n = normalize(n - (t * s.x + b * s.y) * (1. + 2. * cut)); if (dot(n, v) < .02) n = normalize(n + v * (.02 - dot(n, v)));',
      '  float c = max(dot(n, v), .001), s2 = (1. - c * c) / (1.53 * 1.53), ct = sqrt(1. - s2), f1 = (c - 1.53 * ct) / (c + 1.53 * ct), f2 = (ct - 1.53 * c) / (ct + 1.53 * c), F = .5 * (f1 * f1 + f2 * f2);',
      '  vec3 d = normalize(-v / 1.53 + (c / 1.53 - ct) * n), r = reflect(-v, n); float px = length(vec2(dFdx(vP.y), dFdy(vP.y)));',
      '  vec2 st = rod(vP, d); vec3 A = inside(vP, d, px, vB.y * .3, st) * (1. + .22 * (sk.a * 2. - 1.) * (1. - cut)); float q = A.b / max(A.r, 1e-5), top = .43 + 1.05 * clamp(A.g / max(A.r, 1e-5), 0., 1.), h = clamp(.5 + .5 * (top - q) / .12, 0., 1.); A.b = mix(A.b, A.r * (mix(top, q, h) - .12 * h * (1. - h)), uPink * (1. - st.x * exp(-st.y * 9.)));',   // the pink stays in its family, never violet
      '  vec3 B = A * (1. - F);',
      // the shine; where the ball and its band stand in each other's way the mirrored ray meets candy again, not a lamp
      '  float dn = -r.y * sign(vP.y), rr = length(vP.xz), g = dot(vP, r), D = g * g - dot(vP, vP) + 1.243 * 1.243; vec2 e = vP.xz + r.xz * min(max(abs(vP.y) - .2275, 0.) / max(dn, .02), 3.);',
      '  float hid = max(smoothstep(0., .08, dn) * smoothstep(1.345, 1.315, length(e)) * smoothstep(1.305, 1.28, rr), smoothstep(0., -.08, g) * smoothstep(-.01, .04, D));',   // (from the ball down onto the band; from the band back onto the ball)
      '  st = rod(vP, r); float at = st.x * exp(-st.y * .8); vec3 M = lamps(uL * vP, uL * r, uMap.z + .045 * cut) * F * (1. - hid) * (1. - at); B += A * F * mix(hid * .6, .66 - .58 * exp(-st.y * 4.), at);',   // (candy mirrored in candy, and in front of the stick: it glows, it does not shine)
      // a bite: the baked light knows nothing of the hollow, so its walls are shaded by how they face the sun, the shaded ones deeper in colour too
      '  float lit = smoothstep(-.12, 1.05, dot(uL * normalize(vN), normalize(uLamp[0].xyz))); B *= mix(vec3(1.), exp(-uAbs * (.5 - .4 * lit + .35 * vB.y)) * mix(.42, 1.3, lit), cut) * (1. - .66 * vB.y);',
      '  M *= 1. - 2.4 * cut * (1. - cut); B += A * F * .55 * cut; M += vB.z * .10 + sk.z * (1. - cut) * .26;',
      // the water: mirrored in every edge that looks back at it, and its light playing over the side away from the sun
      '  if (uTide.x > 0.) { vec3 pw = uPage * vP, rw = uPage * r, nw = uPage * n; float back = smoothstep(.04, -.34, rw.z), pl = web(pw.xy * 1.05 + nw.xy * .55, 1.2), bo = bounce(nw);',
      '    M += uTide.x * F * (1. - hid) * (1. - at) * (1. - .88 * min(cut + vB.z, 1.)) * back * pool(pw, rw, F); B *= 1. + uTide.x * bo * (uPlay.x * pl - uPlay.y); M += uTide.x * bo * (uPlay.z * pl + uPlay.w) * mix(uPoolA, vec3(1.), .55); }',
      '  vec3 col = develop(M, B);',
      debug ? '  if (uShow == 1) { o = vec4(B * .5, 1.); return; } if (uShow == 2) { o = vec4(M * .5, 1.); return; } if (uShow == 3) { o = vec4(at, hid, F, 1.); return; }' : '',
      '  col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;',
      '  o = vec4(col, 1.);',
      '}'].join('\n');
  }

  var STEPS = [0.07, 0.2, 0.42, 0.8, 1.6];    // how far in the samples reach (the light of a denser streak comes from nearer the skin)
  var STEPS4 = [0.08, 0.26, 0.66, 1.6];       // (a phone or tablet: no dot of it changes by more than 15 of 255)
  var vec4s = function (T, a) { return a.map(function (x) { return new T.Vector4(x[0] || 0, x[1] || 0, x[2] || 0, x[3] || 0); }); };

  /* ── the two painted maps: the streaks (four depths) and the skin's relief ── */
  function net(T) {
    var N = 192, C = 5, d = new Uint8Array(N * N), at = [], i, j, x, y;
    var h = function (a, b, c) { var v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
    for (j = 0; j < C; j++) for (i = 0; i < C; i++) at.push([0.12 + 0.76 * h(i, j, 1), 0.12 + 0.76 * h(i, j, 2)]);
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var u = x / N * C, v = y / N * C, cu = Math.floor(u), cv = Math.floor(v), a = 9, b = 9;
      for (j = -1; j < 2; j++) for (i = -1; i < 2; i++) {
        var q = at[((cv + j + C) % C) * C + (cu + i + C) % C], dx = cu + i + q[0] - u, dy = cv + j + q[1] - v, r = dx * dx + dy * dy;
        if (r < a) { b = a; a = r; } else if (r < b) b = r;
      }
      var e = Math.sqrt(b) - Math.sqrt(a); d[y * N + x] = Math.round(255 * Math.min(1, 0.86 * Math.exp(-e * 15) + 0.16 * Math.exp(-e * 3.2)));
    }
    var t = new T.DataTexture(d, N, N, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
  }
  function paint(T, renderer, W) {
    var gl = renderer.getContext(), big = Math.min(W || 2048, gl.getParameter(gl.MAX_TEXTURE_SIZE)), aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    var target = function () {
      var t = new T.WebGLRenderTarget(big, big / 2, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping });
      t.texture.anisotropy = aniso; return t;
    };
    var streaks = target(), relief = target(), cam = new T.Camera(), scene = new T.Scene();
    var U = { uN: { value: null }, uO: { value: null }, uK: { value: null }, uM: { value: null }, uPit: { value: new T.Vector4(9, 0.05, 0.0035, 0.5) } };
    var mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: PAINT_V, fragmentShader: PAINT_F, uniforms: U, depthTest: false, depthWrite: false, blending: T.NoBlending });
    // one quad for the streaks; a ladder up the profile for the relief (each rung knows its point and its normal)
    var quad = new T.BufferGeometry(), ladder = new T.BufferGeometry(), rows = arrays().profile, P = [], Q = [], I = [];
    quad.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); quad.setAttribute('prof', new T.BufferAttribute(new Float32Array(12), 4));
    rows.forEach(function (q, k) { P.push(-1, q[4] * 2 - 1, 0, 1, q[4] * 2 - 1, 0); Q.push(q[0], q[1], q[2], q[3], q[0], q[1], q[2], q[3]); if (k) { var a = k * 2 - 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    ladder.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); ladder.setAttribute('prof', new T.BufferAttribute(new Float32Array(Q), 4)); ladder.setIndex(I);
    var mesh = new T.Mesh(quad, mat); mesh.frustumCulled = false; scene.add(mesh);
    var silk = big < 2048 ? 7 : 8;                 // (the finest threads would only shimmer on the small map)
    function go() {
      var was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = true;
      U.uN.value = [silk, 8, 4, 0]; U.uO.value = vec4s(T, STREAKS.o); U.uK.value = vec4s(T, STREAKS.k); U.uM.value = new T.Vector4(0.30, EXT, SHAPE.rs, 0); mesh.geometry = quad;
      renderer.setRenderTarget(streaks); renderer.render(scene, cam);
      U.uN.value = [RELIEF.o.length, 8, 4, 1]; U.uO.value = vec4s(T, RELIEF.o); U.uK.value = vec4s(T, RELIEF.k); U.uM.value = new T.Vector4(0, EXT, SHAPE.rs, SLOPE); mesh.geometry = ladder;
      renderer.setRenderTarget(relief); renderer.render(scene, cam);
      renderer.setRenderTarget(was); renderer.autoClear = auto;
    }
    var weave = net(T);
    return { streaks: streaks.texture, relief: relief.texture, net: weave, size: big, material: mat, scene: scene, camera: cam, paint: go,
      forget: function (fn) { [streaks, relief, mat, quad, ladder, weave].forEach(fn); },      // (candy3d.js, when the browser has lost the card's memory)
      dispose: function () { streaks.dispose(); relief.dispose(); mat.dispose(); quad.dispose(); ladder.dispose(); weave.dispose(); } };
  }

  /* ── flavours. The light was worked out for three depths of colour (KNOTS: how fast a colour dies in the sugar, r g b of the
     pink pop); any other colour's light lies between them, and in logarithms the way between is straight. So one map does for every
     flavour: absorb = how fast red, green and blue die, and a 3 x 3 mix ── */
  var WOOD = [0.74, 0.42, 0.48];   // (the stick seen through the candy round it, on the pink pop)
  var KNOTS = [0.006, 0.475, 2.35], ROW = [0, 2, 1], X = KNOTS.map(Math.sqrt), BODY = [1.2, 0.344, 0.067], L = BODY.map(Math.log);   // (ROW: the map's channel for each knot; BODY: how bright the ball then is)
  // the colour a pop is to have (r, g, b in linear light) -> absorb, and back: absorb -> the ball's light
  function absorbOf(c) {
    return c.map(function (v) { var y = L[0] + Math.log(clamp(v, 0.004, 1)), x = y > L[1] ? X[0] + (X[1] - X[0]) * (y - L[0]) / (L[1] - L[0]) : X[1] + (X[2] - X[1]) * (y - L[1]) / (L[2] - L[1]); x = clamp(x, X[0], 2.4); return x * x; });
  }
  function bodyOf(absorb) { return absorb.map(function (a) { var x = Math.sqrt(a), i = x < X[1] ? 0 : 1; return Math.exp(L[i] + (L[i + 1] - L[i]) * (x - X[i]) / (X[i + 1] - X[i])); }); }
  function mixOf(absorb, m) {              // the 3 x 3 mix of the map's logarithms, for a THREE.Matrix3
    var e = m.elements;
    for (var c = 0; c < 3; c++) {
      var x = Math.sqrt(absorb[c]), i = x < X[1] ? 0 : 1, t = (x - X[i]) / (X[i + 1] - X[i]), w = [0, 0, 0]; w[ROW[i]] = 1 - t; w[ROW[i + 1]] = t;
      for (var k = 0; k < 3; k++) e[k * 3 + c] = w[k];
    }
    return m;
  }

  /* ── the baked light, unpacked once a page (site/pop-light.js) ── */
  var light = null;
  function bytes(b64) { var s = atob(b64), a = new Uint8Array(s.length); for (var i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a; }
  // J: { low, span, lv, rgb }: a layer a colour, each byte kept as its difference from what the bytes before it foretell: add up along each axis
  function rgba(J, w, h, d) {
    var a = bytes(J.rgb), n = w * h * d, out = new Uint8Array(n * 4), c, i;
    for (c = 0; c < 3; c++) {
      var o = c * n, k = 255 / J.lv[c];
      for (i = 0; i < n; i++) if (i % w) a[o + i] += a[o + i - 1];
      for (i = w; i < n; i++) if (i % (w * h) >= w) a[o + i] += a[o + i - w];
      for (i = w * h; i < n; i++) a[o + i] += a[o + i - w * h];
      for (i = 0; i < n; i++) out[i * 4 + c] = Math.round(a[o + i] * k);
    }
    for (i = 0; i < n; i++) out[i * 4 + 3] = 255;
    return out;
  }
  function lightOf(J) {
    if (light && !J) return light; J = J || window.MP_POP_LIGHT; if (!J) return null;
    var L = { n: J.n, low: J.low, span: J.span, data: rgba(J, J.n, J.n, J.n), pose: J.pose, stick: J.stick && { w: J.stick.w, h: J.stick.h, low: J.stick.low, span: J.stick.span, y: J.stick.y, data: rgba(J.stick, J.stick.w, J.stick.h, 1) } };
    if (!arguments[0]) light = L; return L;
  }

  /* ── the pop's own materials. o: { maps, absorb, light, pose, steps, debug } ── */
  function materials(T, o) {
    var lt = o.light || lightOf(), pose = o.pose || lt.pose, v3 = function (a) { return { value: new T.Vector3().fromArray(a) }; };
    var tex = new T.Data3DTexture(lt.data, lt.n, lt.n, lt.n); tex.format = T.RGBAFormat; tex.type = T.UnsignedByteType; tex.minFilter = tex.magFilter = T.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
    var rod = new T.DataTexture(lt.stick.data, lt.stick.w, lt.stick.h); rod.minFilter = rod.magFilter = T.LinearFilter; rod.needsUpdate = true;
    var lampOf = new T.Matrix3().set.apply(new T.Matrix3(), pose.lampOf), restInv = new T.Matrix3().set.apply(new T.Matrix3(), pose.rest).transpose();
    var U = {
      uGlow: { value: tex }, uRib: { value: o.maps.streaks }, uSkin: { value: o.maps.relief }, uL: { value: new T.Matrix3() }, uTurn: { value: new T.Vector2(1, 0) }, uEye: { value: new T.Vector3() },
      uAbs: v3([0.006, 2.35, 0.475]), uMix: { value: new T.Matrix3() }, uLow: v3(lt.low), uSpan: v3(lt.span), uGround: v3([1, 0.96, 0.97]), uPink: { value: 1 },
      uMap: { value: new T.Vector4(o.maps.size / 2 / (2 * EXT), 1 / SLOPE, 0.012, 0) }, uLamp: { value: vec4s(T, lampNumbers()) }, uShow: { value: 0 },
      uNet: { value: o.maps.net }, uPage: { value: new T.Matrix3() }, uTide: { value: new T.Vector4(0, 0, 1.9, 2.2) }, uNetK: { value: new T.Vector4(0.62, 0, 0.42, 0) }, uPoolA: v3([0.27, 0.77, 0.87]), uPoolB: v3([0.01, 0.28, 0.6]), uPlay: { value: new T.Vector4(0.42, 0.06, 0.045, 0.012) }, uMilk: { value: new T.Vector2(19, 2) }, uWood: v3(WOOD), uWarm: { value: new T.Vector2(-0.03, 0.06) }, uFilm: v3([1, 0.32, 0.6])
    };
    var ground = U.uGround.value.clone(), back = U.uLamp.value[6 * 4 + 3], dim = back.clone();
    var S = { uRod: { value: rod }, uRib: U.uRib, uSkin: U.uSkin, uTurn: U.uTurn, uSide: { value: new T.Vector2(0, 1) }, uRodLow: v3(lt.stick.low), uRodSpan: v3(lt.stick.span), uRodY: { value: new T.Vector2(lt.stick.y[0], lt.stick.y[1]) }, uMix: U.uMix, uAbs: U.uAbs, uNet: U.uNet, uPage: U.uPage, uTide: U.uTide, uNetK: U.uNetK, uFilm: U.uFilm, uPoolA: U.uPoolA, uPoolB: U.uPoolB, uPlay: U.uPlay, uPaper: { value: new T.Vector4(0.045, 0.07, 1.5 - SHAPE.rb * SHAPE.ob - 0.09, 0.13) } };
    var raw = function (fs, u) { var m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: POP_V, fragmentShader: fs, uniforms: u }); m.defaultAttributeValues = Object.assign({}, m.defaultAttributeValues, { gloBite: [0, 0, 0] }); return m; };
    var W = { uCandy: { value: new T.Vector3(1.2, 0.067, 0.344) } }, shard = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: SHARD_V, fragmentShader: SHARD_F, uniforms: W });
    var candy = raw(popF(o.steps || STEPS, o.debug), U), stick = raw(STICK_F, S), R = new T.Matrix3(), Q = new T.Matrix3(), inv = new T.Matrix4(), eye = new T.Vector3();
    // right before each draw of the candy: where the eye and the lamps are, as the candy sees them. (The stick is drawn after it and goes by the same numbers)
    function aim(renderer, scene, camera) {
      var at = this.matrixWorld; inv.copy(at).invert(); U.uEye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv);
      R.setFromMatrix4(at); var e = R.elements, s = Math.cbrt(Math.abs(R.determinant())) || 1; for (var i = 0; i < 9; i++) e[i] /= s;
      U.uPage.value.copy(R); U.uL.value.multiplyMatrices(lampOf, R); var q = Q.multiplyMatrices(restInv, U.uL.value).elements;      // (elements: by column)
      var a = Math.atan2(q[6] - q[2], q[0] + q[8]), c = Math.cos(a), n = Math.sin(a); U.uTurn.value.set(c, n);
      eye.copy(U.uEye.value); var x = eye.x * c + eye.z * n, z = eye.z * c - eye.x * n, l = Math.hypot(x, z) || 1; S.uSide.value.set(x / l, z / l);
    }
    // the flavour: how fast red, green and blue die in it, and how far it is kept in the pink family (only the pink pop is)
    var now = [0.006, 2.35, 0.475];
    function flavour(absorb, pink) {
      now = absorb.slice(); U.uAbs.value.fromArray(now); mixOf(now, U.uMix.value); var by = bodyOf(now), m = Math.max(by[0], by[1], by[2]); W.uCandy.value.fromArray(by); U.uFilm.value.fromArray(by.map(function (v) { return Math.pow(v / m, 0.4); }));
      U.uPink.value = pink == null ? smooth(0.12, 0.03, now[0]) * smooth(1.4, 2.8, now[1] / Math.max(now[2], 1e-3)) : pink;
      // (the white stick as it shows through the thin candy round it: paled in the pop's own colour)
      var pk = U.uPink.value; U.uWood.value.fromArray(by.map(function (v, i) { var w = 0.74 * Math.pow(v / m, 0.25); return w + (WOOD[i] - w) * pk; }));
    }
    flavour(o.absorb || now);
    // the water: how much of it lies behind the pop (0 to 1), the time in seconds, and its two colours (linear light) when they change
    function water(wet, time, shallow, deep) {
      U.uTide.value.x = wet; U.uTide.value.y = time;
      if (shallow) { U.uPoolA.value.fromArray(shallow); U.uPoolB.value.fromArray(deep); }
      back.copy(dim).multiplyScalar(1 - wet); U.uGround.value.copy(ground).lerp(U.uPoolA.value, 0.85 * wet);
    }
    return { candy: candy, stick: stick, shard: shard, uniforms: U, rod: S, aim: aim, flavour: flavour, water: water, get absorb() { return now.slice(); }, get pink() { return U.uPink.value; }, textures: [tex, rod],
      dispose: function () { candy.dispose(); stick.dispose(); shard.dispose(); tex.dispose(); rod.dispose(); } };
  }

  // the stick: its light as it was traced, unrolled over the side the eye sees; smooth white paper with a breath of grain, and a soft
  // blush at the top, where the candy's light falls on it
  var STICK_F = [
    'precision highp float; centroid in vec3 vP; centroid in vec3 vN; centroid in vec2 vUv; centroid in vec3 vB; out vec4 o; uniform sampler2D uRod, uRib; uniform vec2 uTurn, uSide; uniform vec3 uRodLow, uRodSpan; uniform vec2 uRodY; uniform mat3 uMix; uniform vec4 uPaper; uniform vec3 uFilm;',
    FILM, POOL,
    'void main() { vec3 n = normalize(vN); vec2 h = vec2(n.x * uTurn.x + n.z * uTurn.y, n.z * uTurn.x - n.x * uTurn.y);',
    '  float s = uSide.y * h.x - uSide.x * h.y, y = (vP.y - 1.5 - uRodY.x) / (uRodY.y - uRodY.x), a = atan(n.z, n.x) * .15915494 + vP.y * .06, px = length(vec2(dFdx(vP.y), dFdy(vP.y))), pa = px / (.942 * max(sqrt(max(1. - s * s, 0.)), .25));',
    '  vec4 g = textureGrad(uRib, vec2(vP.y * .22 + a * .35, .16 + a * .5), vec2(px * .22, 0.), vec2(pa * .35, pa * .5)); float grain = (g.x + g.z) * .8 - .55;',
    '  vec3 c = exp2(uMix * (texture(uRod, vec2(clamp((s / .965 + grain * uPaper.y) * .5 + .5, .02, .98), clamp(y, .006, .994))).rgb * uRodSpan + uRodLow));',
    '  c *= 1. + uPaper.x * grain; c += .09 * smoothstep(.86, 1., abs(s)); c *= mix(1., .72, clamp(-n.y, 0., 1.));',
    '  float k = exp(min(vP.y - uPaper.z, 0.) / uPaper.w); c *= mix(vec3(1.), uFilm, k * .62) * (1. - .16 * k * k);',
    '  if (uTide.x > 0.) { vec3 pw = uPage * (vP - vec3(0., 1.5, 0.)), nw = uPage * n; float bo = smoothstep(-.55, .85, dot(nw, vec3(.62, -.35, -.70))), pl = web(pw.xy * 1.05 + nw.xy * .16, .6);',
    '    c *= mix(vec3(1.), uPoolA / max(uPoolA.b, .01) * .5 + .52, uTide.x * bo * .55); c *= 1. + uTide.x * (.25 + .75 * bo) * (.26 * pl - .05); }',
    '  o = vec4(develop(vec3(0.), c), 1.); }'].join('\n');

  // the chips a bite sends flying: little facets of the same candy (instanced: candy3d.js moves them)
  var SHARD_V = 'precision highp float; in vec3 position; in mat4 instanceMatrix; uniform mat4 modelViewMatrix, projectionMatrix; out vec3 vE; void main() { vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vE = p.xyz; gl_Position = projectionMatrix * p; }';
  var SHARD_F = [
    'precision highp float; in vec3 vE; out vec4 o; uniform vec3 uCandy;',
    FILM,
    'void main() { vec3 n = normalize(cross(dFdx(vE), dFdy(vE))), v = -normalize(vE), l = vec3(-.52, .64, .57); if (dot(n, v) < 0.) n = -n; vec3 r = reflect(-v, n);',
    '  float f = .04 + .5 * pow(1. - max(dot(n, v), 0.), 4.); o = vec4(develop(vec3(1.) * (f * 1.1 + .9 * smoothstep(.90, .985, dot(r, l))), uCandy * (.62 + .5 * max(dot(n, l), 0.) + .3 * max(dot(n, vec3(.5, -.6, .2)), 0.))), 1.); }'].join('\n');

  window.MP_POP_REAL = { SHAPE: SHAPE, LAMPS: LAMPS, EXT: EXT, arrays: arrays, noise: noise, sdf: sdf, lampNumbers: lampNumbers, paint: paint, materials: materials, STEPS: STEPS, STEPS4: STEPS4, absorbOf: absorbOf, bodyOf: bodyOf, mixOf: mixOf, lightOf: lightOf,
    glsl: { PAINT_V: PAINT_V, PAINT_F: PAINT_F, POP_V: POP_V, popF: popF, STICK_F: STICK_F, FILM: FILM, LIGHTS: LIGHTS }, STREAKS: STREAKS, RELIEF: RELIEF, SLOPE: SLOPE };
})();
