import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import {
  CountyStep,
  GroundsStep,
  IncidentsStep,
  KnowledgeStep,
  PeopleStep,
  RelationshipStep,
  ReliefStep,
  ReviewStep,
} from "./review-steps";
import { useFocusHeading, usePageTitle } from "../lib/a11y";
import { cn } from "../lib/cn";
import { CLARITY_NOTICE } from "../clarity/review";
import { IN_APP_NAVIGATE_OPTIONS } from "../lib/safety";
import { presenceLabel } from "../domain/labels";
import type { Presence } from "../domain/types";
import { usePetition } from "../state/store";

const STEP_WIDTH = [
  "w-[12.5%]",
  "w-1/4",
  "w-[37.5%]",
  "w-1/2",
  "w-[62.5%]",
  "w-3/4",
  "w-[87.5%]",
  "w-full",
] as const;

const STEPS = [
  { id: "people", short: "People", title: "Who is this about?" },
  { id: "relationship", short: "Relationship", title: "How do you know the respondent?" },
  { id: "grounds", short: "Grounds", title: "Why are you asking for an order?" },
  { id: "incidents", short: "Incidents", title: "What happened?" },
  { id: "relief", short: "Requests", title: "What do you want the court to order?" },
  { id: "county", short: "County", title: "Where would you file?" },
  { id: "knowledge", short: "How you know", title: "How do you know these facts?" },
  { id: "review", short: "Review", title: "Read your practice answers" },
] as const;

/** Where a value in the read-out came from, in words a filer knows. */
export function sourceLabel(source: string): string {
  if (source === "form-field") return "Fillable form box";
  if (source === "text") return "Printed text";
  if (source === "ocr") return "Scanned picture";
  return "Not found";
}

function displayRead(value: string, source: string): string {
  if (!value.trim() || source === "missing") return "Not found";
  if (value === "i-was-there" || value === "someone-else" || value === "unsure") {
    return presenceLabel(value as Presence);
  }
  if (value === "yes") return "Yes";
  if (value === "no") return "No";
  return value;
}

function confidenceLabel(confidence: string): string {
  if (confidence === "high") return "High";
  if (confidence === "medium") return "Medium";
  if (confidence === "low") return "Low";
  return "None";
}

export function ReviewPage() {
  usePageTitle("Practice check");
  const navigate = useNavigate();
  const {
    petition,
    step,
    setStep,
    update,
    updateIncident,
    addIncident,
    removeIncident,
    startFresh,
    importReport,
  } = usePetition();
  const index = Math.min(Math.max(step, 0), STEPS.length - 1);
  const current = STEPS[index];
  const headingRef = useFocusHeading(current.id);

  function go(next: number) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Practice check steps" className="no-print lg:sticky lg:top-36 lg:self-start">
        <ol className="flex flex-wrap gap-2 lg:grid">
          {STEPS.map((item, itemIndex) => (
            <li key={item.id}>
              <button
                type="button"
                className={cn(
                  "min-h-11 w-full whitespace-nowrap border border-ink/15 px-3 py-2 text-left text-sm font-semibold",
                  itemIndex === index ? "border-l-4 border-l-pine bg-white text-navy" : "bg-white text-ink",
                )}
                aria-current={itemIndex === index ? "step" : undefined}
                onClick={() => go(itemIndex)}
              >
                {itemIndex + 1}. {item.short}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (index === STEPS.length - 1) {
            navigate("/results", IN_APP_NAVIGATE_OPTIONS);
            return;
          }
          go(index + 1);
        }}
      >
        <p className="text-sm font-semibold text-pine">
          Step {index + 1} of {STEPS.length}
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-semibold leading-tight text-navy outline-none"
        >
          {current.title}
        </h1>
        {petition.formRecognized === false ? (
          <div className="border-l-4 border-clay bg-white p-4" role="status">
            <h2 className="text-xl font-semibold text-navy">We could not recognize this as form PO-0100</h2>
            <p className="mt-2 leading-relaxed">
              Too little of the July 2026 form was readable, so it will not be scored as a listed denial
              reason. Use the questions on this page, or start them over with a blank practice petition.
            </p>
            <Button type="button" className="mt-3" onClick={startFresh}>
              Answer the questions instead
            </Button>
          </div>
        ) : null}
        {importReport ? (
          <section className="border border-ink/15 bg-white p-4" aria-labelledby="read-heading">
            <h2 id="read-heading" className="text-2xl font-semibold text-navy">
              Here&apos;s what we read
            </h2>
            <p className="mt-2 text-sm leading-relaxed">
              File: {importReport.fileName}. Fix anything we read wrong, then check again. The check
              runs after the last step. Changes here do not edit your file.
            </p>
            {importReport.warnings.map((warning) => (
              <p key={warning} className="mt-2 border-l-4 border-[#ffbe2e] bg-white px-3 py-2 text-sm">
                {warning}
              </p>
            ))}
            {importReport.missing.length > 0 ? (
              <div className="mt-3">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-[#3d4551]">
                  Not found
                </h3>
                <ul className="mt-1 list-disc pl-5 text-sm">
                  {importReport.missing.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div
              className="mt-3 max-h-80 overflow-auto border border-ink/10"
              tabIndex={0}
              role="region"
              aria-label="Fields read from the file"
            >
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">Fields read from the file</caption>
                <thead className="bg-sand">
                  <tr>
                    <th scope="col" className="p-2 font-semibold">Field</th>
                    <th scope="col" className="p-2 font-semibold">Read as</th>
                    <th scope="col" className="p-2 font-semibold">Source</th>
                    <th scope="col" className="p-2 font-semibold">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {importReport.readings
                    .filter((field) => field.value.trim() !== "" || field.source === "missing")
                    .map((field) => (
                      <tr key={field.name} className="border-t border-ink/10 align-top">
                        <th className="p-2 font-medium" scope="row">
                          {field.label}
                        </th>
                        <td className="p-2">{displayRead(field.value, field.source)}</td>
                        <td className="p-2">{sourceLabel(field.source)}</td>
                        <td className="p-2">{confidenceLabel(field.confidence)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
        <div
          aria-hidden="true"
          className="h-2 overflow-hidden bg-sand"
        >
          <div className={cn("h-full bg-pine", STEP_WIDTH[index])} />
        </div>
        {current.id === "people" ? <PeopleStep petition={petition} update={update} /> : null}
        {current.id === "relationship" ? (
          <RelationshipStep petition={petition} update={update} />
        ) : null}
        {current.id === "grounds" ? <GroundsStep petition={petition} update={update} /> : null}
        {current.id === "incidents" ? (
          <IncidentsStep
            petition={petition}
            updateIncident={updateIncident}
            addIncident={addIncident}
            removeIncident={removeIncident}
          />
        ) : null}
        {current.id === "relief" ? <ReliefStep petition={petition} update={update} /> : null}
        {current.id === "county" ? <CountyStep petition={petition} update={update} /> : null}
        {current.id === "knowledge" ? <KnowledgeStep petition={petition} update={update} /> : null}
        {current.id === "review" ? <ReviewStep petition={petition} /> : null}
        {index === STEPS.length - 1 ? (
          <p className="text-sm leading-relaxed">{CLARITY_NOTICE}</p>
        ) : null}
        <div className="no-print flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button variant="secondary" onClick={() => go(index - 1)} disabled={index === 0}>
            Back
          </Button>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="quiet"
              onClick={() => {
                if (window.confirm("Erase these practice answers?")) startFresh();
              }}
            >
              Start over
            </Button>
            <Button type="submit" size="lg">
              {index === STEPS.length - 1 ? "Check this petition" : "Continue"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
