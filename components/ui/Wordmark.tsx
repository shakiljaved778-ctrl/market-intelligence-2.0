import { flag } from "@/lib/flags";
import { BrandMark } from "./BrandMark";

/**
 * Mizaan wordmark: the capital-M mark + "MIZAAN" in the editorial serif with
 * wide tracking, and "Intelligence" in Inter small-caps (--ink-3). The ◆ in the
 * mark is the only saffron here; the type is monochrome chrome.
 */
export function Wordmark({
  size,
  showTagline = true,
  className,
}: {
  size?: number;
  showTagline?: boolean;
  className?: string;
}) {
  // Front page enhancement 4.2 (m3Brand): the default (header/footer) wordmark
  // grows to a readable size — mark 28/34px, MIZAAN 22/27px bold, Intelligence
  // 12/14px semibold in --ink-2 — phone/desktop. Font and colours unchanged.
  // A caller that passes its own size keeps the old wordmark.
  if (flag("m3Brand") && size === undefined && showTagline) {
    // Phone letter-spacing is tighter so the larger wordmark fits beside the
    // currency and theme controls at 360px (the same right edge as before).
    return (
      <span className={`inline-flex items-center gap-2 sm:gap-2.5 ${className ?? ""}`}>
        <BrandMark
          size={28}
          className="text-ink h-[28px] w-[28px] sm:h-[34px] sm:w-[34px]"
        />
        <span className="flex flex-col leading-none">
          <span
            className="text-ink font-serif text-[22px] leading-none font-bold tracking-[0.02em] sm:text-[27px] sm:tracking-[0.12em]"
            style={{ fontVariantCaps: "normal" }}
          >
            MIZAAN
          </span>{" "}
          <span
            className="text-ink-2 mt-[3px] text-[12px] leading-none font-semibold tracking-[0.08em] sm:mt-1 sm:text-[14px] sm:tracking-[0.2em]"
            style={{ fontVariant: "small-caps" }}
          >
            Intelligence
          </span>
        </span>
      </span>
    );
  }
  const markSize = size ?? 24;
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <BrandMark size={markSize} className="text-ink" />
      <span className="flex flex-col leading-none">
        <span
          className="text-ink font-serif text-[19px] leading-none font-semibold tracking-[0.14em]"
          style={{ fontVariantCaps: "normal" }}
        >
          MIZAAN
        </span>
        {/* A plain space keeps "MIZAAN Intelligence" one phrase for screen
            readers (label-in-name); invisible inside the flex column. */}
        {showTagline ? " " : null}
        {showTagline ? (
          <span
            className="text-ink-3 mt-[3px] text-[10px] leading-none tracking-[0.22em]"
            style={{ fontVariant: "small-caps" }}
          >
            Intelligence
          </span>
        ) : null}
      </span>
    </span>
  );
}
