"""Names, self-introductions, and dates of birth typed in any case never reach the model (QA-20261105-47 #1).
Every HTTP test intercepts the model call and reads the exact prompt the model would have received."""
import http.client, json, os, re, sys, threading, unittest
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import chat
import server
from http.server import ThreadingHTTPServer

CALLS = []
CHAT_REPLY = {"answer": "Please do not share personal details here. An advocate can help you with next steps.",
              "source_ids": ["icadv"], "in_scope": True, "urgent": False}
REVIEW_REPLY = {"suggestions": [{"severity": "worth-checking", "incident": 1, "category": "when",
                                 "issue": "No date", "why": "The instructions ask when it happened.",
                                 "question_to_ask_yourself": "About what date did this happen?",
                                 "source": "e-filing tutorial"}]}


def fake_run_claude(system_prompt, schema, prompt, token, model, timeout):
    CALLS.append(prompt)
    return CHAT_REPLY if schema is chat.SCHEMA else REVIEW_REPLY


# (typed text, raw values that must not reach the model)
QA_CASES = (
    ("Respondent: john smith He hit me.", ("john", "smith")),
    ("I am called jane doe.", ("jane", "doe")),
    ("My date of birth is January 2, 1990.", ("January 2", "1990")),
)
MORE_CASES = (
    ("respondent name: JOHN SMITH", ("JOHN", "SMITH")),
    ("RESPONDENT: Bo Placeholder came to my work", ("Bo", "Placeholder")),
    ("petitioner: ana lopez", ("ana", "lopez")),
    ("Witness 1: bob jones saw it", ("bob", "jones")),
    ("his name is kevin and he left", ("kevin",)),
    ("Name: jane", ("jane",)),
    ("I'm called jane doe", ("jane", "doe")),
    ("i am named jo ray", ("jo", "ray")),
    ("I go by jj now", ("jj",)),
    ("me llamo ana", ("ana",)),
    ("I'm Jane Doe and I need help", ("Jane", "Doe")),
    ("my dob is jan 2 1990", ("jan 2", "1990")),
    ("DOB: 1990-01-02", ("1990-01-02",)),
    ("I was born on 2 January 1990", ("2 January", "1990")),
    ("I was born on the 3rd of March, 1985", ("3rd of March", "1985")),
    ("birthday is March 3rd", ("March 3rd",)),
    ("Respondent — john smith hit me", ("john", "smith")),
    ("Respondent\njohn smith hit me", ("john", "smith")),
    ("respondent name — john smith", ("john", "smith")),
    ("witness #2: jane doe saw it", ("jane", "doe")),
    ("Petitioner (name): ana lopez", ("ana", "lopez")),
    ("I identify myself as jane doe", ("jane", "doe")),
    ("You can call me jane doe", ("jane", "doe")),
    ("date-of-birth: January 2, 1990", ("January 2", "1990")),
    ("Incident 1: Respondent\njohn smith hit me", ("john", "smith")),
    ("  Witness 2:\n  mary jo saw it", ("mary",)),
    ("Respondent #: jo bo", ("jo", "bo")),
    ("respondent - jo bo", ("jo", "bo")),
    ("respondent- jo bo hit me", ("jo", "bo")),
    ("name - jane doe", ("jane", "doe")),
    ("date  of  birth  is  March 3, 1985", ("March 3", "1985")),
    ("D O B: 1990-01-02", ("1990-01-02",)),
    # verify13 probes that reached the stubbed model call before
    ("RESPONDENT ... jo bo", ("jo", "bo")),
    ("Respondent (full name): jo bo", ("jo", "bo")),
    ('respondent = "jo bo"', ("jo", "bo")),
    ("respondent: 'jo'", ("jo",)),
    ("respondent: [jo bo]", ("jo", "bo")),
    ("respondent;jo bo", ("jo", "bo")),
    ("Petitioner\n\nana lopez\nHe hit me.", ("ana", "lopez")),
    ("Your name is jo bo, right?", ("jo", "bo")),
    ("Call me jo. He hit me.", ("jo",)),
    ("everyone calls me jj", ("jj",)),
    ("date of birth -- 3/4/1987", ("3/4/1987",)),
    ("my birthday's march 4th 1987", ("march 4th", "1987")),
    ("fecha de nacimiento: 4 de marzo de 1987", ("marzo", "1987")),
    ("nací el 4 de marzo de 1987", ("marzo", "1987")),
)
# Narrative that must keep its words: over-redaction would hide what happened from the reviewer.
KEEP = (
    "He called the police and they came at 9.",
    "A man named my sister as a witness.",
    "Her name is on the lease, and she saw him break the door.",
    "I am scared of him",
    "My son was born in Marion County",
    "The baby was born 2 months early",
    "he was name calling me",
    "The respondent is my ex",
    "Incident 1 date: January 2, 2024",
    "On May 3 Marion County Court issued an order.",
    # a label word followed by an ordinary word, a hyphenated compound, or a wrapped line is not a name
    "The child support case is open in Marion County.",
    "child custody hearing",
    "witness statement attached",
    "My child-care provider saw it.",
    "He kept up the name-calling",
    "the petitioner — that's me — filed",
    "Respondent - see attached",
    "Respondent: same as above",
    "I go by bus to work.",
    "You can call me anytime",
    "Witness 2 saw it",
    "I told the respondent\ndrove off",
    "In May the respondent broke the door",
    "Petition for Order of Protection (Form PO-0100)",
    "I have one child; she is 4.",
    "The child... was crying.",
    "The respondent... he hit me again.",
    "child | minor | adult",
    "Respondent\n\nOn March 3 he hit me.",
    "Call me back please.",
    "Call me if you can.",
    "He would call me names.",
    "Your name is required on the form.",
    "Is your name on the lease?",
    "Mayo Clinic visit on May 3",
    "My birthday was ruined in March.",
)


def absent(test, text, leaks, label):
    for leak in leaks:
        test.assertIsNone(re.search(r"\b" + re.escape(leak) + r"\b", text, re.I), f"{leak!r} leaked from {label!r}: {text!r}")


class Redaction(unittest.TestCase):
    def test_qa_cases_are_redacted_by_parse_messages(self):
        for text, leaks in QA_CASES + MORE_CASES:
            msgs, err = chat.parse_messages({"messages": [{"role": "user", "content": text}]})
            self.assertIsNone(err, text)
            absent(self, msgs[0]["content"], leaks, text)

    def test_qa_cases_are_redacted_by_the_review_scrub(self):
        for text, leaks in QA_CASES + MORE_CASES:
            absent(self, server.scrub(text), leaks, text)

    def test_rest_of_the_sentence_is_kept(self):
        msgs, _ = chat.parse_messages({"messages": [{"role": "user", "content": "Respondent: john smith He hit me."}]})
        self.assertEqual(msgs[0]["content"], "Respondent: [NAME] He hit me.")
        self.assertEqual(server.scrub("My date of birth is January 2, 1990."), "My date of birth is [DOB].")

    def test_narrative_is_not_redacted(self):
        for text in KEEP:
            self.assertEqual(chat.redact_identity(text), text)
            self.assertEqual(server.scrub(text), text)

    def test_a_labeled_name_is_scrubbed_in_every_turn(self):
        msgs, _ = chat.parse_messages({"messages": [
            {"role": "user", "content": "Respondent: john smith"},
            {"role": "assistant", "content": "Please do not share names."},
            {"role": "user", "content": "john keeps texting me, can smith be stopped?"}]})
        absent(self, " ".join(m["content"] for m in msgs), ("john", "smith"), "history")

    def test_require_redacted_fails_closed(self):
        with self.assertRaises(chat.RedactionError):
            chat.require_redacted("Respondent: john smith")
        with self.assertRaises(chat.RedactionError):
            chat.require_redacted("My date of birth is January 2, 1990.")
        self.assertEqual(chat.require_redacted("Respondent: [NAME] He hit me."), "Respondent: [NAME] He hit me.")


class Routes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.orig = (server.run_claude, server.read_token)
        server.run_claude = fake_run_claude
        server.read_token = lambda: "test-token"
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), server.H)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        server.run_claude, server.read_token = cls.orig

    def setUp(self):
        CALLS.clear()
        for lim in (server.chat_limits, server.review_limits):
            lim.hits.clear(); lim.day.update(day=None, count=0)
        self.per_ip = (server.chat_limits.per_ip, server.review_limits.per_ip)
        server.chat_limits.per_ip = 1000; server.review_limits.per_ip = 1000

    def tearDown(self):
        server.chat_limits.per_ip, server.review_limits.per_ip = self.per_ip
        for lim in (server.chat_limits, server.review_limits):
            lim.hits.clear(); lim.day.update(day=None, count=0)

    def post(self, path, body):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        c.request("POST", path, json.dumps(body), {"Content-Type": "application/json", "X-Forwarded-For": "203.0.113.47"})
        r = c.getresponse(); d = json.loads(r.read() or b"{}")
        return r.status, d

    def test_chat_prompt_never_holds_raw_values_including_history(self):
        every = QA_CASES + MORE_CASES
        for text, leaks in every:
            CALLS.clear()
            history = [{"role": "user", "content": text},
                       {"role": "assistant", "content": text},
                       {"role": "user", "content": "What is a protection order? " + text}]
            s, _ = self.post("/api/chat", {"messages": history})
            self.assertEqual(s, 200, text)
            self.assertEqual(len(CALLS), 1)
            absent(self, CALLS[0], leaks, text)

    def test_chat_name_from_an_earlier_turn_is_scrubbed_later(self):
        self.post("/api/chat", {"messages": [{"role": "user", "content": "respondent: john smith"},
                                             {"role": "assistant", "content": "Please do not share names."},
                                             {"role": "user", "content": "Can I stop John from calling?"}]})
        absent(self, CALLS[0], ("john", "smith"), "history")

    def test_review_prompt_never_holds_raw_values(self):
        for text, leaks in QA_CASES + MORE_CASES:
            CALLS.clear()
            draft = "Checked on the form:\n- Ground: Harassment\nIncident 1 date: last spring\nIncident 1: " + text + "\n"
            s, _ = self.post("/api/review", {"text": draft})
            self.assertEqual(s, 200, text)
            absent(self, CALLS[0], leaks, text)

    def test_review_name_from_a_label_is_scrubbed_elsewhere(self):
        draft = "Incident 1: Respondent: john smith\nIncident 2: Then John came back and smith yelled at me.\n"
        self.post("/api/review", {"text": draft})
        absent(self, CALLS[0], ("john", "smith"), draft)

    def test_redaction_failure_fails_closed_for_chat_and_review(self):
        orig = chat.redact_identity
        def broken(text, names=None):
            raise RuntimeError("redactor down")
        chat.redact_identity = broken
        try:
            s, d = self.post("/api/chat", {"messages": [{"role": "user", "content": "Respondent: john smith"}]})
            self.assertEqual((s, d.get("reason"), d.get("fallback")), (503, "redaction_failed", "faq"))
            s, d = self.post("/api/review", {"text": "Incident 1: Respondent: john smith hit me at the store."})
            self.assertEqual((s, d.get("reason"), d.get("fallback")), (503, "redaction_failed", "rules_only"))
        finally:
            chat.redact_identity = orig
        self.assertEqual(CALLS, [])

    def test_a_skipped_scrub_is_caught_by_the_model_guard(self):
        # If a future change forgets to scrub, the guard in front of the model refuses the call.
        orig_chat, orig_review = chat.scrub, server.scrub
        chat.scrub = lambda text: text
        server.scrub = lambda text: text
        orig_identity = chat.redact_identity
        chat.redact_identity = lambda text, names=None: text
        try:
            s, d = self.post("/api/chat", {"messages": [{"role": "user", "content": "I am called jane doe."}]})
            self.assertEqual((s, d.get("reason")), (503, "redaction_failed"))
            s, d = self.post("/api/review", {"text": "Incident 1: My date of birth is January 2, 1990 and he hit me."})
            self.assertEqual((s, d.get("reason")), (503, "redaction_failed"))
        finally:
            chat.scrub, server.scrub, chat.redact_identity = orig_chat, orig_review, orig_identity
        self.assertEqual(CALLS, [])


if __name__ == "__main__":
    unittest.main()
