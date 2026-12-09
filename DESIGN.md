# Design language

**Theme statement:** hushed, luminous, observatory.

You come at night to look at one thing through a lens. One quote at a time, set quietly in the dark, with a faint ASCII weather drifting behind it. Where it comes from, and why it mattered, are a glance or a keystroke away. Dark only: there is no light mode and no choice of looks.

Dials: creativity balanced-bold (the concept is bold, the execution restrained), density airy, variance uniform, motion balanced (slow, ambient, never decorative).

## Principles

1. **One look.** One ground, one glow colour, two typefaces. The older 23-look poster system was retired because it was busy and all over the place.
2. **The quote is the only loud thing.** Everything else is a small mono label. Nothing on screen competes with the sentence.
3. **The background is weather, not decoration.** ASCII glyphs drift behind the text and fall quiet around it (a mask built from the page layout), brighten under the pointer, ripple when the quote changes and breathe with the sound. It never reaches the text.
4. **Controls are three.** Back, heart, forward. The quote itself is not clickable.
5. **Where it belongs, and why it mattered.** Every quote can say where it comes from (an origin ruler), and the owner can say why it was kept (a note tied to a chapter of life).
6. **Sound is part of the room.** On by default, quiet, and one tap from silent; where the browser blocks autoplay it starts on the first touch. Four generated soundtracks: three in one mood (Deep Field: organ drone and bells; Neon Rain: analog pad, a lone synth line through an echo, rain; Pale Blue: a patient arpeggio under a swelling organ) and one cheerful outlier (Bright Side: a small band playing a whistled singalong), no audio files, matched in loudness.

## Tokens

| token | value | use |
|-------|-------|-----|
| `--bg` | `#04060a` | the only ground |
| `--ink` | `#e8ecf0` | the quote and primary labels |
| `--dim` | `#8d96a3` | secondary labels (6.6:1 on `--bg`) |
| `--faint` | `#566070` | decoration only (tree glyphs, index numbers), never information |
| `--acc` | ice `126,232,250`, amber `255,179,92`, rose `255,122,168` | the glow: focus, selection, the origin dot, the heart. One at a time (`glow` in `config.js`, or `?glow=`) |
| serif | Newsreader, variable, weight 300 (350 for notes) | quotes, notes, titles |
| mono | IBM Plex Mono 300/400/500 | every label, the menu, the field |

Both typefaces are self-hosted in `fonts/` (Latin, Latin Extended and box-drawing subsets). Nothing loads from a third party.

Quote sizes step by length (`xl` up to 55 characters, then `lg`, `md`, `sm`), each a `clamp` of the viewport width and height. Mono labels are 10-13 px with 0.12-0.24em tracking, uppercase.

## Screens

| screen | what it is |
|--------|------------|
| **Today** | `// for the day ahead` kicker (or "from the collection" when you browse), the quote with its words resolving from a blur, the name (letters scramble into place), source and year, the origin ruler, then back / heart / forward. The quote of the day is the default start |
| **Why I kept it** | The quote smaller on the left with a life-chapter ruler; on the right when it was kept, the chapter, tags, the note, "what it changed" and a question to carry into the day. Reached with `↓` or the link at the bottom right, only for quotes that have a `why`. The menu item only appears once any quote has one |
| **Atlas** | Two lanes: when each quote was said (top, broken axis so antiquity and the last century both read; undated quotes in a gutter) and the chapter of life it helped with (bottom). A thread joins the two for quotes with a note. Hover or focus to read, Enter to open. On a phone it becomes a list |

## Layout

A fixed left rail (menu as a tree, `├─ 01 Today`) and a main area. The name sits at the top of the rail in two lines, `Quotes` over `Rodolfo C.` (just `Quotes` on a phone). A small cluster sits bottom right, at 70% opacity until hovered: three glow dots, three background words (drift, rain, stars) and the sound line with soundtrack arrows that appear while it plays. Under about 1180 px the cluster moves to the bottom of the rail, and on a phone it sits centred under the controls, which rise to make room. The visitor's choices are saved in the browser. On a phone the rail becomes a top bar. Under about 1180 px the "why" screen stacks in one column.

The menu letters scramble through glyphs and settle left to right on hover and focus. That, and the quote's words resolving, are the only entrance animations; reduced-motion users get plain cuts and a still field.

## Interaction

`←` `→` browse (also `Space`, `Home`, `End`), `L` love, `↓` why I kept it, `↑` or `Esc` back, `R` random, `1` `2` `3` screens, `C` copy link to this quote (it carries glow, background and soundtrack: `?glow=&field=&sound=`), `G` glow, `F` background, `M` sound, `T` soundtrack, `?` the list of shortcuts (a dialog over a dimmed page; `Esc`, a click outside or the Esc button closes it; on a phone there is no `?` button). Swipe left or right on a phone. Every quote has a link (`#quote-id`).

## Field

Three kinds, set with `field` in `config.js` or `?field=`: **drift** (slow wisps, the default), **rain** (falling streaks), **stars** (twinkling dust). It is drawn on a canvas by `js/field.js`, capped at 24 frames a second, steps down on slow devices and pauses when the tab is hidden.

## Retired

The 23 poster looks (cobalt, lime, paper, sky), the light/dark filter, the "new look" and share buttons, the look gallery (`looks.html`) and Inter Tight. They stay in git history.
