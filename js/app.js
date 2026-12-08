(function () {
  'use strict';

  var CFG = window.QUOTES_CONFIG || {};
  var THEMES = window.THEMES || [];
  var API = (CFG.loveApi || '').replace(/\/+$/, '');
  var params = new URLSearchParams(location.search);
  var EMBED = params.has('embed');
  var FORCE_THEME = params.get('theme');
  var root = document.documentElement;
  if (EMBED) root.classList.add('embed');

  var $ = function (s) { return document.querySelector(s); };
  var stage = $('#stage');
  var els = { ui: $('#ui'), love: $('#love'), count: $('#count'), pos: $('#pos'), toast: $('#toast'), sr: $('#sr') };
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var quotes = [];
  var looks = [];          // theme per quote (index-aligned)
  var cur = -1;
  var curEl = null;
  var navToken = 0;
  var counts = {};
  var loved = new Set(readJSON('quotes:loved', []));

  /* ------------------------------------------------------------------ helpers */

  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function writeJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode */ } }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function norm(w) { return w.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); }
  function slug(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function compact(n) { return n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n); }

  // Small seeded generator so a given quote always looks the same.
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ------------------------------------------------------------------ data */

  function normalise(list) {
    var seen = {};
    return list.map(function (raw, i) {
      var q = typeof raw === 'string' ? { text: raw } : raw;
      var text = String(q.text || q.quote || '').trim();
      var id = q.id ? String(q.id) : slug((q.author ? q.author + ' ' : '') + text.split(/\s+/).slice(0, 6).join(' ')) || String(i + 1);
      if (seen[id]) id = id + '-' + (i + 1);
      seen[id] = true;
      return { id: id, text: text, author: q.author || '', source: q.source || '', em: q.em || '', theme: q.theme || '', tags: q.tags || [] };
    }).filter(function (q) { return q.text; });
  }

  // Walk the looks in a fixed shuffled order so every look appears before any repeats
  // and neighbours differ. Looks with a word limit are skipped for quotes that are too long.
  function assignLooks() {
    var rnd = mulberry(20261208);
    var order = THEMES.map(function (_, i) { return i; });
    for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = order[i]; order[i] = order[j]; order[j] = t; }
    var ptr = 0;
    looks = quotes.map(function (q) {
      var forced = pickTheme(q.theme);
      if (forced) return forced;
      var words = q.text.split(/\s+/).length;
      for (var tries = 0; tries < order.length; tries++) {
        var th = THEMES[order[ptr % order.length]];
        ptr++;
        if (!th.maxWords || words <= th.maxWords) return th;
      }
      return THEMES[0];
    });
  }
  function pickTheme(key) {
    if (!key) return null;
    var n = parseInt(key, 10);
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === key) return THEMES[i];
    return !isNaN(n) && THEMES[n - 1] ? THEMES[n - 1] : null;
  }

  /* ------------------------------------------------------------------ emphasis */

  var STRAT = {
    none: function () { return null; },
    head: function (n) { return n > 1 ? [0, 1] : null; },
    tail: function (n) { if (n === 1) return [0, 1]; var k = Math.max(1, Math.min(4, Math.round(n * 0.34))); return [n - k, n]; },
    half: function (n) { return n > 1 ? [Math.ceil(n / 2), n] : null; },
    longest: function (n, w) {
      if (n < 3) return STRAT.tail(n);
      var best = 0, len = 0;
      w.forEach(function (x, i) { var l = norm(x).length; if (l > len) { len = l; best = i; } });
      return [best, best + 1];
    },
    lead: function (n, w) {
      if (n === 1) return [0, 1];
      for (var i = 0; i < Math.min(n - 1, 4); i++) if (/[,:;!?.—–-]$/.test(w[i])) return [0, i + 1];
      return [0, n > 4 ? 2 : 1];
    },
  };
  var STRUCTURAL = { half: 1, lead: 1 };   // these shape the layout, so quotes.json "em" is ignored

  function emRange(q, strat, words) {
    var n = words.length;
    if (strat === 'none') return null;
    if (q.em && !STRUCTURAL[strat]) {
      var t = q.em.trim().split(/\s+/).map(norm), nw = words.map(norm);
      for (var i = 0; i + t.length <= n; i++) {
        var ok = true;
        for (var k = 0; k < t.length; k++) if (nw[i + k] !== t[k]) { ok = false; break; }
        if (ok && t.length < n) return [i, i + t.length];
      }
    }
    return (STRAT[strat] || STRAT.none)(n, words);
  }

  /* ------------------------------------------------------------------ poster */

  var VARS = ['bg', 'fg', 'dim', 'accent', 'accent2', 'head', 'font', 'font2', 'fw', 'ls', 'lh', 'tt', 'ta', 'vj', 'fs', 'box', 'rpad', 'heart', 'cloud'];

  function buildQT(q, th) {
    var words = q.text.split(/\s+/), n = words.length;
    var r = emRange(q, th.em || 'none', words);
    var qt = el('div', 'qt'), holder = qt;
    words.forEach(function (w, i) {
      if (r && i === r[0]) { holder = el('span', 'em'); qt.appendChild(holder); }
      var s = el('span', 'w');
      s.style.setProperty('--i', i);
      if (th.dot && i === n - 1 && /\.$/.test(w)) { s.textContent = w.slice(0, -1); s.appendChild(el('i', 'dot')); }
      else s.textContent = w;
      holder.appendChild(s);
      if (r && i === r[1] - 1) holder = qt;
      if (i < n - 1) holder.appendChild(document.createTextNode(' '));
    });
    return { qt: qt, words: words, range: r };
  }

  function svgEl(html, cls) {
    var d = el('span', cls);
    d.innerHTML = html;
    return d;
  }

  var CURSOR = [
    'w..........', 'ww.........', 'wkw........', 'wkkw.......', 'wkkkw......', 'wkkkkw.....', 'wkkkkkw....', 'wkkkkkkw...',
    'wkkkkkkkw..', 'wkkkkkkkkw.', 'wkkkkkkkkkw', 'wkkkkkwwwww', 'wkkwkkw....', 'wkw.wkkw...', 'ww..wkkw...', 'w....wkkw..',
    '.....wkkw..', '......ww...'];
  function cursorSVG() {
    var rects = '';
    CURSOR.forEach(function (row, y) {
      for (var x = 0; x < row.length; x++) {
        var c = row[x];
        if (c === 'w' || c === 'k') rects += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02" fill="' + (c === 'w' ? '#fff' : '#000') + '"/>';
      }
    });
    return '<svg viewBox="0 0 11 18" shape-rendering="crispEdges" aria-hidden="true">' + rects + '</svg>';
  }

  function starShadows(seed) {
    var rnd = mulberry(seed), out = [];
    for (var i = 0; i < 110; i++) {
      var x = (rnd() * 100).toFixed(2), y = (rnd() * 100).toFixed(2), a = (0.35 + rnd() * 0.65).toFixed(2), s = rnd() > 0.88 ? 1.5 : 0;
      out.push(x + 'vw ' + y + 'vh 0 ' + s + 'px rgba(255,255,255,' + a + ')');
    }
    return out.join(',');
  }

  var DECO = {
    dots: function () { return el('div', 'deco d-dots'); },
    grid: function () { return el('div', 'deco d-grid'); },
    cursor: function () { return svgEl(cursorSVG(), 'deco d-cursor'); },
    stripes: function () { return el('div', 'deco d-stripes'); },
    emoticons: function () { return el('div', 'deco flow d-emo', ':) :D :{ :* ;) :P >:['); },
    smudge: function () { var d = el('div', 'deco d-smudge'); d.appendChild(el('i')); d.appendChild(el('i')); return d; },
    sphere: function () { var d = el('div', 'deco d-sphere'); d.appendChild(el('i')); return d; },
    clouds: function () { var d = el('div', 'deco d-clouds'); d.appendChild(el('i', 'c2')); d.appendChild(el('i', 'c1')); return d; },
    sun: function () { return el('div', 'deco d-sun'); },
    stars: function (q) { var d = el('div', 'deco d-stars'); var i = el('i'); i.style.boxShadow = starShadows(hash(q.id)); d.appendChild(i); return d; },
    moon: function () { return el('div', 'deco d-moon'); },
    mesh: function () { var d = el('div', 'deco d-mesh'); for (var i = 0; i < 4; i++) d.appendChild(el('i')); return d; },
    grain: function () { return el('div', 'deco d-grain'); },
    qmark: function () { return el('div', 'deco d-qmark', '“'); },
    graph: function () { return el('div', 'deco d-graph'); },
    chalk: function () { return el('div', 'deco d-chalk'); },
    scan: function () { return el('div', 'deco d-scan'); },
  };

  function byLine(q, opts) {
    if (!q.author && !q.source) return null;
    var by = el('footer', 'by');
    if (q.author) {
      var name = el('span', 'name');
      if (opts && opts.splitFirst) {
        var parts = q.author.split(' ');
        name.appendChild(el('b', null, parts[0]));
        if (parts.length > 1) name.appendChild(document.createTextNode(' ' + parts.slice(1).join(' ')));
      } else name.textContent = q.author;
      by.appendChild(name);
    }
    if (q.source && !(opts && opts.noSource)) by.appendChild(el('span', 'src', q.source));
    return by;
  }

  function asterisk() {
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 3V97M3 50H97M17 17L83 83M83 17L17 83" fill="none" stroke="currentColor" stroke-width="13"/></svg>';
  }

  var LAYOUT = {
    stack: function (c) { return { after: [byLine(c.q)] }; },
    split: function (c) { return { after: [byLine(c.q)] }; },
    centered: function (c) { return { after: [byLine(c.q)] }; },
    sky: function (c) { return { after: [byLine(c.q)] }; },
    brutal: function (c) { return { after: [byLine(c.q, { noSource: true })] }; },

    purpose: function (c) {
      var head = el('header', 'head');
      head.appendChild(el('span', null, c.q.source || 'Quote'));
      head.appendChild(el('i'));
      head.appendChild(el('span', null, (c.q.tags && c.q.tags[0]) || 'Collection'));
      head.appendChild(el('i'));
      head.appendChild(el('span', null, c.n + ' / ' + c.total));
      var first = c.words[0] || '';
      var badge = svgEl(asterisk(), 'badge');
      if (c.words.length > 1 && norm(first).length <= 5) c.qt.insertBefore(badge, c.qt.firstChild);
      else { badge.className = 'badge small'; head.appendChild(badge); }
      var mark = el('span', 'mark', String(c.n));
      var lastW = c.qt.querySelectorAll('.w'); if (lastW.length) lastW[lastW.length - 1].appendChild(mark);
      return { before: [head], after: [byLine(c.q, { splitFirst: true, noSource: true })] };
    },

    swiss: function (c) {
      var head = el('header', 'head');
      var a = el('div', 'a', c.q.author || 'Anonymous');
      var b = el('div', 'b', c.q.source || (c.q.tags && c.q.tags[0]) || 'Quote');
      var n = el('div', 'n', 'No. ' + pad2(c.n));
      head.append(a, b, n);
      return { before: [head] };
    },

    highlight: function (c) {
      var by = byLine(c.q, { noSource: true });
      if (by) by.classList.add('btn');
      return { after: [by] };
    },

    halftone: function (c) {
      if (!c.q.author && !c.q.source) return {};
      var cap = el('footer', 'cap');
      cap.appendChild(el('span', null, c.q.source || ''));
      cap.appendChild(el('span', null, c.q.author || ''));
      return { after: [cap] };
    },

    condensed: function (c) {
      var side = el('aside', 'side');
      [c.q.author, c.q.source, 'No. ' + pad2(c.n) + ' of ' + c.total].forEach(function (t) { if (t) side.appendChild(el('p', null, t)); });
      return { row: side };
    },

    terminal: function (c) {
      var t = el('div', 'term');
      t.appendChild(document.createTextNode('quotes:~$ '));
      t.appendChild(el('b', null, 'cat ' + c.q.id + '.txt'));
      var by = byLine(c.q);
      return { before: [t], after: [by] };
    },

    news: function (c) {
      var m = el('header', 'mast');
      m.appendChild(el('span', null, c.q.author || 'Anonymous'));
      m.appendChild(el('span', null, 'No. ' + pad2(c.n)));
      m.appendChild(el('span', null, c.q.source || ''));
      return { before: [m] };
    },
  };

  function buildPoster(q, th, i) {
    var p = el('article', 'poster');
    p.dataset.l = th.layout;
    p.dataset.t = th.id;
    p.setAttribute('aria-label', 'Quote ' + (i + 1) + ' of ' + quotes.length);
    VARS.forEach(function (k) { if (th[k] != null) p.style.setProperty('--' + k, th[k]); });
    if (th.vars) Object.keys(th.vars).forEach(function (k) { p.style.setProperty(k, th.vars[k]); });
    var ta = th.ta || 'left';
    p.style.setProperty('--ai', ta === 'center' ? 'center' : ta === 'right' ? 'flex-end' : 'flex-start');
    var fx = ['outline', 'neon', 'marker', 'glow'].filter(function (k) { return th[k]; });
    if (fx.length) p.dataset.fx = fx.join(' ');
    if (th.rpad) p.dataset.rpad = '1';
    if (th.bleed) p.dataset.bleed = '1';

    var built = buildQT(q, th);
    var ctx = { q: q, th: th, n: i + 1, total: quotes.length, qt: built.qt, words: built.words };
    var lay = (LAYOUT[th.layout] || LAYOUT.stack)(ctx);

    var slot = el('div', 'slot');
    var bq = el('blockquote', 'q');
    bq.appendChild(built.qt);
    slot.appendChild(bq);

    var flows = [];
    (th.deco || []).forEach(function (k) {
      var d = DECO[k] && DECO[k](q, th);
      if (!d) return;
      if (d.classList.contains('flow')) flows.push(d); else p.appendChild(d);
    });
    (lay.before || []).forEach(function (n) { if (n) p.appendChild(n); });
    if (lay.row) {
      var row = el('div', 'row');
      row.append(slot, lay.row);
      p.appendChild(row);
    } else p.appendChild(slot);
    (lay.after || []).forEach(function (n) { if (n) p.appendChild(n); });
    flows.forEach(function (n) { p.appendChild(n); });
    return p;
  }

  /* ------------------------------------------------------------------ fitting */

  function fit(p, th) {
    var slot = p.querySelector('.slot'), q = p.querySelector('.q');
    if (!slot || !q) return;
    var H = slot.clientHeight, W = slot.clientWidth;
    if (!H || !W) return;
    var bleed = th.bleed || 1;
    var lo = 10, hi = Math.max(16, Math.min(H, W) * (th.max || 0.5));
    function ok(s) {
      q.style.fontSize = s + 'px';
      return q.scrollWidth <= q.clientWidth + 1 && q.offsetHeight <= H * bleed + 1;
    }
    if (ok(hi)) { return; }
    while (hi - lo > 0.5) {
      var mid = (lo + hi) / 2;
      if (ok(mid)) lo = mid; else hi = mid;
    }
    q.style.fontSize = lo + 'px';
  }

  /* ------------------------------------------------------------------ fonts */

  function fontsFor(th, q) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var sample = (q.text + ' ' + q.author + ' ' + q.source).slice(0, 200);
    var fam = [th.font, th.font2].filter(Boolean);
    var jobs = fam.map(function (f, i) {
      var weight = i === 0 ? (th.fw || 400) : 500;
      return document.fonts.load((th.fs === 'italic' ? 'italic ' : '') + weight + ' 32px ' + f, sample).catch(function () {});
    });
    if (th.vars && th.vars['--emfs'] === 'italic') jobs.push(document.fonts.load('italic ' + (th.fw || 400) + ' 32px ' + th.font, sample).catch(function () {}));
    return Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 900); })]);
  }

  /* ------------------------------------------------------------------ show */

  function show(i, dir, opts) {
    opts = opts || {};
    if (!quotes.length) return;
    i = (i + quotes.length) % quotes.length;
    var token = ++navToken;
    var q = quotes[i];
    var th = opts.theme || FORCE_THEME && pickTheme(FORCE_THEME) || looks[i];

    fontsFor(th, q).then(function () {
      if (token !== navToken) return;
      var old = curEl;
      stage.querySelectorAll('.poster').forEach(function (n) { if (n !== old) n.remove(); });

      var p = buildPoster(q, th, i);
      p.dataset.theme = th.id;
      if (old && !EMBED) p.classList.add(REDUCED ? 'enter-fade' : dir < 0 ? 'enter-prev' : 'enter-next');
      stage.appendChild(p);
      fit(p, th);
      curEl = p;
      cur = i;
      p.__theme = th;

      if (old) {
        var done = function () { old.remove(); };
        if (EMBED) done();
        else { p.addEventListener('animationend', function h(e) { if (e.target === p) { p.removeEventListener('animationend', h); done(); } }); setTimeout(done, 1500); }
      }

      applyChrome(th, q, i);
      announce(q, i);
      if (!opts.keepHash && !EMBED) history.replaceState(null, '', '#' + q.id);
      prefetch(i);
    });
  }

  function prefetch(i) {
    [1, -1, 2].forEach(function (d) {
      var j = (i + d + quotes.length) % quotes.length;
      fontsFor(looks[j], quotes[j]);
    });
  }

  function applyChrome(th, q, i) {
    var ui = th.ui || {};
    var bg = ui.bg || (/^#/.test(th.bg) ? th.bg : '#111');
    var fg = ui.fg || th.fg;
    root.style.setProperty('--ui', fg);
    root.style.setProperty('--uibg', bg);
    root.style.setProperty('--heart', th.heart || '#ff3b5c');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', bg);
    els.pos.textContent = (i + 1) + ' / ' + quotes.length;
    renderLove();
  }

  function announce(q, i) {
    els.sr.textContent = '“' + q.text + '”' + (q.author ? ', ' + q.author : '') + '. ' + (i + 1) + ' of ' + quotes.length + '.';
  }

  function go(d) { show(cur + d, d); }
  function randomQuote() {
    if (quotes.length < 2) return;
    var j; do { j = Math.floor(Math.random() * quotes.length); } while (j === cur);
    show(j, j > cur ? 1 : -1);
  }
  function reroll() {
    if (cur < 0 || THEMES.length < 2) return;
    var q = quotes[cur], now = curEl && curEl.__theme, words = q.text.split(/\s+/).length;
    var pool = THEMES.filter(function (t) { return t !== now && (!t.maxWords || words <= t.maxWords); });
    var th = pool[Math.floor(Math.random() * pool.length)];
    show(cur, 1, { theme: th, keepHash: true });
  }

  /* ------------------------------------------------------------------ love */

  function renderLove() {
    if (cur < 0) return;
    var id = quotes[cur].id, on = loved.has(id), n = counts[id] || 0;
    els.love.setAttribute('aria-pressed', on ? 'true' : 'false');
    els.love.classList.toggle('on', on);
    els.count.textContent = API && n > 0 ? compact(n) : '';
    els.love.setAttribute('aria-label', (on ? 'Remove your love from this quote' : 'Love this quote') + (API && n ? ', ' + n + ' so far' : ''));
  }

  function burst(x, y, big) {
    if (REDUCED) return;
    var n = big ? 9 : 7;
    for (var i = 0; i < n; i++) {
      var h = el('span', 'pop');
      h.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
      h.style.left = x + 'px'; h.style.top = y + 'px';
      h.style.setProperty('--dx', (Math.random() * 120 - 60).toFixed(0) + 'px');
      h.style.setProperty('--dy', (-(80 + Math.random() * 120)).toFixed(0) + 'px');
      h.style.setProperty('--rot', (Math.random() * 60 - 30).toFixed(0) + 'deg');
      h.style.setProperty('--s', (0.6 + Math.random() * (big ? 1.4 : 0.8)).toFixed(2));
      h.style.animationDelay = (i * 25) + 'ms';
      document.body.appendChild(h);
      setTimeout(function (n) { n.remove(); }.bind(null, h), 1400);
    }
  }

  function love(want, at) {
    if (cur < 0) return;
    var id = quotes[cur].id, has = loved.has(id);
    if (want === undefined) want = !has;
    if (want === has) { if (at) burst(at.x, at.y, true); return; }
    if (want) {
      loved.add(id); counts[id] = (counts[id] || 0) + 1;
      var r = els.love.getBoundingClientRect();
      burst(at ? at.x : r.left + r.width / 2, at ? at.y : r.top, !!at);
    } else {
      loved.delete(id); counts[id] = Math.max(0, (counts[id] || 0) - 1);
    }
    writeJSON('quotes:loved', Array.from(loved));
    renderLove();
    els.love.classList.remove('pulse'); void els.love.offsetWidth; els.love.classList.add('pulse');

    if (!API) return;
    fetch(API + '/?k=' + encodeURIComponent(id) + '&d=' + (want ? 1 : -1), { method: 'POST' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (typeof j.count === 'number') { counts[id] = j.count; if (quotes[cur] && quotes[cur].id === id) renderLove(); } })
      .catch(function () { /* offline: the local count stays */ });
  }

  function loadCounts() {
    if (!API || EMBED) return;
    fetch(API + '/').then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.counts) { counts = j.counts; renderLove(); }
    }).catch(function () {});
  }

  /* ------------------------------------------------------------------ share + toast */

  var toastTimer;
  function toast(msg, ms) {
    els.toast.textContent = msg;
    els.toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('on'); }, ms || 2200);
  }

  function share() {
    if (cur < 0) return;
    var q = quotes[cur];
    var url = location.href.split('#')[0] + '#' + q.id;
    var text = '“' + q.text + '”' + (q.author ? ' — ' + q.author : '');
    if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
      navigator.share({ title: 'Quotes by Rodolfo Caldeira', text: text, url: url }).catch(function () {});
      return;
    }
    var done = function () { toast('Link copied'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { toast(url, 4000); });
    else toast(url, 4000);
  }

  /* ------------------------------------------------------------------ input */

  function bind() {
    $('#prev').addEventListener('click', function () { go(-1); });
    $('#next').addEventListener('click', function () { go(1); });
    els.love.addEventListener('click', function () { love(); });
    $('#look').addEventListener('click', reroll);
    $('#share').addEventListener('click', share);

    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var k = e.key;
      if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); go(1); }
      else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); go(-1); }
      else if (k === 'ArrowUp') { e.preventDefault(); love(); }
      else if (k === 'ArrowDown') { e.preventDefault(); reroll(); }
      else if (k === ' ' && !(e.target && e.target.closest && e.target.closest('button'))) { e.preventDefault(); go(e.shiftKey ? -1 : 1); }
      else if (k === 'Home') { e.preventDefault(); show(0, -1); }
      else if (k === 'End') { e.preventDefault(); show(quotes.length - 1, 1); }
      else if (k === 'r' || k === 'R') randomQuote();
      else if (k === 'l' || k === 'L') love();
      else if (k === 't' || k === 'T') reroll();
      else if (k === 'c' || k === 'C') share();
    });

    // Double-click or double-tap the poster to love it.
    stage.addEventListener('dblclick', function (e) { love(true, { x: e.clientX, y: e.clientY }); });

    // Swipe on touch screens.
    var sx = 0, sy = 0, st = 0, lastTap = 0;
    stage.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - st < 700) { go(dx < 0 ? 1 : -1); return; }
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        var now = Date.now();
        if (now - lastTap < 320) { love(true, { x: t.clientX, y: t.clientY }); lastTap = 0; } else lastTap = now;
      }
    }, { passive: true });

    // Wheel / trackpad: one step per gesture.
    var wheelLock = 0;
    window.addEventListener('wheel', function (e) {
      var now = Date.now();
      if (now < wheelLock || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 30) return;
      wheelLock = now + 900;
      go((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) > 0 ? 1 : -1);
    }, { passive: true });

    window.addEventListener('hashchange', function () {
      var i = indexFromHash();
      if (i >= 0 && i !== cur) show(i, i > cur ? 1 : -1, { keepHash: true });
    });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { if (curEl && curEl.__theme) { var q = curEl.querySelector('.q'); q.style.fontSize = ''; fit(curEl, curEl.__theme); } }, 80);
    });
    if (document.fonts && document.fonts.addEventListener) {
      document.fonts.addEventListener('loadingdone', function () { if (curEl && curEl.__theme) fit(curEl, curEl.__theme); });
    }
  }

  function indexFromHash() {
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (!h) return -1;
    for (var i = 0; i < quotes.length; i++) if (quotes[i].id === h) return i;
    var n = parseInt(h, 10);
    return !isNaN(n) && n >= 1 && n <= quotes.length ? n - 1 : -1;
  }

  /* ------------------------------------------------------------------ boot */

  function fail(msg) {
    var p = el('article', 'poster');
    p.dataset.l = 'centered';
    p.style.setProperty('--bg', '#1233f0'); p.style.setProperty('--fg', '#fff');
    p.style.setProperty('--font', '"Inter Tight", system-ui, sans-serif'); p.style.setProperty('--fw', '700');
    p.style.setProperty('--lh', '1'); p.style.setProperty('--ta', 'left'); p.style.setProperty('--ai', 'flex-start');
    var s = el('div', 'slot'), b = el('blockquote', 'q'), t = el('div', 'qt', msg);
    b.appendChild(t); s.appendChild(b); p.appendChild(s); stage.appendChild(p);
    b.style.fontSize = 'clamp(24px, 6vmin, 64px)';
    els.ui.hidden = true;
  }

  function boot() {
    bind();
    fetch('quotes.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        quotes = normalise(Array.isArray(data) ? data : data.quotes || []);
        if (!quotes.length) return fail('No quotes yet. Add some to quotes.json.');
        assignLooks();
        var start = indexFromHash();
        var qp = params.get('q');
        if (qp) { for (var i = 0; i < quotes.length; i++) if (quotes[i].id === qp || String(i + 1) === qp) start = i; }
        if (start < 0) start = CFG.startRandom === false ? 0 : Math.floor(Math.random() * quotes.length);
        show(start, 1, { keepHash: indexFromHash() >= 0 });
        loadCounts();
        hint();
      })
      .catch(function () { fail('Could not load quotes.json. If you opened index.html from disk, serve the folder instead: python3 -m http.server'); });
  }

  function hint() {
    if (EMBED) return;
    var seen = readJSON('quotes:hint', false);
    if (seen) return;
    var touch = window.matchMedia('(pointer: coarse)').matches;
    setTimeout(function () { toast(touch ? 'Swipe to browse. Double-tap to love.' : '← → browse   ↑ love   ↓ new look', 5200); writeJSON('quotes:hint', true); }, 2200);
  }

  boot();
})();
