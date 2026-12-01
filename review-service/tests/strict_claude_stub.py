#!/usr/bin/env python3
"""A Claude-like CLI that rejects unknown flags and enforces real flag-combination rules.

Matches Claude Code 2.1.311:
  --input-format=stream-json requires output-format=stream-json
  When using --print, --output-format=stream-json requires --verbose
"""
import argparse, json, os, sys

parser = argparse.ArgumentParser(prog="claude", allow_abbrev=False)
parser.add_argument("-p", action="store_true")
parser.add_argument("--verbose", action="store_true")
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

if args.input_format == "stream-json" and args.output_format != "stream-json":
    sys.stderr.write("Error: --input-format=stream-json requires output-format=stream-json.\n")
    sys.exit(1)
if args.p and args.output_format == "stream-json" and not args.verbose:
    sys.stderr.write("Error: When using --print, --output-format=stream-json requires --verbose\n")
    sys.exit(1)

record = {
    "argv": sys.argv[1:],
    "stdin": sys.stdin.read(),
    "input_format": args.input_format,
    "output_format": args.output_format,
    "verbose": args.verbose,
}
log_path = os.environ.get("CLAUDE_STUB_LOG")
if log_path:
    with open(log_path, "w", encoding="utf-8") as fh:
        json.dump(record, fh)
if args.output_format == "stream-json":
    print(json.dumps({
        "type": "result",
        "subtype": "success",
        "is_error": False,
        "structured_output": {"fields": []},
        "result": "{}",
    }))
else:
    properties = json.loads(args.json_schema or "{}").get("properties", {})
    output = {"suggestions": []} if "suggestions" in properties else {"fields": []}
    print(json.dumps({"structured_output": output}))
