export const WIRE_STORY_SCHEMA = "coinfox_wire_story_v1";
export const WIRE_EMBED_SCHEMA = "coinfox_wire_embed_v1";
export const FUTURES_ROOTS = ["ES", "NQ", "RTY"] as const;
export const contractMonthPattern = /^20\d{2}-(03|06|09|12)$/;
export type FuturesRoot = (typeof FUTURES_ROOTS)[number];

export type FuturesCall = {
  kind: "call";
  instrument: FuturesRoot;
  contract_month: string;
  direction: "higher" | "lower" | "range";
  thesis: string;
  invalidation: string;
  review_at: string;
};

export type FuturesReview = {
  kind: "review";
  call_slug: string;
  verdict: "supported" | "invalidated" | "unresolved";
  note: string;
  call_seen_live_at: string | null;
  evidence_at: string | null;
};

export type FuturesCatalyst = {
  id: string;
  title: string;
  scheduled_at: string;
  source_index: number;
  status: "scheduled" | "cancelled";
};

export type WireSource = { label: string; url: string };
export type WireStatus = "draft" | "published";
export type WireStory = {
  schema: typeof WIRE_STORY_SCHEMA;
  status: WireStatus;
  example: boolean;
  slug: string;
  headline: string;
  deck: string;
  body: string[];
  published_at: string;
  tags: string[];
  tickers: string[];
  sources: WireSource[];
  market_view?: FuturesCall | FuturesReview;
  catalysts?: FuturesCatalyst[];
};
export type PublishedWireStory = Omit<WireStory, "example">;

const STORY_KEYS = new Set([
  "schema", "status", "example", "slug", "headline", "deck", "body",
  "published_at", "tags", "tickers", "sources", "market_view", "catalysts",
]);
const SOURCE_KEYS = new Set(["label", "url"]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PUBLISHED_FILE = /^(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/;
const DRAFT_FILE = /^(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.draft\.json$/;
const AFFILIATE_PARAMS = new Set([
  "aff", "aff_id", "affiliate", "affiliate_id", "ref", "referral", "referrer",
  "irclickid", "clickid", "click_id", "partner", "partner_id", "coupon",
]);
const AFFILIATE_HOSTS = new Set([
  "amzn.to", "shareasale.com", "www.shareasale.com", "click.linksynergy.com",
  "www.anrdoezrs.net", "www.dpbolvw.net", "www.jdoqocy.com", "www.kqzyfj.com",
  "www.tkqlhce.com", "go.skimresources.com", "go.redirectingat.com", "rstyle.me",
  "impact.com", "www.impact.com", "prf.hn", "www.awin1.com",
]);

const easternDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
});

function fail(message: string): never {
  throw new Error(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function plainText(value: unknown, min: number, max: number): string {
  if (typeof value !== "string" || value.length < min || value.length > max) fail("Wire text is missing or the wrong length");
  if (value !== value.trim() || /[\u0000-\u001f\u007f<>]/.test(value)) fail("Wire text must be plain");
  return value;
}

function isAffiliate(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  if (AFFILIATE_HOSTS.has(host)) return true;
  const path = url.pathname.toLowerCase();
  if (path.includes("/affiliate") || path.includes("/referral")) return true;
  for (const key of url.searchParams.keys()) {
    const name = key.toLowerCase();
    if (AFFILIATE_PARAMS.has(name)) return true;
    if (name === "tag" && (host === "amazon.com" || host.endsWith(".amazon.com") || host === "amzn.to")) return true;
  }
  return false;
}

function sourceUrl(value: unknown): string {
  if (typeof value !== "string" || value.length > 400) fail("Wire source URL is invalid");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    fail("Wire source URL is invalid");
  }
  const host = url.hostname.toLowerCase();
  const blockedHost = host === "localhost" || host.endsWith(".local") || host.endsWith(".localhost");
  const ip = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":");
  if (url.protocol !== "https:" || url.username || url.password || url.port || blockedHost || ip || isAffiliate(url)) {
    fail("Wire sources must be public https links without affiliate or referral parameters");
  }
  return url.toString();
}

function cleanSource(value: unknown): WireSource {
  if (!isRecord(value) || Object.keys(value).some((key) => !SOURCE_KEYS.has(key))) fail("Wire source has an unknown field");
  return { label: plainText(value.label, 2, 80), url: sourceUrl(value.url) };
}

function wireClock(value: unknown, field: string): string {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value)) || new Date(value).toISOString() !== value) {
    fail(`Wire ${field} must be an exact UTC timestamp`);
  }
  return value;
}

function onlyKeys(value: Record<string, unknown>, fields: string[]) {
  return Object.keys(value).length === fields.length && fields.every((field) => Object.hasOwn(value, field));
}

function cleanMarketView(value: unknown, publishedAt: string): FuturesCall | FuturesReview {
  if (!isRecord(value)) fail("Wire market view must be a call or review");
  if (value.kind === "call") {
    if (!onlyKeys(value, ["kind", "instrument", "contract_month", "direction", "thesis", "invalidation", "review_at"])) {
      fail("Wire call fields do not match the schema");
    }
    const instrument = FUTURES_ROOTS.find((root) => root === value.instrument);
    const { contract_month: month, direction } = value;
    if (!instrument || typeof month !== "string" || !contractMonthPattern.test(month)) fail("Wire call needs an ES, NQ or RTY quarterly contract");
    if (direction !== "higher" && direction !== "lower" && direction !== "range") fail("Wire call direction is invalid");
    const reviewAt = wireClock(value.review_at, "call review_at");
    if (reviewAt <= publishedAt) fail("Wire call review must be after the call");
    return {
      kind: "call", instrument, contract_month: month, direction, review_at: reviewAt,
      thesis: plainText(value.thesis, 20, 500),
      invalidation: plainText(value.invalidation, 10, 400),
    };
  }
  if (value.kind !== "review" || !onlyKeys(value, ["kind", "call_slug", "verdict", "note", "call_seen_live_at", "evidence_at"])) {
    fail("Wire review fields do not match the schema");
  }
  const { call_slug: callSlug, verdict } = value;
  if (typeof callSlug !== "string" || !SLUG.test(callSlug) || callSlug.length > 80) fail("Wire review needs an original call slug");
  if (verdict !== "supported" && verdict !== "invalidated" && verdict !== "unresolved") fail("Wire review verdict is invalid");
  const seen = value.call_seen_live_at === null ? null : wireClock(value.call_seen_live_at, "call_seen_live_at");
  const evidence = value.evidence_at === null ? null : wireClock(value.evidence_at, "evidence_at");
  if ((seen && seen > publishedAt) || (evidence && evidence > publishedAt)) fail("Wire review clocks cannot follow publication");
  if (verdict !== "unresolved" && (!seen || !evidence || evidence <= seen)) {
    fail("A resolved Wire review needs a public call observation before its outcome evidence");
  }
  return {
    kind: "review", call_slug: callSlug, verdict, note: plainText(value.note, 20, 700),
    call_seen_live_at: seen, evidence_at: evidence,
  };
}

function cleanCatalysts(value: unknown, sourceCount: number): FuturesCatalyst[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) fail("Wire catalysts need 1 to 8 events");
  const events = value.map((event: unknown): FuturesCatalyst => {
    if (!isRecord(event) || !onlyKeys(event, ["id", "title", "scheduled_at", "source_index", "status"])) {
      fail("Wire catalyst fields do not match the schema");
    }
    const { id, source_index: sourceIndex, status } = event;
    if (typeof id !== "string" || !SLUG.test(id) || id.length > 80) fail("Wire catalyst ID is invalid");
    if (typeof sourceIndex !== "number" || !Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= sourceCount) {
      fail("Wire catalyst must refer to a listed source");
    }
    if (status !== "scheduled" && status !== "cancelled") fail("Wire catalyst status is invalid");
    return { id, title: plainText(event.title, 4, 120), scheduled_at: wireClock(event.scheduled_at, "catalyst scheduled_at"), source_index: sourceIndex, status };
  });
  if (new Set(events.map((event) => event.id)).size !== events.length) fail("Wire catalyst IDs must be unique within a story");
  return events;
}

export function validateWireFile(filename: string, text: string, now = new Date()): WireStory {
  if (text.length > 48_000 || text.includes("\u0000")) fail(`Wire file is not a bounded story: ${filename}`);
  const publishedName = PUBLISHED_FILE.exec(filename);
  const draftName = DRAFT_FILE.exec(filename);
  if (!publishedName && !draftName) fail(`Wire filename must be YYYY-MM-DD-slug.json or YYYY-MM-DD-slug.draft.json: ${filename}`);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    fail(`Wire file is not JSON: ${filename}`);
  }
  if (!isRecord(value) || Object.keys(value).some((key) => !STORY_KEYS.has(key))) fail(`Wire story has an unknown field: ${filename}`);
  if (value.schema !== WIRE_STORY_SCHEMA) fail(`Wire story schema is not ${WIRE_STORY_SCHEMA}`);
  const status = value.status;
  if (status !== "published" && status !== "draft") fail("Wire status must be published or draft");
  if (Boolean(publishedName) !== (status === "published")) fail("Wire filename and status disagree");
  const example = value.example ?? false;
  if (typeof example !== "boolean" || (example && status !== "draft")) fail("Only a draft Wire story can be marked as an example");
  const slug = value.slug;
  const fileSlug = (publishedName ?? draftName)?.[2];
  const fileDate = (publishedName ?? draftName)?.[1];
  if (typeof slug !== "string" || !SLUG.test(slug) || slug.length > 80 || slug !== fileSlug) fail("Wire slug does not match its filename");
  const publishedAt = wireClock(value.published_at, "published_at");
  if (Date.parse(publishedAt) > now.getTime()) fail("Wire published_at cannot be in the future");
  if (easternDate.format(new Date(publishedAt)) !== fileDate) fail("Wire filename date must be the Eastern publication date");
  if (!Array.isArray(value.body) || value.body.length < 1 || value.body.length > 24) fail("Wire body must be 1 to 24 paragraphs");
  const body = value.body.map((paragraph) => plainText(paragraph, 20, 1500));
  if (body.join("").length > 12_000) fail("Wire body is too long");
  if (!Array.isArray(value.tags) || value.tags.length > 8 || !value.tags.every((tag) => typeof tag === "string" && SLUG.test(tag) && tag.length <= 32)) {
    fail("Wire tags must be short lowercase words");
  }
  if (!Array.isArray(value.tickers) || value.tickers.length > 8 || !value.tickers.every((ticker) => typeof ticker === "string" && /^[A-Z][A-Z0-9]{0,7}$/.test(ticker))) {
    fail("Wire tickers must be uppercase symbols");
  }
  if (new Set(value.tags).size !== value.tags.length || new Set(value.tickers).size !== value.tickers.length) fail("Wire tags and tickers must be unique");
  if (!Array.isArray(value.sources) || value.sources.length < 1 || value.sources.length > 6) fail("Wire story needs 1 to 6 sources");
  const sources = value.sources.map(cleanSource);
  if (new Set(sources.map((source) => source.url)).size !== sources.length) fail("Wire sources must be unique");
  return {
    schema: WIRE_STORY_SCHEMA,
    status,
    example,
    slug,
    headline: plainText(value.headline, 12, 140),
    deck: plainText(value.deck, 24, 320),
    body,
    published_at: publishedAt,
    tags: [...value.tags],
    tickers: [...value.tickers],
    sources,
    ...(value.market_view === undefined ? {} : { market_view: cleanMarketView(value.market_view, publishedAt) }),
    ...(value.catalysts === undefined ? {} : { catalysts: cleanCatalysts(value.catalysts, sources.length) }),
  };
}

function toPublished(story: WireStory): PublishedWireStory {
  return {
    schema: story.schema,
    status: "published",
    slug: story.slug,
    headline: story.headline,
    deck: story.deck,
    body: story.body,
    published_at: story.published_at,
    tags: story.tags,
    tickers: story.tickers,
    sources: story.sources,
    ...(story.market_view ? { market_view: story.market_view } : {}),
    ...(story.catalysts ? { catalysts: story.catalysts } : {}),
  };
}

export function publishedWireStories(stories: readonly WireStory[]): PublishedWireStory[] {
  return stories
    .filter((story) => story.status === "published" && story.example === false)
    .map(toPublished)
    .sort((left, right) => right.published_at.localeCompare(left.published_at) || left.slug.localeCompare(right.slug));
}

export function collectWireStories(files: readonly { name: string; text: string }[], now = new Date()): WireStory[] {
  if (files.length > 500) fail("Wire directory has too many files");
  const stories = files.map((file) => validateWireFile(file.name, file.text, now));
  if (new Set(stories.map((story) => story.slug)).size !== stories.length) fail("Wire slugs must be unique");
  const published = new Map(stories.filter((story) => story.status === "published").map((story) => [story.slug, story]));
  for (const story of published.values()) {
    const review = story.market_view;
    if (review?.kind !== "review") continue;
    const original = published.get(review.call_slug);
    if (original?.market_view?.kind !== "call" || original.published_at >= story.published_at) {
      fail(`Wire review ${story.slug} needs an earlier published call`);
    }
    if (review.call_seen_live_at && review.call_seen_live_at < original.published_at) fail("Wire review saw the call before its publication clock");
    if (review.verdict !== "unresolved" && review.call_seen_live_at! >= original.market_view.review_at) {
      fail("Wire call was not seen on the public site before its review deadline");
    }
    if (review.verdict === "supported" && review.evidence_at! < original.market_view.review_at) {
      fail("A supported Wire call needs evidence from its stated horizon");
    }
  }
  return stories;
}

export function wireArticleModule(slug: string): string {
  if (!SLUG.test(slug) || slug.length > 80) fail("Refusing to generate a Wire page for an unsafe slug");
  const literal = JSON.stringify(slug);
  return `import { notFound } from "next/navigation";
import { PUBLISHED_WIRE } from "../../../lib/wire.embedded";
import { WireArticle } from "../article";

const slug = ${literal};
const story = PUBLISHED_WIRE.find((item) => item.slug === slug);

export const dynamic = "force-static";

export function generateMetadata() {
  return {
    title: story?.headline ?? "Wire",
    description: story?.deck,
    alternates: { canonical: "/wire/" + slug },
  };
}

export default function Page() {
  if (!story) notFound();
  return <WireArticle story={story} />;
}
`;
}
