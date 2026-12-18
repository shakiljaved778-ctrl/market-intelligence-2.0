import { adSlot } from "@/content/ad-slots";
import { flag } from "@/lib/flags";
import { ANONYMOUS, can, type Viewer } from "@/lib/monetise/entitlements";

/**
 * An ad position (master prompt §10.5). Renders only with
 * NEXT_PUBLIC_FLAG_M2_WS7 and NEXT_PUBLIC_ADS_MODE="placeholder" (staging):
 * a box of the slot's fixed size labelled "Advertisement", so layout and
 * shift can be checked. Never shown to a plan without ads. No ad network.
 */
export function AdSlot({ id, viewer = ANONYMOUS }: { id: string; viewer?: Viewer }) {
  const slot = adSlot(id);
  if (!slot || !flag("m2Ws7") || process.env.NEXT_PUBLIC_ADS_MODE !== "placeholder")
    return null;
  if (can(viewer, "ads.hidden")) return null;
  return (
    <aside
      aria-label="Advertisement"
      data-ad-slot={slot.id}
      className="my-6 flex flex-col items-center"
    >
      <span className="t-micro text-ink-3 mb-1 self-start">Advertisement</span>
      <div
        className="border-hairline bg-surface-2 text-ink-3 flex w-full items-center justify-center rounded-[6px] border border-dashed text-[12px]"
        style={{ maxWidth: slot.width || undefined, height: slot.height }}
      >
        Ad space · {slot.id}
      </div>
    </aside>
  );
}
