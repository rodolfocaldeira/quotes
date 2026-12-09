/* The ASCII field behind the quotes: a canvas of monospace glyphs that drift, rain or twinkle.
   It stays calm around the text (a mask the app sets from the page layout), lights up under the
   pointer, ripples when a quote changes and breathes a little with the ambient sound.
   Exposes window.QuotesField. */
(function () {
  'use strict';

  var RAMP = { drift: ' .·:;-=+*#', rain: ' .:¦|', stars: ' ·.+*' };
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var cv, cx, W = 0, H = 0, cw = 12, ch = 20, cols = 0, rows = 0, dpr = 1;
  var mode = 'drift', styles = [], mask = null, drops = [], stars = [], ripples = [];
  var mx = -999, my = -999, energy = 0, t0 = performance.now(), last = 0, interval = 42, slow = 0;

  function setColor(rgb) {
    styles = [];
    for (var k = 0; k < 10; k++) styles.push('rgba(' + rgb + ',' + (0.12 + k * 0.065).toFixed(3) + ')');
  }

  function seed() {
    drops = [];
    for (var c = 0; c < cols; c++) if (Math.random() < 0.16) drops.push({ c: c, y: Math.random() * rows, sp: 3 + Math.random() * 6, len: 5 + Math.random() * 11 });
    stars = [];
    var n = Math.round(cols * rows * 0.022);
    for (var k = 0; k < n; k++) stars.push({ c: Math.random() * cols, r: Math.floor(Math.random() * rows), ph: Math.random() * 6.28, sp: 0.4 + Math.random() * 1.6, v: 0.15 + Math.random() * 0.4 });
  }

  function resize() {
    if (!cv) return;
    W = window.innerWidth; H = window.innerHeight;
    var small = W <= 760;
    cw = small ? 10 : 12; ch = small ? 17 : 20;
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
    mask = new Float32Array(cols * rows).fill(1);
    seed();
    if (REDUCED) draw(performance.now());
  }

  // rects: [{l, r, t, b, fall}] in viewport px. Cells near them fade to 20 %, over `fall` px.
  function setMask(rects) {
    if (!mask) return;
    for (var r = 0; r < rows; r++) {
      var py = r * ch + ch / 2;
      for (var c = 0; c < cols; c++) {
        var px = c * cw + cw / 2, f = 1;
        for (var i = 0; i < rects.length; i++) {
          var q = rects[i];
          var dx = Math.max(q.l - px, 0, px - q.r), dy = Math.max(q.t - py, 0, py - q.b);
          var d = Math.min(1, Math.hypot(dx, dy) / q.fall);
          var g = 0.2 + 0.8 * d * d;
          if (g < f) f = g;
        }
        mask[r * cols + c] = f;
      }
    }
    if (REDUCED) draw(performance.now());
  }

  function ripple(x, y) { if (!REDUCED) ripples.push({ t: performance.now(), x: x, y: y }); }

  function draw(now) {
    var t = (now - t0) / 1000;
    cx.clearRect(0, 0, W, H);
    cx.font = '300 ' + cw + 'px "IBM Plex Mono", monospace';
    cx.textBaseline = 'top';
    var ramp = RAMP[mode] || RAMP.drift, nr = ramp.length - 1;
    var g = new Float32Array(cols * rows);
    var r, c, k, idx;

    if (mode === 'drift') {
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        var nx = c * 0.05, ny = r * 0.1;
        var v = Math.sin(nx * 1.7 + t * 0.17 + Math.sin(ny * 1.3 - t * 0.11) * 1.8) +
                Math.sin(ny * 1.1 - t * 0.13 + Math.sin(nx * 0.9 + t * 0.09) * 2.1) +
                Math.sin((nx + ny) * 0.8 + t * 0.07);
        v = (v / 3 + 1) / 2; v = Math.max(0, (v - 0.5) / 0.5);
        g[r * cols + c] = Math.min(1, v * 1.25);
      }
    } else if (mode === 'rain') {
      var dt = Math.min(0.1, (now - last) / 1000 || 0.04);
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i];
        d.y += d.sp * dt;
        if (d.y - d.len > rows) { d.y = -Math.random() * 8; d.sp = 3 + Math.random() * 6; }
        for (k = 0; k < d.len; k++) {
          r = Math.floor(d.y) - k;
          if (r >= 0 && r < rows) { idx = r * cols + d.c; var vv = k === 0 ? 0.95 : (1 - k / d.len) * 0.6; if (vv > g[idx]) g[idx] = vv; }
        }
      }
    } else {
      for (var s = 0; s < stars.length; s++) {
        var st = stars[s];
        c = Math.floor((st.c + t * (0.15 + st.v)) % cols);
        g[st.r * cols + c] = Math.min(1, st.v + 0.5 * (Math.sin(t * st.sp + st.ph) + 1) / 2);
      }
    }

    var band = ((t * 38) % (H + 400)) - 200;
    ripples = ripples.filter(function (p) { return now - p.t < 2200; });
    var en = 1 + energy * 0.7, lastB = -1, nrip = ripples.length;

    for (r = 0; r < rows; r++) {
      var py = r * ch + ch / 2;
      for (c = 0; c < cols; c++) {
        idx = r * cols + c;
        var px = c * cw + cw / 2, m = mask[idx];
        var val = g[idx] * m * en * (cw < 12 ? 0.7 : 1);   // a touch quieter on phones
        val += Math.exp(-Math.pow((py - band) / 70, 2)) * 0.16 * (0.3 + m) * (mode === 'stars' ? 0.3 : 1);
        if (mx > -900) {
          var dd = Math.hypot(px - mx, py - my);
          if (dd < 150) { var l = 1 - dd / 150; val += l * l * 0.75 * (0.4 + 0.6 * m); }
        }
        for (k = 0; k < nrip; k++) {
          var p = ripples[k], age = (now - p.t) / 1000, ring = Math.abs(Math.hypot(px - p.x, py - p.y) - age * 520);
          if (ring < 70) val += (1 - ring / 70) * (1 - age / 2.2) * 0.7 * (0.35 + 0.65 * m);
        }
        if (val < 0.07) continue;
        var b = Math.min(9, Math.floor(val * 10)), gi = Math.min(nr, 1 + Math.floor(Math.min(1, val) * nr));
        if (b !== lastB) { cx.fillStyle = styles[b]; lastB = b; }
        cx.fillText(ramp[gi], c * cw, r * ch + 2);
      }
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (REDUCED || document.hidden || now - last < interval) return;
    var s = performance.now();
    draw(now);
    last = now;
    // On a slow device, step down to fewer frames rather than stutter.
    if (performance.now() - s > 18) { if (++slow > 20 && interval < 90) { interval = 90; } } else if (slow > 0) slow--;
  }

  window.QuotesField = {
    init: function (opts) {
      cv = opts.canvas; cx = cv.getContext('2d');
      mode = opts.mode || 'drift';
      setColor(opts.rgb || '126,232,250');
      resize();
      window.addEventListener('resize', resize);
      window.addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
      document.addEventListener('pointerleave', function () { mx = my = -999; });
      requestAnimationFrame(loop);
    },
    setMask: setMask,
    ripple: ripple,
    setColor: function (rgb) { setColor(rgb); if (REDUCED) draw(performance.now()); },
    setMode: function (m) { mode = RAMP[m] ? m : 'drift'; if (REDUCED) draw(performance.now()); },
    setEnergy: function (e) { energy = e; },
    resize: resize,
  };
})();
