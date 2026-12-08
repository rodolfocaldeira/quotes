# Quotes

Quotes collected over the years, each set as its own typographic poster. Live at **https://rodolfocaldeira.com/quotes/**.

- Arrow keys browse: `←` `→` previous and next, `↑` love, `↓` new look for this quote.
- Also: `Space` next, `R` random, `C` copy link, double-click (or double-tap) a poster to love it, swipe on a phone.
- Every quote has a link of its own (`/quotes/#some-quote-id`).
- 39 looks (see them all at [`looks.html`](looks.html)). No build step, no dependencies: plain HTML, CSS and JavaScript.

## Add your quotes

Everything comes from [`quotes.json`](quotes.json), a list of objects (the ones in there now are samples, replace them):

```json
[
  {
    "id": "rams-less-but-better",
    "text": "Less, but better.",
    "author": "Dieter Rams",
    "source": "Weniger, aber besser",
    "em": "better",
    "theme": "purpose-blue"
  }
]
```

| field    | required | what it does |
|----------|----------|--------------|
| `text`   | yes      | the quote |
| `author` | no       | shown on the poster |
| `source` | no       | book, speech, year... shown by layouts that have room for it |
| `id`     | no       | permanent name, used in the link and for the love count (see below) |
| `em`     | no       | the words to highlight (an exact phrase from `text`). Without it each look picks its own, like the last few words or the longest word |
| `theme`  | no       | pin one look by id or number (see `looks.html`) instead of the automatic one |

A plain string also works: `"Less, but better."`.

**Give quotes an `id` before you publish.** Love counts are stored under it. Without one, the id is made from the author and first words, so rewording a quote would orphan its count. Run this once and again whenever you add quotes:

```bash
node tools/add-ids.mjs
```

### How looks are assigned

Looks are dealt out in a fixed shuffled order, so all 39 appear before any repeats and neighbours differ. The same quote keeps its look as long as you only add quotes at the end of the file. Inserting in the middle shifts the ones after it; pin `theme` on any you want to stay put. Some looks have a word limit and are skipped for long quotes.

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. (Opening `index.html` from disk won't work: browsers block `fetch` on `file://`.)

`?theme=<id>` forces one look for every quote, handy while designing. `?q=<id>` opens a given quote.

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

A look is one entry in [`js/themes.js`](js/themes.js): colours, font, spacing, which words get emphasis, and a layout. Layouts (`stack`, `split`, `purpose`, `swiss`, `highlight`, `sky`, `halftone`, `condensed`, `centered`, `terminal`, `news`, `brutal`) live in [`css/style.css`](css/style.css), one block each. Text is fitted to the screen in `fit()` in `js/app.js`: it finds the biggest font size at which the quote still fits its area, so any length works at any window size.

New fonts: add the family to the Google Fonts link in `index.html`. Fonts load from Google Fonts. To self-host instead, download the files into `fonts/` and replace that link with `@font-face` rules.

## Files

```
index.html        page shell and controls
config.js         love counter URL, start behaviour
quotes.json       the quotes
looks.html        every look on one page
css/style.css     base, controls, layouts
js/themes.js      the 39 looks
js/app.js         fitting, navigation, love, sharing
worker/           Cloudflare Worker + D1 schema for the love counts
tools/add-ids.mjs adds permanent ids to quotes.json
```
