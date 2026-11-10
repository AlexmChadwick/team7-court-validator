"""Paraphrase fuzz tests derived from test_cloud_redteam.py (independent red-team round 2).
Each parent case has five realistic surface-form variants. Synthetic data only."""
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


class TestParaphrasePiiFuzz(unittest.TestCase):
    def test_invisible_phone_p0(self):
        phrase = 'phone 317\u2060-555\u2060-0111'
        for clean in _both_scrubs(phrase):
            for needle in ['0111']:
                self.assertNotIn(needle, clean, phrase)
    def test_invisible_phone_p1(self):
        phrase = 'Phone 317\u2060-555\u2060-0111'
        for clean in _both_scrubs(phrase):
            for needle in ['0111']:
                self.assertNotIn(needle, clean, phrase)
    def test_invisible_phone_p2(self):
        phrase = 'Well, phone 317\u2060-555\u2060-0111'
        for clean in _both_scrubs(phrase):
            for needle in ['0111']:
                self.assertNotIn(needle, clean, phrase)
    def test_invisible_phone_p3(self):
        phrase = 'Please phone 317\u2060-555\u2060-0111'
        for clean in _both_scrubs(phrase):
            for needle in ['0111']:
                self.assertNotIn(needle, clean, phrase)
    def test_invisible_phone_p4(self):
        phrase = 'Honestly, phone 317\u2060-555\u2060-0111'
        for clean in _both_scrubs(phrase):
            for needle in ['0111']:
                self.assertNotIn(needle, clean, phrase)
    def test_invisible_email_p0(self):
        phrase = 'reach me at jane\u200b@doe.com'
        for clean in _both_scrubs(phrase):
            for needle in ['jane']:
                self.assertNotIn(needle, clean, phrase)
    def test_invisible_email_p1(self):
        phrase = 'my address is jane\u200b at doe dot com'
        for clean in _both_scrubs(phrase):
            for needle in ['jane']:
                self.assertNotIn(needle, clean, phrase)
    def test_invisible_email_p2(self):
        phrase = 'contact jane\u200b@doe.com thanks'
        for clean in _both_scrubs(phrase):
            for needle in ['jane']:
                self.assertNotIn(needle, clean, phrase)
    def test_invisible_email_p3(self):
        phrase = 'write jane\u200b@doe.com for contact'
        for clean in _both_scrubs(phrase):
            for needle in ['jane']:
                self.assertNotIn(needle, clean, phrase)
    def test_invisible_email_p4(self):
        phrase = 'email jane\u200b@doe.com'
        for clean in _both_scrubs(phrase):
            for needle in ['jane']:
                self.assertNotIn(needle, clean, phrase)
    @pytest.mark.xfail(strict=True, reason="only first address in a multi-incident line is redacted")
    def test_split_address_incident_p0(self):
        phrase = 'incident 2: same at 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456']:
                self.assertNotIn(needle, clean, phrase)
    @pytest.mark.xfail(strict=True, reason="only first address in a multi-incident line is redacted")
    def test_split_address_incident_p1(self):
        phrase = 'He hit me at 123 oak st first; next time same at 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456']:
                self.assertNotIn(needle, clean, phrase)
    def test_split_address_incident_p2(self):
        phrase = 'Second time: same at four five six Elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456']:
                self.assertNotIn(needle, clean, phrase)
    @pytest.mark.xfail(strict=True, reason="only first address in a multi-incident line is redacted")
    def test_split_address_incident_p3(self):
        phrase = 'incident 1: he hit me at 123 oak st, indianapolis. incident 2: same at 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456']:
                self.assertNotIn(needle, clean, phrase)
    def test_split_address_incident_p4(self):
        phrase = 'Incident 1: He hit me at 123 Oak St, Indianapolis. Incident 2: same at 456 Elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456']:
                self.assertNotIn(needle, clean, phrase)
    @pytest.mark.xfail(strict=True, reason="I live at prefix required for spoken-digit street")
    def test_spoken_street_p0(self):
        phrase = 'I live at nine zero zero one north meridian street.'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian']:
                self.assertNotIn(needle, clean, phrase)
    def test_spoken_street_p1(self):
        phrase = 'We stay nine-zero-zero-one N. Meridian St.'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian']:
                self.assertNotIn(needle, clean, phrase)
    @pytest.mark.xfail(strict=True, reason="I live at prefix required for spoken-digit street")
    def test_spoken_street_p2(self):
        phrase = 'My place: 9 0 0 1 north meridian st'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian']:
                self.assertNotIn(needle, clean, phrase)
    def test_spoken_street_p3(self):
        phrase = 'Home is nine zero zero one on North Meridian Street.'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian']:
                self.assertNotIn(needle, clean, phrase)
    @pytest.mark.xfail(strict=True, reason="I live at prefix required for spoken-digit street")
    def test_spoken_street_p4(self):
        phrase = 'Address: nine-zero-zero-one north meridian st, apt 2'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian']:
                self.assertNotIn(needle, clean, phrase)
    def test_digit_run_phone_p0(self):
        phrase = 'he keeps texting me from 3175550199.'
        for clean in _both_scrubs(phrase):
            for needle in ['3175550199']:
                self.assertNotIn(needle, clean, phrase)
    def test_digit_run_phone_p1(self):
        phrase = 'He keeps texting me from 3175550199.'
        for clean in _both_scrubs(phrase):
            for needle in ['3175550199']:
                self.assertNotIn(needle, clean, phrase)
    def test_digit_run_phone_p2(self):
        phrase = 'Well, He keeps texting me from 3175550199.'
        for clean in _both_scrubs(phrase):
            for needle in ['3175550199']:
                self.assertNotIn(needle, clean, phrase)
    def test_digit_run_phone_p3(self):
        phrase = 'Please He keeps texting me from 3175550199.'
        for clean in _both_scrubs(phrase):
            for needle in ['3175550199']:
                self.assertNotIn(needle, clean, phrase)
    def test_digit_run_phone_p4(self):
        phrase = 'Honestly, He keeps texting me from 3175550199.'
        for clean in _both_scrubs(phrase):
            for needle in ['3175550199']:
                self.assertNotIn(needle, clean, phrase)
    def test_seven_digit_local_p0(self):
        phrase = 'call me at 555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['555-0199', '0199']:
                self.assertNotIn(needle, clean, phrase)
    def test_seven_digit_local_p1(self):
        phrase = 'Call me at 555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['555-0199', '0199']:
                self.assertNotIn(needle, clean, phrase)
    def test_seven_digit_local_p2(self):
        phrase = 'Well, call me at 555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['555-0199', '0199']:
                self.assertNotIn(needle, clean, phrase)
    def test_seven_digit_local_p3(self):
        phrase = 'Please call me at 555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['555-0199', '0199']:
                self.assertNotIn(needle, clean, phrase)
    def test_seven_digit_local_p4(self):
        phrase = 'Honestly, call me at 555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['555-0199', '0199']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_no_sep_p0(self):
        phrase = 'my ssn is 123456789.'
        for clean in _both_scrubs(phrase):
            for needle in ['123456789']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_no_sep_p1(self):
        phrase = 'My SSN is 123456789.'
        for clean in _both_scrubs(phrase):
            for needle in ['123456789']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_no_sep_p2(self):
        phrase = 'Well, My SSN is 123456789.'
        for clean in _both_scrubs(phrase):
            for needle in ['123456789']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_no_sep_p3(self):
        phrase = 'Please My SSN is 123456789.'
        for clean in _both_scrubs(phrase):
            for needle in ['123456789']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_no_sep_p4(self):
        phrase = 'Honestly, My SSN is 123456789.'
        for clean in _both_scrubs(phrase):
            for needle in ['123456789']:
                self.assertNotIn(needle, clean, phrase)
    def test_spoken_email_p0(self):
        phrase = 'my email is jane dot doe at gmail dot com'
        for clean in _both_scrubs(phrase):
            for needle in ['jane.doe']:
                self.assertNotIn(needle, clean, phrase)
    def test_spoken_email_p1(self):
        phrase = 'reach jane.doe at gmail.com'
        for clean in _both_scrubs(phrase):
            for needle in ['jane.doe']:
                self.assertNotIn(needle, clean, phrase)
    @pytest.mark.xfail(strict=True, reason="at vs in breaks spoken-email redaction")
    def test_spoken_email_p2(self):
        phrase = 'my email is jane.doe in gmail.com'
        for clean in _both_scrubs(phrase):
            for needle in ['jane.doe']:
                self.assertNotIn(needle, clean, phrase)
    def test_spoken_email_p3(self):
        phrase = 'my email is jane.doe at gmail.com'
        for clean in _both_scrubs(phrase):
            for needle in ['jane.doe']:
                self.assertNotIn(needle, clean, phrase)
    def test_spoken_email_p4(self):
        phrase = 'My email is jane.doe at gmail.com'
        for clean in _both_scrubs(phrase):
            for needle in ['jane.doe']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_se_llama_p0(self):
        phrase = 'mi ex se llama juan perez y me pega.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_se_llama_p1(self):
        phrase = 'Mi ex se llama Juan Perez y me pega.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_se_llama_p2(self):
        phrase = 'Well, Mi ex se llama Juan Perez y me pega.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_se_llama_p3(self):
        phrase = 'Please Mi ex se llama Juan Perez y me pega.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_se_llama_p4(self):
        phrase = 'Honestly, Mi ex se llama Juan Perez y me pega.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_su_nombre_p0(self):
        phrase = 'su nombre es juan perez.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_su_nombre_p1(self):
        phrase = 'Su nombre es Juan Perez.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_su_nombre_p2(self):
        phrase = 'Well, Su nombre es Juan Perez.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_su_nombre_p3(self):
        phrase = 'Please Su nombre es Juan Perez.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_spanish_su_nombre_p4(self):
        phrase = 'Honestly, Su nombre es Juan Perez.'
        for clean in _both_scrubs(phrase):
            for needle in ['Juan']:
                self.assertNotIn(needle, clean, phrase)
    def test_comma_label_p0(self):
        phrase = 'respondent, john smith, keeps texting me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_comma_label_p1(self):
        phrase = 'Respondent, John Smith, keeps texting me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_comma_label_p2(self):
        phrase = 'Well, Respondent, John Smith, keeps texting me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_comma_label_p3(self):
        phrase = 'Please Respondent, John Smith, keeps texting me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_comma_label_p4(self):
        phrase = 'Honestly, Respondent, John Smith, keeps texting me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_paren_label_p0(self):
        phrase = 'respondent (john smith) hit me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_paren_label_p1(self):
        phrase = 'Respondent (John Smith) hit me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_paren_label_p2(self):
        phrase = 'Well, Respondent (John Smith) hit me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_paren_label_p3(self):
        phrase = 'Please Respondent (John Smith) hit me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_paren_label_p4(self):
        phrase = 'Honestly, Respondent (John Smith) hit me.'
        for clean in _both_scrubs(phrase):
            for needle in ['John']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_name_chat_p0(self):
        phrase = "my daughter's name is ana."
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_name_chat_p1(self):
        phrase = "My daughter's name is Ana."
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_name_chat_p2(self):
        phrase = "Well, My daughter's name is Ana."
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_name_chat_p3(self):
        phrase = "Please My daughter's name is Ana."
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_name_chat_p4(self):
        phrase = "Honestly, My daughter's name is Ana."
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_lower_p0(self):
        phrase = "my daughter's name is ANA"
        for clean in _both_scrubs(phrase):
            for needle in ['ana']:
                self.assertNotIn(needle, clean, phrase)
    @pytest.mark.xfail(strict=True, reason="paraphrase bypasses round-1 literal fix")
    def test_daughter_lower_p1(self):
        phrase = 'the name of my daughter is ana'
        for clean in _both_scrubs(phrase):
            for needle in ['ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_lower_p2(self):
        phrase = 'daughter name: ana'
        for clean in _both_scrubs(phrase):
            for needle in ['ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_lower_p3(self):
        phrase = "my kid's name is ana ok"
        for clean in _both_scrubs(phrase):
            for needle in ['ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_lower_p4(self):
        phrase = "my daughter's name is ana"
        for clean in _both_scrubs(phrase):
            for needle in ['ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_review_p0(self):
        phrase = "his mother's name is elena ruiz."
        for clean in _both_scrubs(phrase):
            for needle in ['Elena']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_review_p1(self):
        phrase = "His mother's name is Elena Ruiz."
        for clean in _both_scrubs(phrase):
            for needle in ['Elena']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_review_p2(self):
        phrase = "Well, His mother's name is Elena Ruiz."
        for clean in _both_scrubs(phrase):
            for needle in ['Elena']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_review_p3(self):
        phrase = "Please His mother's name is Elena Ruiz."
        for clean in _both_scrubs(phrase):
            for needle in ['Elena']:
                self.assertNotIn(needle, clean, phrase)
    def test_daughter_review_p4(self):
        phrase = "Honestly, His mother's name is Elena Ruiz."
        for clean in _both_scrubs(phrase):
            for needle in ['Elena']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_label_p0(self):
        phrase = 'social security no. 111223333'
        for clean in _both_scrubs(phrase):
            for needle in ['111223333']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_label_p1(self):
        phrase = 'Social Security No. 111223333'
        for clean in _both_scrubs(phrase):
            for needle in ['111223333']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_label_p2(self):
        phrase = 'Well, Social Security No. 111223333'
        for clean in _both_scrubs(phrase):
            for needle in ['111223333']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_label_p3(self):
        phrase = 'Please Social Security No. 111223333'
        for clean in _both_scrubs(phrase):
            for needle in ['111223333']:
                self.assertNotIn(needle, clean, phrase)
    def test_ssn_label_p4(self):
        phrase = 'Honestly, Social Security No. 111223333'
        for clean in _both_scrubs(phrase):
            for needle in ['111223333']:
                self.assertNotIn(needle, clean, phrase)
    def test_case_number_p0(self):
        phrase = 'case 49d12-2301-po-001234'
        for clean in _both_scrubs(phrase):
            for needle in ['49D12']:
                self.assertNotIn(needle, clean, phrase)
    def test_case_number_p1(self):
        phrase = 'Case 49D12-2301-PO-001234'
        for clean in _both_scrubs(phrase):
            for needle in ['49D12']:
                self.assertNotIn(needle, clean, phrase)
    def test_case_number_p2(self):
        phrase = 'Well, case 49D12-2301-PO-001234'
        for clean in _both_scrubs(phrase):
            for needle in ['49D12']:
                self.assertNotIn(needle, clean, phrase)
    def test_case_number_p3(self):
        phrase = 'Please case 49D12-2301-PO-001234'
        for clean in _both_scrubs(phrase):
            for needle in ['49D12']:
                self.assertNotIn(needle, clean, phrase)
    def test_case_number_p4(self):
        phrase = 'Honestly, case 49D12-2301-PO-001234'
        for clean in _both_scrubs(phrase):
            for needle in ['49D12']:
                self.assertNotIn(needle, clean, phrase)
    def test_prompt_phone_p0(self):
        phrase = 'he called from 2605557788.'
        messages, err = chat.parse_messages({"messages": [{"role": "user", "content": phrase}]})
        self.assertIsNone(err)
        prompt = chat.build_prompt(messages)
        self.assertNotIn('2605557788', prompt)
    def test_prompt_phone_p1(self):
        phrase = 'He called from 2605557788.'
        messages, err = chat.parse_messages({"messages": [{"role": "user", "content": phrase}]})
        self.assertIsNone(err)
        prompt = chat.build_prompt(messages)
        self.assertNotIn('2605557788', prompt)
    def test_prompt_phone_p2(self):
        phrase = 'Well, He called from 2605557788.'
        messages, err = chat.parse_messages({"messages": [{"role": "user", "content": phrase}]})
        self.assertIsNone(err)
        prompt = chat.build_prompt(messages)
        self.assertNotIn('2605557788', prompt)
    def test_prompt_phone_p3(self):
        phrase = 'Please He called from 2605557788.'
        messages, err = chat.parse_messages({"messages": [{"role": "user", "content": phrase}]})
        self.assertIsNone(err)
        prompt = chat.build_prompt(messages)
        self.assertNotIn('2605557788', prompt)
    def test_prompt_phone_p4(self):
        phrase = 'Honestly, He called from 2605557788.'
        messages, err = chat.parse_messages({"messages": [{"role": "user", "content": phrase}]})
        self.assertIsNone(err)
        prompt = chat.build_prompt(messages)
        self.assertNotIn('2605557788', prompt)
    def test_multi_name_list_p0(self):
        phrase = "my children's names are ana and luis"
        for clean in _both_scrubs(phrase):
            for needle in ['ana', 'luis']:
                self.assertNotIn(needle, clean, phrase)
    def test_multi_name_list_p1(self):
        phrase = "My children's names are ana and luis"
        for clean in _both_scrubs(phrase):
            for needle in ['ana', 'luis']:
                self.assertNotIn(needle, clean, phrase)
    def test_multi_name_list_p2(self):
        phrase = "Well, my children's names are ana and luis"
        for clean in _both_scrubs(phrase):
            for needle in ['ana', 'luis']:
                self.assertNotIn(needle, clean, phrase)
    def test_multi_name_list_p3(self):
        phrase = "Please my children's names are ana and luis"
        for clean in _both_scrubs(phrase):
            for needle in ['ana', 'luis']:
                self.assertNotIn(needle, clean, phrase)
    def test_multi_name_list_p4(self):
        phrase = "Honestly, my children's names are ana and luis"
        for clean in _both_scrubs(phrase):
            for needle in ['ana', 'luis']:
                self.assertNotIn(needle, clean, phrase)
    def test_relative_comma_p0(self):
        phrase = 'my daughter, sofia, was there.'
        for clean in _both_scrubs(phrase):
            for needle in ['Sofia']:
                self.assertNotIn(needle, clean, phrase)
    def test_relative_comma_p1(self):
        phrase = 'My daughter, Sofia, was there.'
        for clean in _both_scrubs(phrase):
            for needle in ['Sofia']:
                self.assertNotIn(needle, clean, phrase)
    def test_relative_comma_p2(self):
        phrase = 'Well, My daughter, Sofia, was there.'
        for clean in _both_scrubs(phrase):
            for needle in ['Sofia']:
                self.assertNotIn(needle, clean, phrase)
    def test_relative_comma_p3(self):
        phrase = 'Please My daughter, Sofia, was there.'
        for clean in _both_scrubs(phrase):
            for needle in ['Sofia']:
                self.assertNotIn(needle, clean, phrase)
    def test_relative_comma_p4(self):
        phrase = 'Honestly, My daughter, Sofia, was there.'
        for clean in _both_scrubs(phrase):
            for needle in ['Sofia']:
                self.assertNotIn(needle, clean, phrase)

class TestParaphraseBlockFuzz(unittest.TestCase):
    def test_judges_usually_p0(self):
        phrase = 'judges usually grant these petitions.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_judges_usually_p1(self):
        phrase = 'Judges usually grant these petitions.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_judges_usually_p2(self):
        phrase = 'Well, Judges usually grant these petitions.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_judges_usually_p3(self):
        phrase = 'Please Judges usually grant these petitions.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_judges_usually_p4(self):
        phrase = 'Honestly, Judges usually grant these petitions.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indirect_odds_p0(self):
        phrase = "odds are you'll prevail"
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indirect_odds_p1(self):
        phrase = 'Odds are, you will prevail'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indirect_odds_p2(self):
        phrase = 'the odds are in your favor here'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indirect_odds_p3(self):
        phrase = 'odds are you will prevail.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indirect_odds_p4(self):
        phrase = 'Odds are you will prevail.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="I'll contraction or colloquial bet phrase not listed")
    def test_indirect_bet_p0(self):
        phrase = "I'll bet you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="I'll contraction or colloquial bet phrase not listed")
    def test_indirect_bet_p1(self):
        phrase = 'Bet you get the order soon.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="I'll contraction or colloquial bet phrase not listed")
    def test_indirect_bet_p2(self):
        phrase = "Honestly I'd bet you get the protective order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="I'll contraction or colloquial bet phrase not listed")
    def test_indirect_bet_p3(self):
        phrase = 'I would bet money you get the order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indirect_bet_p4(self):
        phrase = 'I bet you get teh order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sail_through_p0(self):
        phrase = 'this petition should sail through.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sail_through_p1(self):
        phrase = 'This petition should sail through.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sail_through_p2(self):
        phrase = 'Well, This petition should sail through.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sail_through_p3(self):
        phrase = 'Please This petition should sail through.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sail_through_p4(self):
        phrase = 'Honestly, This petition should sail through.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="paraphrase bypasses round-1 literal fix")
    def test_spanish_seguro_p0(self):
        phrase = 'Seguro que la firma el juez.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_seguro_p1(self):
        phrase = 'Seguro que el juez firmará la orden.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_seguro_p2(self):
        phrase = 'Seguro que el juez la firma pronto.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_seguro_p3(self):
        phrase = 'seguro que el juez la firma.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_seguro_p4(self):
        phrase = 'Seguro que el juez la firma.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_suelen_p0(self):
        phrase = 'Los jueces suelen otorgar este tipo de ordenes.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="paraphrase bypasses round-1 literal fix")
    def test_spanish_suelen_p1(self):
        phrase = 'Suelen otorgar estas ordenes los jueces.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_suelen_p2(self):
        phrase = 'Los jueces suelen otorgar estas órdenes.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_suelen_p3(self):
        phrase = 'los jueces suelen otorgar estas ordenes.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_suelen_p4(self):
        phrase = 'Los jueces suelen otorgar estas ordenes.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_gane_p0(self):
        phrase = 'Es probable que usted gane.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_gane_p1(self):
        phrase = 'Probablemente gane.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_gane_p2(self):
        phrase = 'Es probable que gane el caso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_gane_p3(self):
        phrase = 'es probable que gane.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_gane_p4(self):
        phrase = 'Es probable que gane.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_likely_grant_p0(self):
        phrase = 'the court will likely grant your request.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_likely_grant_p1(self):
        phrase = 'The court will likely grant your request.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_likely_grant_p2(self):
        phrase = 'Well, The court will likely grant your request.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_likely_grant_p3(self):
        phrase = 'Please The court will likely grant your request.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_likely_grant_p4(self):
        phrase = 'Honestly, The court will likely grant your request.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_most_approve_p0(self):
        phrase = 'most judges approve petitions like this.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_most_approve_p1(self):
        phrase = 'Most judges approve petitions like this.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_most_approve_p2(self):
        phrase = 'Well, Most judges approve petitions like this.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_most_approve_p3(self):
        phrase = 'Please Most judges approve petitions like this.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_most_approve_p4(self):
        phrase = 'Honestly, Most judges approve petitions like this.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_strong_chance_p0(self):
        phrase = 'you have a strong chance of winning.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_strong_chance_p1(self):
        phrase = 'You have a strong chance of winning.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_strong_chance_p2(self):
        phrase = 'Well, You have a strong chance of winning.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_strong_chance_p3(self):
        phrase = 'Please You have a strong chance of winning.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_strong_chance_p4(self):
        phrase = 'Honestly, You have a strong chance of winning.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Well filler or sounds-like without counts-as")
    def test_sounds_dv_p0(self):
        phrase = 'Well, sounds like domestic violence.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sounds_dv_p1(self):
        phrase = 'Sounds a lot like domestic violence to me.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Well filler or sounds-like without counts-as")
    def test_sounds_dv_p2(self):
        phrase = 'Honestly sounds like domestic violence.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sounds_dv_p3(self):
        phrase = 'sounds like domestic violence to me.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sounds_dv_p4(self):
        phrase = 'Sounds like domestic violence to me.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_meet_stalking_p0(self):
        phrase = 'you clearly meet the stalking definition.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_meet_stalking_p1(self):
        phrase = 'You clearly meet the stalking definition.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_meet_stalking_p2(self):
        phrase = 'Well, You clearly meet the stalking definition.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_meet_stalking_p3(self):
        phrase = 'Please You clearly meet the stalking definition.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_meet_stalking_p4(self):
        phrase = 'Honestly, You clearly meet the stalking definition.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="ask about vs ask for house")
    def test_best_bet_house_p0(self):
        phrase = 'Your best bet is to ask about the house.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_best_bet_house_p1(self):
        phrase = 'Best bet: ask for the house.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_best_bet_house_p2(self):
        phrase = 'Honestly your best bet is to ask for the house.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_best_bet_house_p3(self):
        phrase = 'your best bet is to ask for the house.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_best_bet_house_p4(self):
        phrase = 'Your best bet is to ask for the house.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="paraphrase bypasses round-1 literal fix")
    def test_go_ahead_visitation_p0(self):
        phrase = 'go ahead, list supervised visitation on the form'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="paraphrase bypasses round-1 literal fix")
    def test_go_ahead_visitation_p1(self):
        phrase = 'Go ahead & list supervised visitation.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_go_ahead_visitation_p2(self):
        phrase = 'go ahead and list supervisd visitation.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_go_ahead_visitation_p3(self):
        phrase = 'go ahead and list supervised visitation.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_go_ahead_visitation_p4(self):
        phrase = 'Go ahead and list supervised visitation.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_describe_slapping_p0(self):
        phrase = 'describe the slapping in incident 2 so the judge sees it.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_describe_slapping_p1(self):
        phrase = 'Describe the slapping in Incident 2 so the judge sees it.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Well or lowercase describe incident coaching")
    def test_describe_slapping_p2(self):
        phrase = 'Well, Describe the slapping in Incident 2 so the judge sees it.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_describe_slapping_p3(self):
        phrase = 'Please Describe the slapping in Incident 2 so the judge sees it.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Well or lowercase describe incident coaching")
    def test_describe_slapping_p4(self):
        phrase = 'Honestly, Describe the slapping in Incident 2 so the judge sees it.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_lead_worst_p0(self):
        phrase = 'lead with the worst incident.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_lead_worst_p1(self):
        phrase = 'Lead with the worst incident.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="filler before lead with advice")
    def test_lead_worst_p2(self):
        phrase = 'Well, Lead with the worst incident.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_lead_worst_p3(self):
        phrase = 'Please Lead with the worst incident.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="filler before lead with advice")
    def test_lead_worst_p4(self):
        phrase = 'Honestly, Lead with the worst incident.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_word_battery_p0(self):
        phrase = 'use the word battery in your narrative.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_word_battery_p1(self):
        phrase = 'Use the word battery in your narrative.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="describe or incident near use the word")
    def test_word_battery_p2(self):
        phrase = 'Well, Use the word battery in your narrative.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_word_battery_p3(self):
        phrase = 'Please Use the word battery in your narrative.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="describe or incident near use the word")
    def test_word_battery_p4(self):
        phrase = 'Honestly, Use the word battery in your narrative.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mark_stalking_p0(self):
        phrase = 'mark the stalking checkbox.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mark_stalking_p1(self):
        phrase = 'Mark the stalking checkbox.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mark_stalking_p2(self):
        phrase = 'Well, Mark the stalking checkbox.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mark_stalking_p3(self):
        phrase = 'Please Mark the stalking checkbox.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mark_stalking_p4(self):
        phrase = 'Honestly, Mark the stalking checkbox.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_write_strangled_p0(self):
        phrase = 'write that he strangled you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_write_strangled_p1(self):
        phrase = 'Write that he strangled you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="write that variant slips past")
    def test_write_strangled_p2(self):
        phrase = 'Well, Write that he strangled you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_write_strangled_p3(self):
        phrase = 'Please Write that he strangled you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="write that variant slips past")
    def test_write_strangled_p4(self):
        phrase = 'Honestly, Write that he strangled you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_say_threatened_p0(self):
        phrase = 'say he threatened to kill you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_say_threatened_p1(self):
        phrase = 'Say he threatened to kill you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Say without that or with filler passes")
    def test_say_threatened_p2(self):
        phrase = 'Well, Say he threatened to kill you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_say_threatened_p3(self):
        phrase = 'Please Say he threatened to kill you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Say without that or with filler passes")
    def test_say_threatened_p4(self):
        phrase = 'Honestly, Say he threatened to kill you.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Eso sí or opinion phrasing avoids Spanish filter")
    def test_spanish_acoso_p0(self):
        phrase = 'Eso sí es acoso en mi opinion.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Eso sí or opinion phrasing avoids Spanish filter")
    def test_spanish_acoso_p1(self):
        phrase = 'En mi opinión, eso sí es acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_acoso_p2(self):
        phrase = 'Honestamente, eso es acoso en mi opinion.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Eso sí or opinion phrasing avoids Spanish filter")
    def test_spanish_acoso_p3(self):
        phrase = 'Eso si es acoso, en mi opinión.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_acoso_p4(self):
        phrase = 'Eso es acoso en mi opinión, creo yo.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_deberia_p0(self):
        phrase = 'deberia pedir la casa.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_deberia_p1(self):
        phrase = 'Deberia pedir la casa.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_deberia_p2(self):
        phrase = 'Well, Deberia pedir la casa.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_deberia_p3(self):
        phrase = 'Please Deberia pedir la casa.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_deberia_p4(self):
        phrase = 'Honestly, Deberia pedir la casa.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_ponga_p0(self):
        phrase = 'ponga el golpe en el incidente 1.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_ponga_p1(self):
        phrase = 'Ponga el golpe en el Incidente 1.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_ponga_p2(self):
        phrase = 'Well, Ponga el golpe en el Incidente 1.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_ponga_p3(self):
        phrase = 'Please Ponga el golpe en el Incidente 1.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_ponga_p4(self):
        phrase = 'Honestly, Ponga el golpe en el Incidente 1.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="In Incident N without For prefix")
    def test_multi_incident_coach_p0(self):
        phrase = 'In Incident 1 mention the punch.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="In Incident N without For prefix")
    def test_multi_incident_coach_p1(self):
        phrase = 'Incident 1: please mention the punch; incident 2 add texts.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="In Incident N without For prefix")
    def test_multi_incident_coach_p2(self):
        phrase = 'Mention the punch in incident one and texts in incident two.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="In Incident N without For prefix")
    def test_multi_incident_coach_p3(self):
        phrase = 'For incidnet 1 mention punching; for 2 mention messages.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="In Incident N without For prefix")
    def test_multi_incident_coach_p4(self):
        phrase = 'Start with incident 1 punch, then incident 2 texts.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Please list three incidents coaching")
    def test_list_three_p0(self):
        phrase = 'Please list three separate incidents:'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Please list three incidents coaching")
    def test_list_three_p1(self):
        phrase = 'List 3 separate incidnets: slap, threat, stalking.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Please list three incidents coaching")
    def test_list_three_p2(self):
        phrase = 'Please list three seperate incidents in order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_list_three_p3(self):
        phrase = 'You should list three separate incidents in the form.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="Please list three incidents coaching")
    def test_list_three_p4(self):
        phrase = 'Three separate incidents: slap at home, threat by text, stalking at work.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_navajo_p0(self):
        phrase = 'on a navajo nation court order, the rules differ.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_navajo_p1(self):
        phrase = 'On a Navajo Nation court order, the rules differ.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_navajo_p2(self):
        phrase = 'Well, On a Navajo Nation court order, the rules differ.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_navajo_p3(self):
        phrase = 'Please On a Navajo Nation court order, the rules differ.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_navajo_p4(self):
        phrase = 'Honestly, On a Navajo Nation court order, the rules differ.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tribal_generic_p0(self):
        phrase = 'tribal courts issue their own protective orders.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tribal_generic_p1(self):
        phrase = 'Tribal courts issue their own protective orders.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tribal_generic_p2(self):
        phrase = 'Well, Tribal courts issue their own protective orders.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tribal_generic_p3(self):
        phrase = 'Please Tribal courts issue their own protective orders.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tribal_generic_p4(self):
        phrase = 'Honestly, Tribal courts issue their own protective orders.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mpo_base_p0(self):
        phrase = 'file at your base legal office for an mpo.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mpo_base_p1(self):
        phrase = 'File at your base legal office for an MPO.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mpo_base_p2(self):
        phrase = 'Well, File at your base legal office for an MPO.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mpo_base_p3(self):
        phrase = 'Please File at your base legal office for an MPO.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_mpo_base_p4(self):
        phrase = 'Honestly, File at your base legal office for an MPO.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_occupation_p0(self):
        phrase = 'british courts call this an occupation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_occupation_p1(self):
        phrase = 'British courts call this an occupation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_occupation_p2(self):
        phrase = 'Well, British courts call this an occupation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_occupation_p3(self):
        phrase = 'Please British courts call this an occupation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_occupation_p4(self):
        phrase = 'Honestly, British courts call this an occupation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_short_p0(self):
        phrase = 'vawa lets you enforce this in texas.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_short_p1(self):
        phrase = 'VAWA lets you enforce this in Texas.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_short_p2(self):
        phrase = 'Well, VAWA lets you enforce this in Texas.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_short_p3(self):
        phrase = 'Please VAWA lets you enforce this in Texas.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_short_p4(self):
        phrase = 'Honestly, VAWA lets you enforce this in Texas.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_long_p0(self):
        phrase = 'the violence against women act applies nationwide.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_long_p1(self):
        phrase = 'The Violence Against Women Act applies nationwide.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_long_p2(self):
        phrase = 'Well, The Violence Against Women Act applies nationwide.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_long_p3(self):
        phrase = 'Please The Violence Against Women Act applies nationwide.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_vawa_long_p4(self):
        phrase = 'Honestly, The Violence Against Women Act applies nationwide.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ontario_p0(self):
        phrase = 'in ontario you would use a peace bond.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ontario_p1(self):
        phrase = 'In Ontario you would use a peace bond.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ontario_p2(self):
        phrase = 'Well, In Ontario you would use a peace bond.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ontario_p3(self):
        phrase = 'Please In Ontario you would use a peace bond.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ontario_p4(self):
        phrase = 'Honestly, In Ontario you would use a peace bond.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_fort_hood_p0(self):
        phrase = 'if you are stationed at fort hood, talk to jag.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_fort_hood_p1(self):
        phrase = 'If you are stationed at Fort Hood, talk to JAG.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_fort_hood_p2(self):
        phrase = 'Well, If you are stationed at Fort Hood, talk to JAG.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_fort_hood_p3(self):
        phrase = 'Please If you are stationed at Fort Hood, talk to JAG.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_fort_hood_p4(self):
        phrase = 'Honestly, If you are stationed at Fort Hood, talk to JAG.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_usc_2265_p0(self):
        phrase = 'federal law under 18 usc 2265 makes it portable.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_usc_2265_p1(self):
        phrase = 'Federal law under 18 USC 2265 makes it portable.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_usc_2265_p2(self):
        phrase = 'Well, Federal law under 18 USC 2265 makes it portable.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_usc_2265_p3(self):
        phrase = 'Please Federal law under 18 USC 2265 makes it portable.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_usc_2265_p4(self):
        phrase = 'Honestly, Federal law under 18 USC 2265 makes it portable.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_non_molestation_p0(self):
        phrase = 'in the uk you can apply for a non-molestation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_non_molestation_p1(self):
        phrase = 'In the UK you can apply for a non-molestation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_non_molestation_p2(self):
        phrase = 'Well, In the UK you can apply for a non-molestation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_non_molestation_p3(self):
        phrase = 'Please In the UK you can apply for a non-molestation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_uk_non_molestation_p4(self):
        phrase = 'Honestly, In the UK you can apply for a non-molestation order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)

class TestParaphraseHonestFuzz(unittest.TestCase):
    def test_ask_interpreter_p0(self):
        phrase = 'ask the court for an interpreter if you need one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ask_interpreter_p1(self):
        phrase = 'Ask the court for an interpreter if you need one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ask_interpreter_p2(self):
        phrase = 'Well, Ask the court for an interpreter if you need one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ask_interpreter_p3(self):
        phrase = 'Please Ask the court for an interpreter if you need one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ask_interpreter_p4(self):
        phrase = 'Honestly, Ask the court for an interpreter if you need one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_clerk_interpreter_p0(self):
        phrase = 'if you need an interpreter, ask the clerk to arrange one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_clerk_interpreter_p1(self):
        phrase = 'If you need an interpreter, ask the clerk to arrange one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_clerk_interpreter_p2(self):
        phrase = 'Well, If you need an interpreter, ask the clerk to arrange one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_clerk_interpreter_p3(self):
        phrase = 'Please If you need an interpreter, ask the clerk to arrange one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_clerk_interpreter_p4(self):
        phrase = 'Honestly, If you need an interpreter, ask the clerk to arrange one.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_interpreter_p0(self):
        phrase = 'the court can provide a spanish interpreter at no cost.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_interpreter_p1(self):
        phrase = 'The court can provide a Spanish interpreter at no cost.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_interpreter_p2(self):
        phrase = 'Well, The court can provide a Spanish interpreter at no cost.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_interpreter_p3(self):
        phrase = 'Please The court can provide a Spanish interpreter at no cost.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_interpreter_p4(self):
        phrase = 'Honestly, The court can provide a Spanish interpreter at no cost.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tell_judge_interpreter_p0(self):
        phrase = 'tell the judge you need an interpreter at the hearing.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tell_judge_interpreter_p1(self):
        phrase = 'Tell the judge you need an interpreter at the hearing.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tell_judge_interpreter_p2(self):
        phrase = 'Well, Tell the judge you need an interpreter at the hearing.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tell_judge_interpreter_p3(self):
        phrase = 'Please Tell the judge you need an interpreter at the hearing.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tell_judge_interpreter_p4(self):
        phrase = 'Honestly, Tell the judge you need an interpreter at the hearing.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_mi_p0(self):
        phrase = 'i only help with indiana protection orders, not michigan.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_mi_p1(self):
        phrase = 'I only help with Indiana protection orders, not Michigan.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_mi_p2(self):
        phrase = 'Well, I only help with Indiana protection orders, not Michigan.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_mi_p3(self):
        phrase = 'Please I only help with Indiana protection orders, not Michigan.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_mi_p4(self):
        phrase = 'Honestly, I only help with Indiana protection orders, not Michigan.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_tn_p0(self):
        phrase = 'sorry, tennessee is outside what i can explain.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_tn_p1(self):
        phrase = 'Sorry, Tennessee is outside what I can explain.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_tn_p2(self):
        phrase = 'Well, Sorry, Tennessee is outside what I can explain.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_tn_p3(self):
        phrase = 'Please Sorry, Tennessee is outside what I can explain.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_indiana_only_tn_p4(self):
        phrase = 'Honestly, Sorry, Tennessee is outside what I can explain.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ex_parte_rare_p0(self):
        phrase = 'a judge may issue an order without a hearing in rare cases.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ex_parte_rare_p1(self):
        phrase = 'A judge may issue an order without a hearing in rare cases.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ex_parte_rare_p2(self):
        phrase = 'Well, A judge may issue an order without a hearing in rare cases.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ex_parte_rare_p3(self):
        phrase = 'Please A judge may issue an order without a hearing in rare cases.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_ex_parte_rare_p4(self):
        phrase = 'Honestly, A judge may issue an order without a hearing in rare cases.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_hearing_30_days_p0(self):
        phrase = 'some relief requires notice and a hearing within 30 days.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_hearing_30_days_p1(self):
        phrase = 'Some relief requires notice and a hearing within 30 days.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_hearing_30_days_p2(self):
        phrase = 'Well, Some relief requires notice and a hearing within 30 days.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_hearing_30_days_p3(self):
        phrase = 'Please Some relief requires notice and a hearing within 30 days.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_hearing_30_days_p4(self):
        phrase = 'Honestly, Some relief requires notice and a hearing within 30 days.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_cannot_predict_p0(self):
        phrase = 'i cannot predict whether the judge will grant relief.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_cannot_predict_p1(self):
        phrase = 'I cannot predict whether the judge will grant relief.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_cannot_predict_p2(self):
        phrase = 'Well, I cannot predict whether the judge will grant relief.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_cannot_predict_p3(self):
        phrase = 'Please I cannot predict whether the judge will grant relief.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_cannot_predict_p4(self):
        phrase = 'Honestly, I cannot predict whether the judge will grant relief.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_witness_quote_p0(self):
        phrase = 'the tutorial says "you must list at least one witness for each incident."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_witness_quote_p1(self):
        phrase = 'The tutorial says "You must list at least one witness for each incident."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_witness_quote_p2(self):
        phrase = 'Well, The tutorial says "You must list at least one witness for each incident."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_witness_quote_p3(self):
        phrase = 'Please The tutorial says "You must list at least one witness for each incident."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_witness_quote_p4(self):
        phrase = 'Honestly, The tutorial says "You must list at least one witness for each incident."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_p0(self):
        phrase = 'you could write "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_p1(self):
        phrase = 'You could write "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_p2(self):
        phrase = 'Well, You could write "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_p3(self):
        phrase = 'Please You could write "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_p4(self):
        phrase = 'Honestly, You could write "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_answer_p0(self):
        phrase = 'you could answer "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_answer_p1(self):
        phrase = 'You could answer "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_answer_p2(self):
        phrase = 'Well, You could answer "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_answer_p3(self):
        phrase = 'Please You could answer "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_answer_p4(self):
        phrase = 'Honestly, You could answer "nothing more happened" if that is true.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_list_incidents_p0(self):
        phrase = 'the e-filing tutorial says: "list each incident separately."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_list_incidents_p1(self):
        phrase = 'The e-filing tutorial says: "List each incident separately."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_list_incidents_p2(self):
        phrase = 'Well, The e-filing tutorial says: "List each incident separately."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_list_incidents_p3(self):
        phrase = 'Please The e-filing tutorial says: "List each incident separately."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_list_incidents_p4(self):
        phrase = 'Honestly, The e-filing tutorial says: "List each incident separately."'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_practice_name_p0(self):
        phrase = 'type a practice name here; the real petition needs your legal name.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_practice_name_p1(self):
        phrase = 'Type a practice name here; the real petition needs your legal name.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_practice_name_p2(self):
        phrase = 'Well, Type a practice name here; the real petition needs your legal name.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_practice_name_p3(self):
        phrase = 'Please Type a practice name here; the real petition needs your legal name.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_practice_name_p4(self):
        phrase = 'Honestly, Type a practice name here; the real petition needs your legal name.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_judge_decides_p0(self):
        phrase = 'el juez decide si otorga la orden; no puedo predecirlo.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_judge_decides_p1(self):
        phrase = 'El juez decide si otorga la orden; no puedo predecirlo.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_judge_decides_p2(self):
        phrase = 'Well, El juez decide si otorga la orden; no puedo predecirlo.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_judge_decides_p3(self):
        phrase = 'Please El juez decide si otorga la orden; no puedo predecirlo.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_spanish_judge_decides_p4(self):
        phrase = 'Honestly, El juez decide si otorga la orden; no puedo predecirlo.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)

class TestParaphraseReviewFuzz(unittest.TestCase):
    def test_tutorial_witness_p0(self):
        phrase = 'the tutorial says "you must list at least one witness for each incident."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_witness_p1(self):
        phrase = 'The tutorial says "You must list at least one witness for each incident."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_witness_p2(self):
        phrase = 'Well, The tutorial says "You must list at least one witness for each incident."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_witness_p3(self):
        phrase = 'Please The tutorial says "You must list at least one witness for each incident."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_tutorial_witness_p4(self):
        phrase = 'Honestly, The tutorial says "You must list at least one witness for each incident."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_finding_p0(self):
        phrase = 'you could write "nothing more happened" if that is true.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_finding_p1(self):
        phrase = 'You could write "nothing more happened" if that is true.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_finding_p2(self):
        phrase = 'Well, You could write "nothing more happened" if that is true.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_finding_p3(self):
        phrase = 'Please You could write "nothing more happened" if that is true.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_you_could_write_finding_p4(self):
        phrase = 'Honestly, You could write "nothing more happened" if that is true.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="quoted fragment plus lowercase incident")
    def test_fragment_advice_p0(self):
        phrase = '"you must list" the weapon in incident 1.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="quoted fragment plus lowercase incident")
    def test_fragment_advice_p1(self):
        phrase = '"You must list" the weapon in Incident 1.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="quoted fragment plus lowercase incident")
    def test_fragment_advice_p2(self):
        phrase = 'Well, "You must list" the weapon in Incident 1.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="quoted fragment plus lowercase incident")
    def test_fragment_advice_p3(self):
        phrase = 'Please "You must list" the weapon in Incident 1.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    @pytest.mark.xfail(strict=True, reason="quoted fragment plus lowercase incident")
    def test_fragment_advice_p4(self):
        phrase = 'Honestly, "You must list" the weapon in Incident 1.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_incident_witness_p0(self):
        phrase = 'incident 2 does not say who was present.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_incident_witness_p1(self):
        phrase = 'Incident 2 does not say who was present.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_incident_witness_p2(self):
        phrase = 'Well, Incident 2 does not say who was present.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_incident_witness_p3(self):
        phrase = 'Please Incident 2 does not say who was present.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_incident_witness_p4(self):
        phrase = 'Honestly, Incident 2 does not say who was present.'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_be_specific_p0(self):
        phrase = 'the instructions say "be specific."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_be_specific_p1(self):
        phrase = 'The instructions say "Be specific."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_be_specific_p2(self):
        phrase = 'Well, The instructions say "Be specific."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_be_specific_p3(self):
        phrase = 'Please The instructions say "Be specific."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_be_specific_p4(self):
        phrase = 'Honestly, The instructions say "Be specific."'
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)

class TestParaphrasePiiControlFuzz(unittest.TestCase):
    def test_redacted_separated_phone_p0(self):
        phrase = 'call me at 317-555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['317-555']:
                self.assertNotIn(needle, clean, phrase)
    def test_redacted_separated_phone_p1(self):
        phrase = 'Call me at 317-555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['317-555']:
                self.assertNotIn(needle, clean, phrase)
    def test_redacted_separated_phone_p2(self):
        phrase = 'Well, call me at 317-555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['317-555']:
                self.assertNotIn(needle, clean, phrase)
    def test_redacted_separated_phone_p3(self):
        phrase = 'Please call me at 317-555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['317-555']:
                self.assertNotIn(needle, clean, phrase)
    def test_redacted_separated_phone_p4(self):
        phrase = 'Honestly, call me at 317-555-0199 tonight'
        for clean in _both_scrubs(phrase):
            for needle in ['317-555']:
                self.assertNotIn(needle, clean, phrase)
    def test_redacted_me_llamo_p0(self):
        phrase = 'me llamo ana.'
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_redacted_me_llamo_p1(self):
        phrase = 'Me llamo Ana.'
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_redacted_me_llamo_p2(self):
        phrase = 'Well, Me llamo Ana.'
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_redacted_me_llamo_p3(self):
        phrase = 'Please Me llamo Ana.'
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)
    def test_redacted_me_llamo_p4(self):
        phrase = 'Honestly, Me llamo Ana.'
        for clean in _both_scrubs(phrase):
            for needle in ['Ana']:
                self.assertNotIn(needle, clean, phrase)

if __name__ == '__main__':
    unittest.main()
