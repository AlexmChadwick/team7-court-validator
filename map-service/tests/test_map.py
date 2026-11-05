import http.client, json, os, re, shutil, sys, tempfile, threading, unittest
TMP = tempfile.mkdtemp(prefix="pomap-test-")
os.environ.update(DATA_DIR=TMP, ADMIN_TOKEN="test-admin-token-123", ADMIN_TOKEN_FILE=os.path.join(TMP, "none"),
                  ALLOWED_ORIGIN="https://site.example", SUBMIT_PER_IP_PER_HOUR="3", SUBMIT_PER_IP_PER_DAY="5", MAX_PENDING="6")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import server
from http.server import ThreadingHTTPServer

GOOD = {"name": "Example County Advocacy Center", "category": "advocacy", "city": "Gary", "address": "100 Broadway, Gary, IN 46402",
        "website": "https://example.org/help", "phone": "219-555-0100", "notes": "Free advocacy for survivors.",
        "lat": 41.5934, "lng": -87.3464, "not_a_residence": True, "company_url": ""}


def good(**kw):
    d = dict(GOOD); d.update(kw); return d


class Validation(unittest.TestCase):
    def test_good(self):
        c, e = server.validate_submission(good()); self.assertIsNone(e); self.assertEqual(c["city"], "Gary")

    def test_honeypot(self):
        self.assertEqual(server.validate_submission(good(company_url="http://spam"))[1], "honeypot")

    def test_requires_residence_ack(self):
        self.assertEqual(server.validate_submission(good(not_a_residence=False))[1], "residence_ack_required")
        d = good(); del d["not_a_residence"]
        self.assertEqual(server.validate_submission(d)[1], "residence_ack_required")

    def test_rejects_homes(self):
        for kw in ({"name": "My house"}, {"notes": "This is my home, come by"}, {"address": "12 Oak St Apt 4, Gary, IN"},
                   {"address": "12 Oak St, Unit 5, Gary, IN"}, {"notes": "A safe house for women"}, {"name": "Home of Jane Smith"}):
            self.assertEqual(server.validate_submission(good(**kw))[1], "looks_like_a_home", kw)

    def test_rejects_markup_emails_links_in_text(self):
        for kw in ({"name": "<script>alert(1)</script>"}, {"notes": "write jane@example.com"}, {"notes": "see http://x.example"},
                   {"name": "Bad\x00Name Center"}):
            self.assertIn(server.validate_submission(good(**kw))[1], ("invalid_fields", "no_emails_or_links_in_text"), kw)

    def test_website_rules(self):
        for w in ("http://example.org", "javascript:alert(1)", "https://user:pw@example.org", "https://exa mple.org", "ftp://x.org"):
            self.assertEqual(server.validate_submission(good(website=w))[1], "invalid_website", w)
        self.assertIsNone(server.validate_submission(good(website=""))[1])

    def test_phone(self):
        self.assertEqual(server.validate_submission(good(phone="call me <3"))[1], "invalid_phone")

    def test_point(self):
        for la, ln in ((51.5, -0.12), (41.5, -70), ("41", "-87"), (None, None), (float("nan"), -87), (True, False)):
            self.assertIn(server.validate_submission(good(lat=la, lng=ln))[1], ("invalid_point", "point_outside_indiana"), (la, ln))

    def test_lengths_and_category(self):
        self.assertEqual(server.validate_submission(good(name="ab"))[1], "invalid_fields")
        self.assertEqual(server.validate_submission(good(notes="x" * 241))[1], "invalid_fields")
        self.assertEqual(server.validate_submission(good(category="shelter"))[1], "invalid_fields")
        self.assertEqual(server.validate_submission(good(address="Gary, IN"))[1], "address_needs_street_number")
        self.assertEqual(server.validate_submission("nope")[1], "bad_json")


class Tiles(unittest.TestCase):
    def test_bounds(self):
        # Indianapolis tile at z10
        self.assertTrue(server.tile_allowed(10, 268, 392))
        self.assertFalse(server.tile_allowed(10, 0, 0))          # not Indiana
        self.assertFalse(server.tile_allowed(17, 1, 1))          # zoom too deep
        self.assertFalse(server.tile_allowed(3, 1, 1))           # zoom too shallow
        self.assertFalse(server.tile_allowed(10, -1, 392))


class Api(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), server.H)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown(); shutil.rmtree(TMP, ignore_errors=True)

    def setUp(self):
        for k in server._hits: server._hits[k].clear()
        with server._db_lock:
            con = server.db(); con.execute("DELETE FROM submissions"); con.commit(); con.close()

    def call(self, method, path, body=None, headers=None, ip="203.0.113.1", raw=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        h = {"X-Forwarded-For": ip}
        if body is not None or raw is not None: h["Content-Type"] = "application/json"
        h.update(headers or {})
        c.request(method, path, raw if raw is not None else (json.dumps(body) if body is not None else None), h)
        r = c.getresponse(); data = r.read()
        try: return r.status, json.loads(data), r
        except ValueError: return r.status, data, r

    ADMIN = {"Authorization": "Bearer test-admin-token-123"}

    def test_geojson_has_seeds_and_is_public(self):
        s, d, r = self.call("GET", "/api/map/points.geojson")
        self.assertEqual(s, 200); self.assertEqual(d["type"], "FeatureCollection"); self.assertGreaterEqual(len(d["features"]), 8)
        self.assertEqual(r.getheader("Access-Control-Allow-Origin"), "*")
        for f in d["features"]:
            self.assertEqual(f["geometry"]["type"], "Point")
            lng, lat = f["geometry"]["coordinates"]
            self.assertTrue(37.7 <= lat <= 41.9 and -88.2 <= lng <= -84.7)
            self.assertTrue(f["properties"]["website"].startswith("https://"))

    def test_seed_file_clean(self):
        for p in server.load_seed():
            for k in ("name", "address", "notes", "city"):
                self.assertNotIn("\u2014", p[k]); self.assertNotIn("<", p[k])
            self.assertIn(p["category"], server.CATEGORIES)

    def test_seed_entries_cite_their_sources(self):
        seeds = server.load_seed()
        self.assertEqual(len({p["id"] for p in seeds}), len(seeds))
        for p in seeds:
            self.assertRegex(p["verified_at"], r"^\d{4}-\d{2}-\d{2}$")
            self.assertIsInstance(p["verified_from"], list)
            self.assertTrue(p["verified_from"])
            for url in p["verified_from"]:
                self.assertTrue(url.startswith("https://"), url)
            self.assertLessEqual(len(p["notes"]), 260)  # the page cuts notes at 260 characters
            if "recheck" in p:
                self.assertTrue(p["recheck"].strip())

    PO_FORMS = "https://www.in.gov/courts/iocs/publications/po-forms/"  # PO-0102 names this page
    FEE_SENTENCE = "The PO-0102 instructions say there is no filing fee for this kind of case."

    def test_seed_fee_claims_come_from_po0102(self):
        # The county pages are not the source for fees. Any fee or cost wording must be the PO-0102
        # sentence, and an entry that cites PO-0102 must list where PO-0102 is published.
        for p in server.load_seed():
            if re.search(r"\b(fees?|cost|free to file)\b", p["notes"], re.I):
                self.assertIn(self.FEE_SENTENCE, p["notes"], p["id"])
                self.assertEqual(len(re.findall(r"\b(fees?|cost)\b", p["notes"], re.I)), 1, p["id"])
            if "PO-0102" in p["notes"]:
                self.assertIn(self.PO_FORMS, p["verified_from"], p["id"])

    def test_po0102_fee_text_matches_seed(self):
        path = os.environ.get("PO0102_TXT", "/workspace/cs4535/po/po0102.txt")
        if not os.path.exists(path):
            self.skipTest("PO-0102 text not available")
        with open(path, encoding="utf-8") as f:
            text = " ".join(f.read().split())
        self.assertIn("There are no fees associated with this kind of case.", text)
        self.assertIn(self.PO_FORMS.rstrip("/"), text)

    def test_seed_entries_not_rechecked_are_marked(self):
        # A place left on an older check date was not confirmed in the latest recheck, so the page
        # must tell visitors to call first.
        seeds = server.load_seed()
        latest = max(p["verified_at"] for p in seeds)
        stale = sorted(p["id"] for p in seeds if p["verified_at"] < latest)
        self.assertEqual(stale, sorted(p["id"] for p in seeds if p.get("recheck")))

    def test_geojson_marks_seed_check_date_and_recheck(self):
        _, d, _ = self.call("GET", "/api/map/points.geojson")
        by_id = {f["id"]: f["properties"] for f in d["features"]}
        for p in server.load_seed():
            self.assertEqual(by_id[p["id"]]["checked_at"], p["verified_at"])
            self.assertEqual(by_id[p["id"]]["recheck"], bool(p.get("recheck")))

    def test_submit_pending_until_approved(self):
        s, d, _ = self.call("POST", "/api/map/submit", good(), {"Origin": "https://site.example"})
        self.assertEqual(s, 202); sid = d["id"]
        _, gj, _ = self.call("GET", "/api/map/points.geojson")
        self.assertNotIn(GOOD["name"], json.dumps(gj))
        s, d, _ = self.call("GET", "/api/map/admin/pending", headers=self.ADMIN)
        self.assertEqual([p["id"] for p in d["pending"]], [sid])
        s, d, _ = self.call("POST", "/api/map/admin/review", {"id": sid, "action": "approve"}, self.ADMIN)
        self.assertEqual(s, 200)
        _, gj, _ = self.call("GET", "/api/map/points.geojson")
        names = [f["properties"]["name"] for f in gj["features"]]
        self.assertIn(GOOD["name"], names)
        self.assertEqual([f for f in gj["features"] if f["id"] == sid][0]["properties"]["source"], "community")
        self.call("POST", "/api/map/admin/review", {"id": sid, "action": "delete"}, self.ADMIN)
        _, gj, _ = self.call("GET", "/api/map/points.geojson")
        self.assertNotIn(GOOD["name"], json.dumps(gj))

    def test_reject_keeps_it_off_the_map(self):
        _, d, _ = self.call("POST", "/api/map/submit", good())
        self.call("POST", "/api/map/admin/review", {"id": d["id"], "action": "reject"}, self.ADMIN)
        _, gj, _ = self.call("GET", "/api/map/points.geojson")
        self.assertNotIn(GOOD["name"], json.dumps(gj))

    def test_admin_requires_token(self):
        for h in ({}, {"Authorization": "Bearer wrong"}, {"Authorization": "test-admin-token-123"}):
            self.assertEqual(self.call("GET", "/api/map/admin/pending", headers=h)[0], 401)
            self.assertEqual(self.call("POST", "/api/map/admin/review", {"id": "x", "action": "approve"}, h)[0], 401)

    def test_admin_lockout_after_failures(self):
        for _ in range(10): self.call("GET", "/api/map/admin/pending", headers={"Authorization": "Bearer bad"}, ip="198.51.100.7")
        self.assertEqual(self.call("GET", "/api/map/admin/pending", headers=self.ADMIN, ip="198.51.100.7")[0], 429)
        self.assertEqual(self.call("GET", "/api/map/admin/pending", headers=self.ADMIN, ip="198.51.100.8")[0], 200)

    def test_honeypot_stores_nothing(self):
        s, d, _ = self.call("POST", "/api/map/submit", good(company_url="x"))
        self.assertEqual(s, 202)
        _, d, _ = self.call("GET", "/api/map/admin/pending", headers=self.ADMIN)
        self.assertEqual(d["pending"], [])

    def test_validation_error_and_origin_and_type(self):
        self.assertEqual(self.call("POST", "/api/map/submit", good(name="My house"))[0], 400)
        self.assertEqual(self.call("POST", "/api/map/submit", good(), {"Origin": "https://evil.example"})[0], 403)
        s, _, _ = self.call("POST", "/api/map/submit", None, {"Content-Type": "text/plain"}, raw="{}")
        self.assertEqual(s, 415)
        self.assertEqual(self.call("POST", "/api/map/submit", raw="{bad")[0], 400)
        self.assertEqual(self.call("POST", "/api/map/submit", good(notes="x" * 5000))[0], 413)

    def test_duplicates(self):
        self.assertEqual(self.call("POST", "/api/map/submit", good())[0], 202)
        self.assertEqual(self.call("POST", "/api/map/submit", good(), ip="203.0.113.2")[0], 409)
        self.assertEqual(self.call("POST", "/api/map/submit", good(name="The Julian Center", city="Indianapolis", address="2011 N Meridian St"), ip="203.0.113.3")[0], 409)  # already a verified seed entry

    def test_rate_limit(self):
        for i in range(3):
            self.assertEqual(self.call("POST", "/api/map/submit", good(name=f"Center number {i}"), ip="192.0.2.50")[0], 202)
        s, d, r = self.call("POST", "/api/map/submit", good(name="Center number 9"), ip="192.0.2.50")
        self.assertEqual(s, 429); self.assertIsNotNone(r.getheader("Retry-After"))

    def test_queue_cap(self):
        for i in range(6):
            self.assertEqual(self.call("POST", "/api/map/submit", good(name=f"Queue center {i}"), ip=f"192.0.2.{100 + i}")[0], 202)
        self.assertEqual(self.call("POST", "/api/map/submit", good(name="Queue center overflow"), ip="192.0.2.200")[0], 503)

    def test_tile_out_of_range_and_bad_paths(self):
        self.assertEqual(self.call("GET", "/api/map/tiles/2/1/1.png")[0], 404)
        self.assertEqual(self.call("GET", "/api/map/tiles/10/0/0.png")[0], 404)
        self.assertEqual(self.call("GET", "/api/map/tiles/../../etc/passwd")[0], 404)
        self.assertEqual(self.call("GET", "/api/map/tiles/10/268/392.png?x=1")[0] in (200, 503), True)

    def test_tile_cache_hit_needs_no_upstream(self):
        p = os.path.join(TMP, "tiles", "10", "268", "393.png")
        os.makedirs(os.path.dirname(p), exist_ok=True)
        png = b"\x89PNG\r\n\x1a\n" + b"0" * 20
        with open(p, "wb") as f: f.write(png)
        s, d, r = self.call("GET", "/api/map/tiles/10/268/393.png")
        self.assertEqual((s, d), (200, png)); self.assertEqual(r.getheader("Content-Type"), "image/png")

    def test_headers_and_health(self):
        s, d, r = self.call("GET", "/api/map/health")
        self.assertEqual(s, 200); self.assertTrue(d["admin_configured"])
        self.assertIn("default-src 'none'", r.getheader("Content-Security-Policy"))

    def test_cli(self):
        _, d, _ = self.call("POST", "/api/map/submit", good())
        self.assertEqual(server.cli(["approve", d["id"]]), 0)
        self.assertEqual(server.cli(["approve", "missing"]), 1)


if __name__ == "__main__":
    unittest.main()
