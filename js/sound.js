/* Ambient sound: three slow, generative soundtracks in one mood (dark, spacious, a little melancholy),
   plus one cheerful outlier.
   Everything is synthesised in the browser through one long reverb; there are no audio files.
   Sound is on by default: it starts by itself when the browser allows it, otherwise on the first
   tap, click or key press (browsers never let a page make noise before that). Tracks fade in, out
   and across each other.

     I   Deep Field   organ drone, slow minor chords, sparse bells
     II  Neon Rain    warm analog pad, a lonely synth line through an echo, rain on glass
     III Pale Blue    a patient arpeggio over a swelling organ, a faint clock
     IV  Bright Side   "Always Look on the Bright Side of Life", played by a small synthesised band

   Exposes window.QuotesSound { start(fromGesture), toggle(), select(delta), set(index, persist),
   chime(), levels(), on, tracks, slugs, track }. */
(function () {
  'use strict';

  var ac, master, an, meter, bus, dry, wet, lp, data, noise;
  var on = false, run = null, cur = 0, KEY = 'quotes:track';

  try { cur = Math.max(0, parseInt(localStorage.getItem(KEY), 10) || 0); } catch (e) { cur = 0; }

  /* ------------------------------------------------------------------ small helpers */

  function G(v) { var g = ac.createGain(); g.gain.value = v; return g; }
  function F(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }   // MIDI note number to Hz

  function impulse(sec, decay) {
    var n = ac.sampleRate * sec, b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
    return b;
  }

  function noiseBuffer() {
    var n = ac.sampleRate * 3, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  /* A kit collects what a track starts (long-lived oscillators and timers) so that it can all be
     stopped together. Short notes stop themselves and never go in here. */
  function kit() {
    var osc = [], stops = [], dead = false;
    function safe(o, t) { try { o.stop(t); } catch (e) { /* already stopped */ } }
    return {
      osc: function (o) { osc.push(o); return o; },
      lfo: function (rate, depth, param) {
        var l = ac.createOscillator(), g = G(depth);
        l.frequency.value = rate; l.connect(g); g.connect(param); l.start(); osc.push(l); return l;
      },
      every: function (fn, ms, now) {
        var id = setInterval(function () { if (!dead) fn(); }, ms);
        stops.push(function () { clearInterval(id); });
        if (now) fn();
      },
      loop: function (fn, a, b, first) {
        var id;
        function go() { if (dead) return; fn(); id = setTimeout(go, a + Math.random() * (b - a)); }
        id = setTimeout(go, first || 0);
        stops.push(function () { clearTimeout(id); });
      },
      halt: function () {
        dead = true;
        stops.forEach(function (f) { f(); });
        var t = ac.currentTime + 7;
        osc.forEach(function (o) { safe(o, t); });
      },
    };
  }

  /* Sustained chord voices that bloom, then fade and stop themselves. `make(f, dest)` returns the
     oscillators it started. */
  function bloom(out, notes, level, attack, release, make) {
    var now = ac.currentTime, cg = G(0), os = [];
    cg.gain.setTargetAtTime(level, now, attack);
    notes.forEach(function (f) { os = os.concat(make(f, cg)); });
    cg.connect(out);
    return {
      fade: function () {
        var t = ac.currentTime;
        cg.gain.cancelScheduledValues(t);
        cg.gain.setTargetAtTime(0, t, release);
        os.forEach(function (o) { try { o.stop(t + release * 6); } catch (e) { /* ignore */ } });
      },
      cg: cg,
    };
  }

  function blip(out, type, f, t, peak, attack, dur) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.1);
  }

  /* ------------------------------------------------------------------ I  Deep Field */

  var DF_CHORDS = [
    [146.83, 220, 261.63, 329.63, 349.23],   // Dm9
    [116.54, 174.61, 220, 293.66, 349.23],   // Bb maj7
    [98, 146.83, 196, 233.08, 293.66],       // Gm7
    [110, 164.81, 220, 293.66, 329.63],      // Asus
  ];
  var DF_BELLS = [587.33, 698.46, 783.99, 880, 1046.5, 1174.66];

  function deepField(out) {
    var k = kit(), ci = 0, prev = null;
    // sub drone with a slow tremolo
    [[36.71, 0.16], [73.42, 0.07]].forEach(function (p) {
      var o = ac.createOscillator(), g = G(p[1]);
      o.type = 'sine'; o.frequency.value = p[0]; o.connect(g); g.connect(out); o.start(); k.osc(o);
      k.lfo(0.05 + Math.random() * 0.04, p[1] * 0.4, g.gain);
    });
    function chord() {
      if (prev) prev.fade();
      prev = bloom(out, DF_CHORDS[ci++ % DF_CHORDS.length], 1, 3, 2.6, function (f, dest) {
        var fl = F('lowpass', 520 + Math.random() * 260, 0.5), g = G(0.02), os = [];
        [-7, 7].forEach(function (dt) {
          var o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt;
          o.connect(fl); o.start(); os.push(o);
        });
        var s = ac.createOscillator(), sg = G(0.9);
        s.type = 'sine'; s.frequency.value = f / 2; s.connect(sg); sg.connect(fl); s.start(); os.push(s);
        fl.connect(g); g.connect(dest);
        return os;
      });
    }
    k.every(chord, 18000, true);
    k.loop(function () { blip(out, 'sine', DF_BELLS[(Math.random() * DF_BELLS.length) | 0], ac.currentTime, 0.05, 0.02, 5); }, 5000, 12000, 2500);
    return function () { k.halt(); if (prev) prev.fade(); };
  }

  /* ------------------------------------------------------------------ II  Neon Rain */

  var NR_CHORDS = [
    { root: 36, notes: [48, 55, 58, 62, 63] },   // Cm9
    { root: 32, notes: [44, 51, 55, 60, 63] },   // Ab maj7
    { root: 29, notes: [41, 48, 56, 63, 67] },   // Fm9
    { root: 34, notes: [46, 53, 60, 63, 65] },   // Bb sus
  ];
  var NR_LEAD = [67, 70, 72, 75, 77];            // C minor, up high

  function neonRain(out) {
    var k = kit(), ci = 0, prev = null;

    // rain on glass, and a distant low hum
    var rain = ac.createBufferSource(), rg = G(0.02), rf = F('lowpass', 7500);
    rain.buffer = noise; rain.loop = true;
    rain.connect(F('highpass', 1700)).connect(rf); rf.connect(rg); rg.connect(out);
    rain.start(); k.osc(rain); k.lfo(0.06, 0.008, rg.gain);
    var hum = ac.createBufferSource(), hg = G(0.05);
    hum.buffer = noise; hum.loop = true;
    hum.connect(F('lowpass', 150)).connect(hg); hg.connect(out);
    hum.start(); k.osc(hum);

    // bass that follows the chord root
    var bass = ac.createOscillator(), bg = G(0.12);
    bass.type = 'sine'; bass.frequency.value = hz(NR_CHORDS[0].root); bass.connect(bg); bg.connect(out); bass.start(); k.osc(bass);

    // warm analog pad: detuned saws, a filter that opens and closes with each chord
    function chord() {
      var c = NR_CHORDS[ci++ % NR_CHORDS.length], t = ac.currentTime;
      if (prev) prev.fade();
      bass.frequency.setTargetAtTime(hz(c.root), t, 1.4);
      var fl = F('lowpass', 260, 1.2);
      fl.frequency.setValueAtTime(260, t);
      fl.frequency.setTargetAtTime(1500, t, 2.8);
      fl.frequency.setTargetAtTime(480, t + 11, 3);
      prev = bloom(out, c.notes, 1, 3.5, 3.2, function (m, dest) {
        var os = [], g = G(0.008);
        [-9, 9].forEach(function (dt) {
          var o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = dt;
          o.connect(g); o.start(); os.push(o);
        });
        g.connect(fl); fl.connect(dest);
        return os;
      });
    }
    k.every(chord, 20000, true);

    // the lead: one slow voice with vibrato and portamento, through a dark echo
    var o1 = ac.createOscillator(), o2 = ac.createOscillator(), mix = G(0), m2 = G(0.45), lf = F('lowpass', 1900, 0.8);
    o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = 5;
    o1.connect(mix); o2.connect(m2); m2.connect(mix); mix.connect(lf);
    var vib = ac.createOscillator(), vg = G(8); vib.frequency.value = 5.1; vib.connect(vg); vg.connect(o1.detune); vg.connect(o2.detune);
    o1.frequency.value = hz(70); o2.frequency.value = hz(70);
    [o1, o2, vib].forEach(function (o) { o.start(); k.osc(o); });
    var dl = ac.createDelay(2), fb = G(0.45), dlf = F('lowpass', 1500), dg = G(0.8);
    dl.delayTime.value = 0.62;
    lf.connect(dl); dl.connect(dlf); dlf.connect(fb); fb.connect(dl); dlf.connect(dg); dg.connect(out);
    lf.connect(out);
    function phrase() {
      var t = ac.currentTime + 0.1, n = 2 + ((Math.random() * 2) | 0), m = NR_LEAD[1 + ((Math.random() * 3) | 0)];
      for (var i = 0; i < n; i++) {
        var len = i === n - 1 ? 6 : 3.4, f = hz(m);
        o1.frequency.setTargetAtTime(f, t, 0.14); o2.frequency.setTargetAtTime(f, t, 0.14);
        mix.gain.setValueAtTime(0.0001, t);
        mix.gain.linearRampToValueAtTime(0.03, t + 0.4);
        mix.gain.setTargetAtTime(0.0001, t + len * 0.55, len * 0.22);
        t += len - 0.2;
        m = NR_LEAD[Math.max(0, Math.min(NR_LEAD.length - 1, NR_LEAD.indexOf(m) + (Math.random() < 0.7 ? -1 : 1)))];
      }
    }
    k.loop(phrase, 10000, 17000, 5000);
    return function () { k.halt(); if (prev) prev.fade(); };
  }

  /* ------------------------------------------------------------------ III  Pale Blue */

  var PB_CHORDS = [
    { root: 33, pad: [45, 52, 57, 60, 64, 71], arp: [57, 60, 64, 67, 71, 76] },   // Am9
    { root: 29, pad: [41, 48, 57, 60, 64, 69], arp: [57, 60, 64, 65, 67, 72] },   // Fmaj7 add9
    { root: 36, pad: [48, 55, 60, 64, 67, 74], arp: [60, 64, 67, 72, 74, 79] },   // C add9
    { root: 40, pad: [52, 59, 64, 67, 71, 79], arp: [59, 64, 67, 71, 76, 79] },   // Em7
  ];
  var PB_PAT = [[0, 3, 2, 4, 1, 3, 2, 5], [0, 2, 4, 3, 1, 4, 2, 3]];

  function paleBlue(out) {
    var k = kit(), ci = 0, prev = null, arp = PB_CHORDS[0].arp, step = 0, SP = 0.43;

    var bass = ac.createOscillator(), bg = G(0.13), b2 = ac.createOscillator(), b2g = G(0.035);
    bass.type = 'sine'; b2.type = 'sine';
    bass.frequency.value = hz(PB_CHORDS[0].root); b2.frequency.value = hz(PB_CHORDS[0].root + 12);
    bass.connect(bg); b2.connect(b2g); bg.connect(out); b2g.connect(out); bass.start(); b2.start(); k.osc(bass); k.osc(b2);

    // organ: two partials per note, swelling in and out
    function chord() {
      var c = PB_CHORDS[ci++ % PB_CHORDS.length], t = ac.currentTime;
      if (prev) prev.fade();
      arp = c.arp;
      bass.frequency.setTargetAtTime(hz(c.root), t, 0.9); b2.frequency.setTargetAtTime(hz(c.root + 12), t, 0.9);
      prev = bloom(out, c.pad, 1, 3.4, 2.8, function (m, dest) {
        var f = hz(m), fl = F('lowpass', 1700, 0.4), g = G(0.024), os = [];
        [[f, 1], [f * 2, 0.34]].forEach(function (p, j) {
          var o = ac.createOscillator(), pg = G(p[1]);
          o.type = 'sine'; o.frequency.value = p[0]; o.detune.value = j ? (Math.random() * 6 - 3) : 0;
          o.connect(pg); pg.connect(fl); o.start(); os.push(o);
        });
        fl.connect(g); g.connect(dest);
        return os;
      });
    }
    k.every(chord, 16000, true);

    // the arpeggio: a steady pulse that rises and falls in volume over about a minute
    var ab = G(0.7); ab.connect(out); k.lfo(0.017, 0.35, ab.gain);
    function pluck(m, t, vel) {
      var f = hz(m), g = ac.createGain(), fl = F('lowpass', 3200), o = ac.createOscillator(), o2 = ac.createOscillator(), g2 = G(0.28);
      o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03 * vel, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(fl); fl.connect(ab);
      o.start(t); o2.start(t); o.stop(t + 2.3); o2.stop(t + 2.3);
    }
    // a very faint clock
    var tickF = F('highpass', 3500);
    function tick(t) {
      var s = ac.createBufferSource(), g = ac.createGain();
      s.buffer = noise; g.gain.setValueAtTime(0.011, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      s.connect(tickF); tickF.connect(g); g.connect(out); s.start(t, Math.random() * 2, 0.05);
    }
    var nextT = ac.currentTime + 0.4;
    k.every(function () {
      while (nextT < ac.currentTime + 0.45) {
        var pat = PB_PAT[((step / 8) | 0) % 2], i = step % 8;
        if (Math.random() > 0.12) pluck(arp[pat[i]], nextT, i === 0 ? 1 : 0.62 + Math.random() * 0.2);
        if (i % 2 === 0) tick(nextT);
        step++; nextT += SP;
      }
    }, 120);
    return function () { k.halt(); if (prev) prev.fade(); };
  }

  /* ------------------------------------------------------------------ IV  Bright Side
     The odd one out: the cheerful one. A band playing "Always Look on the Bright Side of Life"
     (whistle, a reedy lead, nylon guitar, piano, bass, choir, strings and brushed-looking drums),
     played from the notes in js/bright-side.js. It keeps the live feel of the original MIDI file,
     and loops with a short breath between the end and the start. */

  function brightSide(out) {
    var D = window.BRIGHT_SIDE, k = kit();
    if (!D) return function () { k.halt(); };
    var U = 60 / D.bpm / D.unit, total = D.end + D.unit * 4, loop = 0, t0 = ac.currentTime + 0.4;
    var names = Object.keys(D.tracks), cur = {};
    names.forEach(function (n) { cur[n] = { i: 0, u: 0 }; });

    // the whistle goes through a short slapback
    var wg = G(1), dl = ac.createDelay(1), fb = G(0.2), dg = G(0.25);
    dl.delayTime.value = 0.19; wg.connect(out); wg.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(dg); dg.connect(out);

    function amp(v) { return Math.pow(v / 127, 1.3); }
    function env(g, t, pk, atk, hold, rel) {       // attack, hold at pk until `hold`, then fall to silence over `rel`
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(pk, t + atk);
      g.gain.setValueAtTime(pk, Math.max(t + atk, hold));
      g.gain.exponentialRampToValueAtTime(0.0001, Math.max(t + atk, hold) + rel);
      return Math.max(t + atk, hold) + rel;
    }
    function tone(type, f, t, stop, dest, det) {
      var o = ac.createOscillator(); o.type = type; o.frequency.value = f; if (det) o.detune.value = det;
      o.connect(dest); o.start(t); o.stop(stop); return o;
    }

    // WHISTLE: a sine with a touch of breath, a scoop into the note and vibrato on the long ones
    function whistle(m, t, len, v) {
      var f = hz(m), o = ac.createOscillator(), h = ac.createOscillator(), g = ac.createGain(), hg = G(0.05);
      var vib = ac.createOscillator(), vg = ac.createGain(), br = ac.createBufferSource(), bf = F('bandpass', f, 6), bg = G(0.1);
      o.frequency.setValueAtTime(f * 0.965, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      h.frequency.setValueAtTime(f * 1.93, t); h.frequency.exponentialRampToValueAtTime(f * 2, t + 0.06);
      vib.frequency.value = 5.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(len > 0.35 ? 10 : 3, t + Math.min(0.3, len * 0.6));
      vib.connect(vg); vg.connect(o.detune); vg.connect(h.detune);
      var stop = env(g, t, 0.1 * amp(v) * 1.5, 0.03, t + len * 0.85, 0.07);
      br.buffer = noise; br.connect(bf); bf.connect(bg); bg.connect(g);
      o.connect(g); h.connect(hg); hg.connect(g); g.connect(wg);
      [o, h, vib].forEach(function (x) { x.start(t); x.stop(stop + 0.05); });
      br.start(t, Math.random() * 2, stop - t + 0.1);
    }
    // LEAD (the sung line, as a soft sax): two reedy waves through a lowpass, a little vibrato
    function lead(m, t, len, v) {
      var f = hz(m), g = ac.createGain(), fl = F('lowpass', 1500 + v * 6, 0.7), vib = ac.createOscillator(), vg = ac.createGain();
      var stop = env(g, t, 0.075 * amp(v) * 1.6, 0.05, t + len * 0.9, 0.09);
      var bq = G(0.5), a = tone('sawtooth', f, t, stop + 0.05, fl), b = tone('square', f, t, stop + 0.05, bq, 6);
      bq.connect(fl);
      vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(len > 0.5 ? 9 : 2, t + Math.min(0.4, len * 0.7));
      vib.connect(vg); vg.connect(a.detune); vg.connect(b.detune); vib.start(t); vib.stop(stop + 0.05);
      fl.connect(g); g.connect(out);
    }
    // GUITAR / PIANO: plucked and struck notes that decay by themselves
    function guitar(m, t, len, v) {
      var f = hz(m), g = ac.createGain(), fl = F('lowpass', 2400, 0.6), dur = Math.min(1.6, Math.max(0.5, len) + 0.25);
      fl.frequency.setValueAtTime(5000, t); fl.frequency.exponentialRampToValueAtTime(1400, t + 0.25);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.075 * amp(v) * 1.5, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      var s = G(0.25); s.connect(fl);
      tone('triangle', f, t, t + dur + 0.05, fl); tone('sawtooth', f, t, t + dur + 0.05, s);
      fl.connect(g); g.connect(out);
    }
    function piano(m, t, len, v) {
      var f = hz(m), g = ac.createGain(), fl = F('lowpass', 1400 + v * 25), dur = Math.min(2.2, Math.max(0.35, len * 1.1) + 0.25), h = G(0.3);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03 * amp(v) * 1.8, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001 + 0.012 * amp(v), t + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      tone('sine', f, t, t + dur + 0.05, g); tone('triangle', f * 2, t, t + dur + 0.05, h); h.connect(g);
      g.connect(fl); fl.connect(out);
    }
    function bass(m, t, len, v) {
      var f = hz(m), g = ac.createGain(), g2 = G(0.35), stop = env(g, t, 0.17 * amp(v) * 1.3, 0.008, t + Math.min(len, 0.5) * 0.7, 0.14);
      tone('sine', f, t, stop + 0.05, g); tone('triangle', f, t, stop + 0.05, g2); g2.connect(g); g.connect(out);
    }
    // CHOIR / STRINGS: soft pads that breathe in and out with each note
    function pad(m, t, len, v, o) {
      var f = hz(m), g = ac.createGain(), fl = F('lowpass', o.cut, 0.5), stop = env(g, t, o.gain * amp(v) * 1.5, o.atk, t + len, o.rel);
      [-7, 7].forEach(function (d) { tone(o.type, f, t, stop + 0.05, fl, d); });
      tone('sine', f, t, stop + 0.05, fl);
      fl.connect(g); g.connect(out);
    }
    var CH = { type: 'sawtooth', cut: 1000, gain: 0.011, atk: 0.14, rel: 0.3 }, ST = { type: 'sawtooth', cut: 1700, gain: 0.009, atk: 0.2, rel: 0.4 };

    // DRUMS: foot-tap kick, rim click, soft hats and ride, toms
    function hit(t, hpf, peak, dec, q) {
      var s = ac.createBufferSource(), f = q ? F('bandpass', hpf, q) : F('highpass', hpf), g = ac.createGain();
      s.buffer = noise; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 2, dec + 0.05);
    }
    function thump(t, f0, f1, peak, dec) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec * 0.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + dec + 0.05);
    }
    function drum(p, t, v) {
      var a = amp(v) * 1.4;
      if (p === 36) { thump(t, 130, 48, 0.14 * a, 0.18); }
      else if (p === 37) { hit(t, 1800, 0.05 * a, 0.05, 2); thump(t, 900, 500, 0.02 * a, 0.03); }
      else if (p === 42) hit(t, 7000, 0.012 * a, 0.045);
      else if (p === 51) { hit(t, 6000, 0.01 * a, 0.28); hit(t, 3400, 0.004 * a, 0.2, 3); }
      else if (p === 49) hit(t, 4500, 0.03 * a, 1.2);
      else if (p === 48 || p === 45 || p === 41) thump(t, p === 48 ? 200 : p === 45 ? 150 : 110, p === 48 ? 120 : p === 45 ? 90 : 70, 0.1 * a, 0.3);
    }

    var VOICES = { lead: lead, whistle: whistle, bass: bass, guitar: guitar, piano: piano,
                   choir: function (m, t, l, v) { pad(m, t, l, v, CH); }, strings: function (m, t, l, v) { pad(m, t, l, v, ST); } };
    // schedule half a second ahead, walking each track's list
    k.every(function () {
      var horizon = ac.currentTime + 0.6;
      names.forEach(function (n) {
        var f = D.tracks[n], c = cur[n], w = n === 'drums' ? 3 : 4;
        while (true) {
          if (c.i >= f.length) break;
          var u = c.u + f[c.i];
          if (t0 + (loop * total + u) * U > horizon) break;
          if (w === 3) drum(f[c.i + 1], t0 + (loop * total + u) * U, f[c.i + 2]);
          else VOICES[n](f[c.i + 2], t0 + (loop * total + u) * U, f[c.i + 1] * U, f[c.i + 3]);
          c.u = u; c.i += w;
        }
      });
      // when every track has played out, go round again after a short breath
      if (names.every(function (n) { return cur[n].i >= D.tracks[n].length; })) {
        loop++; names.forEach(function (n) { cur[n] = { i: 0, u: 0 }; });
      }
    }, 100);
    return function () { k.halt(); };
  }

  /* ------------------------------------------------------------------ engine */

  var TRACKS = [
    { name: 'Deep Field', start: deepField, lp: 2400, wet: 0.75, dry: 0.55 },
    { name: 'Neon Rain', start: neonRain, lp: 3800, wet: 0.7, dry: 0.6, vol: 0.8 },
    { name: 'Pale Blue', start: paleBlue, lp: 5200, wet: 0.85, dry: 0.5 },
    { name: 'Bright Side', start: brightSide, lp: 9000, wet: 0.22, dry: 0.95, vol: 0.5 },
  ];

  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = G(0);
    an = ac.createAnalyser(); an.fftSize = 64; data = new Uint8Array(an.frequencyBinCount);
    bus = G(1); dry = G(0.55); wet = G(0.75); lp = F('lowpass', 2400);
    var conv = ac.createConvolver(); conv.buffer = impulse(6, 2.2);
    bus.connect(dry); bus.connect(conv); conv.connect(wet);
    dry.connect(lp); wet.connect(lp); lp.connect(master); master.connect(an); an.connect(ac.destination);
    meter = ac.createAnalyser(); meter.fftSize = 32768; master.connect(meter);
    noise = noiseBuffer();
  }

  function begin() {
    var T = TRACKS[cur], t = ac.currentTime, tg = G(0);
    tg.connect(bus); tg.gain.setTargetAtTime(T.vol || 1, t, 1.6);
    lp.frequency.setTargetAtTime(T.lp, t, 1.5); wet.gain.setTargetAtTime(T.wet, t, 1.5); dry.gain.setTargetAtTime(T.dry, t, 1.5);
    run = { tg: tg, halt: T.start(tg) };
  }

  function end(tau) {
    if (!run) return;
    var r = run, t = ac.currentTime; run = null;
    r.tg.gain.cancelScheduledValues(t);
    r.tg.gain.setTargetAtTime(0, t, tau);
    r.halt();
    setTimeout(function () { try { r.tg.disconnect(); } catch (e) { /* ignore */ } }, 10000);
  }

  function whenRunning(ms) {
    return new Promise(function (resolve) {
      if (ac.state === 'running') return resolve(true);
      var t = setTimeout(function () { ac.removeEventListener('statechange', h); resolve(ac.state === 'running'); }, ms);
      function h() { if (ac.state === 'running') { clearTimeout(t); ac.removeEventListener('statechange', h); resolve(true); } }
      ac.addEventListener('statechange', h);
    });
  }

  function fadeIn() {
    on = true;
    master.gain.setTargetAtTime(0.62, ac.currentTime, 1.2);
    begin();
  }

  /* Start playing. Resolves true when it is playing. With fromGesture false (page load) it never
     asks the browser to resume: if autoplay is blocked it just resolves false, and the caller waits
     for a tap or key press and calls again with fromGesture true. */
  function start(fromGesture) {
    return new Promise(function (resolve) {
      try {
        if (!ac) init();
        if (on) return resolve(true);
        if (fromGesture) {
          ac.resume().then(function () { if (!on) { if (ac.state === 'running') fadeIn(); } resolve(on); }).catch(function () { resolve(false); });
        } else {
          whenRunning(350).then(function (ok) { if (ok && !on) fadeIn(); resolve(on); });
        }
      } catch (e) { on = false; resolve(false); }
    });
  }

  function stop() {
    if (!on || !ac) return;
    on = false;
    master.gain.setTargetAtTime(0, ac.currentTime, 0.8);
    end(0.8);
    setTimeout(function () { if (!on && ac) ac.suspend(); }, 3500);
  }

  function toggle() {
    if (on) { stop(); return Promise.resolve(false); }
    return start(true);
  }

  /* Pick a soundtrack by index. While playing, the old one fades under the new. */
  function set(i, persist) {
    i = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    if (i === cur) return TRACKS[cur].name;
    cur = i;
    if (persist !== false) { try { localStorage.setItem(KEY, String(cur)); } catch (e) { /* private mode */ } }
    if (on && ac) { end(1.4); begin(); }
    return TRACKS[cur].name;
  }

  /* Move to another soundtrack (delta of +1 or -1). */
  function select(delta) { return set(cur + delta, true); }

  function chime() {
    if (!on || !ac || !run) return;
    var n = ac.currentTime;
    [880, 1318.5].forEach(function (f, k) { blip(bus, 'sine', f, n + k * 0.07, 0.05, 0.01, 1.6); });
  }

  /* Overall loudness (RMS of the output), used to keep the soundtracks level with each other. */
  function rms() {
    if (!on || !meter) return 0;
    var b = new Float32Array(meter.fftSize), sum = 0;
    meter.getFloatTimeDomainData(b);
    for (var i = 0; i < b.length; i++) sum += b[i] * b[i];
    return Math.sqrt(sum / b.length);
  }

  function levels() { if (!on || !an) return null; an.getByteFrequencyData(data); return data; }

  window.QuotesSound = {
    start: start, toggle: toggle, select: select, set: set, chime: chime, levels: levels, rms: rms,
    get on() { return on; },
    get track() { return cur; },
    get name() { return TRACKS[cur].name; },
    tracks: TRACKS.map(function (t) { return t.name; }),
    slugs: TRACKS.map(function (t) { return t.name.toLowerCase().replace(/\s+/g, '-'); }),
  };
})();
