/**
 * READ-ONLY probe for Mizaan 2.0 §8.5: fetches each official release
 * calendar once and prints its status, type and a short excerpt, so the
 * parsers can be written against the real formats. Writes nothing.
 */
import { RELEASE_SOURCES, fetchOfficialText } from "@/lib/providers/release-calendar";

async function main(): Promise<void> {
  for (const [id, url] of Object.entries(RELEASE_SOURCES)) {
    const r = await fetchOfficialText(url);
    console.log(`== ${id} ${url}`);
    if (!r) {
      console.log("   failed");
      continue;
    }
    console.log(`   HTTP ${r.status} · ${r.type} · ${r.text.length} chars`);
    if (id === "bls") {
      const ev = r.text.split("BEGIN:VEVENT").slice(1, 4);
      for (const e of ev)
        console.log(
          "   ---\n" +
            e
              .trim()
              .split("\n")
              .slice(0, 8)
              .map((l) => "   " + l.trim())
              .join("\n"),
        );
    } else {
      const text = r.text
        .replace(/<script[\s\S]*?<\/script>/g, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ");
      const i = Math.max(0, text.search(/2026|2027/));
      console.log("   " + text.slice(i, i + 700));
    }
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
