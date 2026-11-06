import seed from "../../map-service/seed.json";

export type Category = "court" | "legal_aid" | "advocacy" | "other";

export const CATEGORY_LABELS: Record<Category, string> = {
  court: "Court or clerk",
  legal_aid: "Legal aid",
  advocacy: "Advocacy or crisis help",
  other: "Other public resource",
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[];

export interface MapPoint {
  id: string;
  name: string;
  category: Category;
  city: string;
  address: string;
  website: string;
  phone: string;
  notes: string;
  lat: number;
  lng: number;
  /** verified: checked against an official page by the site team. community: suggested, then approved. */
  source: "verified" | "community";
  /** YYYY-MM-DD when the site team last confirmed it on the official page. Empty for community places. */
  checkedAt: string;
  /** true when a later recheck could not load the official page. */
  recheck: boolean;
}

/** Indiana, a little loose. Matches the server. */
export const INDIANA_BOUNDS = { south: 37.7, north: 41.85, west: -88.15, east: -84.7 } as const;

/** True when the browser asks to avoid animation, so map moves can skip the pan. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export const POINTS_URL = "/api/map/points.geojson";
export const SUBMIT_URL = "/api/map/submit";
export const TILE_URL = "/api/map/tiles/{z}/{x}/{y}.png";

const CATEGORY_SET = new Set<string>(CATEGORIES);

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f<>]/g, " ").trim().slice(0, max) : "";
}

export function safeHttps(value: unknown): string {
  if (typeof value !== "string") return "";
  return /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:\/[^\s"'<>]*)?$/.test(value) && !value.includes("@") ? value : "";
}

export function inIndiana(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= INDIANA_BOUNDS.south &&
    lat <= INDIANA_BOUNDS.north &&
    lng >= INDIANA_BOUNDS.west &&
    lng <= INDIANA_BOUNDS.east
  );
}

/** Reads the public GeoJSON strictly. Anything odd is dropped, so a bad feed cannot break the page. */
export function parsePoints(data: unknown): MapPoint[] {
  if (!data || typeof data !== "object") return [];
  const features = (data as { features?: unknown }).features;
  if (!Array.isArray(features)) return [];
  const out: MapPoint[] = [];
  for (const raw of features.slice(0, 1000)) {
    if (!raw || typeof raw !== "object") continue;
    const f = raw as { id?: unknown; geometry?: { type?: unknown; coordinates?: unknown }; properties?: Record<string, unknown> };
    const coords = f.geometry?.type === "Point" ? f.geometry.coordinates : null;
    if (!Array.isArray(coords) || typeof coords[0] !== "number" || typeof coords[1] !== "number") continue;
    const [lng, lat] = coords as [number, number];
    const p = f.properties ?? {};
    const category = typeof p.category === "string" && CATEGORY_SET.has(p.category) ? (p.category as Category) : null;
    const name = text(p.name, 120);
    if (!category || !name || !inIndiana(lat, lng)) continue;
    out.push({
      id: text(f.id, 40) || `${lat},${lng}`,
      name,
      category,
      city: text(p.city, 60),
      address: text(p.address, 160),
      website: safeHttps(p.website),
      phone: /^[0-9+()\-. ]{7,20}$/.test(String(p.phone ?? "")) ? String(p.phone) : "",
      notes: text(p.notes, 260),
      lat,
      lng,
      source: p.source === "community" ? "community" : "verified",
      checkedAt: typeof p.checked_at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.checked_at) ? p.checked_at : "",
      recheck: p.recheck === true,
    });
  }
  return out;
}

interface SeedRow {
  id: string;
  name: string;
  category: string;
  city: string;
  address: string;
  website: string;
  phone: string;
  notes: string;
  lat: number;
  lng: number;
  verified_at: string;
  recheck?: string;
}

/** The verified list bundled with the site. Shown if the map service cannot be reached. */
export function bundledPoints(): MapPoint[] {
  return parsePoints({
    features: (seed as SeedRow[]).map((s) => ({
      id: s.id,
      geometry: { type: "Point", coordinates: [s.lng, s.lat] },
      properties: { ...s, source: "verified", checked_at: s.verified_at, recheck: Boolean(s.recheck) },
    })),
  });
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-11-04" to "November 4, 2026". Plain string work, so no time zone can shift the day. */
export function formatCheckedDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  if (!m || !month) return "";
  return `${month} ${Number(m[3])}, ${m[1]}`;
}

/** One line on where the entry came from, for the list and the popup. */
export function sourceNote(p: MapPoint): string {
  if (p.source === "community") return "Suggested by a visitor and approved by an organizer. Call to confirm before you go.";
  const date = formatCheckedDate(p.checkedAt);
  const checked = date ? `Checked against an official page on ${date}.` : "Checked against an official page.";
  return p.recheck ? `${checked} A later recheck could not load that page. Call to confirm before you go.` : checked;
}

/** Category filter plus a plain text search over name, city, address, and notes. Sorted by city, then name. */
export function filterPoints(points: MapPoint[], category: Category | "all", query: string): MapPoint[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return points
    .filter((p) => category === "all" || p.category === category)
    .filter((p) => {
      if (words.length === 0) return true;
      const hay = `${p.name} ${p.city} ${p.address} ${p.notes} ${CATEGORY_LABELS[p.category]}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name));
}

export interface LoadedPoints {
  points: MapPoint[];
  /** false when the live list could not be loaded and the bundled list is shown. */
  live: boolean;
}

export async function loadPoints(fetchImpl: typeof fetch = fetch): Promise<LoadedPoints> {
  try {
    const res = await fetchImpl(POINTS_URL, { cache: "no-cache", credentials: "omit", referrerPolicy: "no-referrer" });
    if (!res.ok) throw new Error("bad status");
    const points = parsePoints(await res.json());
    if (points.length === 0) throw new Error("empty");
    return { points, live: true };
  } catch {
    return { points: bundledPoints(), live: false };
  }
}

// ---------- submissions ----------

export interface Draft {
  name: string;
  category: Category;
  city: string;
  address: string;
  website: string;
  phone: string;
  notes: string;
  lat: string;
  lng: string;
  notAResidence: boolean;
  /** honeypot: people never see or fill this */
  companyUrl: string;
}

export const EMPTY_DRAFT: Draft = {
  name: "",
  category: "advocacy",
  city: "",
  address: "",
  website: "",
  phone: "",
  notes: "",
  lat: "",
  lng: "",
  notAResidence: false,
  companyUrl: "",
};

export type DraftField = "name" | "city" | "address" | "website" | "phone" | "notes" | "point" | "notAResidence";
export type DraftErrors = Partial<Record<DraftField, string>>;

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const LINKISH = /(?:https?:\/\/|www\.)/i;
const HOME_WORDS =
  /\b(?:(?:my|his|her|their|our)\s+(?:home|house|apartment|apt|place|condo|trailer)|residence|residential|apartment|apt\.?|unit\s*#?\s*\d+|lot\s*#?\s*\d+|home\s+of|safe\s*house|safehouse|confidential\s+(?:shelter|location))\b/i;
const HOME_MESSAGE = "This looks like a private home or a confidential location. This map is only for organizations and public places.";

function checkText(value: string, min: number, max: number, label: string): string | null {
  const v = value.trim();
  if (v.length < min) return min === 0 ? null : `${label} is required.`;
  if (v.length > max) return `${label} must be ${max} characters or fewer.`;
  if (/[<>\u0000-\u001f]/.test(v)) return `${label} has characters that are not allowed.`;
  if (EMAIL.test(v) || LINKISH.test(v)) return `Please leave email addresses and links out of ${label.toLowerCase()}.`;
  if (HOME_WORDS.test(v)) return HOME_MESSAGE;
  return null;
}

export function validateDraft(d: Draft): DraftErrors {
  const errors: DraftErrors = {};
  const name = checkText(d.name, 3, 100, "Name");
  if (name) errors.name = name;
  const city = checkText(d.city, 2, 60, "City");
  if (city) errors.city = city;
  const address = checkText(d.address, 5, 140, "Street address");
  if (address) errors.address = address;
  else if (!/\d/.test(d.address)) errors.address = "Please include the street number of the public address.";
  const notes = checkText(d.notes, 0, 240, "Notes");
  if (notes) errors.notes = notes;
  if (d.website.trim() && (!safeHttps(d.website.trim()) || d.website.trim().length > 200)) {
    errors.website = "Use a full web address that starts with https://";
  }
  if (d.phone.trim() && !/^[0-9+()\-. ]{7,20}$/.test(d.phone.trim())) {
    errors.phone = "Use digits only, like 317-555-0100.";
  }
  const lat = Number(d.lat);
  const lng = Number(d.lng);
  if (d.lat.trim() === "" || d.lng.trim() === "" || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    errors.point = "Click the map to place the pin, or type a latitude and longitude.";
  } else if (!inIndiana(lat, lng)) {
    errors.point = "That point is outside Indiana.";
  }
  if (!d.notAResidence) errors.notAResidence = "Please confirm this is an organization or public place, not a home.";
  return errors;
}

export function draftToBody(d: Draft): Record<string, unknown> {
  return {
    name: d.name.trim(),
    category: d.category,
    city: d.city.trim(),
    address: d.address.trim(),
    website: d.website.trim(),
    phone: d.phone.trim(),
    notes: d.notes.trim(),
    lat: Number(d.lat),
    lng: Number(d.lng),
    not_a_residence: d.notAResidence,
    company_url: d.companyUrl,
  };
}

const REASON_MESSAGES: Record<string, string> = {
  rate_limited: "You have sent several suggestions already. Please try again later.",
  daily_limit: "You have reached the daily limit for suggestions. Please try again tomorrow.",
  already_listed: "That place is already on the map or waiting for review.",
  queue_full: "Too many suggestions are waiting for review right now. Please try again later.",
  looks_like_a_home: HOME_MESSAGE,
  no_emails_or_links_in_text: "Please leave email addresses and links out of the text boxes. Use the website box for a link.",
  point_outside_indiana: "That point is outside Indiana.",
  invalid_website: "Use a full web address that starts with https://",
  invalid_phone: "Use digits only, like 317-555-0100.",
  address_needs_street_number: "Please include the street number of the public address.",
  residence_ack_required: "Please confirm this is an organization or public place, not a home.",
  bad_origin: "This page is not allowed to send suggestions from here.",
};

export type SubmitResult = { ok: true; message: string } | { ok: false; message: string };

export async function submitPoint(d: Draft, fetchImpl: typeof fetch = fetch): Promise<SubmitResult> {
  try {
    const res = await fetchImpl(SUBMIT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draftToBody(d)),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    let body: { reason?: unknown } | null = null;
    try {
      body = (await res.json()) as { reason?: unknown };
    } catch {
      body = null;
    }
    if (res.status === 202) {
      return { ok: true, message: "Thank you. An organizer will review it before it appears on the map." };
    }
    const reason = typeof body?.reason === "string" ? body.reason : "";
    if (REASON_MESSAGES[reason]) return { ok: false, message: REASON_MESSAGES[reason] };
    if (res.status === 413) return { ok: false, message: "That was too long. Please shorten the text." };
    if (res.status === 429) return { ok: false, message: REASON_MESSAGES.rate_limited as string };
    if (res.status === 400) return { ok: false, message: "Please check the form and try again." };
    return { ok: false, message: "The map could not take your suggestion right now. Please try again later." };
  } catch {
    return { ok: false, message: "The map could not take your suggestion right now. Please try again later." };
  }
}
