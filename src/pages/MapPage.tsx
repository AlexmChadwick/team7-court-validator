import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { H } from "../components/heading-level";
import { usePageTitle } from "../lib/a11y";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  EMPTY_DRAFT,
  filterPoints,
  INDIANA_BOUNDS,
  inIndiana,
  loadPoints,
  prefersReducedMotion,
  sourceNote,
  submitPoint,
  TILE_URL,
  validateDraft,
  type Category,
  type Draft,
  type DraftErrors,
  type MapPoint,
} from "../map/map-data";

const INDIANA_LEAFLET_BOUNDS = L.latLngBounds(
  [INDIANA_BOUNDS.south, INDIANA_BOUNDS.west],
  [INDIANA_BOUNDS.north, INDIANA_BOUNDS.east],
);

function pinIcon(category: Category | "new") {
  return L.divIcon({ className: `po-pin po-pin-${category}`, iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -12] });
}

const showButtonId = (p: MapPoint) => `map-show-${p.id.replace(/[^A-Za-z0-9_-]/g, "_")}`;

/** Popups are built from DOM nodes with textContent, so nothing a visitor typed can become markup. */
function popupNode(p: MapPoint, onBack: () => void): HTMLElement {
  const root = document.createElement("div");
  root.className = "po-map-popup";
  // Focus lands here when the popup opens, so a screen reader reads the place right away.
  root.tabIndex = -1;
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", p.name);
  const add = (tag: string, content: string, className = "") => {
    const el = document.createElement(tag);
    el.textContent = content;
    if (className) el.className = className;
    root.appendChild(el);
    return el;
  };
  add("strong", p.name, "block text-base");
  add("div", CATEGORY_LABELS[p.category], "text-xs");
  add("div", [p.address, p.city].filter(Boolean).join(", "), "mt-1");
  if (p.phone) {
    const a = document.createElement("a");
    a.href = `tel:${p.phone.replace(/[^0-9+]/g, "")}`;
    a.textContent = p.phone;
    const wrap = document.createElement("div");
    wrap.appendChild(a);
    root.appendChild(wrap);
  }
  if (p.website) {
    const a = document.createElement("a");
    a.href = p.website;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "Official website (opens in a new tab)";
    const wrap = document.createElement("div");
    wrap.appendChild(a);
    root.appendChild(wrap);
  }
  if (p.notes) add("div", p.notes, "mt-1 text-sm");
  add("div", sourceNote(p), "mt-1 text-xs");
  const back = document.createElement("button");
  back.type = "button";
  back.className = "po-map-popup-back";
  back.textContent = "Back to the list";
  back.addEventListener("click", onBack);
  root.appendChild(back);
  return root;
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="font-semibold text-navy">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-[#3d3832]">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-err`} className="text-sm font-semibold text-clay">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const inputClass = "min-h-11 w-full border border-ink/50 bg-white px-3 py-2";

export function MapPage({ embedded = false }: { embedded?: boolean }) {
  usePageTitle("Resource map", !embedded);
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const draftPinRef = useRef<L.Marker | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  const [points, setPoints] = useState<MapPoint[]>([]);
  const [live, setLive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");
  const [centerError, setCenterError] = useState("");
  const listHeadingRef = useRef<HTMLHeadingElement>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  // create the map once
  useEffect(() => {
    const el = mapEl.current;
    if (!el) return;
    const map = L.map(el, {
      minZoom: 6,
      maxZoom: 16,
      maxBounds: INDIANA_LEAFLET_BOUNDS.pad(0.25),
      attributionControl: true,
    });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>');
    L.tileLayer(TILE_URL, {
      bounds: INDIANA_LEAFLET_BOUNDS.pad(0.25),
      maxZoom: 16,
      minZoom: 6,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);
    map.fitBounds(INDIANA_LEAFLET_BOUNDS, { animate: false });
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    map.on("click", (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      if (!inIndiana(lat, lng)) return;
      setDraft((d) => ({ ...d, lat: lat.toFixed(5), lng: lng.toFixed(5) }));
    });
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      draftPinRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // load points
  useEffect(() => {
    let cancelled = false;
    void loadPoints().then((r) => {
      if (cancelled) return;
      setPoints(r.points);
      setLive(r.live);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const shown = useMemo(() => filterPoints(points, filter, query), [points, filter, query]);

  // draw markers
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    markersRef.current.clear();
    for (const p of shown) {
      const marker = L.marker([p.lat, p.lng], { icon: pinIcon(p.category), title: p.name, alt: p.name, keyboard: true });
      const backToList = () => {
        marker.closePopup();
        document.getElementById(showButtonId(p))?.focus();
      };
      marker.bindPopup(() => popupNode(p, backToList), { maxWidth: 280 });
      marker.on("popupopen", (e: L.PopupEvent) => {
        e.popup.getElement()?.querySelector<HTMLElement>(".po-map-popup")?.focus({ preventScroll: true });
      });
      marker.on("popupclose", () => {
        // Closing removes the popup, and focus would fall to the top of the page. Put it back on the pin.
        window.setTimeout(() => {
          const active = document.activeElement;
          if (layer.hasLayer(marker) && (!active || active === document.body)) marker.getElement()?.focus();
        }, 0);
      });
      marker.addTo(layer);
      // Leaflet gives keyboard pins role="button". Name each one for screen readers.
      marker.getElement()?.setAttribute("aria-label", `${p.name}, ${CATEGORY_LABELS[p.category]}, ${p.city}`);
      markersRef.current.set(p.id, marker);
    }
  }, [shown]);

  // the pin for the place being suggested
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const lat = Number(draft.lat);
    const lng = Number(draft.lng);
    const ok = draft.lat.trim() !== "" && draft.lng.trim() !== "" && inIndiana(lat, lng);
    if (!ok) {
      draftPinRef.current?.remove();
      draftPinRef.current = null;
      return;
    }
    if (!draftPinRef.current) {
      draftPinRef.current = L.marker([lat, lng], { icon: pinIcon("new"), title: "Your suggested place", alt: "Your suggested place", keyboard: false }).addTo(map);
    } else {
      draftPinRef.current.setLatLng([lat, lng]);
    }
  }, [draft.lat, draft.lng]);

  function focusPoint(p: MapPoint) {
    const map = mapRef.current;
    const marker = markersRef.current.get(p.id);
    if (!map || !marker) return;
    map.setView([p.lat, p.lng], Math.max(map.getZoom(), 13), { animate: !prefersReducedMotion() });
    marker.openPopup();
    mapEl.current?.scrollIntoView({ block: "center" });
  }

  /** Keyboard path for placing the pin: move the map with the arrow keys, then use its center. */
  function placeAtMapCenter() {
    const map = mapRef.current;
    if (!map) return;
    const { lat, lng } = map.getCenter();
    if (!inIndiana(lat, lng)) {
      setCenterError("The center of the map is outside Indiana. Move the map and try again.");
      return;
    }
    setCenterError("");
    setDraft((d) => ({ ...d, lat: lat.toFixed(5), lng: lng.toFixed(5) }));
  }

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    const found = validateDraft(draft);
    setErrors(found);
    setResult(null);
    if (Object.keys(found).length > 0) return;
    setSending(true);
    const r = await submitPoint(draft);
    setSending(false);
    setResult(r);
    if (r.ok) {
      setDraft(EMPTY_DRAFT);
      setErrors({});
    }
  }

  const err = (k: keyof DraftErrors) => errors[k];
  const describe = (id: string, k: keyof DraftErrors, hint = false) =>
    [hint ? `${id}-hint` : "", err(k) ? `${id}-err` : ""].filter(Boolean).join(" ") || undefined;

  return (
    <article className="grid gap-6">
      <header className="max-w-3xl">
        <H className="text-3xl font-semibold text-navy">Resource map</H>
        <p className="mt-3 leading-relaxed">
          Courts, clerks, legal aid, and advocacy groups in Indiana that can help with a protection order. Anyone can
          suggest a place. A person on the team reviews each suggestion before it shows up here.
        </p>
        <p className="mt-3 border-l-4 border-clay bg-white p-3 leading-relaxed">
          <strong>Never add a home or a hidden location.</strong> Shelter addresses are kept private to keep people safe, so
          they do not belong on this map. Only add an organization or a public place that lists its own address.
        </p>
      </header>

      <section aria-labelledby="map-heading" className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <H levelOffset={1} id="map-heading" className="text-xl font-semibold text-navy">
            Map
          </H>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <label htmlFor="map-filter" className="font-semibold">
              Show
            </label>
            <select
              id="map-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value as Category | "all")}
              className="min-h-11 min-w-0 max-w-full border border-ink/50 bg-white px-2"
            >
              <option value="all">All places</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {!live && !loading ? (
          <p role="status" className="border border-wheat bg-white p-2 text-sm">
            The live list could not be loaded, so this map shows the saved list. Suggestions from visitors may be missing.
          </p>
        ) : null}
        <p id="map-keys" className="text-sm text-[#3d3832]">
          Every place on the map is also in the list below. On a keyboard, Tab to the map, then use the arrow keys to
          move and the plus and minus keys to zoom. Tab again to reach the pins and press Enter to open one. Escape leaves
          this site, so use the Close button to close a place.
        </p>
        <button
          type="button"
          className="min-h-11 justify-self-start border border-navy px-3 font-semibold text-navy hover:bg-sand"
          onClick={() => listHeadingRef.current?.focus()}
        >
          Skip the map and go to the list
        </button>
        <div className="relative">
          <div
            ref={mapEl}
            role="region"
            aria-label="Map of Indiana resources. A full list follows below the map."
            aria-describedby="map-keys"
            className="h-[min(30rem,65dvh)] w-full border border-ink/30 bg-sand md:h-[36rem]"
          />
          {/* Marks the center of the map for "Use the center of the map". */}
          <div className="po-map-crosshair" aria-hidden="true" />
        </div>
        {draft.lat.trim() && draft.lng.trim() && inIndiana(Number(draft.lat), Number(draft.lng)) ? (
          <div role="status" className="flex flex-wrap items-center gap-3 border-l-4 border-pine bg-white p-3 text-sm">
            <span>Spot chosen. The new pin on the map shows it. Next, fill in the form below.</span>
            <button
              type="button"
              className="min-h-11 border border-navy px-3 font-semibold text-navy hover:bg-sand"
              onClick={() => document.getElementById("m-name")?.focus()}
            >
              Go to the form
            </button>
          </div>
        ) : null}
        <ul className="flex flex-wrap gap-3 text-sm" aria-label="Map key">
          {CATEGORIES.map((c) => (
            <li key={c} className="flex items-center gap-1">
              <span className={`po-pin po-pin-${c} inline-block`} aria-hidden="true" />
              {CATEGORY_LABELS[c]}
            </li>
          ))}
        </ul>
        <p className="text-sm text-[#3d3832]">
          Map data from OpenStreetMap contributors. The points are also available as open data:{" "}
          <a className="font-semibold text-pine underline" href="/api/map/points.geojson">
            GeoJSON file
          </a>
          .
        </p>
      </section>

      <section aria-labelledby="list-heading" className="grid gap-3">
        <H levelOffset={1} id="list-heading" ref={listHeadingRef} tabIndex={-1} className="text-xl font-semibold text-navy">
          List of places{loading ? "" : ` (${shown.length})`}
        </H>
        <div className="grid max-w-md gap-1">
          <label htmlFor="map-search" className="font-semibold">
            Search the list
          </label>
          <p id="map-search-hint" className="text-sm text-[#3d3832]">
            Type a city or a name, such as Fort Wayne or clerk. The map shows the same places.
          </p>
          <input
            id="map-search"
            type="search"
            className={inputClass}
            value={query}
            maxLength={60}
            onChange={(e) => setQuery(e.target.value)}
            aria-describedby="map-search-hint"
            autoComplete="off"
          />
        </div>
        {loading ? <p role="status">Loading places...</p> : null}
        {!loading ? (
          <p aria-live="polite" className="text-sm">
            {shown.length === points.length
              ? `Showing all ${points.length} places.`
              : `Showing ${shown.length} of ${points.length} places.`}
            {shown.length === 0 ? " Try another search or choose All places." : ""}
          </p>
        ) : null}
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map((p) => (
            <li key={p.id} className="rounded-lg bg-white p-5 shadow-card">
              <H levelOffset={2} className="text-lg font-semibold text-navy">{p.name}</H>
              <p className="text-sm text-[#3d3832]">{CATEGORY_LABELS[p.category]}</p>
              <p className="mt-1">{[p.address, p.city].filter(Boolean).join(", ")}</p>
              {p.phone ? (
                <p>
                  <a className="font-semibold text-pine underline" href={`tel:${p.phone.replace(/[^0-9+]/g, "")}`}>
                    {p.phone}
                  </a>
                </p>
              ) : null}
              {p.notes ? <p className="mt-1 text-sm">{p.notes}</p> : null}
              <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
                {p.website ? (
                  <a className="inline-flex min-h-11 items-center font-semibold text-pine underline" href={p.website} target="_blank" rel="noopener noreferrer">
                    Website<span className="sr-only"> for {p.name} (opens in a new tab)</span>
                  </a>
                ) : null}
                <button
                  type="button"
                  id={showButtonId(p)}
                  className="inline-flex min-h-11 items-center font-semibold text-pine underline"
                  onClick={() => focusPoint(p)}
                  aria-label={`Show ${p.name} on the map`}
                >
                  Show on map
                </button>
              </div>
              <p className="mt-2 text-xs text-[#3d3832]">{sourceNote(p)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="add-heading" className="max-w-3xl rounded-lg bg-white p-5 shadow-card">
        <H levelOffset={1} id="add-heading" className="text-xl font-semibold text-navy">
          Suggest a place
        </H>
        <p className="mt-2 leading-relaxed">
          Do not include your own name, a home address, or a case number. Your suggestion is held for review and does not
          appear until a person approves it. We do not save your IP address.
        </p>
        <form onSubmit={onSubmit} noValidate className="mt-4 grid gap-4">
          <Field id="m-name" label="Name of the organization or place" error={err("name")}>
            <input
              id="m-name"
              className={inputClass}
              value={draft.name}
              maxLength={100}
              onChange={(e) => set("name", e.target.value)}
              aria-invalid={Boolean(err("name"))}
              aria-describedby={describe("m-name", "name")}
              autoComplete="off"
            />
          </Field>
          <Field id="m-cat" label="Type of place">
            <select id="m-cat" className={inputClass} value={draft.category} onChange={(e) => set("category", e.target.value as Category)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field id="m-address" label="Public street address" hint="The address the organization lists itself." error={err("address")}>
              <input
                id="m-address"
                className={inputClass}
                value={draft.address}
                maxLength={140}
                onChange={(e) => set("address", e.target.value)}
                aria-invalid={Boolean(err("address"))}
                aria-describedby={describe("m-address", "address", true)}
                autoComplete="off"
              />
            </Field>
            <Field id="m-city" label="City" error={err("city")}>
              <input
                id="m-city"
                className={inputClass}
                value={draft.city}
                maxLength={60}
                onChange={(e) => set("city", e.target.value)}
                aria-invalid={Boolean(err("city"))}
                aria-describedby={describe("m-city", "city")}
                autoComplete="off"
              />
            </Field>
            <Field id="m-web" label="Website (optional: you can leave it blank)" hint="Starts with https://" error={err("website")}>
              <input
                id="m-web"
                className={inputClass}
                value={draft.website}
                maxLength={200}
                inputMode="url"
                onChange={(e) => set("website", e.target.value)}
                aria-invalid={Boolean(err("website"))}
                aria-describedby={describe("m-web", "website", true)}
                autoComplete="off"
              />
            </Field>
            <Field id="m-phone" label="Office phone (optional: you can leave it blank)" error={err("phone")}>
              <input
                id="m-phone"
                className={inputClass}
                value={draft.phone}
                maxLength={20}
                inputMode="tel"
                onChange={(e) => set("phone", e.target.value)}
                aria-invalid={Boolean(err("phone"))}
                aria-describedby={describe("m-phone", "phone")}
                autoComplete="off"
              />
            </Field>
          </div>
          <Field id="m-notes" label="What do they help with? (optional: you can leave it blank)" hint="Up to 240 characters. No links or emails." error={err("notes")}>
            <textarea
              id="m-notes"
              className={inputClass}
              rows={3}
              value={draft.notes}
              maxLength={240}
              onChange={(e) => set("notes", e.target.value)}
              aria-invalid={Boolean(err("notes"))}
              aria-describedby={describe("m-notes", "notes", true)}
            />
          </Field>
          <fieldset className="grid gap-2 border border-ink/20 p-3">
            <legend className="px-1 font-semibold text-navy">Where is it?</legend>
            <p id="m-point-hint" className="text-sm text-[#3d3832]">
              Tap or click the spot on the map above, or type the latitude and longitude. On a keyboard, move the map
              until the cross in the middle is on the spot, then use the button below. A new pin shows what you picked.
            </p>
            <button
              type="button"
              className="min-h-11 justify-self-start border border-navy px-3 font-semibold text-navy hover:bg-sand"
              onClick={placeAtMapCenter}
              aria-describedby={centerError ? "m-center-err" : undefined}
            >
              Use the center of the map
            </button>
            {centerError ? (
              <p id="m-center-err" role="alert" className="text-sm font-semibold text-clay">
                {centerError}
              </p>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1">
                <label htmlFor="m-lat" className="font-semibold">
                  Latitude
                </label>
                <input
                  id="m-lat"
                  className={inputClass}
                  inputMode="decimal"
                  value={draft.lat}
                  onChange={(e) => set("lat", e.target.value)}
                  aria-invalid={Boolean(err("point"))}
                  aria-describedby={`m-point-hint${err("point") ? " m-point-err" : ""}`}
                  autoComplete="off"
                />
              </div>
              <div className="grid gap-1">
                <label htmlFor="m-lng" className="font-semibold">
                  Longitude
                </label>
                <input
                  id="m-lng"
                  className={inputClass}
                  inputMode="text"
                  value={draft.lng}
                  onChange={(e) => set("lng", e.target.value)}
                  aria-invalid={Boolean(err("point"))}
                  aria-describedby={`m-point-hint${err("point") ? " m-point-err" : ""}`}
                  autoComplete="off"
                />
              </div>
            </div>
            {err("point") ? (
              <p id="m-point-err" className="text-sm font-semibold text-clay">
                {err("point")}
              </p>
            ) : null}
          </fieldset>
          <div className="grid gap-1">
            <label className="flex min-h-11 items-start gap-3">
              <input
                id="m-home"
                type="checkbox"
                className="mt-1 size-5 shrink-0"
                checked={draft.notAResidence}
                onChange={(e) => set("notAResidence", e.target.checked)}
                aria-invalid={Boolean(err("notAResidence"))}
                aria-describedby={err("notAResidence") ? "m-home-err" : undefined}
              />
              <span>This is an organization or a public place. It is not a private home and not a confidential shelter.</span>
            </label>
            {err("notAResidence") ? (
              <p id="m-home-err" className="text-sm font-semibold text-clay">
                {err("notAResidence")}
              </p>
            ) : null}
          </div>
          {/* Honeypot. People never see this. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="m-company">Leave this empty</label>
            <input
              id="m-company"
              tabIndex={-1}
              autoComplete="off"
              value={draft.companyUrl}
              onChange={(e) => set("companyUrl", e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={sending}
              className="min-h-11 bg-pine px-5 font-semibold text-white hover:bg-navy disabled:opacity-60"
            >
              {sending ? "Sending..." : "Send for review"}
            </button>
            {Object.keys(errors).length > 0 ? (
              <p role="alert" className="font-semibold text-clay">
                Please fix the items marked above.
              </p>
            ) : null}
          </div>
          {result ? (
            <p role="status" className={result.ok ? "border-l-4 border-pine bg-sand p-3" : "border-l-4 border-clay bg-sand p-3 font-semibold"}>
              {result.message}
            </p>
          ) : null}
        </form>
      </section>
    </article>
  );
}
