/**
 * Contradiction check (Mizaan 2.0, master prompt 6.3). PURE.
 *
 * Before a banner, reaction chip or headline shows a market move next to a
 * story, the story's direction words are compared with the instrument's latest
 * stored move. "Oil prices decline for 5th consecutive day" beside "Brent
 * +6.5%" is a conflict: the figure is held back and logged for review rather
 * than shown as if it confirmed the story.
 */

export type Direction = "up" | "down";

const UP =
  /\b(rise[sn]?|rising|rose|gain(s|ed|ing)?|climb(s|ed|ing)?|surg(e|es|ed|ing)|jump(s|ed|ing)?|rall(y|ies|ied|ying)|soar(s|ed|ing)?|advanc(e|es|ed|ing)|rebound(s|ed|ing)?|higher|record high|spike[sd]?)\b/i;
const DOWN =
  /\b(fall(s|ing)?|fell|declin(e|es|ed|ing)|drop(s|ped|ping)?|slid(e|es|ing)?|slump(s|ed|ing)?|plung(e|es|ed|ing)|tumbl(e|es|ed|ing)|sink(s|ing)?|sank|los(e|es|ing)|lost|retreat(s|ed|ing)?|eas(e|es|ed|ing)|lower|slip(s|ped|ping)?|dip(s|ped|ping)?|weak(en|ens|ened|er))\b/i;

/** The direction a headline states, or null when it states none or both. */
export function directionOf(text: string): Direction | null {
  const up = UP.test(text);
  const down = DOWN.test(text);
  if (up === down) return null;
  return up ? "up" : "down";
}

/** True when the text's direction disagrees with the sign of the move. */
export function contradicts(
  text: string,
  changePct: number | null | undefined,
): boolean {
  if (changePct == null || !Number.isFinite(changePct) || changePct === 0) return false;
  const dir = directionOf(text);
  if (!dir) return false;
  return (dir === "up" && changePct < 0) || (dir === "down" && changePct > 0);
}

/**
 * Which stories speak about an instrument. Keyed by the Markets Now key or
 * symbol used in the banner and reaction chips; matched on the headline.
 */
const SUBJECT: Record<string, RegExp> = {
  brent: /\b(oil|crude|brent)\b/i,
  wti: /\b(oil|crude|wti)\b/i,
  gold: /\bgold\b/i,
  spx: /\b(stocks?|equities|s&p|wall street|dow)\b/i,
  ndx: /\b(nasdaq|tech stocks?)\b/i,
  btc: /\b(bitcoin|crypto)\b/i,
};

/** The subject key for a Markets Now key or banner label, if one is known. */
export function subjectKey(keyOrLabel: string): string | null {
  const k = keyOrLabel.toLowerCase();
  if (k.includes("brent")) return "brent";
  if (k.includes("wti")) return "wti";
  if (k.includes("gold") || k === "gld") return "gold";
  if (k.includes("nasdaq") || k === "qqq" || k === "ndx") return "ndx";
  if (k.includes("s&p") || k === "spy" || k === "spx" || k.includes("dow"))
    return "spx";
  if (k.includes("bitcoin") || k === "btc") return "btc";
  return null;
}

/** True when the headline is about the instrument (by subject words). */
export function speaksAbout(headline: string, keyOrLabel: string): boolean {
  const s = subjectKey(keyOrLabel);
  return s ? SUBJECT[s]!.test(headline) : false;
}

/**
 * The first headline (if any) that speaks about the instrument and states the
 * opposite direction to its move.
 */
export function conflictingHeadline(
  headlines: readonly string[],
  keyOrLabel: string,
  changePct: number | null | undefined,
): string | null {
  for (const h of headlines) {
    if (speaksAbout(h, keyOrLabel) && contradicts(h, changePct)) return h;
  }
  return null;
}
