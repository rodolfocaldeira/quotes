(function () {
  'use strict';

  var CFG = window.QUOTES_CONFIG || {};
  var API = (CFG.loveApi || '').replace(/\/+$/, '');
  var params = new URLSearchParams(location.search);
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PHONE = window.matchMedia('(max-width: 760px)');
  var NOW = new Date().getFullYear();
  var GLOWS = { ice: '126,232,250', amber: '255,179,92', rose: '255,122,168' };
  var MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var GLYPHS = '▒░▓01+/\\|*#<>=_-:.';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var body = document.body;

  var quotes = [], chapters = [], demo = null;
  var cur = -1, hot = 0, screen = 'today', daily = 0;
  var counts = {}, navToken = 0, minYear = -500;
  var loved = new Set(readJSON('quotes:loved', []));

  /* ------------------------------------------------------------------ helpers */

  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function writeJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode */ } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function slug(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48); }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function pad3(n) { return String(n).padStart(3, '0'); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
  function compact(n) { return n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n); }

  // Letters of a label cycle through glyphs and settle left to right.
  function scramble(el, final, dur) {
    dur = dur || 520;
    if (REDUCED) { el.textContent = final; return; }
    cancelAnimationFrame(el._r);
    var n = final.length, t0 = performance.now();
    function step(now) {
      var p = now - t0, o = '';
      for (var k = 0; k < n; k++) {
        var c = final[k];
        if (c === ' ') { o += ' '; continue; }
        o += p >= 120 + k * (dur / n) ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = o;
      if (p < 120 + dur + 40) el._r = requestAnimationFrame(step); else el.textContent = final;
    }
    el._r = requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------------ attribution
     Every part is optional:
       author      a person
       origin      a tradition, for proverbs ("Japanese" -> "Japanese proverb")
       kind        "proverb" (or lyric, saying...): shown as a tag, or as the name when there is no author
       source      title of the book, speech, poem... (string, or { title, type, year })
       sourceType  book | speech | poem | essay | article | paper | letter | play | film | song | interview...
       year        2005, -399 (BC), or text like "c. 170 AD"
       place       where it was said or written ("Rome")                                                  */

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
    return {
      name: name, tag: q.author && kind ? cap(kind) : '',
      title: src.title ? String(src.title) : '', typeLabel: cap(type),
      yearNum: parseYear(yearRaw), yearText: yearLabel(yearRaw), place: q.place ? String(q.place) : '',
    };
  }
  function srcHTML(c) {
    var bits = '';
    if (c.title) bits += (c.typeLabel ? '<span class="stype">' + esc(c.typeLabel) + '</span>' : '') + '<cite>' + esc(c.title) + '</cite>';
    if (c.yearText) bits += (c.title ? ' · ' : '') + esc(c.yearText);
    return bits;
  }

  /* ------------------------------------------------------------------ "why I kept it" */

  function parseKept(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return { y: v, m: null, k: v + 0.5 };
    var m = String(v).match(/^(\d{4})(?:-(\d{1,2}))?/);
    if (!m) return null;
    var y = +m[1], mo = m[2] ? +m[2] : null;
    return { y: y, m: mo, k: mo ? y + (mo - 1) / 12 + 0.04 : y + 0.5 };
  }
  function parseWhy(w) {
    if (!w || typeof w !== 'object') return null;
    var story = String(w.story || '').trim();
    var changed = (w.changed || []).map(String).filter(Boolean);
    var ask = String(w.ask || '').trim();
    if (!story && !changed.length && !ask) return null;
    return { kept: parseKept(w.kept), chapter: w.chapter ? String(w.chapter) : '', tags: (w.tags || []).map(String), story: story, changed: changed, ask: ask };
  }
  function normChapters(list) {
    var out = (list || []).filter(function (c) { return c && c.from != null && !isNaN(+c.from); }).map(function (c) {
      return { name: String(c.name || ''), id: c.id ? String(c.id) : slug(String(c.name || '')), from: +c.from, to: c.to != null ? +c.to : null };
    }).sort(function (a, b) { return a.from - b.from; });
    out.forEach(function (c, i) { if (c.to == null) c.to = out[i + 1] ? out[i + 1].from : NOW + 1; c.n = pad2(i + 1); });
    return out;
  }
  function chapterOf(why) {
    if (!why || !chapters.length) return -1;
    if (why.chapter) for (var i = 0; i < chapters.length; i++) if (chapters[i].id === why.chapter || chapters[i].name === why.chapter) return i;
    if (why.kept) for (var j = 0; j < chapters.length; j++) if (why.kept.k >= chapters[j].from && why.kept.k < chapters[j].to) return j;
    return -1;
  }
  function keptText(k) { return k ? (k.m ? MO[k.m - 1] + ' ' : '') + k.y : ''; }
  // The span of years the "my life" lane covers: the chapters, or just the dates that were kept.
  function lifeRange() {
    if (chapters.length) return { a: chapters[0].from, b: chapters[chapters.length - 1].to };
    var ks = quotes.filter(function (q) { return q.why && q.why.kept; }).map(function (q) { return q.why.kept.k; });
    if (!ks.length) return null;
    return { a: Math.floor(Math.min.apply(null, ks)) - 1, b: Math.ceil(Math.max.apply(null, ks)) + 1 };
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
      var why = q.why;
      if (demo && demo.why && demo.why[id]) why = demo.why[id];
      var n = { id: id, text: text, author: q.author || '', source: q.source, origin: q.origin, kind: q.kind, sourceType: q.sourceType, year: q.year, place: q.place, tags: (q.tags || []).map(String), why: parseWhy(why) };
      n.cite = makeCite(n);
      return n;
    }).filter(function (q) { return q.text; });
    var ys = out.map(function (q) { return q.cite.yearNum; }).filter(function (y) { return y != null; });
    minYear = Math.min.apply(null, ys.concat([-500]));
    return out;
  }

  function sizeOf(t) { return t.length <= 55 ? 'xl' : t.length <= 90 ? 'lg' : t.length <= 140 ? 'md' : 'sm'; }
  function wordsHTML(t) { return t.split(' ').map(function (w, k) { return '<span class="w" style="--i:' + k + '">' + esc(w) + ' </span>'; }).join(''); }

  /* ------------------------------------------------------------------ origin ruler
     Logarithmic in "years before now", so antiquity and the last century both stay readable. */

  var TICKS = [[-500, '500 BC'], [1000, '1000'], [1800, '1800'], [1900, '1900'], [2000, '2000'], [NOW, 'Now']];
  function pos(y) { return (1 - Math.log1p(NOW - y) / Math.log1p(NOW - minYear)) * 100; }

  function originHTML(c) {
    var h = '<div class="axis"></div>';
    TICKS.forEach(function (t, k) {
      if (t[0] < minYear) return;
      var p = pos(t[0]);
      h += '<i class="tick" style="left:' + p + '%"></i><span class="tl' + (k === TICKS.length - 1 ? ' end' : '') + (k === 1 || k === 3 ? ' opt' : '') + (k === 0 ? ' beg' : '') + '" style="left:' + p + '%">' + t[1] + '</span>';
    });
    if (c.yearNum != null) {
      var p2 = Math.max(0, Math.min(100, pos(c.yearNum)));
      h += '<span class="dot" style="left:' + p2 + '%"></span><span class="pl' + (p2 < 14 ? ' l' : '') + '" style="left:' + p2 + '%">' + (c.place ? esc(c.place) + ' · ' : '') + esc(c.yearText || yearLabel(c.yearNum)) + '</span>';
    } else {
      h += '<span class="pl und l" style="left:0">Undated' + (c.place ? ' · ' + esc(c.place) : '') + '</span>';
    }
    return h;
  }
  function originLabel(c) {
    return c.yearNum != null ? 'Written ' + (c.yearText || yearLabel(c.yearNum)) + (c.place ? ' in ' + c.place : '') : 'Undated' + (c.place ? ', ' + c.place : '');
  }

  /* ------------------------------------------------------------------ render */

  function heartCount(i) { var n = counts[quotes[i].id] || 0; return API && n > 0 ? compact(n) : ''; }

  function renderToday() {
    var q = quotes[cur], c = q.cite;
    var el = $('#q');
    el.dataset.size = sizeOf(q.text);
    el.innerHTML = wordsHTML(q.text);
    var by = $('#by');
    if (c.name || c.tag) {
      by.innerHTML = '<span class="nm"></span>' + (c.tag ? '<span class="tag">' + esc(c.tag) + '</span>' : '');
      scramble(by.firstChild, c.name || c.tag, 620);
    } else by.innerHTML = '';
    $('#src').innerHTML = srcHTML(c);
    var o = $('#origin'); o.innerHTML = originHTML(c); o.setAttribute('aria-label', originLabel(c));
    $('#kicker').textContent = cur === daily ? 'For the day ahead' : 'From the collection';
    $('#no').textContent = pad3(cur + 1); $('#no2').textContent = pad3(cur + 1);
    $('#cta').hidden = !q.why;
  }

  function rulerHTML(q) {
    var k = q.why.kept, ci = chapterOf(q.why), r = lifeRange();
    if (!k || !r) return '';
    var span = r.b - r.a, h = '<div class="ruler" role="img" aria-label="Kept ' + esc(keptText(k)) + (ci >= 0 ? ', chapter ' + chapters[ci].n + ', ' + esc(chapters[ci].name) : '') + '">';
    if (chapters.length) {
      chapters.forEach(function (c, i) {
        h += '<div class="seg' + (i === ci ? ' on' : '') + '" style="left:' + (c.from - r.a) / span * 100 + '%;width:' + (c.to - c.from) / span * 100 + '%">' + c.n + '</div>';
      });
    } else h += '<div class="line"></div>';
    var p = (k.k - r.a) / span * 100;
    h += '<span class="pin" style="left:' + p + '%"></span><span class="pl' + (p < 14 ? ' l' : p > 86 ? ' r' : '') + '" style="left:' + p + '%">Kept ' + esc(keptText(k)) + '</span>';
    var step = span > 24 ? 5 : span > 10 ? 2 : 1;
    for (var y = Math.ceil(r.a / step) * step; y <= r.b; y += step) h += '<span class="yr" style="left:' + (y - r.a) / span * 100 + '%">' + y + '</span>';
    return h + '</div>';
  }

  function renderWhy() {
    var q = quotes[cur], c = q.cite, w = q.why, L = $('#wleft'), R = $('#wright');
    L.innerHTML = '<div class="wq" data-size="' + sizeOf(q.text) + '">' + esc(q.text) + '</div>' +
      (c.name ? '<p class="by">' + esc(c.name) + '</p>' : '') + '<p class="src">' + srcHTML(c) + '</p>' +
      ((w && rulerHTML(q)) || '<div class="origin mini" role="img" aria-label="' + esc(originLabel(c)) + '">' + originHTML(c) + '</div>');
    if (w) {
      var ci = chapterOf(w), bits = '';
      if (w.kept) bits += '<span>Kept <b>' + esc(keptText(w.kept)) + '</b></span>';
      if (ci >= 0) bits += '<span>Chapter <b>' + chapters[ci].n + ' · ' + esc(chapters[ci].name) + '</b></span>';
      if (w.tags.length) bits += '<span class="tags">' + w.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</span>';
      R.innerHTML = '<div class="eyebrow">Why I kept it</div>' + (bits ? '<div class="when">' + bits + '</div>' : '') +
        w.story.split(/\n\s*\n/).filter(Boolean).map(function (p) { return '<p class="note">' + esc(p) + '</p>'; }).join('') +
        (w.changed.length ? '<p class="lab">What it changed</p><ol class="moves">' + w.changed.map(function (m, k) { return '<li><b>0' + (k + 1) + '</b><span>' + esc(m) + '</span></li>'; }).join('') + '</ol>' : '') +
        (w.ask ? '<div class="ask"><p class="lab">Carry this into today</p><p class="qq">' + esc(w.ask) + '</p></div>' : '');
    } else {
      R.innerHTML = '<div class="empty"><div class="eyebrow">Why I kept it</div><p>No note on this one yet.</p><small>When there is one, it appears here with the chapter of life it belongs to, and a question to carry into the day.</small></div>';
    }
  }

  function renderLove() {
    if (cur < 0) return;
    var id = quotes[cur].id, on = loved.has(id), n = counts[id] || 0, b = $('#love');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    $('#count').textContent = heartCount(cur);
    b.setAttribute('aria-label', (on ? 'Remove your love from this quote' : 'Love this quote') + (API && n ? ', ' + n + ' so far' : ''));
  }

  function announce() {
    var q = quotes[cur], c = q.cite, bits = [c.name, c.title, c.yearText].filter(Boolean);
    $('#sr').textContent = '“' + q.text + '”' + (bits.length ? ', ' + bits.join(', ') : '') + '. ' + (cur + 1) + ' of ' + quotes.length + '.';
  }

  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var jobs = [document.fonts.load('300 40px Newsreader'), document.fonts.load('400 12px "IBM Plex Mono"')].map(function (p) { return p.catch(function () {}); });
    return Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 1200); })]);
  }

  function show(i, opts) {
    opts = opts || {};
    if (!quotes.length) return;
    cur = (i + quotes.length) % quotes.length;
    hot = cur;
    renderToday(); renderWhy(); renderLove(); announce(); markAtlas();
    if (!opts.keepHash) history.replaceState(null, '', location.pathname + location.search + '#' + quotes[cur].id);
    ripple(); maskSoon();
  }
  function go(d) { show(cur + d); }
  function randomQuote() {
    if (quotes.length < 2) return;
    var j; do { j = Math.floor(Math.random() * quotes.length); } while (j === cur);
    show(j);
  }

  /* ------------------------------------------------------------------ screens */

  function setScreen(name) {
    if (name === 'why' && !hasAnyWhy()) name = 'today';
    if (name === screen) return;
    screen = name;
    body.dataset.screen = name;
    $$('[data-go]').forEach(function (b) { b.setAttribute('aria-current', b.dataset.go === name ? 'true' : 'false'); });
    var back = name === 'why';
    $('#ctaT').textContent = back ? 'Back to the quote' : 'Why I kept it';
    $('#cta').setAttribute('aria-label', back ? 'Back to the quote' : 'Why I kept it');
    if (name === 'atlas') { buildAtlas(); markAtlas(); }
    ripple(); maskSoon();
  }
  function hasAnyWhy() { return quotes.some(function (q) { return q.why; }); }

  /* ------------------------------------------------------------------ atlas */

  function buildAtlas() {
    var host = $('#ahost'), W = host.clientWidth, H = host.clientHeight;
    var life = lifeRange(), anyWhy = hasAnyWhy();

    $('#alist').innerHTML = quotes.map(function (q, k) {
      var ci = chapterOf(q.why);
      return '<li><button type="button" data-i="' + k + '"><b>' + pad3(k + 1) + '</b><span>' + esc(q.text.length > 64 ? q.text.slice(0, 61) + '…' : q.text) + '</span><em>' + esc((q.cite.name || '').split(' ').slice(-1)[0]) + '</em>' +
        (q.why && q.why.kept ? '<u>' + (ci >= 0 ? 'Ch. ' + chapters[ci].n + ' · ' : '') + esc(keptText(q.why.kept)) + '</u>' : '') + '</button></li>';
    }).join('');
    $$('#alist button').forEach(function (b) { b.onclick = function () { show(+b.dataset.i); setScreen('today'); }; });

    var withNote = quotes.filter(function (q) { return q.why; }).length;
    $('#acount').textContent = (withNote ? withNote + ' with a note · ' : '') + quotes.length + ' quotes';
    $('#aTitle').innerHTML = anyWhy && life ? 'Where they come from.<br>Where they landed.' : 'Where they come from.';
    $('#aSub').textContent = anyWhy && life ? 'Top: when each was written. Bottom: the chapter of life it helped with. A thread joins the two.' : 'When each was written or said. Hover one to read it.';

    if (PHONE.matches || !W || !H) { host.innerHTML = ''; return; }

    var x0 = Math.round(Math.min(160, Math.max(96, W * 0.15))), x1 = W - 30, bh = 34, hasLife = anyWhy && !!life;
    var GC = Math.max(4, Math.floor((x0 - 36) / 11));   // columns in the undated gutter
    var yO = hasLife ? Math.round(H * 0.24) : Math.round(H * 0.42), yL = Math.round(H * 0.78);
    var map = [[minYear, 0], [500, 0.2], [1700, 0.27], [1900, 0.6], [NOW, 1]];
    function ox(y) {
      for (var k = 1; k < map.length; k++) if (y <= map[k][0]) { var a = map[k - 1], b = map[k]; return x0 + (a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0])) * (x1 - x0); }
      return x1;
    }
    function lx(y) { return x0 + (y - life.a) / (life.b - life.a) * (x1 - x0); }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="group" aria-label="Quotes by origin and life chapter">';
    s += '<text class="lane" x="0" y="' + (yO - 78) + '">Origin</text><text x="0" y="' + (yO - 62) + '">when it was said</text>';
    s += '<line x1="' + x0 + '" x2="' + ox(500) + '" y1="' + yO + '" y2="' + yO + '" stroke="rgba(var(--acc),.45)"/>';
    s += '<line x1="' + ox(500) + '" x2="' + ox(1700) + '" y1="' + yO + '" y2="' + yO + '" stroke="rgba(var(--acc),.25)" stroke-dasharray="1 6"/>';
    s += '<line x1="' + ox(1700) + '" x2="' + x1 + '" y1="' + yO + '" y2="' + yO + '" stroke="rgba(var(--acc),.45)"/>';
    [[minYear, minYear < 0 ? (-minYear) + ' BC' : String(minYear)], [0, '1 AD'], [500, '500'], [1700, '1700'], [1800, '1800'], [1900, '1900'], [2000, '2000'], [NOW, 'Now']].forEach(function (t) {
      if (t[0] < minYear || (t[0] === 0 && minYear === 0)) return;
      var x = ox(t[0]);
      s += '<line x1="' + x + '" x2="' + x + '" y1="' + (yO - 4) + '" y2="' + (yO + 4) + '" stroke="rgba(var(--acc),.4)"/><text x="' + x + '" y="' + (yO + 56) + '" text-anchor="' + (t[0] === NOW ? 'end' : 'middle') + '">' + t[1] + '</text>';
    });
    s += '<text x="' + (14 + GC * 11 / 2) + '" y="' + (yO + 56) + '" text-anchor="middle">n.d.</text>';

    if (hasLife) {
      s += '<text class="lane" x="0" y="' + (yL - 60) + '">My life</text><text x="0" y="' + (yL - 44) + '">when it mattered</text>';
      var span = life.b - life.a, step = span > 24 ? 5 : span > 10 ? 2 : 1;
      if (chapters.length) {
        chapters.forEach(function (c, k) {
          var a = lx(c.from), b = lx(c.to);
          s += '<rect class="chap" data-ch="' + k + '" x="' + a + '" y="' + yL + '" width="' + (b - a) + '" height="' + bh + '"/><text x="' + (a + 10) + '" y="' + (yL + bh / 2 + 3.5) + '">' + c.n + ' ' + (b - a > 120 ? esc(c.name) : '') + '</text>';
        });
      } else s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + yL + '" y2="' + yL + '" stroke="rgba(var(--acc),.4)"/>';
      for (var y = Math.ceil(life.a / step) * step; y <= life.b; y += step) s += '<text x="' + lx(y) + '" y="' + (yL + bh + 20) + '" text-anchor="middle">' + y + '</text>';
    }

    // Place the dots; dots that would touch step up or down so each stays hoverable.
    var und = 0;
    var items = quotes.map(function (q, k) { return { q: q, k: k, x: q.cite.yearNum == null ? 14 + (und++ % GC) * 11 : ox(q.cite.yearNum), dy: 0 }; });
    items.sort(function (a, b) { return a.x - b.x; });
    var placed = [], OFFS = [0, 11, -11, 22, -22, 33, -33, 44, -44];
    items.forEach(function (it) {
      for (var o = 0; o < OFFS.length; o++) {
        var ok = true;
        for (var p = 0; p < placed.length; p++) if (Math.hypot(placed[p].x - it.x, placed[p].dy - OFFS[o]) < 10.5) { ok = false; break; }
        if (ok) { it.dy = OFFS[o]; break; }
      }
      placed.push(it);
    });
    items.sort(function (a, b) { return (a.q.why ? 1 : 0) - (b.q.why ? 1 : 0); });
    items.forEach(function (it) {
      var q = it.q, y0 = yO + it.dy, t = '';
      if (q.why && q.why.kept && hasLife) {
        var x2 = lx(q.why.kept.k), m = (yO + yL) / 2, yEnd = chapters.length ? yL - 2 : yL;
        t = '<path class="th" d="M' + it.x + ' ' + y0 + ' C ' + it.x + ' ' + m + ', ' + x2 + ' ' + m + ', ' + x2 + ' ' + yEnd + '"/><circle cx="' + x2 + '" cy="' + yL + '" r="3" fill="var(--accent)"/>';
      }
      s += '<g class="star" data-i="' + it.k + '" tabindex="0" role="button" aria-label="' + esc((q.cite.name || 'Quote') + ': ' + q.text) + '">' + t +
        '<circle cx="' + it.x + '" cy="' + y0 + '" r="12" fill="transparent"/><circle class="st' + (q.why ? '' : ' nn') + '" cx="' + it.x + '" cy="' + y0 + '" r="4.5"/>' +
        '<text class="nm" x="' + it.x + '" y="' + (y0 - 14) + '" text-anchor="' + (it.x < 130 ? 'start' : 'middle') + '" opacity="0">' + esc(q.cite.name || '') + '</text></g>';
    });
    host.innerHTML = s + '</svg>';
    $$('#ahost .star').forEach(function (g) {
      var k = +g.dataset.i;
      g.onmouseenter = g.onfocus = function () { hot = k; markAtlas(); };
      g.onclick = function () { show(k); setScreen('today'); };
      g.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); show(k); setScreen('today'); } };
    });
  }

  function markAtlas() {
    if (cur < 0) return;
    var q = quotes[hot], c = q.cite;
    $$('#ahost .star').forEach(function (g) {
      var k = +g.dataset.i;
      g.classList.toggle('hot', k === hot); g.classList.toggle('cur', k === cur);
      g.querySelector('.nm').setAttribute('opacity', k === hot || k === cur ? 1 : 0);
    });
    var ci = chapterOf(q.why);
    $$('#ahost .chap').forEach(function (r) { r.classList.toggle('on', +r.dataset.ch === ci); });
    $('#apT').textContent = '“' + q.text + '”';
    var m = [c.name, c.yearText].filter(Boolean).join(' · ');
    if (q.why && q.why.kept) m += '  ·  kept ' + keptText(q.why.kept) + (ci >= 0 ? ', chapter ' + chapters[ci].n + ' ' + chapters[ci].name : '');
    else if (hasAnyWhy()) m += '  ·  no note yet';
    $('#apM').textContent = m;
  }

  /* ------------------------------------------------------------------ atmosphere: mask and ripple */

  var maskTimer;
  function computeMask() {
    var rects = [], ph = PHONE.matches, k = ph ? 0.6 : 1;
    function add(sel, fall) {
      var el = typeof sel === 'string' ? $(sel) : sel;
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (r.width) rects.push({ l: r.left, r: r.right, t: r.top, b: r.bottom, fall: fall });
    }
    add('.rail', 40); add('#atmos', 40); add('#bar', 70 * k);
    add('.screen .meta', 60);
    if (screen === 'today') { add('#q', 120 * k); add('#by', 100 * k); add('#src', 90 * k); add('#origin', 80 * k); add('#kicker', 70 * k); }
    else if (screen === 'why') { add('#wleft', 110 * k); add('#wright', 110 * k); }
    else { add('#ahost', 50); add('#apanel', 80); add('#aTitle', 100); add('#aSub', 80); }
    window.QuotesField.setMask(rects);
  }
  function maskSoon() { clearTimeout(maskTimer); maskTimer = setTimeout(computeMask, 60); setTimeout(computeMask, 1100); }
  function ripple() {
    var rail = PHONE.matches ? 0 : 260;
    window.QuotesField.ripple(rail + (window.innerWidth - rail) / 2, window.innerHeight - 60);
  }

  /* ------------------------------------------------------------------ love */

  function burst() {
    if (REDUCED) return;
    var b = $('#love');
    ['+', '·', '*', '+', '·', '*'].forEach(function (ch, k) {
      var s = document.createElement('span');
      s.className = 'burst'; s.textContent = ch;
      var a = k / 6 * Math.PI * 2;
      s.style.setProperty('--dx', Math.cos(a) * 46 + 'px'); s.style.setProperty('--dy', Math.sin(a) * 34 + 'px');
      b.appendChild(s);
      setTimeout(function () { s.remove(); }, 1000);
    });
  }

  function love() {
    if (cur < 0 || screen === 'atlas') return;
    var id = quotes[cur].id, want = !loved.has(id);
    if (want) { loved.add(id); counts[id] = (counts[id] || 0) + 1; burst(); window.QuotesSound.chime(); }
    else { loved.delete(id); counts[id] = Math.max(0, (counts[id] || 0) - 1); }
    writeJSON('quotes:loved', Array.from(loved));
    renderLove();
    var b = $('#love'); b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse');
    if (!API) return;
    fetch(API + '/?k=' + encodeURIComponent(id) + '&d=' + (want ? 1 : -1), { method: 'POST' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (typeof j.count === 'number') { counts[id] = j.count; if (quotes[cur] && quotes[cur].id === id) renderLove(); } })
      .catch(function () { /* offline: the local count stays */ });
  }

  function loadCounts() {
    if (!API) return;
    fetch(API + '/').then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.counts) { counts = j.counts; renderLove(); }
    }).catch(function () {});
  }

  /* ------------------------------------------------------------------ share + toast */

  var toastTimer;
  function toast(msg, ms) {
    var t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, ms || 2200);
  }
  function share() {
    if (cur < 0) return;
    var q = quotes[cur], p = new URLSearchParams();
    lookParams(p);
    // The link carries the glow, the background and the soundtrack, so it opens the way it looks and sounds here.
    var url = location.origin + location.pathname + '?' + p.toString() + '#' + q.id;
    var text = '“' + q.text + '”' + (q.cite.name ? ' — ' + q.cite.name : '');
    if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) { navigator.share({ title: 'Quotes by Rodolfo Caldeira', text: text, url: url }).catch(function () {}); return; }
    var done = function () { toast('Link copied, with this glow and sound'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { toast(url, 4000); });
    else toast(url, 4000);
  }

  /* ------------------------------------------------------------------ sound + input */

  var eq = $$('.eq i');
  setInterval(function () {
    if (document.hidden) return;
    var lv = window.QuotesSound.levels(), e = 0;
    eq.forEach(function (b, k) {
      var h = lv ? Math.max(3, Math.min(18, lv[k + 1] / 255 * 34)) : 3 + (k % 3);
      b.style.height = h + 'px';
      if (lv && k < 4) e += lv[k + 1] / 255;
    });
    window.QuotesField.setEnergy(lv ? Math.min(1, e / 3) : 0);
  }, 140);

  /* ------------------------------------------------------------------ look + soundtrack controls */

  var GLOW_NAMES = Object.keys(GLOWS), FIELD_NAMES = ['drift', 'rain', 'stars'], glowName = 'ice', fieldName = 'drift';

  var soundWanted = true;   // sound is on by default; the visitor (or a link) can turn it off

  function saveLook() { writeJSON('quotes:look', { glow: glowName, field: fieldName }); }

  function soundParam() { return soundWanted ? window.QuotesSound.slugs[window.QuotesSound.track] : 'off'; }
  function lookParams(p) { p.set('glow', glowName); p.set('field', fieldName); p.set('sound', soundParam()); return p; }
  // Keep the address bar in step with the look and sound, so it can be copied as it is.
  function syncUrl() {
    var p = lookParams(new URLSearchParams(location.search));
    history.replaceState(null, '', location.pathname + '?' + p.toString() + location.hash);
  }

  function setGlow(name, save) {
    if (!GLOWS[name]) name = 'ice';
    glowName = name;
    document.documentElement.style.setProperty('--acc', GLOWS[name]);
    window.QuotesField.setColor(GLOWS[name]);
    $$('[data-glow]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.glow === name ? 'true' : 'false'); });
    if (save) { saveLook(); syncUrl(); toast('Glow · ' + name, 1400); }
  }

  function setField(name, save) {
    if (FIELD_NAMES.indexOf(name) < 0) name = 'drift';
    fieldName = name;
    window.QuotesField.setMode(name);
    $$('[data-field]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.field === name ? 'true' : 'false'); });
    if (save) { saveLook(); syncUrl(); toast('Field · ' + name, 1400); }
  }

  function cycle(list, cur, d) { return list[(list.indexOf(cur) + d + list.length) % list.length]; }

  function syncSound() {
    var S = window.QuotesSound, on = S.on, waiting = soundWanted && !on;
    $('#sound').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('#sound').title = on ? 'Sound off (M)' : waiting ? 'Start sound (M)' : 'Sound on (M)';
    $('#soundLabel').textContent = on ? S.name : waiting ? 'Tap for sound' : 'Sound off';
  }

  function rememberSound() { writeJSON('quotes:sound', soundWanted ? 'on' : 'off'); syncUrl(); }

  function toggleSound() {
    var S = window.QuotesSound;
    if (S.on) { S.toggle(); soundWanted = false; rememberSound(); syncSound(); return; }
    soundWanted = true;
    S.start(true).then(function () { rememberSound(); syncSound(); });
  }

  /* The shortcuts list (press ?). Esc, a click outside or the Esc button closes it. */
  var keysFrom = null;
  function keysOpen() { return $('#keys').classList.contains('on'); }
  function setKeys(open) {
    var el = $('#keys');
    if (open === keysOpen()) return;
    el.classList.toggle('on', open);
    el.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) { keysFrom = document.activeElement; $('#keysX').focus({ preventScroll: true }); }
    else {
      if (keysFrom && keysFrom !== document.body && keysFrom.focus) keysFrom.focus({ preventScroll: true });
      else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      keysFrom = null;
    }
  }

  function nextTrack(d) {
    var S = window.QuotesSound;
    S.select(d);
    soundWanted = true;
    var done = function () { rememberSound(); syncSound(); toast('Soundtrack · ' + S.name, 1600); };
    if (S.on) done(); else S.start(true).then(done);
  }

  // Sound starts by itself when the browser allows it. Browsers usually do not, until the visitor
  // has touched the page, so the first tap, click or key press anywhere starts it.
  function armSound() {
    var S = window.QuotesSound, evs = ['click', 'touchend', 'keydown'];
    function off() { evs.forEach(function (ev) { document.removeEventListener(ev, h, true); }); }
    function h(e) {
      if (!soundWanted || S.on) return off();
      if (e.target && e.target.closest && e.target.closest('#sound, .tnav')) return;   // those start it themselves
      if (e.type === 'keydown' && /^[mMtT]$/.test(e.key)) return;
      S.start(true).then(function (ok) { if (ok) { off(); syncSound(); } });
    }
    evs.forEach(function (ev) { document.addEventListener(ev, h, true); });
  }

  function startSound() {
    var S = window.QuotesSound, sp = (params.get('sound') || '').toLowerCase();
    soundWanted = readJSON('quotes:sound', 'on') !== 'off';
    if (sp === 'off') soundWanted = false;
    else if (sp) {
      var ix = S.slugs.indexOf(sp);
      if (ix >= 0) { S.set(ix, false); soundWanted = true; }
      else if (sp === 'on') soundWanted = true;
    }
    syncSound();
    if (!soundWanted) return;
    S.start(false).then(function (ok) { syncSound(); if (!ok) armSound(); });
  }

  function bind() {
    $('#prev').addEventListener('click', function () { go(-1); });
    $('#next').addEventListener('click', function () { go(1); });
    $('#love').addEventListener('click', love);
    $('#cta').addEventListener('click', function () { setScreen(screen === 'why' ? 'today' : 'why'); });
    $('#apGo').addEventListener('click', function () { show(hot); setScreen('today'); });
    $('#sound').addEventListener('click', toggleSound);
    $('#qm').addEventListener('click', function () { setKeys(true); });
    $('#keysX').addEventListener('click', function () { setKeys(false); });
    $('#keys').addEventListener('click', function (e) { if (e.target === this) setKeys(false); });
    $('#tprev').addEventListener('click', function () { nextTrack(-1); });
    $('#tnext').addEventListener('click', function () { nextTrack(1); });
    $$('[data-glow]').forEach(function (b) { b.addEventListener('click', function () { setGlow(b.dataset.glow, true); }); });
    $$('[data-field]').forEach(function (b) { b.addEventListener('click', function () { setField(b.dataset.field, true); }); });
    $$('[data-go]').forEach(function (b) {
      var sp = b.querySelector('span');
      b.addEventListener('click', function () { setScreen(b.dataset.go); });
      b.addEventListener('mouseenter', function () { scramble(sp, sp.dataset.t, 560); });
      b.addEventListener('focus', function () { scramble(sp, sp.dataset.t, 560); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey || cur < 0) return;
      var k = e.key;
      if (keysOpen()) {   // while the list is open, only close it
        if (k === 'Escape' || k === '?') { e.preventDefault(); setKeys(false); }
        else if (k === 'Tab') e.preventDefault();
        return;
      }
      if (k === '?') { e.preventDefault(); setKeys(true); return; }
      if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); go(1); }
      else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); go(-1); }
      else if (k === 'ArrowDown' && screen === 'today' && quotes[cur].why) { e.preventDefault(); setScreen('why'); }
      else if (k === 'ArrowUp' && screen === 'why') { e.preventDefault(); setScreen('today'); }
      else if (k === 'Escape' && screen !== 'today') setScreen('today');
      else if (k === ' ' && !(e.target && e.target.closest && e.target.closest('button'))) { e.preventDefault(); go(e.shiftKey ? -1 : 1); }
      else if (k === 'Home') { e.preventDefault(); show(0); }
      else if (k === 'End') { e.preventDefault(); show(quotes.length - 1); }
      else if (k === 'r' || k === 'R') randomQuote();
      else if (k === 'l' || k === 'L') love();
      else if (k === 'c' || k === 'C') share();
      else if (k === 'g' || k === 'G') setGlow(cycle(GLOW_NAMES, glowName, 1), true);
      else if (k === 'f' || k === 'F') setField(cycle(FIELD_NAMES, fieldName, 1), true);
      else if (k === 'm' || k === 'M') toggleSound();
      else if (k === 't' || k === 'T') nextTrack(e.shiftKey ? -1 : 1);
      else if (k === '1') setScreen('today');
      else if (k === '2') setScreen('why');
      else if (k === '3') setScreen('atlas');
    });

    // Swipe left and right on touch screens.
    var sx = 0, sy = 0, st = 0;
    document.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (screen === 'atlas' || e.target.closest('.rail, .bar, .alist, .atmos')) return;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - st < 700) go(dx < 0 ? 1 : -1);
    }, { passive: true });

    window.addEventListener('hashchange', function () { var i = indexFromHash(); if (i >= 0 && i !== cur) show(i, { keepHash: true }); });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(relayout, 120);
    });
    if (PHONE.addEventListener) PHONE.addEventListener('change', relayout);
  }

  function relayout() {
    if (screen === 'atlas') { buildAtlas(); markAtlas(); }
    computeMask();
  }

  function indexFromHash() {
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (!h) return -1;
    for (var i = 0; i < quotes.length; i++) if (quotes[i].id === h) return i;
    var n = parseInt(h, 10);
    return !isNaN(n) && n >= 1 && n <= quotes.length ? n - 1 : -1;
  }

  /* ------------------------------------------------------------------ boot */

  function dateText() {
    var d = new Date();
    return DAYS[d.getDay()] + ' ' + pad2(d.getDate()) + ' ' + MO[d.getMonth()] + ' ' + d.getFullYear();
  }

  function fail(msg) {
    $('#q').dataset.size = 'md'; $('#q').innerHTML = wordsHTML(msg);
    $('#kicker').textContent = ''; $('#bar').hidden = true; $('.tree').hidden = true;
  }

  function setupNav() {
    var anyWhy = hasAnyWhy(), n = 1;
    $$('.tree .nav').forEach(function (b) {
      if (b.dataset.go === 'why') b.hidden = !anyWhy;
      if (!b.hidden) b.querySelector('b').textContent = pad2(n++);
    });
    var items = $$('.tree .nav').filter(function (b) { return !b.hidden; });
    items.forEach(function (b, i) { b.querySelector('i').textContent = i === items.length - 1 ? '└─' : '├─'; });
  }

  function start() {
    var saved = readJSON('quotes:look', {}) || {};
    var glow = params.get('glow') || saved.glow || CFG.glow || 'ice';
    var field = params.get('field') || saved.field || CFG.field || 'drift';
    if (!GLOWS[glow]) glow = 'ice';
    if (FIELD_NAMES.indexOf(field) < 0) field = 'drift';
    window.QuotesField.init({ canvas: $('#field'), mode: field, rgb: GLOWS[glow] });
    setGlow(glow, false); setField(field, false); startSound();

    var d = new Date(), day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    // The quote of the day skips anything still tagged "to-review".
    var pool = quotes.map(function (q, i) { return i; }).filter(function (i) { return quotes[i].tags.indexOf('to-review') < 0; });
    if (!pool.length) pool = quotes.map(function (q, i) { return i; });
    daily = pool[day % pool.length];
    $('#date').textContent = dateText();
    $('#total').textContent = pad3(quotes.length); $('#total2').textContent = pad3(quotes.length);
    if (demo) $('#demoTag').textContent = 'Demo · sample notes';
    setupNav();

    var first = indexFromHash();
    var qp = params.get('q');
    if (qp) for (var i = 0; i < quotes.length; i++) if (quotes[i].id === qp || String(i + 1) === qp) first = i;
    if (first < 0) {
      var mode = CFG.start || (CFG.startRandom === false ? 'first' : 'daily');
      first = mode === 'first' ? 0 : mode === 'random' ? Math.floor(Math.random() * quotes.length) : daily;
    }
    show(first, { keepHash: indexFromHash() >= 0 });
    var sc = params.get('screen');
    if (sc === 'why' || sc === 'atlas') setScreen(sc);
    loadCounts();
  }

  function boot() {
    bind();
    var jobs = [fetch('quotes.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })];
    if (params.has('demo')) jobs.push(fetch('tools/demo-why.json').then(function (r) { return r.json(); }).catch(function () { return null; }));
    Promise.all(jobs.concat([fontsReady()])).then(function (res) {
      var data = res[0]; demo = params.has('demo') ? res[1] : null;
      chapters = normChapters(demo && demo.chapters ? demo.chapters : CFG.chapters);
      quotes = normalise(Array.isArray(data) ? data : data.quotes || []);
      if (!quotes.length) { window.QuotesField.init({ canvas: $('#field'), mode: 'drift', rgb: GLOWS.ice }); return fail('No quotes yet. Add some to quotes.json.'); }
      start();
    }).catch(function () {
      window.QuotesField.init({ canvas: $('#field'), mode: 'drift', rgb: GLOWS.ice });
      fail('Could not load quotes.json. If you opened index.html from disk, serve the folder instead: python3 -m http.server');
    });
  }

  boot();
})();
