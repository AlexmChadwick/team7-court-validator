"""Redaction and filters stay fast on long or hostile input. 8e6816e made "birth" followed by a run of spaces
backtrack exponentially (35 characters took over 10 seconds), and "dob" followed by spaces was cubic in the
[DATE] pattern, so one review draft could hold a worker for minutes."""
import os, sys, time, unittest
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import chat
import server

LIMIT_S = 2.0
LONG = 50_000


def hostile(n):
    """Label and date-of-birth lead-ins followed by long runs that the patterns could split many ways."""
    yield "birth" + " " * n + "x"
    yield "birth" + " -" * (n // 2)
    yield "date of" + " -" * (n // 2)
    yield "date" + "- " * (n // 2) + "of"
    yield "dob" + " " * n
    yield "d" + " " * n + "o"
    yield "d o " * (n // 4)
    yield "my name" + " " * n
    yield "my name" + "\n" * n
    yield "respondent" + " " * n
    yield "respondent" + "\n" * n
    yield "Incident 1:" * (n // 11)
    yield "respondent john " * (n // 16) + "hit me"
    yield "name: a " * (n // 8)
    # int20 patterns: parenthesized and comma labels, name lists, SSN labels
    yield "respondent (" * (n // 12)
    yield "my daughter (a " * (n // 15)
    yield "my daughter, A" * (n // 14)
    yield "names are [NAME] and " * (n // 21)
    yield "names are a, " * (n // 13)
    yield "ssn " * (n // 4)
    yield "social " + " " * n
    yield "address is " + "one " * (n // 4)
    yield "at 12 " * (n // 6)
    yield "phone 317" + "\u2060" * n


class Speed(unittest.TestCase):
    def timed(self, fn, text):
        start = time.process_time()
        fn(text)
        took = time.process_time() - start
        self.assertLess(took, LIMIT_S, f"{fn.__name__} took {took:.2f}s on {text[:20]!r}... ({len(text)} chars)")

    def test_identity_pass_on_50k_characters(self):
        for text in hostile(LONG):
            self.timed(chat.redact_identity, text)
            self.timed(chat.identity_residue, text)

    def test_pii_patterns_on_50k_characters(self):
        # the phone pattern began with "\\(?\\s*", so every space in a run started a scan to the end of the run:
        # 50k blank characters took 20 s in either scrub; runs of dots did the same to the email pattern
        for text in ("respondent:" + " " * LONG, " \n" * (LONG // 2), "\n" * LONG, "." * LONG, "date of birth" + "-" * LONG,
                     "1 " * (LONG // 2), "( " * (LONG // 2), "respondent" + "." * LONG, "respondent\n" + " \n" * (LONG // 2)):
            self.timed(server.scrub, text)
            self.timed(chat.scrub, text)

    def test_review_scrub_at_the_size_cap(self):
        for text in hostile(server.MAX_CHARS):
            self.timed(server.scrub, server.clean_input(text)[:server.MAX_CHARS])

    def test_chat_parse_at_the_size_cap(self):
        def parse(text):
            chat.parse_messages({"messages": [{"role": "user", "content": text[:chat.MAX_MSG_CHARS]}] * 5})
        for text in hostile(chat.MAX_MSG_CHARS):
            self.timed(parse, text)


    def test_answer_and_finding_filters_on_hostile_text(self):
        # the outcome and advice rules include bounded gaps ("Courts in Indiana generally approve")
        for unit in ("judge ", "the judge may ", "courts in ", "most judges ", "judges usually ", "you could ", "try ",
                     "remember to ", "evidence is ", "the judge, ", "the judge — ", "you ", "whether the court will ",
                     "petitions like ", "the texts are ", "so the judge ", "mention that ", "is usually ", "expect an ",
                     # int20 rules
                     "lead with the ", "describe the ", "put the x ", "include x ", "make sure ", '"a" ', "\u201ca ",
                     "the chances are ", "his behavior is ", "I'd call that ", "your best ", "es probable que ",
                     "probablemente ", "petitions like yours ", "the order should ", "check the ", "commander ",
                     "for incident 1 ", "sounds like ", "seguro que ", "deberia ", "list three ", "ponga ",
                     "in incident ", "regarding incident ", "i'll bet ", "well, describe ",
                     "eso si es ", "go ahead, ", "suelen otorg"):
            for n in (chat.MAX_ANSWER_CHARS, LONG):
                text = (unit * (n // len(unit) + 1))[:n]
                self.timed(chat._unsafe, text)
                self.timed(server.unsafe_text, text)


    def test_filters_stay_fast_on_50k_single_characters_and_whitespace(self):
        for text in ("x" * LONG, "a" * LONG, " " * LONG, "\n" * LONG, "\t" * LONG, "\n " * (LONG // 2)):
            self.timed(chat.clean_output, text)
            self.timed(chat.advice_or_outcome, text)
            self.timed(server.banned, text)
            self.timed(server.unsafe_text, text)
            self.timed(chat._unsafe, text)

    def test_filters_stay_fast_on_50k_hyphen_runs(self):
        # Each call on these 50k-character hyphen runs must finish in under 1s.
        limit = 1.0
        for text in ("1-" * (LONG // 2), "a-" * (LONG // 2), "- " * (LONG // 2), "9-9." * (LONG // 4)):
            for fn in (chat.clean_output, chat.advice_or_outcome, server.banned, server.unsafe_text, chat._unsafe,
                       chat._DOMAIN.search, chat.SPELLED_NUMBER.search, chat._PLACE_REFUSAL.search):
                start = time.process_time()
                fn(text)
                took = time.process_time() - start
                name = getattr(fn, "__name__", None) or getattr(fn, "__qualname__", repr(fn))
                self.assertLess(took, limit, f"{name} took {took:.2f}s on {text[:20]!r}... ({len(text)} chars)")



    def test_domain_matches_on_common_hosts(self):
        # Boolean unsafe/host checks stay the same. A leading hyphen is now part of the
        # match ("-example.com") because the lookbehind will not start after a hyphen.
        cases = {
            "evil.com": ["evil.com"],
            "see example.com please": ["example.com"],
            "foo-bar.com": ["foo-bar.com"],
            "visit www.example.com": ["www.example.com"],
            "x-example.com": ["x-example.com"],
            "hello example.org/x": ["example.org"],
            "not a domain": [],
            "the .com file": [],
            "a.b.c.example": ["a.b.c.example"],
            "end with example.com.": ["example.com"],
            "(example.net)": ["example.net"],
            "Example.COM": ["Example.COM"],
            "foo.example.com": ["foo.example.com"],
            "user@example.com": ["example.com"],
            "https://example.com/path": ["example.com"],
            "indiana.gov": ["indiana.gov"],
            "ok.ly": ["ok.ly"],
            "a.io": ["a.io"],
            "-example.com": ["-example.com"],
            "see-example.com": ["see-example.com"],
            "good.com, bad.org": ["good.com", "bad.org"],
            "word example.com word example.net": ["example.com", "example.net"],
        }
        for text, want in cases.items():
            got = [m.group(0) for m in chat._DOMAIN.finditer(text)]
            self.assertEqual(got, want, text)
        self.assertTrue(server.unsafe_text("Visit evil.com first."))
        self.assertTrue(chat._unsafe("Go to example.com now"))


if __name__ == "__main__":
    unittest.main()
