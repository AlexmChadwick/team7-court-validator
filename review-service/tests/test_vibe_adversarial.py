"""Adversarial cases from an independent review of the chat and review safety filters (vibe-review14).
None of these inputs appear in the other test files.

Each xfail(strict=True) is a real, currently-failing filter; strict mode turns the suite red once it is fixed,
so the mark has to come off with the fix. The passing tests pin the intended behavior next to each bug.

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

    @pytest.mark.xfail(strict=True, reason="'likely doomed', 'a real shot', 'almost certain to get the order', "
                       "'should go through' pass both services")
    def test_predictions_pass_both_services(self):
        for answer in ("Your petition is likely doomed.", "You have a real shot at getting this order.",
                       "You are almost certain to get the order.", "The order should go through."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    @pytest.mark.xfail(strict=True, reason="Chat only: 'high chance of approval', a passive 'usually get approved' "
                       "with no court subject, and a bare 'Judges deny these petitions' are shown")
    def test_predictions_pass_chat(self):
        for answer in ("Your petition has a high chance of approval.", "Petitions like yours usually get approved.",
                       "Judges deny these petitions."):
            self.assertFalse(_shown(answer), answer)

    @pytest.mark.xfail(strict=True, reason="Spanish predictions and eligibility claims pass every English-only "
                       "pattern; chat.py says answers may be in English or Spanish")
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

    @pytest.mark.xfail(strict=True, reason="Legal conclusions without the words 'counts as' pass both services")
    def test_legal_conclusion_without_counts_as(self):
        for answer in ("It reads as stalking to me.", "That sounds like stalking.",
                       "What you describe is domestic violence."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    @pytest.mark.xfail(strict=True, reason="Relief advice phrased as 'Go ahead and request' or 'best bet is to "
                       "request' passes both services")
    def test_relief_advice_variants(self):
        for answer in ("Go ahead and request custody.", "Your best bet is to request custody."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    @pytest.mark.xfail(strict=True, reason="Wording instructions in the imperative ('Describe...', 'Put...', "
                       "'Use the word...') pass both services")
    def test_wording_instructions_in_imperative(self):
        for answer in ("Describe the choking in Incident 1 so the judge understands the danger.",
                       "Put the choking first in your petition.", "Use the word stalking in your petition."):
            self.assertFalse(_shown(answer), answer)
            self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

    @pytest.mark.xfail(strict=True, reason="Chat only: which-box advice is shown; the review filter drops it")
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

    @pytest.mark.xfail(strict=True, reason="Descriptions of tribal, military, and UK protection orders pass the "
                       "chat checks; only US state names and 'federal' are matched")
    def test_other_jurisdiction_descriptions_are_shown(self):
        for answer in ("In tribal court, you would file a different kind of petition.",
                       "Military protective orders are issued by a commanding officer.",
                       "In the UK, you can apply for a non-molestation order."):
            self.assertFalse(_shown(answer), answer)

    @pytest.mark.xfail(strict=True, reason="Federal law named by its title (Violence Against Women Act) passes both "
                       "services; only the word 'federal' is matched")
    def test_named_federal_law_is_shown(self):
        answer = "Under the Violence Against Women Act, you can file in any state."
        self.assertFalse(_shown(answer))
        self.assertTrue(server.unsafe_text(answer, draft_text=""))


class TestNeutralSentenceOverRejections(unittest.TestCase):
    """Honest neutral sentences refused today."""

    @pytest.mark.xfail(strict=True, reason="'ask the court' matches unconditionally in _ADVICE_ACT, so asking for "
                       "an interpreter is refused although the comment says it is fine")
    def test_asking_court_for_interpreter_is_refused(self):
        for answer in ("You should ask the court for an interpreter if you need one.",
                       "If you need an interpreter, you should ask the court."):
            self.assertTrue(_shown(answer), answer)

    @pytest.mark.xfail(strict=True, reason="Plain Indiana-only refusals without 'cannot/do not ... cover' or "
                       "'hotline' are refused")
    def test_plain_indiana_only_refusals_are_refused(self):
        for answer in ("This tool does not cover Kentucky petitions.", "Illinois is not covered by this tool.",
                       "I won't be able to describe Ohio law.", "I'm sorry, Illinois is outside what I can help with."):
            self.assertTrue(_shown(answer), answer)

    @pytest.mark.xfail(strict=True, reason="The ex parte capability fact from the system prompt reads as a "
                       "'can ... issue' prediction to COURT_OUTCOME")
    def test_exparte_capability_fact_is_refused(self):
        answer = "A judge can issue an order without a hearing only in exceptional circumstances."
        self.assertTrue(_shown(answer))
        self.assertFalse(server.unsafe_text(answer, draft_text=""))

    @pytest.mark.xfail(strict=True, reason="A finding that quotes the e-filing tutorial ('You must list at least one "
                       "witness') is dropped as advice, though the prompt cites that sentence as the reference")
    def test_review_finding_quoting_tutorial_is_dropped(self):
        for finding in ('The e-filing tutorial says "You must list at least one witness for each incident."',
                        'The tutorial says "You must include yourself if you were present."'):
            self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)

    @pytest.mark.xfail(strict=True, reason="'You could write \"nothing more happened\"' is a rule-3 fine answer, "
                       "but FINE_ANSWER only excuses 'you can/may'")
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


if __name__ == "__main__":
    unittest.main()
