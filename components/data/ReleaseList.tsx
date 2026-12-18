import type { Release, StoredReleases } from "@/lib/providers/release-calendar";

const DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Qatar",
});
const time = (tz: string) =>
  new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: tz,
  });
const NY = time("America/New_York");
const FRA = time("Europe/Berlin");
const DOHA = time("Asia/Qatar");
const dohaDay = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Qatar" }).format(new Date(iso));

/** "08:30 New York · 16:30 Doha" — the agency's own time, then Doha's. */
function when(r: Release): string {
  const d = new Date(r.at);
  const home =
    r.agency === "ECB" ? `${FRA.format(d)} Frankfurt` : `${NY.format(d)} New York`;
  return `${home} · ${DOHA.format(d)} Doha`;
}

/**
 * Mizaan 2.0 (§8.5): official release and rate-decision dates for the next
 * `days`, grouped by Doha date, each with its agency and a link to the
 * agency's own schedule. Dates only: values are not shown here.
 */
export function ReleaseList({
  stored,
  days = 7,
  now = Date.now(),
  limit,
}: {
  stored: StoredReleases | null;
  days?: number;
  now?: number;
  limit?: number;
}) {
  const until = now + days * 86_400_000;
  const list = (stored?.releases ?? [])
    .filter((r) => {
      const t = Date.parse(r.at);
      return t >= now - 3_600_000 && t <= until;
    })
    .slice(0, limit);
  if (list.length === 0)
    return (
      <p className="text-ink-3 text-[13px]">
        {stored
          ? `No scheduled US or euro-area releases in the next ${days} days.`
          : "Official release dates coming soon."}
      </p>
    );
  const byDay = new Map<string, Release[]>();
  for (const r of list)
    byDay.set(dohaDay(r.at), [...(byDay.get(dohaDay(r.at)) ?? []), r]);
  return (
    <ol className="space-y-4">
      {[...byDay.entries()].map(([day, rs]) => (
        <li key={day}>
          <h3 className="t-micro text-ink-3 mb-1">
            <time dateTime={day}>{DAY.format(new Date(rs[0]!.at))}</time>
          </h3>
          <ul className="border-hairline bg-surface rounded-[8px] border px-4">
            {rs.map((r) => (
              <li
                key={`${r.agency}-${r.at}-${r.title}`}
                className="border-hairline border-b py-2.5 last:border-0"
              >
                <span className="t-micro text-ink-3 mr-2">
                  {r.kind === "policy" ? "Rate decision" : r.agency}
                </span>
                <a
                  href={r.source}
                  className="text-ink hover:text-brand text-[13px] font-medium"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {r.title}
                </a>
                <span className="tnum text-ink-3 block text-[11px]">
                  {when(r)}
                  {r.kind === "policy" ? ` · ${r.agency}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
