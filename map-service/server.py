#!/usr/bin/env python3
"""po-map: public resource map service for the Indiana protection-order checker.
Stdlib only. Serves approved points as GeoJSON, takes moderated submissions, and proxies OSM tiles.
Never logs request content or IP addresses.

Environment (see README.md):
  PORT, DATA_DIR, ADMIN_TOKEN_FILE (or ADMIN_TOKEN for local dev), ALLOWED_ORIGIN, SEED_FILE,
  TILE_UPSTREAM, TILE_UA, TILE_CACHE_MB, SUBMIT_PER_IP_PER_HOUR, SUBMIT_PER_IP_PER_DAY, MAX_PENDING

Admin CLI (inside the container, no network needed):
  python3 /app/server.py admin list | approve ID | reject ID | delete ID
"""
import hmac, json, math, os, re, sqlite3, sys, threading, time, uuid
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("PORT", "8080"))
DATA_DIR = os.environ.get("DATA_DIR", "/data")
ADMIN_TOKEN_FILE = os.environ.get("ADMIN_TOKEN_FILE", "/run/po-map/admin_token")
SEED_FILE = os.environ.get("SEED_FILE", os.path.join(os.path.dirname(os.path.abspath(__file__)), "seed.json"))
ALLOWED_ORIGINS = {o.strip().rstrip("/") for o in os.environ.get(
    "ALLOWED_ORIGIN", "http://127.0.0.1:4179,http://localhost:4179").split(",") if o.strip()}
TILE_UPSTREAM = os.environ.get("TILE_UPSTREAM", "https://tile.openstreetmap.org")
TILE_UA = os.environ.get("TILE_UA", "po-checker-map/1.0 (student project; tile cache proxy; contact via site owner)")
TILE_CACHE_BYTES = int(os.environ.get("TILE_CACHE_MB", "300")) * 1024 * 1024
TILE_TTL_S = 7 * 24 * 3600
SUBMIT_PER_HOUR = int(os.environ.get("SUBMIT_PER_IP_PER_HOUR", "3"))
SUBMIT_PER_DAY = int(os.environ.get("SUBMIT_PER_IP_PER_DAY", "8"))
MAX_PENDING = int(os.environ.get("MAX_PENDING", "200"))
MAX_BODY = 4 * 1024

# Indiana bounding box (a little loose) for submitted points. Tiles use a wider box.
IN_BBOX = (37.70, 41.85, -88.15, -84.70)      # lat_min, lat_max, lng_min, lng_max
TILE_BBOX = (36.5, 43.0, -89.3, -83.4)
TILE_Z_MIN, TILE_Z_MAX = 5, 16

CATEGORIES = ("court", "legal_aid", "advocacy", "other")

lock = threading.Lock()
_db_lock = threading.Lock()
_hits = {"submit": {}, "tile": {}, "authfail": {}, "read": {}}
_upstream_hits = []
_upstream_sem = threading.BoundedSemaphore(2)
_cache_bytes = {"n": None}


# ---------------- storage ----------------
def db():
    os.makedirs(DATA_DIR, exist_ok=True)
    con = sqlite3.connect(os.path.join(DATA_DIR, "map.sqlite3"), timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("""CREATE TABLE IF NOT EXISTS submissions (
        id TEXT PRIMARY KEY, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
        name TEXT NOT NULL, category TEXT NOT NULL, city TEXT NOT NULL, address TEXT NOT NULL,
        website TEXT NOT NULL, phone TEXT NOT NULL, notes TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL)""")
    return con


def load_seed():
    try:
        with open(SEED_FILE, encoding="utf-8") as f:
            return json.load(f)
    except OSError:
        return []


def feature(p, source):
    return {"type": "Feature", "id": p["id"],
            "geometry": {"type": "Point", "coordinates": [round(p["lng"], 6), round(p["lat"], 6)]},
            "properties": {"name": p["name"], "category": p["category"], "city": p["city"], "address": p["address"],
                           "website": p["website"], "phone": p["phone"], "notes": p["notes"], "source": source}}


def seed_feature(p):
    f = feature(p, "verified")
    # When the site team last confirmed the entry on its official page, and whether a later recheck failed.
    f["properties"]["checked_at"] = p.get("verified_at", "")
    f["properties"]["recheck"] = bool(p.get("recheck"))
    return f


def geojson():
    feats = [seed_feature(p) for p in load_seed()]
    with _db_lock:
        con = db()
        try:
            rows = con.execute("SELECT * FROM submissions WHERE status='approved' ORDER BY created").fetchall()
        finally:
            con.close()
    feats += [feature(dict(r), "community") for r in rows]
    return {"type": "FeatureCollection",
            "name": "Indiana protection order support resources",
            "license_note": "Points are public organizations and places only. Use freely; map tiles are from OpenStreetMap contributors.",
            "features": feats}


# ---------------- validation ----------------
_CTRL = re.compile(r"[\x00-\x1f\x7f<>\u2028\u2029]")
_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_URLISH = re.compile(r"(?:https?://|www\.)", re.I)
# Words that suggest a private home. Submissions with these are refused.
_RESIDENCE = re.compile(r"\b(?:my|his|her|their|our)\s+(?:home|house|apartment|apt|place|condo|trailer)\b|"
                        r"\b(?:residence|residential|apartment|apt\.?|unit\s*#?\s*\d+|lot\s*#?\s*\d+|#\s*\d+|"
                        r"home\s+of|lives?\s+(?:at|here)|safe\s*house|safehouse|confidential\s+(?:shelter|location))\b", re.I)
_PHONE = re.compile(r"^[0-9+()\-. ]{7,20}$")


def _text(v, lo, hi):
    if not isinstance(v, str):
        return None
    v = re.sub(r"\s+", " ", v).strip()
    if not (lo <= len(v) <= hi) or _CTRL.search(v):
        return None
    return v


def validate_submission(data):
    """Returns (clean_dict, None) or (None, reason). Honeypot trips return reason 'honeypot'."""
    if not isinstance(data, dict):
        return None, "bad_json"
    if data.get("company_url"):          # honeypot: hidden field a person never fills
        return None, "honeypot"
    if data.get("not_a_residence") is not True:
        return None, "residence_ack_required"
    name = _text(data.get("name"), 3, 100)
    city = _text(data.get("city"), 2, 60)
    address = _text(data.get("address"), 5, 140)
    notes = _text(data.get("notes", ""), 0, 240)
    cat = data.get("category")
    if None in (name, city, address, notes) or cat not in CATEGORIES:
        return None, "invalid_fields"
    for field in (name, city, address, notes):
        if _EMAIL.search(field) or _URLISH.search(field):
            return None, "no_emails_or_links_in_text"
        if _RESIDENCE.search(field):
            return None, "looks_like_a_home"
    if not re.search(r"\d", address):
        return None, "address_needs_street_number"
    website = data.get("website", "")
    if website:
        website = _text(website, 8, 200)
        if not website or not re.match(r"^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:/[^\s]*)?$", website) or "@" in website:
            return None, "invalid_website"
    phone = data.get("phone", "")
    if phone:
        phone = _text(phone, 7, 20)
        if not phone or not _PHONE.match(phone):
            return None, "invalid_phone"
    lat, lng = data.get("lat"), data.get("lng")
    if isinstance(lat, bool) or isinstance(lng, bool) or not isinstance(lat, (int, float)) or not isinstance(lng, (int, float)):
        return None, "invalid_point"
    if not (math.isfinite(lat) and math.isfinite(lng)):
        return None, "invalid_point"
    if not (IN_BBOX[0] <= lat <= IN_BBOX[1] and IN_BBOX[2] <= lng <= IN_BBOX[3]):
        return None, "point_outside_indiana"
    return {"name": name, "category": cat, "city": city, "address": address, "website": website or "",
            "phone": phone or "", "notes": notes, "lat": round(float(lat), 5), "lng": round(float(lng), 5)}, None


# ---------------- rate limits ----------------
def hit(kind, ip, limit, window):
    """Sliding window. True when allowed (and counted)."""
    now = time.time()
    with lock:
        arr = [t for t in _hits[kind].get(ip, []) if now - t < window]
        if len(arr) >= limit:
            _hits[kind][ip] = arr
            return False, int(window - (now - arr[0])) + 1
        arr.append(now)
        _hits[kind][ip] = arr
        if len(_hits[kind]) > 5000:
            for k in [k for k, v in _hits[kind].items() if not v or now - v[-1] > window]:
                _hits[kind].pop(k, None)
        return True, 0


def count_in_window(kind, ip, window):
    now = time.time()
    with lock:
        return len([t for t in _hits[kind].get(ip, []) if now - t < window])


# ---------------- admin token ----------------
def admin_token():
    try:
        with open(ADMIN_TOKEN_FILE) as f:
            t = f.read().strip()
        if t:
            return t
    except OSError:
        pass
    return os.environ.get("ADMIN_TOKEN", "").strip() or None


def token_ok(header, expected):
    if not expected or not header or not header.startswith("Bearer "):
        return False
    return hmac.compare_digest(header[7:].strip().encode(), expected.encode())


def admin_action(action, sid):
    status = {"approve": "approved", "reject": "rejected"}.get(action)
    with _db_lock:
        con = db()
        try:
            if action == "delete":
                cur = con.execute("DELETE FROM submissions WHERE id=?", (sid,))
            elif status:
                cur = con.execute("UPDATE submissions SET status=? WHERE id=?", (status, sid))
            else:
                return False
            con.commit()
            return cur.rowcount == 1
        finally:
            con.close()


def pending_rows():
    with _db_lock:
        con = db()
        try:
            return [dict(r) for r in con.execute("SELECT * FROM submissions WHERE status='pending' ORDER BY created").fetchall()]
        finally:
            con.close()


# ---------------- tiles ----------------
def tile_bounds(z, x, y):
    n = 2 ** z
    lng_w, lng_e = x / n * 360 - 180, (x + 1) / n * 360 - 180
    lat_n = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    lat_s = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + 1) / n))))
    return lat_s, lat_n, lng_w, lng_e


def tile_allowed(z, x, y):
    if not (TILE_Z_MIN <= z <= TILE_Z_MAX) or not (0 <= x < 2 ** z) or not (0 <= y < 2 ** z):
        return False
    lat_s, lat_n, lng_w, lng_e = tile_bounds(z, x, y)
    return not (lat_n < TILE_BBOX[0] or lat_s > TILE_BBOX[1] or lng_e < TILE_BBOX[2] or lng_w > TILE_BBOX[3])


def _cache_total():
    if _cache_bytes["n"] is None:
        total = 0
        for root, _, files in os.walk(os.path.join(DATA_DIR, "tiles")):
            for f in files:
                try: total += os.path.getsize(os.path.join(root, f))
                except OSError: pass
        _cache_bytes["n"] = total
    return _cache_bytes["n"]


def get_tile(z, x, y):
    """Returns (bytes, None) or (None, reason)."""
    path = os.path.join(DATA_DIR, "tiles", str(z), str(x), f"{y}.png")
    try:
        if time.time() - os.path.getmtime(path) < TILE_TTL_S:
            with open(path, "rb") as f:
                return f.read(), None
    except OSError:
        pass
    now = time.time()
    with lock:
        _upstream_hits[:] = [t for t in _upstream_hits if now - t < 60]
        if len(_upstream_hits) >= 90:       # polite global ceiling toward the OSM servers
            return None, "busy"
        _upstream_hits.append(now)
    if not _upstream_sem.acquire(timeout=4):
        return None, "busy"
    try:
        req = urllib.request.Request(f"{TILE_UPSTREAM}/{z}/{x}/{y}.png", headers={"User-Agent": TILE_UA})
        with urllib.request.urlopen(req, timeout=8) as r:
            body = r.read(200_000)
            if r.status != 200 or "image/png" not in (r.headers.get("Content-Type") or "") or not body.startswith(b"\x89PNG"):
                return None, "upstream"
    except Exception:
        return None, "upstream"
    finally:
        _upstream_sem.release()
    if _cache_total() + len(body) <= TILE_CACHE_BYTES:
        try:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            tmp = f"{path}.{uuid.uuid4().hex}.tmp"
            with open(tmp, "wb") as f:
                f.write(body)
            os.replace(tmp, path)
            with lock:
                _cache_bytes["n"] = (_cache_bytes["n"] or 0) + len(body)
        except OSError:
            pass
    return body, None


# ---------------- HTTP ----------------
TILE_RE = re.compile(r"^/api/map/tiles/(\d{1,2})/(\d{1,6})/(\d{1,6})\.png$")


class H(BaseHTTPRequestHandler):
    server_version = "po-map"; sys_version = ""
    def log_message(self, *a): pass  # no access log (would include paths and IPs)

    def send(self, code, obj=None, raw=None, ctype="application/json; charset=utf-8", extra=None):
        b = raw if raw is not None else json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
        self.send_header("Referrer-Policy", "no-referrer")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        if "Cache-Control" not in (extra or {}):
            self.send_header("Cache-Control", "no-store")
        self.end_headers(); self.wfile.write(b)

    def client_ip(self):
        parts = [p.strip() for p in self.headers.get("X-Forwarded-For", "").split(",") if p.strip()]
        return parts[-1] if parts else self.client_address[0]  # Traefik appends the real peer last

    def do_OPTIONS(self):
        self.send(405, {"status": "error", "reason": "method_not_allowed"})

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        ip = self.client_ip()
        if path in ("/api/map/points.geojson", "/api/map/points"):
            ok, retry = hit("read", ip, 120, 60)
            if not ok:
                return self.send(429, {"status": "error", "reason": "rate_limited"}, extra={"Retry-After": str(retry)})
            return self.send(200, geojson(), ctype="application/geo+json; charset=utf-8",
                             extra={"Cache-Control": "public, max-age=120", "Access-Control-Allow-Origin": "*"})
        if path == "/api/map/health":
            return self.send(200, {"status": "ok", "admin_configured": bool(admin_token()), "seed_points": len(load_seed())})
        m = TILE_RE.match(path)
        if m:
            z, x, y = (int(g) for g in m.groups())
            if not tile_allowed(z, x, y):
                return self.send(404, {"status": "error", "reason": "tile_out_of_range"})
            ok, retry = hit("tile", ip, 400, 60)
            if not ok:
                return self.send(429, {"status": "error", "reason": "rate_limited"}, extra={"Retry-After": str(retry)})
            body, err = get_tile(z, x, y)
            if err:
                return self.send(503, {"status": "unavailable", "reason": err}, extra={"Retry-After": "10"})
            return self.send(200, raw=body, ctype="image/png", extra={"Cache-Control": "public, max-age=86400"})
        if path == "/api/map/admin/pending":
            if not self.admin_gate(ip): return
            return self.send(200, {"status": "ok", "pending": pending_rows()})
        self.send(404, {"status": "error", "reason": "not_found"})

    def admin_gate(self, ip):
        expected = admin_token()
        if not expected:
            self.send(503, {"status": "error", "reason": "admin_not_configured"}); return False
        if count_in_window("authfail", ip, 3600) >= 10:
            self.send(429, {"status": "error", "reason": "too_many_attempts"}); return False
        if not token_ok(self.headers.get("Authorization", ""), expected):
            hit("authfail", ip, 10 ** 6, 3600)
            self.send(401, {"status": "error", "reason": "unauthorized"}); return False
        return True

    def read_json(self):
        origin = self.headers.get("Origin")
        if origin and origin.rstrip("/") not in ALLOWED_ORIGINS:
            self.send(403, {"status": "error", "reason": "bad_origin"}); return None
        if "application/json" not in (self.headers.get("Content-Type") or ""):
            self.send(415, {"status": "error", "reason": "content_type_must_be_json"}); return None
        try: n = int(self.headers.get("Content-Length") or 0)
        except ValueError: n = -1
        if n <= 0:
            self.send(400, {"status": "error", "reason": "empty_body"}); return None
        if n > MAX_BODY:
            self.send(413, {"status": "error", "reason": "too_large"}); return None
        try:
            return json.loads(self.rfile.read(n).decode("utf-8"))
        except Exception:
            self.send(400, {"status": "error", "reason": "bad_json"}); return None

    def do_POST(self):
        path = self.path.split("?", 1)[0].rstrip("/")
        ip = self.client_ip()
        if path == "/api/map/submit":
            return self.submit(ip)
        if path == "/api/map/admin/review":
            if not self.admin_gate(ip): return
            data = self.read_json()
            if data is None: return
            action, sid = (data.get("action"), data.get("id")) if isinstance(data, dict) else (None, None)
            if action not in ("approve", "reject", "delete") or not isinstance(sid, str):
                return self.send(400, {"status": "error", "reason": "bad_request"})
            if not admin_action(action, sid):
                return self.send(404, {"status": "error", "reason": "not_found"})
            return self.send(200, {"status": "ok", "id": sid, "action": action})
        self.send(404, {"status": "error", "reason": "not_found"})

    def submit(self, ip):
        data = self.read_json()
        if data is None: return
        clean, err = validate_submission(data)
        if err == "honeypot":
            # Look successful so bots do not learn anything, but store nothing and use no quota.
            return self.send(202, {"status": "received", "message": "Thanks. An organizer will review it."})
        if err:
            return self.send(400, {"status": "error", "reason": err})
        ok, retry = hit("submit", ip, SUBMIT_PER_HOUR, 3600)
        if not ok:
            return self.send(429, {"status": "error", "reason": "rate_limited", "retry_after_s": retry}, extra={"Retry-After": str(retry)})
        if count_in_window("submit", ip, 86400) > SUBMIT_PER_DAY:
            return self.send(429, {"status": "error", "reason": "daily_limit"})
        with _db_lock:
            con = db()
            try:
                pending = con.execute("SELECT COUNT(*) FROM submissions WHERE status='pending'").fetchone()[0]
                if pending >= MAX_PENDING:
                    return self.send(503, {"status": "error", "reason": "queue_full"})
                dup = con.execute("SELECT 1 FROM submissions WHERE lower(name)=lower(?) AND lower(city)=lower(?) AND status!='rejected'",
                                  (clean["name"], clean["city"])).fetchone()
                if dup or any(p["name"].lower() == clean["name"].lower() and p["city"].lower() == clean["city"].lower() for p in load_seed()):
                    return self.send(409, {"status": "error", "reason": "already_listed"})
                sid = uuid.uuid4().hex[:12]
                con.execute("INSERT INTO submissions (id, created, status, name, category, city, address, website, phone, notes, lat, lng)"
                            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                            (sid, int(time.time()), "pending", clean["name"], clean["category"], clean["city"], clean["address"],
                             clean["website"], clean["phone"], clean["notes"], clean["lat"], clean["lng"]))
                con.commit()
            finally:
                con.close()
        self.send(202, {"status": "received", "id": sid, "message": "Thanks. An organizer will review it before it appears on the map."})


def cli(args):
    cmd = args[0] if args else "list"
    if cmd == "list":
        for r in pending_rows():
            print(f"{r['id']}  {r['name']} | {r['category']} | {r['city']} | {r['address']} | {r['website']} | {r['lat']},{r['lng']}")
        return 0
    if cmd in ("approve", "reject", "delete") and len(args) == 2:
        ok = admin_action(cmd, args[1])
        print("ok" if ok else "not found")
        return 0 if ok else 1
    print(__doc__)
    return 2


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "admin":
        sys.exit(cli(sys.argv[2:]))
    ThreadingHTTPServer.daemon_threads = True
    print("po-map start", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), H).serve_forever()
