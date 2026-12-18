/**
 * Label classifier (Mizaan 2.0, master prompt 5.3; audit #5). PURE.
 *
 * A rule table: each label lists the words its headline or summary must carry
 * and the words that rule it out. A story keeps a label only when its rule
 * holds; an SEC enforcement action that the topic rules called "earnings"
 * becomes Regulation, a troop withdrawal is not Fiscal policy, and a banking
 * regulator's notice is not a Big mover. With no confident rule, no label.
 */
export type M2Label =
  | "earnings"
  | "deal"
  | "mover"
  | "policy"
  | "fiscal"
  | "monetary"
  | "regulation"
  | "ipo"
  | "filing"
  | "gulf"
  | "global";

export const M2_LABEL_TEXT: Record<M2Label, string> = {
  earnings: "Earnings",
  deal: "Deal",
  mover: "Big mover",
  policy: "Policy",
  fiscal: "Fiscal policy",
  monetary: "Monetary policy",
  regulation: "Regulation",
  ipo: "IPO",
  filing: "Filing",
  gulf: "Gulf impact",
  global: "Global lens",
};

interface Rule {
  requires: RegExp;
  forbids?: RegExp;
}

const ENFORCEMENT =
  /\b(charge[sd]?|charging|enforcement|fraud\w*|lawsuits?|sued|sues|indict\w*|settle[sd]?|settlement|penalt\w*|fine[sd]|insider trading|ponzi|scheme|verdict|convicted|sentenced)\b/i;

export const LABEL_RULES: Record<M2Label, Rule> = {
  earnings: {
    requires:
      /\b(earnings|results|revenue|profit|net income|eps|quarter(ly)?|q[1-4]|guidance|beats?|misses|sales)\b/i,
    forbids: ENFORCEMENT,
  },
  deal: {
    requires:
      /\b(acquir\w*|acquisition|merger|merge[sd]?|takeover|buyout|buys?|bought|stake|bid|deal|raises?|funding|round)\b/i,
    forbids: ENFORCEMENT,
  },
  mover: {
    // A move is about a share: the headline must speak of the price.
    requires:
      /\b(shares?|stocks?|surg\w*|soar\w*|jump\w*|plung\w*|tumbl\w*|slump\w*|ralli\w*|rall(y|ies)|slid(e|es)?|drops?|falls?|gains?|record high|52-week)\b/i,
    forbids: /\b(directions?|circular|notification|section \d+\w*|act,? \d{4})\b/i,
  },
  policy: {
    requires: /\b(policy|policies|regulation|rule|framework|strategy|plan)\b/i,
  },
  fiscal: {
    requires:
      /\b(budget|deficit|tax(es|ation)?|spending|appropriations?|debt ceiling|treasury|tariffs?|stimulus|fiscal|shutdown|bonds? auction|borrowing)\b/i,
    forbids:
      /\b(troops?|military|war|army|navy|nato|missiles?|ceasefire|soldiers?|deploy\w*)\b/i,
  },
  monetary: {
    requires:
      /\b(rates?|fomc|fed|federal reserve|central bank|ecb|boe|boj|rbi|qcb|sama|monetary|inflation target|basis points|bps|repo)\b/i,
  },
  regulation: {
    requires:
      /\b(sec|cftc|finra|doj|regulator\w*|regulat\w*|charge[sd]?|enforcement|fine[sd]|penalt\w*|probe|investigation|lawsuit|settle\w*|sanction\w*|licen[cs]e|compliance)\b/i,
  },
  ipo: {
    requires:
      /\b(ipo|initial public offering|listing|lists|debut\w*|s-1|f-1|424b4|prices (its )?offering|goes public)\b/i,
  },
  filing: { requires: /\b(8-k|10-k|10-q|s-1|f-1|424b4|filing|files|filed)\b/i },
  gulf: {
    requires:
      /\b(gulf|gcc|qatar\w*|saudi|uae|emirat\w*|abu dhabi|dubai|kuwait\w*|bahrain\w*|oman\w*|riyadh|doha|aramco|qnb|adnoc|opec\+?|riyal|dirham|oil|crude|brent|lng|natural gas|sovereign wealth|dollar peg)\b/i,
  },
  global: { requires: /./ },
};

/** True when the label's rule holds for the text. */
export function labelHolds(label: M2Label, text: string): boolean {
  const r = LABEL_RULES[label];
  return r.requires.test(text) && !(r.forbids?.test(text) ?? false);
}

/**
 * The Mizaan Edge lens label shown to readers (audit #16, 8.2): "Gulf impact"
 * only when the piece's title or takeaways name a GCC entity, instrument or
 * policy (or the oil and gas prices the Gulf lives on); otherwise "Global lens".
 */
export function edgeLensLabel(a: {
  lens: "gulf" | "global";
  title: string;
  takeaways?: readonly string[];
}): string {
  if (a.lens !== "gulf") return M2_LABEL_TEXT.global;
  return labelHolds("gulf", [a.title, ...(a.takeaways ?? [])].join(" "))
    ? M2_LABEL_TEXT.gulf
    : M2_LABEL_TEXT.global;
}
