from .base import PriceSource
from .yfinance_source import YFinanceSource


def get_source(name: str = "yfinance") -> PriceSource:
    sources = {"yfinance": YFinanceSource}
    if name not in sources:
        raise ValueError(f"Unknown price source {name!r}; options: {sorted(sources)}")
    return sources[name]()
