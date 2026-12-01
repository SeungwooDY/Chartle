# Stocking

A daily stock-chart guessing game: see a normalized price chart and its date
range, then guess the S&P 500 company.

## Layout

```
pipeline/   Python data pipeline + puzzle generator (run offline)
  stocking/sources/   PriceSource adapters (yfinance today; swap for a licensed provider at public launch)
  data/universe.json        S&P 500 companies, keyed by SEC CIK (committed)
  data/relationships.json   hand-curated competitor/supplier hints (committed)
  data/prices/              raw price cache (gitignored, re-fetchable)
web/        React + Vite + TypeScript game (static site)
  public/puzzles/YYYY-MM-DD.json   one puzzle per day (format: docs/puzzle-format.md)
docs/       puzzle-format.md: the contract between the generator and the game
```

## Setup

Tool versions (Python, Node, uv) are pinned in `mise.toml`.

```sh
mise install            # installs the pinned Python / Node / uv
cd pipeline
uv sync                 # creates pipeline/.venv from uv.lock
```

## Pipeline commands (from `pipeline/`)

```sh
uv run stocking universe       # rebuild S&P 500 list from Wikipedia
uv run stocking fetch-prices   # ~2.5 min, ~125MB cache (--refresh to re-download)
uv run stocking stats          # summarize cache
uv run stocking validate       # check relationships.json
```

Updating dependencies: `uv lock --upgrade && uv sync`, then re-run `validate`.

## Game (from `web/`)

```sh
npm install
npm run dev        # http://localhost:5173 — today's puzzle
                   # http://localhost:5173/?date=2026-12-01 — a specific day (the sample)
npm run build      # type-check + production build into web/dist
npm run lint
```

The game imports `pipeline/data/universe.json` and `relationships.json` directly,
so company names, sectors, aliases and competitor links have one source of truth.

## Known data caveats

- Universe is *current* constituents only (survivorship bias). Delisted
  "hall of fame" names (Lehman, Enron...) are a v2 item needing a paid source.
- Pre-~1995 Yahoo data has glitches (e.g. NVR +2633% on 1993-10-01). The
  generator must reject windows with implausible daily moves.
- Recent spinoffs have very short histories; the generator must require the
  full window to be covered.
- yfinance is for the private friends build only (Yahoo ToS).
