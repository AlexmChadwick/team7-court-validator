# MCP service changelog

## 1.1.9

- check_petition and list_rules include two new worth-checking rules from the site.
- generic-wording: labels such as "he is toxic" or "es un narcisista toxico" and summaries such as "all the time" or "todo el tiempo", in a description with no incident act. An incident act is a specific act, or an everyday verb aimed at the filer, someone close to them, or their things ("took my keys", "me dijo"). A chore or errand ("opens the kitchen window", "fue a la tienda por leche", "tira los platos a la basura") does not turn the label check off. Filler such as "it is important to note" is flagged in any description, except in a sentence that reports what someone said, with or without quotation marks ("he warned me that", "his exact words were"). Template blanks such as "[insert date]" or "[date]" are flagged in the description and the people line.
- Withheld details: a bracketed [name], [address], or [location], or a bracketed or plain note that a detail is withheld, redacted, or left out for safety ("[name withheld for safety]", "[name withheld: location to be determined]"), is read before the template, witness, and place checks. It is never asked to be filled in, it does not trigger self-not-listed, and a withheld place gets the "place may be too general" note, not the missing-place one.
- repeated-text: a sentence of 6 or more words written twice in one description, or two descriptions that are mostly the same sentences. Quoted words are skipped, and so are sentences that report speech (said, told, warned, swore, "sent me a message", dijo, dije, decia, amenazo, mensaje). Spanish forms that are also nouns or figures of speech count as speech only with a person or "que": "me grito que" and "dice que" are skipped, "un grito" and "el reloj dice" are not.
- vague-acts and thin-acts fail open: they appear only when a description uses label words ("abusive", "was mean", "me maltrata") and names no harm verb from a broad English and Spanish list in any tense, person, or common misspelling. A figure of speech with a harm verb ("he breaks my heart") is not counted as an act and is not called vague either.
- Specific acts: English verbs in past, present, and -ing forms with common misspellings ("he shov me", "he strangl me", "he grap my wrists", "he choques me"). Spanish: a clitic plus a harm verb in any tense or aspect ("me pega duro", "me ha pegado", "me estaba pegando", "me esta jalando el pelo", "me tenia agarrada", "me cacheteo"), a harm verb plus "a" and a person or a name ("golpea a mi hija", "golpea a Ana"), yelling at a person ("me grita", "grita a ella"), and a harm infinitive aimed at someone ("para hacerme dano").
- Idioms ("throws me under the bus", "stabs me in the back", "beats me at checkers", "me pega la tristeza") are cut before acts are counted only when nothing literal follows in the same sentence. An instrument, a body part, an injury, a fall, or force aimed at a person keeps the words as an act ("stabbed me in the back with a screwdriver", "hits below the belt with his knee", "me jalo la oreja hasta que me sangro"). Everyday uses ("throws the trash", "smacks his lips", "pinches the dough", "golpeo a la puerta para anunciarse") are not acts.
- Known limits: the act check is a word list, not a reader. An unusual figure of speech can read as an act, and an unusual spelling or construction can be missed; when that happens the vague notes still stay away unless label words are the only content.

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
