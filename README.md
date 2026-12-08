# Quotes

Quotes collected over the years, each set as its own typographic poster. Live at **https://rodolfocaldeira.com/quotes/**.

- Arrow keys browse: `←` `→` previous and next, `↑` love, `↓` new look for this quote.
- Also: `Space` next, `R` random, `D` dark / light / all looks, `C` copy link, double-click (or double-tap) a poster to love it, swipe on a phone.
- Every quote has a link of its own (`/quotes/#some-quote-id`).
- 23 looks in five layouts, on dark and light grounds (see them all at [`looks.html`](looks.html)). No build step, no dependencies: plain HTML, CSS and JavaScript, one self-hosted typeface (Inter Tight).

The design system is written down in [`DESIGN.md`](DESIGN.md).

## Add your quotes

Everything comes from [`quotes.json`](quotes.json), a list of objects (the ones in there now are samples, replace them):

```json
[
  {
    "id": "marcus-the-way",
    "text": "What stands in the way becomes the way.",
    "author": "Marcus Aurelius",
    "source": "Meditations",
    "sourceType": "book",
    "year": "c. 170 AD"
  },
  {
    "id": "proverb-fall-seven",
    "text": "Fall seven times, stand up eight.",
    "kind": "proverb",
    "origin": "Japanese"
  }
]
```

| field        | what it does |
|--------------|--------------|
| `text`       | **required.** The quote |
| `author`     | a person. Shown as the name |
| `origin`     | a tradition, for proverbs: `"Japanese"` shows as "Japanese proverb" when there is no author |
| `kind`       | `"proverb"`, `"lyric"`, `"saying"`... Shown as a tag next to an author, or as the name when there is none |
| `source`     | title of the book, speech, poem... Or an object: `{ "title": "...", "type": "book", "year": 1974 }` |
| `sourceType` | `book`, `speech`, `poem`, `essay`, `article`, `paper`, `letter`, `play`, `film`, `song`, `interview`... Shown as a small label; books, films and plays set the title in italics |
| `year`       | `1974`, `-399` for 399 BC, or text such as `"c. 170 AD"` or `"c. 400 BC"`. Drives the timeline |
| `id`         | permanent name, used in the link and for the love count (see below) |
| `em`         | the words to highlight (an exact phrase from `text`). Without it each look picks its own |
| `tags`       | free labels, e.g. `["to-review"]`. The first tag (other than `to-review`) is shown in the header of the purpose looks when a quote has no year. Find reviewable quotes with `grep -c to-review quotes.json` |
| `theme`      | pin one look by id (`purpose-ink`) or number, instead of the automatic one |

Every field except `text` is optional, and each look drops whatever is missing without leaving a gap. A plain string also works: `"Less, but better."`.

### The timeline

Quotes with a `year` get a small rule showing where they sit between the oldest and newest dated quote. The scale is logarithmic (years before the newest), so Socrates and a 2012 speech both stay readable. Text years such as `"c. 170 AD"` are displayed as written and placed by their number. The rule is hidden when fewer than two different years exist.

**Give quotes an `id` before you publish.** Love counts are stored under it. Without one, the id is made from the author and first words, so rewording a quote would orphan its count. Run this once and again whenever you add quotes:

```bash
node tools/add-ids.mjs
```

### How looks are assigned

Looks are dealt out in a fixed shuffled order, so all of them appear before any repeats and neighbours differ. The same quote keeps its look as long as you only add quotes at the end of the file. Inserting in the middle shifts the ones after it; pin `theme` on any you want to stay put. Some looks have a word limit and are skipped for long quotes.

The `D` key (or the contrast button in the controls) switches between all looks, dark only and light only. The choice is remembered in the browser. The three cobalt grounds are neither dark nor light and only appear under "all".

Look ids are `<layout>-<ground>`: layouts `purpose`, `swiss`, `highlight`, `cursor`, `ghost`; grounds `cobalt`, `ink`, `night`, `lime`, `paper`, `sky` (not every pair exists, see `looks.html`).

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. (Opening `index.html` from disk won't work: browsers block `fetch` on `file://`.)

`?theme=<id>` forces one look for every quote, handy while designing. `?q=<id>` opens a given quote. `?embed=1` hides the controls (used by `looks.html`).

## Publish on GitHub Pages

`rodolfocaldeira.com` is the GitHub *user site*, so any repo with Pages turned on appears at `rodolfocaldeira.com/<repo>/`. Nothing needs copying into the main site.

1. Create a public repo named `quotes` and push this folder to `main`.
2. Repo **Settings → Pages → Build and deployment**: source *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Wait a minute, then open https://rodolfocaldeira.com/quotes/.

## The love counter

Hearts work with no setup, but they are then remembered only in each visitor's own browser. For a shared count, deploy the small Worker in [`worker/`](worker/) and put its URL in [`config.js`](config.js):

```bash
cd worker
npx wrangler d1 create quotes-love          # copy the database_id into wrangler.toml
npx wrangler d1 execute quotes-love --remote --file=schema.sql
npx wrangler secret put SALT                # any long random string
npx wrangler deploy                         # prints https://quotes-love.<account>.workers.dev
```

```js
// config.js
loveApi: "https://quotes-love.<account>.workers.dev",
```

Then commit and push. Details:

- One love per visitor per quote. A visitor can take it back. The Worker keeps only a salted hash of (IP + quote id) to enforce this, never the IP, and the hash differs per quote.
- Two people on the same network count as one visitor for a given quote.
- It is a hobby counter, not a ballot: someone determined with many IPs could inflate a count. To reset one: `npx wrangler d1 execute quotes-love --remote --command "UPDATE loves SET n = 0 WHERE id = 'some-id'"`.
- The Worker only accepts writes from `https://rodolfocaldeira.com` and localhost. If the site moves, edit `ORIGINS` in `worker/index.js`.
- Free tier limits are far above what a quotes page needs (D1: 100k writes a day).

## Make your own look

A look is one entry in [`js/themes.js`](js/themes.js), built with `look(layout, ground, overrides)`: a layout (which decides the structure) on a ground (colours). Layouts live in [`css/style.css`](css/style.css), one block each, and their markup in `LAYOUT` in [`js/app.js`](js/app.js). To add a ground, add its colours to `C` and a `look(...)` line. Text is fitted to the screen in `fit()`: it finds the biggest font size at which the quote still fits its area, so any length works at any window size.

The typeface is Inter Tight, self-hosted in [`fonts/`](fonts/) (variable, roman and italic, Latin, Latin Extended and Vietnamese subsets), so nothing loads from a third party.

## Files

```
index.html        page shell and controls
config.js         love counter URL, start behaviour
quotes.json       the quotes
looks.html        every look on one page
DESIGN.md         the design system
css/style.css     base, citation parts, timeline, controls, layouts
js/themes.js      the 23 looks
js/app.js         attribution, timeline, fitting, navigation, love, sharing
fonts/            Inter Tight woff2 files and fonts.css
worker/           Cloudflare Worker + D1 schema for the love counts
tools/add-ids.mjs adds permanent ids to quotes.json
```
