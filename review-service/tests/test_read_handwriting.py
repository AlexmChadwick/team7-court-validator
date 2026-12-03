"""Route-level tests for POST /api/read-handwriting with the model call stubbed out."""
import base64, http.client, io, json, os, shutil, subprocess, sys, tempfile, threading, unittest, pathlib
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import server
from http.server import ThreadingHTTPServer

# 1x1 PNG
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X9BTAAAAAElFTkSuQmCC")
# 1x1 JPEG
JPEG = bytes.fromhex(
    "ffd8ffe000104a46494600010100000100010000ffdb004300080606070605080707070909080a0c140d0c0b0b0c191213"
    "0f141d1a1f1e1d1a1c1c20242e2720222c231c1c2837292c30313434341f27393d38323c2e333432ffc0000b0800010001"
    "01011fffc4001f0000010501010101010100000000000000000102030405060708090a0bffc400b51000020103030204"
    "03050504040000017d01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a"
    "161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778"
    "797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3"
    "d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9faffda000800010001003f00fb54a28a28ffd9"
)

CALLS = []
REPLY = {"fields": [
    {"name": "PetitionerName", "value": "Jordan Testcase", "confidence": "high",
     "box": {"x": 0.1, "y": 0.2, "w": 0.4, "h": 0.03}},
    {"name": "GroundStalking", "value": "yes", "confidence": "medium"},
]}


def fake_run_claude(system_prompt, schema, prompt, token, model, timeout, image_bytes=None, image_suffix=".png"):
    CALLS.append({
        "system": system_prompt, "schema": schema, "prompt": prompt, "model": model,
        "image_len": len(image_bytes) if image_bytes is not None else None,
        "suffix": image_suffix,
    })
    return REPLY


class ValidateRead(unittest.TestCase):
    def test_keeps_known_fields_and_boxes(self):
        sample = {"fields": [
            {"name": "PetitionerName", "value": "Jordan Testcase", "confidence": "high",
             "box": {"x": 0.1, "y": 0.2, "w": 0.4, "h": 0.03}},
            {"name": "GroundStalking", "value": "yes", "confidence": "medium"},
        ]}
        out = server.validate_read(sample)
        self.assertEqual(out[0]["name"], "PetitionerName")
        self.assertEqual(out[0]["box"]["x"], 0.1)
        self.assertEqual(out[1]["value"], "yes")

    def test_drops_unknown_names_and_bad_confidence(self):
        out = server.validate_read({"fields": [
            {"name": "SecretField", "value": "x", "confidence": "high"},
            {"name": "County", "value": "Marion", "confidence": "sure"},
            {"name": "County", "value": "Marion", "confidence": "high"},
            {"name": "County", "value": "again", "confidence": "low"},
        ]})
        self.assertEqual(out, [{"name": "County", "value": "Marion", "confidence": "high"}])

    def test_rejects_bad_checkbox_and_clamps_box(self):
        out = server.validate_read({"fields": [
            {"name": "GroundDomestic", "value": "maybe", "confidence": "high"},
            {"name": "RelSpouse", "value": "YES", "confidence": "low",
             "box": {"x": -0.2, "y": 0.9, "w": 0.5, "h": 0.5}},
        ]})
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0]["value"], "yes")
        self.assertEqual(out[0]["box"]["x"], 0.0)
        self.assertAlmostEqual(out[0]["box"]["h"], 0.1)

    def test_bad_shapes(self):
        self.assertIsNone(server.validate_read([]))
        self.assertIsNone(server.validate_read({"x": 1}))
        self.assertEqual(server.validate_read({"fields": [1, {"name": "County"}]}), [])

    def test_replaces_dashes_in_values(self):
        out = server.validate_read({"fields": [
            {"name": "Inc1What", "value": "left\u2014then\u2013later", "confidence": "high"}
        ]})
        self.assertEqual(out[0]["value"], "left-then-later")

    def test_schema_lists_importer_fields(self):
        self.assertEqual(len(server.READ_FIELD_NAMES), 106)
        self.assertEqual(server.READ_SCHEMA["properties"]["fields"]["items"]["properties"]["name"]["enum"],
                         server.READ_FIELD_NAMES)


class DecodeImage(unittest.TestCase):
    def test_png_and_jpeg(self):
        blob, suffix, err = server.decode_read_image({"image": base64.b64encode(PNG).decode(), "media_type": "image/png"})
        self.assertIsNone(err); self.assertEqual(suffix, ".png"); self.assertEqual(blob, PNG)
        blob, suffix, err = server.decode_read_image({
            "image": "data:image/jpeg;base64," + base64.b64encode(JPEG).decode(),
        })
        self.assertIsNone(err); self.assertEqual(suffix, ".jpg"); self.assertEqual(blob, JPEG)

    def test_rejects_wrong_type_and_empty(self):
        self.assertEqual(server.decode_read_image({"image": "", "media_type": "image/png"})[2], "missing_image")
        self.assertEqual(server.decode_read_image({"image": "aaa", "media_type": "image/gif"})[2], "bad_media_type")
        self.assertEqual(server.decode_read_image({"image": base64.b64encode(b"not-an-image").decode(),
                                                  "media_type": "image/png"})[2], "bad_image")

    def test_size_cap(self):
        # Header looks like PNG but the payload is over the cap.
        huge = b"\x89PNG" + b"x" * (server.MAX_READ_IMAGE + 1)
        err = server.decode_read_image({"image": base64.b64encode(huge).decode(), "media_type": "image/png"})[2]
        self.assertEqual(err, "too_large")


class IsolatedReadHandler(server.H):
    """Exercise the dormant handler without adding a route to the public API."""
    def do_POST(self):
        if self.path == "/api/read-handwriting":
            return self.post_read()
        return super().do_POST()


class ReadRoute(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.orig = (server.run_claude, server.read_token)
        server.run_claude = fake_run_claude
        server.read_token = lambda: "test-token"
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), IsolatedReadHandler)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        server.run_claude, server.read_token = cls.orig

    def setUp(self):
        global REPLY
        CALLS.clear()
        REPLY = {"fields": [
            {"name": "PetitionerName", "value": "Jordan Testcase", "confidence": "high",
             "box": {"x": 0.1, "y": 0.2, "w": 0.4, "h": 0.03}},
        ]}
        server.read_limits.hits.clear(); server.read_limits.day.update(day=None, count=0)
        server.review_limits.hits.clear(); server.review_limits.day.update(day=None, count=0)

    def post(self, body=None, headers=None, raw=None, ip="203.0.113.7", path="/api/read-handwriting"):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        h = {"Content-Type": "application/json", "X-Forwarded-For": ip}
        h.update(headers or {})
        if raw is None:
            if body is None:
                body = {"image": base64.b64encode(PNG).decode(), "media_type": "image/png"}
            raw = json.dumps(body)
        c.request("POST", path, raw, h)
        r = c.getresponse(); d = json.loads(r.read() or b"{}")
        return r.status, d

    def test_ok_structured(self):
        s, d = self.post()
        self.assertEqual(s, 200)
        self.assertEqual(d["status"], "ok")
        self.assertEqual(d["fields"][0]["name"], "PetitionerName")
        self.assertNotIn("model", d)
        self.assertIs(CALLS[0]["system"], server.READ_SYSTEM_PROMPT)
        self.assertIs(CALLS[0]["schema"], server.READ_SCHEMA)
        self.assertEqual(CALLS[0]["image_len"], len(PNG))

    def test_does_not_call_require_redacted_or_review_limiter(self):
        # A page image has personal details. This route must not go through call_model.
        self.assertEqual(self.post()[0], 200)
        self.assertEqual(server.review_limits.day["count"], 0)
        self.assertEqual(server.read_limits.day["count"], 1)

    def test_size_cap_and_bad_input(self):
        self.assertEqual(self.post({"image": "", "media_type": "image/png"})[0], 400)
        huge = b"\x89PNG" + b"x" * (server.MAX_READ_IMAGE + 1)
        s, d = self.post({"image": base64.b64encode(huge).decode(), "media_type": "image/png"})
        self.assertEqual(s, 413)
        self.assertEqual(d["reason"], "too_large")
        self.assertEqual(self.post({"image": base64.b64encode(PNG).decode(), "media_type": "image/gif"})[0], 400)
        self.assertEqual(self.post({"image": base64.b64encode(PNG).decode()}, {"Origin": "https://evil.example"})[0], 403)
        self.assertEqual(len(CALLS), 0)

    def test_rate_limit_is_separate(self):
        for _ in range(server.READ_PER_IP_PER_HOUR):
            self.assertEqual(self.post(ip="198.51.100.44")[0], 200)
        s, d = self.post(ip="198.51.100.44")
        self.assertEqual(s, 429)
        self.assertEqual(d["reason"], "rate_limited")
        self.assertEqual(d["fallback"], "ocr")
        # Review route still has its own budget.
        self.assertEqual(server.review_limits.day["count"], 0)

    def test_refuses_when_not_configured(self):
        server.read_token = lambda: None
        try:
            s, d = self.post()
        finally:
            server.read_token = lambda: "test-token"
        self.assertEqual((s, d["reason"], d["fallback"]), (503, "not_configured", "ocr"))
        self.assertEqual(len(CALLS), 0)
        # Slot is not spent when the model never ran.
        self.assertEqual(self.post()[0], 200)

    def test_model_garbage_is_unavailable(self):
        global REPLY
        REPLY = {"answer": "hello"}
        s, d = self.post()
        self.assertEqual((s, d["status"], d["fallback"]), (503, "unavailable", "ocr"))

    def test_no_logging_of_content(self):
        buf = io.StringIO()
        orig = sys.stdout
        sys.stdout = buf
        try:
            self.post()
        finally:
            sys.stdout = orig
        logged = buf.getvalue()
        self.assertIn("status=200", logged)
        self.assertNotIn("Jordan", logged)
        self.assertNotIn(base64.b64encode(PNG).decode()[:24], logged)
        self.assertNotIn("iVBORw0KGgo", logged)

    def test_health(self):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        c.request("GET", "/api/read-handwriting/health")
        r = c.getresponse(); d = json.loads(r.read())
        self.assertEqual(r.status, 404)
        self.assertEqual(d, {"status": "error", "reason": "not_found"})


class TempCleanup(unittest.TestCase):
    def test_image_is_sent_on_stdin_and_temp_dir_is_removed(self):
        seen = {}
        def fake_subprocess(*args, **kwargs):
            cmd = args[0] if args else kwargs.get("args")
            cwd = kwargs.get("cwd")
            seen["cmd"] = list(cmd)
            seen["stdin"] = kwargs.get("input") or ""
            seen["files"] = [f.name for f in pathlib.Path(cwd).glob("page.*")] if cwd else []
            seen["cwd"] = cwd
            class R:
                returncode = 0
                stdout = json.dumps({
                    "type": "result", "subtype": "success", "is_error": False,
                    "structured_output": {"fields": []},
                }) + "\n"
            return R()
        orig = server.subprocess.run
        server.subprocess.run = lambda *a, **k: fake_subprocess(*a, **k)
        try:
            server.run_claude("sys", {"type": "object"}, "prompt", "tok", "model", 5,
                              image_bytes=PNG, image_suffix=".png")
        finally:
            server.subprocess.run = orig
        self.assertNotIn("--image", seen.get("cmd"))
        self.assertIn("--input-format", seen.get("cmd"))
        self.assertEqual(seen["cmd"][seen["cmd"].index("--input-format") + 1], "stream-json")
        self.assertEqual(seen.get("files"), [])
        self.assertIn(base64.b64encode(PNG).decode("ascii"), seen.get("stdin"))
        self.assertFalse(pathlib.Path(seen["cwd"]).exists())

    def test_temp_dir_removed_when_the_model_raises(self):
        seen = {}
        def boom(**kwargs):
            seen["cwd"] = kwargs.get("cwd")
            raise RuntimeError("fail")
        orig = server.subprocess.run
        server.subprocess.run = lambda *a, **k: boom(**k)
        try:
            with self.assertRaises(RuntimeError):
                server.run_claude("sys", {}, "prompt", "tok", "model", 5, image_bytes=PNG, image_suffix=".png")
        finally:
            server.subprocess.run = orig
        self.assertFalse(pathlib.Path(seen["cwd"]).exists())
        leftovers = [p for p in pathlib.Path("/tmp").glob("r-*") if p.is_dir()]
        # Other processes may have folders; none of ours should remain.
        self.assertNotIn(seen["cwd"], {str(p) for p in leftovers})


def _png_with_size(width, height):
    blob = bytearray(PNG)
    blob[16:20] = width.to_bytes(4, "big")
    blob[20:24] = height.to_bytes(4, "big")
    return bytes(blob)


class DecodeLimits(unittest.TestCase):
    def test_rejects_oversized_pixel_dimensions(self):
        huge = _png_with_size(7000, 7000)
        blob, suffix, err = server.decode_read_image({"image": base64.b64encode(huge).decode(), "media_type": "image/png"})
        self.assertEqual((blob, suffix, err), (None, None, "too_large"))
        wide = _png_with_size(server.MAX_READ_SIDE + 1, 10)
        self.assertEqual(server.decode_read_image({"image": base64.b64encode(wide).decode(), "media_type": "image/png"})[2], "too_large")

    def test_keeps_a_normal_png_and_jpeg(self):
        blob, suffix, err = server.decode_read_image({"image": base64.b64encode(PNG).decode(), "media_type": "image/png"})
        self.assertEqual((suffix, err, len(blob)), (".png", None, len(PNG)))
        blob, suffix, err = server.decode_read_image({"image": base64.b64encode(JPEG).decode(), "media_type": "image/jpeg"})
        self.assertEqual((suffix, err, len(blob)), (".jpg", None, len(JPEG)))


class ParseClaudeStdout(unittest.TestCase):
    def test_text_path_reads_a_single_json_object(self):
        self.assertEqual(server.parse_claude_stdout('{"structured_output": {"ok": true}}', False), {"ok": True})
        self.assertIsNone(server.parse_claude_stdout('{"is_error": true, "structured_output": {"ok": true}}', False))

    def test_stream_json_keeps_the_final_result_and_rejects_errors(self):
        ok = "\n".join([
            '{"type": "system", "subtype": "init"}',
            '{"type": "assistant", "message": {"content": "x"}}',
            '{"type": "result", "subtype": "success", "structured_output": {"fields": [1]}}',
        ])
        self.assertEqual(server.parse_claude_stdout(ok, True), {"fields": [1]})
        text_only = json.dumps({"type": "result", "result": json.dumps({"ok": True, "transcription": "hi"})})
        self.assertEqual(server.parse_claude_stdout(text_only, True), {"ok": True, "transcription": "hi"})
        self.assertIsNone(server.parse_claude_stdout('{"type": "error", "error": {"message": "nope"}}\n', True))
        self.assertIsNone(server.parse_claude_stdout('{"type": "result", "is_error": true, "result": "fail"}\n', True))


class ClaudeArgv(unittest.TestCase):
    def test_stream_json_image_block_and_no_image_flag(self):
        stub = pathlib.Path(__file__).with_name("strict_claude_stub.py")
        seen = {}
        orig_bin = server.CLAUDE_BIN
        orig_run = server.subprocess.run
        def wrapped(*args, **kwargs):
            cmd = args[0] if args else kwargs.get("args")
            seen["argv"] = list(cmd)
            seen["stdin"] = kwargs.get("input") or ""
            return orig_run(*args, **kwargs)
        server.CLAUDE_BIN = str(stub)
        server.subprocess.run = wrapped
        try:
            obj = server.run_claude("sys", {"type": "object"}, "Read this page.", "tok", "model", 5,
                                    image_bytes=PNG, image_suffix=".png")
        finally:
            server.CLAUDE_BIN = orig_bin
            server.subprocess.run = orig_run
        self.assertEqual(obj, {"fields": []})
        argv = seen["argv"]
        # argv[0] is the stub path; flags start after it.
        self.assertNotIn("--image", argv)
        self.assertIn("--input-format", argv)
        self.assertEqual(argv[argv.index("--input-format") + 1], "stream-json")
        self.assertIn("--tools", argv)
        self.assertEqual(argv[argv.index("--tools") + 1], "")
        self.assertEqual(argv[argv.index("--output-format") + 1], "stream-json")
        self.assertIn("--verbose", argv)
        line = json.loads(seen["stdin"].splitlines()[0])
        self.assertEqual(line["type"], "user")
        content = line["message"]["content"]
        self.assertEqual(content[0], {"type": "text", "text": "Read this page."})
        self.assertEqual(content[1]["type"], "image")
        self.assertEqual(content[1]["source"]["type"], "base64")
        self.assertEqual(content[1]["source"]["media_type"], "image/png")
        self.assertEqual(content[1]["source"]["data"], base64.b64encode(PNG).decode("ascii"))
        # The strict stub would have exited if an unknown flag such as --image had been passed,
        # or if stream-json input was paired with --output-format json (the b020772 argv).

    def test_strict_stub_rejects_the_old_image_flag(self):
        stub = pathlib.Path(__file__).with_name("strict_claude_stub.py")
        result = subprocess.run([sys.executable, str(stub), "-p", "--image", "page.png"],
                                capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("--image", result.stderr)

    def test_strict_stub_rejects_the_b020772_stream_json_argv(self):
        # site38 called the CLI with stream-json input and --output-format json.
        stub = pathlib.Path(__file__).with_name("strict_claude_stub.py")
        old = [sys.executable, str(stub), "-p", "--input-format", "stream-json", "--output-format", "json"]
        result = subprocess.run(old, input="{}", capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("requires output-format=stream-json", result.stderr)

    def test_strict_stub_requires_verbose_with_print_and_stream_json_output(self):
        stub = pathlib.Path(__file__).with_name("strict_claude_stub.py")
        mid = [sys.executable, str(stub), "-p", "--input-format", "stream-json", "--output-format", "stream-json"]
        result = subprocess.run(mid, input="{}", capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("requires --verbose", result.stderr)

    def test_text_only_review_keeps_json_output(self):
        stub = pathlib.Path(__file__).with_name("strict_claude_stub.py")
        seen = {}
        orig_bin = server.CLAUDE_BIN
        orig_run = server.subprocess.run
        def wrapped(*args, **kwargs):
            cmd = args[0] if args else kwargs.get("args")
            seen["argv"] = list(cmd)
            seen["stdin"] = kwargs.get("input") or ""
            return orig_run(*args, **kwargs)
        server.CLAUDE_BIN = str(stub)
        server.subprocess.run = wrapped
        try:
            obj = server.run_claude("sys", {"type": "object"}, "Review this draft.", "tok", "model", 5)
        finally:
            server.CLAUDE_BIN = orig_bin
            server.subprocess.run = orig_run
        self.assertEqual(obj, {"fields": []})
        argv = seen["argv"]
        self.assertEqual(argv[argv.index("--output-format") + 1], "json")
        self.assertNotIn("--input-format", argv)
        self.assertNotIn("--verbose", argv)
        self.assertEqual(seen["stdin"], "Review this draft.")


class RouteLimiterCountsBadRequests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.orig = server.run_claude, server.read_token
        server.run_claude = fake_run_claude
        server.read_token = lambda: "test-token"
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), IsolatedReadHandler)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        server.run_claude, server.read_token = cls.orig

    def setUp(self):
        CALLS.clear()
        server.read_limits.hits.clear(); server.read_limits.day.update(day=None, count=0)

    def post(self, body, ip="203.0.113.80"):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        raw = json.dumps(body)
        c.request("POST", "/api/read-handwriting", raw, {
            "Content-Type": "application/json", "X-Forwarded-For": ip,
        })
        r = c.getresponse(); d = json.loads(r.read() or b"{}")
        return r.status, d

    def test_bad_bodies_spend_a_rate_limit_slot(self):
        self.assertEqual(self.post({"image": "", "media_type": "image/png"})[0], 400)
        self.assertEqual(server.read_limits.day["count"], 1)
        self.assertEqual(len(CALLS), 0)


def _claude_bin():
    return os.environ.get("CLAUDE_BIN") or shutil.which("claude") or (
        "/home/box/.local/bin/claude" if os.path.exists("/home/box/.local/bin/claude") else None
    )


def _has_model_token():
    if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("CLAUDE_CODE_OAUTH_TOKEN"):
        return True
    for path in (os.environ.get("CRED_FILE"), "/run/po-review/credential"):
        if path and os.path.isfile(path) and os.path.getsize(path) > 0:
            return True
    return False


class RealClaudeCli(unittest.TestCase):
    def test_help_lists_stream_json_and_has_no_image_flag(self):
        exe = _claude_bin()
        if not exe or not os.path.exists(exe):
            self.skipTest("claude CLI is not installed")
        result = subprocess.run([exe, "--help"], capture_output=True, text=True, timeout=30)
        text = (result.stdout or "") + (result.stderr or "")
        self.assertIn("--input-format", text)
        self.assertIn("stream-json", text)
        self.assertNotRegex(text, r"(?m)--image\b")

    @unittest.skipUnless(
        os.environ.get("RUN_REAL_CLAUDE_CLI") == "1",
        "spawns the real claude binary; set RUN_REAL_CLAUDE_CLI=1 to run it",
    )
    def test_real_cli_flag_combinations_without_auth(self):
        # Dry run: isolated HOME, no credentials. Flag parse errors show up before a model call.
        exe = _claude_bin()
        if not exe or not os.path.exists(exe):
            self.skipTest("claude CLI is not installed")
        work = tempfile.mkdtemp(prefix="claude-flag-")
        env = {
            "PATH": "/usr/local/bin:/usr/bin:/bin:" + str(pathlib.Path(exe).parent),
            "HOME": os.path.join(work, "home"),
            "CLAUDE_CONFIG_DIR": os.path.join(work, "cfg"),
            "TMPDIR": work,
            "DISABLE_TELEMETRY": "1",
            "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1",
        }
        os.makedirs(env["HOME"], exist_ok=True)
        os.makedirs(env["CLAUDE_CONFIG_DIR"], exist_ok=True)
        msg = json.dumps({"type": "user", "message": {"role": "user", "content": "hi"},
                          "parent_tool_use_id": None}) + "\n"
        try:
            old = subprocess.run(
                [exe, "-p", "--input-format", "stream-json", "--output-format", "json"],
                input=msg, capture_output=True, text=True, timeout=20, env=env, cwd=work,
            )
            self.assertNotEqual(old.returncode, 0)
            self.assertIn("requires output-format=stream-json", (old.stderr or "") + (old.stdout or ""))

            mid = subprocess.run(
                [exe, "-p", "--input-format", "stream-json", "--output-format", "stream-json"],
                input=msg, capture_output=True, text=True, timeout=20, env=env, cwd=work,
            )
            self.assertNotEqual(mid.returncode, 0)
            self.assertIn("requires --verbose", (mid.stderr or "") + (mid.stdout or ""))

            # Built from the same helper run_claude uses, so a revert of the image argv fails this test.
            cmd = server.claude_cmd("sys", {"type": "object"}, "model", image=True)
            self.assertEqual(cmd[cmd.index("--output-format") + 1], "stream-json")
            self.assertIn("--verbose", cmd)
            self.assertEqual(cmd[cmd.index("--input-format") + 1], "stream-json")
            cmd[0] = exe
            built = subprocess.run(cmd, input=msg, capture_output=True, text=True, timeout=20, env=env, cwd=work)
            combined = (built.stderr or "") + (built.stdout or "")
            self.assertNotIn("requires output-format=stream-json", combined)
            self.assertNotIn("requires --verbose", combined)
            self.assertNotIn("unknown option", combined.lower())
        finally:
            shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
