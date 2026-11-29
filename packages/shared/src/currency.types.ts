import type { CURRENCY_CODES } from "./currency.js";

export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export interface CurrencyInfo {
  code: CurrencyCode;
  /** Preferred display symbol (not necessarily ISO 4217). */
  symbol: string;
  /** Human-readable name. */
  name: string;
  /** Locale used for digit grouping and decimals. */
  locale: string;
  /** Decimals normally shown for the currency (XAF / XOF / JPY / KES = 0). */
  minorUnits: number;
}
