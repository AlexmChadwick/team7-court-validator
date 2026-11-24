import { z } from "zod";
import { MAX_TIMER_DELAY_MS, positiveIntegerEnv } from "../env";
import { LEGAL_NOTICE } from "../legal";
import { FindResourcesInputSchema } from "../schemas";

export const FIND_RESOURCES_TOOL_NAME = "find_resources";
export const FIND_RESOURCES_DESCRIPTION =
  "Finds Indiana courts, legal aid offices and domestic violence advocacy programs from the Petition Checker public directory, optionally narrowed by county, category or a search word. " +
  "This is legal information, not legal advice. It does not tell the user what to write. This is a public directory. Hours and phone numbers can change, so call before you go. " +
  "It is meant for legal aid advocates, court staff, and developers helping a self-represented person find where to file or get free help. " +
  "If anyone is in danger right now, call 911. " +
  "Nothing about the person is sent anywhere: the search words stay in this service, and the only outside call is a short request to the directory. " +
  'Example: { "county": "Monroe", "category": "legal_aid" }.';

export const FIND_RESOURCES_INPUT_SHAPE = {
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
};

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
  /** Set only when map-service sends a county for the point. Not part of the tool output. */
  county?: string;
}

export interface FindResourcesResult {
  resources: ResourcePoint[];
  count: number;
  disclaimer: string;
  error?: string;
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
  promise: Promise<ResourcePoint[]>;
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
): Promise<ResourcePoint[]> {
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
): Promise<ResourcePoint[]> {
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

  const points: ResourcePoint[] = [];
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
    points.push({
      ...(county ? { county } : {}),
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

/** City to county for the cities in the directory, since map-service points carry no county field. */
const CITY_COUNTY: Record<string, string> = {
  indianapolis: "marion", "fort wayne": "allen", bloomington: "monroe", evansville: "vanderburgh",
  "south bend": "st joseph", mishawaka: "st joseph", gary: "lake", hammond: "lake", hobart: "lake",
  "crown point": "lake", merrillville: "lake", carmel: "hamilton", fishers: "hamilton", noblesville: "hamilton",
  lafayette: "tippecanoe", "west lafayette": "tippecanoe", muncie: "delaware", "terre haute": "vigo",
  kokomo: "howard", anderson: "madison", elkhart: "elkhart", goshen: "elkhart", columbus: "bartholomew",
  jeffersonville: "clark", "new albany": "floyd", richmond: "wayne", greenwood: "johnson", franklin: "johnson",
  valparaiso: "porter", portage: "porter", "michigan city": "laporte", plainfield: "hendricks",
  avon: "hendricks", brownsburg: "hendricks", lebanon: "boone", martinsville: "morgan", bedford: "lawrence",
  nashville: "brown", spencer: "owen", greencastle: "putnam", warsaw: "kosciusko", marion: "grant",
  logansport: "cass", lawrenceburg: "dearborn", madison: "jefferson", vincennes: "knox", jasper: "dubois",
};

/** Lowercases, drops periods, and folds spelling variants: "Saint" to "st", "Ft" to "fort", "De Kalb" to "dekalb". */
function foldNames(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.]/g, " ")
    .replace(/\bsaint\b/g, "st")
    .replace(/\bft\b/g, "fort")
    .replace(/\bde\s+kalb\b/g, "dekalb")
    .replace(/\bla\s+porte\b/g, "laporte")
    .replace(/\bla\s+grange\b/g, "lagrange")
    .replace(/\s+/g, " ")
    .trim();
}

/** Lowercases a county name and drops "County", periods and extra spaces: "Monroe County" -> "monroe". */
export function normalizeCounty(value: string): string {
  return foldNames(value)
    .replace(/\bcounty\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * True when the text names the county outright: "X County", "county of X", or "X, Y and Z counties".
 * A bare "Wayne" in "Fort Wayne" or "Madison" in "Madison Ave" does not count.
 */
function namesCounty(text: string, county: string): boolean {
  const folded = foldNames(text);
  const word = escapeRegExp(county).replace(/ /g, "\\s+");
  if (new RegExp(`\\b${word}\\s+county\\b|\\bcounty\\s+of\\s+${word}\\b`).test(folded)) return true;
  // Bounded, and skipped without the word, so a huge note cannot make the list pattern slow.
  const listed = folded.includes("counties") ? folded.slice(0, 2000) : "";
  for (const match of listed.matchAll(/([a-z' -]+(?:\s*,\s*[a-z' -]+)*)\s+counties\b/g)) {
    const parts = match[1].split(/\s*,\s*|\s+and\s+|\s*&\s*/);
    const first = parts[0].split(/\b(?:in|of|to|serves?|serving|across|throughout|including)\s+/).pop() ?? "";
    for (const [i, part] of parts.entries()) {
      const name = (i === 0 ? first : part).replace(/^and\s+/, "").replace(/\s+/g, " ").trim();
      if (name === county) return true;
    }
  }
  return false;
}

function inCounty(p: ResourcePoint, county: string): boolean {
  if (!county) return false;
  // A county field from map-service decides on its own.
  const own = p.county ? normalizeCounty(p.county) : "";
  if (own) return own === county;
  // A city the map knows decides by the map. The name and address are not searched, because
  // "Fort Wayne", "Madison Ave" and "Washington St" are not counties.
  const city = normalizeCounty(p.city);
  if (Object.hasOwn(CITY_COUNTY, city) && CITY_COUNTY[city] === county) return true;
  if (!Object.hasOwn(CITY_COUNTY, city) && namesCounty(p.name, county)) return true;
  return namesCounty(p.notes, county);
}

export async function executeFindResources(
  rawInput?: unknown,
  options?: {
    mapServiceUrl?: string;
    timeoutMs?: number;
    fetchFn?: typeof fetch;
  },
): Promise<FindResourcesResult> {
  const parsed = rawInput ? FindResourcesInputSchema.parse(rawInput) : {};

  let points: ResourcePoint[];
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
    resources: filtered.map(({ county: _county, ...rest }) => rest),
    count: filtered.length,
    disclaimer: LEGAL_NOTICE,
  };
}
