#!/usr/bin/env python3
"""Download the Claude Code CLI for Linux at a pinned version and check its SHA-256.

Used only at image build time. Usage: fetch_claude.py VERSION ARCH OUT
ARCH is the Docker TARGETARCH (amd64 or arm64)."""
import hashlib, json, sys, urllib.request

BASE = "https://downloads.claude.ai/claude-code-releases"
version, arch, out = sys.argv[1], sys.argv[2], sys.argv[3]
platform = {"amd64": "linux-x64", "arm64": "linux-arm64"}.get(arch)
if not platform:
    sys.exit(f"unsupported architecture: {arch}")
with urllib.request.urlopen(f"{BASE}/{version}/manifest.json", timeout=60) as r:
    entry = json.load(r)["platforms"][platform]
h = hashlib.sha256()
with urllib.request.urlopen(f"{BASE}/{version}/{platform}/claude", timeout=600) as r, open(out, "wb") as f:
    while chunk := r.read(1 << 20):
        h.update(chunk); f.write(chunk)
if h.hexdigest() != entry["checksum"]:
    sys.exit("checksum mismatch for the Claude Code download")
print(f"claude {version} {platform} ok")
