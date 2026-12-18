import { GCC_ALIASES } from "@/content/gcc-aliases";
import { anyOf } from "./eventType";

/**
 * Front page v2: which pool a story belongs to — "intl" (international) or
 * "me" (Middle East) — by WHERE THE EVENT HAPPENS (the primary market, issuer
 * or policymaker), never by who published it. PURE.
 *
 * The headline's first-named place or actor decides ("QIA buys a stake in a
 * US firm" is Middle East: QIA acts; "Fed cuts rates, Gulf markets react" is
 * international). With no signal in the headline, the summary is read the
 * same way; with none there either, the stored region (which can reflect the
 * publisher) is the last resort.
 */
export type Pool = "intl" | "me";

const ME_NAMES = [
  "Qatar",
  "Qatari",
  "Doha",
  "QSE",
  "QIA",
  "Saudi",
  "Riyadh",
  "Jeddah",
  "Tadawul",
  "Aramco",
  "PIF",
  "SAMA",
  "UAE",
  "Emirati",
  "Emirates",
  "Dubai",
  "Abu Dhabi",
  "ADX",
  "DFM",
  "ADNOC",
  "Mubadala",
  "ADIA",
  "ADQ",
  "DIFC",
  "ADGM",
  "Kuwait",
  "Kuwaiti",
  "KIA",
  "Bahrain",
  "Bahraini",
  "Oman",
  "Omani",
  "Muscat",
  "GCC",
  "Gulf",
  "Middle East",
  "MENA",
  "Egypt",
  "Egyptian",
  "Cairo",
  "Jordan",
  "Lebanon",
  "Iraq",
  "Iraqi",
];

const INTL_NAMES = [
  "Fed",
  "Federal Reserve",
  "FOMC",
  "Wall Street",
  "Nasdaq",
  "S&P",
  "Dow",
  "NYSE",
  "U.S.",
  "US",
  "United States",
  "America",
  "American",
  "Washington",
  "Treasury",
  "Treasuries",
  "ECB",
  "European Central Bank",
  "euro zone",
  "eurozone",
  "Europe",
  "European",
  "EU",
  "UK",
  "Britain",
  "British",
  "London",
  "FTSE",
  "BoE",
  "Bank of England",
  "Japan",
  "Japanese",
  "Tokyo",
  "Nikkei",
  "BoJ",
  "Bank of Japan",
  "China",
  "Chinese",
  "Beijing",
  "Shanghai",
  "Shenzhen",
  "PBoC",
  "Hong Kong",
  "Hang Seng",
  "India",
  "Indian",
  "Mumbai",
  "Sensex",
  "Nifty",
  "RBI",
  "Singapore",
  "Germany",
  "German",
  "DAX",
  "France",
  "French",
  "Paris",
  "Switzerland",
  "Swiss",
  "Canada",
  "Canadian",
  "Australia",
  "Australian",
  "Korea",
  "Korean",
  "Taiwan",
  "Brazil",
  "Mexico",
  "Indonesia",
  "Russia",
  "Russian",
  "Turkey",
  "Turkish",
  "Italy",
  "Spain",
];

const ME_RES = [
  ...anyOf(ME_NAMES),
  // Gulf company names and aliases (QNB, Industries Qatar, Emirates NBD …).
  ...anyOf(
    GCC_ALIASES.flatMap((a) => [a.name, ...a.aliases]).filter((n) => n.length >= 3),
  ),
];
const INTL_RES = anyOf(INTL_NAMES);

function firstAt(text: string, res: RegExp[]): number {
  let best = -1;
  for (const r of res) {
    const m = r.exec(text);
    if (m && (best < 0 || m.index < best)) best = m.index;
  }
  return best;
}

/** "me", "intl" or null when the text names neither. */
function poolOf(text: string): Pool | null {
  const me = firstAt(text, ME_RES);
  const intl = firstAt(text, INTL_RES);
  if (me < 0 && intl < 0) return null;
  if (me < 0) return "intl";
  if (intl < 0) return "me";
  return me <= intl ? "me" : "intl";
}

const GULF_REGIONS = new Set(["QA", "AE", "SA", "KW", "BH", "OM", "GCC"]);

export function classifyRegion(
  title: string,
  dek: string | null,
  storedRegion: string | null | undefined,
): Pool {
  return (
    poolOf(title) ??
    poolOf(dek ?? "") ??
    (storedRegion && GULF_REGIONS.has(storedRegion) ? "me" : "intl")
  );
}
