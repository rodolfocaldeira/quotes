/* Ambient sound: a slow generative drone (low organ chords) with sparse bell notes through a long
   reverb. Nothing plays until the visitor asks, and it fades in and out. No audio files.
   Exposes window.QuotesSound { toggle(), chime(), levels(), on }. */
(function () {
  'use strict';

  var ac, master, an, bus, on = false, chordTimer, bellTimer, ci = 0, voices = [], data;
  var CHORDS = [
    [146.83, 220, 261.63, 329.63, 349.23],   // Dm9
    [116.54, 174.61, 220, 293.66, 349.23],   // Bb maj7
    [98, 146.83, 196, 233.08, 293.66],       // Gm7
    [110, 164.81, 220, 293.66, 329.63],      // Asus
  ];
  var BELLS = [587.33, 698.46, 783.99, 880, 1046.5, 1174.66];

  function impulse(sec, decay) {
    var n = ac.sampleRate * sec, b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
    return b;
  }

  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0;
    an = ac.createAnalyser(); an.fftSize = 64; data = new Uint8Array(an.frequencyBinCount);
    bus = ac.createGain();
    var dry = ac.createGain(), wet = ac.createGain(), conv = ac.createConvolver(), lp = ac.createBiquadFilter();
    conv.buffer = impulse(6, 2.2);
    dry.gain.value = 0.55; wet.gain.value = 0.75;
    lp.type = 'lowpass'; lp.frequency.value = 2400;
    bus.connect(dry); bus.connect(conv); conv.connect(wet);
    dry.connect(lp); wet.connect(lp); lp.connect(master); master.connect(an); an.connect(ac.destination);
    // sub drone, with a slow tremolo
    [[36.71, 0.16], [73.42, 0.07]].forEach(function (p) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = p[0]; g.gain.value = p[1];
      o.connect(g); g.connect(bus); o.start();
      var l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = 0.05 + Math.random() * 0.04; lg.gain.value = p[1] * 0.4;
      l.connect(lg); lg.connect(g.gain); l.start();
    });
  }

  function chord() {
    var now = ac.currentTime;
    voices.forEach(function (v) {
      v.g.gain.cancelScheduledValues(now);
      v.g.gain.setTargetAtTime(0, now, 2.6);
      v.o.forEach(function (o) { o.stop(now + 14); });
    });
    voices = [];
    CHORDS[ci++ % CHORDS.length].forEach(function (f) {
      var g = ac.createGain(), fl = ac.createBiquadFilter(), os = [];
      fl.type = 'lowpass'; fl.frequency.value = 520 + Math.random() * 260; fl.Q.value = 0.5;
      g.gain.value = 0; g.gain.setTargetAtTime(0.02, now, 3);
      [-7, 7].forEach(function (dt) {
        var o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt;
        o.connect(fl); o.start(); os.push(o);
      });
      var s = ac.createOscillator(), sg = ac.createGain();
      s.type = 'sine'; s.frequency.value = f / 2; sg.gain.value = 0.9;
      s.connect(sg); sg.connect(fl); s.start(); os.push(s);
      fl.connect(g); g.connect(bus);
      voices.push({ g: g, o: os });
    });
  }

  function ring() {
    if (!on) return;
    var now = ac.currentTime, f = BELLS[(Math.random() * BELLS.length) | 0];
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 5);
    o.connect(g); g.connect(bus); o.start(now); o.stop(now + 5.2);
    bellTimer = setTimeout(ring, 5000 + Math.random() * 7000);
  }

  function toggle() {
    return new Promise(function (resolve) {
      try {
        if (!ac) init();
        on = !on;
        if (on) {
          ac.resume().then(function () {
            master.gain.setTargetAtTime(0.7, ac.currentTime, 1.2);
            chord(); chordTimer = setInterval(chord, 18000); bellTimer = setTimeout(ring, 2500);
            resolve(true);
          }).catch(function () { on = false; resolve(false); });
        } else {
          master.gain.setTargetAtTime(0, ac.currentTime, 0.8);
          clearInterval(chordTimer); clearTimeout(bellTimer);
          setTimeout(function () { if (!on) ac.suspend(); }, 3500);
          resolve(false);
        }
      } catch (e) { on = false; resolve(false); }
    });
  }

  function chime() {
    if (!on || !ac) return;
    var n = ac.currentTime;
    [880, 1318.5].forEach(function (f, k) {
      var o = ac.createOscillator(), g = ac.createGain(), t = n + k * 0.07;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 1.7);
    });
  }

  function levels() { if (!on || !an) return null; an.getByteFrequencyData(data); return data; }

  window.QuotesSound = { toggle: toggle, chime: chime, levels: levels, get on() { return on; } };
})();
