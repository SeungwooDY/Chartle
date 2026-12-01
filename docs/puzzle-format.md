# Puzzle file format (schemaVersion 1)

The contract between the generator (`pipeline/`) and the game (`web/`).
The generator writes one file per day; the game fetches today's file and
never sees raw prices.

## Location

```
web/public/puzzles/YYYY-MM-DD.json
```

The file name is the day the puzzle is played (player's local date), not the
date of the chart window. The game requests `/puzzles/<today>.json`; a missing
file means "no puzzle today".

## Shape

```jsonc
{
  "schemaVersion": 1,
  "date": "2026-12-01",          // play date; must match the file name
  "number": 1,                   // puzzle #, shown in the share text

  "window": {
    "start": "2023-01-03",       // first trading day shown (inclusive)
    "end": "2023-12-29",         // last trading day shown (inclusive)
    "length": "year"             // "month" | "quarter" | "year"
  },

  // X axis: the trading days that are plotted, ascending.
  // Every series below has exactly this many points, aligned by index.
  "dates": ["2023-01-03", "2023-01-05", "..."],

  "answer": "0001045810",        // company id (CIK) from pipeline/data/universe.json

  // One entry per company in the universe, keyed by company id.
  // Includes the answer itself (corr = 1).
  "candidates": {
    "0000320193": {
      "corr": 0.62,              // similarity to the answer, see below
      "series": [0, 0.8, "..."]  // % change from the first plotted day
    },
    "0001559720": {
      "corr": null,              // company has no data for the whole window
      "series": null             //   (e.g. IPO'd later): the game says so
    }
  },

  "reveal": "Free text shown after the game ends." // or null
}
```

## Rules the generator must follow

**Window**
- `start` and `end` are actual trading days present in the answer's price data.
- The answer must have a price on every trading day in the window.
- Reject windows containing an implausible daily move for the answer
  (suggested threshold: |return| > 50% in one day) unless you've checked it's
  real. Pre-1995 Yahoo data has glitches (e.g. NVR +2633% on 1993-10-01).

**`dates` (display resolution)**
- Use every trading day for month and quarter windows (about 21 and 63 points).
- For year windows, keep every 2nd trading day (about 126 points), always
  including the first and last day. This keeps the file small; the chart looks
  the same.

**`series`**
- `series[i] = (close[dates[i]] / close[dates[0]] - 1) * 100`, rounded to 2 decimals.
- So `series[0]` is always `0`, and `+25.5` means 25.5% above the first day.
- A candidate gets a series only if it has a close on **every** trading day in
  the window (using the full daily data, not just the plotted days). Otherwise
  both `corr` and `series` are `null`.

**`corr`**
- Pearson correlation of **daily returns** (`close.pct_change()`) between the
  candidate and the answer, over all trading days in the window at full daily
  resolution (not the downsampled `dates`). Rounded to 3 decimals.
- Daily returns, not price levels: two stocks that both drift up all year would
  have highly correlated *levels* even if their day-to-day moves are unrelated.
- The answer's own `corr` is `1`.

**Ids**
- Every key in `candidates` and the `answer` value is an `id` from
  `pipeline/data/universe.json`. Every company in the universe appears.

## What the game derives itself

The game imports `pipeline/data/universe.json` and `pipeline/data/relationships.json`
directly at build time, so puzzle files do not repeat names, sectors, aliases or
competitor links.

## Known limitation (friends build)

The answer is readable in the puzzle file (dev tools). Fine for friends. For a
public launch, guess checking moves to a serverless function and the file stops
containing `answer` and the answer's `corr`.
