# MCP service changelog

## 1.1.6

- Match county names in resource names such as "No Cost Legal Aid of Monroe County".
- Recognize directory notes that describe county coverage with "all of", "clients in", or help for county residents. Keep coverage when an exception names a locality within the county.

## 1.1.5

- Scan county lists in directory text with bounded lookback and linear work.
- Require affirmative coverage in notes and Indiana state evidence for the four seed city mappings.
- Accept county prefixes, abbreviations, Indiana suffixes, and Unicode spelling variants. Include a hint when a county search has no matches.
- The county fixture changed from "Monroe outreach" to "Monroe County outreach" in 1.1.4. The test now verifies that the latter matches and bare "Monroe outreach" is excluded.
