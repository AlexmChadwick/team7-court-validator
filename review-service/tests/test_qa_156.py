"""QA-20261119-156: the three scrub shortcuts must agree with the ungated passes, including the
Unicode case folds that re.I applies (long s, dotless i, dotted capital I)."""
import os, sys, re, unittest
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import chat
import server

EMAIL_CASES = [
    "john İn gmail.com",
    "john ın gmail.com",
    "john ıN gmail.com",
    "john İN gmail.com",
    "john at gmail dot com",
    "jane.doe in gmail.com",
]
NUMBER_CASES = [
    "call nıne one two three four five six seven",
    "phone: ſeven one two three four five six",
    "ssn fıve fıve fıve zero one nine nine",
    "call one two three four five six ſeven",
    "phone one two three four fıve six seven",
    "my number is one two three four five six seven",
]
IDENTITY_CASES = ["I'm Oh", "I’m Oh", "im Oh", "I'm D-S", "my name is Oh Nine", "plain text here"]
CORPUS = EMAIL_CASES + NUMBER_CASES + IDENTITY_CASES + ["", "no pii at all", "one two three"]

_EMAIL_RXS = [rx for rx, tok in chat.PII_PATTERNS if tok == "[EMAIL]"]
_OLD_SPELLED = re.compile(r"(?<!\w)(?:(?:" + chat.DIGIT_WORD + r"\b|\d)[\s,.-]*){6,}(?:" + chat.DIGIT_WORD + r"\b|\d)", re.I)


class ScrubGateTests(unittest.TestCase):
    def test_spoken_email_unicode_folds_redact_in_both_scrubs(self):
        for raw in EMAIL_CASES[:4]:
            self.assertEqual(server.scrub(raw), "[EMAIL]", raw)
            self.assertEqual(chat.scrub(raw), "[EMAIL]", raw)

    def test_spoken_email_without_at_is_redacted_in_both_scrubs(self):
        for scrub in (server.scrub, chat.scrub):
            with self.subTest(scrub=scrub.__module__):
                self.assertEqual(scrub("devon.sample in example.com"), "[EMAIL]")

    def test_spaced_and_dotted_dob_trigger_both_scrubs(self):
        for label in ("D O B:", "D.O.B.:"):
            for scrub in (server.scrub, chat.scrub):
                with self.subTest(label=label, scrub=scrub.__module__):
                    self.assertEqual(scrub(f"{label} 1990-01-02"), f"{label} [DOB]")

    def test_spelled_number_unicode_folds_redact_in_both_scrubs(self):
        for raw in NUMBER_CASES[:5]:
            for fn in (server.scrub, chat.scrub):
                out = fn(raw)
                self.assertIn("[NUMBER]", out, raw)
                self.assertNotRegex(out, r"(?i)seven|ſeven|fıve|nıne|six", raw)

    def test_im_with_digit_word_name_is_redacted(self):
        self.assertNotIn("Oh", server.scrub("I'm Oh"))
        self.assertNotIn("Oh", chat.scrub("I'm Oh"))
        self.assertTrue(chat._needs_identity_or_address("I’m Oh"))

    def test_email_gate_matches_ungated_pass(self):
        for raw in CORPUS:
            text = chat.normalize_scrub_text(raw) if raw else raw
            ungated = text
            for rx in _EMAIL_RXS:
                ungated = rx.sub("[EMAIL]", ungated)
            if ungated != text:
                self.assertTrue(chat._may_have_email(text), raw)

    def test_identity_gate_matches_ungated_pass(self):
        for raw in CORPUS:
            text = chat.normalize_scrub_text(raw) if raw else raw
            names = set()
            ungated = chat.redact_loose_addresses(chat.redact_identity(text, names))
            if ungated != text:
                self.assertTrue(chat._needs_identity_or_address(text), raw)

    def test_spelled_gate_matches_regex(self):
        for raw in CORPUS:
            want = [m.span() for m in _OLD_SPELLED.finditer(raw)]
            got = [m.span() for m in chat.SPELLED_NUMBER.finditer(raw)]
            self.assertEqual(got, want, raw)

    def test_unsafe_fails_safe_over_the_cap(self):
        self.assertTrue(chat._unsafe("a " * (chat.FILTER_MAX_CHARS // 2 + 1)))
        self.assertFalse(chat._unsafe("a " * 100))


if __name__ == "__main__":
    unittest.main()
