"""Atrium — master entry hub for local web UIs.

Serves the Atrium frontend on http://127.0.0.1:8769 and aggregates status +
news dispatches from the registered services. Read-only by design: the hub
only ever issues idempotent GETs against the services and never mutates
their state (notably: never POST /api/notifications/read on Autopilot —
it would consume the user's panel banners — and never POST anything on
Ground Station or Outreach).

One service has no server of its own: Tau Ceti HIIT is a page the hub serves
at /tauceti/ and whose training log the hub keeps (tauceti.py). That log is
the only thing in this process with a write route.

Time contract: every dispatch `ts` is epoch **milliseconds**.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import mimetypes
import os
import re
import subprocess
import time
from contextlib import asynccontextmanager, suppress
from datetime import datetime
from logging.handlers import RotatingFileHandler
from pathlib import Path

import httpx

import almanac
import tauceti

try:                                    # host instrumentation is optional
    import psutil
except ImportError:                     # pragma: no cover - environment dependent
    psutil = None
import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import (HTMLResponse, JSONResponse, PlainTextResponse,
                               RedirectResponse)
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

ROOT = Path(__file__).resolve().parent
STATE_DIR = ROOT / "state"
STATIC_DIR = ROOT / "static"

# StaticFiles guesses types from the platform table, and Python 3.11 on this
# Windows box has no entry for these, so the faces and the texture tiles went
# out as text/plain.
mimetypes.add_type("font/ttf", ".ttf")
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("image/webp", ".webp")

HOST = "127.0.0.1"
DEFAULT_PORT = 8769
# 8769 is the hall's address and is engraved on the maker's plate. The
# override exists so a SECOND instance can be stood up beside the live one
# for UI verification without taking the reader's hub down to do it. A
# malformed value falls back rather than raising: an unparseable env var
# must not be able to stop the hall from opening.
def _port() -> int:
    for name in ("ATRIUM_PORT", "PORT"):
        raw = os.environ.get(name)
        if raw:
            try:
                return int(raw)
            except ValueError:
                # `log` is bound further down; this runs at import time.
                logging.getLogger("atrium").warning(
                    "ignoring %s=%r, not a port number", name, raw)
    return DEFAULT_PORT


PORT = _port()

# --------------------------------------------------------------------------
# Logging
# --------------------------------------------------------------------------
# The hall polls a dozen downstream endpoints once a minute forever, and httpx
# narrates every one of them at INFO. Left alone those lines ARE hub.log, and
# the file only ever grows (49 MB before anyone looked at it).
#
# Rotation is set up here rather than in the launcher so it holds however the
# process is started — and the launcher must no longer redirect into hub.log
# itself: a second writer keeps an open handle on the file, and Windows then
# refuses the rename that rotation needs.
LOG_MAX_BYTES = 5 * 1024 * 1024
LOG_BACKUPS = 5
# A verification instance on an override port gets its own file. Two processes
# rotating one log is the same open-handle problem as above, and the side that
# loses the race cannot rotate at all.
LOG_FILE = ROOT / ("hub.log" if PORT == DEFAULT_PORT else f"hub-{PORT}.log")


def _setup_logging() -> None:
    root = logging.getLogger()
    if any(isinstance(h, RotatingFileHandler) for h in root.handlers):
        return                      # already configured; don't stack handlers
    handler = RotatingFileHandler(LOG_FILE, maxBytes=LOG_MAX_BYTES,
                                  backupCount=LOG_BACKUPS, encoding="utf-8")
    handler.setFormatter(
        logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
    root.addHandler(handler)
    root.setLevel(logging.INFO)
    # A successful poll is noise sixty times an hour. A failed one is not
    # dropped with it: the gate that made the call reports the outage itself
    # (see _report_lamps), once per outage instead of once per minute.
    logging.getLogger("httpx").setLevel(logging.WARNING)


_setup_logging()

FAST_TICK_S = 60
SLOW_EVERY = 5          # slow tick every N fast ticks (5 min)
HTTP_TIMEOUT_S = 2.0
# The connect phase gets longer than the rest. Windows reports a refused
# connection to a closed local port only after about 2 s of SYN retries, so a
# 2 s budget turned every "nothing is listening" into a ConnectTimeout that
# could not be told apart from a service that was merely slow. With room to
# finish, a closed port comes back as ConnectError, which is what DARK means.
CONNECT_TIMEOUT_S = 5.0
FEED_WINDOW_MS = 7 * 24 * 3600 * 1000
EPISODE_WINDOW_MS = 48 * 3600 * 1000
FEED_CAP = 60
DAEMON_STALE_S = 15 * 60
# How long /api/status, /api/feed and /api/stats hold a request while the
# first round of adapter ticks is still out. Well under the page's own 12 s
# fetch timeout, and past a round in which every source times out once.
WARM_WAIT_S = 8.0

AUTOPILOT_URL = "http://127.0.0.1:8767"
GS_URL = "http://127.0.0.1:8768"
GS_HEADERS = {"X-PMH": "1"}          # required by every Ground Station route
OUTREACH_URL = "http://127.0.0.1:8802"
PRESSROOM_URL = "http://127.0.0.1:8765"
ARSENAL_URL = "http://127.0.0.1:8770"
BOURSE_URL = "http://127.0.0.1:8771"
# Served by this process, so it follows an override port with the hub.
TAUCETI_URL = f"http://{HOST}:{PORT}/tauceti/"

GS_DATA_DIR = Path(r"X:\A-Code\Github\pdx-mod-hub\data")
AP_DATA_DIR = Path(r"X:\A-Code\Github\anime-rss-auto")
OUTREACH_DIR = Path(r"X:\A-Code\Github\linkedin-networking")

# Privacy hard rule: outreach dispatches/stats may only ever carry aggregate
# count keys. Names, draft text and per-person URLs never leave this process.
OUTREACH_PARAM_ALLOW = {"n", "target", "done", "total", "ready", "invited"}

# The hall calls Autopilot by its name, Anime Autopilot (the owner,
# 2026-12-26), and says no more than the name does: no title, group, episode
# or season leaves this process, and the page's own words for it stay neutral
# in both languages (tests hold both).

log = logging.getLogger("atrium")

# --------------------------------------------------------------------------
# Service registry — a new web UI is one entry here (adapter + custom sigil
# are optional: without an adapter the gate is lamp-only, no dispatches).
# `bell` hangs a call bell for it in the hall, and `short` is the name on the
# bell's plate. The owner keeps four (2026-12-22): Ground Station, Arsenal
# and Outreach have none.
#
# `order` is where the arch stands in its wing, left to right. The place in
# this list is when the service joined: a gate's glass, fanlight and crest are
# drawn from it (`joined` in /api/services), so an arch keeps its own when
# the order changes. Add a new service at the end.
# --------------------------------------------------------------------------

SERVICES = [
    {
        "id": "autopilot",
        "name": "ANIME AUTOPILOT",
        "short": "ANIME AUTOPILOT",
        "wing": "salon",
        "url": AUTOPILOT_URL + "/",
        "addr": "127.0.0.1:8767",
        "sigil": "autopilot",
        "desc_key": "autopilot",
        # Not its own launcher: the concierge starts whatever is not
        # answering, both of its processes included.
        "launch_hint": "schtasks /run /tn AtriumConcierge",
        "bell": True,
        "order": 3,
    },
    {
        "id": "groundstation",
        "name": "GROUND STATION",
        "short": "GROUND STATION",
        "wing": "salon",
        "url": GS_URL + "/#/updates",
        "addr": "127.0.0.1:8768",
        "sigil": "groundstation",
        "desc_key": "groundstation",
        "launch_hint": r"X:\A-Code\Github\pdx-mod-hub\scripts\run_hub_hidden.vbs",
        "order": 1,
    },
    {
        "id": "outreach",
        "name": "OUTREACH DESK",
        "short": "OUTREACH",
        "wing": "bureau",
        "url": OUTREACH_URL + "/index.html",
        "addr": "127.0.0.1:8802",
        "sigil": "outreach",
        "desc_key": "outreach",
        "launch_hint": r"X:\A-Code\Github\linkedin-networking\run_server_hidden.vbs",
        "order": 5,
    },
    {
        "id": "pressroom",
        "name": "THE PRESS ROOM",
        "short": "PRESS ROOM",
        "wing": "bureau",
        "url": PRESSROOM_URL + "/",
        "addr": "127.0.0.1:8765",
        "sigil": "pressroom",
        "desc_key": "pressroom",
        "launch_hint": r"X:\A-Code\Github\yorha-news\scripts\run_server_hidden.vbs",
        "bell": True,
        "order": 6,
    },
    {
        "id": "arsenal",
        "name": "ARSENAL",
        "short": "ARSENAL",
        "wing": "salon",
        "url": ARSENAL_URL + "/",
        "addr": "127.0.0.1:8770",
        "sigil": "arsenal",
        "desc_key": "arsenal",
        "launch_hint": r"X:\A-Code\Github\arsenal\run_server_hidden.vbs",
        "order": 2,
    },
    {
        "id": "bourse",
        "name": "BOURSE",
        "short": "BOURSE",
        "wing": "bureau",
        "url": BOURSE_URL + "/",
        "addr": "127.0.0.1:8771",
        "sigil": "bourse",
        "desc_key": "bourse",
        "launch_hint": r"X:\A-Code\Github\bourse\run_server_hidden.vbs",
        "bell": True,
        "order": 7,
    },
    {
        "id": "tauceti",
        "name": "TAU CETI HIIT",
        "short": "TAU CETI",
        "wing": "salon",
        "url": TAUCETI_URL,
        "addr": f"{HOST}:{PORT}/tauceti",
        "sigil": "tauceti",
        "desc_key": "tauceti",
        "launch_hint": r"X:\A-Code\Github\atrium\run_hub_hidden.vbs",
        "bell": True,
        "order": 4,
    },
]

# --------------------------------------------------------------------------
# Utilities
# --------------------------------------------------------------------------

def now_ms() -> int:
    return int(time.time() * 1000)


def naive_iso_to_ms(s: str) -> int | None:
    """Autopilot's detected_at is naive local ISO ('2026-07-04T12:33:11').

    fromisoformat().timestamp() interprets naive datetimes as machine-local,
    which is exactly right here. Never route this through utcnow().
    """
    try:
        return int(datetime.fromisoformat(s).timestamp() * 1000)
    except (ValueError, TypeError):
        return None


def local_dt_to_ms(s: str, fmt: str = "%Y-%m-%d %H:%M:%S") -> int | None:
    try:
        return int(datetime.strptime(s, fmt).timestamp() * 1000)
    except (ValueError, TypeError):
        return None


def local_date() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def ms_to_local_date(ms: int) -> str:
    return datetime.fromtimestamp(ms / 1000).strftime("%Y-%m-%d")


def strip_html(html: str, limit: int = 140) -> str:
    text = re.sub(r"<[^>]+>", " ", html or "")
    text = re.sub(r"\s+", " ", text).strip()
    return text[: limit - 1] + "…" if len(text) > limit else text


_last_good_files: dict[str, object] = {}


def read_json_safe(path: Path):
    """Cross-process file read: services rewrite these files non-atomically,
    and Windows can also raise sharing violations mid-write. On any failure
    reuse the last good payload for that path. Reserved for the small fixed
    set of state files — unbounded key families must use read_json_optional
    or the last-good cache grows forever."""
    key = str(path)
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
        _last_good_files[key] = payload
        return payload
    except (OSError, json.JSONDecodeError, ValueError):
        return _last_good_files.get(key)


def read_json_optional(path: Path):
    """Best-effort read with no retention — for optional per-item files
    (e.g. changelogs) where a miss is fine and caching would leak."""
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def atomic_write_json(path: Path, payload) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


def clean_outreach_params(params: dict) -> dict:
    return {k: v for k, v in params.items() if k in OUTREACH_PARAM_ALLOW}


# --------------------------------------------------------------------------
# Pure adapter transforms (unit-testable — no I/O)
# --------------------------------------------------------------------------

def anime_notifications_to_dispatches(items: list, now: int) -> dict:
    """Premiere items carry NO 'kind' key; completed carry kind='completed'.
    Any other kind value is unknown — drop and log, never default it into
    the premiere branch."""
    out: dict[str, dict] = {}
    for n in items or []:
        if n.get("read"):
            continue
        ts = naive_iso_to_ms(n.get("detected_at", ""))
        if ts is None or now - ts > FEED_WINDOW_MS:
            continue
        did = f"anime:notif:{n.get('bgm_id')}:{n.get('detected_at')}"
        kind = n.get("kind")
        if kind == "completed":
            out[did] = _dispatch(did, "autopilot", "salon", "anime.completed",
                                 {}, ts)
        elif kind is None:
            out[did] = _dispatch(did, "autopilot", "salon", "anime.premiere",
                                 {"promoted": bool(n.get("promoted"))}, ts)
        else:
            log.info("autopilot: unknown notification kind %r dropped", kind)
    return out


def anime_unresolved_to_dispatches(items: list) -> dict:
    out: dict[str, dict] = {}
    for u in items or []:
        ts = naive_iso_to_ms(u.get("detected_at", ""))
        if ts is None:
            continue
        did = f"anime:unresolved:{u.get('bgm_id')}"
        out[did] = _dispatch(did, "autopilot", "salon", "anime.unresolved",
                             {}, ts)
    return out


def anime_grace_to_dispatches(overview: dict) -> dict:
    """grace.expires = first_seen + grace_hours*3600, so first_seen is
    recoverable — a deterministic ts that survives hub restarts."""
    out: dict[str, dict] = {}
    grace_h = float(overview.get("grace_hours") or 0)
    for s in overview.get("shows") or []:
        if s.get("status") != "grace" or not s.get("grace"):
            continue
        expires = float(s["grace"].get("expires") or 0)
        ts = int((expires - grace_h * 3600) * 1000)
        did = f"anime:grace:{s.get('bgm_id')}"
        out[did] = _dispatch(did, "autopilot", "salon", "anime.grace",
                             {}, ts)
    return out


def anime_health_to_dispatches(overview: dict, now: int) -> dict:
    """The daemon's own pulse, raised from a hover title to a Ledger line.

    Autopilot is two processes: the panel on :8767, and the watch daemon that
    mirrors episodes into the library and appends the ledger this hub reads.
    Only the panel answers this API, so a dead daemon leaves the gate looking
    perfectly open. That is how it stayed dead from 2026-09-04 to 09-06 —
    `last_sync` went stale within the quarter hour and was correctly flagged,
    but the flag's only outlet was the status lamp's tooltip, which nobody
    hovers over a gate that is lit green.

    Two deliberate departures from every other transform in this file:

    - `ts` is *now*, not when the trouble began. These are conditions still
      true, not events that happened. Stamped at onset, the line would sink
      down the Ledger exactly as far as the outage is long — the longer the
      silence, the better hidden the warning, which is backwards. Refreshed
      each slow tick it stays at the top for as long as it is true, and is
      gone the moment the group is rebuilt without it.
    - the id carries the stalled-since stamp, so one outage is one line the
      reader can strike. A second outage after a recovery earns a new id and
      speaks up again rather than arriving pre-read.
    """
    out: dict[str, dict] = {}
    sync_ms = local_dt_to_ms(overview.get("last_sync") or "")
    if sync_ms and now - sync_ms > DAEMON_STALE_S * 1000:
        did = f"autopilot:stalled:{sync_ms}"
        out[did] = _dispatch(did, "autopilot", "salon", "autopilot.stalled",
                             {"since": (overview.get("last_sync") or "")[:16],
                              "hours": (now - sync_ms) // 3_600_000}, now)
    elif overview.get("qb_ok") is False:
        did = "autopilot:qb-down"
        out[did] = _dispatch(did, "autopilot", "salon", "autopilot.qb_down",
                             {}, now)
    return out


WEEK_S = 7 * 24 * 3600


def anime_airing_today(shows: list, now: datetime) -> int:
    """How many watched shows have a broadcast on the reader's calendar day.

    `airing_at` is episode 1's slot, not the next one, so comparing it with
    today only ever caught a premiere, and the gate read "9 WATCHING" on a
    Thursday with four Thursday shows. The slot repeats weekly, and Autopilot
    walks it forward a week at a time (projectSlot in its panel), but only
    for a show it still calls `airing`: walking a finished show's old slot
    would invent a broadcast. A premiere still ahead counts on its own day.
    """
    today = now.date()
    midnight = datetime(today.year, today.month, today.day).timestamp()
    n = 0
    for s in shows or []:
        at = s.get("airing_at")
        if isinstance(at, bool) or not isinstance(at, (int, float)) or at <= 0:
            continue
        if at < midnight:
            if not s.get("airing"):
                continue
            # The first broadcast at or after local midnight. Whole weeks on
            # the epoch keep the Tokyo slot fixed through a local DST change.
            at += -(-(midnight - at) // WEEK_S) * WEEK_S
        if datetime.fromtimestamp(at).date() == today:
            n += 1
    return n


def anime_waiting(progress: dict, last: dict[str, bool]) -> dict[str, bool]:
    """Per show, whether an episode is on disk that the owner has not watched.

    The number on the bell is how many of these are true: shows, not episodes,
    and nothing else (the owner, 2026-12-22). `ready` is Autopilot's own count
    of finished downloads its viewer has not marked. A show Autopilot has not
    read yet (`cold`, for the minute after it starts) says 0 without knowing,
    so it keeps what was last known of it, or is left out.
    """
    out: dict[str, bool] = {}
    for sid, p in (progress.get("shows") or {}).items():
        if not p.get("cold"):
            out[sid] = (p.get("ready") or 0) > 0
        elif sid in last:
            out[sid] = last[sid]
    return out


AP_EVENT_KINDS = {
    "episode.landed": "anime.landed",
    "show.subscribed": "anime.subscribed",
    "show.imported": "anime.imported",
}


def anime_events_to_dispatches(events: list) -> dict:
    """Autopilot's append-only automation ledger (events.json).

    This replaced a qBittorrent snoop that inferred episodes from torrent
    names: the ledger is written when the file is hardlinked into the library,
    so it means "landed" rather than "queued", it survives the torrent being
    deleted by the dedupe pass, and it is durable across an Atrium restart.

    Autopilot stamps events in epoch SECONDS; dispatches are milliseconds.
    """
    out: dict[str, dict] = {}
    for ev in events or []:
        raw = ev.get("kind")
        kind = AP_EVENT_KINDS.get(raw)
        if kind is None:
            log.info("autopilot: unknown event kind %r dropped", raw)
            continue
        did = f"ap:{ev.get('seq')}"
        out[did] = _dispatch(did, "autopilot", "salon", kind, {},
                             int(ev.get("ts") or 0) * 1000)
    return out


GS_EVENT_KINDS = {
    "updated": "mods.updated",
    "removed": "mods.removed",
    "banned": "mods.banned",
}

# Kinds Ground Station raises that the hall deliberately stays quiet about.
# Spelled out rather than merely left out of the table above, so that a
# genuinely new kind from a future Ground Station still trips the "unknown"
# log line instead of disappearing into the same silent branch.
GS_MUTED_KINDS = {
    # Raised once Steam has finished writing an update to disk. That is the
    # second half of a story "updated" already told, and unlike "updated" it
    # is not gated on the mod's cared flag — every tracked mod can raise it,
    # so it drowns the Ledger. Ground Station's own panel still lists it.
    "downloaded",
}


def gs_events_to_dispatches(events: list, games: dict,
                            changelog_for=None) -> dict:
    out: dict[str, dict] = {}
    for ev in events or []:
        etype = ev.get("type")
        if etype in GS_MUTED_KINDS:
            continue
        kind = GS_EVENT_KINDS.get(etype)
        if kind is None:
            log.info("groundstation: unknown event kind %r dropped", etype)
            continue
        ts = int(ev.get("detectedAt") or ev.get("ts") or 0) * 1000
        params = {
            "title": ev.get("title") or f"#{ev.get('modId')}",
            "game": games.get(str(ev.get("appId")), ""),
            "appId": ev.get("appId"),   # kept so the game name can be backfilled
        }
        if kind == "mods.updated" and changelog_for:
            snippet = changelog_for(ev.get("modId"), ev.get("ts"))
            if snippet:
                params["note"] = snippet
        did = f"gs:{ev.get('seq')}"
        out[did] = _dispatch(
            did, "groundstation", "salon", kind, params, ts,
            url=f"{GS_URL}/#/updates?mod={ev.get('modId')}")
    return out


def outreach_progress_to_dispatches(progress: dict, today: str,
                                    fallback_ts: int) -> dict:
    """Aggregate counts only — enforced through clean_outreach_params."""
    out: dict[str, dict] = {}
    if not progress:
        return out
    total = int(progress.get("total") or 0)
    done = int(progress.get("done") or 0)
    if progress.get("running"):
        out["outreach:progress"] = _dispatch(
            "outreach:progress", "outreach", "bureau", "outreach.progress",
            clean_outreach_params({"done": done, "total": total}), now_ms())

    # `done` counts queue members that already hold a draft, and the queue
    # rotates as invitations go out: once the morning's twenty are sent, twenty
    # undrafted candidates take their place and done falls back to zero. So
    # done >= total only holds while the drafter is mid-pass, and a hall that
    # was not running at 04:00 could never learn the queue had been prepared --
    # which is exactly what happened on 2026-07-31.
    #
    # The completion stamp outlives that rotation. finishedAt is authoritative
    # but lives in the desk's memory, so the drafts file's mtime stands in when
    # the desk itself has been restarted since.
    fin = progress.get("finishedAt")
    finished_ms = int(float(fin) * 1000) if fin else fallback_ts
    if total > 0 and finished_ms and ms_to_local_date(finished_ms) == today:
        did = f"outreach:queue-ready:{today}"
        out[did] = _dispatch(did, "outreach", "bureau", "outreach.queue_ready",
                             clean_outreach_params({"n": total}), finished_ms)
    if progress.get("error"):
        did = f"outreach:error:{today}"
        out[did] = _dispatch(did, "outreach", "bureau", "outreach.error",
                             {}, now_ms())
    return out


def press_status_to_dispatches(status: dict) -> dict:
    """One dispatch per edition, keyed and timed by the edition itself.

    Read off what the press room has on disk rather than caught as the batch
    finishes. The batch runs at 05:00 and the hall is not always up at 05:00 --
    it was down through that window on 2026-07-31 -- so anything that had to be
    witnessed live would simply be lost. An edition keeps its file, so this can
    be recomputed at any hour and still lands on the morning it was published.

    Nothing here gates on the edition being *today's*: the timestamp is the
    edition's own, so a paper that stopped being published three days ago sinks
    down the Ledger on its own rather than pretending to be this morning's.
    """
    out: dict[str, dict] = {}
    if not status or not status.get("ok"):
        return out
    date = status.get("date")
    ts = naive_iso_to_ms(status.get("generated_at") or "")
    if not date or ts is None:
        return out
    counts = status.get("counts") or {}
    did = f"press:digest:{date}"
    out[did] = _dispatch(
        did, "pressroom", "bureau", "press.digest_ready",
        {"stories": int(counts.get("stories") or 0),
         "sections": int(counts.get("sections") or 0)}, ts)
    return out


def outreach_invites_dispatch(panel_state: dict, today_local: datetime) -> dict:
    out: dict[str, dict] = {}
    if not panel_state:
        return out
    target = int((panel_state.get("settings") or {}).get("dailyTarget") or 20)
    latest = 0
    n = 0
    for rec in (panel_state.get("state") or {}).values():
        at = rec.get("invitedAt")  # epoch MILLISECONDS (JS Date.now())
        if not at:
            continue
        if datetime.fromtimestamp(at / 1000).date() == today_local.date():
            n += 1
            latest = max(latest, int(at))
    if n > 0:
        did = f"outreach:invites:{today_local.strftime('%Y-%m-%d')}"
        out[did] = _dispatch(did, "outreach", "bureau", "outreach.invites",
                             clean_outreach_params({"n": n, "target": target}),
                             latest)
    return out


def bourse_events_to_dispatches(items: list, now: int) -> dict:
    """The bourse desk reports its own events pre-timed: the morning edition
    (timed by the artifact on disk, press-room style) and watchtower alarms.
    This side only validates, windows, and re-keys them into the feed."""
    kind_map = {"briefing": "bourse.briefing",
                "canary_alarm": "bourse.canary",
                "canary_clear": "bourse.allclear"}
    out: dict[str, dict] = {}
    for it in items or []:
        kind = kind_map.get(it.get("kind"))
        ts = it.get("ts")
        iid = it.get("id")
        if not kind or not iid or not isinstance(ts, int):
            continue
        if now - ts > FEED_WINDOW_MS:
            continue
        did = f"bourse:{iid}"
        out[did] = _dispatch(did, "bourse", "bureau", kind,
                             dict(it.get("params") or {}), ts)
    return out


def _dispatch(did: str, origin: str, wing: str, kind: str,
              params: dict, ts: int, url: str | None = None) -> dict:
    if url is None:
        url = next(s["url"] for s in SERVICES if s["id"] == origin)
    return {"id": did, "origin": origin, "wing": wing, "kind": kind,
            "params": params, "ts": ts, "url": url}


# --------------------------------------------------------------------------
# Live source state
# --------------------------------------------------------------------------

class Source:
    def __init__(self, sid: str):
        self.id = sid
        self.state = "checking"      # checking | open | dark
        self.latency_ms: int | None = None
        # Two note channels so the 60s tick can't wipe the 5min tick's
        # warnings (they run concurrently in the same gather).
        self.note: str | None = None       # owned by the fast tick
        self.note_slow: str | None = None  # owned by the slow tick
        self.groups: dict[str, dict[str, dict]] = {}
        self.stat: dict = {}
        # Why the gate last went dark. Only meaningful while state == "dark";
        # read once, by the outage report at the end of the tick round.
        self.last_error: str | None = None

    def dispatches(self) -> list[dict]:
        merged: dict[str, dict] = {}
        for group in self.groups.values():
            merged.update(group)
        return list(merged.values())

    def status(self) -> dict:
        return {"state": self.state, "latency_ms": self.latency_ms,
                "note": self.note_slow or self.note}


SOURCES: dict[str, Source] = {s["id"]: Source(s["id"]) for s in SERVICES}

_cursors: dict = {}
_gs_games: dict[str, str] = {}
_ap_shows: list = []             # Autopilot's shows, as last read
_ap_overview_error: str | None = None   # why the last read of them failed
_ap_ready: dict[str, bool] = {}  # per show: something there to watch, as last known
_ap_cold_reads = 0               # readings in a row with a show nothing is known of
_ap_waiting: int | None = None   # the bell's number; None until it is known
AP_COLD_READS = 5                # and then the shows that never answer are left out

# Sources whose Ledger lines this process has already filled in.
#
# The cursor says what has been *consumed*; it says nothing about what is
# currently on display, because dispatches live in memory and the cursor lives
# on disk. After a restart the two disagree: the cursor is at the head, so the
# catch-up finds nothing, and the hall comes up empty even though the events
# are still sitting in the source's own ledger. Restarting at 13:20 on
# 2026-07-31 erased that morning from the Ledger exactly this way.
#
# So the first tick of each process re-reads the recent window regardless of
# the cursor. Dispatch ids are derived from the source's seq, so re-reading is
# idempotent, and their timestamps are the events' own — nothing resurfaces as
# unread.
_warmed: set[str] = set()

# Set once the first round of ticks has come back. Until then every Source is
# as its constructor left it (lamp 'checking', no groups, no stat), and a
# page that polled in that window took the empties as truth: the Ledger
# emptied, then replayed every plaque as a new arrival a poll later.
_first_round = asyncio.Event()


async def _hub_is_warm() -> bool:
    """Wait (briefly) for the first round, and say whether it arrived."""
    if not _first_round.is_set():
        with suppress(asyncio.TimeoutError):
            await asyncio.wait_for(_first_round.wait(), WARM_WAIT_S)
    return _first_round.is_set()


def load_cursors() -> None:
    global _cursors
    STATE_DIR.mkdir(exist_ok=True)
    _cursors = read_json_safe(STATE_DIR / "cursors.json") or {}


def save_cursors() -> None:
    atomic_write_json(STATE_DIR / "cursors.json", _cursors)


def gs_changelog_snippet(mod_id, event_ts):
    """Read the local prefetched changelog only — never hit the live
    /api/mods/:id/changelog endpoint (it can trigger a steamcommunity
    scrape)."""
    payload = read_json_optional(GS_DATA_DIR / "changelogs" / f"{mod_id}.json")
    if not payload:
        return None
    for entry in payload.get("entries") or []:
        if entry.get("ts") == event_ts:
            return strip_html(entry.get("html", "")) or None
    return None


# --------------------------------------------------------------------------
# Tick functions (network I/O)
# --------------------------------------------------------------------------

def _note_failure(src: Source, exc: Exception) -> str:
    """Park the reason a gate is dark on the gate itself.

    Nothing is written here on purpose. A service that stays down fails on
    every tick, so logging at the call site would put one line per gate per
    minute in the file — the shape of noise this module already had once.
    _report_lamps turns these into a single line per outage.
    """
    # Several httpx errors (ConnectTimeout among them) stringify to nothing,
    # so the class name carries the meaning and the detail is optional.
    detail = str(exc).strip()
    src.last_error = f"{type(exc).__name__}: {detail}" if detail \
        else type(exc).__name__
    return src.last_error


def _poll_failed(src: Source, exc: Exception) -> bool:
    """Set a gate's lamp after a failed poll, and say whether it went dark.

    A timeout means the service took the connection and did not answer in
    time: it is running, just busy. Ground Station does this for minutes at a
    stretch, and a DARK lamp over it told the reader to launch a second copy
    onto a port that was already taken (19% of one night's first hour). So a
    timeout keeps the gate OPEN under a "slow" note, the gate still opens the
    service, and only a refused connection or a broken answer puts it out.
    """
    src.latency_ms = None
    _note_failure(src, exc)
    if isinstance(exc, httpx.TimeoutException):
        src.state, src.note = "open", "slow"
        return False
    src.state, src.note = "dark", None
    return True


async def _timed_get(client: httpx.AsyncClient, url: str, **kw):
    t0 = time.perf_counter()
    resp = await client.get(url, **kw)
    resp.raise_for_status()
    return resp, int((time.perf_counter() - t0) * 1000)


AP_MAX_PAGES = 10


async def _ap_catchup(client: httpx.AsyncClient, cursor: int) -> tuple[list, bool]:
    """Collect every event with seq > cursor. Returns (events, caught_up).

    Autopilot returns the OLDEST matching events first and `hasMore` means
    NEWER matches remain, so the cursor walks FORWARD — the mirror image of
    the GS feed below, which pages backwards from the newest.

    caught_up is False when the page cap cut the walk short; the caller must
    then park the cursor on what was actually ingested rather than on the
    server's head, or the unread tail is skipped forever.
    """
    events: list = []
    for _ in range(AP_MAX_PAGES):
        resp, _ms = await _timed_get(
            client, f"{AUTOPILOT_URL}/api/events?after_seq={cursor}&limit=200")
        page = resp.json()
        got = page.get("events") or []
        events.extend(got)
        if not got or not page.get("hasMore"):
            return events, True
        cursor = max(int(e.get("seq") or 0) for e in got)
    return events, False


async def _ap_backfill_recent(client: httpx.AsyncClient) -> tuple[list, bool]:
    """The whole ledger, filtered to the recent window (cold start / reset)."""
    events, caught_up = await _ap_catchup(client, 0)
    now = now_ms()
    return [e for e in events
            if now - int(e.get("ts") or 0) * 1000 <= EPISODE_WINDOW_MS], caught_up


def _ap_ingest(events: list) -> None:
    group = SOURCES["autopilot"].groups.setdefault("events", {})
    group.update(anime_events_to_dispatches(events))
    _trim_group(group)


def _ap_advance(events: list, head: int, caught_up: bool) -> None:
    """Park the cursor. On a short walk it may only go as far as was ingested —
    jumping to the server's head would skip the unread tail permanently."""
    if caught_up:
        _cursors["ap_seq"] = head
    else:
        reached = max((int(e.get("seq") or 0) for e in events), default=0)
        _cursors["ap_seq"] = max(_cursors.get("ap_seq") or 0, reached)
        log.warning("autopilot catch-up hit the page cap at seq %s (head %s)",
                    _cursors["ap_seq"], head)
    save_cursors()


async def _ap_events(client: httpx.AsyncClient) -> None:
    """Follow Autopilot's ledger by seq cursor, exactly as GS's feed is followed."""
    src = SOURCES["autopilot"]
    resp, _ = await _timed_get(client, f"{AUTOPILOT_URL}/api/events?limit=1")
    seq = int(resp.json().get("seq") or 0)
    cursor = _cursors.get("ap_seq")
    if cursor is None or "autopilot" not in _warmed:
        # Cold start, or a restart that left the cursor ahead of an empty hall:
        # backfill the recent window either way, then set the cursor.
        fetched, caught_up = await _ap_backfill_recent(client)
    elif seq < cursor:
        # events.json was deleted/reset — resync or we stall forever.
        # ap:<seq> ids restart too, so drop pre-reset dispatches.
        log.warning("autopilot seq regressed (%s < %s) — resyncing", seq, cursor)
        src.groups["events"] = {}
        _cursors.pop("ap_seq", None)   # the window filter below is the new floor
        fetched, caught_up = await _ap_backfill_recent(client)
    elif seq > cursor:
        fetched, caught_up = await _ap_catchup(client, cursor)
    else:
        return
    # Ingest before advancing: a throw above leaves the cursor untouched, so the
    # next tick re-requests the same events rather than losing them.
    _ap_ingest(fetched)
    _ap_advance(fetched, seq, caught_up)
    _warmed.add("autopilot")


def _ap_offline_fallback() -> None:
    """Panel down → read events.json with the same seq cursor.

    Worth doing rather than going quiet: the watch daemon that writes the
    ledger is a separate process from the web UI, so episodes keep landing
    while the panel is down — provided events.json itself is readable. If the
    file is missing, read_json_safe serves its last-good copy, so a ledger
    reset is only noticed once the panel is back and _ap_events sees the head
    seq regress.
    """
    src = SOURCES["autopilot"]
    payload = read_json_safe(AP_DATA_DIR / "events.json")
    if not payload:
        return
    file_seq = int(payload.get("seq") or 0)
    cursor = _cursors.get("ap_seq")
    cold = cursor is None
    if cursor is not None and file_seq < cursor:   # reset while we were away
        src.groups["events"] = {}
        cursor, cold = 0, True
    cursor = cursor or 0
    fresh = [e for e in payload.get("events") or []
             if int(e.get("seq") or 0) > cursor]
    if cold:  # cold start backfills the recent window only
        now = now_ms()
        fresh = [e for e in fresh
                 if now - int(e.get("ts") or 0) * 1000 <= EPISODE_WINDOW_MS]
    if fresh:
        _ap_ingest(fresh)
    if fresh or (cold and file_seq):
        _cursors["ap_seq"] = max(file_seq, cursor)
        save_cursors()


async def tick_autopilot(client: httpx.AsyncClient) -> None:
    src = SOURCES["autopilot"]
    now = now_ms()
    try:
        resp, ms = await _timed_get(client, f"{AUTOPILOT_URL}/api/notifications")
        src.state, src.latency_ms, src.note = "open", ms, None
        src.groups["notif"] = anime_notifications_to_dispatches(
            resp.json().get("notifications") or [], now)
        _ap_count_today()
        try:
            resp2, _ = await _timed_get(client, f"{AUTOPILOT_URL}/api/unresolved")
            src.groups["unresolved"] = anime_unresolved_to_dispatches(
                resp2.json().get("unresolved") or [])
        except Exception:
            pass  # keep the previous unresolved group
        await _ap_events(client)
    except Exception as exc:
        _poll_failed(src, exc)
        _ap_offline_fallback()


def _ap_count_today() -> None:
    """Count today's broadcasts again from the shows last read.

    The shows hold for weeks and the date does not. Counted only when a new
    overview came in, the gate still said Sunday's 4 AIRING TODAY on Monday
    night: Autopilot had answered every read with a 500 while qBittorrent
    was not running.
    """
    src = SOURCES["autopilot"]
    if _ap_shows:
        src.stat = {
            "watching": len(_ap_shows),
            "airing": anime_airing_today(_ap_shows, datetime.now())}
    if _ap_waiting is not None:
        src.stat = {**src.stat, "waiting": _ap_waiting}


async def tick_autopilot_waiting(client: httpx.AsyncClient) -> None:
    """What the bell counts. Every figure it cannot vouch for leaves the last
    one standing: a number that fell and rose again would ring the bell."""
    global _ap_ready, _ap_cold_reads, _ap_waiting
    try:
        resp, _ = await _timed_get(client, f"{AUTOPILOT_URL}/api/progress",
                                   timeout=8.0)   # it asks the downloader
        progress = resp.json()
        shows = progress.get("shows")
    except Exception as exc:
        log.debug("autopilot progress failed: %r", exc)
        return
    if not isinstance(shows, dict) or progress.get("code"):
        return                      # no account to read what was watched from
    if progress.get("qb_known") is False:
        return                      # nothing is known of the disk
    if not shows and _ap_shows:
        return                      # its list did not load; nobody dropped all of it
    _ap_ready = anime_waiting(progress, _ap_ready)
    _ap_cold_reads = _ap_cold_reads + 1 if len(_ap_ready) < len(shows) else 0
    if 0 < _ap_cold_reads < AP_COLD_READS:
        return
    _ap_waiting = sum(_ap_ready.values())
    _ap_count_today()


async def tick_autopilot_slow(client: httpx.AsyncClient) -> None:
    global _ap_shows, _ap_overview_error
    src = SOURCES["autopilot"]
    try:
        resp, _ = await _timed_get(client, f"{AUTOPILOT_URL}/api/overview",
                                   timeout=15.0)  # cold call can be slow
        overview = resp.json()
        src.groups["grace"] = anime_grace_to_dispatches(overview)
        _ap_shows = overview.get("shows") or []
        src.stat = {"watching": 0, "airing": 0}
        _ap_count_today()
        health = anime_health_to_dispatches(overview, now_ms())
        src.groups["health"] = health
        # The lamp's tooltip still says the same thing, for a reader already
        # looking at the gate. The Ledger line above is for the one who is not
        # — and that is the only reader who ever needs to be told.
        kinds = {d["kind"] for d in health.values()}
        src.note_slow = ("daemon_stale" if "autopilot.stalled" in kinds else
                         "qb_down" if "autopilot.qb_down" in kinds else
                         None)   # healthy again — clear our own channel
        if _ap_overview_error:
            log.info("autopilot overview is back")
        _ap_overview_error = None
    except Exception as exc:
        # Said once per outage, and out loud: the gate keeps its figures, so
        # nothing on the page shows that they stopped moving.
        if not _ap_overview_error:
            log.warning("autopilot overview failed: %r", exc)
        _ap_overview_error = repr(exc)


GS_MAX_PAGES = 10


async def _gs_backfill_recent(client: httpx.AsyncClient) -> list:
    """Newest page only, filtered to the recent window (cold start / reset)."""
    resp, _ = await _timed_get(client, f"{GS_URL}/api/feed?limit=200",
                               headers=GS_HEADERS)
    return [e for e in resp.json().get("events") or []
            if now_ms() - int(e.get("detectedAt") or 0) * 1000
            <= EPISODE_WINDOW_MS]


async def _gs_catchup(client: httpx.AsyncClient, cursor: int) -> list:
    """Collect every event with seq > cursor.

    The GS feed returns the NEWEST `limit` matching events per page and
    `hasMore` means OLDER matches remain — so keep after_seq fixed and page
    BACKWARDS with before_seq (the same scheme GS's own client uses).
    """
    events: list = []
    before = None
    for _ in range(GS_MAX_PAGES):
        url = f"{GS_URL}/api/feed?after_seq={cursor}&limit=200"
        if before is not None:
            url += f"&before_seq={before}"
        resp, _ms = await _timed_get(client, url, headers=GS_HEADERS)
        page = resp.json()
        got = page.get("events") or []
        events.extend(got)
        if not got or not page.get("hasMore"):
            break
        before = min(int(e.get("seq") or 0) for e in got)
    return events


async def tick_groundstation(client: httpx.AsyncClient) -> None:
    src = SOURCES["groundstation"]
    try:
        resp, ms = await _timed_get(client, f"{GS_URL}/api/ping",
                                    headers=GS_HEADERS)
        src.state, src.latency_ms, src.note = "open", ms, None
        seq = int(resp.json().get("seq") or 0)
        cursor = _cursors.get("gs_seq")
        if cursor is None or "groundstation" not in _warmed:
            # Cold start, or a restart that left the cursor ahead of an empty
            # hall: backfill the recent window either way, then set the cursor.
            await _gs_ingest(client, await _gs_backfill_recent(client))
            _cursors["gs_seq"] = seq
            save_cursors()
            _warmed.add("groundstation")
        elif seq < cursor:
            # GS data was reset/reinstalled — resync or we stall forever.
            # gs:<seq> ids restart too, so drop pre-reset dispatches.
            log.warning("groundstation seq regressed (%s < %s) — resyncing",
                        seq, cursor)
            src.groups["feed"] = {}
            await _gs_ingest(client, await _gs_backfill_recent(client))
            _cursors["gs_seq"] = seq
            save_cursors()
            _warmed.add("groundstation")
        elif seq > cursor:
            await _gs_ingest(client, await _gs_catchup(client, cursor))
            _cursors["gs_seq"] = seq
            save_cursors()
            _warmed.add("groundstation")
    except Exception as exc:
        _poll_failed(src, exc)
        _gs_offline_fallback()


def gs_awaiting(state: dict) -> int:
    """The updates Ground Station's own page lists as awaiting Steam.

    Its `updatesPending` is wider: it also counts an update Steam has seen
    and not downloaded, which that page leaves out. The gate said 1 UPDATE
    PENDING for days over a page that said everything was current.
    """
    return sum(1 for m in state.get("mods") or []
               if m.get("state") == "update-unseen")


async def _gs_ingest(client: httpx.AsyncClient, events: list) -> None:
    src = SOURCES["groundstation"]
    unknown = {str(e.get("appId")) for e in events} - set(_gs_games)
    if unknown or not _gs_games:
        await _gs_refresh_state(client)
    group = src.groups.setdefault("feed", {})
    group.update(gs_events_to_dispatches(events, _gs_games,
                                         gs_changelog_snippet))
    _trim_group(group)


async def _gs_refresh_state(client: httpx.AsyncClient) -> None:
    src = SOURCES["groundstation"]
    try:
        resp, _ = await _timed_get(client, f"{GS_URL}/api/state",
                                   headers=GS_HEADERS, timeout=10.0)
        state = resp.json()
        for g in state.get("games") or []:
            _gs_games[str(g.get("appId"))] = g.get("short") or g.get("name") or ""
        src.stat = {
            "mods": sum(int(g.get("modCount") or 0)
                        for g in state.get("games") or []),
            "pending": gs_awaiting(state),
        }
        # Backfill game names on dispatches created while the map was empty
        # (e.g. events ingested through the offline file fallback).
        for d in (src.groups.get("feed") or {}).values():
            if not d["params"].get("game"):
                name = _gs_games.get(str(d["params"].get("appId")))
                if name:
                    d["params"]["game"] = name
    except Exception as exc:
        log.debug("groundstation state failed: %s", exc)


def _gs_offline_fallback() -> None:
    """Server down → read data/events.json with the same seq cursor."""
    src = SOURCES["groundstation"]
    payload = read_json_safe(GS_DATA_DIR / "events.json")
    if not payload:
        return
    cold = _cursors.get("gs_seq") is None
    cursor = _cursors.get("gs_seq") or 0
    fresh = [e for e in payload.get("events") or []
             if int(e.get("seq") or 0) > cursor]
    if cold:  # cold start backfills the recent window only
        fresh = [e for e in fresh
                 if now_ms() - int(e.get("detectedAt") or 0) * 1000
                 <= EPISODE_WINDOW_MS]
    if fresh:
        group = src.groups.setdefault("feed", {})
        group.update(gs_events_to_dispatches(fresh, _gs_games,
                                             gs_changelog_snippet))
        _trim_group(group)
    file_seq = int(payload.get("seq") or 0)
    if fresh or (cold and file_seq):
        _cursors["gs_seq"] = max(file_seq, cursor)
        save_cursors()


def _trim_group(group: dict, cap: int = 100) -> None:
    if len(group) > cap:
        for did in sorted(group, key=lambda d: group[d]["ts"])[: len(group) - cap]:
            del group[did]


async def tick_outreach(client: httpx.AsyncClient) -> None:
    src = SOURCES["outreach"]
    today = datetime.now()
    try:
        _, ms = await _timed_get(client, f"{OUTREACH_URL}/api/ping")
        src.state, src.latency_ms, src.note = "open", ms, None
        resp, _ = await _timed_get(client, f"{OUTREACH_URL}/api/progress")
        progress = resp.json()
    except Exception as exc:
        progress = _outreach_offline_progress()
        # A desk that is only slow keeps its "slow" note; "fallback" says the
        # server is down, which is not true of one that took the connection.
        if _poll_failed(src, exc) and progress:
            src.note = "fallback"

    drafts_path = OUTREACH_DIR / "data" / "ai_drafts.json"
    try:
        fallback_ts = int(drafts_path.stat().st_mtime * 1000)
    except OSError:
        fallback_ts = now_ms()
    if progress:
        old = src.groups.get("progress") or {}
        new = outreach_progress_to_dispatches(
            progress, today.strftime("%Y-%m-%d"), fallback_ts)
        # A persisting error keeps its first-seen ts — otherwise it would
        # pin itself to the feed top and never age past the watermark.
        for did, d in new.items():
            if did in old and d["kind"] == "outreach.error":
                d["ts"] = old[did]["ts"]
        src.groups["progress"] = new

    panel_state = read_json_safe(OUTREACH_DIR / "data" / "panel_state.json")
    src.groups["invites"] = outreach_invites_dispatch(panel_state or {}, today)

    invited = 0
    target = 20
    if panel_state:
        target = int((panel_state.get("settings") or {}).get("dailyTarget") or 20)
        for rec in (panel_state.get("state") or {}).values():
            at = rec.get("invitedAt")
            if at and datetime.fromtimestamp(at / 1000).date() == today.date():
                invited += 1
    stat = {"invited": invited, "target": target}
    if progress:
        stat["ready"] = int(progress.get("done") or 0)
        stat["total"] = int(progress.get("total") or 0)
    src.stat = clean_outreach_params(stat)


def _outreach_offline_progress() -> dict | None:
    drafts = read_json_safe(OUTREACH_DIR / "data" / "ai_drafts.json")
    if drafts is None:
        return None
    n = len(drafts)
    return {"running": False, "total": n, "done": n, "finishedAt": None,
            "error": None}


async def tick_arsenal(client: httpx.AsyncClient) -> None:
    """Arsenal is a tool hub, not a dispatch source: a health lamp plus the
    count of ready tools on the rack. No Ledger lines — it never notifies."""
    src = SOURCES["arsenal"]
    try:
        resp, ms = await _timed_get(client, f"{ARSENAL_URL}/api/status")
        data = resp.json()
        src.state, src.latency_ms, src.note = "open", ms, None
        ready = int(data.get("tools_ready") or 0)
        src.stat = {"tools": ready} if ready else {}
    except Exception as exc:
        if _poll_failed(src, exc):
            src.stat = {}        # a slow gate keeps its last figure


# --------------------------------------------------------------------------
# Background refresher
# --------------------------------------------------------------------------

async def tick_bourse(client: httpx.AsyncClient) -> None:
    """The bourse desk speaks at most twice a day: the morning edition and
    the odd watchtower alarm. Lamp, one stat, and those ledger lines."""
    src = SOURCES["bourse"]
    try:
        resp, ms = await _timed_get(client, f"{BOURSE_URL}/api/status")
        src.state, src.latency_ms, src.note = "open", ms, None
        data = resp.json()
        src.stat = {"date": data.get("date"),
                    "orders": int(data.get("orders_pending") or 0)}
        d2 = await client.get(f"{BOURSE_URL}/api/dispatches")
        d2.raise_for_status()
        src.groups["desk"] = bourse_events_to_dispatches(
            (d2.json() or {}).get("dispatches"), now_ms())
    except Exception as exc:
        if _poll_failed(src, exc):
            src.stat = {}        # a slow gate keeps its last figure


async def tick_pressroom(client: httpx.AsyncClient) -> None:
    """The press room publishes once a night: a lamp, a front-page count, and
    one Ledger line for the edition itself.

    Staleness is reported by the room rather than inferred from the lamp: the
    server answers fine at 09:00 whether or not the 05:00 batch actually ran,
    so a lit gate says nothing about whether the paper is today's.
    """
    src = SOURCES["pressroom"]
    try:
        resp, ms = await _timed_get(client, f"{PRESSROOM_URL}/api/status")
        src.state, src.latency_ms, src.note = "open", ms, None
        data = resp.json()
        counts = data.get("counts") or {}
        src.stat = {
            "stories": int(counts.get("stories") or 0),
            "sections": int(counts.get("sections") or 0),
            "date": data.get("date"),
        }
        src.groups["digest"] = press_status_to_dispatches(data)
        src.note_slow = "digest_stale" if data.get("stale") else None
    except Exception as exc:
        _poll_failed(src, exc)


TAUCETI_BOOK = tauceti.Book(STATE_DIR / "tauceti")
TAUCETI_PHONE = tauceti.Phone(STATE_DIR / "tauceti")


def _tauceti_page_state() -> dict:
    state = TAUCETI_BOOK.read()
    return {"state": state, "phone": TAUCETI_PHONE.status(state)}


async def tick_tauceti() -> None:
    """The hub's own room: nothing to call, one log to read. No Ledger lines;
    a session the owner has just finished is no news to them."""
    src = SOURCES["tauceti"]
    try:
        t0 = time.perf_counter()
        page = await asyncio.to_thread(_tauceti_page_state)
        src.stat = tauceti.reading(page["state"])
        src.state, src.note = "open", None
        src.latency_ms = round((time.perf_counter() - t0) * 1000)
    except OSError as exc:
        _poll_failed(src, exc)
        src.stat = {}


# --------------------------------------------------------------------------
# The works — instrumentation for the west-aisle board.
#
# Everything here reads the machine the hub happens to be running on, and
# nothing here leaves it. Sampling is lazy behind a TTL: with no panel open
# nothing polls /api/works, so nothing spawns nvidia-smi. Both a missing
# psutil and a machine with no NVIDIA card are normal states, not errors —
# the dial simply reads nothing.
# --------------------------------------------------------------------------

WORKS_TTL_S = 3.5
GPU_TTL_S = 6.0
SMI_TIMEOUT_S = 2.0
DISK_ROOT = "X:\\" if os.name == "nt" else "/"
# Full deflection on the traffic dial. A saturated gigabit line in bytes.
NET_FULL_BPS = 125_000_000.0
GIB = 1024 ** 3


def pct(part: float | None, whole: float | None) -> float | None:
    """Clamp a reading onto the 0..100 the dial faces are engraved for."""
    if part is None or not whole:
        return None
    return round(max(0.0, min(100.0, 100.0 * part / whole)), 1)


def works_payload(cpu, mem, gpu, net, disk, hub_up, host_up) -> dict:
    """Pure shaping — every reading is optional and nulls through cleanly."""
    return {
        # Cores and threads are separate figures: psutil's default count is
        # the logical one, and a 16-core part with SMT read "32 cores".
        "cpu": None if cpu is None else {
            "pct": round(max(0.0, min(100.0, cpu[0])), 1),
            "cores": cpu[1], "threads": cpu[2]},
        "mem": None if mem is None else {
            "pct": pct(mem[0], mem[1]),
            "used_gb": round(mem[0] / GIB, 1), "total_gb": round(mem[1] / GIB, 1)},
        "gpu": None if gpu is None else {
            "pct": pct(gpu["used_mb"], gpu["total_mb"]),
            "used_gb": round(gpu["used_mb"] / 1024, 1),
            "total_gb": round(gpu["total_mb"] / 1024, 1),
            "util_pct": round(gpu["util_pct"], 1),
            "name": gpu["name"]},
        "net": None if net is None else {
            "pct": pct(net[0] + net[1], NET_FULL_BPS),
            "down_mbs": round(net[0] / 1e6, 2), "up_mbs": round(net[1] / 1e6, 2)},
        "disk": None if disk is None else {
            "pct": pct(disk[0] - disk[1], disk[0]),
            "free_gb": round(disk[1] / GIB, 1),
            "total_gb": round(disk[0] / GIB, 1),
            "label": DISK_ROOT.rstrip("\\/") or "/"},
        "hub_uptime_s": hub_up,
        "host_uptime_s": host_up,
        "generated": now_ms(),
    }


_gpu_at = -1e9
_gpu_last: dict | None = None
_net_mark: tuple[float, int, int] | None = None
_cpu_mark: tuple[float, tuple] | None = None
_cpu_last: float | None = None
_works_at = -1e9
_works_last: dict | None = None
HUB_STARTED = time.time()
# Windows moves the cpu_times counters in 15.6 ms ticks, so two marks closer
# than this are a coin toss between 0 and 100, not an average.
CPU_MIN_WINDOW_S = 0.5


def read_cpu() -> float | None:
    """Busy share of every core since the previous reading, in percent.

    The baseline lives here, not in psutil: cpu_percent(interval=None) keeps
    one per thread, and /api/works samples on whichever asyncio.to_thread
    worker is free. A worker's first call had no baseline of its own, diffed
    two back-to-back reads, and the dial said 0% (or 100%) on a busy machine.
    """
    global _cpu_mark, _cpu_last
    if psutil is None:
        return None
    try:
        times = psutil.cpu_times()
    except Exception:
        return None
    mono = time.monotonic()
    prev = _cpu_mark
    if prev is not None and mono - prev[0] < CPU_MIN_WINDOW_S:
        return _cpu_last                # keep the older mark; its window is real
    _cpu_mark = (mono, times)
    if prev is None:
        return None
    # psutil's own arithmetic: every field's delta clamped at zero, idle (and
    # iowait, where there is one) is the only time not busy, and guest time is
    # already counted inside user on Linux.
    delta = {f: max(0.0, a - b) for f, a, b in zip(times._fields, times, prev[1])}
    total = sum(delta.values()) - delta.get("guest", 0.0) - delta.get("guest_nice", 0.0)
    if total <= 0:
        return _cpu_last
    busy = total - delta.get("idle", 0.0) - delta.get("iowait", 0.0)
    _cpu_last = 100.0 * busy / total
    return _cpu_last


if psutil is not None:                  # lay the deltas' baselines at import,
    with suppress(Exception):           # so the first reading is a reading
        read_cpu()


def read_gpu() -> dict | None:
    global _gpu_at, _gpu_last
    mono = time.monotonic()
    if mono - _gpu_at < GPU_TTL_S:
        return _gpu_last
    _gpu_at = mono
    _gpu_last = None
    try:
        proc = subprocess.run(
            ["nvidia-smi",
             "--query-gpu=name,memory.used,memory.total,utilization.gpu",
             "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=SMI_TIMEOUT_S,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        name, used, total, util = (
            p.strip() for p in proc.stdout.strip().splitlines()[0].split(","))
        _gpu_last = {"name": name, "used_mb": float(used),
                     "total_mb": float(total), "util_pct": float(util)}
    except Exception as exc:            # no card, no driver, no nvidia-smi
        log.debug("no gpu reading: %s", exc)
    return _gpu_last


def read_net() -> tuple[float, float] | None:
    """Throughput needs two marks; the first call only lays the baseline."""
    global _net_mark
    if psutil is None:
        return None
    try:
        c = psutil.net_io_counters()
    except Exception:
        return None
    mono = time.monotonic()
    prev, _net_mark = _net_mark, (mono, c.bytes_recv, c.bytes_sent)
    if prev is None or mono <= prev[0]:
        return None
    dt = mono - prev[0]
    return (max(0, c.bytes_recv - prev[1]) / dt,
            max(0, c.bytes_sent - prev[2]) / dt)


def read_works() -> dict:
    global _works_at, _works_last
    mono = time.monotonic()
    if _works_last is not None and mono - _works_at < WORKS_TTL_S:
        return _works_last
    _works_at = mono
    cpu = mem = disk = host_up = None
    if psutil is not None:
        # The load since the previous reading, which the TTL makes a ~3.5s
        # window rather than a meaningless instant.
        busy = read_cpu()
        if busy is not None:
            cores = threads = None
            with suppress(Exception):
                cores = psutil.cpu_count(logical=False)
            with suppress(Exception):
                threads = psutil.cpu_count()
            cpu = (busy, cores, threads)
        with suppress(Exception):
            vm = psutil.virtual_memory()
            mem = (vm.total - vm.available, vm.total)
        with suppress(Exception):
            du = psutil.disk_usage(DISK_ROOT)
            disk = (du.total, du.free)
        with suppress(Exception):
            host_up = int(time.time() - psutil.boot_time())
    _works_last = works_payload(cpu, mem, read_gpu(), read_net(), disk,
                                int(time.time() - HUB_STARTED), host_up)
    return _works_last


# What was last reported for each gate, as (state, reason), so a standing
# outage is not re-announced every minute.
_lamp_logged: dict[str, tuple[str, str | None]] = {}


def _report_lamps() -> None:
    """Write one line per lamp CHANGE, at the end of a tick round.

    This is the file's only account of a downstream failure now that httpx
    sits at WARNING and no longer narrates the polls themselves. It is also
    strictly more than the log used to hold: the per-gate handlers report at
    DEBUG, which the INFO root level was already swallowing, so a refused
    connection previously left no trace at all.

    The reason is part of the key, not just the state: a gate that drops from
    "unreachable" to "answering 500" is a different fact about a service that
    was already dark, and httpx is no longer around to say so. Reasons are
    error class names and httpx's fixed messages, so they don't flap.
    """
    for sid, src in SOURCES.items():
        if src.state == "checking":
            continue
        # A slow gate is still lit, but it is a change worth one line: the
        # timeouts that used to read as outages now leave their trace here.
        slow = src.state == "open" and src.note == "slow"
        seen = (src.state, src.last_error if src.state == "dark" or slow else None)
        if seen == _lamp_logged.get(sid):
            continue
        if src.state == "dark":
            log.warning("%s is dark: %s", sid, src.last_error or "no reason given")
        elif slow:
            log.info("%s is slow to answer: %s", sid, src.last_error)
        elif sid in _lamp_logged:
            log.info("%s is back", sid)
        # else: first sighting of a healthy gate. Recorded, not announced —
        # a cold start would otherwise open with a recovery line per gate for
        # outages that never happened.
        _lamp_logged[sid] = seen


async def refresher() -> None:
    timeout = httpx.Timeout(HTTP_TIMEOUT_S, connect=CONNECT_TIMEOUT_S)
    async with httpx.AsyncClient(timeout=timeout) as client:
        tick_no = 0
        while True:
            fast = [tick_autopilot(client), tick_autopilot_waiting(client),
                    tick_groundstation(client),
                    tick_outreach(client), tick_pressroom(client),
                    tick_arsenal(client), tick_bourse(client),
                    tick_tauceti(),
                    # its count of updates: one local read of about 10 ms
                    _gs_refresh_state(client)]
            if tick_no % SLOW_EVERY == 0:
                fast.append(tick_autopilot_slow(client))
            results = await asyncio.gather(*fast, return_exceptions=True)
            for r in results:
                if isinstance(r, Exception):
                    log.warning("tick error: %s", r)
            _report_lamps()
            _first_round.set()
            tick_no += 1
            await asyncio.sleep(FAST_TICK_S)


# --------------------------------------------------------------------------
# App
# --------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Handlers are installed at import time (_setup_logging) so anything that
    # runs before the app starts is captured too.
    log.info("hall opening on %s:%s, logging to %s", HOST, PORT, LOG_FILE.name)
    load_cursors()
    task = asyncio.create_task(refresher())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task   # let the httpx client close cleanly


app = FastAPI(docs_url=None, redoc_url=None, lifespan=lifespan)
# Cheap DNS-rebinding defense for an unauthenticated localhost service.
app.add_middleware(TrustedHostMiddleware,
                   allowed_hosts=["127.0.0.1", "localhost"])


@app.middleware("http")
async def cache_headers(request: Request, call_next):
    try:
        resp = await call_next(request)
    except Exception:
        # Starlette StaticFiles 500s on malformed Windows-flavored paths
        # (drive letters etc.) — surface those as plain 404s.
        if request.url.path.startswith("/static/"):
            return PlainTextResponse("Not Found", status_code=404)
        raise
    if request.url.path.startswith("/static/fonts/"):
        # A week, not a year-long immutable: the font URLs are never stamped
        # (the preload must match @font-face byte for byte), so a replaced
        # face has to be able to reach a browser that already holds the old.
        resp.headers["Cache-Control"] = "public, max-age=604800"
    elif request.url.path.startswith("/static/"):
        # StaticFiles sends an ETag and a Last-Modified but no Cache-Control,
        # which lets a browser apply heuristic freshness and skip asking at
        # all. On localhost a revalidation is a free 304, so always ask.
        resp.headers["Cache-Control"] = "no-cache"
    return resp


# Only <link> and <script> are stamped. The SVG <image> tiles in the page's
# <defs> are the same files the stylesheets ask for by their plain URL, and
# stamping the page's copy alone made every one of them download twice.
_ASSET_REF = re.compile(
    r'(<(?:link|script)\b[^>]*?\b(?:href|src))="(/static/[^"?#]+)"')


def _serve_page(page: Path, request: Request) -> HTMLResponse:
    """Send the page with its stylesheets and scripts stamped by mtime.

    A changed asset becomes a different URL, so a browser holding last
    week's CSS can never pair it with today's markup, whether or not it
    decides to revalidate. The page itself goes out no-cache with an ETag
    over the stamped HTML, so a revisit revalidates into a 304.
    """
    def stamp(m: re.Match[str]) -> str:
        # Fonts are immutable and preloaded: the preload URL has to match
        # the one @font-face asks for byte for byte, or the face downloads
        # twice and the preload is thrown away.
        if m.group(2).startswith("/static/fonts/"):
            return m.group(0)
        asset = STATIC_DIR / m.group(2)[len("/static/"):]
        if not asset.is_file():
            return m.group(0)
        return f'{m.group(1)}="{m.group(2)}?v={int(asset.stat().st_mtime)}"'

    html = _ASSET_REF.sub(stamp, page.read_text(encoding="utf-8"))
    etag = '"%s"' % hashlib.blake2b(html.encode("utf-8"), digest_size=12).hexdigest()
    # A service opens in a tab of the hall's own making, and to a browser every
    # port of 127.0.0.1 is one site: it ran them all on the hall's one thread,
    # and a service that worked for half a second held the hall still for it.
    # This asks for a process of the hall's own. The tabs are still found again
    # by name.
    headers = {"Cache-Control": "no-cache", "ETag": etag, "Origin-Agent-Cluster": "?1"}
    if request.headers.get("if-none-match") == etag:
        return HTMLResponse(status_code=304, headers=headers)
    return HTMLResponse(html, headers=headers)


@app.get("/")
async def index(request: Request):
    return _serve_page(STATIC_DIR / "index.html", request)


@app.get("/api/services")
async def api_services():
    joined = [{**s, "joined": i} for i, s in enumerate(SERVICES)]
    return JSONResponse({"services": sorted(joined, key=lambda s: s["order"])})


# The three hall payloads wait out the hub's first round (bounded by
# WARM_WAIT_S) and then say whether they were taken after it. "warm": false
# means every empty in the payload is "not asked yet", not "nothing there".
@app.get("/api/status")
async def api_status():
    warm = await _hub_is_warm()
    return JSONResponse({
        "services": {sid: src.status() for sid, src in SOURCES.items()},
        "generated": now_ms(),
        "warm": warm,
    })


@app.get("/api/feed")
async def api_feed():
    warm = await _hub_is_warm()
    now = now_ms()
    merged: list[dict] = []
    for src in SOURCES.values():
        merged.extend(d for d in src.dispatches()
                      if now - d["ts"] <= FEED_WINDOW_MS)
    merged.sort(key=lambda d: d["ts"], reverse=True)
    return JSONResponse({"dispatches": merged[:FEED_CAP], "generated": now,
                         "warm": warm})


@app.get("/api/stats")
async def api_stats():
    warm = await _hub_is_warm()
    return JSONResponse({"stats": {sid: src.stat for sid, src in SOURCES.items()},
                         "warm": warm})


@app.get("/api/works")
async def api_works():
    # nvidia-smi is a subprocess and psutil's disk call hits the filesystem —
    # neither belongs on the event loop thread.
    return JSONResponse(await asyncio.to_thread(read_works))


@app.get("/api/almanac")
async def api_almanac():
    # Where the hall stands, and the weather over it. Behind a 15-minute TTL
    # in the module, so the board's own poll cadence never becomes the
    # forecast service's request rate — and a hall nobody has opened above
    # 2200px asks for nothing at all.
    return JSONResponse(await almanac.snapshot(STATE_DIR))


# --------------------------------------------------------------------------
# Tau Ceti HIIT — the page, and the log it reads and writes
# --------------------------------------------------------------------------

@app.get("/tauceti")
async def tauceti_door():
    return RedirectResponse("/tauceti/")


@app.get("/tauceti/")
async def tauceti_page(request: Request):
    return _serve_page(STATIC_DIR / "tauceti" / "index.html", request)


@app.get("/api/tauceti/state")
async def api_tauceti_state():
    try:
        return JSONResponse(await asyncio.to_thread(_tauceti_page_state))
    except OSError as exc:
        log.warning("tauceti: the log could not be read: %s", exc)
        return JSONResponse({"error": "unreadable"}, status_code=503)


@app.post("/api/tauceti/state")
async def api_tauceti_merge(request: Request):
    """Merge a copy of the log into the book and answer with the whole book.

    There is no route that replaces the log or takes anything out of it. The
    JSON content type is required because a page on another site cannot send
    it without asking first, and this hub answers no such question."""
    body = await _tauceti_body(request)
    if isinstance(body, JSONResponse):
        return body
    try:
        await asyncio.to_thread(TAUCETI_BOOK.merge_in, body)
        answer = await asyncio.to_thread(_tauceti_page_state)
    except OSError as exc:
        log.warning("tauceti: the log could not be written: %s", exc)
        return JSONResponse({"error": "unwritable"}, status_code=503)
    await tick_tauceti()             # the bell is answered now, not in a minute
    return JSONResponse(answer)


@app.post("/api/tauceti/phone")
async def api_tauceti_phone(request: Request):
    """What a Sync brought back from the phone: `log`, merged like any other
    copy, and `seal`, the mark of everything the phone holds. The two copies
    are called the same only if the merged book has that very mark."""
    body = await _tauceti_body(request)
    if isinstance(body, JSONResponse):
        return body
    sent, mark = body.get("log"), body.get("seal")
    if not (isinstance(sent, dict) and isinstance(mark, str) and tauceti.SEAL.fullmatch(mark)):
        return JSONResponse({"error": "not a sync"}, status_code=400)
    try:
        await asyncio.to_thread(TAUCETI_BOOK.merge_in, sent)
        await asyncio.to_thread(TAUCETI_PHONE.met, mark, now_ms())
        answer = await asyncio.to_thread(_tauceti_page_state)
    except OSError as exc:
        log.warning("tauceti: the phone's report could not be kept: %s", exc)
        return JSONResponse({"error": "unwritable"}, status_code=503)
    await tick_tauceti()
    return JSONResponse(answer)


async def _tauceti_body(request: Request) -> dict | JSONResponse:
    """A log off the wire, or the refusal to send back."""
    refused = _foreign(request)
    if refused:
        return refused
    raw = bytearray()
    async for chunk in request.stream():
        raw += chunk
        if len(raw) > tauceti.MAX_BODY:
            return JSONResponse({"error": "too large"}, status_code=413)
    try:
        body = json.loads(raw)
    except (ValueError, RecursionError):
        body = None
    if not isinstance(body, dict):
        return JSONResponse({"error": "not a log"}, status_code=400)
    return body


def _foreign(request: Request) -> JSONResponse | None:
    """Refuse a write that did not come from a page of this hub's own."""
    origin = request.headers.get("origin")
    if origin and origin not in (f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"):
        return JSONResponse({"error": "foreign origin"}, status_code=403)
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind != "application/json":
        return JSONResponse({"error": "send application/json"}, status_code=415)
    return None


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


if __name__ == "__main__":
    # log_config=None leaves uvicorn's loggers propagating to the root handler
    # set up above; its own dictConfig would pin them to stderr instead, and a
    # startup failure ("address already in use") would miss the log entirely.
    uvicorn.run(app, host=HOST, port=PORT, log_level="warning", log_config=None)
