"""Tau Ceti HIIT: the hub's copy of the training log (tauceti.py), its routes,
that the page and the hub merge two copies the same way, the page's sounds and
music, and how its figure is built, moves and shows its muscles.

    python tests/test_tauceti.py
"""
import asyncio
import json
import logging
import random
import re
import subprocess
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
        assert phone.status(log) == {"at": None, "pending": True, "link": None}
        phone.met(T.seal(log), 1_797_000_000_000)
        assert phone.status(log) == {"at": 1_797_000_000_000, "pending": False, "link": None}
        more = T.merge(log, T.clean({"runs": {"bbbb": _run(datetime.now(), "arms")}}))
        assert phone.status(more)["pending"]
        # the button opens this address, so nothing but an artifact's will do
        for text, link in (("https://claude.ai/artifact/AbC123\n", "https://claude.ai/artifact/AbC123"),
                           ("http://claude.ai/artifact/AbC123", None), ("https://claude.ai.example.com/x", None),
                           ("https://claude.ai/artifact/x#y", None), ("javascript:alert(1)", None), ("", None)):
            phone.address.write_text(text, encoding="utf-8")
            assert phone.status(log)["link"] == link, text


def test_a_log_crosses_in_a_link_and_is_known_by_its_seal():
    """The page's own pack, unpack, seal and handBack, run under node: what
    goes in the link comes out the same, a long log is cut to a length a link
    can have, and both sides work out one seal for one log."""
    page = PAGE.read_text(encoding="utf-8")

    def cut(start, end):
        i = page.index(start)
        return page[i:page.index(end, i)]
    js = (cut("function canon(", "function psLoad(") + "const LINKMAX=" + re.search(r"LINKMAX=(\d+)", page)[1] + ";"
          + cut("async function pack(", "const nap=") + cut("async function handBack(", "// Back on the PC")
          + "(async()=>{const L=JSON.parse(require('fs').readFileSync(0,'utf8')),R=[];for(const a of L){"
            "const u=await handBack(a,{port:'8769',code:'abcdef0123'}),[,,s,t]=/#phone=(\\w+)\\.(\\w+)\\.(.*)$/.exec(u);"
            "R.push([u,s,await unpack(t)])}console.log(JSON.stringify(R))})()")
    now = datetime.now()
    short = T.clean({"runs": {"aaaa": _run(now), "bbbb": _run(now, "arms", x=1.5)}, "ctr": {"spin": 9}})
    rng = random.Random(5)
    long = T.clean({"runs": {f"r{i:04d}": _run(now - timedelta(days=i), x=rng.randrange(9999), d=rng.randrange(4000))
                             for i in range(900)}})
    out = subprocess.run(["node", "-e", js], input=json.dumps([short, long]), capture_output=True,
                         text=True, encoding="utf-8", timeout=60)
    assert out.returncode == 0, out.stderr[-600:]
    (url, mark, back), (far, far_mark, some) = json.loads(out.stdout)
    assert url.startswith("http://127.0.0.1:8769/tauceti/#phone=abcdef0123.")
    assert T.clean(back) == short and mark == T.seal(short)
    assert len(far) < 7000 and far_mark == T.seal(long), "the seal is of the whole log, not of what fitted"
    assert 50 < len(some["runs"]) < 900 and "r0000" in some["runs"] and "r0899" not in some["runs"]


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


def test_the_app_goes_by_one_name():
    page = PAGE.read_text(encoding="utf-8")
    # The search line keeps the first name, so asking Claude for it still
    # finds the app; code comments may say where an old key comes from.
    seen = re.sub(r'<meta name="claude:search"[^>]*>|//[^\n]*', "", page)
    assert "Quiet HIIT" not in seen, "the old name is still lettered"
    assert "quiet-hiit" not in page


def _sounds(js: str, agent: str = ""):
    """The page's sound block (FOLEY, what is struck, and SND, what the page
    calls) under node, with `js` after it to print one JSON answer."""
    page = PAGE.read_text(encoding="utf-8")
    i = page.index("/* foley:begin */")
    block = page[i:page.index("SND.brew();\n", i)]
    stubs = """
const S={snd:{vol:.8,ui:true,fx:true,pace:true,sil:true,voice:true}},P=null,els={},$=i=>els[i]=els[i]||{hidden:true},$t=x=>x;
const navigator={userAgent:AGENT,maxTouchPoints:5,audioSession:{type:'auto'}};
const window={},document={visibilityState:'visible'},RM={matches:false};
"""
    out = subprocess.run(["node", "-"], input=stubs.replace("AGENT", json.dumps(agent)) + block + js, capture_output=True,
                         text=True, encoding="utf-8", timeout=180)
    assert out.returncode == 0, out.stderr[-2000:]
    return json.loads(out.stdout)


# What the owner asked for on 2026-12-22: few cues, plain ones, and no doubt
# which is which. A new one has to be worth a place on this list.
CUES = ["tick", "go", "rest", "turn", "done", "tap", "no", "beat", "prize", "intro"]


def test_there_are_few_sounds_and_the_page_knows_them_all():
    page = PAGE.read_text(encoding="utf-8")
    called = sorted(set(re.findall(r"\bSND\.([A-Za-z_]+)\s*\(", page)))
    got = _sounds("const called=" + json.dumps(called) + """;
const heard=[];SND.cue=n=>heard.push(n);for(const k of CUES)SND[k]&&(SND.c={state:'running'},SND[k]());
console.log(JSON.stringify({missing:called.filter(k=>typeof SND[k]!=='function'),things:Object.keys(FOLEY.THINGS).sort(),stock:[...STOCK].sort(),heard:heard.sort()}))
""".replace("CUES", json.dumps(CUES)))
    assert got["missing"] == []
    assert got["things"] == got["stock"] == got["heard"] == sorted(CUES)


def test_no_recording_ships_with_the_page():
    kept = [f.name for f in PAGE.parent.rglob("*") if f.is_file()]
    assert not [f for f in kept if re.search(r"\.(wav|mp3|ogg|opus|m4a|aac|flac|webm)$", f, re.I)]
    page = PAGE.read_text(encoding="utf-8")
    for word in ("data:audio", "decodeAudioData", "new Audio("):
        assert word not in page, f"{word} is back in the page"
    # the music is played by oscillators; a cue never is
    cues = page[:page.index("/* score:begin */")] + page[page.index("/* score:end */"):]
    assert "createOscillator" not in cues


def test_high_starts_and_low_stops():
    """The five cues of a workout can be told apart by what they are, under
    every sound pack: go is far above rest, the end is two strokes and ends
    lower still, a change of sides is two quick knocks, a tick is one."""
    got = _sounds("""
const bad=[],SR=FOLEY.SR,rms=(x,a,b)=>{let e=0;for(let i=a*SR|0;i<b*SR;i++)e+=x[i]*x[i];return Math.sqrt(e/((b-a)*SR))};
// where most of its energy lies, from its zero crossings after the stroke
const hz=(x,a,b)=>{let n=0;for(let i=(a*SR|0)+1;i<b*SR;i++)if(x[i-1]<0&&x[i]>=0)n++;return n/(b-a)};
const strokes=x=>{let n=0,q=0;for(let t=0;t+.03<x.length/SR;t+=.03){const e=rms(x,t,t+.03);if(e>.05&&e>q*1.5)n++;q=e}return n};
for(const pk of['',...Object.keys(FOLEY.PACKS)]){const o={};for(const n of Object.keys(FOLEY.THINGS)){const c=FOLEY.make(n,pk);o[n]=c[0];for(const x of c){let p=0;for(const v of x){if(!Number.isFinite(v)){p=9;break}p=Math.max(p,Math.abs(v))}if(p>=1||p<.02)bad.push([n,pk,p]);if(Math.abs(x[x.length-1])>1e-3)bad.push([n,pk,'cut off'])}}
 const go=hz(o.go,.05,.45),rest=hz(o.rest,.05,.45),end=hz(o.done,.8,1.6);
 if(!(go>1.7*rest))bad.push(['go and rest',pk,go,rest]);if(!(end<=rest*1.05))bad.push(['rest and done',pk,rest,end]);
 if(!pk){const k=['tick','go','rest','turn','done'].map(n=>strokes(o[n]));if(k.join()!=='1,1,1,2,2')bad.push(['strokes',k])}
 if(!(o.tick.length<.4*o.go.length))bad.push(['a tick is short',pk])}
const a=FOLEY.make('go'),b=FOLEY.make('go');if(!a[0].every((v,i)=>v===b[0][i]))bad.push('a cue must sound the same every time');
console.log(JSON.stringify(bad))
""")
    assert got == [], got


IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15"

# A context as an iPhone gives it: it starts only in a press, takes a moment,
# and can be `interrupted`. An audio element, which plays in a press too.
FAKES = """
const log=[],ctxs=[];let pressed=false,deaf=false;
const node=()=>({gain:{value:0,setTargetAtTime(){},cancelScheduledValues(){}},pan:{},frequency:{},Q:{},playbackRate:{setTargetAtTime(){}},threshold:{},knee:{},ratio:{},attack:{},release:{},connect(n){return n},disconnect(){},stop(){}});
window.AudioContext=class{constructor(){this.state='suspended';this.free=false;this.sampleRate=48000;this.t0=Date.now();this.destination=node();ctxs.push(this);
   for(const k of['createGain','createDynamicsCompressor','createConvolver','createBiquadFilter','createStereoPanner'])this[k]=node}
  get currentTime(){return(Date.now()-this.t0)/1000}
  createBufferSource(){return Object.assign(node(),{start(){log.push(this.buffer.thing)}})}
  createBuffer(){return{getChannelData:()=>new Float32Array(9)}}
  set(s){this.state=s;if(this.onstatechange)this.onstatechange()}
  resume(){if(pressed)this.free=true;if(!this.free||deaf||this.held)return new Promise(()=>{});return new Promise(r=>setTimeout(()=>{this.set('running');r()},80))}
  close(){this.state='closed';return Promise.resolve()}};
const audio={paused:true,setAttribute(){},play(){if(!pressed&&!this.ok)return Promise.reject(Object.assign(new Error,{name:'NotAllowedError'}));this.ok=true;this.paused=false;return Promise.resolve()},pause(){this.paused=true}};
document.createElement=()=>audio;
SND.brew=()=>{};SND.take=n=>({thing:n});
const wait=ms=>new Promise(r=>setTimeout(r,ms)),heard=()=>log.splice(0).join(' '),press=f=>{pressed=true;SND.init();if(f)f();pressed=false};
"""


def test_the_film_and_its_sound_cut_together():
    """The opening is three shots. The sound made for it lasts at least as long
    as the picture, holds its breath and strikes on each cut, and falls away as
    the picture ends. An iPhone makes no such sound: nothing is heard there
    before a finger has come down."""
    page = PAGE.read_text(encoding="utf-8")
    show = page[page.index("/* show:begin */"):page.index("/* show:end */")]
    got = _sounds("const SHOW=(()=>{" + show.split("\n", 1)[1] + "\nreturn SHOW})();" + """
const [a]=FOLEY.make('intro'),SR=FOLEY.SR,loud=(t0,t1)=>{let e=0;for(let i=t0*SR|0;i<t1*SR;i++)e+=a[i]*a[i];return Math.sqrt(e/(t1-t0)/SR)};
console.log(JSON.stringify({cuts:SHOW.cuts,end:SHOW.end,long:a.length/SR,hits:SHOW.cuts.slice(1).map(t=>loud(t,t+.06)>2*loud(t-.06,t)),falls:loud(SHOW.end,SHOW.end+.1)<.4*loud(SHOW.cuts[2],SHOW.cuts[2]+.1),stock:STOCK.includes('intro')}))
""")
    assert got["long"] >= got["end"] and len(got["cuts"]) == 3
    assert got["hits"] == [True, True] and got["falls"] is True and got["stock"] is True
    assert _sounds("console.log(STOCK.includes('intro'))", IPHONE) is False


def test_the_first_press_is_heard_and_an_iphone_counts_it_as_media():
    """What the owner met on the phone (2026-12-22): the voice spoke and every
    cue was silent. Silent Mode mutes Web Audio unless a media element plays,
    and the first press fell into the moment the context takes to start."""
    js = FAKES + """
(async()=>{const o={};
 SND.go();o.before=heard();
 press(()=>SND.go());o.atonce=heard();await wait(200);o.first=heard();
 o.silence=[audio.paused,audio.loop,!audio.muted,(audio.src||'').slice(0,22),(audio.src||'').length>1e5];o.session=navigator.audioSession.type;o.says=$('sstat').textContent;
 // no sound while another app has the speaker, and what waited too long is let go
 ctxs[0].held=true;ctxs[0].set('interrupted');SND.tick();await wait(1200);o.taken=heard();
 ctxs[0].held=false;SND.tick();await wait(500);SND.tick();await wait(200);o.back=heard();
 S.snd.sil=false;press();o.off=[audio.paused,navigator.audioSession.type];
 console.log(JSON.stringify(o));process.exit()})();
"""
    got = _sounds(js, IPHONE)
    assert got["before"] == "" and got["atonce"] == ""
    assert got["first"] == "go"
    assert got["silence"] == [False, True, True, "data:audio/wav;base64,", True]
    assert got["session"] == "playback" and got["says"] == "Sound is on, in Silent Mode too."
    assert got["taken"] == "" and got["back"] == "tick tick"
    assert got["off"] == [True, "auto"]
    # elsewhere nothing of the kind is needed, and no element is made
    got = _sounds(js, "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
    assert got["first"] == "go" and got["session"] == "auto"
    assert got["silence"][0] is True and got["says"] == "Sound is on."


def test_the_page_says_when_sound_does_not_start():
    """A cue that cannot be heard must be seen: a line comes up, and a press on
    it builds the context anew."""
    got = _sounds(FAKES + """
(async()=>{const o={};
 deaf=true;press(()=>SND.go());await wait(600);o.early=$('nosnd').hidden;await wait(1400);o.shown=!$('nosnd').hidden&&$('nosnd').textContent;o.silent=heard();
 deaf=false;press(()=>SND.go());await wait(200);o.then=[ctxs.length,ctxs[0].state,heard(),$('nosnd').hidden];
 console.log(JSON.stringify(o));process.exit()})();
""", IPHONE)
    assert got == {"early": True, "shown": "Sound has not started. Tap here.", "silent": "",
                   "then": [2, "closed", "go", True]}


def _music(js: str):
    """The page's music (score, the tracks, and MUS, what plays when) under node
    with a context that only takes notes of what it is told."""
    page = PAGE.read_text(encoding="utf-8")
    i = page.index("/* score:begin */")
    block = page[i:page.index("\nconst RW=[", i)]
    out = subprocess.run(["node", "-"], input="""
const PHONE=false,S={snd:{mus:true,mvol:.6}},window={},els={},$=i=>els[i]=els[i]||{hidden:i==='pdone'};let P=null;
const SND={m:{}};SND.c={currentTime:0};
const par=()=>({value:0,log:[],setTargetAtTime(x,t,k){this.log.push([x,t,k])},cancelScheduledValues(){this.log=[]}});
const node=()=>({gain:par(),frequency:par(),Q:{},connect(n){return n},disconnect(){}});
for(const k of['createGain','createBiquadFilter'])SND.c[k]=node;
const started=[];SND.c.createBufferSource=()=>Object.assign(node(),{start(t,o){started.push([this.loop?'loop':'once',t,o||0])},stop(){}});
class AudioBuffer{constructor(o){Object.assign(this,o)}copyToChannel(){}}
""" + block + js, capture_output=True, text=True, encoding="utf-8", timeout=60)
    assert out.returncode == 0, out.stderr[-2000:]
    return json.loads(out.stdout)


def test_the_tracks_are_written_cleanly():
    """Every row of a track is sixteen steps, every bar has a chord, and no long
    note of a lead rubs a half step above the chord it stands on."""
    assert _music("""
const {TRACKS,STEMS,LEVEL}=score(),bad=[],Q={m:[0,3,7],m9:[0,3,7,10,14],M7:[0,4,7,11],M:[0,4,7],a9:[0,4,7,14],s4:[0,5,7],s7:[0,5,7,10],l:[0,4,6,11],m7:[0,3,7,10]};
for(const[k,T]of Object.entries(TRACKS)){
 for(const r of['kick','snare','clap','hat','shk','ride','bass','stab'])if(T[r]&&T[r].length!==16)bad.push([k,r]);
 for(const[b,row]of T.chop||[])if(row.length!==16||b>=T.ch.length)bad.push([k,'chop',b]);
 for(const s in LEVEL[k])if(!STEMS.includes(s))bad.push([k,s]);
 for(const[b,s,n,m]of T.lead){const[r,q]=T.ch[b].split(':'),d=Q[q].map(v=>(m-r-v+144)%12);if(n>=4&&!d.includes(0)&&d.includes(1))bad.push([k,b,s,m])}}
console.log(JSON.stringify(bad))""") == []


def test_the_music_follows_the_run():
    """Pads before the start, parts joining in the warm-up, everything on GO from
    a loop's first beat, no drums or bass at rest, silence in a pause, a slow
    piece at the end. Each round has its own track."""
    got = _music("""
const real=score;score=()=>({...real(),render:async()=>[new Float32Array(8)],rise:()=>[new Float32Array(8)],fall:()=>[new Float32Array(8)]});
const st=(ph,L,r,i,o)=>({ph,id:ph==='rest'||ph==='prep'?null:'x',d:30,bk:L?{L,r,i,...o}:undefined,...o}),T=[st('prep','W',1,0),...[0,1,2].map(i=>st('warm','W',1,i))];
for(const[L,n]of[['A',3],['FIN',2]])for(let r=1;r<=n;r++){T.push(st('work',L,r,0,L==='FIN'?{tab:1}:{}));T.push(r<n?st('rest',L,r+1,0):{ph:'rest',d:60})}
T.push(st('cool','Z',1,0),st('cool','Z',1,1));
const tr=MUS.plan(T,1),o={tr,steps:[]},wait=()=>new Promise(r=>setTimeout(r,30));
const at=async(i,left,more)=>{P={s:T,tr,i,dur:30,end:Date.now()+left*1000,lastW:T.map(s=>s.ph).lastIndexOf('work'),paused:false,...more};SND.c.currentTime+=5;MUS.sync();for(let k=0;k<90&&!MUS.ready(tr[i]);k++)await wait();await wait();MUS.sync();
 const s=MUS.set;return[T[i].ph,s&&s.key===tr[i],s?Object.entries(s.st).filter(([k,x])=>x.x>0).map(([k])=>k).sort().join(''):'']};
(async()=>{
 for(const[i,left]of[[0,9],[1,29],[2,29],[3,29],[4,29]])o.steps.push(await at(i,left));
 const on=MUS.set,n=started.length;o.steps.push(await at(4,14));o.sameLoops=MUS.set===on&&started.length===n;
 o.steps.push(await at(5,20));o.rise=started.filter(x=>x[0]==='once').length;await at(5,3);o.rise=started.filter(x=>x[0]==='once').length-o.rise;
 o.steps.push(await at(6,29));const go=started.filter(x=>x[0]==='loop').slice(-5),bar=240/score().TRACKS[tr[6]].bpm;o.onTheBar=go.every(x=>Math.abs(x[2]/bar-8)<1e-6||x[2]===0)&&new Set(go.map(x=>x[1])).size===1;
 P.paused=true;MUS.sync();o.pause=MUS.G.run.log.at(-1)[0];P.paused=false;MUS.sync();o.resume=MUS.G.run.log.at(-1)[0];
 const c=MUS.G.duck;SND.soft('go');o.steps_back=c.log[0][0]<1&&c.log.at(-1)[0]===1;SND.soft('tap');o.kept=MUS.shelf.size<=3;
 o.steps.push(await at(T.length-1,29));S.snd.mus=false;MUS.sync();o.off=MUS.set;console.log(JSON.stringify(o));process.exit()})();""")
    assert got["steps"] == [["prep", True, "P"], ["warm", True, "AP"], ["warm", True, "ABP"], ["warm", True, "ABDP"],
                            ["work", True, "ABDP"], ["work", True, "ABDLP"], ["rest", True, "AP"], ["work", True, "ABDP"],
                            ["cool", True, "ALP"]]
    tr = got["tr"]
    assert len({tr[4], tr[6], tr[8]}) == 3 and tr[5] == tr[6] and tr[10] == tr[12] == "overclock" and tr[-1] == "drift"
    assert got["sameLoops"] is True and got["rise"] == 1 and got["onTheBar"] is True
    assert got["pause"] == 0 and got["resume"] == 1 and got["steps_back"] is True
    assert got["kept"] is True and got["off"] is None


def test_every_exercise_says_what_it_trains():
    """What is lit during an exercise, and counted after a run."""
    page = PAGE.read_text(encoding="utf-8")
    got = _figure("""
const bad=[],IDS=Object.keys(EX).filter(id=>!/^v(_|ictory)/.test(id));for(const id of IDS){const m=musOf(id,false);if(!m.a.length||m.a.length>3)bad.push([id,'main',m.a]);if([...m.a,...m.b].some(i=>!MNAME[i])||m.a.some(i=>m.b.includes(i)))bad.push([id,'names',m])}
for(const id of COOL)if(!musOf(id,false).st)bad.push([id,'is a stretch']);
console.log(JSON.stringify({bad,names:MNAME,n:IDS.length}))
""")
    assert got["bad"] == [] and got["n"] >= 56 and len(set(got["names"])) == 16
    for name in got["names"]:
        assert f"'{name}':'" in page, f"{name} has no Chinese name"


def _figure(js: str):
    """The page's figure (FIG: the body, its bones, every movement) and its list
    of exercises under node, with `js` after them to print one JSON answer."""
    page = PAGE.read_text(encoding="utf-8")
    block = page[page.index("const D2R="):page.index("const PLAN=")]
    out = subprocess.run(["node", "-"], input=block + js, capture_output=True, text=True, encoding="utf-8", timeout=180)
    assert out.returncode == 0, out.stderr[-2000:]
    return json.loads(out.stdout)


def test_the_figure_is_built_like_a_person():
    """The owner on the first runner: "not even a human form, its shoulders are
    too narrow". Parts of the height, against the ranges measured on men."""
    got = _figure("""
const R=FIG.RJ,b=atob(FIG.BODY.b),d=new DataView(Uint8Array.from(b,c=>c.charCodeAt(0)).buffer),n=FIG.BODY.n,V=[...Array(n)].map((_,i)=>[0,2,4].map(k=>d.getInt16(i*6+k,true)/FIG.BODY.q));
const top=Math.max(...V.map(v=>v[1])),len=(a,b)=>Math.hypot(...R[a].map((x,i)=>x-R[b][i]))/top;
console.log(JSON.stringify({shoulders:2*R.sh[2]/top,hips:2*R.hip[2]/top,thigh:len('hip','kn'),shin:len('kn','an'),upper:len('sh','el'),fore:len('el','wr'),crotch:R.hip[1]/top,head:top/11.7}))
""")
    want = {"shoulders": (.21, .27), "hips": (.09, .14), "thigh": (.23, .26), "shin": (.23, .27), "upper": (.14, .19),
            "fore": (.13, .17), "crotch": (.50, .57), "head": (6.8, 8)}
    off = {k: round(got[k], 3) for k, (a, b) in want.items() if not a <= got[k] <= b}
    assert not off, off


def test_every_movement_can_be_done():
    """Each exercise, in both versions, sixty times a second: a hand or a foot
    that is set down stays there, no joint goes past what a joint can do, nothing
    jumps, and where a knee has work to do it bends."""
    got = _figure("""
const bad=[],bend={},len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
for(const id of new Set([...Object.keys(EX),...Object.keys(MOVE)])){
 if(!MOVE[id]){bad.push(id+' has no movement');continue}
 for(const hard of MOVE[id].hk?[false,true]:[false]){
  const pr=FIG.prepM({...EX[id],...MOVE[id]},hard),N=Math.round(pr.per*60),F=[];let slip=0,knee=[999,-999],elbow=[999,-999];
  for(let i=0;i<N;i++){const m=FIG.between(pr,pr.per*i/N),B=FIG.body(m.S,m.pins);F.push(FIG.jointsOf(B));
   for(const s of[0,1]){const f=m.pins[s],h=m.pins[s+2];if(f)slip=Math.max(slip,len(FIG.pinW(f,B.T,B.L,s).p,B.L[s].an));if(h)slip=Math.max(slip,len(FIG.pinW(h,B.T,B.L,s).p,B.A[s].wr));
    knee=[Math.min(knee[0],B.L[s].b),Math.max(knee[1],B.L[s].b)];elbow=[Math.min(elbow[0],B.A[s].b),Math.max(elbow[1],B.A[s].b)]}}
  let v=0,a=0;for(const k of['hd','P0','haR','haL','elR','elL','knR','knL','anR','anL'])for(let i=0;i<N;i++){const p=F[i][k],q=F[(i+1)%N][k],r=F[(i+2)%N][k];v=Math.max(v,len(p,q)*60);a=Math.max(a,Math.hypot(...p.map((x,j)=>x-2*q[j]+r[j]))*3600)}
  const n=id+(hard?' (hard)':'');if(slip>1.5)bad.push(n+' slips '+slip.toFixed(1));if(knee[0]<-1||knee[1]>153)bad.push(n+' knee '+knee.map(Math.round));if(elbow[0]<-1||elbow[1]>151)bad.push(n+' elbow '+elbow.map(Math.round));
  if(v>200)bad.push(n+' speed '+v.toFixed(0));if(a>2800)bad.push(n+' jerks '+a.toFixed(0));bend[n]=[knee[1]-knee[0],knee[1]].map(Math.round)}}
console.log(JSON.stringify({bad,bend,n:Object.keys(EX).length}))
""")
    assert got["n"] >= 56 and not got["bad"], got["bad"]
    works = ["bwsq", "gsq", "sqfast", "suitsq", "rlunge", "sqlunge", "bulgarian", "latlunge", "cossack", "kneedrive",
             "scrunch", "climb", "xclimb", "burpee", "tucks"]
    stiff = {k: got["bend"][k] for k in works if got["bend"][k][0] < 45}
    stiff.update({k: got["bend"][k] for k in ("deepsq", "hlunge", "wallsit") if got["bend"][k][1] < 80})   # these are held
    assert not stiff, stiff


def test_nobody_folds_further_than_an_ordinary_man():
    """The owner on the inchworm: "I am an adult male, and in no way that I can
    bend like this." With the knee straight a thigh comes up to about 82 degrees
    before the hamstrings stop it; bending the knee gives up to 48 more. Six
    over that is let pass, which is where the deadlifts sit. The back rounds 62
    at most, and a thigh goes 32 behind the body."""
    got = _figure("""
const D=180/Math.PI,bad=[],seen={};
for(const id of Object.keys(MOVE))for(const hard of MOVE[id].hk?[false,true]:[false]){
 const pr=FIG.prepM({...EX[id],...MOVE[id]},hard),N=Math.round(pr.per*20);let over=-999,at='',back=0,behind=0;
 for(let i=0;i<N;i++){const m=FIG.between(pr,pr.per*i/N),B=FIG.body(m.S,m.pins);back=Math.max(back,Math.abs(m.S[7]));
  for(const s of[0,1]){const l=B.L[s],q=B.T.p.q,v=l.kn.map((x,k)=>x-l.H[k]),n=Math.hypot(...v),w=FIG.qv(FIG.qc(s?FIG.mq(q):q),v).map(x=>x/n);
   const up=Math.acos(Math.max(-1,Math.min(1,-w[1])))*D;if(w[0]<0){if(Math.abs(w[2])<.5)behind=Math.max(behind,up);continue}
   const o=up-82-Math.min(48,l.b*.72);if(o>over){over=o;at='hip '+up.toFixed(0)+' knee '+l.b.toFixed(0)}}}
 const n=id+(hard?' (hard)':'');seen[n]=Math.round(over);if(over>6)bad.push(n+' folds '+over.toFixed(0)+' too far: '+at);if(back>62)bad.push(n+' back '+back.toFixed(0));if(behind>32)bad.push(n+' leg behind '+behind.toFixed(0))}
console.log(JSON.stringify({bad,seen}))
""")
    assert len(got["seen"]) >= 56 and not got["bad"], got["bad"]


def test_every_joint_stays_within_a_persons_range():
    """The owner's second look: "Double check every single movement and see if
    there's anything impossible". Every joint of every movement against the range
    of an ordinary man, a few degrees over the textbook's. Two may go further
    and are named below: hands behind the head turn the arm out further than the
    formula for it can tell, and the pigeon stretch is there to turn the hip."""
    got = _figure("""
const D=180/Math.PI,{qv,qm,qc,qfu,R0}=FIG,X=[1,0,0],Y=[0,1,0],Z=[0,0,1],DN=[0,-1,0],bad=[],seen=[],as=x=>Math.asin(Math.max(-1,Math.min(1,x)))*D,mir=q=>[-q[0],-q[1],q[2],q[3]],turn=(q,a)=>{const v=2*Math.atan2(q[0]*a[0]+q[1]*a[1]+q[2]*a[2],q[3])*D;return v>180?v-360:v<-180?v+360:v};
const LIM={'back bends':[-34,62],'back tips':[-32,32],'back turns':[-46,46],'neck bends':[-50,46],'neck turns':[-60,60],'neck tips':[-35,35],'thigh behind':[0,28],'thigh aside':[-32,58],'thigh turns':[-52,55],knee:[-1,148],'foot bends':[-74,41],'foot turns':[-28,32],'foot rolls':[-35,30],'arm behind':[0,66],'arm turns':[-95,95],elbow:[-1,148],'wrist bends':[-95,85],'wrist tips':[-28,38]};
const LET={scrunch:{'arm turns':[-125,95]},pigeon:{'thigh turns':[-52,64]}};
for(const id of Object.keys(MOVE))for(const hard of MOVE[id].hk?[false,true]:[false]){
 const pr=FIG.prepM({...EX[id],...MOVE[id]},hard),w={},rec=(k,v)=>{const e=w[k]||(w[k]=[v,v]);e[0]=Math.min(e[0],v);e[1]=Math.max(e[1],v)},N=Math.max(48,Math.round(pr.per*20));
 for(let i=0;i<N;i++){const m=FIG.between(pr,pr.per*i/N),B=FIG.body(m.S,m.pins);['back bends','back tips','back turns','neck bends','neck turns','neck tips'].forEach((k,n)=>rec(k,m.S[7+n]));
  for(const s of[0,1]){const l=B.L[s],a=B.A[s],p=s?mir(B.T.p.q):B.T.p.q,c=s?mir(B.T.c.q):B.T.c.q;
   const th=qm(qm(qc(p),l.q),qc(R0.th)),d=qv(th,DN);if(d[0]<0&&Math.abs(d[2])<.6)rec('thigh behind',as(Math.hypot(d[0],d[2])));rec('thigh aside',as(d[2]));if(d[1]<.95)rec('thigh turns',turn(qm(qc(qfu(DN,d)),th),DN));rec('knee',l.b);
   const f=qm(qc(l.s),l.f),fx=qv(f,X);rec('foot bends',as(fx[1]));if(Math.abs(fx[1])<.94)rec('foot turns',Math.atan2(-fx[2],fx[0])*D);rec('foot rolls',as(-qv(f,Z)[1]));
   const u=qv(qc(c),qv(a.q,DN)),up=Math.acos(Math.max(-1,Math.min(1,-u[1])))*D,h=qv(qc(qfu(DN,u)),qv(qc(c),qv(a.q,Z)));if(u[0]<0&&up<125&&up>8)rec('arm behind',as(-u[0]));
   if(a.b>20&&up<125){const r=Math.atan2(h[0],h[2])*D;rec('arm turns',r<0&&up>50?r+as(Math.max(0,-u[0])):r)}
   rec('elbow',a.b);const g=qv(qc(qm(qc(a.f),a.h)),DN);rec('wrist bends',Math.atan2(g[2],-g[1])*D);rec('wrist tips',as(g[0]))}}
 const n=id+(hard?' (hard)':'');seen.push(n);for(const k in w){const[a,b]=LET[id]?.[k]||LIM[k];if(w[k][0]<a||w[k][1]>b)bad.push(n+': '+k+' '+w[k].map(Math.round).join(' to '))}}
console.log(JSON.stringify({bad,seen}))
""")
    assert len(got["seen"]) >= 56 and not got["bad"], got["bad"]


def test_what_sits_or_kneels_is_on_the_floor():
    """The seat in the Russian twist once hung seven centimetres in the air, and
    the knee in the kneeling pose four. A unit is two centimetres; the skin under
    the seat or the knee has to come within one and a half."""
    got = _figure("""
const {BODY,RJ,qv}=FIG,raw=Uint8Array.from(atob(BODY.b),c=>c.charCodeAt(0)),n=BODY.n,dv=new DataView(raw.buffer),V=[...Array(n)].map((_,i)=>[0,2,4].map(k=>dv.getInt16(i*6+k,true)/BODY.q)),o=n*10,mir=v=>[v[0],v[1],-v[2]];
const skin=(D,i,s)=>{const r=[0,0,0,0,0,0,0,0];let f=null;for(let k=0;k<4;k++){const w=raw[o+n*4+i*4+k];if(!w)continue;let b=raw[o+i*4+k];if(s&&b>=FIG.NM)b+=FIG.NS;const d=D.subarray(b*8,b*8+8);f=f||d;const g=d[0]*f[0]+d[1]*f[1]+d[2]*f[2]+d[3]*f[3]<0?-w:w;for(let j=0;j<8;j++)r[j]+=g*d[j]}
 const l=Math.hypot(r[0],r[1],r[2],r[3]),[a,b,c,d,e,f1,g,h]=r.map(x=>x/l),p=qv([a,b,c,d],s?mir(V[i]):V[i]);return[p[0]+2*(-h*a+e*d-f1*c+g*b),p[1]+2*(-h*b+e*c+f1*d-g*a),p[2]+2*(-h*c-e*b+f1*a+g*d)]};
const near=(j,r)=>V.map((v,i)=>i).filter(i=>Math.hypot(...V[i].map((x,k)=>x-RJ[j][k]))<r),knee=near('kn',7),seat=V.map((v,i)=>i).filter(i=>V[i][1]>30&&V[i][1]<56&&Math.abs(V[i][2])<12),out={};
for(const [id,what,s] of [['twist',seat,0],['tucks',seat,0],['ninety',seat,0],['catcow',knee,0],['child',knee,0],['couch',knee,1],['v_kneel',knee,1]])for(const hard of MOVE[id].hk?[false,true]:[false]){const pr=FIG.prepM({...EX[id],...MOVE[id]},hard);let hi=-99,lo=99;for(let i=0;i<8;i++){const m=FIG.between(pr,pr.per*i/8),D=FIG.bonesOf(FIG.body(m.S,m.pins));let y=99;for(const k of what)for(const q of what===seat?[0,1]:[s])y=Math.min(y,skin(D,k,q)[1]);hi=Math.max(hi,y);lo=Math.min(lo,y)}out[id+(hard?' (hard)':'')]=[lo,hi].map(x=>+x.toFixed(2))}
console.log(JSON.stringify(out))
""")
    off = {k: v for k, v in got.items() if v[0] < -1 or v[1] > 1.5}
    assert len(got) >= 8 and not off, off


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
