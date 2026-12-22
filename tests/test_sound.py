"""The sound of the hall, checked with no page and no speaker: foley.js makes
its takes in node, and sound.js runs against the stand-in page of
sound_stage.js, which writes down everything it asks to have played."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import traceback
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
JS = ROOT / "static" / "js"
NODE = shutil.which("node")


def _node(script: str):
    """Run a script and read back what it passes to say(). It goes in through
    stdin: Windows refuses a command line past 32,767 characters."""
    head = """
        const Foley = require(%s), stage = require(%s);
        const say = x => process.stdout.write(JSON.stringify(x) + '\\n');
        const el = { dataset: {}, classList: { contains: () => false }, getBoundingClientRect: () => ({ left: 0, width: 0 }) };
        async function lit(set) { const S = stage(set); S.land(); await S.run(20000); return S; }
        (async () => {
        """ % (json.dumps(str(JS / "foley.js")), json.dumps(str(ROOT / "tests" / "sound_stage.js")))
    done = subprocess.run([NODE, "-"], input=head + script + "\n})().catch(e => { console.error(e); process.exit(1); });",
                          capture_output=True, text=True, encoding="utf-8", timeout=120)
    assert done.returncode == 0, done.stderr[-2000:]
    return json.loads(done.stdout.splitlines()[-1])


def _needs_node(fn):
    def run():
        if not NODE:
            print(f"  (node is not on the PATH; {fn.__name__} not run)")
            return
        fn()
    run.__name__, run.__doc__ = fn.__name__, fn.__doc__
    return run


def test_there_is_no_recording_in_the_house():
    """Every sound is generated. No audio file ships, and nothing fetches or
    decodes one."""
    heard = [p.relative_to(ROOT).as_posix() for p in (ROOT / "static").rglob("*")
             if p.suffix.lower() in {".wav", ".mp3", ".ogg", ".oga", ".opus", ".flac", ".m4a", ".aac", ".webm"}]
    assert not heard, heard
    for name in ("foley.js", "sound.js"):
        code = re.sub(r"/\*.*?\*/|//[^\n]*", "", (JS / name).read_text(encoding="utf-8"), flags=re.S)
        for word in ("decodeAudioData", "fetch(", "XMLHttpRequest", "new Audio(", "base64", "data:audio"):
            assert word not in code, f"{name} uses {word}"


@_needs_node
def test_every_take_is_sound():
    """Three takes of everything: real numbers, under the ceiling, no click at
    the end, near the loudness its kind has, and never the same take twice."""
    bad = _node("""
        const bad = [], ids = [];
        for (const n of Foley.names) for (const k of /^bell/.test(n) ? [0, 5] : /^(card|room\\.(tick|air|far))/.test(n) ? [0, 1] : [null]) ids.push(k === null ? n : n + '@' + k);
        for (const id of ids) {
          const loud = [], print = new Set(), looped = /^room\\.(air|hum)/.test(id);
          for (let s = 1; s < 4; s++) {
            Foley.sow(s * 7919);
            const chs = Foley.make(id);
            let peak = 0, sum = 0;
            for (const x of chs) for (const v of x) { if (!Number.isFinite(v)) { bad.push(id + ' is not a number'); break; } peak = Math.max(peak, Math.abs(v)); sum += v * v; }
            if (!sum) bad.push(id + ' is silent');
            if (/^(near|echo)$/.test(id)) continue;
            if (peak > 0.501) bad.push(id + ' peaks at ' + peak);
            if (!looped && chs.some(x => Math.abs(x[x.length - 1]) > 1e-4)) bad.push(id + ' ends in a click');
            loud.push(Foley.loudness(chs));
            print.add(sum);
          }
          if (loud.length && print.size < 3) bad.push(id + ' repeats itself');
          if (loud.length && (Math.max(...loud) > -18 || Math.min(...loud) < (/^room/.test(id) ? -72 : -56))) bad.push(id + ' at ' + loud.map(v => v.toFixed(1)));
        }
        say(bad);""")
    assert not bad, bad


@_needs_node
def test_the_echoes_die_in_time():
    """Behind anything in the room the echo is 45 dB down in 0.35 s: a longer
    tail, however faint, hangs a haze behind every click. Only what rings up in
    the vault has the whole hall behind it, and that is gone in a second."""
    fall = _node("""
        const win = Foley.rate / 50, power = (e, at) => { let s = 0; for (let i = 0; i < win; i++) s += (e[Math.round(at * Foley.rate) + i] || 0) ** 2; return 10 * Math.log10(s + 1e-20); };
        say([['near', 0.35], ['echo', 1]].map(([id, t]) => { const e = Foley.make(id)[0]; return power(e, 0.007) - power(e, t); }));""")
    assert min(fall) > 45, fall
    js = (JS / "sound.js").read_text(encoding="utf-8")
    far = re.findall(r"'([\w.]+)': \{[^}]*far: true", js)
    assert sorted(far) == ["bell.answer", "bell.enter", "bell.ring", "hour", "live"], far


@_needs_node
def test_a_blow_falls_when_the_thing_lands():
    """The loudest moment of a take stands where the movement on the page lands:
    the drawer on its stop, the dater on its pad, the notice on its tacks. The
    times are read from living-*.js, app.js and the sheets."""
    lands = {"ledger.open": 260, "ledger.close": 300, "ledger.stamp": 58, "ledger.drop": 260, "prefs.close": 190,
             "gate.dark": 127, "throw.make": 0, "throw.seat": 0}
    late = _node("""
        const lands = %s, out = {}, win = Foley.rate / 200;
        for (const id in lands) out[id] = [1, 2, 3, 4, 5].map(s => {
          Foley.sow(s * 104729);
          const chs = Foley.make(id), e = [];
          for (let i = 0; i + win <= chs[0].length; i += win) { let p = 0; for (const x of chs) for (let k = 0; k < win; k++) p += x[i + k] ** 2; e.push(p); }
          return e.indexOf(Math.max(...e)) * 5 - lands[id];
        }).sort((a, b) => a - b)[2];
        say(out);""" % json.dumps(lands))
    off = {k: v for k, v in late.items() if not -10 <= v <= 25}
    assert not off, f"ms late: {off}"


@_needs_node
def test_every_sound_can_be_had():
    """Whatever the hall can ask for, the foley room can make, and the shelf
    has it before the first press. The doors open once, and theirs is made for
    a reader who pressed before the hall had landed."""
    out = _node("""
        const S = await lit({ bells: 6 }), names = new Set(Foley.names);
        const T = stage(); T.press(); await T.run(50); T.land(); T.tell('live', { how: 'landed' }); await T.run(200);
        say({ live: T.played.map(p => p.id), unknown: S.asked.filter(id => !names.has(id.split('@')[0])), missing: S.sound.names.filter(n => n !== 'live' && !S.asked.some(id => id.split('@')[0] === n)), broken: S.sound.state().broken });""")
    assert out == {"live": ["live"], "unknown": [], "missing": [], "broken": False}, out


@_needs_node
def test_nothing_sounds_before_a_press():
    """No context, no sound, until the reader presses something the browser
    counts; then the next thing that happens is heard."""
    out = _node("""
        const S = await lit();
        S.tell('gate', { beat: 'press', el }); S.tell('hour', { h: 3 }); S.press('keydown', false);
        await S.run(5000);
        const before = [S.contexts.length, S.played.length];
        S.press(); await S.run(20);
        S.tell('gate', { beat: 'press', el }); await S.run(200);
        say([before, S.contexts.length, S.played.map(p => p.id)]);""")
    assert out == [[0, 0], 1, ["gate.press"]], out


@_needs_node
def test_off_is_silent_and_empties_the_shelf():
    out = _node("""
        const S = await lit();
        S.press(); await S.run(20);
        S.tell('hour', { h: 1 }); await S.run(300);
        const was = S.sounding().length;
        S.turn('off'); await S.run(400);
        const after = [S.sounding().length, S.sound.state().takes, S.contexts[0].state], t = S.now();
        S.press(); S.tell('ledger', { beat: 'open' }); await S.run(3000);
        const kept = S.since(t).length;
        const T = stage({ sound: 'off' }); T.land(); T.press(); T.tell('ledger', { beat: 'open' }); await T.run(5000);
        say([was, after, kept, T.workers, T.contexts.length, T.played.length]);""")
    assert out == [1, [0, 0, "suspended"], 0, 0, 0, 0], out


@_needs_node
def test_a_hidden_tab_goes_quiet_and_waits_for_a_press():
    out = _node("""
        const S = await lit({ sound: 'full' });
        S.press(); await S.run(3000);
        const room = S.sound.state().room, heard = S.sounding().length > 0;
        S.hide(true); await S.run(250);
        const quiet = S.sounding().length, t = S.now();
        S.tell('hour', { h: 2 }); await S.run(4000);
        S.hide(false); await S.run(4000);
        const kept = S.since(t).length;
        S.press(); await S.run(3000);
        say([room, heard, quiet, kept, S.sound.state().room, S.since(t).length > 0]);""")
    assert out == [True, True, 0, 0, True, True], out


@_needs_node
def test_no_more_than_24_at_once():
    out = _node("""
        const S = await lit({ bells: 6 });
        S.press(); await S.run(20);
        let most = 0;
        for (let i = 0; i < 80; i++) { S.tell('bell', { beat: 'answer', el: S.bells[i % 6] }); most = Math.max(most, S.sound.state().voices); await S.run(5); }
        say(most);""")
    assert 6 < out <= 24, out


@_needs_node
def test_a_take_is_not_played_twice_while_a_fresh_one_can_be_had():
    out = _node("""
        const S = await lit();
        S.press(); await S.run(20);
        for (let i = 0; i < 12; i++) { S.tell('prefs', { beat: 'set', pref: 'motion', el }); await S.run(400); }
        say(S.played.map(p => p.take));""")
    assert len(out) == 12 and len(set(out)) == 12, out


@_needs_node
def test_the_ledgers_cards_answer_in_step():
    """MARK ALL READ: each card answers 60 ms after its own turn in the column.
    A hundred cards at 8 ms run together past 60 a second, and the later ones
    are softer than the first."""
    for n, step in ((5, 40), (40, 40), (100, 8)):
        ticks = _node("""
            const S = await lit();
            S.press(); await S.run(20);
            const t = S.now();
            S.tell('ledger', { beat: 'stamp', n: %d, step: %d }); await S.run(6000);
            say(S.since(t).filter(p => /^card/.test(p.id)).map(p => [p.ms - t, p.gain]));""" % (n, step))
        gap = max(step, 16)
        assert len(ticks) == -(-n * step // gap), (n, step, len(ticks))
        off = [round(ms - 60 - i * gap) for i, (ms, _) in enumerate(ticks)]
        assert max(abs(o) for o in off) <= 10 + 0.02 * n * step, (n, step, off)
        if n >= 40:
            level = [g for _, g in ticks]
            assert sum(level[-10:]) < 0.75 * sum(level[:10]), level


@_needs_node
def test_the_arches_stop_when_they_land():
    """The roll of the arches is cut by their landing, however long they take,
    and the creak of the lever by its blades leaving the jaws."""
    out = _node("""
        const S = await lit();
        S.press(); await S.run(20);
        S.tell('throw', { beat: 'releaf' }); await S.run(600);
        const t = S.now(); S.tell('throw', { beat: 'landed' }); await S.run(3000);
        const roll = S.played.find(p => p.id === 'throw.releaf'), landed = S.since(t).map(p => p.id), u = S.now();
        S.tell('throw', { beat: 'pull' }); await S.run(56); S.tell('throw', { beat: 'break', at: 'salon' }); await S.run(900);
        say([roll.end - t, landed, S.since(u).find(p => p.id === 'throw.pull').end - u]);""")
    assert 0 < out[0] < 250 and out[1] == ["throw.landed"] and 56 < out[2] < 200, out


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
