# MCP service changelog

## 1.1.9

- check_petition and list_rules include two new worth-checking rules from the site. generic-wording: in a description that names no act, labels such as "he is toxic" and summaries such as "all the time"; filler such as "it is important to note" in any description, except in a sentence of reported speech (said, told, wrote, he texts me that), and template blanks such as "[insert date]" or "[date]" in any description, and blanks in the people line. A bracketed [name], [address], [location], or a note about a withheld detail is not flagged, and a withheld place gets the "place may be too general" note, not the missing-place one. repeated-text: a sentence of 6 or more words written twice in one description, or two descriptions that are mostly the same sentences. Both rules skip quoted words (double, single, and unclosed quotes). repeated-text also skips sentences with a common speech verb (said, told, texted, swore, "sent me a message", dijo, gritó, grita, escribe, manda, amenazan, mandó un mensaje and similar), but a threat worded some other way can still be flagged. Present-tense acts count as acts when the verb and its object are on a closed list: "he chokes me", "he beats me", "he beats my son", "he locks me in the bathroom", "he takes my phone and breaks it", "me cachetea", "me tira al suelo". Spanish: a clitic (me, te, le, les, nos) plus a harm verb counts with any continuation ("me pega", "me pega mucho", "me pega cuando toma", "me golpea delante de los niños", "me da una cachetada"). Without a clitic a harm verb counts only with "a" and a person ("golpea a mi hijo", "le pega al niño"), or "patea la puerta"; "tira los platos a la basura" and "empuja la puerta para entrar" do not count. "Tira", "jala", "agarra", "quema", "rompe", "encierra", "persigue" need a known object or place. Figurative uses ("he breaks my heart", "he locks me out of his life", "me rompe el corazón", "me pega la tristeza", "me golpea la realidad") do not count. A list of English and Spanish idioms ("throws me under the bus", "pushes my buttons", "beats me at everything", "stabs me in the back", "pushes me around", "hits on me") is cut out before acts are counted. Each idiom matches only its own words and is skipped when a physical continuation follows ("pushes me away hard and I fell", "drags me down the stairs", "beat me in the face"), and a real act beside an idiom still counts ("he breaks my arm and my heart"). Before QA-445 the first version of the idiom list removed real acts (beat/drag/push/break patterns) and the closed Spanish continuation list made "me pega mucho" and "me pega cuando toma" read as vague; both are fixed. "Threatens to" counts before a harm verb such as kill, cut, break my neck, or put me in the hospital.

## 1.1.7

- Resource names: a negator now negates the county when only coverage words (available, located, serving, services, legal aid, for, in, of and similar) or "-" or ":" sit between them. "Not available in Monroe County" and "Not: Monroe County" no longer match. "No Cost Legal Aid of Monroe County" still matches.
- County lists in names: a negation covers its own list part and the parts after it. "No Cost Legal Aid for Monroe, Owen counties" now matches, and "Not Serving Monroe, Owen counties" does not.
- Directory notes: clause tails such as ", not X", ", no exceptions", "without exception" and ", can't help X" are treated like "except X". They no longer cancel the whole clause unless they name the requested county.
- Directory notes: "all of", "clients in" and "residents of" lead-ins are recognized on every list part, "free help for" is recognized anywhere in a clause, and "all of Monroe except X" matches without the word County. An exception that names Monroe County Jail, Clerk or Courthouse no longer cancels Monroe County coverage.
- "Cannot" and "unable to" now negate coverage in names and notes.
- Notes clauses without a coverage word are skipped before the full text fold. This lowers the time for notes made of many empty clauses. The 2 MB response cap is unchanged.

## 1.1.6

- Match county names in resource names such as "No Cost Legal Aid of Monroe County".
- Recognize directory notes that describe county coverage with "all of", "clients in", or help for county residents. Keep coverage when an exception names a locality within the county.

## 1.1.5

- Scan county lists in directory text with bounded lookback and linear work.
- Require affirmative coverage in notes and Indiana state evidence for the four seed city mappings.
- Accept county prefixes, abbreviations, Indiana suffixes, and Unicode spelling variants. Include a hint when a county search has no matches.
- The county fixture changed from "Monroe outreach" to "Monroe County outreach" in 1.1.4. The test now verifies that the latter matches and bare "Monroe outreach" is excluded.
