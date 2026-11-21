#!/usr/bin/env python3
"""A Claude-like CLI that rejects unknown flags such as --image."""
import argparse, json, os, sys

parser = argparse.ArgumentParser(prog="claude", allow_abbrev=False)
parser.add_argument("-p", action="store_true")
parser.add_argument("--model")
parser.add_argument("--output-format")
parser.add_argument("--input-format")
parser.add_argument("--tools")
parser.add_argument("--disallowedTools")
parser.add_argument("--strict-mcp-config", action="store_true")
parser.add_argument("--mcp-config")
parser.add_argument("--setting-sources")
parser.add_argument("--disable-slash-commands", action="store_true")
parser.add_argument("--no-session-persistence", action="store_true")
parser.add_argument("--permission-mode")
parser.add_argument("--settings")
parser.add_argument("--system-prompt")
parser.add_argument("--json-schema")
args = parser.parse_args()
record = {"argv": sys.argv[1:], "stdin": sys.stdin.read(), "input_format": args.input_format}
log_path = os.environ.get("CLAUDE_STUB_LOG")
if log_path:
    with open(log_path, "w", encoding="utf-8") as fh:
        json.dump(record, fh)
print(json.dumps({"structured_output": {"fields": []}}))
