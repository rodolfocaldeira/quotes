// The poster looks. Each quote is assigned one (see app.js), or pin one with "theme": "<id>" in quotes.json.
//
// layout   which structure to use (css/style.css has one block per layout)
// deco     background/foreground ornaments (built in app.js, styled in style.css)
// em       which words get the accent treatment: none | head | tail | half | lead | longest
// bleed    how far past the slot the text may grow (1.2 = may run 20% off the bottom edge)
// max      biggest font size, as a share of the slot's shorter side
// maxWords quotes longer than this skip the look
// ui       colours of the floating control bar (defaults to fg on bg)
// vars     any extra CSS custom properties
(function () {
  var INTER = '"Inter Tight", "Helvetica Neue", Arial, sans-serif';
  var T = [];
  function add(t) { t.layout = t.layout || 'stack'; T.push(t); }

  // 1 · blue grid with a pixel cursor
  add({ id: 'normalize', name: 'Normalize', layout: 'stack', deco: ['dots', 'cursor'],
    bg: '#1233f0', fg: '#ffffff', accent: '#ffffff', font: INTER, fw: 700, ls: '-0.045em', lh: 0.9,
    em: 'none', max: 0.5, rpad: 'clamp(0px, 24vmin, 320px)', maxWords: 22 });

  // 2 · dark with grid lines, first half ghosted, second half loud
  add({ id: 'actually-works', name: 'Actually works', layout: 'split', deco: ['grid'],
    bg: '#0e0e0e', fg: '#ffffff', dim: '#474747', accent: '#ffe84d', font: INTER, fw: 800, ls: '-0.05em', lh: 0.9,
    em: 'half', max: 0.5, maxWords: 24, ui: { fg: '#ffe84d', bg: '#0e0e0e' } });

  // 3–5 · giant stacked caps with a badge, header strip and footer
  add({ id: 'purpose-blue', name: 'Purpose blue', layout: 'purpose',
    bg: '#1233f0', fg: '#e8ff4a', accent2: '#ffffff', head: '#ffffff', font: INTER, fw: 800, ls: '-0.055em', lh: 0.84, tt: 'uppercase',
    em: 'head', max: 0.42, maxWords: 14, ui: { fg: '#ffffff', bg: '#1233f0' } });
  add({ id: 'purpose-red', name: 'Purpose red', layout: 'purpose',
    bg: '#ff3d1f', fg: '#111111', accent2: '#ffffff', head: '#111111', font: '"Archivo", ' + INTER, fw: 900, ls: '-0.05em', lh: 0.84, tt: 'uppercase',
    em: 'head', max: 0.42, maxWords: 14, ui: { fg: '#111111', bg: '#ff3d1f' }, heart: '#ffffff' });
  add({ id: 'purpose-green', name: 'Purpose green', layout: 'purpose',
    bg: '#0c3b2e', fg: '#d4ff3a', accent2: '#ffffff', head: '#ffffff', font: INTER, fw: 800, ls: '-0.055em', lh: 0.84, tt: 'uppercase',
    em: 'head', max: 0.42, maxWords: 14, ui: { fg: '#d4ff3a', bg: '#0c3b2e' } });

  // 6–9 · Swiss poster: ruled header, huge type bleeding off the bottom
  add({ id: 'swiss-yellow', name: 'Swiss yellow', layout: 'swiss',
    bg: '#ffeb00', fg: '#151515', font: INTER, fw: 800, ls: '-0.065em', lh: 0.84,
    em: 'none', bleed: 1.12, max: 0.62, maxWords: 10 });
  add({ id: 'swiss-red', name: 'Swiss red', layout: 'swiss',
    bg: '#f2f0ea', fg: '#e8321a', head: '#111111', font: INTER, fw: 800, ls: '-0.065em', lh: 0.84,
    em: 'none', bleed: 1.12, max: 0.62, maxWords: 10, ui: { fg: '#111111', bg: '#f2f0ea' }, heart: '#e8321a' });
  add({ id: 'swiss-pink', name: 'Swiss pink', layout: 'swiss',
    bg: '#ff9bd2', fg: '#111111', font: '"Archivo", ' + INTER, fw: 900, ls: '-0.06em', lh: 0.84,
    em: 'none', bleed: 1.12, max: 0.62, maxWords: 10, heart: '#111111' });
  add({ id: 'swiss-blue', name: 'Swiss blue', layout: 'swiss',
    bg: '#cfe1ff', fg: '#0a2cff', head: '#0a1a66', font: INTER, fw: 800, ls: '-0.065em', lh: 0.84,
    em: 'none', bleed: 1.12, max: 0.62, maxWords: 10, ui: { fg: '#0a1a66', bg: '#cfe1ff' } });

  // 10–12 · a band of colour behind the last words, with connector dots
  add({ id: 'better-design', name: 'Better design', layout: 'highlight',
    bg: '#fbfbf9', fg: '#0d1b3d', accent: '#2252ee', font: INTER, fw: 800, ls: '-0.05em', lh: 0.92,
    em: 'tail', max: 0.5, maxWords: 16 });
  add({ id: 'mint-band', name: 'Mint band', layout: 'highlight',
    bg: '#e4f6ec', fg: '#0b2a1c', accent: '#0aa06a', font: '"Bricolage Grotesque", ' + INTER, fw: 800, ls: '-0.045em', lh: 0.94,
    em: 'tail', max: 0.5, maxWords: 16 });
  add({ id: 'night-band', name: 'Night band', layout: 'highlight',
    bg: '#111111', fg: '#ffffff', accent: '#ff5a1f', font: '"Manrope", ' + INTER, fw: 800, ls: '-0.045em', lh: 0.96,
    em: 'tail', max: 0.5, maxWords: 16 });

  // 13–15 · script on a sky
  add({ id: 'sky-day', name: 'Sky', layout: 'sky', deco: ['clouds'],
    bg: 'linear-gradient(180deg, #0a52d2 0%, #2a80e4 55%, #6fb0f1 100%)', fg: '#ffffff',
    font: '"Mr Dafoe", cursive', font2: '"Quicksand", sans-serif', fw: 400, lh: 1.05, ta: 'center',
    em: 'lead', max: 0.5, maxWords: 22, ui: { fg: '#ffffff', bg: '#0a52d2' } });
  add({ id: 'sky-sunset', name: 'Sunset', layout: 'sky', deco: ['sun', 'clouds'],
    bg: 'linear-gradient(180deg, #2a1b5e 0%, #a8478f 42%, #ff8f67 78%, #ffd08a 100%)', fg: '#fff6ea',
    font: '"Yellowtail", cursive', font2: '"Quicksand", sans-serif', fw: 400, lh: 1.05, ta: 'center',
    em: 'lead', max: 0.5, maxWords: 22, cloud: '#ffd2b8', ui: { fg: '#fff6ea', bg: '#2a1b5e' } });
  add({ id: 'sky-night', name: 'Night sky', layout: 'sky', deco: ['stars', 'moon'],
    bg: 'linear-gradient(180deg, #040920 0%, #0c1b52 65%, #1b3a86 100%)', fg: '#f3f6ff',
    font: '"Sacramento", cursive', font2: '"Quicksand", sans-serif', fw: 400, lh: 1.05, ta: 'center',
    em: 'lead', max: 0.5, maxWords: 22, ui: { fg: '#f3f6ff', bg: '#040920' } });

  // 16–17 · wide geometric caps beside a halftone sphere
  add({ id: 'halftone-dark', name: 'Halftone dark', layout: 'halftone', deco: ['sphere'],
    bg: '#0a0a0a', fg: '#ffffff', head: '#ffffff', font: '"Outfit", sans-serif', fw: 800, ls: '-0.015em', lh: 0.98, tt: 'uppercase',
    em: 'none', max: 0.4, maxWords: 12 });
  add({ id: 'halftone-light', name: 'Halftone light', layout: 'halftone', deco: ['sphere'],
    bg: '#e9e9e4', fg: '#ffffff', head: '#0a0a0a', font: '"Outfit", sans-serif', fw: 800, ls: '-0.015em', lh: 0.98, tt: 'uppercase',
    em: 'none', max: 0.4, maxWords: 12, ui: { fg: '#0a0a0a', bg: '#e9e9e4' }, vars: { '--sph': 'dark' } });

  // 18 · round geometric type, one word in teal, diagonal bars
  add({ id: 'nobody', name: 'Teal on black', layout: 'stack', deco: ['stripes'],
    bg: '#050505', fg: '#ececec', accent: '#2aa8a8', font: '"League Spartan", sans-serif', fw: 800, ls: '-0.01em', lh: 1.04,
    em: 'longest', max: 0.5, rpad: 'clamp(0px, 14vmin, 200px)', maxWords: 24 });
  // 19 · same family on navy with emoticons
  add({ id: 'emoticons', name: 'Emoticons', layout: 'stack', deco: ['emoticons'],
    bg: '#23217a', fg: '#31d0c2', accent: '#ffffff', font: '"League Spartan", sans-serif', fw: 800, ls: '-0.01em', lh: 1.08,
    em: 'none', max: 0.5, maxWords: 16, vars: { '--emo': '#e8e8ec' } });
  // 20 · bold italic caps on a light page, brush smudge
  add({ id: 'luck', name: 'Italic', layout: 'stack', deco: ['smudge'],
    bg: '#f4f4f1', fg: '#26258a', accent: '#2aa89a', font: '"Kanit", sans-serif', font2: '"Kanit", sans-serif', fs: 'italic', fw: 800, ls: '0em', lh: 0.98, tt: 'uppercase',
    em: 'longest', max: 0.6, maxWords: 16, ui: { fg: '#26258a', bg: '#f4f4f1' } });

  // 21–23 · ultra-condensed caps with a side column
  add({ id: 'do-more', name: 'Condensed blue', layout: 'condensed',
    bg: '#f6f6f2', fg: '#1b3fb8', font: '"Anton", sans-serif', font2: INTER, fw: 400, ls: '0em', lh: 0.95, tt: 'uppercase',
    em: 'none', dot: true, max: 0.6, maxWords: 12, ui: { fg: '#1b3fb8', bg: '#f6f6f2' } });
  add({ id: 'do-more-orange', name: 'Condensed orange', layout: 'condensed',
    bg: '#ff5a1f', fg: '#111111', font: '"Anton", sans-serif', font2: INTER, fw: 400, ls: '0em', lh: 0.95, tt: 'uppercase',
    em: 'tail', accent: '#ffffff', dot: true, max: 0.6, maxWords: 12, ui: { fg: '#111111', bg: '#ff5a1f' }, heart: '#111111' });
  add({ id: 'do-more-pink', name: 'Condensed pink', layout: 'condensed',
    bg: '#ffc4df', fg: '#4a0a2b', font: '"Big Shoulders Display", sans-serif', font2: INTER, fw: 900, ls: '-0.005em', lh: 0.9, tt: 'uppercase',
    em: 'none', dot: true, max: 0.62, maxWords: 12, ui: { fg: '#4a0a2b', bg: '#ffc4df' }, heart: '#d4194f' });

  // 24–26 · serif, quiet
  add({ id: 'serif-blush', name: 'Blush serif', layout: 'centered', deco: ['qmark'],
    bg: '#f6dede', fg: '#123b2b', accent: '#b3263b', font: '"Playfair Display", Georgia, serif', font2: '"Playfair Display", Georgia, serif', fw: 700, ls: '-0.02em', lh: 1.08, ta: 'left',
    em: 'tail', max: 0.4, maxWords: 30, ui: { fg: '#123b2b', bg: '#f6dede' }, vars: { '--emfs': 'italic' } });
  add({ id: 'serif-plum', name: 'Plum serif', layout: 'centered', deco: ['qmark'],
    bg: '#3a1024', fg: '#f8d9df', accent: '#ff9bb0', font: '"Instrument Serif", Georgia, serif', font2: '"Instrument Serif", Georgia, serif', fw: 400, ls: '-0.02em', lh: 1.0, ta: 'left',
    em: 'tail', max: 0.5, maxWords: 30, ui: { fg: '#f8d9df', bg: '#3a1024' }, vars: { '--emfs': 'italic' } });
  add({ id: 'serif-lilac', name: 'Lilac serif', layout: 'centered',
    bg: '#d8cbff', fg: '#1c1244', accent: '#6a3df0', font: '"DM Serif Display", Georgia, serif', font2: '"DM Serif Display", Georgia, serif', fw: 400, ls: '-0.015em', lh: 1.04, ta: 'center',
    em: 'tail', max: 0.4, maxWords: 30, ui: { fg: '#1c1244', bg: '#d8cbff' }, vars: { '--emfs': 'italic' } });

  // 27–28 · blurred colour fields with grain
  add({ id: 'mesh-sunset', name: 'Mesh sunset', layout: 'centered', deco: ['mesh', 'grain'],
    bg: '#2a0a4a', fg: '#ffffff', font: '"Syne", sans-serif', font2: '"Syne", sans-serif', fw: 800, ls: '-0.035em', lh: 0.96, ta: 'left',
    em: 'tail', max: 0.42, maxWords: 22, ui: { fg: '#ffffff', bg: '#2a0a4a' },
    vars: { '--m1': '#ff7a3d', '--m2': '#ff2e7e', '--m3': '#6a2cff', '--m4': '#ffb347', '--emo': '.55' } });
  add({ id: 'mesh-aurora', name: 'Mesh aurora', layout: 'centered', deco: ['mesh', 'grain'],
    bg: '#04201f', fg: '#f1fff9', font: '"Unbounded", sans-serif', font2: '"Unbounded", sans-serif', fw: 700, ls: '-0.04em', lh: 1.05, ta: 'left',
    em: 'tail', max: 0.32, maxWords: 22, ui: { fg: '#f1fff9', bg: '#04201f' },
    vars: { '--m1': '#00d9a5', '--m2': '#2d6bff', '--m3': '#8a2bff', '--m4': '#00a8d8', '--emo': '.5' } });

  // 29 · outline caps
  add({ id: 'outline', name: 'Outline', layout: 'centered',
    bg: '#b9a8ff', fg: '#170c3a', font: '"Anton", sans-serif', font2: INTER, fw: 400, ls: '0.005em', lh: 0.98, tt: 'uppercase', ta: 'center',
    em: 'tail', accent: '#170c3a', max: 0.5, maxWords: 16, ui: { fg: '#170c3a', bg: '#b9a8ff' }, vars: { '--stroke': '#170c3a' }, outline: true });

  // 30 · neon sign
  add({ id: 'neon', name: 'Neon', layout: 'centered',
    bg: '#0d0620', fg: '#ff4fd8', accent: '#4df3ff', font: '"Tilt Neon", sans-serif', font2: '"Tilt Neon", sans-serif', fw: 400, ls: '0.01em', lh: 1.08, ta: 'center',
    em: 'tail', max: 0.4, maxWords: 22, ui: { fg: '#ff4fd8', bg: '#0d0620' }, heart: '#ff4fd8', neon: true });

  // 31 · graph paper and marker
  add({ id: 'notebook', name: 'Notebook', layout: 'centered', deco: ['graph'],
    bg: '#fdfdfb', fg: '#1d2c9b', accent: '#1d2c9b', font: '"Caveat", cursive', font2: '"Caveat", cursive', fw: 700, ls: '0em', lh: 1.02, ta: 'left',
    em: 'tail', max: 0.4, maxWords: 30, ui: { fg: '#1d2c9b', bg: '#fdfdfb' }, marker: true });

  // 32 · chalkboard
  add({ id: 'chalk', name: 'Chalkboard', layout: 'centered', deco: ['chalk'],
    bg: '#1d3b34', fg: '#f2efe4', accent: '#ffd97a', font: '"Gochi Hand", cursive', font2: '"Gochi Hand", cursive', fw: 400, ls: '0.01em', lh: 1.1, ta: 'center',
    em: 'tail', max: 0.4, maxWords: 30, ui: { fg: '#f2efe4', bg: '#1d3b34' } });

  // 33–34 · pixel type
  add({ id: 'pixel-arcade', name: 'Arcade', layout: 'centered', deco: ['scan'],
    bg: '#2a1a5e', fg: '#ffe45e', accent: '#ff5fa2', font: '"Press Start 2P", monospace', font2: '"Press Start 2P", monospace', fw: 400, ls: '0em', lh: 1.5, ta: 'left',
    em: 'tail', max: 0.16, maxWords: 22, ui: { fg: '#ffe45e', bg: '#2a1a5e' }, heart: '#ff5fa2' });
  add({ id: 'pixel-phosphor', name: 'Phosphor', layout: 'centered', deco: ['scan'],
    bg: '#03130a', fg: '#3dff85', accent: '#03130a', font: '"VT323", monospace', font2: '"VT323", monospace', fw: 400, ls: '0.01em', lh: 1.0, ta: 'left',
    em: 'tail', max: 0.4, maxWords: 30, ui: { fg: '#3dff85', bg: '#03130a' }, heart: '#3dff85', glow: true, vars: { '--emfill': '#3dff85' } });

  // 35–36 · terminal
  add({ id: 'terminal-dark', name: 'Terminal', layout: 'terminal',
    bg: '#10151d', fg: '#d7e0ee', dim: '#6c7a90', accent: '#ffb454', font: '"JetBrains Mono", monospace', font2: '"JetBrains Mono", monospace', fw: 700, ls: '-0.03em', lh: 1.18,
    em: 'tail', max: 0.2, maxWords: 30, ui: { fg: '#d7e0ee', bg: '#10151d' } });
  add({ id: 'terminal-light', name: 'Terminal light', layout: 'terminal',
    bg: '#fcfcfa', fg: '#111111', dim: '#8a8a85', accent: '#ffffff', font: '"IBM Plex Mono", monospace', font2: '"IBM Plex Mono", monospace', fw: 700, ls: '-0.03em', lh: 1.2,
    em: 'tail', max: 0.2, maxWords: 30, ui: { fg: '#111111', bg: '#fcfcfa' }, vars: { '--emfill': '#ff3b30' } });

  // 37 · newsprint
  add({ id: 'newsprint', name: 'Newsprint', layout: 'news',
    bg: '#e5e7e0', fg: '#111111', accent: '#d61f1f', font: '"Abril Fatface", serif', font2: INTER, fw: 400, ls: '-0.01em', lh: 0.98, ta: 'left',
    em: 'tail', max: 0.45, maxWords: 22, ui: { fg: '#111111', bg: '#e5e7e0' } });

  // 38–39 · neo-brutalist box and sticker
  add({ id: 'brutal-lime', name: 'Brutal lime', layout: 'brutal',
    bg: '#c6f14a', fg: '#111111', box: '#ffffff', accent: '#ff6fb5', font: '"Space Grotesk", sans-serif', font2: '"Space Grotesk", sans-serif', fw: 700, ls: '-0.035em', lh: 1.02, ta: 'left',
    em: 'tail', max: 0.35, maxWords: 22, ui: { fg: '#111111', bg: '#c6f14a' } });
  add({ id: 'brutal-sky', name: 'Brutal blue', layout: 'brutal',
    bg: '#7ea4ff', fg: '#111111', box: '#ffffff', accent: '#ffe14d', font: '"Archivo Black", sans-serif', font2: '"Archivo", sans-serif', fw: 400, ls: '-0.02em', lh: 1.02, ta: 'left',
    em: 'tail', max: 0.32, maxWords: 22, ui: { fg: '#111111', bg: '#7ea4ff' } });

  window.THEMES = T;
})();
