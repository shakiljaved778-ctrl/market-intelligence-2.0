import type {
  Candle,
  Capability,
  CompanyProfile,
  Fundamentals,
  MarketDataProvider,
  Quote,
  Range,
  SymbolMatch,
} from "./types";

/**
 * ProviderRegistry (§6): resolves each request to the cheapest capable provider
 * with budget remaining, with ordered failover and a circuit breaker
 * (3 consecutive failures → 5-minute cooldown → half-open retry).
 *
 * A provider returning `null`/`[]` means "I can't answer this" (e.g. a symbol
 * it doesn't cover) — the registry moves on WITHOUT penalising the breaker.
 * A thrown error is a real failure and trips the breaker.
 */

export const FAILURE_THRESHOLD = 3;

/**
 * Breakers are kept per provider AND capability: one failing endpoint (e.g. a
 * provider's legacy quote URL refusing a new key) must not switch off that
 * provider's other, working endpoints (its daily history) for the cooldown.
 */
function breakerKey(id: string, cap: Capability): string {
  return `${id}:${cap}`;
}
export const COOLDOWN_MS = 5 * 60 * 1000;

interface BreakerState {
  consecutiveFailures: number;
  openUntil: number; // epoch ms; 0 = closed
  halfOpen: boolean;
}

export interface RegistryOptions {
  /**
   * Symbols that are crypto assets. They resolve ONLY through providers that
   * declare the "crypto" capability (CoinGecko): Finnhub answers "BTC", "ETH"
   * and "XRP" with US-listed funds that share the ticker, which were stored and
   * shown as Bitcoin at $25.75, Ethereum at $15.55 and XRP at $10.32 (QA,
   * 2026-12-01; owner-approved fix).
   */
  isCrypto?: (symbol: string) => boolean;
}

export class ProviderRegistry {
  private breakers = new Map<string, BreakerState>();
  private readonly isCrypto: (symbol: string) => boolean;

  constructor(
    private readonly providers: readonly MarketDataProvider[],
    private readonly now: () => number = Date.now,
    options: RegistryOptions = {},
  ) {
    this.isCrypto = options.isCrypto ?? (() => false);
  }

  private breaker(id: string): BreakerState {
    let b = this.breakers.get(id);
    if (!b) {
      b = { consecutiveFailures: 0, openUntil: 0, halfOpen: false };
      this.breakers.set(id, b);
    }
    return b;
  }

  /** Is this provider allowed to be tried right now? */
  private available(id: string): boolean {
    const b = this.breaker(id);
    if (b.openUntil === 0) return true;
    if (this.now() >= b.openUntil) {
      // Cooldown elapsed → allow a single half-open trial.
      b.halfOpen = true;
      b.openUntil = 0;
      return true;
    }
    return false;
  }

  private recordSuccess(id: string): void {
    const b = this.breaker(id);
    b.consecutiveFailures = 0;
    b.openUntil = 0;
    b.halfOpen = false;
  }

  private recordFailure(id: string): void {
    const b = this.breaker(id);
    b.consecutiveFailures += 1;
    if (b.halfOpen || b.consecutiveFailures >= FAILURE_THRESHOLD) {
      b.openUntil = this.now() + COOLDOWN_MS;
      b.halfOpen = false;
      b.consecutiveFailures = FAILURE_THRESHOLD;
    }
  }

  /**
   * Ordered providers that declare `cap`, are configured, and are not tripped.
   * For a crypto symbol, only providers that also declare "crypto".
   */
  private candidates(cap: Capability, symbol?: string): MarketDataProvider[] {
    const cryptoOnly = symbol !== undefined && this.isCrypto(symbol);
    return this.providers.filter(
      (p) =>
        p.capabilities.includes(cap) &&
        (!cryptoOnly || p.capabilities.includes("crypto")) &&
        p.isConfigured() &&
        this.available(breakerKey(p.id, cap)),
    );
  }

  private async resolve<T>(
    cap: Capability,
    symbol: string,
    op: (p: MarketDataProvider) => Promise<T | null>,
    isAnswer: (value: T | null) => boolean,
  ): Promise<T | null> {
    for (const provider of this.candidates(cap, symbol)) {
      try {
        const value = await op(provider);
        this.recordSuccess(breakerKey(provider.id, cap));
        if (isAnswer(value)) return value;
        // null/empty: provider can't answer — try the next without penalty.
      } catch {
        this.recordFailure(breakerKey(provider.id, cap));
      }
    }
    return null;
  }

  quote(symbol: string): Promise<Quote | null> {
    return this.resolve<Quote>(
      "quote",
      symbol,
      (p) => p.quote(symbol),
      (v) => v !== null,
    );
  }

  profile(symbol: string): Promise<CompanyProfile | null> {
    return this.resolve<CompanyProfile>(
      "profile",
      symbol,
      (p) => p.profile(symbol),
      (v) => v !== null,
    );
  }

  fundamentals(symbol: string): Promise<Fundamentals | null> {
    return this.resolve<Fundamentals>(
      "fundamentals",
      symbol,
      (p) => (p.fundamentals ? p.fundamentals(symbol) : Promise.resolve(null)),
      (v) => v !== null,
    );
  }

  /**
   * Candles plus the id of the provider that answered, so a stored series can
   * always state its source. Null when no provider has the series.
   */
  async candlesWithSource(
    symbol: string,
    range: Range,
  ): Promise<{ candles: Candle[]; provider: string } | null> {
    for (const provider of this.candidates("candles", symbol)) {
      try {
        const candles = await provider.candles(symbol, range);
        this.recordSuccess(breakerKey(provider.id, "candles"));
        if (Array.isArray(candles) && candles.length > 0) {
          return { candles, provider: provider.id };
        }
      } catch {
        this.recordFailure(breakerKey(provider.id, "candles"));
      }
    }
    return null;
  }

  async candles(symbol: string, range: Range): Promise<Candle[]> {
    const result = await this.resolve<Candle[]>(
      "candles",
      symbol,
      (p) => p.candles(symbol, range),
      (v) => Array.isArray(v) && v.length > 0,
    );
    return result ?? [];
  }

  async search(q: string): Promise<SymbolMatch[]> {
    const seen = new Set<string>();
    const merged: SymbolMatch[] = [];
    for (const provider of this.candidates("search")) {
      try {
        const matches = await provider.search(q);
        this.recordSuccess(breakerKey(provider.id, "search"));
        for (const m of matches) {
          if (!seen.has(m.symbol)) {
            seen.add(m.symbol);
            merged.push(m);
          }
        }
      } catch {
        this.recordFailure(breakerKey(provider.id, "search"));
      }
    }
    return merged;
  }

  /** Introspection for tests / diagnostics. */
  breakerState(id: string, cap: Capability = "quote"): Readonly<BreakerState> {
    return { ...this.breaker(breakerKey(id, cap)) };
  }
}
