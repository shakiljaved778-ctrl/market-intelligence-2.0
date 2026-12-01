/**
 * SEC EDGAR filing feeds (owner request, 2026-11-28: "add SEC EDGAR as a deal
 * source"). EDGAR's "latest filings" Atom feed titles each entry with the form
 * and filer, e.g. "S-1 - ACME HOLDINGS INC (0001234567) (Filer)". That is an
 * index line, not a headline, so this turns it into a plain factual one from the
 * same facts — the form, the company — and never adds anything the filing
 * index does not state. U.S. government data, public domain.
 */
export const EDGAR_SOURCE_PREFIX = "sec-edgar-";

/** True for a feed of individual filings (each entry a different company). */
export function isFilingFeed(sourceId: string): boolean {
  return sourceId.startsWith(EDGAR_SOURCE_PREFIX);
}

const SUFFIXES: Record<string, string> = {
  INC: "Inc.",
  "INC.": "Inc.",
  CORP: "Corp.",
  "CORP.": "Corp.",
  CO: "Co.",
  LTD: "Ltd.",
  "LTD.": "Ltd.",
  LLC: "LLC",
  LP: "LP",
  PLC: "plc",
  NV: "N.V.",
  SA: "S.A.",
  AG: "AG",
  SE: "SE",
  III: "III",
  II: "II",
  IV: "IV",
};

/** "ACME HOLDINGS INC" → "Acme Holdings Inc."; mixed-case names are kept. */
export function tidyCompanyName(raw: string): string {
  const name = raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*\/[A-Z]{2}\/?$/, "");
  if (name !== name.toUpperCase()) return name;
  return name
    .split(" ")
    .map(
      (w) =>
        SUFFIXES[w] ??
        (w.length <= 3 && /^[A-Z&]+$/.test(w) && !/[AEIOU]/.test(w)
          ? w
          : w.charAt(0) + w.slice(1).toLowerCase()),
    )
    .join(" ");
}

const FORMS: Record<string, string> = {
  "S-1": "Form S-1",
  "F-1": "Form F-1",
};

/**
 * PURE: the headline and dek for one EDGAR index entry, or null to skip it
 * (amendments, other forms, or a title that does not parse).
 */
export function edgarFilingItem(
  title: string,
): { headline: string; dek: string } | null {
  const m =
    /^([A-Z0-9-]+)(\/A)?\s+-\s+(.+?)\s+\((\d{6,10})\)\s+\((Filer|Subject)\)\s*$/.exec(
      title.trim(),
    );
  if (!m) return null;
  const [, form, amendment, company, , role] = m;
  if (amendment || role !== "Filer" || !form || !company) return null;
  return filingText(form, company);
}

function filingText(
  form: string,
  company: string,
): { headline: string; dek: string } | null {
  if (!FORMS[form]) return null;
  const name = tidyCompanyName(company);
  return {
    headline: `${name} files ${form} registration for a US public offering`,
    dek: `${name} filed a registration statement (${FORMS[form]}) with the U.S. Securities and Exchange Commission. The filing on EDGAR has the offering details.`,
  };
}

/** SEC asks automated tools to identify themselves with a contact (fair-access policy). */
export const EDGAR_USER_AGENT = "MizaanBot (Mizaan Intelligence; editor@mizaan.tech)";

/*
 * The daily form index (2026-11-28). EDGAR's "latest filings" Atom feed lives
 * under /cgi-bin/, which sec.gov's robots.txt disallows (probe, 28 Nov), so it
 * is never fetched. The daily index under /Archives/ is allowed: one plain-text
 * file per business day listing every filing by form type.
 */
export const EDGAR_INDEX_BASE = "https://www.sec.gov/Archives/edgar/daily-index";

/** URL of the daily form index for a UTC calendar day. */
export function dailyIndexUrl(day: Date): string {
  const y = day.getUTCFullYear();
  const m = day.getUTCMonth() + 1;
  const ymd = `${y}${String(m).padStart(2, "0")}${String(day.getUTCDate()).padStart(2, "0")}`;
  return `${EDGAR_INDEX_BASE}/${y}/QTR${Math.ceil(m / 3)}/form.${ymd}.idx`;
}

export interface FilingEntry {
  headline: string;
  dek: string;
  url: string;
  /** Noon New York time on the filing date: the index gives a date, not a time. */
  publishedAt: string;
}

/**
 * PURE: new S-1 and F-1 registrations from one daily form index. Rows are
 * "Form Type  Company Name  CIK  Date Filed  File Name", columns separated by
 * runs of spaces. Amendments (S-1/A) and other forms are skipped.
 */
export function parseDailyIndex(text: string): FilingEntry[] {
  const out: FilingEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m =
      /^(S-1|F-1)\s{2,}(.+?)\s{2,}(\d{1,10})\s{2,}(\d{8})\s{2,}(edgar\/data\/\S+\.txt)\s*$/.exec(
        line,
      );
    if (!m) continue;
    const [, form, company, cik, date, file] = m as unknown as string[];
    const text2 = filingText(form as string, company as string);
    if (!text2) continue;
    const accession = (file as string)
      .split("/")
      .pop()!
      .replace(/\.txt$/, "");
    const url = `https://www.sec.gov/Archives/edgar/data/${cik}/${accession.replace(/-/g, "")}/${accession}-index.htm`;
    const d = date as string;
    out.push({
      ...text2,
      url,
      publishedAt: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T17:00:00Z`,
    });
  }
  return out;
}

/*
 * Wall Street sources (owner request, 2026-12-01): 8-K current reports from
 * S&P 500 companies (earnings, acquisitions, officer changes…) and 424B4 final
 * prospectuses (an offering has priced). Same daily form index, same rules:
 * a factual headline from the filing's own index facts, never more.
 */
export const EDGAR_8K_SOURCE = "sec-edgar-8k";
export const EDGAR_424B4_SOURCE = "sec-edgar-424b4";

export interface IndexRow {
  form: string;
  company: string;
  cik: number;
  /** YYYYMMDD */
  date: string;
  /** Accession number, e.g. 0000320193-26-000101. */
  accession: string;
}

/** PURE: every well-formed row of a daily form index (any form type). */
export function parseIndexRows(text: string): IndexRow[] {
  const out: IndexRow[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m =
      /^(\S+(?: \S+)?)\s{2,}(.+?)\s{2,}(\d{1,10})\s{2,}(\d{8})\s{2,}(edgar\/data\/\S+\.txt)\s*$/.exec(
        line,
      );
    if (!m) continue;
    const [, form, company, cik, date, file] = m as unknown as string[];
    out.push({
      form: form as string,
      company: company as string,
      cik: Number(cik),
      date: date as string,
      accession: (file as string)
        .split("/")
        .pop()!
        .replace(/\.txt$/, ""),
    });
  }
  return out;
}

/** Link to a filing's index page on sec.gov. */
export function filingIndexUrl(cik: number, accession: string): string {
  return `https://www.sec.gov/Archives/edgar/data/${cik}/${accession.replace(/-/g, "")}/${accession}-index.htm`;
}

/** The filing's SGML header (form, items, acceptance time), a few KB. */
export function filingHeaderUrl(cik: number, accession: string): string {
  return `https://www.sec.gov/Archives/edgar/data/${cik}/${accession.replace(/-/g, "")}/${accession}.hdr.sgml`;
}

const noonNewYork = (d: string) =>
  `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T17:00:00Z`;

/** PURE: 424B4 final prospectuses from one daily index (amendments skipped). */
export function parse424B4(text: string): FilingEntry[] {
  return parseIndexRows(text)
    .filter((r) => r.form === "424B4")
    .map((r) => {
      const name = tidyCompanyName(r.company);
      return {
        headline: `${name} files final prospectus for a US securities offering`,
        dek: `${name} filed its final prospectus (Form 424B4) with the U.S. Securities and Exchange Commission, the filing made once an offering has priced. The filing on EDGAR has the price and size.`,
        url: filingIndexUrl(r.cik, r.accession),
        publishedAt: noonNewYork(r.date),
      };
    });
}

/**
 * 8-K items Mizaan reports, most significant first (a filing with several
 * items gets the headline of the first one listed here). Wording follows the
 * SEC's own item titles. Items not listed (votes, Reg FD, "other events",
 * exhibits) are skipped.
 */
export const EIGHT_K_ITEMS: readonly {
  item: string;
  title: string;
  headline: (co: string) => string;
}[] = [
  {
    item: "1.03",
    title: "Bankruptcy or Receivership",
    headline: (co) => `${co} reports bankruptcy or receivership`,
  },
  {
    item: "4.02",
    title: "Non-Reliance on Previously Issued Financial Statements",
    headline: (co) =>
      `${co} says earlier financial statements should no longer be relied on`,
  },
  {
    item: "2.01",
    title: "Completion of Acquisition or Disposition of Assets",
    headline: (co) => `${co} completes an acquisition or disposition of assets`,
  },
  {
    item: "2.02",
    title: "Results of Operations and Financial Condition",
    headline: (co) => `${co} files earnings release with the SEC`,
  },
  {
    item: "3.01",
    title: "Notice of Delisting or Failure to Satisfy a Listing Rule",
    headline: (co) => `${co} reports a delisting notice or listing-rule failure`,
  },
  {
    item: "2.06",
    title: "Material Impairments",
    headline: (co) => `${co} reports a material impairment`,
  },
  {
    item: "2.05",
    title: "Costs Associated with Exit or Disposal Activities",
    headline: (co) => `${co} reports exit or restructuring costs`,
  },
  {
    item: "1.01",
    title: "Entry into a Material Definitive Agreement",
    headline: (co) => `${co} enters into a material definitive agreement`,
  },
  {
    item: "5.02",
    title: "Departure or Appointment of Directors or Officers",
    headline: (co) => `${co} reports a change of directors or officers`,
  },
];

/** New York's UTC offset (hours, negative) on a given UTC instant. */
function newYorkOffsetHours(utc: Date): number {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    timeZoneName: "shortOffset",
  })
    .formatToParts(utc)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = /GMT([+-]\d+)/.exec(name ?? "");
  return m ? Number(m[1]) : -5;
}

/**
 * PURE: the item numbers and acceptance time from a filing's SGML header.
 * <ACCEPTANCE-DATETIME> is New York time (YYYYMMDDHHMMSS); returned as UTC ISO.
 */
export function parseFilingHeader(sgml: string): {
  items: string[];
  acceptedAt: string | null;
} {
  const items = [...sgml.matchAll(/<ITEMS>\s*([0-9]\.[0-9]{2})/g)].map(
    (m) => m[1] as string,
  );
  const t = /<ACCEPTANCE-DATETIME>\s*(\d{14})/.exec(sgml)?.[1];
  let acceptedAt: string | null = null;
  if (t) {
    const asUtc = Date.UTC(
      Number(t.slice(0, 4)),
      Number(t.slice(4, 6)) - 1,
      Number(t.slice(6, 8)),
      Number(t.slice(8, 10)),
      Number(t.slice(10, 12)),
      Number(t.slice(12, 14)),
    );
    const offset = newYorkOffsetHours(new Date(asUtc));
    acceptedAt = new Date(asUtc - offset * 3_600_000).toISOString();
  }
  return { items: [...new Set(items)], acceptedAt };
}

/**
 * PURE: headline and dek for an S&P 500 company's 8-K, from its items, or null
 * when none of its items is one Mizaan reports.
 */
export function eightKText(
  company: string,
  ticker: string,
  items: readonly string[],
): { headline: string; dek: string } | null {
  const hit = EIGHT_K_ITEMS.find((i) => items.includes(i.item));
  if (!hit) return null;
  const co = `${company} (${ticker})`;
  const others = EIGHT_K_ITEMS.filter((i) => i !== hit && items.includes(i.item)).map(
    (i) => `Item ${i.item}, ${i.title}`,
  );
  return {
    headline: hit.headline(co),
    dek: `${company} filed a current report (Form 8-K, Item ${hit.item}: ${hit.title}) with the U.S. Securities and Exchange Commission.${others.length ? ` It also reports ${others.join("; ")}.` : ""} The filing on EDGAR has the details.`,
  };
}

/**
 * EDGAR's XBRL RSS feed: the latest 200 filings carrying XBRL (every 8-K since
 * cover pages became inline XBRL), refreshed through the day — so an 8-K shows
 * within the hour instead of waiting for that day's index. Under /Archives/,
 * which robots.txt allows (probe, 2026-12-01).
 */
export const EDGAR_XBRL_RSS_URL = "https://www.sec.gov/Archives/edgar/xbrlrss.all.xml";

/** PURE: filings listed in the XBRL RSS feed, as index rows. */
export function parseXbrlRss(xml: string): IndexRow[] {
  const out: IndexRow[] = [];
  for (const item of xml.split("<item>").slice(1)) {
    const field = (name: string) =>
      new RegExp(`<edgar:${name}>([^<]*)</edgar:${name}>`).exec(item)?.[1]?.trim() ??
      "";
    const form = field("formType");
    const company = field("companyName");
    const cik = Number(field("cikNumber"));
    const accession = field("accessionNumber");
    const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(field("filingDate"));
    if (!form || !company || !cik || !/^\d{10}-\d{2}-\d{6}$/.test(accession) || !d)
      continue;
    out.push({ form, company, cik, date: `${d[3]}${d[1]}${d[2]}`, accession });
  }
  return out;
}
