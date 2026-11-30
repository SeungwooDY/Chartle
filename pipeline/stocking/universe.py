"""Build the guessable universe: current S&P 500 constituents, one entry per
*company* (keyed by SEC CIK), with GICS classification for hints."""
import io
import json
import re
from pathlib import Path

import pandas as pd
import requests

WIKI_URL = "https://en.wikipedia.org/wiki/List_of_S%26P_500_companies"
# Generic client name on purpose; no personal contact info.
HEADERS = {"User-Agent": "StockingGame/0.1 (hobby project)"}

# Former tickers players might still type. Accepted as correct guesses for
# that company. Extend by hand as you notice them.
FORMER_TICKERS: dict[str, list[str]] = {
    "META": ["FB"],
    "GOOGL": ["GOOG"],
    "BKNG": ["PCLN"],
    # "WBD": ["DISCA", "TWX"],
    "RTX": ["UTX"],
    "ELV": ["ANTM"],
    # "PARA": ["VIAC", "CBS"],
    "BALL": ["BLL"],
    "XYZ": ["SQ"],
}


def fetch_constituents() -> pd.DataFrame:
    resp = requests.get(WIKI_URL, headers=HEADERS, timeout=30)
    resp.raise_for_status()
    tables = pd.read_html(io.StringIO(resp.text), attrs={"id": "constituents"})
    df = tables[0]
    expected = {"Symbol", "Security", "GICS Sector", "GICS Sub-Industry", "CIK"}
    missing = expected - set(df.columns)
    if len(missing) > 0:
        raise RuntimeError(f"Wikipedia table layout changed; missing columns {missing}")
    return df


def build_universe(df: pd.DataFrame) -> list[dict]:
    companies: dict[str, dict] = {}
    for _, row in df.iterrows():
        cik = str(int(row["CIK"])).zfill(10)
        symbol = str(row["Symbol"]).strip()
        if cik in companies:
            # Second share class of the same company (GOOG/GOOGL, FOX/FOXA...).
            companies[cik]["symbols"].append(symbol)
            continue
        # re-key by cik to merge share classes (e.g. GOOG/GOOGL) into one company entry. Strip "(Class A)" suffixes from names.
        companies[cik] = {
            "id": cik,
            "name": re.sub(r"\s*\(Class [A-Z]\)$", "", str(row["Security"]).strip()),
            "symbols": [symbol],
            "sector": str(row["GICS Sector"]).strip(),
            "subIndustry": str(row["GICS Sub-Industry"]).strip(),
            "hq": _clean(row.get("Headquarters Location")),
            "founded": _clean(row.get("Founded")),
            "dateAdded": _clean(row.get("Date added")),
        }

    universe = []
    for c in companies.values():
        # Primary symbol = first share class Wikipedia lists; others become aliases.
        primary = c["symbols"][0]
        aliases = set(c["symbols"][1:])
        # Add any known former tickers to the alias list, so players can still guess them.
        for s in c["symbols"]:
            aliases.update(FORMER_TICKERS.get(s, []))
        # Sort aliases for deterministic output, and remove the primary symbol from the alias list.
        c["symbol"] = primary
        c["aliases"] = sorted(aliases - {primary})
        # Delete temporary "symbols" list
        del c["symbols"]
        universe.append(c)
    universe.sort(key=lambda c: c["symbol"])
    return universe


def _clean(v):
    if v is None or (isinstance(v, float) and pd.isna(v)):
        return None
    return str(v).strip()


def write_universe(path: Path) -> list[dict]:
    universe = build_universe(fetch_constituents())
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(universe, indent=2) + "\n")
    return universe


def load_universe(path: Path) -> list[dict]:
    return json.loads(path.read_text())
