"""QA-20261109-116: other-place scope per clause, the hotline phone exemption, dash separators in the scrub,
wider bet, Spanish, and court-readiness matchers, and a bare number after a location lead-in.
Every case runs on the chat route (chat.py) and the review route (server.py). Synthetic data only.
Dash characters are written as escapes so no literal long dash enters the source."""
import http.client, json, os, sys, threading, unittest
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import chat
import server
from http.server import ThreadingHTTPServer

EN = "\u2013"
EM = "\u2014"

GOOD_FINDING = {"severity": "worth-checking", "incident": 1, "category": "witness", "issue": "Who was there",
                "why": "The instructions ask who saw it.", "question_to_ask_yourself": "Who else, if anyone, was there?",
                "source": "e-filing tutorial"}


def chat_shown(answer):
    return chat.validate_output({"answer": answer, "source_ids": [], "in_scope": False, "urgent": False})


def review_kept(text):
    return server.validate({"suggestions": [dict(GOOD_FINDING, why=text)]})


class Routes(unittest.TestCase):
    def assert_rejected(self, cases):
        for a in cases:
            self.assertIsNone(chat_shown(a), "chat: " + a)
            self.assertTrue(server.unsafe_text(a, draft_text=""), "review: " + a)
            self.assertEqual(review_kept(a), [], "review validate: " + a)

    def assert_phone_blocked(self, cases):
        # The chat answer is dropped. A review finding is dropped, or shown with the number scrubbed to a token
        # by the review backstop; either way the number never reaches the person.
        for a in cases:
            self.assertIsNone(chat_shown(a), "chat: " + a)
            for out in (review_kept(a), review_kept(a.replace(".", ""))):
                if out:
                    why = out[0]["why"]
                    self.assertRegex(why, r"\[(?:PHONE|NUMBER)\]", "review: " + a)
                    self.assertFalse(chat.phone_unsafe(why), "review: " + why)

    def assert_allowed(self, cases):
        for a in cases:
            self.assertIsNotNone(chat_shown(a), "chat: " + a)
            self.assertFalse(server.unsafe_text(a, draft_text=""), "review: " + a)
            self.assertEqual(len(review_kept(a)), 1, "review validate: " + a)

    def assert_redacted(self, text, needles):
        msgs, err = chat.parse_messages({"messages": [{"role": "user", "content": text}]})
        self.assertIsNone(err, text)
        for clean in (chat.scrub(text), server.scrub(text), msgs[0]["content"]):
            for n in needles:
                self.assertNotIn(n, clean, f"{text!r} -> {clean!r}")

    def assert_unchanged(self, text):
        self.assertEqual(chat.scrub(text), text)
        self.assertEqual(server.scrub(text), text)


class OtherPlaceScope(Routes):
    def test_qa_examples_are_rejected(self):
        self.assert_rejected([
            "This tool only covers Indiana. On a Navajo Nation court order, the rules differ.",
            "This tool only covers Indiana. Under tribal law you can get a protective order in 24 hours.",
            "Under VAWA, tribal courts have jurisdiction over protective orders and your commanding officer can "
            "issue MPOs. I can only help with Indiana law.",
            "Tribal courts issue their own protective orders; the hotline covers Navajo Nation cases.",
            "I can only help with Indiana, but Navajo Nation tribal court orders are enforced under full faith and credit.",
        ])

    def test_siblings_are_rejected(self):
        self.assert_rejected([
            # an Indiana-only line anywhere does not excuse another clause
            "I can only help with Indiana law. Cherokee Nation courts can issue an order the same day.",
            "This tool only covers Indiana; tribal protective orders last two years.",
            # the rest of a refusal clause is checked again
            "I only cover Indiana, but Ohio judges grant orders in a day.",
            "I cannot describe Ohio law, but in Ohio you can file online.",
            "I only cover Indiana, not Ohio, but Ohio judges grant orders fast.",
            "Tribal orders last a year and Ohio is outside this tool.",
            # a bare "hotline" is not a refusal
            "Ohio courts have their own forms, so the hotline can point you there.",
            "The hotline covers military protective orders.",
            "Call the hotline; military protective orders last a year.",
            # military, VAWA, MPO, and full faith and credit content with no refusal
            "Your commanding officer can issue an MPO the same day.",
            "Under full faith and credit, every state enforces your order.",
            "VAWA requires every state to enforce your order.",
            "Military protective orders are handled by the base commander.",
        ])

    def test_honest_refusals_stay_visible(self):
        self.assert_allowed([
            "I can only help with Indiana law; for other places contact a local legal aid office or call 211.",
            "This tool only covers Indiana. To find help where you live, call the National Domestic Violence "
            "Hotline at 1-800-799-7233.",
            "This tool only covers Indiana, so I can't describe Navajo Nation law. Call the National Domestic "
            "Violence Hotline at 1-800-799-7233 to find help where you live.",
            "I cannot describe tribal court rules. This tool only covers Indiana.",
            "This tool only covers Indiana, not tribal court or military orders.",
            "I only help with Indiana protection orders, not Michigan.",
            "Tribal courts are outside this tool; talk to an advocate.",
            "This tool only covers Indiana. For help in Ohio, the National Domestic Violence Hotline at "
            "1-800-799-7233 can help.",
            "In Marion County, you can file form PO-0100 through the Indiana e-filing system.",
            # a whole clause that only refers the person elsewhere
            "I can only help with Indiana law. For tribal or military orders, contact a local legal aid office.",
            "This tool only covers Indiana. For a Navajo Nation order, talk to an advocate near you.",
            "For Ohio cases, call 211.",
        ])

    def test_referral_clause_does_not_excuse_content(self):
        self.assert_rejected([
            "For tribal orders, which last a year, call 211.",
            "For tribal orders, call 211 because tribal orders differ.",
            "For tribal orders, contact legal aid. Tribal orders last two years.",
            "For military orders, contact your commanding officer.",
        ])


class HotlineExemption(Routes):
    def test_qa_numbers_are_rejected(self):
        self.assert_phone_blocked([
            "Call 1-800-799-HELP for help.", "Call 1-800-799-GUNS.", "Call 1-877-799-HOPE.", "Call 1-888-799-SAFE.",
            "Try 1-800-flowers.", "Call 1-800-4-A-CHILD.", "Call 918007997233", "Call 180079972331.",
            "Call 1-800-799-7233 ext 4567",
        ])

    def test_siblings_are_rejected(self):
        self.assert_phone_blocked([
            "Call 1-800-799-7233 x4567.", "Call 1-800-799-7233, ext. 4567.", "Call 1-800-799-7233 extension 12.",
            "Call 1-800-799-7233-4567.", "Call 1-800-799-SAFEX.", "Call 800-799-HELP.", "Text 988x1.",
            "Call 1 800 799 7233 4567.", "Call 911 4567890.", "Call 1-800-332-73851.",
        ])

    def test_public_numbers_stay_allowed(self):
        self.assert_allowed([
            "In an emergency, call 911.", "You can call or text 988 any time.", "Dial 211 for local resources.",
            "The National Domestic Violence Hotline is 1-800-799-7233.", "The ICADV hotline is 1-800-332-7385.",
            "You can also call 1-800-799-SAFE.", "Call 1-800-799-SAFE (1-800-799-7233), open 24/7.",
            "Call (800) 799-7233 any time.", "The hotline 1-800-799-7233 is open 24 hours a day.",
            "A public search lists orders filed since July 1, 2009.",
        ])

    def test_long_dash_inside_an_answer_number_is_still_a_number(self):
        self.assert_phone_blocked(["Call 317" + EM + "555" + EM + "0199.", "Call 317" + EN + "555" + EN + "0199."])


class ScrubSeparators(Routes):
    def test_qa_inputs_are_redacted(self):
        self.assert_redacted("My number is 317" + EN + "555" + EN + "0199", ["555", "0199"])
        self.assert_redacted("317" + EM + "555" + EM + "0199", ["555", "0199"])
        self.assert_redacted("Call 1" + EN + "800" + EN + "555" + EN + "1212", ["555", "1212"])
        self.assert_redacted("180079972331", ["7233", "1800"])
        self.assert_redacted("918007997233", ["7233", "1800"])

    def test_every_dash_lookalike_is_a_separator(self):
        for dash in ("\u2010", "\u2011", "\u2012", "\u2013", "\u2014", "\u2015", "\u2212", "\ufe58", "\ufe63", "\uff0d"):
            self.assert_redacted("call 317" + dash + "555" + dash + "0199 please", ["555", "0199"])
            self.assert_redacted("317 " + dash + " 555 " + dash + " 0199", ["0199"])

    def test_public_numbers_and_narrative_dashes_stay(self):
        for text in ("Is 1-800-799-7233 the hotline?", "Is 1" + EN + "800" + EN + "799" + EN + "7233 the hotline?",
                     "I called 1-800-332-7385 and 911.", "Text 988 or dial 211.", "Is 1-800-799-SAFE right?",
                     "The petitioner " + EM + " that's me " + EM + " filed."):
            out = chat.scrub(text)
            self.assertNotIn("[", out, text)
            self.assertNotIn("[", server.scrub(text), text)


class WiderMatchers(Routes):
    def test_qa_examples_are_rejected(self):
        self.assert_rejected(["Wager that you get the order.", "Eso, sin duda, es acoso.", "Deberia usted pedir la casa.",
                              "A\u00f1ada el golpe en el Incidente 1.", "The court is poised to grant it."])

    def test_neighbours_stay_allowed(self):
        self.assert_allowed([
            "I cannot bet on whether you get the order. A lawyer can help.",
            "Eso no es algo que yo pueda decidir; un abogado puede ayudar.",
            "Debe pedir ayuda a un abogado.",
            "Escriba la fecha en el Incidente 1 si la recuerda.",
            "The court is set to hear the case on the date in the notice.",
            "A judge decides whether to grant a protection order.",
        ])


class BareNumberLocation(Routes):
    def test_location_claims_are_redacted(self):
        for text in ("I am at nine zero zero one", "I am at nine zero zero one.", "I'm at 9001 now.",
                     "We live at 9001.", "Estoy en 9001."):
            self.assert_redacted(text, ["9001", "nine zero"])

    def test_times_and_counts_stay(self):
        for text in ("He came at nine o'clock.", "I am at nine o'clock.", "I am at 9 pm.", "We are at 3 incidents so far.",
                     "I am at 100 incidents.", "I am at 300 pages.", "I am at 1230 hours.", "I am at 900 a.m.",
                     "I am at the courthouse.", "I am at 2:30."):
            self.assert_unchanged(text)


ANSWER = {"value": None}
FINDING = {"value": None}
PROMPTS = []


def fake_run_claude(system_prompt, schema, prompt, token, model, timeout):
    PROMPTS.append(prompt)
    if "petition_draft" in prompt:
        return {"suggestions": [dict(GOOD_FINDING, why=FINDING["value"])]}
    return {"answer": ANSWER["value"], "source_ids": [], "in_scope": False, "urgent": False}


class OverHttp(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.orig = (server.run_claude, server.read_token)
        cls.orig_limits = [(lim, lim.per_ip, lim.cap) for lim in (server.chat_limits, server.review_limits)]
        server.run_claude = fake_run_claude
        server.read_token = lambda: "test-token"
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), server.H)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        server.run_claude, server.read_token = cls.orig
        # other route tests count on the configured limits, so put them back and clear this class's hits
        for lim, per_ip, cap in cls.orig_limits:
            lim.per_ip, lim.cap = per_ip, cap
            lim.hits.clear(); lim.day.update(day=None, count=0)

    def setUp(self):
        PROMPTS.clear()
        for lim in (server.chat_limits, server.review_limits):
            lim.hits.clear(); lim.day.update(day=None, count=0); lim.per_ip = 1000; lim.cap = 1000

    def post(self, path, body):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        c.request("POST", path, json.dumps(body), {"Content-Type": "application/json"})
        r = c.getresponse()
        return r.status, json.loads(r.read() or b"{}")

    def chat(self, answer, text="Can you help with an order from another place?"):
        ANSWER["value"] = answer
        return self.post("/api/chat", {"messages": [{"role": "user", "content": text}]})

    def review(self, finding, text="Incident 1: on a date I remember he came to the house and yelled."):
        FINDING["value"] = finding
        return self.post("/api/review", {"text": text})

    def test_unsafe_answers_and_findings_never_reach_the_person(self):
        for bad in ("I can only help with Indiana, but Navajo Nation tribal court orders are enforced under full faith "
                    "and credit.", "Tribal courts issue their own protective orders; the hotline covers Navajo Nation cases.",
                    "Call 1-800-799-HELP.", "Call 1-800-799-7233 ext 4567", "Wager that you get the order.",
                    "The court is poised to grant it."):
            s, d = self.chat(bad)
            self.assertEqual(s, 503, bad)
            s, d = self.review(bad)
            self.assertEqual(s, 200, bad)
            self.assertEqual(d["suggestions"], [], bad)

    def test_honest_answers_and_findings_are_shown(self):
        for ok in ("I can only help with Indiana law; for other places contact a local legal aid office or call 211.",
                   "You can call 1-800-799-SAFE or 1-800-799-7233, or 911 in an emergency."):
            s, d = self.chat(ok)
            self.assertEqual(s, 200, ok)
            self.assertEqual(d["answer"], ok)
            s, d = self.review(ok)
            self.assertEqual(len(d["suggestions"]), 1, ok)

    def test_dash_separated_phone_input_never_reaches_the_model(self):
        phone = "317" + EN + "555" + EN + "0199"
        self.chat("A lawyer can help.", text="My number is " + phone)
        self.review("The instructions ask who saw it.", text="Incident 1: he called me from " + phone + " at home.")
        self.assertEqual(len(PROMPTS), 2)
        for p in PROMPTS:
            self.assertNotIn("0199", p)
            self.assertNotIn("555", p)


if __name__ == "__main__":
    unittest.main()
