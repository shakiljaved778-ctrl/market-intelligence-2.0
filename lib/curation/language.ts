/**
 * English only (owner decision, 2026-12-02): Mizaan publishes in English.
 * Some feeds — PR Newswire's category feeds among them — also carry translated
 * copies of a release (Russian, German, Spanish…), which arrived as separate
 * stories. PURE and deterministic, no model:
 *
 *  - text written mostly in a non-Latin script (Cyrillic, Arabic, Greek,
 *    Hebrew, Chinese, Japanese, Korean, Devanagari, Thai…) is not English;
 *  - Latin-script text is not English when it carries several common words of
 *    another European language and fewer English ones. The word lists leave
 *    out words English also uses ("de", "la", "die", "an", "a", "in", "on")
 *    and words found in names and tickers ("al" as in Al Thani, "el", "se" as
 *    in Siemens SE, "com" as in Amazon.com, "do", "da", "van", "per"), so Gulf
 *    and company names do not trip it.
 */
const EN = new Set(
  "the of and to for with on in at by from as is are was were its after over into about against amid says said will has have new up down than this that".split(
    " ",
  ),
);

const OTHER: Record<string, Set<string>> = {
  spanish: new Set(
    "los las del una con para por como que sus y anuncia lanza nueva nuevo empresa adquisición compañía también según millones dólares aproximadamente financiación obtiene supera alcanza".split(
      " ",
    ),
  ),
  german: new Set(
    "der das und für mit auf als eine einen ist nicht zum zur sich wird über bei nach vom startet unternehmen rund neuen millionen milliarden sichert übersteigt erhält".split(
      " ",
    ),
  ),
  french: new Set(
    "le les des du une et pour avec sur dans est qui au aux annonce nouvelle entreprise société à environ milliards obtient supplémentaires portant".split(
      " ",
    ),
  ),
  portuguese: new Set(
    "os dos das uma para por que ao em é não anuncia nova empresa aquisição".split(" "),
  ),
  italian: new Set(
    "il della dei delle una con che gli nel nella annuncia nuova azienda".split(" "),
  ),
  dutch: new Set("het een voor met zijn wordt naar bij nieuwe bedrijf".split(" ")),
};

/** Share of letters outside the Latin script above which text is not English. */
export const NON_LATIN_MAX_SHARE = 0.2;

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
}

/**
 * PURE: the language a text is not-English in, or null when it reads as
 * English (or carries too few words to tell, e.g. a ticker or a name).
 */
export function nonEnglishLanguage(text: string | null | undefined): string | null {
  if (!text) return null;
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return null;
  const nonLatin = letters.filter((l) => !/\p{Script=Latin}/u.test(l)).length;
  if (nonLatin / letters.length > NON_LATIN_MAX_SHARE) return "non-Latin script";
  const ws = words(text);
  const en = ws.filter((w) => EN.has(w)).length;
  let best: { lang: string; hits: number } | null = null;
  for (const [lang, set] of Object.entries(OTHER)) {
    const hits = ws.filter((w) => set.has(w)).length;
    if (!best || hits > best.hits) best = { lang, hits };
  }
  if (best && best.hits >= 2 && best.hits > en) return best.lang;
  return null;
}

/** PURE: true when the headline (and summary, if any) read as English. */
export function isEnglish(headline: string, dek?: string | null): boolean {
  return nonEnglishLanguage(`${headline} ${dek ?? ""}`) === null;
}

/**
 * Mizaan 2.0 (5.6, audit #7): translated press-release headlines such as
 * "ADGM presenta el 'Global Family Office Programme'" carry English names and
 * too few function words for nonEnglishLanguage to see. A headline whose verb
 * is a common release verb of another language, next to one of that
 * language's articles or prepositions, is not English. PURE.
 */
const RELEASE_VERBS: Record<string, { verbs: Set<string>; small: Set<string> }> = {
  spanish: {
    verbs: new Set(
      "presenta anuncia lanza firma nombra adquiere inaugura celebra amplía refuerza impulsa abre cierra logra recibe".split(
        " ",
      ),
    ),
    small: new Set("el la los las del al un una en con para por y su sus".split(" ")),
  },
  portuguese: {
    verbs: new Set(
      "apresenta anuncia lança assina nomeia adquire inaugura celebra".split(" "),
    ),
    small: new Set(
      "o a os as do da dos das no na um uma em com para por e seu sua".split(" "),
    ),
  },
  french: {
    verbs: new Set(
      "présente annonce lance signe nomme acquiert inaugure célèbre renforce".split(
        " ",
      ),
    ),
    small: new Set(
      "le la les du des un une en avec pour par et son sa ses au aux".split(" "),
    ),
  },
  german: {
    verbs: new Set(
      "präsentiert kündigt erwirbt eröffnet startet ernennt unterzeichnet stellt feiert".split(
        " ",
      ),
    ),
    small: new Set(
      "der die das den dem des ein eine einen mit für und von zu im am".split(" "),
    ),
  },
  italian: {
    verbs: new Set(
      "presenta annuncia lancia firma nomina acquisisce inaugura celebra".split(" "),
    ),
    small: new Set(
      "il lo la i gli le del della dei un una con per e il suo sua".split(" "),
    ),
  },
};

export function headlineLanguage(headline: string | null | undefined): string | null {
  if (!headline) return null;
  const ws = words(headline);
  for (const [lang, { verbs, small }] of Object.entries(RELEASE_VERBS)) {
    const verbAt = ws.findIndex((w) => verbs.has(w));
    // The verb follows the subject: not the first word of the headline.
    if (verbAt < 1) continue;
    if (ws.some((w, i) => i !== verbAt && small.has(w) && !EN.has(w))) return lang;
  }
  return null;
}
