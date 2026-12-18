/**
 * Mizaan 2.0 (§8.1): an equity's peers — same sector, nearest stored market
 * capitalisation first. PURE over the stored universe; never a vendor call.
 */
export interface PeerCandidate {
  symbol: string;
  name: string;
  sector: string | null;
  assetClass: string;
  marketCapUsd: number | null;
  changePct: number;
  priceUsd: number;
}

export function peersFor<T extends PeerCandidate>(
  symbol: string,
  universe: readonly T[],
  n = 5,
): T[] {
  const me = universe.find((u) => u.symbol === symbol.toUpperCase());
  if (!me || !me.sector || me.assetClass !== "equity") return [];
  const cap = me.marketCapUsd;
  return universe
    .filter(
      (u) =>
        u.symbol !== me.symbol &&
        u.assetClass === "equity" &&
        u.sector === me.sector &&
        u.marketCapUsd !== null,
    )
    .sort((a, b) =>
      cap === null
        ? (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0)
        : Math.abs(Math.log((a.marketCapUsd ?? 1) / cap)) -
          Math.abs(Math.log((b.marketCapUsd ?? 1) / cap)),
    )
    .slice(0, n);
}
