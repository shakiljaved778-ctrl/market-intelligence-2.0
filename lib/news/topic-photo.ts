import { isGccRegion, type Region } from "@/lib/curation/region";
import { isFinancialSection } from "@/lib/curation/section";
import { flag } from "@/lib/flags";
import type { FillerPhoto } from "@/lib/news/filler";
import type { ImageKind } from "@/lib/news/image-resolver";

/**
 * Topic-matched stock photos (owner request, 2026-12-15: "where are the stock
 * images" — international finance stories showed only the drawn section
 * cover).
 *
 * The 7.1 image resolver removed photos from finance stories outside the Gulf,
 * because they came from generic searches ("stock market trading", "business
 * finance city") and showed trading screens or anonymous skylines. That rule
 * stands: no generic photo comes back. Instead, a story whose headline names a
 * concrete subject gets a photo OF that subject: an oil story gets a refinery or
 * tanker, a dollar story banknotes, a Bank of Japan story Tokyo. With no
 * subject the story keeps its chart or drawn cover.
 *
 * Deterministic keyword rules, no model (§9 spirit). The cluster job fills
 * one pool per topic from Pexels (cached, weekly); pages only read the pools
 * from Postgres (`photo_sets`), never the vendor (§17).
 */

export interface PhotoTopic {
  /** Pool id, stored as `filler:topic-<id>`. */
  id: string;
  /** Shown in the alt text: "Illustrative photo (oil): …". */
  label: string;
  /** Any match in the headline selects the topic. */
  patterns: RegExp[];
  /** Pexels searches, in order, to fill the pool. */
  queries: string[];
}

/**
 * ORDER MATTERS: the first matching rule wins. Specific subjects (commodities,
 * central banks, currencies…) come before places, and places come before the
 * generic "stocks" rule, so "Japanese stocks fall" gets Tokyo, not Wall Street.
 */
export const PHOTO_TOPICS: readonly PhotoTopic[] = [
  {
    id: "crypto",
    label: "crypto",
    patterns: [/\b(bitcoin|crypto\w*|ether(eum)?|stablecoins?|blockchain|btc)\b/i],
    queries: ["bitcoin coin", "cryptocurrency coins"],
  },
  {
    id: "oil",
    label: "oil",
    patterns: [/\b(oil|crude|brent|wti|opec\+?|petroleum|refiner(y|ies)|barrels?)\b/i],
    queries: ["oil refinery", "oil tanker ship", "oil pump jack"],
  },
  {
    id: "gas",
    label: "natural gas",
    patterns: [/\b(lng|natural gas|gas prices?)\b/i],
    queries: ["lng tanker ship", "natural gas pipeline"],
  },
  {
    id: "gold",
    label: "gold",
    patterns: [/\b(gold|bullion|silver|precious metals?)\b/i],
    queries: ["gold bars", "gold bullion"],
  },
  {
    id: "metals",
    label: "metals",
    patterns: [/\b(copper|alumini?um|iron ore|steel|nickel|lithium)\b/i],
    queries: ["copper metal industry", "steel factory"],
  },
  {
    id: "fed",
    label: "US Federal Reserve",
    patterns: [/\b(fed|federal reserve|fomc|powell)\b/i],
    queries: ["federal reserve building washington", "washington dc capitol"],
  },
  {
    id: "ecb",
    label: "European Central Bank",
    patterns: [/\b(ecb|european central bank|lagarde)\b/i],
    queries: ["frankfurt skyline", "european central bank frankfurt"],
  },
  {
    id: "boe",
    label: "Bank of England",
    patterns: [/\b(bank of england|boe)\b/i],
    queries: ["bank of england london", "london city skyline"],
  },
  {
    id: "boj",
    label: "Bank of Japan",
    patterns: [/\b(bank of japan|boj)\b/i],
    queries: ["tokyo skyline", "tokyo city night"],
  },
  {
    id: "rates",
    label: "central banks",
    patterns: [
      /\b(central banks?|interest rates?|rate (cuts?|hikes?|decisions?)|monetary policy)\b/i,
    ],
    queries: ["central bank building", "bank building columns"],
  },
  {
    id: "inflation",
    label: "consumer prices",
    patterns: [/\b(inflation|cpi|consumer prices?)\b/i],
    queries: ["supermarket shopping cart", "grocery store aisle"],
  },
  {
    id: "fx",
    label: "currencies",
    patterns: [
      /\b(dollar|euro|yen|yuan|renminbi|sterling|rupee|currenc(y|ies)|forex|exchange rates?|greenback)\b/i,
    ],
    queries: ["us dollar banknotes", "currency banknotes", "foreign currency money"],
  },
  {
    id: "bonds",
    label: "bonds",
    patterns: [/\b(bonds?|treasur(y|ies)|yields?|gilts?)\b/i],
    queries: ["us treasury building", "washington dc capitol"],
  },
  {
    id: "ipo",
    label: "IPO",
    patterns: [
      /\b(ipos?|initial public offerings?|listings?|debuts?|goes public|flotation)\b/i,
    ],
    queries: ["new york stock exchange", "stock exchange building"],
  },
  {
    id: "trade",
    label: "trade",
    patterns: [
      /\b(tariffs?|exports?|imports?|shipping|freight|supply chains?|trade (war|deal|talks|deficit|surplus|tensions))\b/i,
    ],
    queries: ["container ship port", "shipping containers port"],
  },
  {
    id: "housing",
    label: "housing",
    patterns: [
      /\b(housing|home (sales|prices)|mortgages?|homebuilders?|real estate)\b/i,
    ],
    queries: ["residential houses suburb", "apartment buildings"],
  },
  {
    id: "chips",
    label: "semiconductors",
    patterns: [/\b(nvidia|chips?|chipmakers?|semiconductors?|tsmc|AI)\b/i],
    queries: ["semiconductor chip", "data center servers"],
  },
  {
    id: "autos",
    label: "autos",
    patterns: [
      /\b(tesla|carmakers?|automakers?|electric vehicles?|evs?|auto sales)\b/i,
    ],
    queries: ["electric car charging", "car factory assembly line"],
  },
  {
    id: "airlines",
    label: "aviation",
    patterns: [/\b(airlines?|aviation|boeing|airbus)\b/i],
    queries: ["airplane airport runway", "passenger jet airport"],
  },
  {
    id: "banks",
    label: "banks",
    patterns: [
      /\b(banks?|banking|lenders?|jpmorgan|goldman|hsbc|citigroup|barclays|ubs)\b/i,
    ],
    queries: ["bank building facade", "bank architecture columns"],
  },
  // Places (international). Gulf places are handled by the existing covers.
  {
    id: "hongkong",
    label: "Hong Kong",
    patterns: [/\b(hong kong|hang seng|hkex)\b/i],
    queries: ["hong kong skyline", "victoria harbour hong kong"],
  },
  {
    id: "japan",
    label: "Japan",
    patterns: [/\b(japan\w*|tokyo|nikkei|topix)\b/i],
    queries: ["tokyo skyline", "tokyo city night"],
  },
  {
    id: "china",
    label: "China",
    patterns: [/\b(china|chinese|beijing|shanghai|shenzhen)\b/i],
    queries: ["shanghai skyline", "shanghai pudong"],
  },
  {
    id: "korea",
    label: "South Korea",
    patterns: [/\b(korea\w*|seoul|kospi)\b/i],
    queries: ["seoul skyline", "seoul city night"],
  },
  {
    id: "india",
    label: "India",
    patterns: [/\b(india\w*|mumbai|sensex|nifty|rbi)\b/i],
    queries: ["mumbai skyline", "mumbai city"],
  },
  {
    id: "singapore",
    label: "Singapore",
    patterns: [/\b(singapore\w*|sgx)\b/i],
    queries: ["singapore marina bay", "singapore skyline"],
  },
  {
    id: "australia",
    label: "Australia",
    patterns: [/\b(australia\w*|sydney|asx)\b/i],
    queries: ["sydney skyline", "sydney harbour"],
  },
  {
    id: "uk",
    label: "United Kingdom",
    patterns: [/\b(uk|u\.k\.|britain|british|london|ftse|england)\b/i],
    queries: ["london city skyline", "london canary wharf"],
  },
  {
    id: "europe",
    label: "Europe",
    patterns: [
      /\b(europe\w*|euro ?zone|euro area|germany|german|frankfurt|dax|france|french|paris|cac|stoxx|eu)\b/i,
    ],
    queries: ["frankfurt skyline", "paris la defense"],
  },
  {
    id: "canada",
    label: "Canada",
    patterns: [/\b(canad\w*|toronto|tsx)\b/i],
    queries: ["toronto skyline", "toronto financial district"],
  },
  {
    id: "brazil",
    label: "Brazil",
    patterns: [/\b(brazil\w*|sao paulo|são paulo|bovespa)\b/i],
    queries: ["sao paulo skyline", "sao paulo city"],
  },
  // US-implicit: a story about "stocks" with no other place is a Wall Street story.
  {
    id: "wallstreet",
    label: "Wall Street",
    patterns: [
      /\b(wall street|nasdaq|dow|nyse|stocks?|shares|equit(y|ies)|stock markets?)\b/i,
      /s&p/i,
    ],
    queries: ["wall street new york", "new york stock exchange"],
  },
  {
    id: "us",
    label: "United States",
    patterns: [
      /(^|[^A-Za-z])(U\.S\.|US|USA)([^A-Za-z]|$)/,
      /\b(united states|america|american|washington|new york)\b/i,
    ],
    queries: ["new york city skyline", "manhattan skyline"],
  },
];

/**
 * Front page enhancement 6.5 (m3Desks): more subject pools, checked before the
 * topics above — data centres, AI, Islamic finance, funds, shipping and
 * commercial property. Banks, aviation, chips and housing already exist.
 */
export const M3_PHOTO_TOPICS: readonly PhotoTopic[] = [
  {
    id: "datacentres",
    label: "data centres",
    patterns: [/\b(data cent(er|re)s?|hyperscal\w+|server farms?|ai power demand)\b/i],
    queries: ["data center servers", "server room racks"],
  },
  {
    id: "ai",
    label: "artificial intelligence",
    patterns: [
      /\b(openai|anthropic|chatgpt|generative ai|genai|artificial intelligence|ai (models?|start-?ups?|labs?|chatbots?))\b/i,
    ],
    queries: ["computer chip close up", "circuit board macro"],
  },
  {
    id: "islamicfinance",
    label: "Islamic finance",
    patterns: [
      /\b(sukuk|islamic (finance|banks?|banking)|sharia\w*|shariah|takaful)\b/i,
    ],
    queries: ["islamic geometric pattern", "islamic architecture pattern"],
  },
  {
    id: "funds",
    label: "funds",
    patterns: [
      /\b(etfs?|exchange-traded funds?|mutual funds?|asset managers?|fund managers?|hedge funds?|blackrock|vanguard)\b/i,
      // Private-equity and venture fund raises (owner, 18 Dec 2026: the lead
      // "J.F. Lehman & Company Raises $4 Billion for Oversubscribed Fund VII"
      // had no matching photo).
      /\b(private equity|buyout (firm|fund)s?|venture (capital )?funds?|oversubscribed fund|(fund|vehicle) [ivx]{1,4}|(raises?|raised|closes?|closed)\b.{0,40}\$[\d.,]+ ?(billion|bn|million|m)\b.{0,40}\bfund)\b/i,
    ],
    queries: ["new york financial district street", "financial district skyscrapers"],
  },
  {
    id: "shipping",
    label: "shipping",
    patterns: [
      /\b(shipping|freight|ports?|vessels?|maersk|container ships?|tankers?)\b/i,
    ],
    queries: ["container ship port", "cargo ship at sea"],
  },
  {
    id: "property",
    label: "commercial property",
    patterns: [
      /\b(commercial property|office (market|space|towers?)|reits?|property developers?)\b/i,
    ],
    queries: ["office buildings city", "modern office tower"],
  },
];

/** The topics in force: the m3Desks pools first when that setting is on. */
export function activePhotoTopics(): readonly PhotoTopic[] {
  return flag("m3Desks") ? [...M3_PHOTO_TOPICS, ...PHOTO_TOPICS] : PHOTO_TOPICS;
}

export const topicPoolKey = (id: string) => `topic-${id}`;

/** Photos kept per topic pool (one Pexels search returns up to 15). */
export const TOPIC_POOL_SIZE = 15;

/** Topic pools the cluster job may fill in one run (keeps Pexels calls low). */
export const TOPIC_POOLS_PER_RUN = 10;

/** PURE: the first topic the headline names, or null. */
export function photoTopicFor(headline: string): PhotoTopic | null {
  for (const t of activePhotoTopics()) {
    if (t.patterns.some((re) => re.test(headline))) return t;
  }
  return null;
}

/** Pool id → its Pexels searches, for the cluster job. */
export function topicPoolQueries(): Record<string, string[]> {
  return Object.fromEntries(
    activePhotoTopics().map((t) => [topicPoolKey(t.id), t.queries]),
  );
}

interface TopicPhotoable {
  title: string;
  sourceTitle?: string;
  section: string;
  region: Region;
  imageUrl: string | null;
  imageCredit: { credit: string; creditUrl: string } | null;
  imageKind?: ImageKind;
  imageAlt?: string;
}

/**
 * PURE: should this story get a topic photo? A finance story outside the Gulf
 * that has no photo of its own, or only a generic stored one (`kind: "stock"`,
 * kept since 2026-12-16 instead of drawn art), and no chart (a chart is about
 * the story itself, so it stays).
 */
export function wantsTopicPhoto(item: TopicPhotoable): boolean {
  // Front page enhancement 6.5: Tech & AI stories get subject photos too.
  const tech = item.section === "technology" && flag("m3Desks");
  if (!isFinancialSection(item.section) && !tech) return false;
  if (isGccRegion(item.region)) return false;
  if (item.imageKind === "chart") return false;
  return item.imageKind === "art" || item.imageKind === "stock" || !item.imageUrl;
}

/**
 * PURE: give each eligible story a photo from its topic's pool, in list order
 * (most important first), cycling through the pool and skipping any photo
 * already on another story in the list, so the top of the page never repeats a
 * photo. Stories with no topic, or whose pool is empty, are unchanged.
 */
export function assignTopicPhotos<T extends TopicPhotoable>(
  items: T[],
  pools: ReadonlyMap<string, FillerPhoto[]>,
): T[] {
  const used = new Set(items.map((i) => i.imageUrl).filter((u): u is string => !!u));
  const next = new Map<string, number>();
  return items.map((item) => {
    if (!wantsTopicPhoto(item)) return item;
    const topic = photoTopicFor(item.sourceTitle ?? item.title);
    if (!topic) return item;
    const photos = pools.get(topicPoolKey(topic.id));
    if (!photos || photos.length === 0) return item;
    let i = next.get(topic.id) ?? 0;
    let photo: FillerPhoto | undefined;
    // Prefer a photo not yet on the page; once the pool is exhausted, cycle.
    for (let k = 0; k < photos.length; k += 1) {
      const p = photos[(i + k) % photos.length]!;
      if (!used.has(p.url)) {
        photo = p;
        i = i + k;
        break;
      }
    }
    photo ??= photos[i % photos.length]!;
    next.set(topic.id, i + 1);
    used.add(photo.url);
    return {
      ...item,
      imageUrl: photo.url,
      imageCredit: { credit: photo.credit, creditUrl: photo.creditUrl },
      imageKind: "photo" as const,
      imageAlt: `Illustrative photo (${topic.label}): ${item.title}`,
    };
  });
}

/**
 * Front page enhancement 6.5 (m3Desks): no generic photo on a finance story.
 * A stored generic photo (`kind: "stock"`, from broad searches that return
 * office meetings, handshakes and trading screens) that no topic replaced is
 * dropped for the drawn section cover, and a photo already used by a
 * higher-ranked story is not repeated. "No image is better than a wrong
 * image." PURE; list order is rank order.
 */
export function dropGenericPhotos<T extends TopicPhotoable>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.map((item) => {
    const url = item.imageUrl;
    const generic =
      item.imageKind === "stock" &&
      (isFinancialSection(item.section) || item.section === "technology") &&
      !isGccRegion(item.region);
    const repeat = !!url && seen.has(url) && item.imageKind !== "chart";
    if (url) seen.add(url);
    if (!generic && !repeat) return item;
    return {
      ...item,
      imageUrl: null,
      imageCredit: null,
      imageKind: "art" as const,
      imageAlt: undefined,
    };
  });
}

/**
 * Front page enhancement 6.5: the lead photo at least 1600px wide. Pexels
 * serves any size from the same photo by query string; other hosts are left
 * as they are. PURE.
 */
export function leadPhotoUrl(url: string | null): string | null {
  if (!url) return url;
  try {
    const u = new URL(url);
    if (u.hostname !== "images.pexels.com") return url;
    u.searchParams.set("auto", "compress");
    u.searchParams.set("cs", "tinysrgb");
    u.searchParams.set("fit", "crop");
    u.searchParams.set("w", "1920");
    u.searchParams.set("h", "1080");
    return u.toString();
  } catch {
    return url;
  }
}
