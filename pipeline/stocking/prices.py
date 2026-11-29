"""Local price cache: one CSV per company at data/prices/<SYMBOL>.csv.
The cache is gitignored; regenerate it with `uv run stocking fetch-prices`."""
from pathlib import Path

import pandas as pd

from .sources import PriceSource


def cache_path(cache_dir: Path, symbol: str) -> Path:
    return cache_dir / f"{symbol}.csv"


def fetch_and_cache(
    source: PriceSource, symbols: list[str], cache_dir: Path, refresh: bool = False
) -> dict[str, str]:
    """Fetch symbols not already cached (or all, with refresh). Returns status per symbol."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    todo = [s for s in symbols if refresh or not cache_path(cache_dir, s).exists()]
    status = {s: "cached" for s in symbols if s not in todo}
    if not todo:
        return status
    fetched = source.fetch_history(todo)
    retry = [s for s in todo if s not in fetched]
    if retry:  # transient provider errors are common; one retry pass
        fetched.update(source.fetch_history(retry))
    for s in todo:
        series = fetched.get(s)
        if series is None or series.empty:
            status[s] = "failed"
            continue
        series.to_frame("close").to_csv(cache_path(cache_dir, s), index_label="date")
        status[s] = "fetched"
    return status


def load_prices(cache_dir: Path, symbol: str) -> pd.Series | None:
    p = cache_path(cache_dir, symbol)
    if not p.exists():
        return None
    df = pd.read_csv(p, parse_dates=["date"], index_col="date")
    return df["close"]
