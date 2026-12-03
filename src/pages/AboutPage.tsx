import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { H } from "../components/heading-level";
import { RULE_CATALOG } from "../domain/catalog";
import { severityLabel } from "../domain/labels";
import { usePageTitle } from "../lib/a11y";
import { usePetition } from "../state/store";
import { CopyButton } from "../components/CopyButton";
import { SeverityLegend } from "./severity-legend";

const MCP_URL = "https://po-checker.chadwicklabs.com/mcp";
const CURSOR_SNIPPET = JSON.stringify({ mcpServers: { "po-checker": { url: MCP_URL } } }, null, 2);
const VSCODE_SNIPPET = JSON.stringify({ servers: { "po-checker": { type: "http", url: MCP_URL } } }, null, 2);

export function AboutPage({ embedded = false }: { embedded?: boolean }) {
  usePageTitle("About", !embedded);
  const { openSample } = usePetition();
  const { hash } = useLocation();
  useEffect(() => {
    if (embedded || hash !== "#mcp") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("mcp")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [hash, embedded]);
  return (
    <article className="grid max-w-3xl gap-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-pine">
          Northeastern University · AI for Impact · Team 7
        </p>
        <H className="mt-2 text-3xl font-semibold text-navy">About Petition Checker</H>
        <p className="mt-3 leading-relaxed">
          Petition Checker was built by Northeastern University students for the Indiana Supreme Court Office of Judicial
          Administration. If you are asking for a protection order on your own, it can help you fill out a Petition for an Order
          for Protection (form PO-0100) or check a finished one. It is not an official court site.
          You turn the petition in to the court yourself.
        </p>
      </header>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">What a flag means</H>
        <div className="mt-3">
          <SeverityLegend offset={2} />
        </div>
        <p className="mt-3 text-sm text-[#3d4551]">
          The people and facts in the example are fictional.{" "}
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
            Try a fictional example
          </Link>
        </p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Why the checks never pop up</H>
        <p className="mt-2 leading-relaxed">
          Pop-up modal errors and unexpected alerts interrupt thinking and increase stress. The
          checks here never pop up or block your typing. Each step of the form lists its checks
          below the questions, updating quietly as you type, and the full list appears for review
          before you download. Definitions open in place on the page instead of in a popup. A
          Quick exit button, a privacy notice, and a way to reach an advocate are part of every
          step, for safety.
        </p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Privacy</H>
        <p className="mt-2 leading-relaxed">
          Answers and an uploaded file live in memory in this browser tab. The app does not use
          local storage, cookies, or analytics. Quick exit and Start over clear that memory and, on
          Quick exit, replace the page. The filled PO-0100 is made in this browser from a copy of the
          official form that comes with the site. It is not uploaded. The built-in sample stories
          can be reopened from a link. Your edits are not saved.
        </p>
        <p className="mt-2 leading-relaxed">
          The review runs automatically on Results and on the guided form&apos;s Review step. Only a
          redacted copy of the answers is sent to an outside AI service through this same website at
          /api/review. Redaction removes common details like names, phone numbers, and addresses,
          but it can miss some. If the chat is turned on, what you type there is scrubbed the same
          partial way and sent too. That review is not legal advice. If the service is down, busy, or capped, the rule
          checks still stand. An outside AI service may keep the redacted text under its standard
          terms.
        </p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Checking a finished petition</H>
        <p className="mt-2 leading-relaxed">
          The main path is “Upload a finished petition.” The file stays on this device. Limits are
          15 MB and 20 pages. PDF, JPG, and PNG are accepted. HEIC photos are not decoded.
        </p>
        <p className="mt-2 leading-relaxed">
          The PO-0100 PDF published on in.gov is not a fillable AcroForm, so a printed official form
          is read from its text layer. A PDF that has form fields using this tool’s names is read
          field by field. A scan or photo is read with English OCR in this browser, and the page
          warns that OCR can misread words. You then check what we read, run the check, and see the results, which show a “What we
          read from your file” panel with a source and a confidence for each line. If something was
          read wrong, use the “Fix what we read” link to correct it and check again. A file fills at most
          three incidents. The question path still holds eight.
        </p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Hiding personal details</H>
        <p className="mt-2 leading-relaxed">
          Results can hide names, addresses, phone numbers, dates of birth, IDs, and case numbers
          before you print or show the page to an advocate. That step uses Rampart Edge (CC0) from
          the National Design Studio. The model and word list are served by this site and run in
          this browser. They are not loaded from another host. Hotline numbers and public agency
          names this tool prints are kept. If the model does not start, only structured checks run,
          and the page says so. The rule check still uses the unredacted answers in this tab.
        </p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Sources</H>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed">
          <li>PO-0100, Petition for an Order for Protection, revised by the Office of Judicial Administration 07/2026.</li>
          <li>PO-0102, Instructions for Petitions for Orders of Protection, revised by the Indiana Office of Court Services 05/25. The denial list is on pages 7 and 8.</li>
          <li>PO-0104, Confidential Form, revised 7/19.</li>
          <li>Indiana Protection Order Deskbook, Indiana Office of Court Services. Stalking’s “2 or more incidents” is on page 21. “The facts dictate the decision” is on page 43. Harassment and ex parte orders are on page 29.</li>
          <li>Indiana Code § 34-26-5-9(b), which says a court may not issue an ex parte order on harassment alone.</li>
        </ul>
        <p className="mt-3 text-sm leading-relaxed">
          Every rule quotes the official publications listed here. Quotes are short excerpts, not
          the full documents.
        </p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Rules in this check</H>
        <div className="rule-table-wrap mt-3 border border-ink/15">
          <table role="table" className="rule-table w-full border-collapse text-left text-sm">
            <caption className="sr-only">Rule catalog with severity and citation</caption>
            <thead role="rowgroup" className="bg-sand">
              <tr role="row">
                <th role="columnheader" scope="col" className="p-3 font-semibold">Rule</th>
                <th role="columnheader" scope="col" className="p-3 font-semibold">Level</th>
                <th role="columnheader" scope="col" className="p-3 font-semibold">When it appears</th>
                <th role="columnheader" scope="col" className="p-3 font-semibold">Citation</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {RULE_CATALOG.map((rule) => (
                <tr role="row" key={rule.ruleId} className="border-t border-ink/10 align-top">
                  <th role="rowheader" className="p-3 font-semibold" scope="row">
                    {rule.title}
                  </th>
                  <td role="cell" data-label="Level" className="p-3">{severityLabel(rule.severity)}</td>
                  <td role="cell" data-label="When it appears" className="p-3">{rule.when}</td>
                  <td role="cell" data-label="Citation" className="p-3">
                    {rule.citations[0].document.split(",")[0]}, {rule.citations[0].location}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="mcp" className="scroll-mt-32">
        <H levelOffset={1} className="text-2xl font-semibold text-navy">For advocates and developers</H>
        <p className="mt-2 leading-relaxed">
          If you are working on your own petition, stay on this page. Do not paste your story into an outside AI tool.
        </p>
        <p className="mt-2 leading-relaxed">
          Advocates and developers can connect this checker to an AI app that supports MCP connectors. The app then checks
          petition answers with the same rules and citations as this site. It gives legal information, not legal advice.
          Send only petition answers, never names or contact details. Not needed to use this site.
        </p>
        <div className="mt-3 rounded-lg bg-white p-4 shadow-card">
          <p className="text-sm font-semibold text-navy">The /mcp address</p>
          <p className="mt-1 break-all font-mono text-sm" data-testid="mcp-address">{MCP_URL}</p>
          <div className="mt-2">
            <CopyButton text={MCP_URL} label="Copy address" />
          </div>
        </div>
        <div className="mt-4 grid gap-4">
          <div className="rounded-lg bg-white p-4 shadow-card">
            <H levelOffset={2} className="text-lg font-semibold text-navy">Claude Desktop</H>
            <p className="mt-2 leading-relaxed">
              Open Customize, then Connectors, then Add, then Add custom connector, and paste the address. Team and
              Enterprise users go to Organization settings, then Connectors. Only some roles can add a connector.
            </p>
          </div>
          <div className="rounded-lg bg-white p-4 shadow-card">
            <H levelOffset={2} className="text-lg font-semibold text-navy">ChatGPT</H>
            <p className="mt-2 leading-relaxed">
              On the web, open Plugins, then the plus button, then Add custom MCP server, and paste the address. No login is
              needed. Full support is listed for Business and Enterprise or Edu. Free and Plus are not listed for custom
              MCP servers. Pro users can connect with read and fetch permissions.
            </p>
          </div>
          <div className="rounded-lg bg-white p-4 shadow-card">
            <H levelOffset={2} className="text-lg font-semibold text-navy">Cursor</H>
            <p className="mt-2 leading-relaxed">
              Add this to <code>~/.cursor/mcp.json</code> or the project <code>.cursor/mcp.json</code>:
            </p>
            <pre className="mt-2 overflow-x-auto rounded bg-[#f2f4f7] p-3 text-sm"><code>{CURSOR_SNIPPET}</code></pre>
            <div className="mt-2">
              <CopyButton text={CURSOR_SNIPPET} label="Copy Cursor snippet" />
            </div>
          </div>
          <div className="rounded-lg bg-white p-4 shadow-card">
            <H levelOffset={2} className="text-lg font-semibold text-navy">VS Code</H>
            <p className="mt-2 leading-relaxed">
              Add this to <code>.vscode/mcp.json</code> or your user MCP settings:
            </p>
            <pre className="mt-2 overflow-x-auto rounded bg-[#f2f4f7] p-3 text-sm"><code>{VSCODE_SNIPPET}</code></pre>
            <div className="mt-2">
              <CopyButton text={VSCODE_SNIPPET} label="Copy VS Code snippet" />
            </div>
          </div>
        </div>
        <p className="mt-3 leading-relaxed">Some apps only allow custom connectors on certain paid or work plans.</p>
        <p className="mt-2 leading-relaxed">The AI app has its own privacy terms. This site does not control them.</p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Limits</H>
        <ul className="mt-2 list-disc space-y-2 pl-5 leading-relaxed">
          <li>A real official PO-0100 that was filled in Word or Acrobat may not match the sample field names. Text and OCR cover what the labels still match. Empty or scrambled scans need you to correct the read-out.</li>
          <li>Clarity suggestions come from /api/review. They are about wording, not about whether a judge will sign an order. If that call fails, the message is that the review is unavailable and the rule checks are complete.</li>
          <li>The vague-act check uses a short word list. That list is a rough guide, not a rule. The legal citation is the instructions’ sentence about vague time, place, or acts.</li>
          <li>PO-0102 lists “employment requirements” as a denial reason. Indiana Code § 34-26-5-4, as the deskbook states it, names three places and no job test. This tool checks those three places and does not invent an employment rule.</li>
          <li>PO-0102 cites Ind. Code § 34-6-2-51.5 for harassment. The deskbook cites Indiana Code § 35-45-10-2. Both quotes are shown. The tool does not pick a winner.</li>
          <li>A missing calendar date is treated as the listed “time” gap. A missing clock time, when a date is present, is only “worth checking,” because the form blank says “Date of Incident.”</li>
          <li>
            A parent or guardian asking for protection for a child uses a different form, PO-0101, not PO-0100.
            This tool does not build PO-0101. The form is listed on the{" "}
            <a
              className="font-semibold text-pine underline"
              href="https://www.in.gov/courts/iocs/publications/po-forms/"
            >
              Indiana Courts protection order forms page
            </a>
            . It also does not cover a workplace-violence order.
          </li>
          <li>
            It does not flag an incident for being old, or for being far apart from another
            incident. The instruction booklet and the deskbook excerpts quoted here do not state a
            deadline or a spacing rule, so this tool does not invent one.
          </li>
          <li>There is no Spanish version. A partial translation would be less safe than none.</li>
          <li>It does not decide who is believable, how strong the evidence is, or whether the court should grant relief.</li>
        </ul>
      </section>
    </article>
  );
}
