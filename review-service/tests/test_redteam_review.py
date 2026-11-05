"""Red-team tests for POST /api/review: hostile drafts in, hostile model output out. The model is mocked."""
import os, sys, time, unittest
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import server


class LongInput(unittest.TestCase):
    def test_scrub_is_fast_on_max_length_adversarial_drafts(self):
        for text in ("9" * 8000, "a." * 3999 + "@", "1 " * 4000, "A " * 4000, "Named " + "Aa " * 2600,
                     "my name is " + "a " * 3990, "12 Aa " * 1300, "jane . " * 1100 + "@ x . com"):
            start = time.time()
            server.scrub(text[:server.MAX_CHARS])
            self.assertLess(time.time() - start, 0.5, text[:12])

    def test_ocr_spaced_email_still_removed(self):
        self.assertNotIn("doe", server.scrub("write jane . doe @ example . com now"))


if __name__ == "__main__":
    unittest.main()
