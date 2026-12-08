// The looks. One typeface (Inter Tight), five layouts, several grounds. See DESIGN.md.
//
// A look = a layout on a ground:
//   layout   purpose | swiss | highlight | cursor | ghost   (structure, in css/style.css)
//   ground   cobalt | sky | paper | lime | ink | night       (colours, below)
//   tone     'dark' | 'light' | 'color'                      (used by the dark/light switch)
//
// Other fields:
//   em        which words get the accent treatment: none | head | tail | half | longest
//   bleed     swiss only: how much of the last line may run off the bottom (0.3 = 30% of a line)
//   max       biggest font size, as a share of the slot's shorter side
//   maxWords  quotes longer than this skip the look
//   ui        colours of the floating control bar
//
// Quotes get looks in a fixed shuffled order, or pin one with "theme": "<id>" in quotes.json.
(function () {
  var C = {
    cobalt: '#1233f0', lime: '#e8ff4a', butter: '#ffe84d',
    ink: '#0e0e0e', night: '#060b2b',
    paper: '#fbfbf9', sky: '#cfe1ff',
    navy: '#0d1b3d', deep: '#0a1a66', azure: '#0a2cff', band: '#2252ee', black: '#0b1020',
    white: '#ffffff',
  };
  var FONT = '"Inter Tight", "Helvetica Neue", Arial, sans-serif';
  var NAMES = { cobalt: 'Cobalt', sky: 'Sky', paper: 'Paper', lime: 'Lime', ink: 'Ink', night: 'Night' };
  var LAYOUT_NAMES = { purpose: 'Purpose', swiss: 'Swiss', highlight: 'Highlight', cursor: 'Cursor', ghost: 'Ghost' };
  var TONE = { cobalt: 'color', sky: 'light', paper: 'light', lime: 'light', ink: 'dark', night: 'dark' };

  // Per-layout type settings, shared by every ground.
  var BASE = {
    purpose:   { fw: 800, ls: '-0.055em', lh: 0.84, tt: 'uppercase', em: 'head', max: 0.42, maxWords: 14, deco: [] },
    swiss:     { fw: 800, ls: '-0.065em', lh: 0.84, em: 'none', bleed: 0.3, max: 0.62, maxWords: 14, deco: [] },
    highlight: { fw: 800, ls: '-0.05em',  lh: 0.92, em: 'tail', max: 0.5, maxWords: 18, deco: [] },
    cursor:    { fw: 700, ls: '-0.045em', lh: 0.9,  em: 'none', max: 0.5, maxWords: 22, deco: ['dots', 'cursor'], rpad: 'clamp(0px, 24vmin, 320px)' },
    ghost:     { fw: 800, ls: '-0.05em',  lh: 0.9,  em: 'half', max: 0.5, maxWords: 24, deco: ['grid'] },
  };

  var T = [];
  function look(layout, ground, v) {
    var t = {};
    Object.keys(BASE[layout]).forEach(function (k) { t[k] = BASE[layout][k]; });
    Object.keys(v).forEach(function (k) { t[k] = v[k]; });
    t.id = layout + '-' + ground;
    t.name = LAYOUT_NAMES[layout] + ' ' + NAMES[ground];
    t.layout = layout; t.ground = ground; t.tone = TONE[ground];
    t.font = FONT;
    t.bg = t.bg || C[ground];
    t.ui = t.ui || { fg: t.head || t.fg, bg: t.bg };
    T.push(t);
  }

  // ---- purpose: header strip, huge caps, badge, name underneath
  look('purpose', 'cobalt', { fg: C.lime,   accent2: C.white, head: C.white });
  look('purpose', 'ink',    { fg: C.butter, accent2: C.white, head: C.white });
  look('purpose', 'night',  { fg: C.lime,   accent2: C.white, head: C.white });
  look('purpose', 'lime',   { fg: C.cobalt, accent2: C.black, head: C.black, heart: C.cobalt });
  look('purpose', 'paper',  { fg: C.cobalt, accent2: C.navy,  head: C.navy });

  // ---- swiss: ruled header with the whole citation, type bleeding off the bottom
  look('swiss', 'sky',    { fg: C.azure,  head: C.deep });
  look('swiss', 'cobalt', { fg: C.white,  head: C.white });
  look('swiss', 'ink',    { fg: C.white,  head: C.white });
  look('swiss', 'night',  { fg: C.lime,   head: C.white });
  look('swiss', 'lime',   { fg: C.cobalt, head: C.black, heart: C.cobalt });

  // ---- highlight: a band behind the closing words, connector dots, name as a button
  look('highlight', 'paper',  { fg: C.navy,  accent: C.band,   bandfg: C.white });
  look('highlight', 'ink',    { fg: C.white, accent: '#2d55ff', bandfg: C.white });
  look('highlight', 'cobalt', { fg: C.white, accent: C.lime,   bandfg: C.black });
  look('highlight', 'night',  { fg: C.white, accent: C.lime,   bandfg: C.black });
  look('highlight', 'lime',   { fg: C.navy,  accent: C.cobalt, bandfg: C.white, heart: C.cobalt });

  // ---- cursor: dot grid and a pixel cursor
  look('cursor', 'cobalt', { fg: C.white, accent: C.white, dot: 'rgb(255 255 255 / .5)' });
  look('cursor', 'ink',    { fg: C.white, accent: C.white, dot: 'rgb(255 255 255 / .38)' });
  look('cursor', 'paper',  { fg: C.navy,  accent: C.navy,  dot: 'rgb(13 27 61 / .3)' });
  look('cursor', 'lime',   { fg: C.navy,  accent: C.navy,  dot: 'rgb(13 27 61 / .3)', heart: C.cobalt });

  // ---- ghost: first half ghosted, second half loud, on a grid
  look('ghost', 'ink',    { fg: C.white, dim: '#474747', accent: C.butter, line: 'rgb(255 255 255 / .09)', ui: { fg: C.butter, bg: C.ink } });
  look('ghost', 'night',  { fg: C.white, dim: '#2b3470', accent: C.lime,   line: 'rgb(140 160 255 / .14)', ui: { fg: C.lime, bg: C.night } });
  look('ghost', 'cobalt', { fg: C.white, dim: '#5a78ff', accent: C.lime,   line: 'rgb(255 255 255 / .14)', ui: { fg: C.lime, bg: C.cobalt } });
  look('ghost', 'paper',  { fg: C.navy,  dim: '#c7ccd8', accent: C.cobalt, line: 'rgb(13 27 61 / .09)' });

  window.THEMES = T;
})();
