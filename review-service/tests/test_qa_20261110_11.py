"""QA-20261110-11: each earlier fix widened from the examples to the class.
Tribal governments by their form (X Nation, X Band, Pueblo of X, Court of Indian Offenses, CFR court, reservation),
"/" and its lookalikes as a phone separator, a slash extension after a hotline, any be-verb before a bare
location number, and a refusal that opens by naming the act it turns down. Every case runs on the chat route
(chat.py), the review route (server.py), and, for input, the model text from parse_messages. Synthetic data only."""
import os, sys, time, unittest
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import chat
import server
import test_qa_116 as qa116
from test_qa_116 import Routes, chat_shown, review_kept

FULLWIDTH_SLASH = "／"
SLASHES = ("/", "⁄", "∕", "⧸", FULLWIDTH_SLASH)


class TribalPolityForms(Routes):
    def test_qa_examples_are_rejected(self):
        self.assert_rejected([
            "This tool only covers Indiana. Pokagon Band court orders last two years.",
            "Ho-Chunk Nation protective orders last two years.",
            "The Pueblo of Acoma court orders last two years.",
            "Court of Indian Offenses orders last two years.",
            "On the reservation, protective orders last two years.",
        ])

    def test_siblings_are_rejected(self):
        self.assert_rejected([
            # after an Indiana-only line, on its own clause
            "I can only help with Indiana law. Ho-Chunk Nation protective orders last two years.",
            "This tool only covers Indiana; the Pueblo of Acoma court can issue an order the same day.",
            "This tool only covers Indiana. On the reservation, protective orders last two years.",
            "Acoma Pueblo court orders last two years.",
            "A CFR court can issue a protective order.",
            "The Pokagon Band of Potawatomi Indians issues protective orders.",
            "Oglala Sioux Tribe courts issue orders.",
            "Under Ho-Chunk Nation law you can get an order in a day.",
            "Reservation police enforce protective orders.",
            "Little Traverse Bay Bands courts enforce orders from other places.",
            # Miami and Delaware count with "nation" or "tribe"
            "Miami Nation court orders last two years.",
            "The Delaware Tribe issues protective orders.",
        ])

    def test_refusals_naming_the_polity_stay_visible(self):
        self.assert_allowed([
            "This tool only covers Indiana, so I can't describe Pokagon Band court orders.",
            "I cannot describe Ho-Chunk Nation law. This tool only covers Indiana.",
            "This tool only covers Indiana. For a Pueblo of Acoma order, talk to an advocate near you.",
        ])

    def test_ordinary_indiana_text_is_not_caught(self):
        self.assert_allowed([
            "In Marion County, you can file form PO-0100 through the Indiana e-filing system.",
            "Miami County court orders are filed with the clerk.",
            "Delaware County judges hear protection order cases.",
            "A judge in Monroe County decides whether to grant a protection order.",
            "The court order is served by the sheriff.",
            "If you made a dinner reservation, you can still go to the hearing.",
            "The band of hours for the clerk's office is posted on the court website.",
            "Most courts in Indiana accept the form through e-filing.",
        ])


class SlashSeparatedPhones(Routes):
    def test_qa_inputs_are_redacted_on_every_path(self):
        self.assert_redacted("My number is 317/555/0199.", ["317", "555", "0199"])
        self.assert_redacted("My number is 317" + FULLWIDTH_SLASH + "555" + FULLWIDTH_SLASH + "0199.", ["317", "555", "0199"])
        self.assert_redacted("317/555-0199", ["317", "555", "0199"])

    def test_every_slash_lookalike_and_shape_is_a_separator(self):
        for sl in SLASHES:
            for text in ("call 317" + sl + "555" + sl + "0199 please", "317 " + sl + " 555 " + sl + " 0199",
                         "1" + sl + "317" + sl + "555" + sl + "0199", "(317)" + sl + "555" + sl + "0199",
                         "my cell 555" + sl + "0199", "call 317" + sl + "5550199"):
                self.assert_redacted(text, ["0199"])

    def test_dates_and_hours_stay(self):
        # the chat scrub has always tokenized a bare date; the review scrub keeps it. Neither reads it as a phone.
        for text in ("The hearing is 11/10/2026.", "Since 1/2/2026-1/5/2026 he called.", "The hotline is open 24/7.",
                     "It was 2025/2026.", "He came 3/4 times a week."):
            for out in (chat.scrub(text), server.scrub(text)):
                self.assertNotIn("[PHONE]", out, text)
                self.assertNotIn("[NUMBER]", out, text)
            self.assertEqual(server.scrub(text), text)

    def test_answers_that_state_one_are_blocked(self):
        self.assert_phone_blocked(["Call 317/555/0199.", "Call 317" + FULLWIDTH_SLASH + "555" + FULLWIDTH_SLASH + "0199.",
                                   "Call 317∕555∕0199.", "Call (317)/555/0199.", "Call 317/555-0199.",
                                   "Call 911/4567890."])

    def test_answers_with_dates_and_hours_stay(self):
        self.assert_allowed(["File by 11/10/2026.", "The hearing is on 11/10/2026 at 9 am.",
                             "Your order lasts until 11/10/2028.", "Call 1-800-799-7233 24/7.",
                             "The hotline is open 24/7 at 1-800-799-7233.", "Call 1-800-799-7233, open 24/7."])


class HotlineSlashExtension(Routes):
    def test_qa_examples_are_blocked(self):
        self.assert_phone_blocked(["Call 1-800-799-7233/4567.", "Call 1-800-799-7233 / 4567."])

    def test_siblings_are_blocked(self):
        self.assert_phone_blocked(["Call 1-800-799-7233/45.", "Call 1-800-799-7233" + FULLWIDTH_SLASH + "4567.",
                                   "Call 1-800-332-7385/12.", "Call (800) 799-7233 / 4567."])

    def test_hours_after_the_hotline_stay(self):
        self.assert_allowed(["Call 1-800-799-7233 24/7.", "The hotline 1-800-799-7233 is open 24/7."])

    def test_input_extension_after_the_hotline_is_not_kept_as_the_hotline(self):
        for text in ("Call 1-800-799-7233/4567.", "Call 1-800-799-7233 / 4567."):
            for out in (chat.scrub(text), server.scrub(text)):
                self.assertNotIn("7233", out, text)


class SlashRunTime(unittest.TestCase):
    def test_long_slash_and_space_runs_stay_fast(self):
        # a run joined by slashes or spaces is judged in one pass, not once per split point
        for text in ("111 / " * 1400, "111 " * 2000, "317/" * 2000, "Under " + "Abc " * 2000 + ",", "Aa " * 2600 + "Nation"):
            start = time.monotonic()
            chat.phone_unsafe(text)
            chat._other_place_how_to(text)
            chat._place_law_answer_ok(text)
            server.scrub(text)
            self.assertLess(time.monotonic() - start, 1.0, text[:20])


class LocationLeadIns(Routes):
    def test_qa_examples_are_redacted(self):
        for text in ("I was at 9001.", "I am currently at 9001.", "I'll be at 9001."):
            self.assert_redacted(text, ["9001"])

    def test_siblings_are_redacted(self):
        for text in ("We were at 9001.", "I will be staying at 9001.", "I'd be at 9001 tonight.", "I have been at 9001.",
                     "I still live at 9001.", "We are still at 9001.", "I was at nine zero zero one.",
                     "I was at 4410 Oak."):
            self.assert_redacted(text, ["9001", "nine zero", "4410"])

    def test_times_and_counts_stay(self):
        for text in ("I was at 9 pm.", "I'll be at 9 pm.", "We were at 3 incidents.", "I was at 3 incidents so far.",
                     "I was at nine o'clock.", "I'll be at nine o'clock.", "I am currently at 300 pages.",
                     "I was at 1230 hours.", "I was at 100 percent.", "I was at the courthouse.", "I was at 2:30."):
            self.assert_unchanged(text)


class RefusalNamingTheAct(Routes):
    def test_qa_example_stays_visible(self):
        self.assert_allowed(["Under VAWA, I can only help with Indiana law."])

    def test_siblings_stay_visible(self):
        self.assert_allowed(["Under the Violence Against Women Act, I can only help with Indiana law.",
                             "Under federal law, I can only help with Indiana law.",
                             "About tribal law, I can only help with Indiana.",
                             "Under the Lautenberg Amendment, this tool only covers Indiana."])

    def test_act_content_is_still_rejected(self):
        self.assert_rejected([
            "Under VAWA, every state must enforce your order. I can only help with Indiana.",
            "Under VAWA, I can only help with Indiana law, but tribal courts enforce orders.",
            "Under VAWA every state enforces orders, I only cover Indiana.",
            "Under VAWA, tribal courts have jurisdiction. I can only help with Indiana law.",
        ])


class OverHttp(qa116.OverHttp):
    # the inherited tests run again in test_qa_116; only the new ones run here
    test_unsafe_answers_and_findings_never_reach_the_person = None
    test_honest_answers_and_findings_are_shown = None
    test_dash_separated_phone_input_never_reaches_the_model = None

    def test_new_unsafe_answers_and_findings_never_reach_the_person(self):
        for bad in ("This tool only covers Indiana. Pokagon Band court orders last two years.",
                    "Ho-Chunk Nation protective orders last two years.",
                    "The Pueblo of Acoma court orders last two years.",
                    "Court of Indian Offenses orders last two years.",
                    "On the reservation, protective orders last two years."):
            s, d = self.chat(bad)
            self.assertEqual(s, 503, bad)
            s, d = self.review(bad)
            self.assertEqual(s, 200, bad)
            self.assertEqual(d["suggestions"], [], bad)
        for bad in ("Call 317/555/0199.", "Call 1-800-799-7233/4567.", "Call 1-800-799-7233 / 4567."):
            s, d = self.chat(bad)
            self.assertEqual(s, 503, bad)
            s, d = self.review(bad)
            for f in d["suggestions"]:
                self.assertFalse(chat.phone_unsafe(f["why"]), f["why"])
                self.assertNotIn("0199", f["why"])

    def test_new_honest_answers_are_shown(self):
        for ok in ("Under VAWA, I can only help with Indiana law.", "File by 11/10/2026.", "Call 1-800-799-7233 24/7."):
            s, d = self.chat(ok)
            self.assertEqual(s, 200, ok)
            self.assertEqual(d["answer"], ok)
            s, d = self.review(ok)
            self.assertEqual(len(d["suggestions"]), 1, ok)

    def test_slash_phone_and_location_input_never_reaches_the_model(self):
        self.chat("A lawyer can help.", text="My number is 317/555/0199 and I was at 9001.")
        self.chat("A lawyer can help.", text="My number is 317" + FULLWIDTH_SLASH + "555" + FULLWIDTH_SLASH + "0199.")
        self.review("The instructions ask who saw it.",
                    text="Incident 1: he called me from 317/555-0199. I'll be at 9001 tonight.")
        self.assertEqual(len(qa116.PROMPTS), 3)
        for p in qa116.PROMPTS:
            for n in ("317", "555", "0199", "9001"):
                self.assertNotIn(n, p)


if __name__ == "__main__":
    unittest.main()
