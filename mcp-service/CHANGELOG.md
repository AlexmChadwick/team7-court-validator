# MCP service changelog

## 1.1.12

- Accepts the guided form's relief topics and applies the existing redaction and text limits.

## 1.1.11

- Vague-acts, thin-acts and generic label or summary advice share a clause check. A plausible action directed at the filer, their people or their things suppresses those nudges. A bare threat or other summary without an act detail can still get one nudge. Filler and template advice use their own checks.
- People and Place accept any nonempty answer with real text. An empty or template-only witness line is eligible for guidance when it was read on upload and the incident gives no indication that a name was withheld. Explicit template instructions still count as blanks when they mention safety.
- Filler and repeated-text use the same attribution check, with English and Spanish speaker and speech-complement cues. The check skips reported words in recognized constructions and allows ordinary text about things like clocks or error messages to repeat.
- The 1.1.10 notes describe that release's intended behavior. QA found missed and overbroad act, attribution and withholding checks in that version, prompting the changes above.

## 1.1.10

- Corrects 1.1.9. In 1.1.9 a chore with a possessive ("cut my grass", "opens my kitchen window", "sent my sister a birthday card") and an errand verb ("hit the store for milk", "followed the recipe", "called the grocery store", "texted the electrician", "knocked on the front door to announce himself") did turn the label check off, and a plain or Spanish withheld note ("Name left out for safety", "Withheld", "[nombre omitido por seguridad]") did trigger self-not-listed. Both are fixed below.
- vague-acts and thin-acts: any concrete act keeps them away, label or not. Besides harm verbs in any tense or spelling, described conduct counts: force aimed at a body part ("shut the car door on my fingers", "held a pillow over my face", "bent my fingers backward", "gouged my eye"), something thrown or driven at the filer ("drove straight at me", "rammed his car into mine", "tiro la basura hacia mi"), an injury or its result ("until I could not breathe", "the wound needed stitches"), directed insults and swearing ("he swears at me", "me insulta", "me ha gritado al oido"), and the words of a threat ("He said I would never see my daughter again"). A label-only threat nudges the same in both languages: "He threatened me." and "Me amenazo." both get vague-acts.
- vague-acts appears when a description is empty, or has label words and no act and is under 12 words, or under 40 words with a vague phrase such as "was abusive" or "threatened me". thin-acts is one note for a 12 to 39 word labelled description with no act and no vague phrase.
- Idioms: a figure of speech is kept as an act when literal context (an instrument, the filer's body, a fall, force aimed at a person) follows in the same clause, or when an injury follows in the same or the next sentence ("He stabbed me in the back. The wound needed stitches."). The actor's own hands ("pinched the dough with his fingers") and a body part in a new clause ("beat me at checkers, and my arm was sore") do not count. "Drew a knife" is an act unless it is a drawing ("drew a picture of a knife", "drew a knife in his notebook"). "Hard" alone no longer makes "hit the brakes hard" literal.
- Spanish: a harm verb plus "a" and a name matches in any capitalization ("golpea a ana", "GOLPEA A ANA"). Striking furniture ("golpea la mesa"), breaking by kicking ("patea la silla hasta romperla"), and any tense of an unambiguous harm verb after a clitic ("me gritara", "me ha gritado", "me ahogo con una almohada") are acts.
- Contact verbs (follow, call, text, message, email, watch, park, knock, bang, llamar, seguir) are acts only with a person or the filer's things as the object ("texted me 40 times", "followed my car", "llamo a mi hermana"). An incident act for the label check likewise needs the filer, a person close to them, or their things and places ("took my keys", "came to my work").
- Withheld notes: bracketed, parenthesized, angle-bracketed, or plain, in English or Spanish ("Name left out for safety", "Name intentionally omitted", "Name is not disclosed for safety", a bare "Withheld", "(name private)", "[nombre omitido por seguridad]", "Nombre omitido por seguridad"). They are never asked to be filled in and do not trigger self-not-listed. "[insert name]" and "[fill in name]" are still template blanks.
- Filler: Spanish stock phrases are flagged in the filer's own words ("es importante senalar que", "cabe destacar que", "para ser sincero"). Filler inside speech attributed with any verb is skipped, with or without "that", a colon, or quotation marks ("he hissed that", "he muttered:", "he muttered to be honest", "me susurro que", "..., he spat").
- repeated-text: "mensaje" counts as speech only when a message is sent ("me mando un mensaje", "un mensaje que decia"), so "El mensaje de error aparecio de nuevo" repeats. "dice que" counts only after a person ("el dice que", "mi ex dice que"), so "El reloj dice que" repeats. Speech attributed with any verb and "that" ("He hissed that no one would believe me") is skipped.
- Known limits: the act check is a word list, not a reader. An unusual figure of speech can read as an act, and an unusual spelling or construction can be missed. When a labelled description's only act is missed, it can get a vague-acts or thin-acts note it should not.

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
