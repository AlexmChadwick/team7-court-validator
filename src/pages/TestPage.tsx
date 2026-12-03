import { Link } from "react-router-dom";
import { H } from "../components/heading-level";
import { usePageTitle } from "../lib/a11y";
import { usePetition } from "../state/store";

export const SITE_URL = "https://po-checker.chadwicklabs.com";
export const SAMPLE_PETITION_PATH = "/samples/sample-petition-casey.pdf";
export const WRONG_DOCUMENT_PATH = "/samples/wrong-document-garden-flyer.pdf";

/** A short card for people trying the tool in a user testing session. Not linked from the home page body. */
export function TestPage() {
  usePageTitle("For testers");
  const { openSample } = usePetition();
  return (
    <article className="grid max-w-3xl gap-6" data-testid="tester-card">
      <header>
        <H className="text-3xl font-semibold text-navy">For testers</H>
        <p className="mt-3 leading-relaxed">
          Thank you for trying Petition Checker. It is a student project, not an official court site.
        </p>
        <p className="mt-2 leading-relaxed">
          Address:{" "}
          <a className="font-semibold text-pine underline [overflow-wrap:anywhere]" href={SITE_URL}>
            {SITE_URL}
          </a>
        </p>
      </header>

      <section className="rounded-lg bg-white p-5 shadow-card">
        <H levelOffset={1} className="text-xl font-semibold text-navy">Before you start</H>
        <ul className="mt-3 grid list-disc gap-2 pl-5 leading-relaxed">
          <li>
            <strong>Use made-up names and details, not real ones.</strong> Do not type a real story.
          </li>
          <li>
            Pick one way to start: upload a finished petition (PDF, JPG, or PNG) <strong>or</strong> answer the
            questions. You do not need to do both.
          </li>
          <li>Quick exit takes you to a weather site and clears your answers. Come back with the address above.</li>
        </ul>
      </section>

      <section className="rounded-lg bg-white p-5 shadow-card" data-testid="tester-files">
        <H levelOffset={1} className="text-xl font-semibold text-navy">Test files</H>
        <p className="mt-2 leading-relaxed">Both are fictional. Every name, place, and number is made up.</p>
        <ul className="mt-3 grid list-disc gap-2 pl-5 leading-relaxed">
          <li>
            <a className="font-semibold text-pine underline" href={SAMPLE_PETITION_PATH} download>
              Sample petition (PDF)
            </a>
            : a filled PO-0100 for Casey Nguyen.
          </li>
          <li>
            <a className="font-semibold text-pine underline" href={WRONG_DOCUMENT_PATH} download>
              Garden flyer (PDF)
            </a>
            : one page that is not a petition, to see what happens with the wrong document.
          </li>
        </ul>
      </section>

      <section className="rounded-lg bg-white p-5 shadow-card">
        <H levelOffset={1} className="text-xl font-semibold text-navy">What to try</H>
        <ol className="mt-3 grid list-decimal gap-2 pl-5 leading-relaxed">
          <li>Look at the home page for 10 seconds. Say what you think this tool does.</li>
          <li>Choose Upload a finished petition and upload the sample petition above.</li>
          <li>Read the results. Pick one yellow item and say what you think it means.</li>
          <li>Use Fix what we read to change one answer, then open 13. Review to see the updated check.</li>
          <li>From the site links at the bottom, choose Upload a finished petition and upload the garden flyer. Say what the site tells you.</li>
          <li>Go to the home page and choose Fill out your petition. If old answers show, press Start over. Answer with made-up details until you reach Review.</li>
          <li>Find where to get help from a person, and find Quick exit.</li>
          <li>Tell us what was confusing and what you would change.</li>
        </ol>
        <p className="mt-3 text-sm leading-relaxed">
          Cannot download files?{" "}
          <Link
            className="font-semibold text-pine underline"
            to="/results?sample=dana"
            replace
            onClick={(event) => {
              // The store reads ?sample= only when the app first loads, so load the story here.
              event.preventDefault();
              openSample("dana", "results");
            }}
          >
            Open a fictional example
          </Link>
          .
        </p>
      </section>

      <p>
        <Link className="font-semibold text-pine underline" to="/" replace>
          Go to the home page to start
        </Link>
      </p>
    </article>
  );
}
