# Quotes

Quotes collected over the years: where each one comes from, and why it mattered. A dark, quiet page with a faint ASCII glow drifting behind one quote at a time. Live at **https://rodolfocaldeira.com/quotes/**.

- `←` `→` browse, `L` (or the heart) loves, `↓` opens "Why I kept it" when a quote has a note, `↑` goes back. Also `Space` next, `R` random, `1` `2` `3` switch screen, `C` copy a link to the quote (with the glow, background and soundtrack you are on), `G` next glow colour, `F` next background, `M` sound on or off, `T` next soundtrack, `?` shows this list of shortcuts in the page (also a small `?` button at the bottom right). Swipe on a phone.
- Three screens: **Today** (the quote and where it comes from), **Why I kept it** (your note, the chapter of life, a question for the day) and **Atlas** (every quote on a map of when it was said and when it mattered to you).
- The quote opens on the quote of the day. Every quote has a link of its own (`/quotes/#some-quote-id`).
- A small, quiet control cluster at the bottom right: glow colour (ice, amber, rose), background (drift, rain, stars) and sound. The choice is remembered in the visitor's browser.
- Ambient sound with four generated soundtracks (Deep Field, Neon Rain, Pale Blue and the cheerful Bright Side), **on by default**. Browsers refuse to play sound before the visitor has touched the page, so it starts by itself where allowed and otherwise on the first tap, click or key press (the label reads "Tap for sound" until then). Muting is remembered.
- A link carries the look: `?glow=amber&field=rain&sound=neon-rain#quote-id` opens that quote with that glow, background and soundtrack. The address bar updates as you change them, so you can copy it, and `C` copies the same thing.
- No build step, no dependencies: plain HTML, CSS and JavaScript. Fonts (Newsreader, IBM Plex Mono) are self-hosted.

The design language is written down in [`DESIGN.md`](DESIGN.md).

## Add your quotes

Everything comes from [`quotes.json`](quotes.json), a list of objects:

```json
[
  {
    "id": "marcus-the-way",
    "text": "What stands in the way becomes the way.",
    "author": "Marcus Aurelius",
    "source": "Meditations",
    "sourceType": "book",
    "year": "c. 170 AD",
    "place": "Rome"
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
| `sourceType` | `book`, `speech`, `poem`, `essay`, `article`, `paper`, `letter`, `play`, `film`, `song`, `interview`... Shown as a small label before the title |
| `year`       | `1974`, `-399` for 399 BC, or text such as `"c. 170 AD"`. Places the quote on the origin ruler and in the Atlas |
| `place`      | where it was said or written (`"Rome"`), shown on the origin ruler |
| `why`        | your note, see below |
| `id`         | permanent name, used in the link and for the love count (see below) |
| `tags`       | free labels. Quotes tagged `to-review` are never picked as the quote of the day. Find them with `grep -c to-review quotes.json` |

Every field except `text` is optional. A plain string also works: `"Less, but better."`.

**Give quotes an `id` before you publish.** Love counts are stored under it. Without one, the id is made from the author and first words, so rewording a quote would orphan its count. Run this once and again whenever you add quotes:

```bash
node tools/add-ids.mjs
```

### Why I kept it

Add a `why` to a quote and the "Why I kept it" screen, the `↓` hint and the Atlas thread appear for it. Quotes without one are unchanged, and until any quote has one the menu does not show the screen at all.

```json
{
  "id": "seneca-imagination",
  "text": "We suffer more often in imagination than in reality.",
  "author": "Seneca",
  "why": {
    "kept": "2021-03",
    "tags": ["Work", "Decisions"],
    "story": "Second month leading the team, with a reorg coming. I was rehearsing every way it could go wrong...\n\nA second paragraph starts after a blank line.",
    "changed": [
      "I wrote the worst case down once, then closed the notebook.",
      "Before escalating anything I asked: is this happening, or am I narrating it?"
    ],
    "ask": "What am I narrating that has not happened yet?"
  }
}
```

| `why` field | what it does |
|-------------|--------------|
| `kept`      | when it started to matter: `"2021-03"`, `"2021"` or `2021`. Places it on the life ruler and in the Atlas |
| `chapter`   | a chapter's `id` or `name`, to override the one the date falls in |
| `tags`      | small labels such as `["Work", "Decisions"]` |
| `story`     | why you kept it, in your words. A blank line starts a new paragraph |
| `changed`   | a short list: what it changed, how it helped you move |
| `ask`       | one question to carry into the day |

Everything in `why` is optional, but it needs at least one of `story`, `changed` or `ask` to show.

**Chapters** are the stretches of your life that the Atlas and the ruler use. Put them in [`config.js`](config.js):

```js
chapters: [
  { name: "Early career", from: 2009 },
  { name: "First team",   from: 2020 },
  { name: "Now",          from: 2025 },
],
```

A quote lands in the chapter its `kept` date falls in. With no chapters, the ruler is just a year line.

**Preview it before you write any:** open `?demo=1` (for example `http://localhost:8000/?demo=1`). That loads sample notes and chapters from [`tools/demo-why.json`](tools/demo-why.json), invented text for five quotes, with a "Demo" label. It changes nothing in your data.

## Look and sound

Visitors can switch glow, background and soundtrack from the bottom right, and the choice is remembered. The defaults for a first visit are set in [`config.js`](config.js), and a link can force them with `?glow=amber&field=rain&sound=neon-rain` (a link beats the saved choice):

- `glow`: `ice` (default), `amber`, `rose`.
- `field`: `drift` (slow wisps, default), `rain`, `stars`.
- `sound`: `deep-field`, `neon-rain`, `pale-blue`, `bright-side`, or `off`. With no `sound` in the link, sound is on and plays the last soundtrack the visitor chose (Deep Field the first time), unless they muted it.
- `start`: which quote opens when the link has no `#id`: `daily` (default), `random`, `first`.

The sound is generated in the browser (`js/sound.js`), no audio files, and starts on its own (see above). There are four soundtracks, each through the same reverb; the first three share one dark mood. **Deep Field**: a low organ drone, slow minor chords and sparse bells. **Neon Rain**: a warm analog pad whose filter opens and closes, one lonely synth line through a dark echo, rain on glass. **Pale Blue**: a patient arpeggio under a swelling organ, with a very faint clock. **Bright Side** is the cheerful one: a small synthesised band (whistle, a reedy lead, nylon guitar, piano, bass, choir, strings and drums) playing "Always Look on the Bright Side of Life" from the notes in `js/bright-side.js`, which were read from a MIDI file and keep its live, slightly loose timing. It runs about three and a half minutes, then loops. The tune is a copyrighted composition, so check the rights before putting the page in front of the public. Use the arrows next to the sound label (or `T`) to move between them; the last one played is remembered. Add a track by writing a function in `js/sound.js` that takes an output node and returns a stop function, and listing it in `TRACKS`.

## Link previews

`index.html` has Open Graph and Twitter Card tags, so a pasted link shows a card in WhatsApp, Facebook, iMessage, Slack, LinkedIn and X: a title, a line of description and the image [`og.jpg`](og.jpg) (1200 x 630). The card is the same for every quote, because the site is static and the part after `#` never reaches the crawler. To change it, edit [`tools/og.html`](tools/og.html) and run:

```bash
node tools/make-og.mjs     # needs Google Chrome; writes og.jpg
```

The image URLs in `index.html` are absolute (`https://rodolfocaldeira.com/quotes/og.jpg`) because the apps require that. After deploying, previews are cached by each app; to refresh one, paste the link into Facebook's Sharing Debugger (WhatsApp picks up changes after a while, or when the link has a new `?v=2`).

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. (Opening `index.html` from disk won't work: browsers block `fetch` on `file://`.) `?q=<id>` opens a given quote and `?screen=why` or `?screen=atlas` opens that screen.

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

## Files

```
index.html          page shell: rail, three screens, controls, link-preview tags
og.jpg              the share card shown in link previews (1200 x 630)
config.js           love counter URL, start, glow, field, life chapters
quotes.json         the quotes (and their optional "why")
DESIGN.md           the design language
css/style.css       everything visual, including the phone layout
js/app.js           data, attribution, origin ruler, why screen, atlas, love, input
js/field.js         the ASCII background
js/sound.js         the four generated soundtracks
js/bright-side.js   the notes for the fourth one (from a MIDI file)
fonts/              Newsreader and IBM Plex Mono woff2 files and fonts.css
worker/             Cloudflare Worker + D1 schema for the love counts
tools/add-ids.mjs   adds permanent ids to quotes.json
tools/og.html       the share card as a page; tools/make-og.mjs renders it to og.jpg
tools/demo-why.json sample notes and chapters for ?demo=1
```
