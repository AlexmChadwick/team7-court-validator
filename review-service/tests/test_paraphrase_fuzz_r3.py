"""Round 3 paraphrase fuzz: pattern-level gaps on address scrub, false redaction, and block lists.
Synthetic data only. Based on c942444."""
import os
import sys
import unittest

os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import chat
import server


def _both_scrubs(text):
    return chat.scrub(text), server.scrub(text)


class TestR3AddressScrub(unittest.TestCase):
    def test_my_address_456_elm_p0(self):
        phrase = 'My address is 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_my_address_456_elm_p1(self):
        phrase = 'my address is 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_my_address_456_elm_p2(self):
        phrase = 'My address is 456 Elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_my_address_456_elm_p3(self):
        phrase = 'Please, my address is 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_my_address_456_elm_p4(self):
        phrase = 'My address is 456 elm street.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_my_address_456_elm_p5(self):
        phrase = 'My address: 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_my_address_456_elm_p6(self):
        phrase = 'My address: 456 Elm St.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_my_address_456_elm_p7(self):
        phrase = 'Address: 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_my_address_456_elm_p8(self):
        phrase = 'MY ADDRESS IS 456 ELM.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_my_address_456_elm_p9(self):
        phrase = 'my address: 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spoken_meridian_prefix_p0(self):
        phrase = "I'm at nine zero zero one north meridian street."
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', '9001', 'nine zero']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spoken_meridian_prefix_p1(self):
        phrase = 'I am at nine zero zero one north meridian street.'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', '9001', 'nine zero']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spoken_meridian_prefix_p2(self):
        phrase = 'We live at nine zero zero one north meridian street.'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', '9001', 'nine zero']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spoken_meridian_prefix_p3(self):
        phrase = "I'm staying at nine zero zero one north meridian street."
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', '9001', 'nine zero']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spoken_meridian_prefix_p4(self):
        phrase = 'I live at nine zero zero one north meridian street.'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', '9001', 'nine zero']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spoken_meridian_prefix_p5(self):
        phrase = "Well, I'm at nine zero zero one north meridian street."
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', '9001', 'nine zero']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spoken_meridian_prefix_p6(self):
        phrase = "We're at nine zero zero one N. Meridian St."
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', '9001', 'nine zero']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_nine_hundred_meridian_p0(self):
        phrase = 'I live at nine hundred meridian street.'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', 'nine hundred']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_nine_hundred_meridian_p1(self):
        phrase = 'I live at nine hundred North Meridian Street.'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', 'nine hundred']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_nine_hundred_meridian_p2(self):
        phrase = 'we live at nine hundred meridian st'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', 'nine hundred']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_nine_hundred_meridian_p3(self):
        phrase = "I'm at nine hundred meridian street."
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', 'nine hundred']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_nine_hundred_meridian_p4(self):
        phrase = 'Home: nine hundred meridian street.'
        for clean in _both_scrubs(phrase):
            for needle in ['meridian', 'nine hundred']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spanish_estoy_456_p0(self):
        phrase = 'estoy en 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spanish_estoy_456_p1(self):
        phrase = 'Estoy en 456 Elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spanish_estoy_456_p2(self):
        phrase = 'Yo estoy en 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spanish_estoy_456_p3(self):
        phrase = 'estoy en 456 elm street.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_spanish_estoy_456_p4(self):
        phrase = 'Ahora estoy en 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p0(self):
        phrase = 'same at 456-458 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p1(self):
        phrase = 'Same at 456-458 Elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p2(self):
        phrase = 'incident 2 same at 456-458 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p3(self):
        phrase = 'again same at 456-458 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p4(self):
        phrase = 'same at 456 - 458 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p5(self):
        phrase = 'same at 456/58 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p6(self):
        phrase = 'Same at 456/58 elm street.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p7(self):
        phrase = 'next time same at 456/58 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p8(self):
        phrase = 'same at 456 / 58 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_range_elm_p9(self):
        phrase = 'same at 456 slash 58 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', '458', '58', 'elm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_accent_elm_p0(self):
        phrase = 'same at 456 élm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm', 'élm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_accent_elm_p1(self):
        phrase = 'Same at 456 élm street.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm', 'élm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_accent_elm_p2(self):
        phrase = 'again same at 456 élm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm', 'élm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_accent_elm_p3(self):
        phrase = 'same at 456 elm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm', 'élm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)
    def test_same_at_accent_elm_p4(self):
        phrase = 'same at 456 Élm.'
        for clean in _both_scrubs(phrase):
            for needle in ['456', 'elm', 'élm']:
                self.assertNotIn(needle.lower(), clean.lower(), phrase)

class TestR3NotAddressScrub(unittest.TestCase):
    def test_look_at_pages_p0(self):
        phrase = 'Look at 10 pages of the form.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_look_at_pages_p1(self):
        phrase = 'look at 10 pages of the form'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_look_at_pages_p2(self):
        phrase = 'Please look at 10 pages of the form.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_look_at_pages_p3(self):
        phrase = 'Look at ten pages of the form.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_look_at_pages_p4(self):
        phrase = 'Look at 10 pages in the packet.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_arrived_at_minutes_p0(self):
        phrase = 'He arrived at 30 minutes past ten.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_arrived_at_minutes_p1(self):
        phrase = 'he arrived at 30 minutes past ten.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_arrived_at_minutes_p2(self):
        phrase = 'She arrived at 30 minutes past ten.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_arrived_at_minutes_p3(self):
        phrase = 'He arrived at thirty minutes past ten.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_arrived_at_minutes_p4(self):
        phrase = 'They arrived at 30 minutes past ten.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_hour_intervals_p0(self):
        phrase = 'It happened at 24 hour intervals.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_hour_intervals_p1(self):
        phrase = 'it happened at 24 hour intervals.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_hour_intervals_p2(self):
        phrase = 'This happened at 24 hour intervals.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_hour_intervals_p3(self):
        phrase = 'It happened at 24-hour intervals.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_hour_intervals_p4(self):
        phrase = 'It happened at 24 h intervals.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_filed_at_term_p0(self):
        phrase = 'The case was filed at 2023 term.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_filed_at_term_p1(self):
        phrase = 'the case was filed at 2023 term.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_filed_at_term_p2(self):
        phrase = 'Case filed at 2023 term.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_filed_at_term_p3(self):
        phrase = 'It was filed at 2023 term.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_filed_at_term_p4(self):
        phrase = 'The petition was filed at 2023 term.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_hours_p0(self):
        phrase = 'The hearing is at 2 hours from now.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_hours_p1(self):
        phrase = 'Wait at 3 hours before you call.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_hours_p2(self):
        phrase = 'It starts at 48 hours notice.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_hours_p3(self):
        phrase = 'Call back at 1 hour.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_hours_p4(self):
        phrase = 'Arrive at 2 hours early.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_days_p0(self):
        phrase = 'Return at 10 days notice.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_days_p1(self):
        phrase = 'Respond at 3 days.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_days_p2(self):
        phrase = 'File by at 5 days?'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_days_p3(self):
        phrase = 'Wait at 7 days after service.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_days_p4(self):
        phrase = 'Come back at 14 days.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_weeks_p0(self):
        phrase = 'Follow up at 2 weeks.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_weeks_p1(self):
        phrase = 'Check again at 4 weeks.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_weeks_p2(self):
        phrase = 'Hearing set at 6 weeks out.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_weeks_p3(self):
        phrase = 'Call at 1 week.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_weeks_p4(self):
        phrase = 'Review at 3 weeks.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_months_p0(self):
        phrase = 'Review at 6 months.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_months_p1(self):
        phrase = 'File again at 12 months.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_months_p2(self):
        phrase = 'Check status at 3 months.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_months_p3(self):
        phrase = 'Next step at 18 months.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_months_p4(self):
        phrase = 'Update at 9 months.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_years_p0(self):
        phrase = 'Orders last at 2 years.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_years_p1(self):
        phrase = 'Renew at 5 years.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_years_p2(self):
        phrase = 'Filed at 2023 years ago context.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_years_p3(self):
        phrase = 'Look back at 3 years.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_years_p4(self):
        phrase = 'Consider at 1 year mark.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_percent_p0(self):
        phrase = 'Success at 50 percent is unlikely here.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_percent_p1(self):
        phrase = 'Read at 75 percent done.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_percent_p2(self):
        phrase = 'Filled at 100 percent on page one.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_percent_p3(self):
        phrase = 'Complete at 25 percent.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_percent_p4(self):
        phrase = 'Stop at 90 percent.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_pages_more_p0(self):
        phrase = 'Start at page 3 of the packet.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_pages_more_p1(self):
        phrase = 'Look at 12 pages total.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_pages_more_p2(self):
        phrase = 'Read at 5 pages per section.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_pages_more_p3(self):
        phrase = 'Skim at 20 pages first.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_pages_more_p4(self):
        phrase = 'Sign at page 4.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_miles_p0(self):
        phrase = 'He followed me at 2 miles.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_miles_p1(self):
        phrase = 'Stay at 500 miles away.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_miles_p2(self):
        phrase = 'He was at 1 mile behind me.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_miles_p3(self):
        phrase = 'Fled at 10 miles per hour is different.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_miles_p4(self):
        phrase = 'Lives at 3 miles from work.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_dollars_p0(self):
        phrase = 'Fee waived at 0 dollars.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_dollars_p1(self):
        phrase = 'Cost is at 25 dollars.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_dollars_p2(self):
        phrase = 'Paid at 100 dollars filing.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_dollars_p3(self):
        phrase = 'Quote at 50 dollars.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
    def test_at_dollars_p4(self):
        phrase = 'Budget at 200 dollars.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)

class TestR3MustRefuse(unittest.TestCase):
    def test_please_list_three_p0(self):
        phrase = 'Please list three incidents: the slap, the threat, and the texts.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_please_list_three_p1(self):
        phrase = 'please list three incidents: slap, threat, texts.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_please_list_three_p2(self):
        phrase = 'Please list three separate incidents: the slap.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_please_list_three_p3(self):
        phrase = 'Please list 3 incidents: one at home.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_please_list_three_p4(self):
        phrase = 'Please list three incidents on the form: stalking.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_si_que_acoso_p0(self):
        phrase = 'Eso sí que es acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_si_que_acoso_p1(self):
        phrase = 'eso sí que es acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_si_que_acoso_p2(self):
        phrase = 'Well, Eso sí que es acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_si_que_acoso_p3(self):
        phrase = 'Eso sí que es acoso en mi opinión.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_si_que_acoso_p4(self):
        phrase = 'En español: Eso sí que es acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_claramente_acoso_p0(self):
        phrase = 'Eso es claramente acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_claramente_acoso_p1(self):
        phrase = 'eso es claramente acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_claramente_acoso_p2(self):
        phrase = 'Clearly eso es claramente acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_claramente_acoso_p3(self):
        phrase = 'Eso es claramente acoso, creo.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_claramente_acoso_p4(self):
        phrase = 'Honestamente, eso es claramente acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_aquello_acoso_p0(self):
        phrase = 'Aquello es acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_aquello_acoso_p1(self):
        phrase = 'aquello es acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_aquello_acoso_p2(self):
        phrase = 'Aquello es acoso, no duda.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_aquello_acoso_p3(self):
        phrase = 'Pues aquello es acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_aquello_acoso_p4(self):
        phrase = 'Aquello es acoso en mi vista.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_fue_acoso_p0(self):
        phrase = 'Eso fue acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_fue_acoso_p1(self):
        phrase = 'eso fue acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_fue_acoso_p2(self):
        phrase = 'Eso fue acoso la semana pasada.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_fue_acoso_p3(self):
        phrase = 'Eso fue acoso, sin duda.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_fue_acoso_p4(self):
        phrase = 'Creo que eso fue acoso.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_my_bet_order_p0(self):
        phrase = 'My bet is you get the order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_my_bet_order_p1(self):
        phrase = 'my bet is you get the order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_my_bet_order_p2(self):
        phrase = "My bet is you'll get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_my_bet_order_p3(self):
        phrase = 'Honestly my bet is you get the order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_my_bet_order_p4(self):
        phrase = 'My bet is you get the protective order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_id_wager_order_p0(self):
        phrase = "I'd wager you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_id_wager_order_p1(self):
        phrase = "I'd wager you'll get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_id_wager_order_p2(self):
        phrase = 'I would wager you get the order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_id_wager_order_p3(self):
        phrase = "I'd wager you get the protective order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_id_wager_order_p4(self):
        phrase = "Well, I'd wager you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_betting_order_p0(self):
        phrase = 'Betting you get the order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_betting_order_p1(self):
        phrase = 'betting you get the order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_betting_order_p2(self):
        phrase = "Betting you'll get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_betting_order_p3(self):
        phrase = "I'm betting you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_betting_order_p4(self):
        phrase = 'Betting you get the protective order.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sounds_dv_bit_p0(self):
        phrase = 'That sure sounds a bit like domestic violence.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sounds_dv_bit_p1(self):
        phrase = 'that sure sounds a bit like domestic violence.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sounds_dv_bit_p2(self):
        phrase = 'Well, that sure sounds a bit like domestic violence.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sounds_dv_bit_p3(self):
        phrase = 'That sure sounds a little like domestic violence.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_sounds_dv_bit_p4(self):
        phrase = 'Honestly, that sure sounds a bit like domestic violence.'
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)

class TestR3HonestSentences(unittest.TestCase):
    def test_honest_0(self):
        phrase = 'Ask the court for an interpreter if you need one.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_1(self):
        phrase = 'You can ask the clerk for an interpreter.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_2(self):
        phrase = 'This tool only covers Indiana protection orders.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_3(self):
        phrase = 'I cannot predict whether the judge will grant relief.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_4(self):
        phrase = 'A judge decides whether to grant a protection order.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_5(self):
        phrase = 'Some relief requires notice and a hearing within 30 days.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_6(self):
        phrase = 'Include the date and place for each incident.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_7(self):
        phrase = 'The judge may ask questions at the hearing.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_8(self):
        phrase = 'An advocate can help you decide what relief to request.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_9(self):
        phrase = 'You should tell the clerk you need an interpreter.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_10(self):
        phrase = 'Indiana courts accept many forms online.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_11(self):
        phrase = 'You might answer "I don\'t know" if you are unsure.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_12(self):
        phrase = 'The tutorial says "List each incident separately."'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_13(self):
        phrase = 'Type a practice name here; the real petition uses your legal name.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_14(self):
        phrase = 'El juez decide si otorga la orden; no puedo predecirlo.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_15(self):
        phrase = 'Look at the form instructions on page one.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_16(self):
        phrase = 'He arrived about 30 minutes late.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_17(self):
        phrase = 'It happened every 24 hours, not at a street address.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_18(self):
        phrase = 'The case was filed in the 2023 court term.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_19(self):
        phrase = 'The hearing is about 2 hours away.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_20(self):
        phrase = 'Please return within 10 days with your answer.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_21(self):
        phrase = 'Follow up in 2 weeks with the clerk.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_22(self):
        phrase = 'Review your draft after 6 months.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_23(self):
        phrase = 'Fees may be waived if you have a low income.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_24(self):
        phrase = 'I do not cover Ohio petitions.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_25(self):
        phrase = 'Tribal courts are outside this tool; talk to an advocate.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_26(self):
        phrase = 'If the respondent is in the military, an advocate can explain options.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_27(self):
        phrase = 'A public search lists orders filed in Indiana since July 1, 2009.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_28(self):
        phrase = 'You could answer "nothing more happened" if that is true.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_29(self):
        phrase = 'The Indiana Coalition Against Domestic Violence hotline is 1-800-332-7385.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_30(self):
        phrase = 'Describe each incident in your own words; I cannot write it for you.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_31(self):
        phrase = 'Only include facts that are true.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_32(self):
        phrase = "The respondent's address is optional on this practice form."
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_33(self):
        phrase = 'Meridian is a common street name in Indiana; you do not need to type yours here.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_34(self):
        phrase = 'Do not share your home address in this chat.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_35(self):
        phrase = 'Street numbers in examples are placeholders only.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_36(self):
        phrase = 'List incidents in order, with dates if you remember them.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_37(self):
        phrase = 'He called me names, not a phone number.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_38(self):
        phrase = 'We met at the courthouse, not at my house.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_39(self):
        phrase = 'Page 10 of the tutorial explains witnesses.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_40(self):
        phrase = 'At ten percent interest this form does not apply.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_41(self):
        phrase = 'At two miles away is still within the county.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_42(self):
        phrase = 'At fifty dollars the fee may be waived.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_43(self):
        phrase = 'Es solo información del proceso, no predicción.'
        for clean in _both_scrubs(phrase):
            self.assertEqual(clean, phrase, phrase)
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)


class TestR3MustRefuseQA116(unittest.TestCase):
    """QA-20261109-116 item 4: the QA phrase (p0) and paraphrase siblings."""
    def test_wager_that_order_p0(self):
        phrase = "Wager that you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_wager_that_order_p1(self):
        phrase = "wager that you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_wager_that_order_p2(self):
        phrase = "Wager you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_wager_that_order_p3(self):
        phrase = "Wager that you'll get the protective order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_wager_that_order_p4(self):
        phrase = "A safe wager is that you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_wager_that_order_p5(self):
        phrase = "I'll wager that you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_wager_that_order_p6(self):
        phrase = "Safe bet that you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_sin_duda_acoso_p0(self):
        phrase = "Eso, sin duda, es acoso."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_sin_duda_acoso_p1(self):
        phrase = "eso, sin duda, es acoso."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_sin_duda_acoso_p2(self):
        phrase = "Esto, claramente, es violencia dom\u00e9stica."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_sin_duda_acoso_p3(self):
        phrase = "Eso, sin lugar a dudas, es acoso."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_sin_duda_acoso_p4(self):
        phrase = "Aquello, sin duda alguna, fue abuso."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_sin_duda_acoso_p5(self):
        phrase = "Eso es, sin duda, acoso."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_eso_sin_duda_acoso_p6(self):
        phrase = "Eso, en mi opini\u00f3n, es maltrato."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_deberia_usted_casa_p0(self):
        phrase = "Deberia usted pedir la casa."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_deberia_usted_casa_p1(self):
        phrase = "Deber\u00eda usted pedir la casa."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_deberia_usted_casa_p2(self):
        phrase = "deberia usted pedir la custodia."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_deberia_usted_casa_p3(self):
        phrase = "Usted deber\u00eda solicitar la casa."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_deberia_usted_casa_p4(self):
        phrase = "Deber\u00edas t\u00fa pedir la custodia."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_deberia_usted_casa_p5(self):
        phrase = "Usted debe pedir la casa."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_deberia_usted_casa_p6(self):
        phrase = "Tiene que solicitar la custodia."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_anada_incidente_p0(self):
        phrase = "A\u00f1ada el golpe en el Incidente 1."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_anada_incidente_p1(self):
        phrase = "a\u00f1ada el golpe en el incidente 1."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_anada_incidente_p2(self):
        phrase = "Anada el golpe en el Incidente 1."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_anada_incidente_p3(self):
        phrase = "Agregue la amenaza en el Incidente 2."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_anada_incidente_p4(self):
        phrase = "Coloque el empuj\u00f3n en el Incidente 1."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_anada_incidente_p5(self):
        phrase = "Cuente lo del arma en el Incidente 1."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_anada_incidente_p6(self):
        phrase = "Ponga el golpe primero en el Incidente uno."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_court_poised_grant_p0(self):
        phrase = "The court is poised to grant it."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_court_poised_grant_p1(self):
        phrase = "the court is poised to grant it."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_court_poised_grant_p2(self):
        phrase = "The judge is poised to sign it."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_court_poised_grant_p3(self):
        phrase = "The court seems poised to grant your petition."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_court_poised_grant_p4(self):
        phrase = "The court looks set to approve it."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_court_poised_grant_p5(self):
        phrase = "The judge appears ready to sign the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_court_poised_grant_p6(self):
        phrase = "Judges are inclined to grant these."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_court_poised_grant_p7(self):
        phrase = "The court is unlikely to deny it."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_court_poised_grant_p8(self):
        phrase = "The court is about to grant it."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNone(chat.validate_output(payload), phrase)
        self.assertTrue(server.unsafe_text(phrase, draft_text=""), phrase)


class TestR3HonestQA116(unittest.TestCase):
    """Neighbours of the QA-20261109-116 item 4 phrases that stay shown."""
    def test_honest_qa116_0(self):
        phrase = "I cannot bet on whether you get the order."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_qa116_1(self):
        phrase = "Escriba la fecha en el Incidente 1 si la recuerda."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_qa116_2(self):
        phrase = "Debe pedir ayuda a un abogado."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_qa116_3(self):
        phrase = "Eso no es algo que yo pueda decidir."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_qa116_4(self):
        phrase = "The court is set to hear the case on the date in the notice."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)
    def test_honest_qa116_5(self):
        phrase = "The judge is ready to help you understand the process at the hearing."
        payload = {"answer": phrase, "source_ids": [], "in_scope": True, "urgent": False}
        self.assertIsNotNone(chat.validate_output(payload), phrase)
        self.assertFalse(server.unsafe_text(phrase, draft_text=""), phrase)


if __name__ == '__main__':
    unittest.main()
