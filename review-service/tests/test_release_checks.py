"""Local API and subprocess checks with fictional input and a strict CLI stub."""
import contextlib
import http.client
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from unittest.mock import patch

os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import server


class PublicRoutes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.H)
        cls.worker = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.worker.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.worker.join()

    def request(self, method, path, body=None):
        conn = http.client.HTTPConnection(*self.httpd.server_address, timeout=5)
        self.addCleanup(conn.close)
        conn.request(method, path, body, {"Content-Type": "application/json"})
        reply = conn.getresponse()
        return reply.status, json.loads(reply.read())

    def test_public_health_and_status_omit_backend_identity(self):
        with patch.object(server, "read_token", return_value="synthetic"):
            for route in ("review", "chat"):
                for endpoint in ("health", "status"):
                    with self.subTest(route=route, endpoint=endpoint):
                        status, body = self.request("GET", f"/api/{route}/{endpoint}")
                        self.assertEqual(status, 200)
                        self.assertTrue(body["configured"])
                        self.assertNotIn("model", body)
                        self.assertNotIn("provider", body)

    def test_handwriting_is_unrouted_even_when_review_is_configured(self):
        with patch.object(server, "read_token", return_value="synthetic"), \
                patch.object(server, "run_claude") as run:
            for method, suffix in (("POST", ""), ("GET", ""), ("GET", "/health"), ("GET", "/status")):
                with self.subTest(method=method, suffix=suffix):
                    self.assertEqual(
                        self.request(method, "/api/read-handwriting" + suffix, "{}"),
                        (404, {"status": "error", "reason": "not_found"}),
                    )
            run.assert_not_called()

    def test_ready_checks_only_file_and_cli_availability(self):
        with tempfile.TemporaryDirectory() as temp:
            credential = Path(temp) / "synthetic-credential"
            cli = Path(temp) / "test-cli"
            with patch.object(server, "CRED_FILE", str(credential)), \
                    patch.object(server, "CLAUDE_BIN", str(cli)), \
                    patch.object(server, "read_token") as read, \
                    patch.object(server.subprocess, "run") as run:
                self.assertEqual(self.request("GET", "/api/review/ready"), (503, {"status": "unavailable"}))
                cli.touch(mode=0o700)
                self.assertEqual(self.request("GET", "/api/review/ready"), (503, {"status": "unavailable"}))
                credential.touch()
                self.assertEqual(self.request("GET", "/api/review/ready"), (200, {"status": "ok"}))
                cli.chmod(0o600)
                self.assertEqual(self.request("GET", "/api/review/ready"), (503, {"status": "unavailable"}))
                read.assert_not_called()
                run.assert_not_called()

    def test_review_with_strict_cli_stub_and_production_text_flags(self):
        stub = Path(__file__).with_name("strict_claude_stub.py")
        with patch.object(server, "read_token", return_value="synthetic"), \
                patch.object(server, "CLAUDE_BIN", str(stub)), \
                patch.object(server, "review_limits", server.Limiter(10, 200)):
            status, body = self.request("POST", "/api/review", json.dumps({
                "text": "Incident 1: Someone was yelling outside the store one afternoon.",
            }))
        self.assertEqual(status, 200)
        self.assertEqual(body["suggestions"], [])
        self.assertNotIn("model", body)
        self.assertNotIn("provider", body)
        self.assertIn("not legal advice", body["disclaimer"])


    def test_review_drops_a_vague_finding_that_flags_a_quote(self):
        stub = Path(__file__).with_name("strict_claude_stub.py")
        canned = [
            {"severity": "worth-checking", "incident": 1, "category": "vague", "issue": "Some wording is a label.",
             "why": "\"you are worthless and toxic\" is a label, not a fact.", "question_to_ask_yourself": "What was done?",
             "source": "clarity"},
            {"severity": "worth-checking", "incident": 1, "category": "vague", "issue": "Some wording is a label.",
             "why": "\u2018she is crazy\u2019 sounds like a label.", "question_to_ask_yourself": "What was done?",
             "source": "clarity"},
            {"severity": "worth-checking", "incident": 2, "category": "vague", "issue": "Some wording is a label.",
             "why": "\u201che is toxic\u201d is a label, not a fact.", "question_to_ask_yourself": "What did he do?",
             "source": "clarity"},
        ]
        text = ("Incident 1: He yelled \"you are worthless and toxic\" and called me 'she is crazy' at the store.\n"
                "Incident 2: Last year he is toxic.")
        # The strict stub, with these canned findings in place of its empty list. The model runs with a clean
        # environment, so the findings are written into a copy of the stub.
        source = stub.read_text(encoding="utf-8").replace(
            'output = {"suggestions": []}', f"output = {{\"suggestions\": json.loads({json.dumps(json.dumps(canned))})}}"
        )
        self.assertIn("json.loads(", source)
        with tempfile.TemporaryDirectory() as tmp:
            canned_stub = Path(tmp) / "claude"
            canned_stub.write_text(source, encoding="utf-8")
            canned_stub.chmod(0o755)
            with patch.object(server, "read_token", return_value="synthetic"), \
                    patch.object(server, "CLAUDE_BIN", str(canned_stub)), \
                    patch.object(server, "review_limits", server.Limiter(10, 200)):
                status, body = self.request("POST", "/api/review", json.dumps({"text": text}))
        self.assertEqual(status, 200)
        self.assertEqual([item["incident"] for item in body["suggestions"]], [2])
        self.assertIn("he is toxic", body["suggestions"][0]["why"])

    def test_flags_a_quote_handles_apostrophes_unclosed_quotes_and_plain_citations(self):
        def item(why):
            return {"category": "vague", "issue": "x", "why": why, "question_to_ask_yourself": "y"}
        drafts = [
            ("He yelled 'don't you dare leave, you psycho' at me.", "\"you psycho\" is a label."),
            ("He yelled \u2018don\u2019t you dare leave, you psycho\u2019 at me.", "\"you psycho\" is a label."),
            ('He texted "you are crazy, my wife is psycho, I will end you', "\"my wife is psycho\" is a label."),
            ('He texted "you are crazy, my wife is psycho', "The words my wife is psycho are a label."),
        ]
        for draft, why in drafts:
            self.assertTrue(server.flags_a_quote(item(why), draft), draft)
        self.assertFalse(server.flags_a_quote(item("The words my wife is psycho are a label."), "She is a psycho and my wife is psycho."))
        self.assertFalse(server.flags_a_quote(item("He is 5'10 and hit me."), "He is 5'10 and hit me."))

    def test_flags_a_quote_keeps_a_phrase_also_written_outside_quotes(self):
        draft = 'He is toxic. He yelled "he is toxic" at me.'
        item = {"category": "vague", "issue": "x", "why": "\"he is toxic\" is a label.", "question_to_ask_yourself": "y"}
        self.assertFalse(server.flags_a_quote(item, draft))
        self.assertTrue(server.flags_a_quote(item, 'He yelled "he is toxic" at me.'))
        self.assertFalse(server.flags_a_quote(dict(item, category="what"), 'He yelled "he is toxic" at me.'))


class CliFailureLogs(unittest.TestCase):
    def test_failures_log_only_exit_code_and_fixed_reason(self):
        private = "SYNTHETIC-PRIVATE-TEXT"
        cases = (
            (7, private, private, "nonzero"),
            (1, "", f"Authentication_error: {private}", "auth"),
            (0, private, private, "parse"),
        )
        for code, stdout, stderr, reason in cases:
            with self.subTest(reason=reason), contextlib.redirect_stdout(io.StringIO()) as output, \
                    patch.object(server.subprocess, "run",
                                 return_value=subprocess.CompletedProcess([], code, stdout, stderr)):
                self.assertIsNone(server.run_claude("system", {}, private, "synthetic", "stub", 1))
            self.assertEqual(output.getvalue(), f"cli_exit_code={code} reason={reason}\n")

    def test_timeout_has_no_exit_code_or_subprocess_output(self):
        with contextlib.redirect_stdout(io.StringIO()) as output, \
                patch.object(server.subprocess, "run",
                             side_effect=subprocess.TimeoutExpired("stub", 1, stderr="SYNTHETIC-PRIVATE-TEXT")):
            with self.assertRaises(subprocess.TimeoutExpired):
                server.run_claude("system", {}, "fictional narrative", "synthetic", "stub", 1)
        self.assertEqual(output.getvalue(), "cli_exit_code=none reason=timeout\n")
