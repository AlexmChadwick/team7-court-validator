import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { CopyButton } from "../../components/CopyButton";
import { RULE_CATALOG } from "../../domain/catalog";
import { severityLabel } from "../../domain/labels";
import { usePageTitle } from "../../lib/a11y";
import { usePetition } from "../../state/store";
import { ReadingLayout, ReadingSection } from "../ui/Layouts";

const MCP_URL = "https://po-checker.chadwicklabs.com/mcp";
const CURSOR_SNIPPET = JSON.stringify({ mcpServers: { "po-checker": { url: MCP_URL } } }, null, 2);
const VSCODE_SNIPPET = JSON.stringify({ servers: { "po-checker": { type: "http", url: MCP_URL } } }, null, 2);

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-sheet bg-surface-low px-7 py-6">
      <h3 className="m-0 text-body font-bold">{title}</h3>
      {children}
    </div>
  );
}

function Snippet({ code }: { code: string }) {
  return (
    <pre className="m-0 overflow-x-auto rounded-card bg-surface-high p-4 text-small">
      <code>{code}</code>
    </pre>
  );
}

export function About() {
  usePageTitle("About");
  const { openSample } = usePetition();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash !== "#mcp") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("mcp")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [hash]);

  return (
    <ReadingLayout
      title="About Petition Checker"
      lead="Petition Checker helps you fill out or check Indiana’s Petition for an Order for Protection, form PO-0100. Northeastern University students built it for the Indiana Office of Judicial Administration. It isn’t an official court site and it doesn’t give legal advice. You turn the petition in to the court yourself."
    >
      <ReadingSection title="What the checks mean">
        <p className="m-0">Each check quotes the court’s own form, instructions or deskbook. There are three kinds:</p>
        <dl className="m-0 flex flex-col gap-3">
          <div className="rounded-card bg-danger-container px-6 py-4 text-danger-on-container">
            <dt className="font-bold">{severityLabel("likely-denial")}</dt>
            <dd className="m-0">The court’s instructions list this as a reason petitions are denied.</dd>
          </div>
          <div className="rounded-card bg-surface-mid px-6 py-4">
            <dt className="font-bold">{severityLabel("worth-checking")}</dt>
            <dd className="m-0">Not a listed reason for denial, but worth a second look.</dd>
          </div>
          <div className="rounded-card bg-surface-low px-6 py-4">
            <dt className="font-bold">{severityLabel("info")}</dt>
            <dd className="m-0">Something to know before you file, such as what to bring.</dd>
          </div>
        </dl>
        <p className="m-0 text-small text-surface-on-variant">
          A judge decides every petition. A petition with no checks left can still be denied, and one with checks left can still be
          granted.{" "}
          <Link
            replace
            to="/results?sample=dana"
            className="font-bold"
            onClick={(event) => {
              // The store reads ?sample= only when the app first loads, so load the example here.
              event.preventDefault();
              openSample("dana", "results");
            }}
          >
            See an example with fictional people
          </Link>
        </p>
      </ReadingSection>

      <ReadingSection title="Privacy">
        <p className="m-0">
          There’s no account, no cookies and no analytics. Your answers and any file you upload stay in this browser tab. They’re deleted
          when you close the tab, press Quick exit or Esc, or go 30 minutes without a change. The filled-out PDF is made in your browser
          and isn’t uploaded.
        </p>
        {/* DEMO PROTOTYPE: this privacy line says the AI service keeps nothing, which is the team's policy. The
          review service as deployed signs in with a subscription login, so Anthropic's standard data retention
          applies (see README.md and review-service/README.md). Before real use, either move the service to an API
          key under a zero-data-retention agreement or change this wording. The same claim is in Welcome.tsx. */}
        <p className="m-0">
          What you write about what happened is checked by an AI service, to see whether it’s clear enough for the court. Before it’s
          sent, your browser takes out names, addresses, phone numbers and other personal details, and the AI service doesn’t keep what
          it reads. Taking out details works on common patterns, so it can miss an unusual one. The AI check isn’t legal advice. If it’s
          not working, the other checks still run.
        </p>
      </ReadingSection>

      <ReadingSection title="Checking a petition you filled out">
        <p className="m-0">
          Upload a PDF, JPG or PNG, up to 15 MB and 20 pages. HEIC photos don’t work yet. The file is read in your browser. Photos and
          scans are read letter by letter, which can go wrong, so you’ll be asked to confirm anything that was hard to read. A file can
          hold up to three incidents; filling it out here holds eight.
        </p>
      </ReadingSection>

      <ReadingSection title="Hiding personal details">
        <p className="m-0">
          Your results can hide names, addresses, phone numbers, dates of birth, ID and case numbers before you print them or show them to
          an advocate. This runs in your browser with Rampart Edge (CC0) from the National Design Studio. Hotline numbers and agency names
          stay visible.
        </p>
      </ReadingSection>

      <ReadingSection title="Sources">
        <ul className="m-0 flex list-disc flex-col gap-2 pl-6">
          <li>PO-0100, Petition for an Order for Protection, revised by the Office of Judicial Administration 07/2026.</li>
          <li>
            PO-0102, Instructions for Petitions for Orders of Protection, revised by the Indiana Office of Court Services 05/25. The
            denial list is on pages 7 and 8.
          </li>
          <li>PO-0104, Confidential Form, revised 7/19.</li>
          <li>
            Indiana Protection Order Deskbook, Indiana Office of Court Services. Stalking’s “2 or more incidents” is on page 21. “The facts
            dictate the decision” is on page 43. Harassment and ex parte orders are on page 29.
          </li>
          <li>Indiana Code § 34-26-5-9(b), which says a court may not issue an ex parte order on harassment alone.</li>
        </ul>
      </ReadingSection>

      <ReadingSection title="Every check">
        <details className="group">
          <summary className="inline-flex min-h-12 cursor-pointer items-center rounded-pill px-5 font-bold text-primary-strong hover:bg-surface-hover">
            Show all {RULE_CATALOG.length} checks
          </summary>
          <div className="mt-4 overflow-x-auto rounded-card border border-line-soft">
            <table className="w-full border-collapse text-left text-small">
              <caption className="sr-only">Every check, with its level and source</caption>
              <thead className="bg-surface-mid">
                <tr>
                  <th scope="col" className="p-3">Check</th>
                  <th scope="col" className="p-3">Level</th>
                  <th scope="col" className="p-3">When it appears</th>
                  <th scope="col" className="p-3">Source</th>
                </tr>
              </thead>
              <tbody>
                {RULE_CATALOG.map((rule) => (
                  <tr key={rule.ruleId} className="border-t border-line-soft align-top">
                    <th scope="row" className="p-3 font-bold">
                      {rule.title}
                    </th>
                    <td className="p-3">{severityLabel(rule.severity)}</td>
                    <td className="p-3">{rule.when}</td>
                    <td className="p-3">
                      {rule.citations[0].document.split(",")[0]}, {rule.citations[0].location}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </ReadingSection>

      <ReadingSection title="For advocates and developers" id="mcp">
        <p className="m-0">If you’re working on your own petition, stay on this site. Don’t paste your story into an outside AI tool.</p>
        <p className="m-0">
          Advocates and developers can connect this checker to an AI app that supports MCP connectors. The app then checks petition
          answers with this site’s rules and citations. A new rule can reach this site a little before the app. It gives legal
          information, not legal advice. Send only petition answers, never names or contact details. You don’t need this to use the site.
        </p>
        <div className="flex flex-col gap-2 rounded-sheet bg-surface-low px-7 py-6">
          <p className="m-0 font-bold">The /mcp address</p>
          <p className="m-0 break-all font-mono text-small" data-testid="mcp-address">
            {MCP_URL}
          </p>
          <CopyButton text={MCP_URL} label="Copy address" />
        </div>
        <Card title="Claude Desktop">
          <p className="m-0">
            Open Customize, then Connectors, then Add, then Add custom connector, and paste the address. Team and Enterprise users go to
            Organization settings, then Connectors. Only some roles can add a connector.
          </p>
        </Card>
        <Card title="ChatGPT">
          <p className="m-0">
            On the web, open Plugins, then the plus button, then Add custom MCP server, and paste the address. No login is needed. Full
            support is listed for Business and Enterprise or Edu. Free and Plus are not listed for custom MCP servers. Pro users can
            connect with read and fetch permissions.
          </p>
        </Card>
        <Card title="Cursor">
          <p className="m-0">
            Add this to <code>~/.cursor/mcp.json</code> or the project <code>.cursor/mcp.json</code>:
          </p>
          <Snippet code={CURSOR_SNIPPET} />
          <CopyButton text={CURSOR_SNIPPET} label="Copy Cursor snippet" />
        </Card>
        <Card title="VS Code">
          <p className="m-0">
            Add this to <code>.vscode/mcp.json</code> or your user MCP settings:
          </p>
          <Snippet code={VSCODE_SNIPPET} />
          <CopyButton text={VSCODE_SNIPPET} label="Copy VS Code snippet" />
        </Card>
        <p className="m-0">Some apps only allow custom connectors on certain paid or work plans.</p>
        <p className="m-0">The AI app has its own privacy terms. This site doesn’t control them.</p>
      </ReadingSection>

      <ReadingSection title="What this doesn’t do">
        <ul className="m-0 flex list-disc flex-col gap-2 pl-6">
          <li>
            A parent or guardian asking for protection for a child uses a different form, PO-0101, not PO-0100. This doesn’t fill out
            PO-0101. It’s on the{" "}
            <a href="https://www.in.gov/courts/iocs/publications/po-forms/" className="font-bold">
              Indiana Courts protection order forms page
            </a>
            . It also doesn’t cover a workplace violence order.
          </li>
          <li>There’s no Spanish version yet. A partial translation would be less safe than none.</li>
          <li>It doesn’t decide who is believable, how strong the evidence is, or whether the court should grant the order.</li>
        </ul>
      </ReadingSection>
    </ReadingLayout>
  );
}
