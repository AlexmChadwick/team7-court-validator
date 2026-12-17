# Scaling beyond the pilot

## What is Indiana specific

- The rule catalog (68 rules in src/domain/catalog.ts) quotes PO-0102, the Indiana Protection Order Deskbook and IC 34-26-5-9 (src/domain/citations.ts).
- The form layout: PO-0100 Rev 07/2026 field positions (docs/po0100-field-map.md) and the recognizer (src/import).
- The 92-county list for venue (src/domain/counties.ts) and the resource directory (src/content/resources.ts, 9 entries).
- Crisis and help numbers on the home page (src/pages/HelpPage.tsx).

Another state needs its own form map, its own rule catalog with citations, its own counties and resources. The engine shape (src/domain/engine.ts producing `Flag` values) and the review/redaction pipeline are reusable; how much work a port takes is source needed.

## Deployment recommendations

- Keep the static site, review service, map service and MCP service as separate containers, as now (README.md "Docker"; review-service and map-service compose files).
- Before more than a class demo: replace the 100000 limits with real ones (they are demo values, docs/DECISIONS.md), decide the outside AI service retention terms, and put the review credential under the owner's own account.
- Run `/api/review/ready` as the review health probe (Lane B report, Task 3).
- Have a person verify every map resource before each release.

## Pilot assumptions

The pilot Team 7 proposed to the Office of Judicial Administration (memo and deck, December 18, 2026):

- **Where:** petitions for a protection order filed online in Allen County. A link on the court's protection-order page points Allen County filers to the site. Counties without a protection-order specialist come after.
- **When:** setup in January 2027, a 30-day baseline in February, the pilot March to May, a report in June.
- **Measure:** the site stores nothing, so the counts come from the court. Allen County staff record, for each denied online petition, which of PO-0102's five denial reasons applies and whether an advocate prepared it; the specialist rates a sample of flags.
- **Before launch:** a court-owned AI account under zero data retention, or the pilot runs with the rule checks only; real rate limits; the court's review of the wording against the Supreme Court's guide to legal information and legal advice.
- **Who runs it:** the team during the pilot, then the Office of Court Technology.
- **Cost:** about $2,400 for the 90 days (range $1,600 to $3,300), almost all of it team time (56 to 100 hours at $27 to $32 an hour). Server $36 to $72; AI review $2 to $44 (1 to 4 cents a petition, for 250 to 1,050 petitions); domain free on a .gov. Not included: a zero-data-retention agreement and court staff time.
- No real petition data is stored. The site keeps answers in the tab only.
