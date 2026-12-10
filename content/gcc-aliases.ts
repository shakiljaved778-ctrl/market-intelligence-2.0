/**
 * Curated aliases for the largest GCC companies and sovereign investors
 * (Mizaan 2.0, master prompt 5.4). Used to recognise a Gulf entity in a
 * headline for GCC relevance (materiality, 5.1) and entity matching. A
 * `symbol` is attached as a ticker only when Mizaan carries that instrument
 * (content/instruments.ts); the rest are recognised but not linked.
 *
 * Names and listings are public facts; add to this table rather than to code.
 */
export interface GccAlias {
  /** Exchange symbol, when listed. */
  symbol?: string;
  exchange?: "QSE" | "TADAWUL" | "ADX" | "DFM" | "BOURSA";
  name: string;
  /** Lower-case phrases that name it in English headlines. */
  aliases: string[];
  kind: "company" | "sovereign";
}

export const GCC_ALIASES: readonly GccAlias[] = [
  // Qatar
  {
    symbol: "QNBK",
    exchange: "QSE",
    name: "QNB",
    aliases: ["qnb", "qatar national bank"],
    kind: "company",
  },
  {
    symbol: "QIBK",
    exchange: "QSE",
    name: "Qatar Islamic Bank",
    aliases: ["qatar islamic bank", "qib"],
    kind: "company",
  },
  {
    symbol: "MARK",
    exchange: "QSE",
    name: "Masraf Al Rayan",
    aliases: ["masraf al rayan"],
    kind: "company",
  },
  {
    symbol: "CBQK",
    exchange: "QSE",
    name: "Commercial Bank of Qatar",
    aliases: ["commercial bank of qatar", "commercialbank"],
    kind: "company",
  },
  {
    symbol: "IQCD",
    exchange: "QSE",
    name: "Industries Qatar",
    aliases: ["industries qatar"],
    kind: "company",
  },
  {
    symbol: "QGTS",
    exchange: "QSE",
    name: "Nakilat",
    aliases: ["nakilat", "qatar gas transport"],
    kind: "company",
  },
  {
    symbol: "ORDS",
    exchange: "QSE",
    name: "Ooredoo",
    aliases: ["ooredoo"],
    kind: "company",
  },
  {
    symbol: "QEWS",
    exchange: "QSE",
    name: "Qatar Electricity & Water",
    aliases: ["qatar electricity", "qewc"],
    kind: "company",
  },
  {
    symbol: "BRES",
    exchange: "QSE",
    name: "Barwa Real Estate",
    aliases: ["barwa"],
    kind: "company",
  },
  { name: "QatarEnergy", aliases: ["qatarenergy", "qatar energy"], kind: "company" },
  {
    name: "Qatar Investment Authority",
    aliases: ["qatar investment authority", "qia"],
    kind: "sovereign",
  },
  // Saudi Arabia
  {
    symbol: "2222",
    exchange: "TADAWUL",
    name: "Saudi Aramco",
    aliases: ["aramco", "saudi aramco"],
    kind: "company",
  },
  {
    symbol: "1120",
    exchange: "TADAWUL",
    name: "Al Rajhi Bank",
    aliases: ["al rajhi"],
    kind: "company",
  },
  {
    symbol: "1180",
    exchange: "TADAWUL",
    name: "Saudi National Bank",
    aliases: ["saudi national bank"],
    kind: "company",
  },
  {
    symbol: "2010",
    exchange: "TADAWUL",
    name: "SABIC",
    aliases: ["sabic"],
    kind: "company",
  },
  {
    symbol: "7010",
    exchange: "TADAWUL",
    name: "stc",
    aliases: ["saudi telecom", "stc group"],
    kind: "company",
  },
  {
    symbol: "1211",
    exchange: "TADAWUL",
    name: "Ma'aden",
    aliases: ["ma'aden", "maaden"],
    kind: "company",
  },
  {
    symbol: "2082",
    exchange: "TADAWUL",
    name: "ACWA Power",
    aliases: ["acwa power"],
    kind: "company",
  },
  {
    name: "Public Investment Fund",
    aliases: ["public investment fund", "pif"],
    kind: "sovereign",
  },
  // United Arab Emirates
  {
    symbol: "EMIRATESNBD",
    exchange: "DFM",
    name: "Emirates NBD",
    aliases: ["emirates nbd"],
    kind: "company",
  },
  {
    symbol: "FAB",
    exchange: "ADX",
    name: "First Abu Dhabi Bank",
    aliases: ["first abu dhabi bank"],
    kind: "company",
  },
  {
    symbol: "ADCB",
    exchange: "ADX",
    name: "Abu Dhabi Commercial Bank",
    aliases: ["abu dhabi commercial bank", "adcb"],
    kind: "company",
  },
  {
    symbol: "DIB",
    exchange: "DFM",
    name: "Dubai Islamic Bank",
    aliases: ["dubai islamic bank"],
    kind: "company",
  },
  {
    symbol: "EMAAR",
    exchange: "DFM",
    name: "Emaar Properties",
    aliases: ["emaar"],
    kind: "company",
  },
  {
    symbol: "ALDAR",
    exchange: "ADX",
    name: "Aldar Properties",
    aliases: ["aldar"],
    kind: "company",
  },
  {
    symbol: "IHC",
    exchange: "ADX",
    name: "International Holding Company",
    aliases: ["international holding company", "ihc"],
    kind: "company",
  },
  {
    symbol: "EAND",
    exchange: "ADX",
    name: "e&",
    aliases: ["etisalat", "e& group"],
    kind: "company",
  },
  { name: "ADNOC", aliases: ["adnoc"], kind: "company" },
  { name: "Mubadala", aliases: ["mubadala"], kind: "sovereign" },
  {
    name: "ADIA",
    aliases: ["abu dhabi investment authority", "adia"],
    kind: "sovereign",
  },
  { name: "ADQ", aliases: ["adq"], kind: "sovereign" },
  // Kuwait and the wider Gulf
  {
    symbol: "NBK",
    exchange: "BOURSA",
    name: "National Bank of Kuwait",
    aliases: ["national bank of kuwait"],
    kind: "company",
  },
  {
    symbol: "KFH",
    exchange: "BOURSA",
    name: "Kuwait Finance House",
    aliases: ["kuwait finance house"],
    kind: "company",
  },
  {
    name: "Kuwait Investment Authority",
    aliases: ["kuwait investment authority"],
    kind: "sovereign",
  },
];

const ESC = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RE = GCC_ALIASES.map((a) => ({
  a,
  re: new RegExp(`(?<![a-z0-9])(?:${a.aliases.map(ESC).join("|")})(?![a-z0-9])`, "i"),
}));

/** The Gulf companies and sovereign investors a text names. PURE. */
export function gccEntitiesIn(text: string): GccAlias[] {
  return RE.filter(({ re }) => re.test(text)).map(({ a }) => a);
}
