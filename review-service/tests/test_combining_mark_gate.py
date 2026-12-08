import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import chat


def spread(word, mark):
    return mark.join(word)


class CombiningMarkGateTest(unittest.TestCase):
    def test_cgj_split_address_is_redacted(self):
        text = spread("address", "͏") + " 9001 " + spread("maple", "͏")
        self.assertIn("[ADDRESS]", chat.scrub(text))

    def test_other_mn_and_me_marks_are_redacted(self):
        for mark in ("́", "⃝", "̀"):
            text = spread("address", mark) + " 9001 " + spread("maple", mark)
            self.assertIn("[ADDRESS]", chat.scrub(text), repr(mark))

    def test_gate_true_for_marks_and_false_for_plain_digit_words(self):
        self.assertTrue(chat._needs_identity_or_address(spread("address", "͏")))
        self.assertFalse(chat._needs_identity_or_address("one two three 4 5"))


if __name__ == "__main__":
    unittest.main()
