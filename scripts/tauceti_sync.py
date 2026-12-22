"""Carry the training log of Tau Ceti HIIT between this PC and the phone.

The two copies: the hub's log on this PC (http://127.0.0.1:8769, tauceti.py)
and the document `pass/state` in the database of the owner's private Claude
artifact, which the phone uses. Only the owner's Claude account can open the
second, and no key to it is kept on this side, so a scheduled task in the
Claude desktop app does the two calls that need the account and this script
does everything else. The log is handed over as files from end to end: the
model running the task never copies out a number.

The task, step by step (README, "Tau Ceti HIIT"):

1. db_get of `pass/state` with as_file, which leaves the document in a file.
2. python scripts/tauceti_sync.py <that file>
   merges it into the hub's log and prints one line of JSON:
     {"do": "nothing", ...}   both copies were already the same; finished
     {"do": "write", "file_path": ..., "ifVersion": n}
                              the phone's copy lacks something; go to 3
3. db_write_files: op set, path pass/state, that file_path and ifVersion.
   Refused for its version means the phone wrote in between: start at 1.
4. python scripts/tauceti_sync.py --written <the same file_path>
   records that both copies are now the same.

Both copies are merged, never replaced: what the phone is handed is the union
of its own log and this PC's, and `ifVersion` stops the write if the phone has
moved on since it was read.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import tauceti  # noqa: E402

HUB = f"http://127.0.0.1:{os.environ.get('ATRIUM_PORT') or 8769}"
OUT = ROOT / "state" / "tauceti" / "for-phone.json"


class Stop(Exception):
    """Something that ends the run, said in one line."""


def send(path: str, log: dict) -> dict:
    req = urllib.request.Request(HUB + path, json.dumps(log).encode("utf-8"),
                                 {"content-type": "application/json"})
    # The hub is on this machine: a proxy set for the user is never asked.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(req, timeout=15) as resp:
            return json.loads(resp.read())
    except (urllib.error.URLError, OSError, ValueError) as exc:
        raise Stop(f"Atrium did not take the log ({exc}). Is the hub running?") from None


def document(path: Path) -> tuple[dict, int]:
    """The phone's log and its version, from the file db_get left: one JSON
    object a line, the document under `data`."""
    try:
        lines = [ln for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip()]
        rows = [json.loads(ln) for ln in lines]
        log, version = rows[0]["data"], int(rows[0]["version"])
    except (OSError, ValueError, LookupError, TypeError) as exc:
        raise Stop(f"{path} is not a document db_get saved ({type(exc).__name__})") from None
    if len(rows) != 1 or not isinstance(log, dict) or not isinstance(log.get("runs"), dict):
        raise Stop(f"{path} does not hold the training log")
    return log, version


def carry(path: Path) -> dict:
    log, version = document(path)
    both = send("/api/tauceti/state", log)["state"]
    runs = {"sessions": len(both["runs"]), "were_on_phone": len(log["runs"])}
    if tauceti.canon(tauceti.clean(log)) == tauceti.canon(both):
        send("/api/tauceti/phone", both)
        return {"do": "nothing", **runs}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(both, ensure_ascii=False), encoding="utf-8")
    return {"do": "write", "file_path": str(OUT), "ifVersion": version, **runs}


def written(path: Path) -> dict:
    try:
        log = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise Stop(f"{path} cannot be read ({type(exc).__name__})") from None
    phone = send("/api/tauceti/phone", log)["phone"]
    return {"do": "nothing", "pending": phone["pending"]}


def main(args: list[str]) -> int:
    try:
        if len(args) == 2 and args[0] == "--written":
            out = written(Path(args[1]))
        elif len(args) == 1 and not args[0].startswith("-"):
            out = carry(Path(args[0]))
        else:
            raise Stop("usage: tauceti_sync.py FILE | --written FILE")
    except Stop as exc:
        print(json.dumps({"do": "stop", "why": str(exc)}, ensure_ascii=False))
        return 1
    print(json.dumps(out, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
