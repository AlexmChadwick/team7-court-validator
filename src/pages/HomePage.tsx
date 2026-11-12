import { Link } from "react-router-dom";
import { usePageTitle } from "../lib/a11y";
import { Button } from "../components/ui/button";
import { usePetition } from "../state/store";

const CHECKS = [
  ["Relationship", "Whether the person you are filing about is family or household, when your ground needs that."],
  ["Ground", "Whether the ground you checked matches the acts you describe."],
  ["Each incident", "A date, a place, and what the person did, in your own words."],
  ["Secondhand stories", "Whether you saw it yourself or were told about it."],
  ["County", "Whether the county you file in is one the form allows."],
  ["Immediate order", "Whether an emergency order is even available for what you describe."],
];

export function HomePage() {
  usePageTitle("Start");
  const { startFresh } = usePetition();
  return (
    <div className="grid gap-12">
      <section className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-pine">
          Indiana protection-order petition check
        </p>
        <h1 className="mt-2 text-3xl font-semibold leading-tight text-navy sm:text-4xl">
          Look over a petition before you file it.
        </h1>
        <p className="mt-4 text-lg leading-relaxed">
          Check a finished Petition for an Order for Protection, Indiana form PO-0100. After the
          read, this tool points out gaps the court’s own instructions list as common reasons an
          emergency order is denied. It does not tell you whether a judge will sign an order.
        </p>
      </section>

      <section aria-labelledby="ways-in">
        <h2 id="ways-in" className="text-2xl font-semibold text-navy">
          Two ways to start
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <article className="flex flex-col rounded-lg bg-white p-6 shadow-card">
            <h3 className="text-xl font-semibold text-navy">You have a filled-in PO-0100</h3>
            <p className="mt-2 flex-1 leading-relaxed">
              Open the PDF, or a photo or scan of the paper form. It is read on this device and the
              check runs right away.
            </p>
            <Link
              to="/upload"
              replace
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded bg-pine px-5 py-3 text-lg font-semibold text-white hover:bg-navy sm:self-start"
            >
              Check my finished petition
            </Link>
          </article>
          <article className="flex flex-col rounded-lg bg-white p-6 shadow-card">
            <h3 className="text-xl font-semibold text-navy">You have not filled it in yet</h3>
            <p className="mt-2 flex-1 leading-relaxed">
              Answer the same questions the form asks, one step at a time, then see the check.
            </p>
            <Button size="lg" variant="secondary" className="mt-5 sm:self-start" onClick={startFresh}>
              Answer the questions instead
            </Button>
          </article>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#3d4551]">
          Use made-up names. Do not type a real address, Social Security number, or date of birth.
          Answers stay in this tab’s memory only. Refreshing the page erases them, unless you opened
          a built-in practice link.
        </p>
      </section>

      <section aria-labelledby="what-it-checks">
        <h2 id="what-it-checks" className="text-2xl font-semibold text-navy">
          What it checks
        </h2>
        <ul className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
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
      </section>

      <section className="grid gap-6 rounded-lg bg-[#e8eef5] p-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold text-navy">What it will not do</h2>
          <p className="mt-2 text-sm leading-relaxed">
            It gives no legal advice. It does not file anything. It does not predict a judge. Court
            staff cannot give legal advice either. An advocate can.
          </p>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-navy">When you are unsure</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Stop and talk with a domestic-violence advocate or call the statewide hotline. The{" "}
            <Link className="font-semibold text-pine underline" to="/help" replace>
              Get help
            </Link>{" "}
            page lists the numbers printed by the courts.
          </p>
        </div>
      </section>
    </div>
  );
}
