"""Tau Ceti HIIT: the hub's copy of the training log (tauceti.py), its routes,
that the page and the hub merge two copies the same way, and the page's sounds.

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
const S={snd:{vol:.8,ui:true,fx:true,pace:true,amb:true,sil:true,voice:true}},P=null,els={},$=i=>els[i]=els[i]||{hidden:true},$t=x=>x,innerWidth=1200;
const navigator={userAgent:AGENT,maxTouchPoints:5,audioSession:{type:'auto'}};
const requestIdleCallback=f=>setTimeout(()=>f({timeRemaining:()=>12}),1),window={requestIdleCallback},document={visibilityState:'visible'},RM={matches:false};
"""
    out = subprocess.run(["node", "-"], input=stubs.replace("AGENT", json.dumps(agent)) + block + js, capture_output=True,
                         text=True, encoding="utf-8", timeout=180)
    assert out.returncode == 0, out.stderr[-2000:]
    return json.loads(out.stdout)


def test_every_sound_the_page_asks_for_exists():
    """Each SND method the page calls is there, and each cue those methods
    give names a thing FOLEY can strike and a take the shelf is stocked with."""
    page = PAGE.read_text(encoding="utf-8")
    called = sorted(set(re.findall(r"\bSND\.([A-Za-z_]+)\s*\(", page)))
    assert {"click", "go", "rest", "item", "ambStart"} <= set(called)
    got = _sounds("const called=" + json.dumps(called) + """;
const stock=new Map(STOCK.map(([g,n,v])=>[n,v])),bad=[],heard={};
let now='';SND.cue=(n,o={})=>{(heard[now]=heard[now]||[]).push(n);const s=o.s||0;
  if(!FOLEY.THINGS[n])bad.push(now+': no such thing '+n);else if(!(s<stock.get(n)))bad.push(now+': '+n+' '+s+' is not stocked')};
SND.brew=()=>{};SND.c={state:'running',currentTime:1};
const calls={hover:[[600,true]],click:[[600]],toggle:[[true],[false]],level:[[0],[1],[5],[9]],pick:[[-1],[0],[7]],slide:[[0],[.5],[1]],
  item:[0,1,2,3,4].flatMap(r=>[[r],[r,1]]),cache:[[0],[4]],crack:[[0],[4]],xp:[[0],[.5],[1]],badge:[[0],[5],[11]],count:[[3],[2],[1]],swap:[[true],[false]],pace:[[true],[false]]};
const cues=['hover','click','nav','open','close','toggle','level','pick','deny','type','slide','item','cache','boot','xp','stamp','badge','rank','charge','crack','tierup','feat','milestone',
  'count','go','rest','easy','swap','ten','pace','ptick','cleared','block','finish','pause','resume'];
for(const k of cues)for(const a of calls[k]||[[]]){now=k;SND.lastHover=-1e9;SND[k](...a)}
console.log(JSON.stringify({missing:called.filter(k=>typeof SND[k]!=='function'),silent:cues.filter(k=>!heard[k]),bad}))
""")
    assert got == {"missing": [], "silent": [], "bad": []}


def test_no_recording_ships_with_the_page():
    kept = [f.name for f in PAGE.parent.rglob("*") if f.is_file()]
    assert not [f for f in kept if re.search(r"\.(wav|mp3|ogg|opus|m4a|aac|flac|webm)$", f, re.I)]
    page = PAGE.read_text(encoding="utf-8")
    for word in ("data:audio", "decodeAudioData", "createOscillator", "new Audio("):
        assert word not in page, f"{word} is back in the page"


def test_everything_struck_is_heard_and_stays_under_the_ceiling():
    """One take of every variant, and a few under every sound pack: finite
    samples, neither silent nor over full scale, and no two takes alike."""
    got = _sounds("""
const bad=[];let n=0;
const look=(t,s,pk)=>{const K=FOLEY.make(t,s,pk,1);let p=0,ok=K.c[0].length>400;for(const x of K.c)for(const v of x){if(!Number.isFinite(v))ok=false;p=Math.max(p,Math.abs(v))}
  n++;if(!ok||p>=1||p<.003)bad.push([t,s,pk,p]);return K};
for(const[g,t,V]of STOCK){if(!g||t==='vents')continue;for(let s=0;s<V;s++)look(t,s,'')}
for(const pk of['sp01','sp02','sp03','sp04','sp05','sp06'])for(const t of RUN)look(t,0,pk);
const a=FOLEY.make('block',0,'',1).c[0],b=FOLEY.make('block',0,'',2).c[0];
if(a.length===b.length&&a.every((v,i)=>v===b[i]))bad.push('two takes alike');
const again=FOLEY.make('block',0,'',1).c[0];if(!a.every((v,i)=>v===again[i]))bad.push('a take is not repeatable');
for(const r of['near','far'])for(const x of FOLEY.done(FOLEY.ROOMS[r]()).c)if(!x.every(Number.isFinite))bad.push(r);
for(const x of FOLEY.done(FOLEY.vent(2,3)).c)if(!x.every(v=>Math.abs(v)<1))bad.push('vent');
console.log(JSON.stringify({n,bad}))
""")
    assert got["bad"] == []
    assert got["n"] > 100


def test_the_sounds_are_made_with_and_without_a_worker():
    """The page asks a worker for its takes. Here the worker is node's, run from
    the same text the page would hand the browser. Then one that cannot be
    started, and one that fails: the idle moments must fill the same shelf.
    A long sound asked for before any is made must answer with a sketch."""
    js = """
const{Worker:Thread}=require('node:worker_threads'),{resolveObjectURL}=require('node:buffer');
const how=HOW;
globalThis.Worker=class{constructor(u){this.q=[];if(how==='refused')throw new Error('no workers here');if(how==='fails'){setTimeout(()=>this.onerror({}),20);return}
  resolveObjectURL(u).text().then(t=>{const w=this.w=new Thread("const{parentPort}=require('node:worker_threads');let onmessage;const postMessage=(m,l)=>parentPort.postMessage(m,l);\\n"+t+"\\nparentPort.on('message',data=>onmessage({data}))",{eval:true});
    w.on('message',data=>this.onmessage({data}));w.on('error',()=>this.onerror({}));this.q.forEach(m=>w.postMessage(m))})}
  postMessage(m){if(this.w)this.w.postMessage(m);else this.q.push(m)}terminate(){if(this.w)this.w.terminate()}};
globalThis.AudioBuffer=class{constructor(o){Object.assign(this,o)}copyToChannel(x){this.got=x.length}};
STOCK.splice(0,STOCK.length,['ui','click',1,2],['','near',1,1],['fx','block',2,1],['fx','rest',1,1],['fx','cleared',1,1]);
const cold=SND.take('rest',0),n0=SND.shelf.size,used=!!SND.hand;
const end=Date.now()+60000,wait=()=>{if(Date.now()<end&&(SND.out.length||SND.busy||SND.want()))return setTimeout(wait,10);
  const full=SND.take('rest',0);console.log(JSON.stringify({used,n0,still:!!SND.hand,sketch:cold.length<full.length,keys:[...SND.shelf.keys()].sort(),clicks:SND.shelf.get('click0').length,finite:SND.shelf.get('cleared0')[0].c[0].every(Number.isFinite)}));process.exit()};
wait();
"""
    shelf = ["block0", "block1", "cleared0", "click0", "near", "rest0"]
    for how, used, still in (("works", True, True), ("refused", False, False), ("fails", True, False)):
        got = _sounds(js.replace("HOW", json.dumps(how)))
        assert got == {"used": used, "n0": 0, "still": still, "sketch": True, "keys": shelf,
                       "clicks": 2, "finite": True}, how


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
SND.brew=()=>{};SND.take=n=>({thing:n});SND.menuStart=()=>{};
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
const {c:[a]}=FOLEY.make('intro',0,'',1),SR=FOLEY.SR,loud=(t0,t1)=>{let e=0;for(let i=t0*SR|0;i<t1*SR;i++)e+=a[i]*a[i];return Math.sqrt(e/(t1-t0)/SR)};
console.log(JSON.stringify({cuts:SHOW.cuts,end:SHOW.end,long:a.length/SR,hits:SHOW.cuts.slice(1).map(t=>loud(t,t+.06)>2*loud(t-.06,t)),falls:loud(SHOW.end,SHOW.end+.1)<.7*loud(SHOW.end-.2,SHOW.end),stock:STOCK.some(x=>x[1]==='intro')}))
""")
    assert got["long"] >= got["end"] and len(got["cuts"]) == 3
    assert got["hits"] == [True, True] and got["falls"] is True and got["stock"] is True
    assert _sounds("console.log(STOCK.some(x=>x[1]==='intro'))", IPHONE) is False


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
 ctxs[0].held=true;ctxs[0].set('interrupted');SND.count(3);await wait(1200);o.taken=heard();
 ctxs[0].held=false;SND.count(2);await wait(500);SND.count(1);await wait(200);o.back=heard();
 S.snd.sil=false;press();o.off=[audio.paused,navigator.audioSession.type];
 console.log(JSON.stringify(o));process.exit()})();
"""
    got = _sounds(js, IPHONE)
    assert got["before"] == "" and got["atonce"] == ""
    assert got["first"] == "go"
    assert got["silence"] == [False, True, True, "data:audio/wav;base64,", True]
    assert got["session"] == "playback" and got["says"] == "Sound is on, in Silent Mode too."
    assert got["taken"] == "" and got["back"] == "count count"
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
