import { Link } from "react-router-dom";
import { SAMPLES } from "../domain/samples";
import { usePageTitle } from "../lib/a11y";
import { Button } from "../components/ui/button";
import { usePetition } from "../state/store";

export function HomePage() {
  usePageTitle("Start");
  const { openSample, startFresh } = usePetition();
  return (
    <div className="grid gap-8">
      <section className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-pine">
          Indiana protection-order practice check
        </p>
        <h1 className="mt-2 text-4xl font-semibold leading-tight text-navy">
          Look over a petition before you file it.
        </h1>
        <p className="mt-4 leading-relaxed">
          Check a finished Petition for an Order for Protection, Indiana form PO-0100. After the
          read, this tool points out gaps the court’s own instructions list as common reasons an
          emergency order is denied. It does not tell you whether a judge will sign an order.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            to="/upload"
            replace
            className="inline-flex min-h-11 items-center justify-center bg-pine px-4 py-3 font-semibold text-white"
          >
            Check my finished petition
          </Link>
          <Button size="lg" variant="secondary" onClick={startFresh}>
            Answer the questions instead
          </Button>
        </div>
        <p className="mt-4 text-sm text-[#3d3832]">
          Use made-up names. Do not type a real address, Social Security number, or date of birth.
          Answers stay in this tab’s memory only. Refreshing the page erases them, unless you opened
          a built-in practice link.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <article className="border border-ink/15 bg-white p-4">
          <h2 className="text-xl font-semibold text-navy">What it checks</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Relationship, the ground you select, each incident’s date, place, and acts, secondhand
            stories, the county, and whether an immediate order is even available.
          </p>
        </article>
        <article className="border border-ink/15 bg-white p-4">
          <h2 className="text-xl font-semibold text-navy">What it will not do</h2>
          <p className="mt-2 text-sm leading-relaxed">
            It gives no legal advice. It does not file anything. It does not predict a judge. Court
            staff cannot give legal advice either. An advocate can.
          </p>
        </article>
        <article className="border border-ink/15 bg-white p-4">
          <h2 className="text-xl font-semibold text-navy">When you are unsure</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Stop and talk with a domestic-violence advocate or call the statewide hotline. The{" "}
            <Link className="font-semibold text-pine underline" to="/help" replace>
              Get help
            </Link>{" "}
            page lists the numbers printed by the courts.
          </p>
        </article>
      </section>

      <section>
        <h2 className="text-2xl font-semibold text-navy">Practice petitions</h2>
        <p className="mt-2 max-w-3xl text-sm text-[#3d3832]">
          These four stories are made up for class. They are not real cases. Dana is a person who
          describes one stalking incident. The checker flags that.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {SAMPLES.map((sample) => (
            <article key={sample.id} className="flex flex-col border border-ink/15 bg-white p-4">
              <h3 className="text-xl font-semibold text-navy">{sample.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed">{sample.summary}</p>
              <p className="mt-2 text-sm font-medium text-pine">{sample.lesson}</p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <Button onClick={() => openSample(sample.id, "results")}>See the flags</Button>
                <Button variant="secondary" onClick={() => openSample(sample.id, "check")}>
                  Walk through it
                </Button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
