/**
 * READ-ONLY probe for Mizaan 2.0 §8.5: fetches the four official release
 * calendars through lib/providers/release-calendar.ts, parses them and prints
 * the next 14 days. Writes nothing (the refresh's KV write is skipped).
 */
import {
  RELEASE_SOURCES,
  fetchOfficialText,
  parseBea,
  parseBlsIcs,
  parseEcb,
  parseFomc,
  upcomingReleases,
  type Release,
} from "@/lib/providers/release-calendar";

async function main(): Promise<void> {
  const now = new Date();
  const parsers: [keyof typeof RELEASE_SOURCES, (t: string) => Release[]][] = [
    ["bls", parseBlsIcs],
    ["fomc", parseFomc],
    ["ecb", parseEcb],
    ["bea", (t) => parseBea(t, now)],
  ];
  const all: Release[] = [];
  for (const [id, parse] of parsers) {
    const r = await fetchOfficialText(RELEASE_SOURCES[id]);
    const got = r && r.status === 200 ? parse(r.text) : [];
    const next = upcomingReleases(got, now);
    console.log(
      `${id}: HTTP ${r?.status ?? "failed"} · ${got.length} parsed · ${next.length} in the next 90 days`,
    );
    all.push(...next);
  }
  console.log("\nNext 14 days:");
  for (const r of upcomingReleases(all, now, 14))
    console.log(`  ${r.at.slice(0, 16)}Z  ${r.agency.padEnd(15)} ${r.title}`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
