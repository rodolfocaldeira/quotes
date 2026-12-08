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
  var els = { ui: $('#ui'), love: $('#love'), count: $('#count'), pos: $('#pos'), tone: $('#tone'), toast: $('#toast'), sr: $('#sr') };
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var quotes = [];
  var looks = [];          // look per quote (index-aligned)
  var range = null;        // { min, max } of the dated quotes, for the timeline
  var cur = -1;
  var curEl = null;
  var navToken = 0;
  var counts = {};
  var loved = new Set(readJSON('quotes:loved', []));
  var TONES = ['all', 'dark', 'light'];
  var TONE_TEXT = { all: 'All looks', dark: 'Dark looks only', light: 'Light looks only' };
  var tone = readJSON('quotes:tone', 'all');
  if (TONES.indexOf(tone) < 0) tone = 'all';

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
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
  function compact(n) { return n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n); }

  // Small seeded generator so a given set of quotes always gets the same looks.
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------------ attribution
     Every part is optional:
       author      a person
       origin      a tradition, for proverbs ("Japanese" -> "Japanese proverb")
       kind        "proverb" (or lyric, saying...): shown as a tag, or as the name when there is no author
       source      title of the book, speech, poem... (string, or { title, type, year })
       sourceType  book | speech | poem | essay | article | paper | letter | play | film | song | interview...
       year        2005, -399 (BC), or text like "c. 170 AD"                                             */

  var ITALIC = { book: 1, film: 1, play: 1, album: 1, journal: 1, magazine: 1 };

  function parseYear(y) {
    if (y == null || y === '') return null;
    if (typeof y === 'number') return y;
    var m = String(y).match(/(-?\d{1,4})\s*(bce|bc|ce|ad)?/i);
    if (!m) return null;
    var n = parseInt(m[1], 10);
    if (m[2] && /^b/i.test(m[2])) n = -Math.abs(n);
    return n;
  }
  function yearLabel(y) {
    if (y == null || y === '') return '';
    if (typeof y === 'string') return y;
    return y < 0 ? (-y) + ' BC' : y < 1000 ? y + ' AD' : String(y);
  }

  function makeCite(q) {
    var kind = String(q.kind || '').trim().toLowerCase();
    if (kind === 'quote') kind = '';
    var src = q.source && typeof q.source === 'object' ? q.source : { title: q.source };
    var type = String(q.sourceType || src.type || '').trim().toLowerCase();
    var yearRaw = q.year != null && q.year !== '' ? q.year : src.year;
    var name = q.author || '';
    if (!name && q.origin) name = q.origin + ' ' + (kind || 'proverb');
    else if (!name && kind) name = cap(kind);
    var tag = q.author && kind ? cap(kind) : '';
    return {
      name: name, tag: tag, kindLabel: cap(kind) || 'Quote',
      title: src.title ? String(src.title) : '', type: type, typeLabel: cap(type), italic: !!ITALIC[type],
      yearNum: parseYear(yearRaw), yearText: yearLabel(yearRaw),
    };
  }

  function srcEl(c) {
    var s = el('span', 'src' + (c.italic ? ' it' : ''));
    if (c.typeLabel) s.appendChild(el('span', 'stype', c.typeLabel));
    s.appendChild(el('cite', null, c.title));
    return s;
  }

  /* ------------------------------------------------------------------ timeline
     A rule from the oldest to the newest dated quote. The scale is logarithmic in
     "years before the newest", so antiquity and the last century both stay readable. */

  var TICKS = [-500, 0, 1000, 1800, 1900, 2000];

  function timePos(y) { return 1 - Math.log1p(range.max - y) / Math.log1p(range.max - range.min); }

  function timeline(q, opts) {
    var y = q.cite.yearNum;
    if (!range || y == null) return null;
    var p = Math.max(0, Math.min(1, timePos(y)));
    var t = el('div', 'tl');
    t.setAttribute('role', 'img');
    t.setAttribute('aria-label', 'Timeline: ' + (q.cite.yearText || yearLabel(y)) + ', between ' + yearLabel(range.min) + ' and ' + yearLabel(range.max));
    var track = el('div', 'tl-track');
    track.appendChild(el('i', 'tl-rule'));
    TICKS.forEach(function (ty) {
      if (ty <= range.min || ty >= range.max) return;
      var k = el('i', 'tl-tick'); k.style.left = (timePos(ty) * 100).toFixed(2) + '%'; track.appendChild(k);
    });
    var dot = el('i', 'tl-dot'); dot.style.left = (p * 100).toFixed(2) + '%'; track.appendChild(dot);
    var lab = el('span', 'tl-y' + (p < 0.14 ? ' l' : p > 0.86 ? ' r' : ''), q.cite.yearText || yearLabel(y));
    lab.style.left = (p * 100).toFixed(2) + '%';
    track.appendChild(lab);
    t.appendChild(track);
    if (!opts || !opts.noEnds) {
      var ends = el('div', 'tl-ends');
      ends.appendChild(el('span', null, yearLabel(range.min)));
      ends.appendChild(el('span', null, yearLabel(range.max)));
      t.appendChild(ends);
    }
    return t;
  }

  /* ------------------------------------------------------------------ data */

  function normalise(list) {
    var seen = {};
    var out = list.map(function (raw, i) {
      var q = typeof raw === 'string' ? { text: raw } : raw;
      var text = String(q.text || q.quote || '').trim();
      var id = q.id ? String(q.id) : slug((q.author ? q.author + ' ' : '') + text.split(/\s+/).slice(0, 6).join(' ')) || String(i + 1);
      if (seen[id]) id = id + '-' + (i + 1);
      seen[id] = true;
      var n = { id: id, text: text, author: q.author || '', source: q.source, em: q.em || '', theme: q.theme || '', tags: q.tags || [],
        origin: q.origin, kind: q.kind, sourceType: q.sourceType, year: q.year };
      n.cite = makeCite(n);
      return n;
    }).filter(function (q) { return q.text; });

    var years = out.map(function (q) { return q.cite.yearNum; }).filter(function (y) { return y != null; });
    var min = Math.min.apply(null, years), max = Math.max.apply(null, years);
    range = years.length >= 2 && min !== max ? { min: min, max: max } : null;
    return out;
  }

  function pool() {
    var p = THEMES.filter(function (t) { return tone === 'all' || t.tone === tone; });
    return p.length ? p : THEMES;
  }

  // Walk the looks in a fixed shuffled order so every look appears before any repeats
  // and neighbours differ. Looks with a word limit are skipped for quotes that are too long.
  function assignLooks() {
    var list = pool();
    var rnd = mulberry(20261208);
    var order = list.map(function (_, i) { return i; });
    for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = order[i]; order[i] = order[j]; order[j] = t; }
    var ptr = 0;
    looks = quotes.map(function (q) {
      var forced = pickTheme(q.theme);
      if (forced) return forced;
      var words = q.text.split(/\s+/).length;
      for (var tries = 0; tries < order.length; tries++) {
        var th = list[order[ptr % order.length]];
        ptr++;
        if (!th.maxWords || words <= th.maxWords) return th;
      }
      return list.reduce(function (a, b) { return (b.maxWords || 1e9) > (a.maxWords || 1e9) ? b : a; }, list[0]);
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
  };
  var STRUCTURAL = { half: 1 };   // shapes the layout, so quotes.json "em" is ignored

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

  var VARS = ['bg', 'fg', 'dim', 'accent', 'accent2', 'head', 'bandfg', 'dot', 'line', 'font', 'fw', 'ls', 'lh', 'tt', 'rpad', 'heart'];

  function buildQT(q, th) {
    var words = q.text.split(/\s+/), n = words.length;
    var r = emRange(q, th.em || 'none', words);
    var qt = el('div', 'qt'), holder = qt;
    words.forEach(function (w, i) {
      if (r && i === r[0]) { holder = el('span', 'em'); qt.appendChild(holder); }
      var s = el('span', 'w', w);
      s.style.setProperty('--i', i);
      holder.appendChild(s);
      if (r && i === r[1] - 1) holder = qt;
      if (i < n - 1) holder.appendChild(document.createTextNode(' '));
    });
    return { qt: qt, words: words };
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
  function asterisk() {
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 3V97M3 50H97M17 17L83 83M83 17L17 83" fill="none" stroke="currentColor" stroke-width="13"/></svg>';
  }

  var DECO = {
    dots: function () { return el('div', 'deco d-dots'); },
    grid: function () { return el('div', 'deco d-grid'); },
    cursor: function () { var d = el('span', 'deco d-cursor'); d.innerHTML = cursorSVG(); return d; },
  };

  // The name line: author, or origin + kind for proverbs. `splitFirst` colours the first word.
  function nameEl(c, splitFirst) {
    if (!c.name && !c.tag) return null;
    var by = el('div', 'by');
    if (c.name) {
      var name = el('span', 'name');
      if (splitFirst) {
        var parts = c.name.split(' ');
        name.appendChild(el('b', null, parts[0]));
        if (parts.length > 1) name.appendChild(document.createTextNode(' ' + parts.slice(1).join(' ')));
      } else name.textContent = c.name;
      by.appendChild(name);
    }
    if (c.tag) by.appendChild(el('span', 'tag', c.tag));
    return by;
  }

  // Source + year, as one line.
  function metaEl(c) {
    if (!c.title && !c.yearText) return null;
    var m = el('div', 'meta');
    if (c.title) m.appendChild(srcEl(c));
    if (c.yearText) m.appendChild(el('span', 'yr', c.yearText));
    return m;
  }

  // The caption row at the bottom of a poster: name, source and year, timeline.
  function foot(q, opts) {
    opts = opts || {};
    var parts = [nameEl(q.cite, opts.splitFirst), opts.noMeta ? null : metaEl(q.cite), opts.noTL ? null : timeline(q)].filter(Boolean);
    if (!parts.length) return null;
    var f = el('footer', 'foot');
    parts.forEach(function (p) { f.appendChild(p); });
    return f;
  }

  var LAYOUT = {
    // Header strip (source, year, number), huge caps, badge, name and timeline underneath.
    purpose: function (c) {
      var q = c.q, cite = q.cite;
      var head = el('header', 'head');
      head.appendChild(cite.title ? srcEl(cite) : el('span', null, cite.kindLabel));
      head.appendChild(el('i'));
      head.appendChild(el('span', null, cite.yearText || (q.tags || []).filter(function (t) { return t !== 'to-review'; })[0] || 'Collection'));
      head.appendChild(el('i'));
      head.appendChild(el('span', null, c.n + ' / ' + c.total));
      var badge = el('span', 'badge'); badge.innerHTML = asterisk();
      if (c.words.length > 1 && norm(c.words[0]).length <= 5) c.qt.insertBefore(badge, c.qt.firstChild);
      else { badge.className = 'badge small'; head.appendChild(badge); }
      var mark = el('span', 'mark', String(c.n));
      var ws = c.qt.querySelectorAll('.w'); if (ws.length) ws[ws.length - 1].appendChild(mark);
      return { before: [head], after: [foot(q, { splitFirst: true, noMeta: true })] };
    },

    // Ruled header carries the whole citation; the rule underneath is the timeline.
    swiss: function (c) {
      var q = c.q, cite = q.cite;
      var head = el('header', 'head');
      var a = el('div', 'a');
      if (cite.name) a.appendChild(el('span', 'name', cite.name));
      if (cite.tag) a.appendChild(el('span', 'tag', cite.tag));
      var b = el('div', 'b'); if (cite.title) b.appendChild(srcEl(cite));
      var y = el('div', 'y', cite.yearText);
      var n = el('div', 'n', 'No. ' + pad2(c.n));
      head.append(a, b, y, n);
      var tl = timeline(q); if (tl) head.appendChild(tl);
      return { before: [head] };
    },

    // A band behind the closing words, connector dots, the name as a button.
    highlight: function (c) { var f = foot(c.q); if (f) f.classList.add('btn'); return { after: [f] }; },

    cursor: function (c) { return { after: [foot(c.q)] }; },
    ghost: function (c) { return { after: [foot(c.q)] }; },
  };

  function buildPoster(q, th, i) {
    var p = el('article', 'poster');
    p.dataset.l = th.layout;
    p.dataset.t = th.id;
    p.dataset.g = th.ground;
    p.setAttribute('aria-label', 'Quote ' + (i + 1) + ' of ' + quotes.length);
    VARS.forEach(function (k) { if (th[k] != null) p.style.setProperty('--' + k, th[k]); });
    if (th.rpad) p.dataset.rpad = '1';

    var built = buildQT(q, th);
    var ctx = { q: q, th: th, n: i + 1, total: quotes.length, qt: built.qt, words: built.words };
    var lay = (LAYOUT[th.layout] || LAYOUT.cursor)(ctx);

    var slot = el('div', 'slot');
    var bq = el('blockquote', 'q');
    bq.appendChild(built.qt);
    slot.appendChild(bq);

    (th.deco || []).forEach(function (k) { var d = DECO[k] && DECO[k](q, th); if (d) p.appendChild(d); });
    (lay.before || []).forEach(function (n) { if (n) p.appendChild(n); });
    p.appendChild(slot);
    (lay.after || []).forEach(function (n) { if (n) p.appendChild(n); });
    return p;
  }

  /* ------------------------------------------------------------------ fitting */

  // Find the biggest font size at which the quote still fits its slot.
  // `bleed` lets a look run that fraction of a line past the slot (the Swiss crop).
  function fit(p, th) {
    var slot = p.querySelector('.slot'), q = p.querySelector('.q');
    if (!slot || !q) return;
    var H = slot.clientHeight, W = slot.clientWidth;
    if (!H || !W) return;
    var lh = parseFloat(th.lh) || 1, bleed = th.bleed || 0;
    var lo = 10, hi = Math.max(16, Math.min(H, W) * (th.max || 0.5));
    function ok(s) {
      q.style.fontSize = s + 'px';
      return q.scrollWidth <= q.clientWidth + 1 && q.offsetHeight <= H + bleed * s * lh + 1;
    }
    if (ok(hi)) return;
    while (hi - lo > 0.5) {
      var mid = (lo + hi) / 2;
      if (ok(mid)) lo = mid; else hi = mid;
    }
    q.style.fontSize = lo + 'px';
  }

  /* ------------------------------------------------------------------ fonts */

  function fontsFor(th, q) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var sample = (q.text + ' ' + q.cite.name + ' ' + q.cite.title).slice(0, 240);
    var w = th.fw || 700;
    var jobs = [
      document.fonts.load(w + ' 32px ' + th.font, sample),
      document.fonts.load('italic ' + w + ' 32px ' + th.font, sample),
    ].map(function (p) { return p.catch(function () {}); });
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

      applyChrome(th, i);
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

  function applyChrome(th, i) {
    var ui = th.ui || {};
    var bg = ui.bg || th.bg;
    root.style.setProperty('--ui', ui.fg || th.fg);
    root.style.setProperty('--uibg', bg);
    root.style.setProperty('--heart', th.heart || '#ff3b5c');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', bg);
    els.pos.textContent = (i + 1) + ' / ' + quotes.length;
    renderLove();
  }

  function announce(q, i) {
    var c = q.cite, bits = [c.name, c.title ? (c.typeLabel ? c.typeLabel + ': ' : '') + c.title : '', c.yearText].filter(Boolean);
    els.sr.textContent = '“' + q.text + '”' + (bits.length ? ', ' + bits.join(', ') : '') + '. ' + (i + 1) + ' of ' + quotes.length + '.';
  }

  function go(d) { show(cur + d, d); }
  function randomQuote() {
    if (quotes.length < 2) return;
    var j; do { j = Math.floor(Math.random() * quotes.length); } while (j === cur);
    show(j, j > cur ? 1 : -1);
  }
  function reroll() {
    if (cur < 0) return;
    var q = quotes[cur], now = curEl && curEl.__theme, words = q.text.split(/\s+/).length;
    var list = pool().filter(function (t) { return t !== now && (!t.maxWords || words <= t.maxWords); });
    if (!list.length) return;
    show(cur, 1, { theme: list[Math.floor(Math.random() * list.length)], keepHash: true });
  }

  function cycleTone() {
    tone = TONES[(TONES.indexOf(tone) + 1) % TONES.length];
    writeJSON('quotes:tone', tone);
    assignLooks();
    renderTone();
    toast(TONE_TEXT[tone]);
    if (cur >= 0) show(cur, 1, { keepHash: true });
  }
  function renderTone() {
    els.tone.dataset.tone = tone;
    els.tone.setAttribute('aria-label', 'Looks: ' + TONE_TEXT[tone].toLowerCase() + '. Change');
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
    var text = '“' + q.text + '”' + (q.cite.name ? ' — ' + q.cite.name : '');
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
    els.tone.addEventListener('click', cycleTone);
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
      else if (k === 'd' || k === 'D') cycleTone();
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
    p.dataset.l = 'cursor';
    p.style.setProperty('--bg', '#1233f0'); p.style.setProperty('--fg', '#fff');
    p.style.setProperty('--font', '"Inter Tight", system-ui, sans-serif'); p.style.setProperty('--fw', '700');
    p.style.setProperty('--lh', '1');
    var s = el('div', 'slot'), b = el('blockquote', 'q'), t = el('div', 'qt', msg);
    b.appendChild(t); s.appendChild(b); p.appendChild(s); stage.appendChild(p);
    b.style.fontSize = 'clamp(24px, 6vmin, 64px)';
    els.ui.hidden = true;
  }

  function boot() {
    bind();
    renderTone();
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
    if (readJSON('quotes:hint2', false)) return;
    var touch = window.matchMedia('(pointer: coarse)').matches;
    setTimeout(function () { toast(touch ? 'Swipe to browse. Double-tap to love.' : '← → browse   ↑ love   ↓ new look   D dark or light', 5600); writeJSON('quotes:hint2', true); }, 2200);
  }

  boot();
})();
