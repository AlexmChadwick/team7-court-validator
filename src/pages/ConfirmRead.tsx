import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { ReadField } from "../import/fields";
import { applyFieldEdits, recordFromReadings, recordToPetition } from "../import/fields";
import {
  LOOKS_RIGHT_LABEL,
  NEXT_FIELD_LABEL,
  RUN_CHECK_LABEL,
  confirmSections,
  fieldInputId,
  fieldWarning,
  needsCheck,
  nextFieldToCheck,
  pendingCheckCount,
  prefersReducedMotion,
  sourceTag,
} from "../import/confirm";
import { H } from "../components/heading-level";
import { Button } from "../components/ui/button";
import { cn } from "../lib/cn";

export interface ConfirmPage {
  url: string;
}

export interface ConfirmReadProps {
  fileName: string;
  pages: ConfirmPage[];
  readings: ReadField[];
  onRun: (readings: ReadField[]) => void;
  notice?: string;
}

export function ConfirmRead({ fileName, pages, readings, onRun, notice }: ConfirmReadProps) {
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [activeName, setActiveName] = useState<string | undefined>();
  const [pageIndex, setPageIndex] = useState(0);
  const current = useMemo(() => applyFieldEdits(readings, edits), [readings, edits]);
  const sections = useMemo(
    () => confirmSections(current, { flagFrom: readings, confirmed }),
    [current, readings, confirmed],
  );
  const pending = pendingCheckCount(readings, confirmed);
  const active = current.find((field) => field.name === activeName);

  useEffect(() => {
    if (active?.box && pages.length > 0) {
      const next = Math.min(Math.max(active.box.page, 0), pages.length - 1);
      setPageIndex(next);
    }
  }, [active, pages.length]);

  function focusField(name: string) {
    setActiveName(name);
    document.getElementById(fieldInputId(name))?.focus();
  }

  function goToNextField(from = activeName) {
    const next = nextFieldToCheck(readings, confirmed, from);
    if (next) focusField(next);
  }

  function onFieldEnter(name: string) {
    goToNextField(name);
  }

  function run() {
    onRun(current);
  }

  return (
    <div className="grid gap-4" data-testid="confirm-read">
      <header>
        <H className="text-3xl font-semibold text-navy sm:text-4xl">Check what we read</H>
        <p className="mt-2 text-sm leading-relaxed [overflow-wrap:anywhere]">File: {fileName}</p>
        <p className="mt-2 leading-relaxed">
          Compare each value with the page image. Low confidence and empty required fields are listed first.
        </p>
        {notice ? (
          <p role="status" className="mt-2 border-l-4 border-[#ffbe2e] bg-white px-3 py-2 text-sm">
            {notice}
          </p>
        ) : null}
      </header>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start" data-testid="confirm-columns">
        <PageViewer
          pages={pages}
          pageIndex={pageIndex}
          onPage={setPageIndex}
          readings={current}
          activeName={activeName}
          onSelectField={(name) => {
            setActiveName(name);
            document.getElementById(fieldInputId(name))?.focus();
          }}
        />
        <div className="grid gap-4">
          {sections.map((section) => (
            <section key={section.id} className="rounded-lg bg-white p-4 shadow-card" aria-labelledby={`confirm-${section.id}`}>
              <H levelOffset={1} id={`confirm-${section.id}`} className="text-lg font-semibold text-navy">
                {section.title}
                {section.status ? (
                  <>
                    {" "}
                    <span role="status">({section.status})</span>
                  </>
                ) : null}
              </H>
              <ol className="mt-3 grid gap-3">
                {section.fields.map((field) => (
                  <FieldRow
                    key={field.name}
                    field={field}
                    flagged={needsCheck(readings.find((item) => item.name === field.name) ?? field) && !confirmed.has(field.name)}
                    confirmed={confirmed.has(field.name)}
                    active={activeName === field.name}
                    onFocus={() => setActiveName(field.name)}
                    onChange={(value) => setEdits((currentEdits) => ({ ...currentEdits, [field.name]: value }))}
                    onEnter={() => onFieldEnter(field.name)}
                    onToggle={() =>
                      setConfirmed((set) => {
                        const next = new Set(set);
                        if (next.has(field.name)) next.delete(field.name);
                        else next.add(field.name);
                        return next;
                      })
                    }
                  />
                ))}
              </ol>
            </section>
          ))}
          <div className="sticky bottom-0 z-10 border-t border-sand bg-[#f0f4f8] py-3">
            {pending > 0 ? (
              <p className="mb-2 text-sm text-[#3d4551]">
                {pending} low-confidence or empty required {pending === 1 ? "field has" : "fields have"} not been marked
                as looking right. You can still run the check.
              </p>
            ) : (
              <p className="mb-2 text-sm text-[#3d4551]">You can run the check when you are ready.</p>
            )}
            <div className="flex flex-wrap gap-3">
              {pending > 0 ? (
                <Button type="button" variant="secondary" onClick={() => goToNextField()}>
                  {NEXT_FIELD_LABEL}
                </Button>
              ) : null}
              <Button onClick={run}>{RUN_CHECK_LABEL}</Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RowProps {
  field: ReadField;
  flagged: boolean;
  confirmed: boolean;
  active: boolean;
  onFocus: () => void;
  onChange: (value: string) => void;
  onEnter: () => void;
  onToggle: () => void;
}

function FieldRow({ field, flagged, confirmed, active, onFocus, onChange, onEnter, onToggle }: RowProps) {
  const warning = fieldWarning(field);
  const warningId = warning ? `${fieldInputId(field.name)}-warning` : undefined;
  const long = field.name.endsWith("What") || field.name.endsWith("Note") || field.name.startsWith("Detail");
  return (
    <li
      data-testid={`confirm-row-${field.name}`}
      data-flagged={flagged ? "true" : "false"}
      className={cn(
        "rounded border p-3",
        flagged ? "border-clay bg-[#fdf1f1]" : "border-sand bg-white",
        active && "ring-2 ring-pine",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={fieldInputId(field.name)} className="font-semibold text-navy">
          {field.label}
        </label>
        <span className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#3d4551]">
          <span>{sourceTag(field.source)}</span>
          {field.source !== "missing" ? <span>{field.confidence}</span> : null}
        </span>
      </div>
      {long ? (
        <textarea
          id={fieldInputId(field.name)}
          className="mt-2 min-h-24 w-full rounded border border-[#71767a] px-2 py-1"
          value={field.value}
          aria-invalid={flagged || undefined}
          aria-describedby={warningId}
          onFocus={onFocus}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          id={fieldInputId(field.name)}
          className="mt-2 min-h-11 w-full rounded border border-[#71767a] px-2"
          value={field.value}
          aria-invalid={flagged || undefined}
          aria-describedby={warningId}
          onFocus={onFocus}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            onEnter();
          }}
        />
      )}
      {warning ? (
        <p id={warningId} className="mt-1 text-sm text-clay">
          {warning}
        </p>
      ) : null}
      <label className="mt-2 flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={confirmed} onChange={onToggle} />
        {LOOKS_RIGHT_LABEL}
      </label>
    </li>
  );
}

interface ViewerProps {
  pages: ConfirmPage[];
  pageIndex: number;
  onPage: (index: number) => void;
  readings: ReadField[];
  activeName?: string;
  onSelectField: (name: string) => void;
}

function PageViewer({ pages, pageIndex, onPage, readings, activeName, onSelectField }: ViewerProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const scaleRef = useRef(scale);
  const offsetRef = useRef(offset);
  scaleRef.current = scale;
  offsetRef.current = offset;
  const page = pages[pageIndex];
  const boxes = readings.filter((field) => field.box && field.box.page === pageIndex && field.source !== "missing");
  const active = readings.find((field) => field.name === activeName && field.box?.page === pageIndex)?.box;
  const reduceMotion = prefersReducedMotion();

  useEffect(() => {
    if (!active || !stage.current) return;
    const view = stage.current;
    const nextScale = Math.min(2.4, Math.max(1.2, 0.7 / Math.max(active.w, active.h, 0.08)));
    const cx = (active.x + active.w / 2) * view.clientWidth;
    const cy = (active.y + active.h / 2) * view.clientHeight;
    setScale(nextScale);
    setOffset({
      x: view.clientWidth / 2 - cx * nextScale,
      y: view.clientHeight / 2 - cy * nextScale,
    });
  }, [activeName, pageIndex, active?.x, active?.y, active?.w, active?.h]);

  useEffect(() => {
    const view = stage.current;
    if (!view) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = view.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
      const scaleNow = scaleRef.current;
      const offsetNow = offsetRef.current;
      const next = Math.min(4, Math.max(1, scaleNow * factor));
      setScale(next);
      setOffset({
        x: px - (px - offsetNow.x) * (next / scaleNow),
        y: py - (py - offsetNow.y) * (next / scaleNow),
      });
    };
    view.addEventListener("wheel", onWheel, { passive: false });
    return () => view.removeEventListener("wheel", onWheel);
  }, [pages.length]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest("[data-testid^='confirm-box-']")) return;
    drag.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    setOffset({
      x: drag.current.ox + (event.clientX - drag.current.x),
      y: drag.current.oy + (event.clientY - drag.current.y),
    });
  }

  function onPointerUp() {
    drag.current = null;
  }

  if (pages.length === 0) {
    return (
      <div className="sticky top-0 z-10 rounded-lg bg-white p-4 shadow-card lg:top-4">
        <p className="text-sm text-[#3d4551]">No page image is available. You can still check the values.</p>
      </div>
    );
  }

  return (
    <div className="sticky top-0 z-10 rounded-lg bg-white p-3 shadow-card lg:top-4">
      {pages.length > 1 ? (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-navy">
            Page {pageIndex + 1} of {pages.length}
          </p>
          <Button variant="secondary" disabled={pageIndex === 0} onClick={() => onPage(pageIndex - 1)}>
            Previous page
          </Button>
          <Button variant="secondary" disabled={pageIndex >= pages.length - 1} onClick={() => onPage(pageIndex + 1)}>
            Next page
          </Button>
        </div>
      ) : null}
      <div
        ref={stage}
        data-testid="confirm-page"
        className="relative max-h-48 overflow-hidden bg-[#dfe1e2] lg:max-h-[70vh]"
        style={{ touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className="relative origin-top-left"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: reduceMotion ? "none" : "transform 120ms ease-out",
          }}
        >
          {page ? (
            <img src={page.url} alt={`Uploaded petition, page ${pageIndex + 1}`} className="block h-auto w-full select-none" draggable={false} />
          ) : null}
          {boxes.map((field) => {
            const box = field.box;
            if (!box) return null;
            const isActive = field.name === activeName;
            return (
              <button
                key={field.name}
                type="button"
                data-testid={`confirm-box-${field.name}`}
                aria-label={`${field.label} on the page`}
                className={cn(
                  "absolute border-2 bg-pine/10",
                  isActive ? "border-pine bg-pine/20" : "border-transparent hover:border-pine",
                )}
                style={{
                  left: `${box.x * 100}%`,
                  top: `${box.y * 100}%`,
                  width: `${box.w * 100}%`,
                  height: `${box.h * 100}%`,
                }}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectField(field.name);
                }}
              />
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-xs text-[#3d4551]">Scroll to zoom. Drag to move. Click a box to open its field.</p>
    </div>
  );
}

export function petitionFromConfirm(readings: ReadField[]) {
  return recordToPetition(recordFromReadings(readings), "Uploaded petition", { trackReads: true });
}
