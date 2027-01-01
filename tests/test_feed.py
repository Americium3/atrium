"""Contract tests for the Atrium feed adapters. Run: python tests/test_feed.py"""

import asyncio
import json
import re
import sys
import traceback
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import server  # noqa: E402


def test_outreach_privacy():
    """A real person's name in the progress payload must never reach the
    serialized feed — the allowlist strips everything but counts."""
    progress = {"running": True, "total": 20, "done": 13,
                "current": "Jane Realperson", "finishedAt": None,
                "error": None}
    out = server.outreach_progress_to_dispatches(progress, "2026-07-30", 0)
    blob = json.dumps(out)
    assert "Jane" not in blob and "current" not in blob, blob
    assert out["outreach:progress"]["params"] == {"done": 13, "total": 20}


def _noon(days_ago: int = 0):
    """Pinned to noon so a run near local midnight cannot flake a day compare."""
    noon = datetime.now().replace(hour=12, minute=0, second=0, microsecond=0)
    return noon - timedelta(days=days_ago)


def test_outreach_queue_ready_and_error():
    finished = _noon()
    today = finished.strftime("%Y-%m-%d")
    progress = {"running": False, "total": 20, "done": 20,
                "current": "", "finishedAt": finished.timestamp(), "error": "boom"}
    out = server.outreach_progress_to_dispatches(progress, today, 0)
    ready = out[f"outreach:queue-ready:{today}"]
    assert ready["params"] == {"n": 20}
    assert ready["ts"] == int(finished.timestamp() * 1000)
    assert out[f"outreach:error:{today}"]["params"] == {}
    assert "outreach:progress" not in out  # not running -> no progress item


def test_outreach_queue_ready_survives_the_queue_rotating():
    """The bug of 2026-07-31: `done` is not a record of the morning's work.

    Once the day's invitations go out, the sent candidates leave the queue and
    undrafted ones replace them, so done drops back to 0 with total unchanged.
    Keying on done >= total meant the hall could only ever learn the queue was
    ready by watching it happen — and it was down at 04:00 that day.
    """
    finished = _noon()
    today = finished.strftime("%Y-%m-%d")
    progress = {"running": False, "total": 20, "done": 0, "current": "",
                "finishedAt": finished.timestamp(), "error": None,
                "pending": 20}
    out = server.outreach_progress_to_dispatches(progress, today, 0)
    assert out[f"outreach:queue-ready:{today}"]["params"] == {"n": 20}


def test_outreach_queue_ready_falls_back_to_the_drafts_file():
    """finishedAt lives in the desk's memory; the drafts file outlives it."""
    stamp = int(_noon().timestamp() * 1000)
    today = _noon().strftime("%Y-%m-%d")
    progress = {"running": False, "total": 20, "done": 0, "current": "",
                "finishedAt": None, "error": None}
    out = server.outreach_progress_to_dispatches(progress, today, stamp)
    assert out[f"outreach:queue-ready:{today}"]["ts"] == stamp


def test_outreach_queue_ready_does_not_relive_yesterday():
    yesterday = _noon(days_ago=1)
    today = _noon().strftime("%Y-%m-%d")
    progress = {"running": False, "total": 20, "done": 0, "current": "",
                "finishedAt": yesterday.timestamp(), "error": None}
    out = server.outreach_progress_to_dispatches(progress, today, 0)
    assert out == {}


def test_press_digest_is_keyed_and_timed_by_the_edition():
    """Derived from the edition on disk, so a hall that missed 05:00 still
    reports it, and reports it at the hour it was actually published."""
    status = {"ok": True, "date": "2026-07-31",
              "generated_at": "2026-07-31T05:10:54.133626-04:00",
              "counts": {"stories": 30, "sections": 8}}
    out = server.press_status_to_dispatches(status)
    d = out["press:digest:2026-07-31"]
    assert d["kind"] == "press.digest_ready"
    assert d["origin"] == "pressroom" and d["wing"] == "bureau"
    assert d["params"] == {"stories": 30, "sections": 8}
    assert d["ts"] == int(
        datetime.fromisoformat("2026-07-31T05:10:54.133626-04:00").timestamp() * 1000)


def test_press_digest_is_idempotent_across_polls():
    """The tick recomputes this every 60s; the id must not multiply."""
    status = {"ok": True, "date": "2026-07-31",
              "generated_at": "2026-07-31T05:10:54.133626-04:00",
              "counts": {"stories": 30, "sections": 8}}
    first = server.press_status_to_dispatches(status)
    second = server.press_status_to_dispatches(status)
    assert first == second and len(first) == 1


def test_press_digest_absent_when_there_is_no_paper():
    assert server.press_status_to_dispatches({}) == {}
    assert server.press_status_to_dispatches({"ok": False}) == {}
    assert server.press_status_to_dispatches(
        {"ok": True, "date": None, "generated_at": None}) == {}
    # A readable date with an unparseable stamp must not fall back to "now" —
    # that would park a three-day-old edition at the top of today's Ledger.
    assert server.press_status_to_dispatches(
        {"ok": True, "date": "2026-07-31", "generated_at": "garbage"}) == {}


def test_bourse_events_map_validate_and_window():
    """The desk pre-times its own events; this side re-keys, maps kinds, and
    drops anything unknown, unstamped, or outside the feed window."""
    now = server.now_ms()
    items = [
        {"id": "briefing:2026-08-10", "kind": "briefing", "ts": now - 1000,
         "params": {"date": "2026-08-10", "orders": 3}},
        {"id": "canary:2026-08-10:BND", "kind": "canary_alarm", "ts": now - 2000,
         "params": {"sym": "BND", "date": "2026-08-10"}},
        {"id": "allclear:2026-08-11", "kind": "canary_clear", "ts": now - 3000,
         "params": {"date": "2026-08-11"}},
        {"id": "old:brief", "kind": "briefing",
         "ts": now - server.FEED_WINDOW_MS - 1, "params": {}},   # aged out
        {"id": "odd", "kind": "mystery", "ts": now, "params": {}},  # unknown kind
        {"kind": "briefing", "ts": now, "params": {}},              # no id
        {"id": "x", "kind": "briefing", "ts": None, "params": {}},  # no stamp
    ]
    out = server.bourse_events_to_dispatches(items, now)
    assert set(out) == {"bourse:briefing:2026-08-10",
                        "bourse:canary:2026-08-10:BND",
                        "bourse:allclear:2026-08-11"}
    d = out["bourse:briefing:2026-08-10"]
    assert d["kind"] == "bourse.briefing"
    assert d["origin"] == "bourse" and d["wing"] == "bureau"
    assert d["params"] == {"date": "2026-08-10", "orders": 3}
    assert out["bourse:canary:2026-08-10:BND"]["kind"] == "bourse.canary"
    assert out["bourse:allclear:2026-08-11"]["kind"] == "bourse.allclear"


def test_bourse_events_idempotent_and_empty_safe():
    now = server.now_ms()
    items = [{"id": "briefing:2026-08-10", "kind": "briefing", "ts": now,
              "params": {"date": "2026-08-10", "orders": 0}}]
    assert server.bourse_events_to_dispatches(items, now) == \
        server.bourse_events_to_dispatches(items, now)
    assert server.bourse_events_to_dispatches(None, now) == {}
    assert server.bourse_events_to_dispatches([], now) == {}


def test_anime_kind_classification():
    """completed -> completed; ABSENT kind -> premiere; unknown kind ->
    dropped (never defaulted into the premiere branch)."""
    now = server.now_ms()
    stamp = datetime.now().isoformat(timespec="seconds")
    items = [
        {"bgm_id": 1, "title": "A", "detected_at": stamp, "read": False,
         "kind": "completed", "eps_total": 12},
        {"bgm_id": 2, "title": "B", "detected_at": stamp, "read": False,
         "promoted": True},
        {"bgm_id": 3, "title": "C", "detected_at": stamp, "read": False,
         "kind": "someday-new-kind"},
        {"bgm_id": 4, "title": "D", "detected_at": stamp, "read": True},
    ]
    out = server.anime_notifications_to_dispatches(items, now)
    kinds = {did.split(":")[2]: d["kind"] for did, d in out.items()}
    assert kinds == {"1": "anime.completed", "2": "anime.premiere"}
    assert out[f"anime:notif:2:{stamp}"]["params"]["promoted"] is True


def test_naive_iso_is_machine_local():
    """The naive detected_at must parse as machine-local time (UTC+8 here);
    routing it through UTC would shift everything by 8 hours."""
    stamp = "2026-07-04T12:33:11"
    ms = server.naive_iso_to_ms(stamp)
    assert ms == int(datetime(2026, 7, 4, 12, 33, 11).timestamp() * 1000)
    assert server.naive_iso_to_ms("garbage") is None


def test_gs_ids_and_ts_units():
    events = [{"seq": 41, "modId": "123", "appId": 394360, "type": "updated",
               "ts": 1785300000, "detectedAt": 1785300100, "title": "Mod X"}]
    out = server.gs_events_to_dispatches(events, {"394360": "HOI4"})
    d = out["gs:41"]
    assert d["ts"] == 1785300100 * 1000          # detectedAt, epoch ms
    assert d["params"] == {"title": "Mod X", "game": "HOI4", "appId": 394360}
    assert d["url"].endswith("#/updates?mod=123")


def test_gs_downloaded_is_muted_but_the_bad_news_still_lands():
    """"downloaded" retells "updated" and ignores the cared flag, so the hall
    stays quiet about it. The two warnings must survive that muting."""
    def ev(seq, etype):
        return {"seq": seq, "modId": "9", "appId": 394360, "type": etype,
                "ts": 1785300000, "detectedAt": 1785300100, "title": "Mod"}
    out = server.gs_events_to_dispatches(
        [ev(1, "updated"), ev(2, "downloaded"), ev(3, "removed"),
         ev(4, "banned")], {"394360": "HOI4"})
    assert sorted(d["kind"] for d in out.values()) == [
        "mods.banned", "mods.removed", "mods.updated"]
    assert "gs:2" not in out


def test_gs_unknown_kind_is_dropped_not_muted():
    """A muted kind is a decision; an unknown kind is news. Keep them apart so
    a future Ground Station event type cannot vanish silently."""
    assert "downloaded" not in server.GS_EVENT_KINDS
    assert not server.GS_MUTED_KINDS & set(server.GS_EVENT_KINDS)
    out = server.gs_events_to_dispatches(
        [{"seq": 5, "modId": "9", "appId": 394360, "type": "someday-new-kind",
          "ts": 1785300000, "detectedAt": 1785300100}], {})
    assert out == {}


KIND_LITERAL = re.compile(r"[\"']((?:anime|mods|outreach|press)\.[a-z_]+)[\"']")


def relayed_kinds() -> set:
    """Every kind server.py can put on the wire, read out of its own source.

    Enumerated rather than hand-listed so that adding a kind and forgetting its
    headline fails here instead of on the Ledger.
    """
    src = Path(server.__file__).read_text(encoding="utf-8")
    return set(KIND_LITERAL.findall(src)) | set(server.GS_EVENT_KINDS.values())


def test_unread_signal_strings_exist_in_both_languages():
    """The dot carries no number, so its count lives only in the string that
    screen readers and the tooltip use. A missing translation silently drops
    the count for one language rather than showing a visible gap."""
    app_js = (Path(__file__).resolve().parent.parent
              / "static" / "js" / "app.js").read_text(encoding="utf-8")
    for key in ("unreadCount", "unreadCountOne"):
        assert app_js.count(f"{key}:") == 2, key   # en + zh
    assert app_js.count("'{n} new dispatches'") == 1
    assert app_js.count("'{n} 条新消息'") == 1


def test_nothing_marks_a_dispatch_read_except_the_reader():
    """Reading is per-dispatch and driven by the pointer resting on a card.

    The failure this guards is a regression to the old wholesale marking: any
    code path that stamps `atrium.lastVisit` forward again silently clears the
    whole feed, and the badge would go back to meaning "have you opened the
    drawer today" instead of "how much is still outstanding". The floor is
    read once at load and never written.
    """
    app_js = (Path(__file__).resolve().parent.parent
              / "static" / "js" / "app.js").read_text(encoding="utf-8")
    # store(k) reads, store(k, v) writes — the comma is the whole difference.
    assert app_js.count("store('atrium.lastVisit')") == 1, "read the floor once"
    assert "store('atrium.lastVisit'," not in app_js, "never re-stamp the floor"
    # Since the notice case became the Almanac the Ledger's plaques are the
    # only surface carrying a per-dispatch mark, so the dwell is armed once.
    assert app_js.count("armDwell(") == 2          # definition + plaque
    # Every unread decision goes through one predicate; a stray `ts > watermark`
    # comparison would ignore the read set and resurrect cleared dispatches.
    assert app_js.count("d.ts > watermark") == 1   # inside isNew() only


def test_the_stamp_is_the_only_wholesale_read_path():
    """One control clears the window, and it is a button the reader presses.

    The rule this guards is not "nothing may mark wholesale" — it is that
    nothing marks except the reader. So the stamp exists, and neither
    openLedger nor closeLedger may reach it: a drawer that clears its own
    column on the way past would put the badge back to meaning "have you
    opened this today".
    """
    app_js = (Path(__file__).resolve().parent.parent
              / "static" / "js" / "app.js").read_text(encoding="utf-8")
    html = (Path(__file__).resolve().parent.parent
            / "static" / "index.html").read_text(encoding="utf-8")
    assert 'id="mark-all"' in html
    # Both languages, or one of them silently falls back to English caps.
    for key in ("markAll", "markAllHint", "markAllDone"):
        assert app_js.count(f"{key}:") == 2, key
    # Every wholesale write goes through one path, and the single-dispatch
    # call is a one-element case of it rather than a second implementation.
    assert app_js.count("function markReadMany(") == 1
    assert "markReadMany([id]);" in app_js
    # The drawer never strikes on its own.
    for fn in ("function openLedger()", "function closeLedger()"):
        body = app_js.split(fn, 1)[1].split("\n}", 1)[0]
        assert "stampAll" not in body, fn
    # Inert must not be the disabled attribute: a disabled button drops focus
    # to the body the moment the last dispatch is struck, and the keyboard
    # reader loses the drawer. (The entrance disabling the hatch button is a
    # different thing — that one is unreachable, not idle.)
    stamp = html.split('id="mark-all"', 1)[1].split(">", 1)[0]
    assert "aria-disabled" in stamp and "disabled=" not in stamp.replace(
        "aria-disabled=", "")
    assert "btn.setAttribute('aria-disabled'" in app_js


def test_every_relayed_kind_has_a_headline_in_both_languages():
    """server.py and app.js drift apart easily — a dispatch kind with no i18n
    key renders as a blank detail line, which reads as a bug, not a mute."""
    app_js = (Path(__file__).resolve().parent.parent
              / "static" / "js" / "app.js").read_text(encoding="utf-8")
    kinds = relayed_kinds()
    # Every wing must be represented, or a regex that quietly stopped matching
    # would leave this test passing over an empty set.
    assert {k.split(".")[0] for k in kinds} == {"anime", "mods", "outreach", "press"}
    for kind in sorted(kinds):
        assert f"case '{kind}':" in app_js, kind
        assert app_js.count(f"'k.{kind}':") == 2, kind   # en + zh
    for muted in sorted(server.GS_MUTED_KINDS):
        assert f"k.mods.{muted}" not in app_js, muted


def test_ap_events_ids_and_ts_units():
    """Autopilot stamps epoch SECONDS; every dispatch carries milliseconds."""
    events = [
        {"seq": 7, "kind": "episode.landed", "ts": 1785300000,
         "params": {"show": "Show", "cour": "2026.07", "ep": 4,
                    "file": "x.mkv", "season": "Season 01"}},
        {"seq": 8, "kind": "show.subscribed", "ts": 1785300100,
         "params": {"title": "New", "bgm_id": 1, "group": "ANi"}},
        {"seq": 9, "kind": "show.imported", "ts": 1785300200,
         "params": {"title": "Movie", "bgm_id": 2, "hash": "cafe"}},
    ]
    out = server.anime_events_to_dispatches(events)
    landed = out["ap:7"]
    assert landed["ts"] == 1785300000 * 1000
    assert landed["kind"] == "anime.landed"
    imported = out["ap:9"]
    assert imported["kind"] == "anime.imported"


def test_autopilot_says_that_something_came_and_never_what():
    """The hall gives its name and says no more of what Autopilot
    looks after. No title, group, episode or season reaches the page."""
    now = server.now_ms()
    stamp = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    secret = {"title": "SECRET", "show": "SECRET", "group": "SECRET", "cour": "SECRET", "ep": "SECRET"}
    out = {}
    out.update(server.anime_events_to_dispatches(
        [{"seq": i, "kind": k, "ts": now // 1000, "params": secret}
         for i, k in enumerate(server.AP_EVENT_KINDS)]))
    out.update(server.anime_notifications_to_dispatches(
        [{"bgm_id": 1, "detected_at": stamp, "eps_total": 12, "kind": "completed", **secret},
         {"bgm_id": 2, "detected_at": stamp, "promoted": True, **secret}], now))
    out.update(server.anime_unresolved_to_dispatches([{"bgm_id": 3, "detected_at": stamp, **secret}]))
    out.update(server.anime_grace_to_dispatches({"grace_hours": 1, "shows": [
        {"bgm_id": 4, "status": "grace", "grace": {"expires": now / 1000}, **secret}]}))
    assert len(out) == len(server.AP_EVENT_KINDS) + 4
    assert "SECRET" not in repr(out)
    assert {k for d in out.values() for k in d["params"]} == {"promoted"}


def test_ap_events_missing_optionals_and_unknown_kind():
    """A batch release has no episode number and must still be announced;
    an unknown kind is dropped, never defaulted into a known branch."""
    events = [
        {"seq": 1, "kind": "episode.landed", "ts": 1785300000,
         "params": {"show": "Movie", "cour": "2026.07", "ep": None}},
        {"seq": 2, "kind": "show.subscribed", "ts": 1785300000,
         "params": {"title": "N", "group": None}},
        {"seq": 3, "kind": "someday.new.kind", "ts": 1785300000, "params": {}},
    ]
    out = server.anime_events_to_dispatches(events)
    assert set(out) == {"ap:1", "ap:2"}


def test_invites_local_day():
    # Fixture pinned to noon so a run near local midnight can't flake the
    # calendar-day comparison.
    noon = datetime.now().replace(hour=12, minute=0, second=0, microsecond=0)
    noon_ms = int(noon.timestamp() * 1000)
    panel = {"settings": {"dailyTarget": 15},
             "state": {"a": {"st": "invited", "invitedAt": noon_ms},
                       "b": {"st": "invited",
                             "invitedAt": noon_ms - 3 * 24 * 3600 * 1000},
                       "c": {"st": "todo"}}}
    out = server.outreach_invites_dispatch(panel, noon)
    (d,) = out.values()
    assert d["params"] == {"n": 1, "target": 15}
    assert d["ts"] == noon_ms


class _FakeResp:
    def __init__(self, payload):
        self._p = payload

    def raise_for_status(self):
        pass

    def json(self):
        return self._p


class _FakeGsFeed:
    """Mimics GS /api/feed semantics: NEWEST `limit` matching events per
    page; hasMore means OLDER matches remain."""

    def __init__(self, top_seq, limit=200):
        self.pool = list(range(1, top_seq + 1))
        self.limit = limit
        self.calls = 0

    async def get(self, url, **kw):
        self.calls += 1
        after = int((re.search(r"after_seq=(\d+)", url) or [0, 0])[1])
        m = re.search(r"before_seq=(\d+)", url)
        before = int(m[1]) if m else None
        match = [s for s in self.pool
                 if s > after and (before is None or s < before)]
        newest_first = sorted(match, reverse=True)
        page = newest_first[: self.limit]
        events = [{"seq": s, "modId": str(s), "appId": 1, "type": "updated",
                   "ts": 1785300000, "detectedAt": 1785300000,
                   "title": f"Mod {s}"} for s in page]
        return _FakeResp({"events": events,
                          "hasMore": len(newest_first) > self.limit,
                          "seq": self.pool[-1]})


def test_gs_pending_counts_what_its_page_lists():
    """An update Steam has seen but not downloaded is not on Ground Station's
    Awaiting Steam list, so the gate does not count it either."""
    state = {"games": [{"appId": 1, "updatesPending": 3}],
             "mods": [{"id": "a", "state": "update-unseen"},
                      {"id": "b", "state": "update-pending-launch"},
                      {"id": "c", "state": "up-to-date"},
                      {"id": "d"}]}
    assert server.gs_awaiting(state) == 1
    assert server.gs_awaiting({}) == 0


def test_gs_catchup_pages_backwards_newest_first():
    """>limit backlog must be fully recovered despite newest-first pages."""
    fake = _FakeGsFeed(top_seq=450)
    events = asyncio.run(server._gs_catchup(fake, 50))
    got = {e["seq"] for e in events}
    assert got == set(range(51, 451)), (min(got), max(got), len(got))
    assert fake.calls == 2  # 400 events at limit=200 → exactly two pages


def test_gs_catchup_no_backlog():
    fake = _FakeGsFeed(top_seq=30)
    events = asyncio.run(server._gs_catchup(fake, 30))
    assert events == []


class _FakeApFeed:
    """Mimics Autopilot /api/events: OLDEST `limit` matching events per page;
    hasMore means NEWER matches remain (the mirror image of the GS feed)."""

    def __init__(self, top_seq, limit=200):
        self.pool = list(range(1, top_seq + 1))
        self.limit = limit
        self.calls = 0

    async def get(self, url, **kw):
        self.calls += 1
        after = int((re.search(r"after_seq=(\d+)", url) or [0, 0])[1])
        limit = int((re.search(r"limit=(\d+)", url) or [0, self.limit])[1])
        match = [s for s in self.pool if s > after]
        page = match[:limit]
        now_s = server.now_ms() // 1000
        events = [{"seq": s, "kind": "episode.landed", "ts": now_s - 60,
                   "params": {"show": f"Show {s}", "cour": "2026.07", "ep": s}}
                  for s in page]
        return _FakeResp({"events": events, "hasMore": len(match) > limit,
                          "seq": self.pool[-1] if self.pool else 0})


def test_ap_catchup_pages_forward_oldest_first():
    """>limit backlog must be fully recovered walking the cursor forward."""
    fake = _FakeApFeed(top_seq=450)
    events, caught_up = asyncio.run(server._ap_catchup(fake, 50))
    got = {e["seq"] for e in events}
    assert got == set(range(51, 451)), (min(got), max(got), len(got))
    assert fake.calls == 2  # 400 events at limit=200 → exactly two pages
    assert caught_up is True


def test_ap_catchup_no_backlog():
    fake = _FakeApFeed(top_seq=30)
    assert asyncio.run(server._ap_catchup(fake, 30)) == ([], True)


@contextmanager
def _fresh_process(source: str, cursor: int):
    """A process that has just started: cursor loaded from disk, hall empty."""
    src = server.SOURCES[source]
    saved_groups, saved_cursors = src.groups, dict(server._cursors)
    saved_warm = set(server._warmed)
    real_save = server.save_cursors
    src.groups = {}
    server._warmed.clear()
    server._cursors.clear()
    server._cursors[{"autopilot": "ap_seq", "groundstation": "gs_seq"}[source]] = cursor
    server.save_cursors = lambda: None
    try:
        yield src
    finally:
        server.save_cursors = real_save
        src.groups = saved_groups
        server._cursors.clear()
        server._cursors.update(saved_cursors)
        server._warmed.clear()
        server._warmed.update(saved_warm)


def test_ap_restart_refills_the_hall_it_already_consumed():
    """The cursor records what was consumed, not what is on display.

    Dispatches live in memory and the cursor lives on disk, so after a restart
    the catch-up finds nothing and the Ledger comes up blank over events that
    are still in Autopilot's own file. Restarting at 13:20 on 2026-07-31 wiped
    that morning exactly this way.
    """
    fake = _FakeApFeed(top_seq=10)
    with _fresh_process("autopilot", cursor=10) as src:
        asyncio.run(server._ap_events(fake))
        assert set(src.groups.get("events", {})) == {f"ap:{n}" for n in range(1, 11)}
        assert server._cursors["ap_seq"] == 10   # cursor must not move backwards


def test_ap_second_tick_does_not_refetch():
    """Warming is once per process — after that the cursor rules again."""
    fake = _FakeApFeed(top_seq=10)
    with _fresh_process("autopilot", cursor=10):
        asyncio.run(server._ap_events(fake))
        calls_after_warm = fake.calls
        asyncio.run(server._ap_events(fake))
        # Only the one-line head probe, no second backfill.
        assert fake.calls == calls_after_warm + 1


def test_ap_catchup_reports_a_short_walk():
    """Page cap hit → caught_up False, so the caller must not jump the cursor
    to the server's head and skip the tail it never read."""
    fake = _FakeApFeed(top_seq=10_000)
    events, caught_up = asyncio.run(server._ap_catchup(fake, 0))
    assert caught_up is False
    assert len(events) == server.AP_MAX_PAGES * 200


def test_ap_advance_parks_on_what_was_ingested_after_a_short_walk():
    saved = dict(server._cursors)
    try:
        server._cursors.clear()
        events = [{"seq": n} for n in range(1, 51)]
        real_save, server.save_cursors = server.save_cursors, lambda: None
        try:
            server._ap_advance(events, head=9000, caught_up=False)
            assert server._cursors["ap_seq"] == 50, server._cursors
            server._ap_advance(events, head=9000, caught_up=True)
            assert server._cursors["ap_seq"] == 9000
        finally:
            server.save_cursors = real_save
    finally:
        server._cursors.clear()
        server._cursors.update(saved)


def test_ap_backfill_drops_events_outside_the_window():
    """Cold start must not dump a month of history into the ledger."""
    fake = _FakeApFeed(top_seq=3)
    old_s = server.now_ms() // 1000 - 30 * 24 * 3600

    async def get(url, **kw):
        resp = await _FakeApFeed.get(fake, url, **kw)
        resp._p["events"][0]["ts"] = old_s        # age out exactly one
        return resp

    fake.get = get
    events, caught_up = asyncio.run(server._ap_backfill_recent(fake))
    assert [e["seq"] for e in events] == [2, 3]
    assert caught_up is True


@contextmanager
def _offline_ledger(payload, cursor):
    """Run _ap_offline_fallback against a fixture: no disk read, no disk write,
    and the module's live source/cursor state restored afterwards."""
    src = server.SOURCES["autopilot"]
    saved_groups = src.groups
    saved_cursors = dict(server._cursors)
    real_read, real_save = server.read_json_safe, server.save_cursors
    path = server.AP_DATA_DIR / "events.json"
    src.groups = {}
    server._cursors.clear()
    if cursor is not None:
        server._cursors["ap_seq"] = cursor
    server.read_json_safe = lambda p: payload if p == path else real_read(p)
    server.save_cursors = lambda: None
    try:
        yield src
    finally:
        server.read_json_safe, server.save_cursors = real_read, real_save
        src.groups = saved_groups
        server._cursors.clear()
        server._cursors.update(saved_cursors)


def _ledger(seq, seqs):
    now_s = server.now_ms() // 1000
    return {"version": 1, "seq": seq, "events": [
        {"seq": n, "kind": "episode.landed", "ts": now_s - 60,
         "params": {"show": f"S{n}", "cour": "2026.07", "ep": n}} for n in seqs]}


def test_ap_offline_fallback_only_takes_events_past_the_cursor():
    with _offline_ledger(_ledger(3, [1, 2, 3]), cursor=1) as src:
        server._ap_offline_fallback()
        assert set(src.groups["events"]) == {"ap:2", "ap:3"}
        assert server._cursors["ap_seq"] == 3


def test_ap_offline_fallback_resyncs_after_a_reset():
    """events.json deleted and rebuilt → file seq < cursor. Keeping the old
    cursor would stall the feed forever, because ap:<seq> ids restart too."""
    with _offline_ledger(_ledger(2, [1, 2]), cursor=99) as src:
        src.groups["events"] = {"ap:99": {"id": "ap:99", "ts": 0}}
        server._ap_offline_fallback()
        assert set(src.groups["events"]) == {"ap:1", "ap:2"}, src.groups["events"]
        assert server._cursors["ap_seq"] == 2


def test_ap_offline_fallback_cold_start_honours_the_window():
    payload = _ledger(2, [1, 2])
    payload["events"][0]["ts"] = server.now_ms() // 1000 - 30 * 24 * 3600
    with _offline_ledger(payload, cursor=None) as src:
        server._ap_offline_fallback()
        assert set(src.groups["events"]) == {"ap:2"}
        assert server._cursors["ap_seq"] == 2


def test_ap_offline_fallback_survives_a_missing_file():
    with _offline_ledger(None, cursor=5) as src:
        server._ap_offline_fallback()
        assert src.groups == {}
        assert server._cursors["ap_seq"] == 5


def test_works_payload_nulls_through():
    """A machine with no psutil, no card and no baseline yet is a normal
    machine: every reading is optional and none of them may throw."""
    out = server.works_payload(None, None, None, None, None, 12, None)
    assert out["cpu"] is None and out["gpu"] is None and out["net"] is None
    assert out["mem"] is None and out["disk"] is None
    assert out["hub_uptime_s"] == 12 and out["host_uptime_s"] is None


def test_works_payload_shapes_readings():
    gib = 1024 ** 3
    out = server.works_payload(
        cpu=(23.4, 16, 32),
        mem=(48 * gib, 128 * gib),
        gpu={"name": "RTX 5090", "used_mb": 8192.0, "total_mb": 32768.0,
             "util_pct": 11.0},
        net=(12_500_000.0, 12_500_000.0),   # 25 MB/s of a 125 MB/s dial
        disk=(20000 * gib, 15000 * gib),
        hub_up=3600, host_up=90000)
    # Physical cores and logical threads travel apart: the dial used to call
    # a 16-core, 32-thread part "32 cores".
    assert out["cpu"] == {"pct": 23.4, "cores": 16, "threads": 32}
    assert out["mem"]["pct"] == 37.5 and out["mem"]["total_gb"] == 128.0
    assert out["gpu"]["pct"] == 25.0 and out["gpu"]["used_gb"] == 8.0
    assert out["net"]["pct"] == 20.0 and out["net"]["down_mbs"] == 12.5
    # The disk dial reads USED, not free — a full drive deflects, like every
    # other instrument on the board.
    assert out["disk"]["pct"] == 25.0 and out["disk"]["free_gb"] == 15000.0


def test_works_pct_clamps_to_the_engraved_face():
    assert server.pct(150, 100) == 100.0     # a needle cannot leave the dial
    assert server.pct(-5, 100) == 0.0
    assert server.pct(1, 0) is None          # no scale, no reading
    assert server.pct(None, 100) is None


def test_cpu_reading_does_not_depend_on_the_calling_thread():
    """psutil keeps cpu_percent's baseline per thread and /api/works samples
    on whichever pool worker is free, so a fresh worker read 0% on a busy
    machine. The mark is the module's now: any thread reads the same window."""
    import threading
    import time
    from collections import namedtuple
    if server.psutil is None:
        return
    Times = namedtuple("scputimes", "user system idle")
    saved = (server._cpu_mark, server._cpu_last, server.psutil.cpu_times)
    try:
        server._cpu_mark = (time.monotonic() - 5, Times(100.0, 50.0, 850.0))
        server.psutil.cpu_times = lambda: Times(160.0, 70.0, 870.0)  # 80 of 100 busy
        got = []
        worker = threading.Thread(target=lambda: got.append(server.read_cpu()))
        worker.start()
        worker.join()
        assert got == [80.0], got
        # A second read inside the minimum window repeats the reading rather
        # than diffing two marks a few ticks apart.
        server.psutil.cpu_times = lambda: Times(160.5, 70.0, 870.0)
        assert server.read_cpu() == 80.0
    finally:
        server._cpu_mark, server._cpu_last, server.psutil.cpu_times = saved


def test_grace_ts_deterministic():
    overview = {"grace_hours": 0.5, "shows": [
        {"bgm_id": 9, "title": "G", "status": "grace",
         "grace": {"expires": 1785400000}}]}
    out = server.anime_grace_to_dispatches(overview)
    d = out["anime:grace:9"]
    assert d["ts"] == int((1785400000 - 1800) * 1000)


def _overview_synced(minutes_ago: float, qb_ok: bool = True):
    stamp = datetime.now() - timedelta(minutes=minutes_ago)
    return {"last_sync": stamp.strftime("%Y-%m-%d %H:%M:%S"), "qb_ok": qb_ok}


def test_stalled_daemon_reaches_the_ledger():
    """The failure of 2026-09-04: the watch daemon died, the panel it does not
    live in kept answering, and the staleness was only ever a lamp tooltip."""
    now = server.now_ms()
    out = server.anime_health_to_dispatches(_overview_synced(43 * 60), now)
    d = next(iter(out.values()))
    assert d["kind"] == "autopilot.stalled"
    assert d["params"]["hours"] == 43
    # Timestamped NOW, not at onset: an outage must not bury its own warning
    # deeper the longer it lasts.
    assert d["ts"] == now


def test_a_healthy_daemon_says_nothing():
    now = server.now_ms()
    assert server.anime_health_to_dispatches(_overview_synced(3), now) == {}
    # No last_sync at all (log rotated away, daemon never ran here) is not
    # evidence of a stall — it is absence of evidence, and must stay quiet.
    assert server.anime_health_to_dispatches({"qb_ok": True}, now) == {}


def test_a_stall_keeps_one_id_but_a_second_stall_earns_a_new_one():
    """One outage is one strikeable line; the reader who struck the last one
    must still be told about the next."""
    now = server.now_ms()
    first = _overview_synced(43 * 60)
    assert (set(server.anime_health_to_dispatches(first, now)) ==
            set(server.anime_health_to_dispatches(first, now + 300_000)))
    assert not server.anime_health_to_dispatches(_overview_synced(3), now)
    assert (set(server.anime_health_to_dispatches(_overview_synced(30), now)) !=
            set(server.anime_health_to_dispatches(first, now)))


def test_a_dead_qbittorrent_yields_to_a_dead_daemon():
    """Both true at once means the daemon is not running to notice qB either.
    Reporting the downstream symptom would point the reader at the wrong box."""
    now = server.now_ms()
    out = server.anime_health_to_dispatches(_overview_synced(43 * 60, qb_ok=False), now)
    assert [d["kind"] for d in out.values()] == ["autopilot.stalled"]
    out = server.anime_health_to_dispatches(_overview_synced(3, qb_ok=False), now)
    assert out["autopilot:qb-down"]["kind"] == "autopilot.qb_down"


def _show(when: datetime, airing: bool = True) -> dict:
    return {"airing_at": int(when.timestamp()), "airing": airing}


def test_airing_today_walks_each_weekly_slot_forward():
    """airing_at is episode 1's slot. Comparing it with today only caught
    premieres: on Thursday 2026-09-24 four Thursday shows read as none."""
    thu = datetime(2026, 9, 24, 12, 0)
    shows = [
        _show(datetime(2026, 7, 2, 11, 30)),          # a Thursday, weeks ago
        _show(datetime(2025, 10, 2, 9, 0)),           # a Thursday, a year ago
        _show(datetime(2026, 7, 9, 23, 41)),          # late Thursday slot
        _show(datetime(2026, 7, 5, 10, 0)),           # a Sunday show
        _show(datetime(2026, 7, 2, 11, 30), airing=False),   # finished
        {"airing_at": None, "airing": True},          # dated, not timed
    ]
    assert server.anime_airing_today(shows, thu) == 3
    assert server.anime_airing_today(shows, datetime(2026, 9, 27, 8)) == 1
    assert server.anime_airing_today(shows, datetime(2026, 9, 25, 8)) == 0


def test_airing_today_follows_the_date_while_the_overview_fails(monkeypatch, caplog):
    """2026-12-21: Autopilot answered /api/overview with a 500 while
    qBittorrent was down, and Sunday's count stood on the gate all Monday."""
    class Clock(datetime):
        at = datetime(2026, 12, 20, 12)

        @classmethod
        def now(cls, tz=None):
            return cls.at

    class Resp:
        def raise_for_status(self):
            pass

        def json(self):
            return {"shows": [_show(datetime(2026, 10, 4, 10)),      # Sundays
                              _show(datetime(2026, 10, 6, 10))],     # Tuesdays
                    "notifications": [], "seq": 0, "events": []}

    class Panel:
        overview_down = False

        async def get(self, url, **kw):
            if self.overview_down and url.endswith("/api/overview"):
                raise server.httpx.HTTPError("500")
            return Resp()

    src, panel = server.SOURCES["autopilot"], Panel()
    monkeypatch.setattr(server, "datetime", Clock)
    monkeypatch.setattr(server, "save_cursors", lambda: None)
    monkeypatch.setattr(server, "_cursors", {"ap_seq": 0})
    monkeypatch.setattr(server, "_ap_shows", [])
    monkeypatch.setattr(server, "_ap_overview_error", None)
    for name in ("stat", "groups", "state", "note", "note_slow", "latency_ms"):
        monkeypatch.setattr(src, name, getattr(src, name))
    src.groups = {}
    asyncio.run(server.tick_autopilot_slow(panel))
    assert src.stat == {"watching": 2, "airing": 1}
    panel.overview_down, Clock.at = True, datetime(2026, 12, 21, 12)
    for _ in range(3):
        asyncio.run(server.tick_autopilot_slow(panel))
        asyncio.run(server.tick_autopilot(panel))
    assert src.stat == {"watching": 2, "airing": 0}
    assert caplog.text.count("autopilot overview failed") == 1


def test_the_bell_counts_shows_with_something_left_to_watch(monkeypatch):
    """The owner, 2026-12-22: the number is how many shows have an unwatched
    episode, only. Shows and not episodes, and never a guess: what Autopilot
    has not read yet, or cannot, leaves the last number standing."""
    def show(ready, cold=False):
        return {"ready": ready, "cold": cold, "missing": 3, "fetching": 1}

    class Resp:
        def __init__(self, body):
            self.body = body

        def raise_for_status(self):
            pass

        def json(self):
            return self.body

    class Panel:
        async def get(self, url, **kw):
            assert url.endswith("/api/progress")
            if self.body is None:
                raise server.httpx.HTTPError("500")
            return Resp(self.body)

    src, panel = server.SOURCES["autopilot"], Panel()
    monkeypatch.setattr(src, "stat", {})
    for name, value in (("_ap_shows", []), ("_ap_ready", {}), ("_ap_cold_reads", 0), ("_ap_waiting", None)):
        monkeypatch.setattr(server, name, value)

    def read(body):
        panel.body = body
        asyncio.run(server.tick_autopilot_waiting(panel))
        return src.stat.get("waiting")

    assert read({"shows": {"1": show(0, True), "2": show(1)}}) is None      # just started: not known yet
    assert read({"shows": {"1": show(4), "2": show(1), "3": show(0)}, "qb_ok": True, "qb_known": True}) == 2
    assert read({"shows": {"1": show(0, True), "2": show(0, True), "3": show(0, True)}}) == 2
    assert read(None) == 2                                                  # no answer
    assert read({"shows": {}, "code": "no_token"}) == 2
    assert read({"shows": {"1": show(0), "2": show(0)}, "qb_known": False}) == 2
    assert read({"shows": {"1": show(3), "2": show(0), "3": show(0)}}) == 1  # one was watched to the end
    for _ in range(server.AP_COLD_READS - 1):                               # one that never answers
        assert read({"shows": {"1": show(1), "3": show(2), "4": show(0, True)}}) == 1
    assert read({"shows": {"1": show(1), "3": show(2), "4": show(0, True)}}) == 2
    assert read({"shows": {"1": show(0)}}) == 0


def test_a_premiere_counts_only_on_its_own_day():
    first = datetime(2026, 10, 1, 21, 0)
    shows = [_show(first, airing=False)]   # not on the air yet
    assert server.anime_airing_today(shows, datetime(2026, 10, 1, 9)) == 1
    assert server.anime_airing_today(shows, datetime(2026, 9, 24, 9)) == 0


class _FailingClient:
    def __init__(self, exc):
        self.exc = exc

    async def get(self, url, **kw):
        raise self.exc


def test_a_slow_service_stays_lit_and_a_refused_one_goes_dark():
    """A timeout means the service took the connection: it is running. DARK
    told the reader to launch a second Ground Station onto a taken port."""
    src = server.SOURCES["arsenal"]
    saved = (src.state, src.latency_ms, src.note, dict(src.stat), src.last_error)
    try:
        src.state, src.stat = "open", {"tools": 3}
        asyncio.run(server.tick_arsenal(
            _FailingClient(server.httpx.ReadTimeout("slow"))))
        assert (src.state, src.note, src.latency_ms) == ("open", "slow", None)
        assert src.stat == {"tools": 3}      # a slow gate keeps its figure
        asyncio.run(server.tick_arsenal(
            _FailingClient(server.httpx.ConnectError("refused"))))
        assert (src.state, src.note) == ("dark", None)
        assert src.stat == {}
    finally:
        (src.state, src.latency_ms, src.note, src.stat, src.last_error) = saved


def test_a_closed_port_has_time_to_be_refused():
    """Windows refuses a closed local port only after ~2 s of retries. Inside
    a 2 s connect budget that arrived as a timeout, which now means "slow"."""
    assert server.CONNECT_TIMEOUT_S >= 2 * server.HTTP_TIMEOUT_S


def test_only_links_and_scripts_are_stamped():
    """The SVG <image> tiles share their files with the stylesheets, which ask
    by the plain URL. A stamped copy downloaded every texture twice."""
    html = (Path(server.__file__).resolve().parent / "static" / "index.html"
            ).read_text(encoding="utf-8")
    refs = [m.group(2) for m in server._ASSET_REF.finditer(html)]
    assert "/static/css/atrium.css" in refs and "/static/js/app.js" in refs
    assert not [r for r in refs if "/assets/tex/" in r], refs


def test_the_hall_asks_for_a_process_of_its_own():
    """Every port of 127.0.0.1 is one site to a browser, so a service opened
    from an arch ran on the hall's own thread and held it still whenever it
    was busy. The answer "not modified" says so too: it is what a returning
    reader gets."""
    from types import SimpleNamespace
    page = Path(server.__file__).resolve().parent / "static" / "index.html"
    first = server._serve_page(page, SimpleNamespace(headers={}))
    again = server._serve_page(page, SimpleNamespace(headers={"if-none-match": first.headers["etag"]}))
    assert again.status_code == 304
    assert [r.headers["origin-agent-cluster"] for r in (first, again)] == ["?1", "?1"]


if __name__ == "__main__":
    failures = 0
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            try:
                fn()
                print(f"  ok  {name}")
            except Exception as exc:   # any exception is a FAIL, not an abort
                failures += 1
                print(f"FAIL  {name}: {exc!r}")
                traceback.print_exc()
    sys.exit(1 if failures else 0)
