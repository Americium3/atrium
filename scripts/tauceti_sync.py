"""Carry the training log of Tau Ceti HIIT between this PC and the phone.

The two copies: the hub's log on this PC (http://127.0.0.1:8769, tauceti.py)
and the document `pass/state` in the database of the owner's private Claude
artifact, which the phone uses. Only the owner's Claude account can open the
second, and no key to it is kept on this side, so a scheduled task in the
Claude desktop app does the two calls that need the account and this script
does everything else. The log is handed over as files from end to end: the
model running the task never copies out a number.

The task, step by step (README, "Tau Ceti HIIT"):

1. db_get of `pass/state` with as_file, which leaves the document in a file
   among the tool results Claude keeps for this session.
2. python scripts/tauceti_sync.py
   finds that file, merges it into the hub's log and prints one line of JSON:
     {"do": "nothing", ...}   both copies were already the same; finished
     {"do": "write", "file_path": ..., "ifVersion": n}
                              the phone's copy lacks something; go to 3
3. db_write_files: op set, path pass/state, that file_path and ifVersion.
   Refused for its version means the phone wrote in between: start at 1.
4. python scripts/tauceti_sync.py --written
   records that both copies are now the same.

Neither command names a file. Claude asks its owner before it runs a command,
and "always allow" covers that command as it was written; with the file's name
in it, new every run, an unattended run would stop to ask each time. Either
takes a file after it for use by hand. The task's folder is `state/tauceti`:
Claude keeps the results under a name made from that folder, and it will not
save them for a folder whose record there is a link, as the ones above it are
on the owner's PC.

Both copies are merged, never replaced: what the phone is handed is the union
of its own log and this PC's, and `ifVersion` stops the write if the phone has
moved on since it was read.
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import tauceti  # noqa: E402

HUB = f"http://127.0.0.1:{os.environ.get('ATRIUM_PORT') or 8769}"
OUT = ROOT / "state" / "tauceti" / "for-phone.json"
# Older than this and it is some earlier run's file, not the one just read.
FRESH_S = 10 * 60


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


def latest() -> Path:
    """The document db_get has just saved: the newest fresh file that holds
    the log, among the results Claude keeps for sessions in OUT's folder, or
    in the one this runs from (the same, unless a link leads there)."""
    home = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude")
    fresh = []
    for folder in {str(OUT.parent), os.getcwd()}:
        kept = home / "projects" / re.sub(r"[^A-Za-z0-9]", "-", folder)
        for path in kept.glob("*/tool-results/*.txt"):
            try:
                at = path.stat().st_mtime
            except OSError:
                continue
            if time.time() - at < FRESH_S:
                fresh.append((at, path))
    for _, path in sorted(fresh, reverse=True):
        try:
            document(path)
        except Stop:
            continue
        return path
    raise Stop(f"db_get has saved no training log in the last {FRESH_S // 60} minutes for {OUT.parent}")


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
        if args[:1] == ["--written"] and len(args) <= 2:
            out = written(Path(args[1]) if len(args) == 2 else OUT)
        elif not args or (len(args) == 1 and not args[0].startswith("-")):
            out = carry(Path(args[0]) if args else latest())
        else:
            raise Stop("usage: tauceti_sync.py [FILE] | --written [FILE]")
    except Stop as exc:
        print(json.dumps({"do": "stop", "why": str(exc)}, ensure_ascii=False))
        return 1
    print(json.dumps(out, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
