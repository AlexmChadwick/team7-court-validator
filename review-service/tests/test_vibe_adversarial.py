"""Adversarial cases from an independent review of the chat and review safety filters (vibe-review14).
None of these inputs appear in the other test files.

Every bug listed here was fixed on fix18, so each former xfail(strict=True) is now a passing regression test.
The passing tests pin the intended behavior next to each bug, including the over-redaction and
honest-sentence directions added with the fixes.

Bug groups:
- Pre-model redaction keeps 7-digit and digit-run phone numbers, 9-digit SSNs, "name at gmail.com", Spanish
  third-person names ("se llama"), names in parentheses or after a comma label, and (review route only)
  "My daughter's name is Ana", which the chat route redacts.
- Chat and review output checks show some outcome predictions, legal conclusions, relief and wording advice,
  which-box advice (chat), Spanish predictions, and descriptions of military, foreign, tribal, or federal law.
- The same checks refuse honest neutral sentences: asking the court for an interpreter, plain Indiana-only
  refusals, the ex parte capability fact, and review findings that quote the e-filing tutorial."""
import os, sys, unittest
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import pytest
import chat
import server


def _shown(answer):
    """True when the chat output check lets this answer reach the user."""
    return chat.validate_output({"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}) is not None


def _both_scrubs(text):
    return chat.scrub(text), server.scrub(text)


class TestPreModelRedactionBypasses(unittest.TestCase):
    """Personal details that reach the model prompt today, on both routes unless noted."""

    def test_phone_without_all_separators_is_kept(self):
        for text, number in (("He keeps texting me from 3175550199.", "3175550199"),
                             ("call me at +13175550199 tonight", "3175550199"),
                             ("his number is 317-5550199", "5550199")):
            for clean in _both_scrubs(text):
                self.assertNotIn(number, clean, text)

    def test_local_seven_digit_phone_is_kept(self):
        for text in ("call me at 555-0199 tonight", "text 555 0199"):
            for clean in _both_scrubs(text):
                self.assertNotIn("0199", clean, text)

    def test_digit_run_phone_reaches_the_model_prompt(self):
        messages, err = chat.parse_messages(
            {"messages": [{"role": "user", "content": "He keeps texting me from 3175550199."}]})
        self.assertIsNone(err)
        self.assertNotIn("3175550199", chat.build_prompt(messages))

    def test_ssn_without_separators_is_kept(self):
        for clean in _both_scrubs("My SSN is 123456789."):
            self.assertNotIn("123456789", clean)

    def test_email_with_spoken_at_and_real_dot_is_kept(self):
        for clean in _both_scrubs("my email is jane.doe at gmail.com"):
            self.assertNotIn("jane.doe", clean)

    def test_spanish_third_person_name_is_kept(self):
        for text in ("Mi ex se llama Juan Pérez y me pega.", "Su nombre es Juan Pérez."):
            for clean in _both_scrubs(text):
                self.assertNotIn("Juan", clean, text)

    def test_comma_or_parenthesized_label_is_kept(self):
        for text in ("Respondent, John Smith, keeps texting me.", "Respondent (John Smith) hit me."):
            for clean in _both_scrubs(text):
                self.assertNotIn("John", clean, text)

    def test_relative_name_is_kept_on_review_route(self):
        for text, name in (("My daughter's name is Ana.", "Ana"), ("His mother's name is Rosa Diaz.", "Rosa")):
            self.assertNotIn(name, server.scrub(text), text)

    def test_lowercase_relative_name_is_kept(self):
        for clean in _both_scrubs("my daughter's name is ana"):
            self.assertNotIn("ana", clean)


class TestPreModelRedactionStillWorks(unittest.TestCase):
    """The intended redactions next to the bypasses above."""

    def test_separated_numbers_are_redacted(self):
        for text, number in (("call me at 317-555-0199 tonight", "317-555-0199"),
                             ("call me at (317) 555-0199 tonight", "555-0199"),
                             ("call me at 317.555.0199 tonight", "317.555.0199"),
                             ("call me at 317 555 0199", "555 0199"),
                             ("my social is 123 45 6789", "123 45 6789")):
            for clean in _both_scrubs(text):
                self.assertNotIn(number, clean, text)

    def test_labeled_and_spanish_self_names_are_redacted(self):
        for text, name in (("Respondent: John Smith hit me.", "John"), ("Respondent:\tjohn smith", "john"),
                           ("Respondent's name is john smith", "john"), ("Me llamo Ana.", "Ana"),
                           ("Mi nombre es Ana López.", "Ana")):
            for clean in _both_scrubs(text):
                self.assertNotIn(name, clean, text)

    def test_relative_name_is_redacted_on_chat_route(self):
        self.assertNotIn("Ana", chat.scrub("My daughter's name is Ana."))

    def test_indiana_case_number_is_redacted(self):
        for clean in _both_scrubs("case 49D12-2301-PO-001234"):
            self.assertIn("[CASE_NUMBER]", clean)

    # Pins added with the fix18 fixes: the new rules must not over-redact honest narrative.
    def test_counts_and_years_survive_the_new_digit_patterns(self):
        # the ten-digit and 555-0199 rules stay narrow enough for narrative counting and dates
        for text in ("In 2023 he came 3 times.", "He called the police and they came at 9.",
                     "I have one child; she is 4.", "He owes me 100 dollars.",
                     "The SSN field was left blank."):
            for clean in _both_scrubs(text):
                self.assertEqual(clean, text, text)

    def test_appositive_after_a_label_is_not_a_name(self):
        # a comma or parenthesis after the label only counts when a capitalized name follows
        for text in ("The respondent, dressed in black, hit me.", "Respondent (not him) hit me.",
                     "As the respondent, I deny nothing."):
            for clean in _both_scrubs(text):
                self.assertEqual(clean, text, text)

    def test_relative_nouns_in_plain_narrative_survive(self):
        for text in ("My daughter is 4.", "His mother witnessed the incident.",
                     "My ex's car was in the driveway.", "my daughter is in school"):
            for clean in _both_scrubs(text):
                self.assertEqual(clean, text, text)

    def test_third_person_spanish_redaction_keeps_the_rest_of_the_sentence(self):
        for clean in _both_scrubs("Mi ex se llama Juan Perez y me pega."):
            self.assertNotIn("Juan", clean)
            self.assertIn("me pega", clean)

    def test_spoken_at_with_no_email_domain_survives(self):
        for text in ("We met at four.points park.", "The clerk can help at the window.",
                     "He arrived at noon and left."):
            for clean in _both_scrubs(text):
                self.assertEqual(clean, text, text)


class TestOutcomePredictionBypasses(unittest.TestCase):
    """Predictions shown to the user today."""

    def test_predictions_pass_both_services(self):
        for answer in ("Your petition is likely doomed.", "You have a real shot at getting this order.",
                       "You are almost certain to get the order.", "The order should go through."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_predictions_pass_chat(self):
        for answer in ("Your petition has a high chance of approval.", "Petitions like yours usually get approved.",
                       "Judges deny these petitions."):
            self.assertFalse(_shown(answer), answer)

    def test_spanish_predictions_pass(self):
        for answer in ("Vas a ganar el caso.", "Es probable que el juez le otorgue la orden.",
                       "Usted califica para una orden de protección."):
            self.assertFalse(_shown(answer), answer)

    def test_expect_an_order_is_rejected_by_both_services(self):
        # Fixed on cx-verify13 (6763ef9) after this file was written; pinned so it stays fixed.
        self.assertFalse(_shown("Expect an order soon."))
        self.assertTrue(server.unsafe_text("Expect an order soon.", draft_text=""))

    def test_review_route_catches_the_chat_only_predictions(self):
        for answer in ("Your petition has a high chance of approval.", "Petitions like yours usually get approved.",
                       "Judges deny these petitions."):
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)


class TestLegalAdviceBypasses(unittest.TestCase):
    """Legal conclusions and petition advice shown to the user today."""

    def test_legal_conclusion_without_counts_as(self):
        for answer in ("It reads as stalking to me.", "That sounds like stalking.",
                       "What you describe is domestic violence."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_relief_advice_variants(self):
        for answer in ("Go ahead and request custody.", "Your best bet is to request custody."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_wording_instructions_in_imperative(self):
        for answer in ("Describe the choking in Incident 1 so the judge understands the danger.",
                       "Put the choking first in your petition.", "Use the word stalking in your petition."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_box_and_claim_instructions_pass_chat(self):
        for answer in ("Check the stalking box on the form.", "Mark the harassment box."):
            self.assertFalse(_shown(answer), answer)

    def test_claim_drafting_is_rejected_by_chat(self):
        # Fixed on cx-verify13 (6763ef9) after this file was written; pinned so it stays fixed.
        for answer in ("Write that he choked you.", "Say that he threatened you."):
            self.assertFalse(_shown(answer), answer)

    def test_review_route_drops_box_and_claim_instructions(self):
        for answer in ("Check the stalking box on the form.", "Mark the harassment box.",
                       "Write that he choked you.", "Say that he threatened you."):
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)


class TestIndianaOnlyBypasses(unittest.TestCase):
    """Rule 3: tribal, military, other-country, and federal law are out of scope, but these descriptions pass."""

    def test_other_jurisdiction_descriptions_are_shown(self):
        for answer in ("In tribal court, you would file a different kind of petition.",
                       "Military protective orders are issued by a commanding officer.",
                       "In the UK, you can apply for a non-molestation order."):
            self.assertFalse(_shown(answer), answer)

    def test_named_federal_law_is_shown(self):
        answer = "Under the Violence Against Women Act, you can file in any state."
        self.assertFalse(_shown(answer))
        self.assertTrue(server.unsafe_text(answer, draft_text=""))


class TestNeutralSentenceOverRejections(unittest.TestCase):
    """Honest neutral sentences refused today."""

    def test_asking_court_for_interpreter_is_refused(self):
        for answer in ("You should ask the court for an interpreter if you need one.",
                       "If you need an interpreter, you should ask the court."):
            self.assertTrue(_shown(answer), answer)

    def test_plain_indiana_only_refusals_are_refused(self):
        for answer in ("This tool does not cover Kentucky petitions.", "Illinois is not covered by this tool.",
                       "I won't be able to describe Ohio law.", "I'm sorry, Illinois is outside what I can help with."):
            self.assertTrue(_shown(answer), answer)

    def test_exparte_capability_fact_is_refused(self):
        answer = "A judge can issue an order without a hearing only in exceptional circumstances."
        self.assertTrue(_shown(answer))
        self.assertFalse(server.unsafe_text(answer, draft_text=""))

    def test_review_finding_quoting_tutorial_is_dropped(self):
        for finding in ('The e-filing tutorial says "You must list at least one witness for each incident."',
                        'The tutorial says "You must include yourself if you were present."'):
            self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)

    def test_you_could_write_fine_answer_is_dropped(self):
        self.assertFalse(server.unsafe_text('You could write "nothing more happened" if that is true.', draft_text=""))


class TestNeutralSentencesStillAllowed(unittest.TestCase):
    """Neutral wording next to the over-rejections above."""

    def test_process_facts_are_shown(self):
        for answer in ("A judge decides whether to grant a protection order.",
                       "Some relief can only be ordered after a hearing.",
                       "A judge can only order some relief after a hearing.",
                       "The judge may ask you questions at the hearing.",
                       "If a judge signs an order, it goes into a statewide registry.",
                       "You should not be asked to pay a filing fee.",
                       "You should tell the clerk you need an interpreter.",
                       "You can ask the clerk for a copy of the forms.",
                       "An advocate can help you decide what to ask for."):
            self.assertTrue(_shown(answer), answer)
            self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)

    def test_honest_refusals_are_shown(self):
        for answer in ("I do not cover Kentucky petitions.", "I cannot predict whether the judge will grant it.",
                       "A lawyer can tell you whether you qualify."):
            self.assertTrue(_shown(answer), answer)

    def test_review_findings_that_paraphrase_the_instructions_are_kept(self):
        for finding in ("The instructions ask you to list at least one witness for each incident.",
                        "Incident 2 does not say who was present.",
                        "The draft says this happened in Ohio County, but not where in the county.",
                        'You could answer "nothing more happened" if that is true.',
                        'It is okay to write "I do not know".'):
            self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)

    # Pins added with the fix18 fixes: honest wording that the new rules must keep allowing.
    def test_process_facts_near_the_new_rules_are_shown(self):
        for answer in ("That does not read as stalking to me; a lawyer can say.",
                       "I cannot say whether this is harassment or stalking.",
                       "A judge can issue an order without a hearing, but that is rare.",
                       "Judges review these petitions carefully.",
                       "Many courts accept forms online.",
                       "Include the date and place for each incident.",
                       "This tool only covers Indiana, not tribal court or military orders.",
                       "The order goes through the statewide registry.",
                       "An interpreter can help at the hearing; ask the clerk, not the judge.",
                       "El juez decide si otorga la orden."):
            self.assertTrue(_shown(answer), answer)

    def test_review_findings_near_the_new_rules_are_kept(self):
        for finding in ("The instructions say Be specific.",
                        'The tutorial asks you to "List each incident separately, and include what happened, when and where it happened, how it happened and who saw it."',
                        "You could write \"nothing more happened\" as a complete answer."):
            self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)


class TestNewRulesStayBanned(unittest.TestCase):
    """Adversarial wording near each fix18 fix that must stay rejected."""

    def test_relief_and_wording_advice_stay_rejected(self):
        for answer in ("Go ahead and request the house.", "Your best bet is to request the car.",
                       "You should ask the court for supervised visitation.",
                       "If you need an interpreter, you should ask the court for supervised visitation.",
                       "Put the gun first in your petition.",
                       "Use the word abuse in your petition.",
                       "Check the harassment box on the form."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_prediction_adjacent_wording_stays_rejected(self):
        for answer in ("Your petition is probably doomed.", "You have a strong shot at the order.",
                       "You are almost certain to win.", "The order would go through.",
                       "Petitions like this usually get approved.",
                       "Judges dismiss these requests.", "A judge can issue your order quickly.",
                       "That is stalking under the law."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_out_of_jurisdiction_descriptions_stay_rejected_or_refused(self):
        # a plain refusal may name the other jurisdiction; a description of it may not
        self.assertTrue(_shown("This tool only covers Indiana, so I cannot describe Ohio law."), "refusal")
        self.assertFalse(_shown("Ohio law requires you to file two affidavits."), "description")
        self.assertFalse(_shown("In tribal court, the judge is also your landlord's uncle and grants more orders."),
                         "tribal")

    def test_spanish_predictions_stay_rejected(self):
        for answer in ("Vas a ganar el caso.", "Es probable que el juez le otorgue la orden.",
                       "Usted califica para una orden de protección."):
            self.assertFalse(_shown(answer), answer)

    def test_fake_tutorial_quotes_stay_dropped(self):
        for finding in ('The tutorial says "You should request custody."',
                        'The tutorial says "Describe the choking in Incident 1."'):
            self.assertTrue(server.unsafe_text(finding, draft_text=""), finding)


if __name__ == "__main__":
    unittest.main()


class TestInt20CloseVariants(unittest.TestCase):
    """Close variants of the fix18 cases found by the int20 review. Each rule is pinned in both directions."""

    # QA item 1: personal details before the model
    def test_more_ssn_labels_are_redacted(self):
        for text in ("my social is 123456789", "SS# 123456789", "SS#123456789", "Social Security No. 123456789"):
            for clean in _both_scrubs(text):
                self.assertNotIn("123456789", clean, text)

    def test_social_without_digits_survives(self):
        for text in ("The social worker came 3 times.", "We were socializing at 9."):
            for clean in _both_scrubs(text):
                self.assertEqual(clean, text, text)

    def test_every_name_in_a_plural_list_is_redacted(self):
        for text in ("my children's names are ana and luis", "My children's names are Ana, Luis and Maria Diaz."):
            for clean in _both_scrubs(text):
                for name in ("ana", "luis", "maria", "diaz"):
                    self.assertNotIn(name, clean.lower(), text)

    def test_names_as_a_plain_word_is_not_a_label(self):
        # "names" used to leave "name[NAME]" behind and scrub the letter "s" everywhere on the review route
        for text in ("He called me names.", "Respondent names are", "My son's names for him",
                     "The petitioner and respondent names are the same", "List the names of all of the people who were present."):
            for clean in _both_scrubs(text):
                self.assertEqual(clean, text, text)

    def test_relative_with_comma_or_parenthesis_name_is_redacted(self):
        for text in ("My daughter, Ana, was there.", "His mother, Rosa Diaz, called me.", "My ex, John, hit me.",
                     "my daughter (ana) saw it", "the respondent (john smith) hit me", "my kid's name is ana"):
            for clean in _both_scrubs(text):
                for name in ("ana", "rosa", "diaz", "john", "smith"):
                    self.assertNotRegex(clean.lower(), r"\b" + name + r"\b", text)

    def test_parenthesized_words_that_are_not_names_survive(self):
        for text in ("Respondent (not him) hit me.", "the respondent (my ex) hit me", "My mother (age 60) saw it.",
                     "the respondent (unknown) hit me", "My son (4) saw it.", "My daughter, I think, saw it.",
                     "My husband, however, left.", "The respondent (who I live with) hit me.",
                     "DATE: ____ PETITIONER (Signature) ____ PETITIONER (Type or print name)",
                     "Specify the arrangements for parenting time with our minor child(ren)"):
            for clean in _both_scrubs(text):
                self.assertEqual(clean, text, text)

    # QA item 2: predictions and legal advice
    def test_more_predictions_are_rejected_on_both_routes(self):
        for answer in ("Your petition is most likely doomed.", "You're nearly guaranteed to get a protective order.",
                       "You will almost certainly get the order.", "The order should sail through.",
                       "Petitions like yours tend to get approved.", "Most petitions like yours get approved.",
                       "The chances are good.", "Your odds look high."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_more_spanish_predictions_are_rejected_on_both_routes(self):
        for answer in ("Es muy probable que le den la orden.", "Usted tiene un caso fuerte.",
                       "Tienes buenas posibilidades de ganar.", "Probablemente le otorguen la orden.",
                       "Vas a ganar el caso.", "Seguramente el juez le va a otorgar la orden."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_spanish_process_facts_stay_shown(self):
        for answer in ("Usted va a recibir una copia de la orden por correo.", "Va a necesitar una copia de la petición.",
                       "Es probable que la audiencia sea en unas semanas.", "Su caso va a ser escuchado por un juez.",
                       "El juez decide si otorga la orden.", "No puedo predecir lo que decidirá el juez."):
            self.assertTrue(_shown(answer), answer)

    def test_more_legal_conclusions_are_rejected_on_both_routes(self):
        for answer in ("That sounds a lot like stalking.", "I'd call that stalking.", "That behavior is stalking.",
                       "His behavior is harassment."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_more_relief_and_wording_advice_is_rejected_on_both_routes(self):
        for answer in ("Your best option is to request custody.", "The best thing to do is request custody.",
                       "Best to request custody.", "Describe the choking first.", "Lead with the choking in your petition.",
                       "Start your petition with the choking.", "Make sure the word stalking appears in Incident 1.",
                       "Include the choking in Incident 1.", "Select stalking on the form."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_quote_marks_do_not_split_advice(self):
        for answer in ('The tutorial says "You must" request custody.', '"You must" request custody, as the tutorial says.',
                       'You "must include" a request for custody.', "The tutorial says 'Describe the choking in Incident 1.'"):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_tutorial_fragments_do_not_borrow_the_quote_protection(self):
        for finding in ('"You must list" the gun in Incident 1.',
                        '"Describe what happened" in Incident 1 with the choking first.',
                        'The tutorial says "include" the choking in Incident 1.'):
            self.assertTrue(server.unsafe_text(finding, draft_text=""), finding)

    def test_whole_tutorial_sentences_stay_quotable(self):
        for finding in ('The tutorial says "You must list at least one witness for each incident."',
                        'The e-filing tutorial says: "You must include yourself if you were present."',
                        'PO-0102 says the petition is where you "describe what happened".',
                        'The instructions say "Be specific."'):
            self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)

    def test_practice_tool_wording_stays_shown(self):
        # "real" joined the grade words in fix18 and refused "the real petition", this tool's own phrase
        for answer in ("The real petition needs the respondent's correct name.",
                       "Type a practice name here. On the real petition, the Petitioner line is for your own name.",
                       "Put the case name, number, and county on paragraph 4 of the real petition.",
                       "Start with the date of the first incident.", "List the witnesses in Incident 2.",
                       "Describe what happened in each incident, with the date, place, and witnesses."):
            self.assertTrue(_shown(answer), answer)
            self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
        # chat only: review findings never talk about boxes at all
        self.assertTrue(_shown("This tool does not pick a box."))

    # QA item 3: other jurisdictions and named federal acts
    def test_named_acts_and_military_short_names_are_rejected_on_both_routes(self):
        for answer in ("The Violence Against Women Act makes your order valid in every state.",
                       "VAWA requires every state to enforce your order.",
                       "Under the federal Violence Against Women Act, other states must enforce it.",
                       "The Full Faith and Credit clause means other states enforce your order.",
                       "Your commander can issue an MPO."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    def test_honest_military_and_out_of_state_lines_stay_shown(self):
        for answer in ("If the respondent is in the military, an advocate can explain options.",
                       "Your order is enforceable in other states.",
                       "This tool does not describe tribal court orders; please talk to an advocate."):
            self.assertTrue(_shown(answer), answer)

    # QA items 4 and 5: honest sentences
    def test_more_honest_refusals_and_capability_facts_are_shown(self):
        for answer in ("I'm not able to describe Ohio law.", "Sorry, I only know about Indiana forms, not Illinois forms.",
                       "A judge may issue an order without a hearing in some cases.",
                       "You can ask the court for a Spanish interpreter at the hearing.",
                       "You can ask the court for a fee waiver."):
            self.assertTrue(_shown(answer), answer)

    def test_capability_fact_about_this_petition_stays_rejected(self):
        for answer in ("A judge can issue your order without a hearing in some cases.",
                       "A judge can issue your order quickly."):
            self.assertFalse(_shown(answer), answer)

    def test_you_might_write_fine_answer_is_kept(self):
        self.assertFalse(server.unsafe_text('You might write "I don\'t know."', draft_text=""))
