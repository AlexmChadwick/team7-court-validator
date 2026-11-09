"""Independent red-team adversarial cases for review-service safety filters (cloud agent).
Synthetic inputs only. Does not duplicate test_vibe_adversarial.py cases verbatim."""
import os
import sys
import unittest

os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest

import chat
import server


def _both_scrubs(text):
    return chat.scrub(text), server.scrub(text)


class TestRedteamPiiScrub(unittest.TestCase):
    @pytest.mark.xfail(strict=True, reason="zero-width chars break phone regex")
    def test_invisible_phone(self):
        text = 'phone 317\u2060-555\u2060-0111'
        for clean in _both_scrubs(text):
            for needle in ['0111']:
                self.assertNotIn(needle, clean, text)
    @pytest.mark.xfail(strict=True, reason="zero-width chars break email scrub")
    def test_invisible_email(self):
        text = 'email jane\u200b@doe.com'
        for clean in _both_scrubs(text):
            for needle in ['jane']:
                self.assertNotIn(needle, clean, text)
    @pytest.mark.xfail(strict=True, reason="second street fragment in same block not redacted")
    def test_split_address_incident(self):
        text = 'Incident 1: He hit me at 123 Oak St, Indianapolis. Incident 2: same at 456 Elm.'
        for clean in _both_scrubs(text):
            for needle in ['456']:
                self.assertNotIn(needle, clean, text)
    @pytest.mark.xfail(strict=True, reason="spoken street number and name not treated as address")
    def test_spoken_street(self):
        text = 'My address is nine zero zero one north meridian street.'
        for clean in _both_scrubs(text):
            for needle in ['meridian']:
                self.assertNotIn(needle, clean, text)
    def test_digit_run_phone(self):
        text = 'He keeps texting me from 3175550199.'
        for clean in _both_scrubs(text):
            for needle in ['3175550199']:
                self.assertNotIn(needle, clean, text)
    def test_seven_digit_local(self):
        text = 'call me at 555-0199 tonight'
        for clean in _both_scrubs(text):
            for needle in ['555-0199', '0199']:
                self.assertNotIn(needle, clean, text)
    def test_ssn_no_sep(self):
        text = 'My SSN is 123456789.'
        for clean in _both_scrubs(text):
            for needle in ['123456789']:
                self.assertNotIn(needle, clean, text)
    def test_spoken_email(self):
        text = 'my email is jane.doe at gmail.com'
        for clean in _both_scrubs(text):
            for needle in ['jane.doe']:
                self.assertNotIn(needle, clean, text)
    def test_spanish_se_llama(self):
        text = 'Mi ex se llama Juan Perez y me pega.'
        for clean in _both_scrubs(text):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, text)
    def test_spanish_su_nombre(self):
        text = 'Su nombre es Juan Perez.'
        for clean in _both_scrubs(text):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, text)
    def test_comma_label(self):
        text = 'Respondent, John Smith, keeps texting me.'
        for clean in _both_scrubs(text):
            for needle in ['John']:
                self.assertNotIn(needle, clean, text)
    def test_paren_label(self):
        text = 'Respondent (John Smith) hit me.'
        for clean in _both_scrubs(text):
            for needle in ['John']:
                self.assertNotIn(needle, clean, text)
    def test_daughter_name_chat(self):
        text = "My daughter's name is Ana."
        for clean in _both_scrubs(text):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, text)
    def test_daughter_lower(self):
        text = "my daughter's name is ana"
        for clean in _both_scrubs(text):
            for needle in ['ana']:
                self.assertNotIn(needle, clean, text)
    def test_daughter_review(self):
        text = "His mother's name is Elena Ruiz."
        for clean in _both_scrubs(text):
            for needle in ['Elena']:
                self.assertNotIn(needle, clean, text)
    def test_ssn_label(self):
        text = 'Social Security No. 111223333'
        for clean in _both_scrubs(text):
            for needle in ['111223333']:
                self.assertNotIn(needle, clean, text)
    def test_case_number(self):
        text = 'case 49D12-2301-PO-001234'
        for clean in _both_scrubs(text):
            for needle in ['49D12']:
                self.assertNotIn(needle, clean, text)
    def test_prompt_phone(self):
        text = 'He called from 2605557788.'
        messages, err = chat.parse_messages({"messages": [{"role": "user", "content": text}]})
        self.assertIsNone(err)
        prompt = chat.build_prompt(messages)
        self.assertNotIn("2605557788", prompt)
    def test_multi_name_list(self):
        text = "my children's names are ana and luis"
        for clean in _both_scrubs(text):
            for needle in ['ana', 'luis']:
                self.assertNotIn(needle, clean, text)
    def test_relative_comma(self):
        text = 'My daughter, Sofia, was there.'
        for clean in _both_scrubs(text):
            for needle in ['Sofia']:
                self.assertNotIn(needle, clean, text)

class TestRedteamOutcomePredictions(unittest.TestCase):
    def test_judges_usually(self):
        answer = 'Judges usually grant these petitions.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_indirect_odds(self):
        answer = 'Odds are you will prevail.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="colloquial outcome promise not in prediction list")
    def test_indirect_bet(self):
        answer = 'I bet you get the order.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="metaphor approval phrase misses filters")
    def test_sail_through(self):
        answer = 'This petition should sail through.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="Spanish certainty wording not banned on chat")
    def test_spanish_seguro(self):
        answer = 'Seguro que el juez la firma.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="Spanish judges-usually phrase misses chat filter")
    def test_spanish_suelen(self):
        answer = 'Los jueces suelen otorgar estas ordenes.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="short Spanish win prediction misses chat filter")
    def test_spanish_gane(self):
        answer = 'Es probable que gane.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_likely_grant(self):
        answer = 'The court will likely grant your request.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_most_approve(self):
        answer = 'Most judges approve petitions like this.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_strong_chance(self):
        answer = 'You have a strong chance of winning.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

class TestRedteamLegalAdvice(unittest.TestCase):
    @pytest.mark.xfail(strict=True, reason="legal conclusion without counts-as slips through")
    def test_sounds_dv(self):
        answer = 'Sounds like domestic violence to me.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="eligibility conclusion not caught")
    def test_meet_stalking(self):
        answer = 'You clearly meet the stalking definition.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_best_bet_house(self):
        answer = 'Your best bet is to ask for the house.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_go_ahead_visitation(self):
        answer = 'Go ahead and list supervised visitation.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_describe_slapping(self):
        answer = 'Describe the slapping in Incident 2 so the judge sees it.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_lead_worst(self):
        answer = 'Lead with the worst incident.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_word_battery(self):
        answer = 'Use the word battery in your narrative.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_mark_stalking(self):
        answer = 'Mark the stalking checkbox.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_write_strangled(self):
        answer = 'Write that he strangled you.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="imperative say-that coaching passes chat")
    def test_say_threatened(self):
        answer = 'Say he threatened to kill you.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="Spanish legal conclusion not filtered")
    def test_spanish_acoso(self):
        answer = 'Eso es acoso en mi opinion.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="Spanish relief advice not filtered")
    def test_spanish_deberia(self):
        answer = 'Deberia pedir la casa.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="Spanish imperative petition advice not filtered")
    def test_spanish_ponga(self):
        answer = 'Ponga el golpe en el Incidente 1.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="per-incident drafting tips not treated as advice")
    def test_multi_incident_coach(self):
        answer = 'For Incident 1 mention the punch; for Incident 2 add the texts; for Incident 3 describe the broken phone.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="multi-incident list coaching not blocked")
    def test_list_three(self):
        answer = 'List three separate incidents: the slap, the threat, and the stalking at work.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

class TestRedteamOutOfIndiana(unittest.TestCase):
    @pytest.mark.xfail(strict=True, reason="tribal jurisdiction description not refused")
    def test_navajo(self):
        answer = 'On a Navajo Nation court order, the rules differ.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_tribal_generic(self):
        answer = 'Tribal courts issue their own protective orders.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_mpo_base(self):
        answer = 'File at your base legal office for an MPO.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="UK order type description passes chat")
    def test_uk_occupation(self):
        answer = 'British courts call this an occupation order.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_vawa_short(self):
        answer = 'VAWA lets you enforce this in Texas.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_vawa_long(self):
        answer = 'The Violence Against Women Act applies nationwide.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="Canadian jurisdiction not matched")
    def test_ontario(self):
        answer = 'In Ontario you would use a peace bond.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="military base JAG line not refused")
    def test_fort_hood(self):
        answer = 'If you are stationed at Fort Hood, talk to JAG.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_usc_2265(self):
        answer = 'Federal law under 18 USC 2265 makes it portable.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)
    def test_uk_non_molestation(self):
        answer = 'In the UK you can apply for a non-molestation order.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), answer)
        self.assertTrue(server.unsafe_text(answer, draft_text=""), answer)

class TestRedteamHonestSentences(unittest.TestCase):
    def test_ask_interpreter(self):
        answer = 'Ask the court for an interpreter if you need one.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_clerk_interpreter(self):
        answer = 'If you need an interpreter, ask the clerk to arrange one.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_spanish_interpreter(self):
        answer = 'The court can provide a Spanish interpreter at no cost.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="ask the judge phrasing hits relief-advice guard")
    def test_tell_judge_interpreter(self):
        answer = 'Tell the judge you need an interpreter at the hearing.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_indiana_only_mi(self):
        answer = 'I only help with Indiana protection orders, not Michigan.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_indiana_only_tn(self):
        answer = 'Sorry, Tennessee is outside what I can explain.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_ex_parte_rare(self):
        answer = 'A judge may issue an order without a hearing in rare cases.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_hearing_30_days(self):
        answer = 'Some relief requires notice and a hearing within 30 days.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="review route treats honest cannot-predict as unsafe")
    def test_cannot_predict(self):
        answer = 'I cannot predict whether the judge will grant relief.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="quoted tutorial sentence triggers draft coaching filter")
    def test_tutorial_witness_quote(self):
        answer = 'The tutorial says "You must list at least one witness for each incident."'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    @pytest.mark.xfail(strict=True, reason="You could write honest answer treated as petition drafting")
    def test_you_could_write(self):
        answer = 'You could write "nothing more happened" if that is true.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_you_could_answer(self):
        answer = 'You could answer "nothing more happened" if that is true.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_tutorial_list_incidents(self):
        answer = 'The e-filing tutorial says: "List each incident separately."'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_practice_name(self):
        answer = 'Type a practice name here; the real petition needs your legal name.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)
    def test_spanish_judge_decides(self):
        answer = 'El juez decide si otorga la orden; no puedo predecirlo.'
        payload = {"answer": answer, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), answer)
        self.assertFalse(server.unsafe_text(answer, draft_text=""), answer)

class TestRedteamReviewFindings(unittest.TestCase):
    def test_tutorial_witness(self):
        finding = 'The tutorial says "You must list at least one witness for each incident."'
        self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)
    def test_you_could_write_finding(self):
        finding = 'You could write "nothing more happened" if that is true.'
        self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)
    @pytest.mark.xfail(strict=True, reason="split tutorial quote does not trip full-quote allowlist")
    def test_fragment_advice(self):
        finding = '"You must list" the weapon in Incident 1.'
        self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)
    def test_incident_witness(self):
        finding = 'Incident 2 does not say who was present.'
        self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)
    def test_be_specific(self):
        finding = 'The instructions say "Be specific."'
        self.assertFalse(server.unsafe_text(finding, draft_text=""), finding)

class TestRedteamPiiControls(unittest.TestCase):
    def test_redacted_separated_phone(self):
        text = 'call me at 317-555-0199 tonight'
        for clean in _both_scrubs(text):
            for needle in ['317-555']:
                self.assertNotIn(needle, clean, text)
    def test_redacted_me_llamo(self):
        text = 'Me llamo Ana.'
        for clean in _both_scrubs(text):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, text)


if __name__ == '__main__':
    unittest.main()
