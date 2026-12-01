/**
 * Plain-English glossary for the "Explain simply" view on analysis pieces
 * (global repositioning §6.4). Curated, general definitions written by
 * Mizaan — not AI output and not about any particular event.
 */
export interface GlossaryEntry {
  term: string;
  /** Other spellings that match the same entry. */
  aliases?: string[];
  plain: string;
}

export const GLOSSARY: readonly GlossaryEntry[] = [
  {
    term: "basis point",
    aliases: ["basis points", "bps"],
    plain:
      "One hundredth of a percentage point. A cut of 25 basis points lowers a rate by a quarter of a percentage point.",
  },
  {
    term: "benchmark rate",
    aliases: ["policy rate", "interest rate", "interest rates"],
    plain:
      "The main interest rate a central bank sets. It guides what banks charge for loans and pay on deposits.",
  },
  {
    term: "peg",
    aliases: ["pegged", "currency peg"],
    plain:
      "A fixed exchange rate. Most Gulf currencies are fixed to the US dollar, so their central banks usually follow US interest-rate moves.",
  },
  {
    term: "yield",
    aliases: ["yields", "bond yield", "Treasury yield"],
    plain:
      "The return an investor earns on a bond, as a yearly percentage. Yields rise when bond prices fall.",
  },
  {
    term: "Treasuries",
    aliases: ["Treasury", "US Treasuries"],
    plain:
      "Bonds issued by the US government. Their yields are a reference point for borrowing costs worldwide.",
  },
  {
    term: "inflation",
    plain:
      "The rate at which prices rise over time. Central banks raise rates to slow it and cut rates when it eases.",
  },
  {
    term: "Brent",
    aliases: ["Brent crude"],
    plain:
      "The main global benchmark price for crude oil, used to price most Gulf oil exports.",
  },
  {
    term: "OPEC+",
    aliases: ["OPEC"],
    plain:
      "A group of oil-producing countries, including Saudi Arabia and the UAE, that coordinates how much oil its members pump.",
  },
  {
    term: "sovereign wealth fund",
    aliases: ["sovereign fund", "sovereign wealth funds"],
    plain:
      "A state-owned investment fund. Gulf states invest oil and gas revenue through them at home and abroad.",
  },
  {
    term: "IPO",
    aliases: ["initial public offering", "listing"],
    plain:
      "When a company sells shares to the public for the first time and its shares start trading on an exchange.",
  },
  {
    term: "sukuk",
    plain:
      "Islamic bonds. Investors receive returns from an underlying asset instead of interest.",
  },
  {
    term: "private equity",
    plain:
      "Investment firms that buy stakes in companies that are not listed on a stock exchange, usually to improve and later sell them.",
  },
  {
    term: "venture capital",
    plain:
      "Money invested in young, fast-growing companies in exchange for a share of ownership.",
  },
  {
    term: "ETF",
    aliases: ["exchange-traded fund", "fund that tracks"],
    plain:
      "A fund that trades on an exchange like a share and tracks an index, commodity or basket of assets.",
  },
  {
    term: "index",
    aliases: ["indices", "stock index"],
    plain:
      "A measure of how a group of shares is performing, such as the 500 large US companies in the S&P 500.",
  },
  {
    term: "liquidity",
    plain:
      "How easily an asset can be bought or sold, or how readily money is available in a market or banking system.",
  },
  {
    term: "fiscal",
    aliases: ["fiscal policy", "budget"],
    plain:
      "To do with government spending and taxes, as opposed to monetary policy, which is about interest rates and money supply.",
  },
  {
    term: "monetary policy",
    plain: "A central bank's decisions on interest rates and the money supply.",
  },
];

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** PURE: glossary entries whose term or alias appears in `text`, in glossary order. */
export function glossaryTermsIn(text: string): GlossaryEntry[] {
  return GLOSSARY.filter((g) =>
    [g.term, ...(g.aliases ?? [])].some((t) =>
      new RegExp(`(^|[^A-Za-z])${escapeRe(t)}([^A-Za-z]|$)`, "i").test(text),
    ),
  );
}
