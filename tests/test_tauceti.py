"""Tau Ceti HIIT in Atrium: that the page and the log keeper are the ones its own
repository made, that the hub's routes only ever merge, and that the bell
answers. How the app itself works is tested in that repository.

    python tests/test_tauceti.py
"""
import asyncio
import hashlib
import json
import sys
import tempfile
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


def test_the_copies_are_the_ones_its_repository_made():
    """A change belongs in tau-ceti-hiit; scripts/tauceti_pull.py brings it here."""
    note = json.loads((PAGE.parent / "source.json").read_text(encoding="utf-8"))
    assert set(note["sha256"]) == {"static/tauceti/index.html", "tauceti.py"}
    for name, want in note["sha256"].items():
        here = (ROOT / name).read_bytes().replace(b"\r\n", b"\n")
        assert hashlib.sha256(here).hexdigest() == want, f"{name} was changed here"


def test_the_hall_names_every_workout():
    app = (ROOT / "static" / "js" / "app.js").read_text(encoding="utf-8")
    for w in T.PLAN:
        assert app.count(f"'run.{w}':") == 2, f"{w} is not named in both languages"


def test_no_training_data_is_in_the_repository():
    kept = [f.name for f in PAGE.parent.rglob("*") if f.is_file()]
    assert sorted(kept) == ["index.html", "source.json"]
    assert "state/" in (ROOT / ".gitignore").read_text(encoding="utf-8").split()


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
                    for odd in ({"runs": {}}, {"log": {}}, {"log": [], "seal": "0" * 64}, {"log": {}, "seal": "0" * 63}):
                        assert (await c.post("/api/tauceti/phone", content=json.dumps(odd), headers=js)).status_code == 400
                    assert (await c.get(url)).json()["state"] == T.empty(), "a refused write was kept"
                    big = await c.post(url, content=b" " * (T.MAX_BODY + 1), headers=js)
                    assert big.status_code == 413
                    ok = await c.post(url, content=log, headers={**js, "origin": f"http://127.0.0.1:{server.PORT}"})
                    assert ok.status_code == 200 and set(ok.json()["state"]["runs"]) == {"aaaa"}
                    assert ok.json()["phone"] == {"at": None, "pending": True, "link": None}
                    assert server.SOURCES["tauceti"].stat["call"] == 0, "the bell was not answered at once"
                    # the phone brings one session and has not got this PC's
                    theirs = T.clean({"runs": {"bbbb": _run(datetime.now(), "arms")}})
                    met = await c.post("/api/tauceti/phone", headers=js,
                                       content=json.dumps({"log": theirs, "seal": T.seal(theirs)}))
                    assert set(met.json()["state"]["runs"]) == {"aaaa", "bbbb"} and met.json()["phone"]["pending"]
                    both = met.json()["state"]
                    met = await c.post("/api/tauceti/phone", content=json.dumps({"log": {}, "seal": T.seal(both)}), headers=js)
                    assert met.json()["phone"]["pending"] is False and met.json()["state"] == both
                    page = await c.get("/tauceti/")
                    assert page.status_code == 200 and "<title>Tau Ceti HIIT</title>" in page.text
                    assert (await c.get("/tauceti")).headers["location"] == "/tauceti/"
            finally:
                server.TAUCETI_BOOK, server.TAUCETI_PHONE = keep
    asyncio.run(go())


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
