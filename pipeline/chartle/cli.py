"""Pipeline CLI. Run from pipeline/:  uv run chartle <command>"""
import argparse
import json
from collections import Counter
from pathlib import Path

import pandas as pd

from .prices import fetch_and_cache, load_prices
from .sources import get_source
from .universe import load_universe, write_universe, FORMER_TICKERS

DATA = Path(__file__).resolve().parent.parent / "data"
UNIVERSE = DATA / "universe.json"
PRICES = DATA / "prices"


def cmd_universe(_args):
    u = write_universe(UNIVERSE)
    sectors = Counter(c["sector"] for c in u)
    print(f"Wrote {len(u)} companies to {UNIVERSE}")
    for s, n in sectors.most_common():
        print(f"  {n:4d}  {s}")


def cmd_fetch_prices(args):
    universe = load_universe(UNIVERSE)
    symbols = [c["symbol"] for c in universe]
    if args.limit:
        symbols = symbols[: args.limit]
    status = fetch_and_cache(get_source(args.source), symbols, PRICES, refresh=args.refresh)
    counts = Counter(status.values())
    print(f"Prices via {args.source}: {dict(counts)}")
    failed = sorted(s for s, v in status.items() if v == "failed")
    if failed:
        print("Failed:", ", ".join(failed))


def cmd_stats(_args):
    universe = load_universe(UNIVERSE)
    starts = []
    for c in universe:
        s = load_prices(PRICES, c["symbol"])
        if s is not None:
            starts.append((s.index[0].date(), c["symbol"], len(s)))
    starts.sort()
    print(f"{len(starts)}/{len(universe)} companies cached")
    if starts:
        decades = Counter(f"{d.year // 10 * 10}s" for d, _, _ in starts)
        print("History starts by decade:", dict(sorted(decades.items())))
        print("Oldest:", ", ".join(f"{sym} ({d})" for d, sym, _ in starts[:5]))
        print("Newest:", ", ".join(f"{sym} ({d})" for d, sym, _ in starts[-5:]))


def cmd_validate(_args):
    universe = load_universe(UNIVERSE)
    known = {c["symbol"] for c in universe}
    rel = json.loads((DATA / "relationships.json").read_text())
    problems = []
    # ensure all symbols in relationships.json are in the universe, and that all former tickers are known symbols.
    for key in FORMER_TICKERS:
        if key not in known:
            problems += [f"FORMER_TICKERS: unknown {key}"]
    for i, group in enumerate(rel["competitors"]):
        problems += [f"competitors[{i}]: unknown {s}" for s in group if s not in known]
        if len(set(group)) != len(group):
            problems.append(f"competitors[{i}]: duplicate symbol")
    for i, pair in enumerate(rel["suppliers"]):
        problems += [f"suppliers[{i}]: unknown {s}" for s in pair if s not in known]
    missing_prices = [c["symbol"] for c in universe if load_prices(PRICES, c["symbol"]) is None]
    if missing_prices:
        problems.append(f"{len(missing_prices)} companies have no cached prices (run fetch-prices)")
    covered = {s for g in rel["competitors"] for s in g}
    print(f"Relationships: {len(rel['competitors'])} competitor groups, "
          f"{len(rel['suppliers'])} supplier links, {len(covered)}/{len(known)} companies covered")
    print("\n".join(problems) if problems else "OK")
    raise SystemExit(1 if problems else 0)

def cmd_generate(_args):
    universe = load_universe(UNIVERSE)
    series = {c["id"]: load_prices(PRICES, c["symbol"]) for c in universe}
    prices = pd.concat(series, axis=1)

    # HARDCODED FOR NOW
    window = prices.loc["2020-01-01" : "2023-01-01"]
    answer = next(c["id"] for c in universe if c["symbol"] == "NVDA")
    start, end = "2020-01-01", "2023-01-01"

    if window[answer].pct_change().abs().max() <= 0.5:
        pass  # Skip if the price change is too small (less than 50% change)

    # isna() -> returns T/F for each entry; any() -> checks if there is at least 1 True in the series
    if window[answer].isna().any():
        raise SystemExit("Answer is missing data in this window")

    w = prices.loc[start:end]


def main():
    p = argparse.ArgumentParser(prog="chartle")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("universe", help="Rebuild data/universe.json from Wikipedia").set_defaults(fn=cmd_universe)
    fp = sub.add_parser("fetch-prices", help="Download daily adjusted closes into the local cache")
    fp.add_argument("--source", default="yfinance")
    fp.add_argument("--refresh", action="store_true", help="Re-download even if cached")
    fp.add_argument("--limit", type=int, help="Only the first N symbols (for testing)")
    fp.set_defaults(fn=cmd_fetch_prices)
    sub.add_parser("stats", help="Summarize the price cache").set_defaults(fn=cmd_stats)
    sub.add_parser("validate", help="Check relationships.json against the universe").set_defaults(fn=cmd_validate)
    args = p.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
