import Link from "next/link";
import type { MizaanBrief } from "@/lib/brief/mizaan-brief";
import type { FiveThings as FiveThingsData } from "@/lib/brief/five-things";
import type { StackSlot, StorySlot } from "@/lib/ranking/compose";
import type { RankedStory } from "@/lib/ranking/rankStories";
import type { EventType } from "@/lib/ranking/config";
import { regionLabel } from "@/lib/curation/region";
import { StoryCard } from "@/components/news/StoryCard";

/**
 * Front page v2 (§4, §8): the Lead Stack — an International hero (≈ 2/3
 * width) with its Mizaan Brief, the GCC lead larger in slot 3, and the other
 * cards compact, each with its brief behind "Mizaan Brief". Server-rendered
 * from the cached stack (no client fetch). Built from the existing card,
 * tokens and type; no new colour or font.
 */

const EVENT_KICKER: Partial<Record<EventType, string>> = {
  central_bank: "Central banks",
  opec: "OPEC+",
  fiscal: "Fiscal policy",
  macro_print: "Macro data",
  major_ipo: "IPOs",
  market_shock: "Markets",
  deal: "Deals",
  earnings_top: "Earnings",
  regulatory: "Regulation",
};

const AST = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Qatar",
  hour: "2-digit",
  minute: "2-digit",
  day: "numeric",
  month: "short",
});
const GMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  hour: "2-digit",
  minute: "2-digit",
  day: "numeric",
  month: "short",
});

/** "15 Dec, 21:15 AST", with GMT on hover (§9). */
export function AstTime({ iso }: { iso: string }) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  return (
    <time dateTime={d.toISOString()} title={`${GMT.format(d)} GMT`} data-volatile>
      {AST.format(d)} AST
    </time>
  );
}

function kicker(s: RankedStory): string {
  const where =
    s.pool === "me"
      ? regionLabel(s.cluster.region === "GLOBAL" ? "GCC" : s.cluster.region)
      : "International";
  const what = EVENT_KICKER[s.eventType];
  return [what, where].filter(Boolean).join(" · ");
}

function BriefLabel({ brief }: { brief: MizaanBrief }) {
  return (
    <p className="text-ink-3 mt-3 text-[11px]">
      {brief.kind === "ai" ? "AI-assisted summary" : "Summary from the reports"} ·
      Sources:{" "}
      {brief.sources.slice(0, 4).map((s, i) => (
        <span key={s.url}>
          {i > 0 ? ", " : ""}
          <a
            href={s.url}
            rel="noopener nofollow"
            className="underline underline-offset-2"
          >
            {s.name}
          </a>
        </span>
      ))}
    </p>
  );
}

export function BriefBody({ brief }: { brief: MizaanBrief }) {
  return (
    <div className="text-ink-2 text-[14px] leading-relaxed">
      <p className="text-ink">{brief.whatHappened}</p>
      {brief.whyItMatters.length ? (
        <>
          <p className="t-micro text-ink-3 mt-3">Why it matters</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {brief.whyItMatters.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </>
      ) : null}
      {brief.keyNumbers.length ? (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Key numbers">
          {brief.keyNumbers.map((k) => (
            <li
              key={`${k.label}${k.value}`}
              className="border-hairline bg-surface-2 rounded-[6px] border px-2 py-1 text-[12px]"
            >
              <span className="text-ink-3">{k.label} </span>
              <span className="tnum text-ink font-medium">{k.value}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {brief.watchNext ? (
        <p className="mt-3 text-[13px]">
          <span className="t-micro text-ink-3">What to watch next · </span>
          {brief.watchNext}
        </p>
      ) : null}
      <BriefLabel brief={brief} />
    </div>
  );
}

function Badges({ badges }: { badges: string[] }) {
  if (!badges.length) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {badges.map((b) => (
        <span
          key={b}
          className={
            b === "Breaking"
              ? "bg-loss rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase"
              : "border-brand text-brand rounded-[4px] border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase"
          }
        >
          {b}
        </span>
      ))}
    </span>
  );
}

function SlotCard({
  slot,
  brief,
  sources,
  hero,
}: {
  slot: StorySlot;
  brief: MizaanBrief | undefined;
  sources: number | undefined;
  hero: boolean;
}) {
  const s = slot.story;
  const href = s.kind === "analysis" ? undefined : `/news/${s.cluster.slug}`;
  const cluster = { ...s.cluster, sourceCount: sources ?? s.cluster.sourceCount };
  const chip = brief?.kind === "ai" ? brief.keyNumbers[0] : undefined;
  return (
    <article
      data-slot={slot.slot}
      data-pool={slot.pool}
      className={
        slot.emphasis
          ? "border-brand bg-surface flex flex-col rounded-[12px] border-2 p-4"
          : "flex flex-col"
      }
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="t-micro text-ink-3">{kicker(s)}</p>
        <Badges badges={slot.badges} />
      </div>
      {href ? (
        <StoryCard
          cluster={cluster}
          variant={hero ? "lead" : slot.emphasis ? "card" : "compact"}
          priority={hero}
          headingAs={hero ? "h2" : "h3"}
        />
      ) : (
        <Link href={href ?? "/analysis"} className="text-ink text-[17px] font-semibold">
          {s.cluster.title}
        </Link>
      )}
      <p className="text-ink-3 mt-2 flex flex-wrap items-center gap-x-3 text-[12px]">
        <AstTime iso={s.cluster.eventTime} />
        <span>
          Reported by {sources ?? s.sourceCount}{" "}
          {(sources ?? s.sourceCount) === 1 ? "source" : "sources"}
        </span>
        {chip ? (
          <span className="tnum text-ink">
            {chip.label} {chip.value}
          </span>
        ) : null}
      </p>
      {brief ? (
        hero ? (
          <div className="mt-4">
            <BriefBody brief={brief} />
          </div>
        ) : (
          <details className="mt-3">
            <summary className="text-brand cursor-pointer text-[12px] font-medium">
              Mizaan Brief
            </summary>
            <div className="mt-2">
              <BriefBody brief={brief} />
            </div>
          </details>
        )
      ) : null}
    </article>
  );
}

export interface WrapRow {
  key: string;
  label: string;
  value: string | null;
  changePct: number | null;
  stamp: string | null;
}

function WrapHero({ rows }: { rows: WrapRow[] }) {
  return (
    <article data-slot={1} data-pool="intl" className="flex flex-col">
      <p className="t-micro text-ink-3 mb-2">Markets · International</p>
      <h2 className="font-editorial text-ink text-[28px] leading-tight font-semibold lg:text-[36px]">
        Global Markets Wrap
      </h2>
      <p className="text-ink-2 mt-2 text-[15px]">
        No single international event leads right now. Here is where the major markets
        stand, from the latest stored prices.
      </p>
      {rows.length ? (
        <table className="mt-4 w-full text-[13px]">
          <caption className="sr-only">Major markets, latest stored prices</caption>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-hairline border-b">
                <th scope="row" className="text-ink-2 py-1.5 text-left font-normal">
                  {r.label}
                </th>
                <td className="tnum text-ink py-1.5 text-right">{r.value}</td>
                <td
                  className={`tnum py-1.5 text-right ${
                    r.changePct === null
                      ? "text-ink-3"
                      : r.changePct >= 0
                        ? "text-gain"
                        : "text-loss"
                  }`}
                >
                  {r.changePct === null
                    ? "—"
                    : `${r.changePct >= 0 ? "▲ +" : "▼ −"}${Math.abs(r.changePct).toFixed(2)}%`}
                </td>
                <td className="text-ink-3 hidden py-1.5 pl-3 text-right text-[11px] sm:table-cell">
                  {r.stamp}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-ink-3 mt-4 text-[13px]">Market prices are updating.</p>
      )}
    </article>
  );
}

export function BreakingBar({ story }: { story: RankedStory }) {
  return (
    <div
      role="region"
      aria-label="Breaking news"
      className="bg-loss mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[8px] px-4 py-2.5 text-white"
    >
      <span className="text-[11px] font-bold tracking-widest uppercase">Breaking</span>
      <Link
        href={`/news/${story.cluster.slug}`}
        className="min-w-0 text-[14px] font-semibold"
      >
        {story.cluster.title}
      </Link>
      <span className="text-[12px] opacity-90">
        <AstTime iso={story.cluster.eventTime} />
      </span>
    </div>
  );
}

export function LeadStack({
  slots,
  briefs,
  sources,
  wrap,
}: {
  slots: StackSlot[];
  briefs: Map<string, MizaanBrief>;
  sources: Map<string, number>;
  wrap: WrapRow[];
}) {
  const at = (n: number) => slots.find((s) => s.slot === n);
  const card = (n: number) => {
    const s = at(n);
    if (!s) return null;
    if (s.kind === "wrap") return <WrapHero rows={wrap} />;
    return (
      <SlotCard
        slot={s}
        brief={briefs.get(s.story.cluster.slug)}
        sources={sources.get(s.story.cluster.slug)}
        hero={n === 1}
      />
    );
  };
  return (
    <section aria-labelledby="lead-stack-heading" className="mb-10">
      <h2 id="lead-stack-heading" className="sr-only">
        The Lead Stack: the most important finance stories now
      </h2>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">{card(1)}</div>
        <div className="flex flex-col gap-6 lg:col-span-4">
          {card(2)}
          {card(3)}
        </div>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
        {card(4)}
        {card(5)}
        {card(6)}
      </div>
      <p className="text-ink-3 mt-4 text-[11px]">
        Ranked by Mizaan&rsquo;s importance model.{" "}
        <Link href="/methodology" className="underline underline-offset-2">
          How we rank the news
        </Link>
      </p>
    </section>
  );
}

export function FiveThings({ data }: { data: FiveThingsData }) {
  if (!data.items.length) return null;
  return (
    <section aria-labelledby="five-things-heading" className="mb-10">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="five-things-heading" className="font-editorial text-ink text-[22px]">
          5 Things to Know Today
        </h2>
        <p className="text-ink-3 text-[11px]">
          {data.label} edition · <AstTime iso={data.editionAt} />
        </p>
      </div>
      <ol className="border-hairline divide-hairline divide-y rounded-[12px] border">
        {data.items.map((t, i) => (
          <li key={t.slug} className="flex items-baseline gap-3 px-4 py-2.5">
            <span className="tnum text-brand text-[13px] font-semibold">{i + 1}</span>
            <Link
              href={`/news/${t.slug}`}
              className="text-ink min-w-0 flex-1 text-[14px]"
            >
              {t.line}
            </Link>
            {t.chip ? (
              <span className="tnum text-ink-2 shrink-0 text-[12px]">
                {t.chip.value}
              </span>
            ) : null}
            <span className="text-ink-3 shrink-0 text-[10px] uppercase">
              {t.pool === "intl" ? "Global" : "GCC"}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
