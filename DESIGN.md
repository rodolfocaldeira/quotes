# Design language

**Theme statement:** blunt, exact, cobalt poster.

A quote is set as a poster: one typeface, very large, tight, fitted edge to edge, with a small and exact citation around it. Five layouts, taken from the five looks the owner chose to keep, on six grounds (three dark or cobalt, three light). A look is always *layout × ground*, so every combination shares the same structure and only the colour changes.

## Principles

1. **One typeface, one voice.** Inter Tight, weights 700–800, negative tracking, line height 0.84–0.92. Weight and size carry the hierarchy; there are no second display faces.
2. **The quote fills the poster.** `fit()` finds the largest size at which the text fits its slot, so a three-word quote and a thirty-word one are both loud.
3. **Citation is structure, not decoration.** Name, kind, source, type, year and timeline each have a fixed slot per layout. A missing part removes its slot without leaving a gap.
4. **Few colours per ground.** A ground has one text colour, one accent and one quiet colour. Nothing else.
5. **Dark and light are first-class.** Every layout exists on at least one dark and one light ground; `D` filters.

## Grounds

| ground | hex | tone | text / accent |
|--------|-----|------|---------------|
| cobalt | `#1233f0` | colour | lime `#e8ff4a`, white |
| ink    | `#0e0e0e` | dark   | butter `#ffe84d`, white |
| night  | `#060b2b` | dark   | lime, white |
| lime   | `#e8ff4a` | light  | cobalt, black |
| paper  | `#fbfbf9` | light  | cobalt, navy `#0d1b3d` |
| sky    | `#cfe1ff` | light  | azure `#0a2cff`, deep blue `#0a1a66` |

Cobalt looks count as neither dark nor light and appear only under "all".

## Layouts

| layout | structure | from |
|--------|-----------|------|
| **purpose** | header strip (kind or source type · year · position), huge mixed-case type (never all caps) with the first words in the header colour, asterisk badge, circled number, footer with the name (first word coloured) and the timeline | "Purpose" blue poster |
| **swiss** | ruled four-cell header (name, source, year, No.) with the timeline under it; very large lowercase-and-capital type that may bleed off the bottom | Swiss blue |
| **highlight** | quote in the text colour, last words on a band with two connector dots; name as a solid button with a ▸, then source, year and timeline | "Make good art." |
| **cursor** | dot grid ground, tight bold type, a pixel cursor at the end of the text; name below | Cursor |
| **ghost** | grid ground, first half of the quote ghosted to a quiet tone, second half in the accent and right-aligned; name, source, year, timeline in a footer row | "actually works" |

Which words get the accent (`em`): `head` (purpose), `tail` (highlight), `half` (ghost), none (swiss, cursor). A quote can override it with `"em"`.

## Attribution

All optional. Shared parts: name (author, or "Origin kind" such as "Japanese proverb"), tag (kind, when an author is also present), source title with a small type label (book, speech, poem...; books, films and plays are italic), year, timeline.

| field | example | shown as |
|-------|---------|----------|
| `author` | Marcus Aurelius | the name |
| `origin` + `kind` | Japanese, proverb | "Japanese proverb" when there is no author |
| `source` + `sourceType` | Meditations, book | `Book` label + *Meditations* |
| `year` | `"c. 170 AD"` | as written, positioned by its number |

## Timeline

A thin rule with ticks (500 BC, 1 AD, 1000, 1800, 1900, 2000) and a dot at the quote's year, end labels at the oldest and newest dated quote. The scale is logarithmic in years before the newest quote, so antiquity and the last century are both legible. Hidden when fewer than two different years exist. Exposed to screen readers as an image with a text description.

## Interaction and motion

Words rise in one by one on each new quote and the poster wipes between quotes; reduced-motion users get plain cuts. Controls sit in one floating pill: previous, love, next, new look, tone, share. Everything works from the keyboard (`←` `→` `↑` `↓` `D` `R` `C` `Space`).

## Retired from the first version

The first version had 39 looks in 28 typefaces with no shared structure and a cramped single-line credit. The retired looks (halftone, brutal, terminal, news, centered, condensed, split, stack, sky, and the others) did not share a layout system and left no room for source, year or kind, so they were removed rather than restyled. The old theme ids no longer exist; a link such as `?theme=purpose-blue` falls back to the automatic look.
