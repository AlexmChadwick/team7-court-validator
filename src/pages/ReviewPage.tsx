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
import { IN_APP_NAVIGATE_OPTIONS } from "../lib/safety";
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
  } = usePetition();
  const index = Math.min(Math.max(step, 0), STEPS.length - 1);
  const current = STEPS[index];
  const headingRef = useFocusHeading(current.id);

  function go(next: number) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Form sections" className="no-print lg:sticky lg:top-36 lg:self-start">
        <ol className="flex flex-wrap gap-2 lg:grid">
          {STEPS.map((item, itemIndex) => (
            <li key={item.id}>
              <button
                type="button"
                className={cn(
                  "min-h-11 whitespace-nowrap rounded-full px-3 py-2 text-left text-sm font-semibold",
                  itemIndex === index ? "bg-pine text-white" : "bg-white text-ink",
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
          className="font-serif text-4xl leading-tight outline-none"
        >
          {current.title}
        </h1>
        <div
          aria-hidden="true"
          className="h-2 overflow-hidden rounded-full bg-sand"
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
