"""Tau Ceti HIIT: the hub's copy of the training log (tauceti.py), its routes,
and that the page and the hub merge two copies the same way.

    python tests/test_tauceti.py
"""
import asyncio
import json
import logging
import os
import random
import re
import subprocess
import sys
import tempfile
import time
import traceback
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import tauceti as T  # noqa: E402

PAGE = ROOT / "static" / "tauceti" / "index.html"


def _run(when: datetime, w="tabata", **kw):
    t = int(when.timestamp() * 1000)
    return {"t": t, "s": t - 1800_000, "w": w, "lv": 4, "x": 1000, "b": 900,
            "rk": 0, "f": 1, "cl": 40, "nw": 40, "bs": 40, "pz": 0, "sk": 0,
            "ex": 0, "c": 0, "fc": 0, "d": 0, **kw}


def _log(rng: random.Random) -> dict:
    """A made-up log, junk included, from a small pool so two logs overlap."""
    base = datetime(2026, 12, 1, 18, 0)
    d = {"v": 1, "runs": {}, "open": {}, "eq": {}, "ctr": {}, "fx": {}}
    for i in rng.sample(range(12), rng.randint(0, 9)):
        d["runs"][f"run{i:03d}"] = _run(base + timedelta(days=i), x=1000 + i)
    for i in rng.sample(range(1, 9), rng.randint(0, 6)):
        d["open"][f"th0{i}"] = 1
    for i in rng.sample(range(1, 6), rng.randint(0, 4)):
        d["fx"][f"f0{i}"] = 1_797_000_000_000 + rng.randint(0, 10**9)
    d["eq"] = {"th": f"th0{rng.randint(0, 9)}", "sk": f"sk0{rng.randint(0, 9)}"}
    d["eqT"] = 1_797_000_000_000 + rng.randint(0, 10**9)
    d["ctr"] = {"spin": rng.randint(0, 5000)}
    if rng.random() < .5:
        d["runs"]["BAD ID"] = _run(base)
        d["runs"]["nota"] = "run"
        d["runs"]["wild"] = {"t": "1700000000000", "x": 9e9, "cl": -4, "w": 7,
                             "c": None, "lv": "NaN", "d": 1.5, "f": "yes"}
        d["ctr"]["Not-A-Key"] = 4
        d["fx"]["zz"] = 4
        d["eq"]["sk"] = "th01"
        d["surprise"] = {"deep": []}
    return d


def test_merging_is_the_same_in_any_order():
    rng = random.Random(7)
    for _ in range(300):
        a, b, c = (T.clean(_log(rng)) for _ in range(3))
        ab, ba = T.merge(a, b), T.merge(b, a)
        assert T.canon(ab) == T.canon(ba)
        assert T.canon(T.merge(ab, c)) == T.canon(T.merge(a, T.merge(b, c)))
        assert T.canon(T.merge(ab, a)) == T.canon(ab), "meeting twice changed the log"
        assert set(ab["runs"]) == set(a["runs"]) | set(b["runs"]), "a session was lost"
        assert set(ab["open"]) == set(a["open"]) | set(b["open"])
        assert set(ab["fx"]) == set(a["fx"]) | set(b["fx"])
        assert ab["ctr"]["spin"] == max(a["ctr"]["spin"], b["ctr"]["spin"])


def test_the_page_and_the_hub_merge_alike():
    """The page's own psClean and psMerge, cut out of the page and run under
    node over the same logs. A rule changed on one side alone fails here."""
    page = PAGE.read_text(encoding="utf-8")

    def cut(start, end):
        i = page.index(start)
        return page[i:page.index(end, i)]
    js = (cut("const EMPTY=", "let PS=") + cut("const num=", "function canon(") + cut("function canon(", "function psLoad(")
          + "const two=n=>String(n).padStart(2,'0');const RWI={},CATS={th:1,sk:1};"
            "for(const c of ['th','sk'])for(let i=0;i<30;i++)RWI[c+two(i)]={c};"
            "const L=JSON.parse(require('fs').readFileSync(0,'utf8'));"
            "console.log(JSON.stringify(L.map(([a,b])=>canon(psMerge(psClean(a),psClean(b))))))")
    rng = random.Random(11)
    pairs = [[_log(rng), _log(rng)] for _ in range(200)]
    out = subprocess.run(["node", "-e", js], input=json.dumps(pairs), capture_output=True,
                         text=True, encoding="utf-8", timeout=60)
    assert out.returncode == 0, out.stderr[-600:]
    for (a, b), theirs in zip(pairs, json.loads(out.stdout), strict=True):
        ours = T.merge(T.clean(a), T.clean(b))
        assert json.loads(theirs) == ours, (theirs, T.canon(ours))
        assert theirs == T.canon(ours)


def test_the_page_plans_the_same_week():
    page = PAGE.read_text(encoding="utf-8")
    plan = json.loads(re.search(r"const PLAN=(\[[^\]]*\])", page).group(1).replace("'", '"'))
    assert tuple(plan) == T.PLAN
    app = (ROOT / "static" / "js" / "app.js").read_text(encoding="utf-8")
    for w in T.PLAN:
        assert app.count(f"'run.{w}':") == 2, f"{w} is not named in both languages"


def test_the_book_never_loses_a_session():
    # server.py logs to the hub's own hub.log from the moment it is imported.
    # The log broken below on purpose is not news for whoever reads that.
    logging.disable(logging.CRITICAL)
    try:
        _a_book_through_its_troubles()
    finally:
        logging.disable(logging.NOTSET)


def _a_book_through_its_troubles():
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp) / "tauceti"
        now = datetime.now()
        book = T.Book(folder)
        assert book.read() == T.empty()
        _, new = book.merge_in({"runs": {"aaaa": _run(now)}})
        assert new
        _, new = book.merge_in({"runs": {"aaaa": _run(now)}})
        assert not new
        # an empty copy, or a wrecked one, takes nothing out
        book.merge_in({})
        book.merge_in({"runs": None, "open": 4})
        book.merge_in({"runs": {"bbbb": _run(now, "arms")}})
        assert set(T.Book(folder).read()["runs"]) == {"aaaa", "bbbb"}
        # the day's first state is kept beside it
        assert len(list((folder / "backup").glob("*.json"))) == 1
        # a log that does not parse is set aside, and the backup is read
        (folder / "state.json").write_text('{"runs": {', encoding="utf-8")
        assert set(T.Book(folder).read()["runs"]) == {"aaaa"}
        assert len(list(folder.glob("state.broken-*.json"))) == 1


def test_an_unreadable_book_is_not_an_empty_one():
    """A folder where the file should be stands in for a locked file: the
    read must fail out loud, so nothing is written over it."""
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "state.json").mkdir()
        book = T.Book(Path(tmp))
        try:
            book.merge_in({"runs": {"aaaa": _run(datetime.now())}})
        except OSError:
            pass
        else:
            raise AssertionError("an unreadable log was taken for an empty one")


def test_the_bell_rings_until_todays_session_is_in():
    noon = datetime(2026, 12, 22, 12, 0)              # a Tuesday
    past = {f"day{i}": _run(noon.replace(hour=18) - timedelta(days=i)) for i in range(1, 5)}
    log = T.clean({"runs": past})
    r = T.reading(log, noon)
    assert (r["plan"], r["call"], r["done"], r["streak"]) == ("arms", 1, "", 4)
    # from the hour training usually starts (17:30 here) it calls once more
    assert T.reading(log, noon.replace(hour=17, minute=29))["call"] == 1
    assert T.reading(log, noon.replace(hour=17, minute=30))["call"] == 2
    # a run given up before half of it is no session
    half = _run(noon, "core", f=0, cl=19, nw=40)
    assert T.reading(T.clean({"runs": {**past, "half": half}}), noon)["call"] == 1
    # any session answers it, planned or not, and a half cleared one counts
    half["cl"] = 20
    r = T.reading(T.clean({"runs": {**past, "half": half}}), noon)
    assert (r["call"], r["done"], r["streak"]) == (0, "core", 5)
    # and midnight hangs it out again
    r = T.reading(T.clean({"runs": {**past, "half": half}}), noon + timedelta(days=1))
    assert (r["plan"], r["call"], r["streak"]) == ("lower", 1, 5)


def test_a_new_log_reads_without_a_session():
    r = T.reading(T.empty(), datetime(2026, 12, 20, 23, 0))
    assert r == {"plan": "core", "call": 1, "done": "", "streak": 0, "tier": 0}


def test_tiers_are_the_pages():
    assert [T.tier(x) for x in (0, 471, 472, 965, 966)] == [0, 0, 1, 1, 2]
    assert T.tier(10**9) == 100


def test_the_phone_is_behind_until_it_holds_the_same_log():
    with tempfile.TemporaryDirectory() as tmp:
        phone = T.Phone(Path(tmp) / "tauceti")
        log = T.clean({"runs": {"aaaa": _run(datetime.now())}})
        assert phone.status(log) == {"at": None, "pending": True}
        phone.met(log, 1_797_000_000_000)
        assert phone.status(log) == {"at": 1_797_000_000_000, "pending": False}
        more = T.merge(log, T.clean({"runs": {"bbbb": _run(datetime.now(), "arms")}}))
        assert phone.status(more)["pending"]


def test_a_carrier_that_stopped_is_said_on_the_arch():
    """A phone that never synced is no fault; one that did and then went
    quiet for half a day is, and the arch stays open either way."""
    import server
    src = server.SOURCES["tauceti"]
    kept = (server.TAUCETI_BOOK, server.TAUCETI_PHONE, src.stat, src.state, src.note)
    with tempfile.TemporaryDirectory() as tmp:
        server.TAUCETI_BOOK = T.Book(Path(tmp) / "t")
        server.TAUCETI_PHONE = T.Phone(Path(tmp) / "t")
        try:
            for ago_h, note in ((None, None), (1, None), (11, None), (13, "phone_late")):
                if ago_h is not None:
                    server.TAUCETI_PHONE.met(server.TAUCETI_BOOK.read(), server.now_ms() - ago_h * 3600_000)
                asyncio.run(server.tick_tauceti())
                assert (src.state, src.note) == ("open", note), ago_h
        finally:
            server.TAUCETI_BOOK, server.TAUCETI_PHONE, src.stat, src.state, src.note = kept


def test_only_the_hubs_own_page_may_write():
    """No route replaces the log, and a page of another site cannot merge
    into it: a form's content types are refused, and so is its origin."""
    import httpx
    import server

    async def go():
        with tempfile.TemporaryDirectory() as tmp:
            keep = server.TAUCETI_BOOK, server.TAUCETI_PHONE
            server.TAUCETI_BOOK = T.Book(Path(tmp) / "t")
            server.TAUCETI_PHONE = T.Phone(Path(tmp) / "t")
            try:
                tr = httpx.ASGITransport(app=server.app)
                async with httpx.AsyncClient(transport=tr, base_url="http://127.0.0.1") as c:
                    url, js = "/api/tauceti/state", {"content-type": "application/json"}
                    log = json.dumps({"runs": {"aaaa": _run(datetime.now())}})
                    for path in (url, "/api/tauceti/phone"):
                        assert (await c.post(path, content=log)).status_code == 415
                        assert (await c.post(path, content=log, headers={"content-type": "text/plain"})).status_code == 415
                        assert (await c.post(path, content=log, headers={**js, "origin": "https://example.com"})).status_code == 403
                        assert (await c.post(path, content=log, headers={**js, "origin": "null"})).status_code == 403
                        assert (await c.post(path, content="[1]", headers=js)).status_code == 400
                        assert (await c.post(path, content="{", headers=js)).status_code == 400
                    assert (await c.get(url)).json()["state"] == T.empty(), "a refused write was kept"
                    big = await c.post(url, content=b" " * (T.MAX_BODY + 1), headers=js)
                    assert big.status_code == 413
                    ok = await c.post(url, content=log, headers={**js, "origin": f"http://127.0.0.1:{server.PORT}"})
                    assert ok.status_code == 200 and set(ok.json()["state"]["runs"]) == {"aaaa"}
                    assert ok.json()["phone"] == {"at": None, "pending": True}
                    assert server.SOURCES["tauceti"].stat["call"] == 0, "the bell was not answered at once"
                    met = await c.post("/api/tauceti/phone", content=log, headers=js)
                    assert met.json()["phone"]["pending"] is False
                    page = await c.get("/tauceti/")
                    assert page.status_code == 200 and "<title>Tau Ceti HIIT</title>" in page.text
                    assert (await c.get("/tauceti")).headers["location"] == "/tauceti/"
            finally:
                server.TAUCETI_BOOK, server.TAUCETI_PHONE = keep
    asyncio.run(go())


def test_the_carrier_hands_the_phone_the_union():
    """scripts/tauceti_sync.py over a stand-in hub: nothing to do when the
    copies match, the union and the version it was read at when they do not,
    and one line instead of a traceback when something is wrong."""
    sys.path.insert(0, str(ROOT / "scripts"))
    import tauceti_sync as C
    now = datetime.now()
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        book, phone = T.Book(tmp / "t"), T.Phone(tmp / "t")

        def send(path, log):
            state, _ = book.merge_in(log)
            if path.endswith("/phone"):
                phone.met(T.clean(log), 5)
            return {"state": state, "phone": phone.status(state)}
        keep, C.send, C.OUT = (C.send, C.OUT), send, tmp / "out" / "for-phone.json"
        try:
            doc = tmp / "doc.txt"

            def left(log, version):
                doc.write_text(json.dumps({"notice": "x", "data": log, "version": version}) + "\n", encoding="utf-8")
            left({"v": 1, "runs": {"aaaa": _run(now)}, "ctr": {"spin": 9}}, 7)
            assert C.carry(doc)["do"] == "nothing", "the phone alone had news, and the phone needs no write"
            assert set(book.read()["runs"]) == {"aaaa"} and not phone.status(book.read())["pending"]
            book.merge_in({"runs": {"bbbb": _run(now, "arms")}})
            assert phone.status(book.read())["pending"]
            left({"v": 1, "runs": {"aaaa": _run(now), "cccc": _run(now, "core")}, "ctr": {"spin": 12}}, 8)
            out = C.carry(doc)
            assert (out["do"], out["ifVersion"], out["sessions"]) == ("write", 8, 3)
            body = json.loads(Path(out["file_path"]).read_text(encoding="utf-8"))
            assert set(body["runs"]) == {"aaaa", "bbbb", "cccc"} and body["ctr"]["spin"] == 12
            assert phone.status(book.read())["pending"], "called the same before it was written"
            assert C.written(Path(out["file_path"])) == {"do": "nothing", "pending": False}
            for bad in ("", "{", "[]", '{"data": {"runs": []}, "version": 3}', '{"data": {}, "version": 3}'):
                doc.write_text(bad, encoding="utf-8")
                try:
                    C.carry(doc)
                except C.Stop:
                    continue
                raise AssertionError(f"took {bad!r} for a log")
            assert set(book.read()["runs"]) == {"aaaa", "bbbb", "cccc"}
        finally:
            C.send, C.OUT = keep


def test_the_carrier_finds_the_file_just_saved():
    """The task's commands name no file, so that one "always allow" covers
    every run: the script must pick this run's document and nothing else."""
    sys.path.insert(0, str(ROOT / "scripts"))
    import tauceti_sync as C
    keep = C.OUT, os.environ.get("CLAUDE_CONFIG_DIR")
    with tempfile.TemporaryDirectory() as tmp:
        C.OUT = Path(tmp) / "at_rium" / "state" / "tauceti" / "for-phone.json"
        os.environ["CLAUDE_CONFIG_DIR"] = tmp
        name = "".join(c if c.isascii() and c.isalnum() else "-" for c in str(C.OUT.parent))

        def save(session, name_, body, ago_s):
            path = Path(tmp) / "projects" / name / session / "tool-results" / name_
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(body, encoding="utf-8")
            os.utime(path, (time.time() - ago_s,) * 2)
            return path
        log = json.dumps({"data": {"runs": {}}, "version": 3})
        try:
            for step in (lambda: None, lambda: save("one", "blob-1.txt", log, 3600)):
                step()
                try:
                    C.latest()
                except C.Stop:
                    continue
                raise AssertionError("took an earlier run's file for this one's")
            save("two", "blob-2.txt", log, 90)
            mine = save("two", "blob-3.txt", log, 20)
            save("two", "blob-4.txt", "some other tool's output", 5)
            assert C.latest() == mine
        finally:
            C.OUT = keep[0]
            os.environ.pop("CLAUDE_CONFIG_DIR")
            if keep[1] is not None:
                os.environ["CLAUDE_CONFIG_DIR"] = keep[1]


def test_the_app_goes_by_one_name():
    page = PAGE.read_text(encoding="utf-8")
    # The search line keeps the first name, so asking Claude for it still
    # finds the app; code comments may say where an old key comes from.
    seen = re.sub(r'<meta name="claude:search"[^>]*>|//[^\n]*', "", page)
    assert "Quiet HIIT" not in seen, "the old name is still lettered"
    assert "quiet-hiit" not in page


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
