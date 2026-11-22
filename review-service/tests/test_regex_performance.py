"""Redaction and filters stay fast on long or hostile input. 8e6816e made "birth" followed by a run of spaces
backtrack exponentially (35 characters took over 10 seconds), and "dob" followed by spaces was cubic in the
[DATE] pattern, so one review draft could hold a worker for minutes."""
import os, sys, time, unittest, signal
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import chat
import server

LIMIT_S = 2.0
LONG = 50_000
CALL_ALARM_S = 3


class _TimeUp(Exception):
    pass


def _alarm(*_a):
    raise _TimeUp()


def timed_call(fn, text, limit, label):
    """Run fn(text) under a wall-clock alarm so a quadratic regression fails instead of hanging."""
    prev = signal.signal(signal.SIGALRM, _alarm)
    start = time.process_time()
    try:
        signal.alarm(CALL_ALARM_S)
        fn(text)
    except _TimeUp:
        raise AssertionError(f"{label} exceeded {CALL_ALARM_S}s wall on {text[:20]!r}... ({len(text)} chars)")
    finally:
        signal.alarm(0)
        signal.signal(signal.SIGALRM, prev)
    took = time.process_time() - start
    if took >= limit:
        raise AssertionError(f"{label} took {took:.2f}s on {text[:20]!r}... ({len(text)} chars)")
    return took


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

    def test_filters_stay_fast_on_hyphen_and_separator_runs(self):
        # Each call must finish in under 1s and stay linear from 50k to 200k.
        limit = 1.0
        units = ("1-", "a-", "- ", "9-9.", "1 - ", "1 ", "1,", "1.1 ")
        fns_50k = (chat.clean_output, chat.advice_or_outcome, server.banned, server.unsafe_text, chat._unsafe,
                   server.scrub, chat.scrub, chat._DOMAIN.search, chat.SPELLED_NUMBER.search, chat._PLACE_REFUSAL.search)
        # unsafe_text/banned/advice stay linear past 50k but can exceed 1s at 200k (QA finding 3);
        # 200k checks the spelled-number path and the capped scrub/_unsafe defences.
        fns_200k = (chat._unsafe, server.scrub, chat.scrub, chat._DOMAIN.search, chat.SPELLED_NUMBER.search,
                    chat._PLACE_REFUSAL.search)
        spelled_times = {}
        for n, fns in ((LONG, fns_50k), (200_000, fns_200k)):
            for unit in units:
                text = (unit * (n // len(unit) + 1))[:n]
                for fn in fns:
                    start = time.process_time()
                    fn(text)
                    took = time.process_time() - start
                    name = getattr(fn, "__name__", None) or getattr(fn, "__qualname__", repr(fn))
                    self.assertLess(took, limit, f"{name} took {took:.2f}s on {unit!r} ({len(text)} chars)")
                    if getattr(fn, "__self__", None) is chat.SPELLED_NUMBER:
                        spelled_times[(unit, n)] = took
        for unit in units:
            t50 = spelled_times[(unit, LONG)]
            t200 = spelled_times[(unit, 200_000)]
            # 4x the length should not blow up; allow a wide constant-factor margin.
            self.assertLess(t200, max(t50, 0.002) * 12 + 0.05,
                            f"SPELLED_NUMBER not linear on {unit!r}: 50k={t50:.4f}s 200k={t200:.4f}s")

    def test_spelled_number_redacts_qa_leak_cases(self):
        cases = {
            "my number is one two three four five six seven": "my number is [NUMBER]",
            "phone-one two three four five six seven": "phone-[NUMBER]",
            "phone: one-two-three-four-five-six-seven": "phone: [NUMBER]",
            "tel.five five five zero one nine nine": "tel.[NUMBER]",
            "call me,five five five zero one nine nine": "call me,[NUMBER]",
            "ssn-nine nine nine one two three four five six": "ssn-[NUMBER]",
        }
        for raw, want in cases.items():
            self.assertEqual(server.scrub(raw), want, raw)
            self.assertEqual(chat.scrub(raw), want, raw)
        self.assertTrue(chat._unsafe("phone-five five five one two three four"))
        self.assertTrue(chat.SPELLED_NUMBER.search("phone-one two three four five six seven"))

    def test_filters_stay_fast_on_digit_word_adversarial_runs(self):
        # unit*n plus a digit word, and a leading "one " plus a run, at 50k and 200k.
        # Each call has a 3s alarm so a quadratic regex fails instead of hanging the job.
        units = ("1-", "a-", "- ", "9-9.", "1 - ", "1 ", "1,", "1.1 ")
        times = {}
        for n in (LONG, 200_000):
            texts = []
            for unit in units:
                run = (unit * (n // len(unit) + 1))[:n]
                tail = " x one"
                texts.append((unit + " + x one", (run[:max(0, n - len(tail))] + tail)))
                texts.append(("one + " + unit, ("one " + run)[:n]))
            limit = 0.2 if n == LONG else 1.0
            for label, text in texts:
                for fn, name, lim in (
                    (server.scrub, "server.scrub", limit),
                    (chat.scrub, "chat.scrub", limit),
                    (chat._unsafe, "chat._unsafe", limit),
                    (chat.SPELLED_NUMBER.search, "SPELLED_NUMBER.search", 1.0),
                    (lambda t: chat.SPELLED_NUMBER.sub("N", t), "SPELLED_NUMBER.sub", 1.0),
                ):
                    took = timed_call(fn, text, lim, f"{name} on {label}")
                    if name == "server.scrub":
                        times[(label, n)] = took
        # Linear: 200k should not blow up versus 50k.
        for unit in units:
            for kind in (unit + " + x one", "one + " + unit):
                t50 = times[(kind, LONG)]
                t200 = times[(kind, 200_000)]
                self.assertLess(t200, max(t50, 0.01) * 12 + 0.05,
                                f"server.scrub not linear on {kind!r}: 50k={t50:.4f}s 200k={t200:.4f}s")

    def test_plain_comma_run_unsafe_and_scrub_stay_linear(self):
        for n, limit in ((LONG, 0.2), (200_000, 1.0)):
            text = ("1," * (n // 2 + 1))[:n]
            timed_call(chat._unsafe, text, limit, f"_unsafe on 1, ({n})")
            timed_call(server.scrub, text, limit, f"server.scrub on 1, ({n})")

    def test_scrub_redacts_before_the_length_cap(self):
        cap = chat.FILTER_MAX_CHARS
        # A number that straddles the cap must be redacted, not left as a fragment like 317-55.
        straddle = "x" * (cap - 6) + "317-555-0199" + " y" * 10
        for fn in (server.scrub, chat.scrub):
            out = fn(straddle)
            self.assertNotIn("317", out)
            self.assertNotIn("555-0199", out)
            self.assertLessEqual(len(out), cap)
            self.assertIn("[cut]", out)
        # PII placed after the cap is redacted (then may be trimmed away).
        pii = " call 317-555-0199 email a@b.com"
        over = ("x " * (cap + 50))[: cap + 1] + pii
        for fn in (server.scrub, chat.scrub):
            out = fn(over)
            self.assertNotIn("317-555-0199", out)
            self.assertNotIn("a@b.com", out)
            self.assertLessEqual(len(out), cap)
        # Non-string input is fail-safe: both scrubs return an empty string.
        for fn in (server.scrub, chat.scrub):
            self.assertEqual(fn(5), "")
            self.assertEqual(fn(None), "")
            self.assertEqual(fn(""), "")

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
