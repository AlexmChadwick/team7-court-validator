import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { usePetition } from "../state/store";
import { Button } from "./ui/button";

/**
 * Full-screen notice shown on every full page load. Nothing is stored on the device, so there is no "seen" flag. The footer reopens it.
 * The rest of the page is inert while it is open (see Shell), and Tab stays inside the dialog.
 */
export function NoticeDialog({ onContinue, onNavigate = onContinue }: { onContinue: () => void; onNavigate?: () => void }) {
  const { quickExit } = usePetition();
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => dialogRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus(), []);
  useEffect(() => {
    const root = document.documentElement;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      root.style.overflow = previousRootOverflow;
      document.body.style.overflow = previousBodyOverflow;
    };
  }, []);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      // Esc never dismisses the notice. It is left unhandled so the page-wide Quick exit key still sees it.
      return;
    }
    if (event.key !== "Tab") return;
    const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>("a[href], button") ?? []);
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-navy/80 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        data-notice=""
        aria-modal="true"
        aria-labelledby="notice-title"
        aria-describedby="notice-body"
        onKeyDown={onKeyDown}
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-lg bg-white p-6 shadow-card sm:p-8"
      >
        <h2 id="notice-title" className="text-2xl font-semibold text-navy">
          Before you start
        </h2>
        <div id="notice-body" className="mt-3 grid gap-3 leading-relaxed">
          <p>
            Petition Checker is not an official Indiana court site or court form service. It does
            not give legal advice.
          </p>
          <p>
            It helps you check a finished PO-0100 for gaps, or fill one out step by step. You turn it
            in yourself to your county clerk.
          </p>
          <p>
            Your file is read on this device, and the filled PDF is made on this device. Answers leave
            this device only when the review runs on Results or on the form&apos;s Review step: then a
            redacted copy goes to an outside AI service, which may keep it under its standard terms.
            Redaction can miss some details.
          </p>
          <p>
            If you want to talk with a person, help from a person is available.{" "}
            <Link to="/help" replace className="font-semibold text-pine underline" onClick={onNavigate}>
              See advocate and legal help
            </Link>
            .
          </p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button data-autofocus size="lg" onClick={onContinue}>
            I understand, continue
          </Button>
          <Button variant="exit" onClick={quickExit}>
            Quick exit
          </Button>
        </div>
      </div>
    </div>
  );
}
