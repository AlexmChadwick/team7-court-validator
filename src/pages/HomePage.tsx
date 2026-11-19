import { Link } from "react-router-dom";
import { usePageTitle } from "../lib/a11y";
import { Button } from "../components/ui/button";
import { usePetition } from "../state/store";

const CHECKS = [
  ["Relationship", "Is the person family or household, if your ground needs that?"],
  ["Ground", "Does the ground you checked match what you describe?"],
  ["Each incident", "Is there a date, a place, and what the person did, in your own words?"],
  ["Secondhand stories", "Did you see it yourself, or were you told?"],
  ["County", "Is it a county the form allows?"],
  ["Immediate order", "Is an emergency order available for what you describe?"],
];

export function HomePage() {
  usePageTitle("Start");
  const { startFresh } = usePetition();
  return (
    <div className="grid gap-12">
      <section className="max-w-3xl">
        <h1 className="text-3xl font-semibold leading-tight text-navy sm:text-4xl">
          Check your petition before you file it.
        </h1>
        <p className="mt-3 text-lg font-semibold leading-relaxed text-pine">
          For people filing for a protective order in Indiana.
        </p>
        <p className="mt-3 leading-relaxed">
          We point out gaps the court’s instructions list as common reasons an emergency order is
          denied. We cannot tell you if a judge will sign an order. We do not file anything.
        </p>
      </section>

      <section aria-labelledby="ways-in">
        <h2 id="ways-in" className="text-2xl font-semibold text-navy">
          Pick a way to start
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <article className="flex flex-col rounded-lg bg-white p-6 shadow-card">
            <h3 className="text-xl font-semibold text-navy">Your PO-0100 is filled in</h3>
            <p className="mt-2 flex-1 leading-relaxed">
              Add the PDF, or a photo or scan of the paper form. The check runs right away.
            </p>
            <Link
              to="/upload"
              replace
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded bg-pine px-5 py-3 text-lg font-semibold text-white hover:bg-navy sm:self-start"
            >
              Check your petition
            </Link>
          </article>
          <article className="flex flex-col rounded-lg bg-white p-6 shadow-card">
            <h3 className="text-xl font-semibold text-navy">You have not filled it in yet</h3>
            <p className="mt-2 flex-1 leading-relaxed">
              Answer one topic at a time and see the check as you go. Then download the official
              PO-0100 with your answers filled in.
            </p>
            <Button size="lg" variant="secondary" className="mt-5 sm:self-start" onClick={startFresh}>
              Fill out your petition
            </Button>
          </article>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#3d4551]">
          Do not type a Social Security number, birth date, or private home address here. Those go
          on the confidential form, PO-0104. Your answers stay in this browser tab and are erased
          when you refresh or use Quick exit. The automatic AI review receives only redacted text.
        </p>
      </section>

      <section aria-labelledby="what-it-checks">
        <h2 id="what-it-checks" className="text-2xl font-semibold text-navy">
          What we check
        </h2>
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-pine">
            See the six things
          </summary>
        <ul className="mt-2 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {CHECKS.map(([name, text]) => (
            <li key={name} className="flex gap-3">
              <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false" className="mt-0.5 size-5 shrink-0">
                <circle cx="10" cy="10" r="9" fill="#e8f1fa" />
                <path d="M6 10.3l2.6 2.6L14 7.5" fill="none" stroke="#005ea2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p className="leading-relaxed">
                <span className="font-semibold text-navy">{name}.</span> {text}
              </p>
            </li>
          ))}
        </ul>
        </details>
      </section>

      <section className="rounded-lg bg-[#e8eef5] p-6">
        <h2 className="text-lg font-semibold text-navy">Not sure what to do?</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Talk with a domestic-violence advocate or call the statewide hotline. Court staff cannot
          give legal advice, but an advocate can. The{" "}
          <Link className="font-semibold text-pine underline" to="/help" replace>
            Get help
          </Link>{" "}
          page lists the numbers the courts print.
        </p>
      </section>
    </div>
  );
}
