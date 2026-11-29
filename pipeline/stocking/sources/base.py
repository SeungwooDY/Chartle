"""The provider seam. Everything else in the pipeline talks to PriceSource,
so moving from yfinance (friends build) to a licensed provider (public launch)
means writing one new adapter and changing one line in sources/__init__.py."""
from typing import Protocol

import pandas as pd


class PriceSource(Protocol):
    name: str

    def fetch_history(self, symbols: list[str]) -> dict[str, pd.Series]:
        """Return full available daily history per symbol.

        Each Series is split/dividend-adjusted close, indexed by a tz-naive
        DatetimeIndex, sorted ascending, NaNs dropped. Symbols that fail are
        omitted from the result (callers report them), never raised.
        """
        ...
