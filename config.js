// Site settings. Everything here is optional.
window.QUOTES_CONFIG = {
  // URL of the love-counter Worker (see worker/), no trailing slash.
  // Leave empty and hearts are remembered in the visitor's browser only, with no shared count.
  loveApi: "https://quotes-love.caldeira-rodolfo.workers.dev",

  // Which quote opens when the link has no #quote-id:
  //   "daily"  the quote of the day (the same one all day, changes at local midnight)
  //   "random" a different one every visit
  //   "first"  the first in quotes.json
  start: "daily",

  // The glow colour and the background drifting behind the quote.
  //   glow:  "ice" | "amber" | "rose"
  //   field: "drift" (slow wisps) | "rain" (falling streaks) | "stars" (twinkling dust)
  // A link can override both: ?glow=amber&field=rain
  glow: "ice",
  field: "drift",

  // Chapters of your life, used by "Why I kept it" and the Atlas. A quote with a `why.kept` date
  // lands in the chapter that contains it. `from` is a year; `to` (the year it ends) is optional
  // and defaults to the next chapter's `from`. Leave empty until you want them, for example:
  //   { name: "Early career", from: 2009 },
  //   { name: "First team",   from: 2020 },
  //   { name: "Now",          from: 2025 }
  chapters: [],
};
