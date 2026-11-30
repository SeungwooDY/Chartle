"""yfinance adapter. Unofficial Yahoo scraper: fine for a private friends
build, NOT for the public launch (Yahoo ToS, and it breaks periodically)."""

import pandas as pd
import yfinance as yf


class YFinanceSource:
    name = "yfinance"

    def __init__(self, batch_size: int = 50):
        self.batch_size = batch_size

    @staticmethod
    def _to_provider_symbol(symbol: str) -> str:
        # Yahoo uses dashes for share classes: BRK.B -> BRK-B
        return symbol.replace(".", "-")

    def fetch_history(self, symbols: list[str]) -> dict[str, pd.Series]:
        out: dict[str, pd.Series] = {}
        for i in range(0, len(symbols), self.batch_size):
            batch = symbols[i : i + self.batch_size]  # Fetch in batches of 50 to avoid hitting Yahoo's rate limits. 
            mapping = {self._to_provider_symbol(s): s for s in batch}  # Map the symbols to Yahoo's format, and then back to the original symbol for the output.
            df = yf.download(
                list(mapping),
                period="max",
                interval="1d",
                auto_adjust=True,  # Adjusted for splits + dividends
                group_by="ticker",
                progress=False,
                threads=False,  # Threaded mode races on yfinance's sqlite cache
            )
            for ysym, sym in mapping.items(): # ysym = Yahoo symbol, sym = original symbol
                try:
                    if isinstance(df.columns, pd.MultiIndex):
                        close = df[ysym]["Close"]
                    else:
                        close = df["Close"]
                except KeyError:
                    continue
                if isinstance(close, pd.DataFrame):
                    if close.shape[1] != 1:
                        continue  # Skip if there are multiple columns (e.g., multiple share classes). This shouldn't happen with the mapping above, but just in case.
                    close = close.iloc[:, 0] # exactly one column: unwrap the table into a Series
                close = close.dropna() # Drop any rows with NaN values (e.g., weekends, holidays, or missing data)
                if close.empty:
                    continue # Continue if there is no data for this symbol
                close.index = pd.to_datetime(close.index).tz_localize(None)
                out[sym] = close.sort_index().rename("close")
        return out
