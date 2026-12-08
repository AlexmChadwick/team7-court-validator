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
        <H className="text-3xl font-semibold text-navy">About Petition Checker</H>
        <p className="mt-3 leading-relaxed">
          Petition Checker helps you fill out or check an Indiana Petition for an Order for Protection (form PO-0100).
          Northeastern University students built it for the Indiana Office of Judicial Administration. It is not an
          official court site. You turn the petition in to the court yourself.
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
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Privacy</H>
        <p className="mt-2 leading-relaxed">
          Your answers and any uploaded file stay in this browser tab. There is no account, no cookies, and no analytics.
          Quick exit and Start over clear them. The filled PO-0100 is made in this browser and is not uploaded.
        </p>
        <p className="mt-2 leading-relaxed">
          The AI review runs automatically on Results and on the Review step. Only a redacted copy of the answers is sent to an outside
          AI service. Redaction removes common details like names, phone numbers, and addresses, but it can miss some.
          If the chat is turned on, what you type there is handled the same way. An outside AI service may keep the redacted text under its standard
          terms. The review is not legal advice. If it is down, the rule checks still stand.
        </p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Checking a finished petition</H>
        <p className="mt-2 leading-relaxed">
          Upload a PDF, JPG, or PNG, up to 15 MB and 20 pages. HEIC photos do not work. The file is read on this device.
          Scans and photos are read with OCR, which can misread words, so check what we read before you run the check. A
          file fills at most three incidents. The question path holds eight.
        </p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Hiding personal details</H>
        <p className="mt-2 leading-relaxed">
          Results can hide names, addresses, phone numbers, dates of birth, IDs, and case numbers before you print or show
          the page to an advocate. This runs in your browser with Rampart Edge (CC0) from the National Design Studio.
          Hotline numbers and agency names stay visible.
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
          Each check quotes short excerpts from these documents.
        </p>
      </section>

      <section>
        <H levelOffset={1} className="text-2xl font-semibold text-navy">Rules in this check</H>
        <details className="mt-3">
          <summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-pine underline">
            Show all {RULE_CATALOG.length} checks
          </summary>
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
        </details>
      </section>

      <section id="mcp" className="scroll-mt-32">
        <H levelOffset={1} className="text-2xl font-semibold text-navy">For advocates and developers</H>
        <p className="mt-2 leading-relaxed">
          If you are working on your own petition, stay on this page. Do not paste your story into an outside AI tool.
        </p>
        <p className="mt-2 leading-relaxed">
          Advocates and developers can connect this checker to an AI app that supports MCP connectors. The app then checks
          petition answers with this site's rules and citations. A new rule can reach this site a little before the app. It
          gives legal information, not legal advice.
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
          <li>There is no Spanish version. A partial translation would be less safe than none.</li>
          <li>It does not decide who is believable, how strong the evidence is, or whether the court should grant relief.</li>
        </ul>
      </section>
    </article>
  );
}
