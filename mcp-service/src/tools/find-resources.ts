import { z } from "zod";
import { MAX_TIMER_DELAY_MS, positiveIntegerEnv } from "../env";
import { SafeToolError } from "../errors";
import { LEGAL_NOTICE } from "../legal";
import { FindResourcesInputSchema } from "../schemas";

export const FIND_RESOURCES_TOOL_NAME = "find_resources";
export const FIND_RESOURCES_DESCRIPTION =
  "Finds Indiana courts, legal aid offices and domestic violence advocacy programs from the Petition Checker public directory, optionally narrowed by county, category or a search word. " +
  "Use only county, category, and query. For a city name, use query. " +
  "This is legal information, not legal advice. It does not tell the user what to write. This is a public directory. Hours and phone numbers can change, so call before you go. " +
  "It is meant for legal aid advocates, court staff, and developers helping a self-represented person find where to file or get free help. " +
  "If anyone is in danger right now, call 911. " +
  "Nothing about the person is sent anywhere: the search words stay in this service, and the only outside call is a short request to the directory. " +
  'Example: { "county": "Monroe", "category": "legal_aid" }.';

// Preserve extra keys through the SDK so the tool can reject them with a fixed message.
export const FIND_RESOURCES_MCP_INPUT = z.looseObject({
  county: z
    .string()
    .max(100)
    .optional()
    .describe('Indiana county to find resources for. Example: "Monroe" or "Marion".'),
  category: z
    .string()
    .optional()
    .describe('Resource category. Allowed values: court, legal_aid, advocacy, other. Example: "legal_aid".'),
  query: z
    .string()
    .max(100)
    .optional()
    .describe('Search term matching name, city, address, or notes. Example: "victim assistance".'),
});

export const FIND_RESOURCES_OUTPUT_SHAPE = {
  resources: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      category: z.enum(["court", "legal_aid", "advocacy", "other"]),
      city: z.string(),
      address: z.string(),
      website: z.string(),
      phone: z.string(),
      notes: z.string(),
      lat: z.number(),
      lng: z.number(),
      source: z.string(),
    }),
  ),
  count: z.number(),
  disclaimer: z.string(),
  error: z.string().optional(),
  hint: z.string().optional(),
};

export interface ResourcePoint {
  id: string;
  name: string;
  category: "court" | "legal_aid" | "advocacy" | "other";
  city: string;
  address: string;
  website: string;
  phone: string;
  notes: string;
  lat: number;
  lng: number;
  source: string;
}

interface DirectoryPoint extends ResourcePoint {
  county?: string;
  state?: string;
}

export interface FindResourcesResult {
  resources: ResourcePoint[];
  count: number;
  disclaimer: string;
  error?: string;
  hint?: string;
}

interface GeoJsonFeature {
  id?: string | number;
  geometry?: {
    type?: string;
    coordinates?: [number, number];
  };
  properties?: {
    name?: string;
    category?: string;
    city?: string;
    address?: string;
    website?: string;
    phone?: string;
    notes?: string;
    source?: string;
    county?: string;
    state?: string;
    [key: string]: unknown;
  };
}

interface GeoJsonCollection {
  type?: string;
  features?: GeoJsonFeature[];
}

/** An error whose text is fixed here and holds no address, URL or response body. */
class MapServiceError extends Error {}

export const MAX_MAP_RESPONSE_BYTES = 2 * 1024 * 1024;
export const MAP_CACHE_MS = 5 * 60_000;

interface CachedPoints {
  expiresAt: number;
  promise: Promise<DirectoryPoint[]>;
}

const pointCache = new Map<string, CachedPoints>();
const fetchIds = new WeakMap<typeof fetch, number>();
let nextFetchId = 1;

function fetchIdentity(fetchFn: typeof fetch): number {
  const found = fetchIds.get(fetchFn);
  if (found) return found;
  const id = nextFetchId++;
  fetchIds.set(fetchFn, id);
  return id;
}

/** Reads a response body as text, giving up once it passes the cap. */
async function readCapped(response: Response, maxBytes: number): Promise<string> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    throw new MapServiceError("map-service returned more data than expected.");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new MapServiceError("map-service returned more data than expected.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function describeNetworkError(err: unknown, timeout: number): string {
  const name = err instanceof Error ? err.name : "";
  if (name === "TimeoutError" || name === "AbortError") {
    return `Unable to reach map-service (timed out after ${timeout} ms).`;
  }
  const code = /\bE[A-Z]{3,}\b/.exec(err instanceof Error ? `${(err as { code?: string }).code ?? ""} ${err.message}` : "");
  return `Unable to reach map-service${code ? ` (${code[0]})` : ""}.`;
}

function webUrl(value: unknown): string {
  const text = String(value || "");
  return /^https?:\/\//i.test(text) ? text : "";
}

export async function fetchMapPoints(
  mapServiceUrl?: string,
  timeoutMs?: number,
  fetchFn: typeof fetch = fetch,
): Promise<DirectoryPoint[]> {
  const baseUrl = (mapServiceUrl || process.env.MAP_SERVICE_URL || "http://po-map:8080").replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(baseUrl)) throw new MapServiceError("map-service is not configured correctly.");
  const cacheKey = `${baseUrl}|${fetchIdentity(fetchFn)}`;
  const cached = pointCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.promise;
  const promise = fetchMapPointsUncached(baseUrl, timeoutMs, fetchFn);
  pointCache.set(cacheKey, { expiresAt: Date.now() + MAP_CACHE_MS, promise });
  promise.catch(() => {
    if (pointCache.get(cacheKey)?.promise === promise) pointCache.delete(cacheKey);
  });
  return promise;
}

async function fetchMapPointsUncached(
  baseUrl: string,
  timeoutMs?: number,
  fetchFn: typeof fetch = fetch,
): Promise<DirectoryPoint[]> {
  const endpoint = `${baseUrl}/api/map/points.geojson`;
  const timeout = timeoutMs ?? positiveIntegerEnv(process.env.MAP_SERVICE_TIMEOUT_MS, 2500, MAX_TIMER_DELAY_MS);

  let response: Response;
  try {
    response = await fetchFn(endpoint, {
      signal: AbortSignal.timeout(timeout),
      redirect: "error",
      headers: {
        Accept: "application/geo+json, application/json",
      },
    });
  } catch (err) {
    throw new MapServiceError(describeNetworkError(err, timeout));
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new MapServiceError(`map-service responded with HTTP ${response.status}.`);
  }

  let data: GeoJsonCollection;
  try {
    data = JSON.parse(await readCapped(response, MAX_MAP_RESPONSE_BYTES)) as GeoJsonCollection;
  } catch (err) {
    if (err instanceof MapServiceError) throw err;
    throw new MapServiceError("map-service returned an unexpected response.");
  }
  if (!data || !Array.isArray(data.features)) {
    throw new MapServiceError("map-service returned an unexpected response.");
  }

  const points: DirectoryPoint[] = [];
  for (const feature of data.features) {
    const props = feature.properties || {};
    const coords = feature.geometry?.coordinates;
    const lng = Array.isArray(coords) && typeof coords[0] === "number" ? coords[0] : 0;
    const lat = Array.isArray(coords) && typeof coords[1] === "number" ? coords[1] : 0;

    const cat = props.category;
    const category: ResourcePoint["category"] =
      cat === "court" || cat === "legal_aid" || cat === "advocacy" || cat === "other"
        ? cat
        : "other";

    const county = typeof props.county === "string" ? props.county : "";
    const state = typeof props.state === "string" ? props.state.trim() : "";
    points.push({
      ...(county ? { county } : {}),
      ...(state ? { state } : {}),
      id: String(feature.id || `${lat},${lng}`),
      name: String(props.name || ""),
      category,
      city: String(props.city || ""),
      address: String(props.address || ""),
      website: webUrl(props.website),
      phone: String(props.phone || ""),
      notes: String(props.notes || ""),
      lat,
      lng,
      source: String(props.source || "verified"),
    });
  }

  return points;
}

// Only the four cities in map-service/seed.json. Split or ambiguous names such as
// Fishers, Franklin, Madison and Greenwood need an explicit county or coverage wording.
const CITY_COUNTY: Record<string, string> = {
  indianapolis: "marion",
  "fort wayne": "allen",
  bloomington: "monroe",
  evansville: "vanderburgh",
};

const INDIANA_SUFFIX = /,\s*(?:in|indiana)$/;

/** Lowercases, drops periods, and folds spelling variants: "Saint" to "st", "Ft" to "fort", "De Kalb" to "dekalb". */
/** Unicode folding only, so sentence punctuation survives for clause splitting. */
function foldUnicode(value: string): string {
  return value.normalize("NFKD").replace(/[\p{M}\u200B-\u200D\u2060\uFEFF]/gu, "").toLowerCase();
}

function foldNames(value: string): string {
  return foldUnicode(value)
    .replace(/[.]/g, " ")
    .replace(/\bsaint\b/g, "st")
    .replace(/\bft\b/g, "fort")
    .replace(/\bde\s+kalb\b/g, "dekalb")
    .replace(/\bla\s+porte\b/g, "laporte")
    .replace(/\bla\s+grange\b/g, "lagrange")
    .replace(/\s+/g, " ")
    .trim();
}

/** Drops county labels and the optional Indiana suffix. */
export function normalizeCounty(value: string): string {
  return foldNames(value)
    .replace(INDIANA_SUFFIX, "")
    .replace(/^county(?: of)?\b */, "")
    .replace(/\b(?:county|co)$/, "")
    .trim();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countyListParts(text: string): string[] {
  return text.split(/[,&]|\band\b/).map((part) => part.trim());
}

const NEGATED_COVERAGE =
  /\b(?:not|no|never|except|excluding|without|outside|cannot|unable to)\b|n['\u2019]t\b/;
// Words that may sit between a negator and the county it negates ("not available in", "no legal aid for residents of").
const NEGATION_FILLER =
  "(?:available|located|offered|provided|serves?|serving|services?|legal|aid|help|coverage|clients?|residents?|all|any|for|in|of|to|at|within)";
// Negator, optional "-" or ":", then up to five coverage words. "No Cost Legal Aid of" is not matched: "cost" is not a filler.
const NEGATED_NAME_PREFIX = `(?:${NEGATED_COVERAGE.source})(?: ?[-:] ?| )(?:${NEGATION_FILLER}[-:]? ){0,5}`;
const NAME_LIST_LEAD_IN = new RegExp(
  `(?<!${NEGATED_NAME_PREFIX})\\b(?:in|of|to|for|serves?|serving|across|throughout|including) `,
);
// A list part that starts a negation ("not serving monroe"): at most two words follow, and not a price word.
const NEGATED_LIST_PART = new RegExp(`${NEGATED_NAME_PREFIX}(?!(?:cost|fees?|charges?)\\b)\\S+(?: \\S+)?$`);

function namesCountyInList(text: string, county: string, scoped = false): boolean {
  const marker = "counties";
  for (let index = text.indexOf(marker); index !== -1; index = text.indexOf(marker, index + marker.length)) {
    if (text[index - 1] !== " " || /\w/.test(text.charAt(index + marker.length))) continue;
    const start = Math.max(0, index - 200);
    let span = text.slice(start, index);
    if (!scoped) span = span.split(NAME_LIST_LEAD_IN).at(-1) ?? "";
    const parts = countyListParts(span);
    if (span.length === index - start && start > 0 && !/[, &]/.test(text[start - 1])) parts.shift();
    // A negation covers its own part and every later part of the list, but not parts before it.
    const negatedFrom = scoped ? -1 : parts.findIndex((part) => NEGATED_LIST_PART.test(part));
    const end = negatedFrom === -1 ? parts.length : negatedFrom;
    if (parts.slice(0, end).includes(county)) return true;
  }
  return false;
}

function countyPhrase(county: string): string {
  const word = escapeRegExp(county);
  return `(?:${word} county|county of ${word})\\b`;
}

/**
 * True when the text names the county outright: "X County", "county of X", or "X, Y and Z counties".
 * A bare "Wayne" in "Fort Wayne" or "Madison" in "Madison Ave" does not count.
 */
function namesCounty(text: string, county: string): boolean {
  const folded = foldNames(text);
  if (/\breferrals? to\b/.test(folded)) return false;
  if (new RegExp(`(?<!${NEGATED_NAME_PREFIX})\\b${countyPhrase(county)}`).test(folded)) return true;
  return namesCountyInList(folded, county);
}

// Where a coverage clause turns into an exception or a negated tail: "except X", "without X", ", not X", ", no exceptions".
const CLAUSE_TAIL = new RegExp(
  "\\b(?:except|excluding|without)\\b|(?:,\\s*|\\bbut\\s+)(?:but\\s+)?(?:(?:does|do|is|are|will|can) )?" +
    "(?:not|no|never|cannot|unable to|[a-z]+n['\\u2019]t)\\b",
);
// Every notes match needs one of these words, so clauses without them are skipped before the full fold.
const COVERAGE_WORDS = /serv|outreach|free[\s.]+help/;

function notesServeCounty(notes: string, county: string): boolean {
  const single = countyPhrase(county);
  const groups = "(?:residents?|clients?|families)";
  const namedOutreach = new RegExp(`^${single} outreach\\b`);
  const servedCounty = new RegExp(`^${single}(?:$| (?:${groups}|only)\\b)`);
  // "Monroe County Jail" or "Monroe County Clerk" is a place in the county, not the county.
  const excludedCounty = new RegExp(`^${single}(?!\\s+(?:jail|clerk|courthouse)\\b)`);
  const allOfBare = new RegExp(`^all of ${escapeRegExp(county)}$`);
  const areaLeadIn = new RegExp(`^(?:(?:all of|all|${groups}(?: in| of| for)?) )+`);
  const stripLeadIn = (part: string) => part.replace(areaLeadIn, "");
  const clauses = foldUnicode(notes).split(/(?<!\bst|\bco)\.|[;!?\n]/);
  for (const clause of clauses) {
    if (!COVERAGE_WORDS.test(clause)) continue;
    const [coverage, ...exceptions] = foldNames(clause).split(CLAUSE_TAIL);
    // An exception limits coverage only when it names the requested county.
    const excludesCounty = exceptions.some((exception) => {
      const area = exception.trimStart().replace(/^(?:for|serves?|serving|help) /, "");
      return (
        namesCountyInList(stripLeadIn(area), county, true) ||
        countyListParts(area).some((part) => excludedCounty.test(stripLeadIn(part)))
      );
    });
    if (excludesCounty) continue;
    const included = coverage.trimEnd();
    if (NEGATED_COVERAGE.test(included)) continue;
    if (namedOutreach.test(included)) return true;
    const areas = included.split(/\b(?:serves?|serving|outreach(?: offices?)? in|free help for) /).slice(1);
    for (const area of areas) {
      if (namesCountyInList(stripLeadIn(area), county, true)) return true;
      const parts = countyListParts(area);
      if (parts.some((part) => servedCounty.test(stripLeadIn(part)))) return true;
      // "all of Monroe except Ellettsville" names the county without the word County.
      if (exceptions.length > 0 && parts.some((part) => allOfBare.test(part))) return true;
    }
  }
  return false;
}

function isIndiana(p: DirectoryPoint): boolean {
  if (p.state) return /^(?:in|indiana)$/.test(foldNames(p.state));
  return /,\s*(?:in|indiana)(?: \d{5}(?:-\d{4})?)?(?:,\s*(?:us|usa))?$/.test(foldNames(p.address));
}

function inCounty(p: DirectoryPoint, county: string): boolean {
  if (!county) return false;
  // A county field from map-service decides on its own.
  const own = p.county ? normalizeCounty(p.county) : "";
  if (own) return own === county;
  const city = foldNames(p.city).replace(INDIANA_SUFFIX, "").trim();
  const mapped = isIndiana(p) && Object.hasOwn(CITY_COUNTY, city);
  if (mapped && CITY_COUNTY[city] === county) return true;
  if (!mapped && namesCounty(p.name, county)) return true;
  return notesServeCounty(p.notes, county);
}

export async function executeFindResources(
  rawInput?: unknown,
  options?: {
    mapServiceUrl?: string;
    timeoutMs?: number;
    fetchFn?: typeof fetch;
  },
): Promise<FindResourcesResult> {
  const input = FindResourcesInputSchema.safeParse(rawInput ?? {});
  if (!input.success) {
    if (input.error.issues.some((issue) => issue.code === "unrecognized_keys")) {
      throw new SafeToolError("Unsupported search field. Use only county, category, and query. For a city name, use query.");
    }
    throw input.error;
  }
  const parsed = input.data;

  let points: DirectoryPoint[];
  try {
    points = await fetchMapPoints(options?.mapServiceUrl, options?.timeoutMs, options?.fetchFn);
  } catch (err) {
    const errorMessage =
      err instanceof MapServiceError ? err.message : "The resource directory could not be read.";
    return {
      resources: [],
      count: 0,
      error: errorMessage,
      disclaimer: LEGAL_NOTICE,
    };
  }

  let filtered = points;

  if (parsed.category) {
    filtered = filtered.filter((p) => p.category === parsed.category);
  }

  if (parsed.county) {
    const countyTerm = normalizeCounty(parsed.county);
    // A term that normalizes to nothing ("County") matches nothing, rather than skipping the filter.
    filtered = filtered.filter((p) => inCounty(p, countyTerm));
  }

  if (parsed.query) {
    const q = parsed.query.toLowerCase().trim();
    filtered = filtered.filter((p) => {
      const haystack = `${p.name} ${p.city} ${p.address} ${p.notes}`.toLowerCase();
      return haystack.includes(q);
    });
  }

  return {
    resources: filtered.map(({ county: _county, state: _state, ...rest }) => rest),
    count: filtered.length,
    disclaimer: LEGAL_NOTICE,
    ...(parsed.county && !filtered.length
      ? { hint: "Check the Indiana county spelling or broaden the search. The directory may have no matching entries." }
      : {}),
  };
}
