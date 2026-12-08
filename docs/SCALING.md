# Scaling beyond the pilot

## What is Indiana specific

- The rule catalog (66 rules in src/domain/catalog.ts) quotes PO-0102, the Indiana Protection Order Deskbook and IC 34-26-5-9 (src/domain/citations.ts).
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

- A small number of counties and advocates test it with fictional or consenting users: source needed (memo draft: /workspace/cs4535/friday-audit/evidence/product-decision-doc.txt names an Allen County persona only).
- No real petition data is stored. The site keeps answers in the tab only.
- Cost and county list for a pilot: source needed.
