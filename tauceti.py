"""Tau Ceti HIIT: the training log on the PC.

The app is one page (`index.html`) that lives in two places: on the PC, served
by Atrium's hub, and as a private Claude artifact the owner trains from on a
phone. Each place keeps a whole copy of the log. This module is the PC's copy.
The hub runs it: it cleans what it is handed, merges it, writes it down, and
reads from it what Atrium's arch and call bell say. It is written in the
repository tau-ceti-hiit, beside the page it has to agree with; Atrium carries
a copy.

Two copies are only ever MERGED, never one written over the other. The rules
are the page's own (`psClean` and `psMerge` there), ported line for line, and
`tests/test_tauceti.py` runs both over the same logs:

- sessions are a union by id, and a session is never edited once it is saved;
- opened caches are a union;
- a feat keeps the earliest moment it was earned;
- a counter keeps its larger value;
- what is worn comes whole from the side that changed last.

So the order in which copies meet does not matter, meeting twice changes
nothing, and a phone that was away for a month brings everything home.
"""

from __future__ import annotations

import hashlib
import json
import logging
import math
import os
import re
import threading
import time
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

log = logging.getLogger("atrium")

# The week as the page plans it, Monday first (PLAN in the page).
PLAN = ("tabata", "arms", "lower", "chest", "metcon", "back", "core")

BACKUPS_KEPT = 60
MAX_BODY = 4 * 1024 * 1024      # years of sessions; a session is about 200 bytes

_RUN_ID = re.compile(r"[a-z0-9]{4,24}")
_ITEM = re.compile(r"([a-z]{2})\d\d")
_CTR = re.compile(r"[a-z]{1,12}")
_FEAT = re.compile(r"f\d\d")

# A session's numbers and the range each is held to.
_RUN_NUM = (("t", 4e12), ("s", 4e12), ("lv", 5), ("x", 60000), ("b", 60000),
            ("rk", 4), ("cl", 500), ("nw", 500), ("bs", 500), ("pz", 999),
            ("sk", 999), ("ex", 9999), ("d", 86400))


def empty() -> dict:
    return {"v": 1, "runs": {}, "open": {}, "eq": {}, "eqT": 0, "ctr": {}, "fx": {}}


def _num(v: Any, lo: float, hi: float) -> int | float:
    """The page's num(): anything that is not a finite number is the floor."""
    try:
        n = float(v) if not isinstance(v, (int, float)) else v
    except (TypeError, ValueError):
        return lo
    if not math.isfinite(n):
        return lo
    n = max(lo, min(hi, n))
    return int(n) if n == int(n) else n


def _obj(v: Any) -> dict:
    return v if isinstance(v, dict) else {}


def clean(d: Any) -> dict:
    """A log holding only what a log may hold, whatever it was given."""
    o = empty()
    d = _obj(d)
    for k, r in _obj(d.get("runs")).items():
        if not isinstance(r, dict) or not _RUN_ID.fullmatch(k):
            continue
        run = {key: _num(r.get(key, 0), 0, hi) for key, hi in _RUN_NUM}
        run["w"] = r["w"][:16] if isinstance(r.get("w"), str) else ""
        run["c"] = r["c"][:10] if isinstance(r.get("c"), str) else 0
        run["f"] = 1 if r.get("f") else 0
        run["fc"] = 1 if r.get("fc") else 0
        o["runs"][k] = run
    # The page drops an item its catalogue does not hold. The hub has no
    # catalogue, so it holds an item to its shape and lets the page judge.
    for k in _obj(d.get("open")):
        if _ITEM.fullmatch(k):
            o["open"][k] = 1
    for k, v in _obj(d.get("eq")).items():
        m = _ITEM.fullmatch(v) if isinstance(v, str) else None
        if m and m.group(1) == k:
            o["eq"][k] = v
    o["eqT"] = _num(d.get("eqT", 0), 0, 4e12)
    for k, v in _obj(d.get("ctr")).items():
        if _CTR.fullmatch(k):
            o["ctr"][k] = _num(v, 0, 1e9)
    for k, v in _obj(d.get("fx")).items():
        if _FEAT.fullmatch(k):
            o["fx"][k] = _num(v, 1, 4e12)
    return o


def merge(a: dict, b: dict) -> dict:
    """Both logs in one. Takes cleaned logs and changes neither."""
    worn = b if b["eqT"] > a["eqT"] else a
    fx = dict(a["fx"])
    for k, v in b["fx"].items():
        fx[k] = min(fx.get(k, v), v)
    ctr = dict(a["ctr"])
    for k, v in b["ctr"].items():
        ctr[k] = max(ctr.get(k, 0), v)
    return {"v": 1, "runs": {**b["runs"], **a["runs"]},
            "open": {**a["open"], **b["open"]},
            "eq": dict(worn["eq"]), "eqT": max(a["eqT"], b["eqT"]),
            "ctr": ctr, "fx": fx}


def canon(v: Any) -> str:
    """One spelling per log, to compare two by."""
    return json.dumps(v, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


# --------------------------------------------------------------------------
# The copy on this disk
# --------------------------------------------------------------------------

class Book:
    """The log on disk: `state/tauceti/state.json`, and a copy of each day's
    first state beside it. Every write merges into what is there, goes
    through a temporary file, and is flushed before it takes the name, so a
    power cut leaves the old log or the new one and never half of either."""

    def __init__(self, folder: Path):
        self.folder = folder
        self.path = folder / "state.json"
        self._lock = threading.Lock()
        self._state: dict | None = None

    def read(self) -> dict:
        with self._lock:
            return self._load()

    def merge_in(self, incoming: Any) -> tuple[dict, bool]:
        """Merge a copy into the book. Returns the book, and whether the
        copy brought anything the book did not have."""
        with self._lock:
            have = self._load()
            now = merge(have, clean(incoming))
            if canon(now) == canon(have):
                return have, False
            self._write(now)
            self._state = now
            return now, True

    def _load(self) -> dict:
        if self._state is None:
            self._state = self._recover()
        return self._state

    def _recover(self) -> dict:
        try:
            raw = self.path.read_text(encoding="utf-8")
        except FileNotFoundError:
            return self._newest_backup() if self._backups() else empty()
        # Any other OSError is raised: an unreadable book is not an empty one,
        # and a caller that took it for empty would write over it.
        try:
            return clean(json.loads(raw))
        except ValueError:
            aside = self.folder / f"state.broken-{int(time.time())}.json"
            os.replace(self.path, aside)
            log.error("tauceti: the log did not parse; it is kept as %s "
                      "and the newest backup is read", aside.name)
            return self._newest_backup()

    def _backups(self) -> list[Path]:
        return sorted((self.folder / "backup").glob("????-??-??.json"))

    def _newest_backup(self) -> dict:
        for p in reversed(self._backups()):
            try:
                return clean(json.loads(p.read_text(encoding="utf-8")))
            except (OSError, ValueError):
                continue
        return empty()

    def _write(self, state: dict) -> None:
        backup = self.folder / "backup"
        backup.mkdir(parents=True, exist_ok=True)
        today = backup / f"{date.today().isoformat()}.json"
        if self.path.exists() and not today.exists():
            self._put(today, self._state or empty())
            for old in self._backups()[:-BACKUPS_KEPT]:
                old.unlink(missing_ok=True)
        self._put(self.path, state)

    @staticmethod
    def _put(path: Path, state: dict) -> None:
        tmp = path.with_suffix(".tmp")
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(state, fh, ensure_ascii=False, separators=(",", ":"))
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp, path)


# --------------------------------------------------------------------------
# The other copy: the Claude artifact on the owner's phone
# --------------------------------------------------------------------------

class Phone:
    """When the phone's copy was last met, and what it was left holding.

    The hub cannot reach the artifact itself: it is private to the owner's
    Claude account, and no key to that account belongs in here. The owner
    carries the log across with the app's Sync button (the page says how),
    and the page reports here once both copies have been merged."""

    def __init__(self, folder: Path):
        self.path = folder / "phone.json"
        # One line, the artifact's address. It is the owner's own, so it is
        # kept with the log and not in the repository; without it, no button.
        self.address = folder / "phone-link.txt"

    def met(self, mark: str, at: int) -> None:
        """The phone held the log with this seal as of `at` (epoch ms)."""
        tmp = self.path.with_suffix(".tmp")
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp.write_text(json.dumps({"at": at, "seal": mark}), encoding="utf-8")
        os.replace(tmp, self.path)

    def link(self) -> str | None:
        try:
            url = self.address.read_text(encoding="utf-8").strip()
        except (OSError, ValueError):
            return None
        return url if re.fullmatch(r"https://claude\.ai/[\w/-]+", url) else None

    def status(self, state: dict) -> dict:
        """`pending`: this PC holds something the phone was not left with."""
        try:
            d = json.loads(self.path.read_text(encoding="utf-8"))
            at, last = int(d["at"]), d["seal"]
        except (OSError, ValueError, KeyError, TypeError):
            at, last = None, None
        return {"at": at, "pending": last != seal(state), "link": self.link()}


SEAL = re.compile(r"[0-9a-f]{64}")


def seal(state: dict) -> str:
    """The page's `seal`: one mark for one log, whoever works it out."""
    return hashlib.sha256(canon(state).encode("utf-8")).hexdigest()


# --------------------------------------------------------------------------
# What the arch and the bell say
# --------------------------------------------------------------------------

def counts(run: dict) -> bool:
    """A session the page counts toward the day: finished, or half cleared."""
    return bool(run["f"] or (run["nw"] and run["cl"] / run["nw"] >= .5))


def _day(ms: float) -> date:
    return datetime.fromtimestamp(ms / 1000).date()


def tier(xp: float) -> int:
    """The page's hundred tiers: tier n costs 450 + 22n."""
    t = 0
    while t < 100 and xp >= 450 + 22 * (t + 1):
        t += 1
        xp -= 450 + 22 * t
    return t


def streak(state: dict, today: date) -> int:
    """Days in a row up to today, or up to yesterday while today is open."""
    days = {_day(r["t"]) for r in state["runs"].values() if counts(r)}
    d = today if today in days else today - timedelta(days=1)
    n = 0
    while d in days:
        n += 1
        d -= timedelta(days=1)
    return n


def usual_minute(state: dict) -> int | None:
    """The minute of the day training usually starts: the middle one of the
    last fourteen sessions, or None before there are three to go by."""
    runs = sorted((r for r in state["runs"].values() if counts(r)),
                  key=lambda r: r["t"])[-14:]
    if len(runs) < 3:
        return None
    at = sorted(d.hour * 60 + d.minute for d in
                (datetime.fromtimestamp((r["s"] or r["t"]) / 1000) for r in runs))
    return at[(len(at) - 1) // 2]


def reading(state: dict, now: datetime | None = None) -> dict:
    """The figures the hall letters. `call` is what the bell is rung for:
    0 once today's session is in, 1 while it is not, and 2 from the hour the
    owner usually trains, so the bell rings once more when it is time."""
    now = now or datetime.now()
    today = now.date()
    done = [r for r in state["runs"].values()
            if counts(r) and _day(r["t"]) == today]
    usual = usual_minute(state)
    call = 0 if done else 2 if usual is not None \
        and now.hour * 60 + now.minute >= usual else 1
    return {"plan": PLAN[today.weekday()], "call": call,
            "done": max(done, key=lambda r: r["t"])["w"] if done else "",
            "streak": streak(state, today),
            "tier": tier(sum(r["x"] for r in state["runs"].values()))}
