import { instrumentBySymbol } from "@/content/instruments";
import { largeCapByTicker } from "@/content/us-large-caps";
import {
  loadEntities,
  loadExtraEntities,
  type EntityConfig,
} from "@/lib/curation/config";
import { excludedTermsIn } from "@/lib/curation/exclusions";

/**
 * v3 Phase 3 (part B): the entities a story is about — companies (from its
 * matched tickers), central banks, regulators, institutions, indices,
 * commodities and countries. Rules and dictionaries only; no model (the
 * owner's decision on LLM scope is pending). PURE given the dictionaries.
 *
 * Editorial exclusions apply: an entity whose name is an excluded term (the
 * Qatar Central Bank) gets no entity, so no page.
 */
export interface Entity {
  slug: string;
  name: string;
  kind: string;
  /** Set for companies: links the entity to its quote page. */
  ticker: string | null;
}

export function entitySlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/['’.]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Short all-capital aliases ("BoJ", "RBI", "UK") match case-sensitively. */
function aliasRe(alias: string): RegExp {
  const strict = alias.length <= 4 && (alias.match(/[A-Z]/g)?.length ?? 0) >= 2;
  return new RegExp(`(?<![A-Za-z0-9])${esc(alias)}(?![A-Za-z0-9])`, strict ? "" : "i");
}

interface Compiled {
  e: EntityConfig;
  res: RegExp[];
}
let dict: { byName: Map<string, EntityConfig>; extra: Compiled[] } | null = null;
function dicts() {
  if (!dict) {
    dict = {
      byName: new Map(loadEntities().map((e) => [e.name, e])),
      extra: loadExtraEntities().map((e) => ({
        e,
        res: [e.name, ...e.aliases].map(aliasRe),
      })),
    };
  }
  return dict;
}

const allowed = (name: string) => excludedTermsIn(name).length === 0;

export interface EntityInput {
  /** The story's own headline (the source's) and summary. */
  headline: string;
  dek: string | null;
  /** Entity names the cluster job matched (content/entities.yaml). */
  entities: readonly string[];
  tickers: readonly string[];
}

export function extractEntities(s: EntityInput): Entity[] {
  const d = dicts();
  const out = new Map<string, Entity>();
  const add = (name: string, kind: string, ticker: string | null = null) => {
    if (!allowed(name)) return;
    const slug = ticker ? ticker.toLowerCase() : entitySlug(name);
    if (!out.has(slug)) out.set(slug, { slug, name, kind, ticker });
  };
  for (const t of s.tickers) {
    const inst = instrumentBySymbol(t);
    if (inst && inst.assetClass !== "equity") continue;
    const name = inst?.name ?? largeCapByTicker(t)?.[1] ?? null;
    if (name) add(name, "company", t.toUpperCase());
  }
  for (const n of s.entities) {
    const e = d.byName.get(n);
    if (e) add(e.name, e.kind);
  }
  const text = `${s.headline}\n${s.dek ?? ""}`;
  for (const { e, res } of d.extra)
    if (res.some((r) => r.test(text))) add(e.name, e.kind);
  return [...out.values()];
}

/** The entity for a slug, from the dictionaries or the company lists (no DB). */
export function entityFromDictionaries(slug: string): Entity | null {
  const d = dicts();
  for (const e of [...d.byName.values(), ...d.extra.map((x) => x.e)])
    if (entitySlug(e.name) === slug && allowed(e.name))
      return { slug, name: e.name, kind: e.kind, ticker: null };
  const t = slug.toUpperCase();
  const inst = instrumentBySymbol(t);
  const name =
    inst && inst.assetClass === "equity"
      ? inst.name
      : (largeCapByTicker(t)?.[1] ?? null);
  return name ? { slug, name, kind: "company", ticker: t } : null;
}

export const KIND_LABELS: Record<string, string> = {
  company: "Company",
  central_bank: "Central bank",
  regulator: "Regulator",
  institution: "Institution",
  index: "Index",
  commodity: "Commodity",
  country: "Country",
};
