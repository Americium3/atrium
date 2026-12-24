# Atrium

A master entry hall for local web UIs: one ornate Art-Deco page that opens
onto every panel you run, aggregates their news into a single message center,
and splits the world into a work wing and a play wing.

Atrium serves `http://127.0.0.1:8769` and currently fronts:

| Gate | Wing | Destination |
|---|---|---|
| Ground Station | Salon (play) | `127.0.0.1:8768` · Paradox workshop mod tracker |
| Arsenal | Salon (play) | `127.0.0.1:8770` · game utility tool bench |
| Syzygy | Salon (play) | `127.0.0.1:8767` · the panel in `anime-rss-auto`, id `autopilot` |
| Tau Ceti HIIT | Salon (play) | `127.0.0.1:8769/tauceti/` · home interval training, served by Atrium itself |
| Outreach Desk | Bureau (work) | `127.0.0.1:8802` · LinkedIn outreach console |
| The Press Room | Bureau (work) | `127.0.0.1:8765` · overnight news digest |
| Bourse | Bureau (work) | `127.0.0.1:8771` · personal market briefing desk |

## What's on the page

### The room

The hall is the foyer of a 1930s picture palace, and it is a room: the wall
behind the clock is folded, and a side wall comes forward from each end of it
with that side's arches in it, all drawn from one fixed point
of view. The wall is damask hung bay
by bay under a relief frieze and a dentil cornice, with antique-mirror
pilasters, torchieres in the outer bays and lit onyx pier lights between the
arches. The floor is waxed terrazzo in one perspective plane, with a foyer
medallion under the clock, a roundel over each aisle, a red wool runner
leading in from the near edge and velvet rope on brass posts along the
flanks. Every arch and the clock come back up off the wax, and every lamp in
the room throws its own streak on it. At night (Onyx) the house lamps are
lit; by day (Ivory) nothing is lit and the doors stand open to the street.
Surfaces are drawn as the things they are (gilt leaf, book-matched stone,
veneer, velvet, lacquer, enamel, lit glass) from textures baked on the CPU,
and siblings of one kind vary by a hash of their name, so no two gates, bays
or cards are the same. `DESIGN.md` has the full material law.

### The concourse

On a wide screen the hall opens into three bays: an aisle either side of the
stage under one continuous wall and standing on one continuous floor. The
aisles open only where the full-size row of arches still has room beside two
cases (from 2800px; between 3100 and 3200px at the default engraving size). Narrower than that they fold away, rather than
shrink the arches to make room.

### Statistics

The left aisle holds a wall case in macassar ebony with a gilt frame round a
black glass door, reading the machine all of this runs on: four
brass-bezelled needle dials for processor, memory, the card's VRAM and
traffic, each on a 240° scale with a red lacquer arc from 85% to 100%, plus
hours run, store remaining and a cast maker's plate. A brass picture lamp
over it is lit at night. Readings come from `/api/works` on a 4s cadence,
and only while the case is actually on screen. (The route and the CSS keep
the older name: the case's title is what it shows you, `the works` is what
the data is, and `/api/stats` already serves the services' status.)

### The Almanac

The right aisle holds the same kind of case in figured walnut, and it shows
where the sun is standing over the machine this hall runs on. An enamel
horizon plate: the sun, a gilt bead in a cut slot, travels one ellipse
through the whole 24 hours at a constant 15° an hour, with the horizon
cutting across it as a chord, so the lit arc is daylight's true share of the
day: fat in June, a shallow cap in December, cut in half only at an equinox.
`scripts/dial.py` measures that back out of the drawing. Above it, the
reading: temperature, condition, high/low, precipitation and the wind now;
below it, the moon as a shaded ball under its own crystal with a real
elliptical terminator, its age, the length of the day and how much it has
gained or lost since yesterday.

The two halves fail independently on purpose. Sun and moon are arithmetic
the page runs on one pair of coordinates, so the plate keeps its sky when
the forecast service is unreachable; the weather comes from `/api/almanac`,
which the hub fetches from Open-Meteo behind a 15-minute TTL and only when
the case is on screen. An outage prints NO READING and costs nothing else.
The hall stands in Pittsburgh unless `state/almanac.json` says otherwise
(`{"name": "Hangzhou", "name_zh": "杭州", "lat": 30.2936, "lon": 120.1614,
"timezone": "Asia/Shanghai"}`), and a broken override is ignored rather than
reported.

### The concourse clock

The hall's centrepiece shows your machine's local time. A
grande-complication regulator in a faceted octagonal case of statuary bronze
with leaf on its bevels, set in a niche of stepped frames round a back of
gold smalti, on a sill of book-matched stone. Opal dial, twelve Roman
numerals, blued hands, and four complications on the cardinal axes: the true
moon at 12 (the real phase and age, computed to the minute), date at 3,
small seconds at 6, and a pair of meshed wheels at 9 turning off the seconds
arbor. Each hand is a compositor animation set in phase from the wall clock
and set again every ten seconds on the boundary, so it never accumulates and
cannot drift, and a DST step or a laptop suspend comes right at the next
re-set. Reduced motion swaps the sweep for a boundary-aligned deadbeat tick,
re-set every second. It is always in view at full size.

### Gates

Each destination is a small gilt proscenium: stepped archivolts round a lit
fanlight, the service's own mark (an enamelled badge its favicon and
taskbar tile will share once the apps are synced) in a machined bezel at
the fanlight's hub, the name on a black glass sign, a velvet house in the
mark's own colour with the description thrown on the closed curtain, and a lacquer apron carrying one live stat, the literal address it
opens and an OPEN/DARK lamp (live health checks). By day the curtain is tied
back and the description is a title card on the screen. A service's own
warning (qBittorrent down, the sync daemon stalled) is engraved on the apron
above the lamp. Clicking an OPEN gate opens the target in a named tab (one
tab per service, reused); clicking a DARK gate pins its launcher hint on the
curtain instead of opening a dead tab. Hover lifts the curtain off the
stage; keyboard focus traces the arch in a ring of bulbs.

### The row

The lit wing stands in pairs either side of the clock, two arches left and
two right. A wing with an odd number of services gets a RESERVED gate at its
right-hand end, a plaster arch with its iron safety curtain down, which the
next service to register in that wing takes over. The other wing waits
behind the lever in the same bays, and a throw swaps them in place one bay
at a time. Nothing on the stage covers anything else at any size; if the row
would not fit, the arches and the clock come down together until it does.

### The Ledger

The Ledger is the message center, kept off the main page behind a domed brass
hatch in the masthead. Opening it slides a black lacquer drawer over the
right edge, with a brass pneumatic main down its spine and each dispatch a
programme card in a small gilt holder. It collects the last week's news from
all services: that something new was shelved, added or finished (never what,
see the adapter notes), which watched workshop mod updated or got pulled,
outreach daily-queue readiness and invites sent, the morning edition going to
press, and the bourse desk's brief (with its market day and order count) plus
any watchtower alarms. A card you have not read carries a lit jewel in its
holder, and the hatch wears one jewel lamp while any card is unread; the
count is in the button's tooltip rather than on the jewel. A card is read by
resting on it: leave the cursor on a card for a moment and its jewel drains
and that dispatch is marked read. Following a dispatch to its service, or
tabbing onto it, does the same. Opening and closing the drawer marks nothing,
so the count means what is still outstanding rather than whether you looked
in today. When you would rather not rest on twenty of them, the brass dater
under the head clears the whole window in one press: both wings, even while a
chip is filtering the column, because the hatch's jewel counts both. Filter
chips (ALL / SALON / BUREAU) are session-only and never touched by the mode
lever. Both wings' news always arrives. Escape, the scrim, the close knob and
the hatch all close it.

### The call bells

Four brass bells hang from the canopy, whichever wing is lit: Syzygy,
Tau Ceti HIIT, the Press Room and Bourse. A quiet bell is brass and a name. When
something is waiting in its service (orders to review, dispatches you haven't
read, or for Syzygy how many things have a part ready that you have not been
through) the bell lights, sways, and carries the count on its plate;
when something new arrives it rings once. Rest on a bell and a paper leaf
drops with the newest thing waiting. Press it and that opens in the service's
own tab. A service that is down has a dark bell, and pressing it takes you to
its arch and the card that says how to start it. Tau Ceti's bell says TRAIN
TODAY from midnight until a session is in, and rings again with TIME TO TRAIN
at the hour you usually start.

### The signal desk

The signal desk is a statuary bronze console standing on the runner dead
centre, with a railway points lever in a notched quadrant, two cast brass
throw plates (the live wing's pilot jewel lit) and a glazed inspection
window over a meshed gear pair (trapezoid teeth on ISO proportions, exact
center distance and interleave phase). Throwing it re-leafs the hall (gold
for the Salon, nickel silver for the Bureau), swaps the wings, spins the
gears and vents a burst of steam mid-throw. The throw has weight: fast
start, slight overshoot, damped clank settle. It never filters the Ledger.

### Entrance

You arrive from the street and walk in. The street comes into focus as the
page opens. At night the palace is dark but for its lit doors; ATRIUM comes
on in bulbs letter by letter, the canopy's downlights follow row by row and
the border bulbs chase. The centre doors swing in as you come up to them,
you walk under the canopy, and through the etched glass and the open doorway
you see the foyer, whose far wall is the hall. It comes up to full light as
you cross the threshold, its fanlights lighting from the clock outward and
the call bells ringing for whatever is waiting. By day the street starts under a cloud; the sun
comes out, a glint runs along the gilt letters, the swinging glass flashes,
and the low sun follows you in through the doors while your eye adjusts to
the foyer.
It plays on every load and takes about 3.5 s from the page's first frame to
the lit hall. Any click, tap, wheel or keypress cuts it short (browser keys
such as F5, Back and Ctrl+R still work), and so does a change of theme,
language or wing. `?entrance=0` suppresses it, and reduced motion collapses
it to a fade. Under Chinese the posters by the doors are lettered in
Chinese.

### Depth

The floor, the folded wall, the arches, the clock's niche and the bells all
take their place and size from one eye on the clock's axis. The eye stands still
and so does the room: nothing built into it moves with the pointer. One key light governs every
shadow and every lit edge.

## Preferences

All modes live in one settings panel (the nickel keyhole escutcheon, top
right), a black lacquer panel of switchgear: a rotary for the appearance, a
knife switch for the language, a push-button bank for the engraving size, a
bat toggle for motion, a dimmer lever for sound and a spring-return key to
replay the entrance.
Nothing is exposed in the main chrome:

- Appearance: Onyx (black & gold) / Ivory (platinum & gold) / Follow
  system (reacts live to OS theme changes)
- Language: English / 中文 (headlines localize retroactively, because they are
  composed client-side from structured data)
- Engraving size: Fine / Standard / Signboard. Your own correction on
  top of the automatic one. The hall already grows its lettering with the
  screen (+12% at 1900px, +24% at 2400px, +40% at 3000px and up), because
  what a 34" display changes is physical size, not pixel count. This is the
  dial for when that still isn't right for where you sit.
- Motion: Full / Reduced / Follow system (the default, and it reacts
  live when the OS setting changes)
- Sound: Off / Effects (the default) / Full house, which adds the quiet of a
  large room. Every sound is worked out in the page, a fresh take each time,
  and there are no recordings. Nothing sounds before your first press.
- Replay entrance: plays the entrance once on the next load (the quiet
  fade if motion is reduced)

Changes carry to any other open hall tab, and so do read marks.

## Keys

Tab walks everything. On top of that:

| Key | Does |
|---|---|
| ← → | Walk the lit wing's gates, left to right |
| 1 to 3 | Go to a gate (one digit per lit gate) |
| Enter | Open it |
| W | Throw the lever (focus lands on the gate in the same bay of the other wing) |
| L | Open or close the Ledger |
| ↑ ↓ | Walk the dispatches while the Ledger is open |
| P | Open Preferences |
| M | Sound off, and back to the setting it had (works from anywhere, Preferences included) |
| ? | Show or hide the key plate |
| Esc | Close the top layer |

Nothing fires with a modifier held or while the entrance is playing, and over
Preferences only M and Esc do.

## Architecture

```
server.py            FastAPI on 127.0.0.1:8769
  /api/services      the service registry (drives gate rendering)
  /api/status        per-service reachability, from adapter caches
  /api/feed          merged dispatches {id, origin, wing, kind, params, ts, url}
  /api/stats         per-gate live stats
  /api/works         host readings for the instrument case: processor,
                     memory, VRAM, traffic, store, hours run. Sampled
                     lazily behind a TTL, so an unopened panel spawns
                     nothing; every reading is optional and nulls through.
  /api/almanac       where the hall stands, and the weather over it
almanac.py           the one call that leaves this machine (Open-Meteo,
                     no key, 15 min TTL, never raises). Sun and moon are
                     NOT in here. The page computes those itself.
static/              vanilla HTML/CSS/JS frontend, no build step
  css/atrium.css     the hall; palace-gates / -room / -cabinetry / -desk.css
                     dress each surface in the v6 material law
  css/palace-apse    the folded wall; palace-bells the call bells;
                     living-*.css what moves on each surface
  js/app.js          state, polling, layout, keys; palace.js (gates),
                     room.js (masthead, wall, floor), cabinetry.js (cases),
                     desk.js (signal desk), bells.js and clock.js draw the
                     rest
  js/apse.js         the plan of the room: one eye, five walls
  js/motion.js       the one frame loop, the springs, the hall's events
  js/living-*.js     what moves on each surface, one file to a surface
  js/light.js        the WebGL layer: lamplight, dust, ripples in the wax
  js/foley.js        makes every sound, in a worker; no audio files
  js/sound.js        which sound is heard, when, and from where
  assets/tex/        baked textures (see below)
state/               runtime state (seq cursors, almanac override), gitignored
```

Everything is read-only against the aggregated services. The hub only ever
issues idempotent GETs and never mutates their state. The forecast is the
one call the hub makes that leaves this machine at all, and it carries a pair
of coordinates and nothing else. The one thing the hub writes for a reader is
Tau Ceti HIIT's training log, on this disk (see below). All feed timestamps
are epoch milliseconds; dispatch ids are deterministic, so re-polls and hub
restarts never duplicate or re-animate entries. Sources degrade
independently: a service that refuses the connection turns its gate DARK
and, where possible, the adapter falls back to reading the service's state
files directly. A service that takes the connection and then answers late
is running, so its gate stays OPEN with the note "Running, but slow to
answer" and still opens it. Ground Station does this for minutes at a time,
and a DARK lamp there used to send the reader off to launch a second copy.

Adapter notes:

- Syzygy (`autopilot`): polls `/api/notifications` and `/api/progress` (60 s) and `/api/overview` (5 min);
  episode headlines follow `/api/events` (Autopilot's append-only automation
  ledger) with an `ap_seq` cursor persisted in `state/cursors.json`. A ledger
  entry is written when the episode is hardlinked into the library, so a
  headline means "landed" rather than "queued", every episode is announced
  exactly once, and nothing is missed while the hub itself is down. Offline
  fallback reads `events.json` directly. Never POSTs. The panel's unread
  banners belong to the user. No title, group or episode number leaves the
  hub, and the hall's words for this service do not say what it looks after:
  the owner wants nobody who sees the hall to be able to tell. For the same
  reason its dark gate prints the concierge's task and not its own launcher.
  The overview poll also carries the watch daemon's pulse, and a stalled
  daemon or an unreachable qBittorrent takes a Ledger line of its own rather
  than only a tooltip on the gate's lamp. Those two lines are timestamped
  *now* rather than at onset, so the warning rises to the top of the Ledger
  the longer it holds instead of sinking out of sight; the id carries the
  stalled-since stamp, so one outage is one strikeable line and the next
  outage still speaks up.
- Ground Station: `X-PMH: 1` header on every call; cheap `/api/ping`
  seq probe, then `/api/feed?after_seq=` with a cursor persisted in
  `state/cursors.json`. Changelog snippets come from the local prefetched
  files, never the live scrape endpoint. Offline fallback reads
  `data/events.json`. Mod updates only arrive for mods marked *watched*
  there. An unwatched mod's update raises no event at all, by design.
  Of the four kinds Ground Station raises, the hall relays three:
  `updated`, `removed` and `banned`. `downloaded`, Steam having finished
  writing an update to disk, is muted, because it retells what `updated`
  already said and is the one kind raised for watched and unwatched mods
  alike. It stays visible on Ground Station's own updates page.
- Outreach Desk: privacy hard rule. Only aggregate counts ever leave
  the hub process (allowlisted param keys); names, drafts and per-person
  URLs never appear in the feed. Enforced server-side and covered by a test.
  Daily-queue readiness keys on the drafter's completion stamp, not on its
  live counters: the queue rotates as invitations go out, so `done` falls
  back to zero once the morning's candidates have been contacted, and a hall
  that was not running at 04:00 could otherwise never learn the queue was
  prepared. `finishedAt` is authoritative; the drafts file's mtime stands in
  when the desk itself has been restarted since.
- The Press Room: one line per edition, derived from `/api/status` and
  keyed `press:digest:<date>`. The batch runs at 05:00 and the hall is not
  always up at 05:00, so nothing here depends on witnessing it: an edition
  keeps its file and its own `generated_at`, which means the line can be
  recomputed at any hour and still lands on the morning it was published
  rather than the moment the hall noticed.

### Tau Ceti HIIT

The one app with no server of its own. The hub serves its page at
`/tauceti/` and keeps its training log (`tauceti.py`), so it is up whenever
the hall is.

The same page lives in two homes: here, and as the owner's private Claude
artifact, which is what a phone uses. `static/tauceti/index.html` is the
source of both; `HOME` near the top of its script says which home it is in.
After changing it, publish the file to the artifact as well, under the same
link, or the two drift apart.

Each home keeps a whole copy of the log, and copies are only ever merged:
sessions, opened caches and feats are unions, a counter keeps its larger
value, and what is worn comes from the side that changed last. The rules are
the page's `psClean` and `psMerge`, ported in `tauceti.py`, and
`tests/test_tauceti.py` runs both over the same logs. No route replaces the
log or takes anything out of it.

- `state/tauceti/state.json` is the log. Each day's first state is kept in
  `state/tauceti/backup/` for 60 days, and a log that does not parse is set
  aside and the newest backup read.
- The page keeps a copy in the browser too, so a hub that is down costs
  nothing: it merges when the hub is back.
- The saved keys in the browser (`qhiit.*`) carry the app's first name, Quiet
  HIIT. Renaming them would orphan what a browser already holds.
- Its typefaces come from Google Fonts, as in the artifact, so this page
  (never the hall) asks the internet for them, and falls back to the system's
  without it.

The hub cannot reach the artifact: it is private to the owner's Claude
account, and no key to that account is kept in Atrium. The artifact's frame
cannot reach this PC either. So the owner carries the log across with the
app's Sync button, and nothing runs in between:

1. Sync, in the app on the PC, opens the artifact in a new tab. When this PC
   has something the phone lacks, its log is also put on the clipboard and
   the artifact asks for one Ctrl+V.
2. The artifact merges, saves, and shows one link, "Send to Atrium". It
   opens the app here again with the phone's log in the address, and the hub
   merges that.

The link carries a code made for that one Sync, so no other page can bring
sessions in, and a hash of everything the phone holds, so "in step" is
checked and never assumed. Until the owner syncs, the bell knows only about
the sessions done or brought in here.

The button needs the artifact's address, one line in
`state/tauceti/phone-link.txt` (`https://claude.ai/artifact/...`). It is the
owner's own, so it is not in the repository; without it there is no button.
A scheduled Claude task did this job for one evening. It opened a session
every hour, and the owner had it removed: do not bring it back.

Its ten sounds are made in the page, and there is no recording among them. The
block between `foley:begin` and `foley:end` in the page's script works out a
bar of metal or wood under a soft mallet, and `THINGS` in it lists the ten:
which notes, how long they ring, how loud. Why there are so few is in
DESIGN.md. `SND`, just below, says which one marks which moment.

That block touches no DOM and no WebAudio, so it can be run and measured
without a browser:

```
FOLEY.make('go')                // two channels: [Float32Array, Float32Array]
FOLEY.make('rest', 'sp03')      // the same under a sound pack
```

On an iPhone, sound that a page makes with WebAudio counts as ringer sound:
Silent Mode mutes it, while the spoken voice goes its own way and is heard.
So the page plays a second of silence in a loop through an audio element,
which makes everything it plays count as media (`MEDIA`, above `SND`).
`navigator.audioSession` would do it in one line, but WebKit ignores that in
the frame the phone version runs in. Media stops music from other apps, so
Settings has a switch for it, on iPhones only. A cue asked for while the sound
is still starting waits up to a second, and when sound does not start at all
the page says so, with a button to try again.

The music of a workout is made in the page as well. Between `score:begin` and
`score:end` stand five tracks, written out as notes, and the instruments that
play them: four for the work, each at its own tempo, and a slow one without
drums for the cool-down. `render` turns one track into five loops (drums, bass,
arpeggio, pads, lead) with an OfflineAudioContext. It works through one track in
a few seconds, off the main thread, and starts when the workout's first screen
opens. `MUS`, right after it, plays the loops: `sync` looks at where the run
stands and changes what has to change, so pausing, skipping and taking up a run
again need no code of their own. Two or three tracks are kept in memory at a
time, and a phone makes them at 32 kHz to save space. Music has its own switch
and its own volume in Settings, a button on the workout screen, and the M key.

    score().render('vector', 'D', 44100)   // in a browser: the drums of one track

Which muscles an exercise trains is one table, `MOF`: the main ones, then the
ones that help, as numbers into `MNAME`. The same table paints the figure, the
small body beside each exercise and the map after the run. The shapes of the
muscles are drawn by the figure's shader (`MUSG`), measured on the body at rest,
so they follow the skin as it moves.

The figure is a human body, drawn live in WebGL2. Everything about it stands
between `figure:begin` and `figure:end`: `BODY` is the mesh, its bones and how
each point follows them; `MOVE` holds the key poses of every exercise and
victory pose; `GLB` is the one drawing surface that all figures on the page
share. A pose names places and angles. A foot or hand that is given a place
stays there while the rest of the body moves, and the knee or elbow follows
from that. The body is made from MakeHuman's base mesh, which is in the public
domain (CC0); `scripts/tauceti_body.py` builds it and says where its files
come from. Two tests watch over it: one compares its proportions with a man's,
the other plays every movement and looks for slipping feet, joints past their
limits, jumps, and knees that do not bend. Without WebGL2 the older flat
drawing stands in, on the same bones.

The film at the start uses that same body. `shell:begin` to `shell:end` holds
the shaders, `inkDraw` the printed marks, `REEL` the film's own poses, and
`SHOW` its three shots and their timing, which `intro` in `THINGS` is cut to:
change one and change the other (a test checks the cuts). Without WebGL2 a
still opening plays.

### Surviving a restart

Dispatches live in memory; seq cursors live on disk. After a restart the two
disagree. The cursor sits at the head, the catch-up finds nothing, and the
Ledger comes up empty over events still sitting in the sources' own ledgers.
So the first tick of each process re-reads the recent window regardless of the
cursor. Dispatch ids are derived from the source's seq, so this is idempotent,
and the timestamps are the events' own, so nothing resurfaces as unread.

The two state-derived adapters (press room and outreach queue readiness) get
this for free, because they recompute from what is on disk on every tick.

## Run

```
run_hub.bat            # foreground-ish (logs to hub.log)
run_hub_hidden.vbs     # hidden starter
scripts/concierge.ps1  # port-guarded fleet autostart (see below)
scripts/shot.py        # headless screenshot, e.g. shot.py wide 3440,1330 theme=ivory 2
scripts/probe.py       # live layout boxes at each breakpoint, via ?probe=1
scripts/look.py        # shot + measured box in ONE run, e.g. look.py desk .assembly
scripts/crop.py        # crop a region out of a shot for close reading
scripts/contrast.py    # relative-luminance ratio between two tokens
scripts/dial.py        # measures the almanac's dial against the sun it draws
scripts/dumpdom.py     # dump the live DOM; summarises the desk's node counts
scripts/sound/         # renders the hall's sounds in node and measures them beside real ones
scripts/tauceti_body.py # builds the body of Tau Ceti HIIT's figure into its page
```

`shot.py` and `probe.py` are the visual-check pair: a screenshot shows where a
box ended up, and the probe shows how wide it was *allowed* to be, which is
the number a `clamp()` never reports. Both drive headless Chrome and neither
needs the hub restarted.

A Claude session never runs these on the owner's PC, nor starts any browser
there from a command line (the owner, 2026-12-22). It looks at the hall in the
Claude app's own browser pane, or on another machine.

For anything anchored to the bottom of the screen, meaning the whole signal desk,
use `look.py` instead of pairing the two. Headless Chrome reports
`innerHeight` about 99px shorter than the surface it composites the shot
onto, so a crop taken from probe coordinates lands under the machine and
reads as "the part isn't rendering". `look.py` takes both from one render
and re-applies that offset; `?probe=3` paints the boxes into the shot and
outlines the hardware if you want to see it with your own eyes. Check any
new machine tone with `contrast.py` before trusting it against the floor.
The old housing colour measured 1.05:1 there.

`dial.py` exists because the almanac's plate is the one thing in the hall a
screenshot cannot check. Its first version drew a day arc of exactly half the
ring under a tape reading DAYLIGHT 13:13, and an hour ring on the wrong pitch,
both of which render as a perfectly handsome dial. The script reads the SVG
back out of the page and measures the arc, the pitch and the tick normals
against the times engraved on the plate's own crossings.

Python 3.11 with `fastapi`, `uvicorn`, `httpx` (all present on the global
interpreter). `psutil` is optional and only feeds the instrument case.
Without it the processor, memory, traffic and store dials simply read
nothing. VRAM comes from `nvidia-smi` if there is one on `PATH`; a
machine with no NVIDIA card is a normal machine and that dial rests at zero.

Keepalive: `scripts/concierge.vbs` runs `concierge.ps1` at logon and every
five minutes after. The logon run brings the fleet back after a reboot; the
five-minute run brings back a service that dies mid-session. On 2026-09-04
six of these services died together mid-session and nothing noticed until a
human did, the next morning. A logon task cannot help with that, because
nobody logs on.

Each gate is asked for a real endpoint, not a TCP handshake: a wedged uvicorn
keeps its listening socket open long after it stops answering. Headers are
part of the probe. Ground Station rejects anything without `X-PMH` and would
otherwise look permanently sick. The two failure modes are then treated very
differently, because they carry different risk:

- Port silent: just launch it. Nothing is running, so there is nothing to
  break, and the launch happens on the first cycle that sees it.
- Port open but not serving: something is holding the port without doing
  its job. Killing is destructive and a false positive would take down a
  healthy service on a loop, so this path needs the failure to repeat across
  cycles, and only ever kills a PID read off the listening socket whose
  process name is a known server (`python3.11` among them, and the Store
  launcher's name is why killing by the name `python` misses these).

Both paths are rate limited: no service is touched more than once every ten
minutes, or more than three times an hour. A service that crashes on startup
is a job for a human, and relaunching it forever is worse than leaving it
down. A healthy fleet writes nothing to `state/concierge.log`. Every line in
that file is a change of state, so it stays readable by eye.

Docker Desktop is on the list too, probed through Ollama on `:11434`, because
Ollama runs in one of its containers and the Press Room cannot print without
it. On 2026-11-17 Docker Desktop had been started from inside a Claude session.
The Claude app updated itself that afternoon, took its process tree down, and
Docker went with it. Five nightly editions stopped after the crawl. Docker gets
the launch path only. If Docker Desktop is already running while the port is
silent, it is still booting and is left alone, and it is never killed: stopping
it drops every container and can lose the WSL GPU adapter.

Every launch goes through WMI (`Win32_Process.Create`), so the new process
belongs to the WMI host and not to whoever ran the script. A tree kill of the
caller, or the end of a scheduled task, cannot reach it. Start fleet services
by hand the same way, or run `schtasks /run /tn AtriumConcierge`.

Syzygy (`anime-rss-auto`) is in the list now, twice, because it is two processes. The
panel on `:8767` is the half a human looks at; the watch daemon behind `:8766`
is the half that does the work, mirroring new episodes into the Jellyfin
library and writing the ledger this hub reads. The daemon holds a socket only
by accident, through the Jellyfin webhook listener it starts alongside its sync loop,
and that accident is the only way to ask whether it is alive. It died on
2026-09-04 and did not come back at the next logon. The panel kept answering
perfectly, so nothing looked wrong from here; for two days the Ledger gained an
`anime.landed` line only when a human pressed Sync by hand.

Startup shortcuts still start both halves at logon, and the Press Room still
has its own `YoRHaNews-Server` logon task; all of them are listed here as a
safety net rather than as their owner, and the port guard is what keeps the two
mechanisms from fighting. Services are spawned via WMI so they are parented
outside the task's job object and survive its execution time limit:

```powershell
$a = New-ScheduledTaskAction -Execute 'wscript.exe' `
       -Argument '"X:\A-Code\Github\atrium\scripts\concierge.vbs"'
$logon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$logon.Delay = 'PT15S'
# A repetition on the logon trigger alone only starts at the NEXT logon, so a
# second, time-based trigger carries the five-minute cycle on this session too.
$every = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) `
           -RepetitionInterval (New-TimeSpan -Minutes 5)
$every.Repetition.Duration = ''          # empty means indefinitely
$s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew `
       -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -StartWhenAvailable
Register-ScheduledTask -TaskName 'AtriumConcierge' `
  -Action $a -Trigger @($logon, $every) -Settings $s
```

A second task, `AtriumConciergeLogon`, runs the same script once at logon and
never again. It exists because a disabled task fires nothing, its logon
trigger included. On 2026-10-18 a maintenance script disabled
`AtriumConcierge` so it would stop relaunching services mid-job, the machine
hung before the script could enable it again, and after the reboot five of
the eight services stayed down. The fallback runs only at logon, so it cannot
fight a maintenance job that is still running. When both tasks start together
the script holds a named mutex (`Local\AtriumConcierge`): the second copy
waits for the first, then finds every launch inside its cooldown and does
nothing.

```powershell
$t = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
       -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew -StartWhenAvailable
Register-ScheduledTask -TaskName 'AtriumConciergeLogon' -Action $a -Trigger $t -Settings $s
```

Anything that disables `AtriumConcierge` for maintenance must enable it again
in a `finally` block, so a script that fails halfway still restores it.

`run_hub.bat` is ASCII with CRLF line endings, and must stay that way.
`cmd.exe` parses a `.bat` by byte: bare LF endings make it drop the first
characters of every line (`setlocal` runs as `ocal`, `python server.py` as
`server.py`), and the hall then fails to start with an empty log, because the
redirect that was supposed to capture the error never parsed either.

Tests, all of which must stay green:

```
python tests/test_feed.py         # adapters, dispatch ids, the Outreach privacy rule
python tests/test_almanac.py      # the forecast, its cache and the place override
python tests/test_web_assets.py   # scripts parse; every id, file and texture exists
python tests/test_sound.py        # every sound of the hall, made in node and played to a stand-in page
python tests/test_tauceti.py      # the training log: merging, the bell, the routes, the Sync button; the app's sounds and how they start
```

## Adding a future web UI

Add one entry at the end of `SERVICES` in `server.py` (id, name, short, wing,
url, addr, sigil, desc_key, launch_hint, order). `order` is where its arch
stands in the wing, left to right. Its place in the list is what its glass and
crest are drawn from, so leave the entries before it where they are. Add `"bell": True` to hang a call
bell for it; `short` is the name on the bell's plate. The gate renders immediately with the
fallback sigil and a status lamp, and a hall already open picks it up on
its next poll once the hub has restarted. A service taken out of
`SERVICES` leaves the open hall the same way. Then:

- Add `desc.<key>` strings to both `STR` tables in `static/js/app.js`.
  Without them the gate shows the generic description.
- Give it its mark: add the service to `HUE` in `icons/gen.py` (its
  enamel, its velvet dye for both themes and its card ink), draw its
  subject and its small cut, run `python icons/gen.py` so `#mark-<id>`, `#mark-<id>-s` and
  its velvet rules land in the generated blocks, and add the id to
  `KNOWN_SIGILS` in `app.js`. The gate and its Ledger medallions use the
  mark only for ids listed there, and fall back to `#sig-fallback` and the
  house claret otherwise.
- Write an adapter tick in `server.py` if the service should feed the Ledger
  or the gate's stat line.

## The marks

`icons/gen.py` draws every service's badge and is the one source for its
colours. Each mark is an enamelled badge cut from one die (a turned gilt
lip, translucent enamel over engine turning and a stone at the crown)
holding one subject drawn from photographs of the real object and cut into
flat planes of tone along the hall's key light. Each has a small cut for
the Ledger, for a gate whose mark comes to under 56 screen pixels (every
hall up to 2200 wide on an ordinary screen; from 2560 up the gates show
the full cut) and for a future favicon.
`HUE` holds each app's enamel beside the dye of the velvet its gate hangs
(per theme) and the ink its day card is printed in, so the house follows
the mark. The fanlight's glass is still picked by the gate's hash. DESIGN.md, "App marks (v7)",
describes the seven.

A plain run writes only this repository: the generated block of marks in
`static/index.html` and the generated velvet rules in
`static/css/palace-gates.css`. Both are rewritten wholesale, so a mark left
out of `HUE` is a mark deleted from the concourse.

```
python icons/gen.py
```

Building an app's own brand directory (favicon, PNGs, maskable tile,
manifest) is opt-in. `--brand` refuses app names it does not know, refuses
any directory outside this repository unless `--allow-outside-repo` is
given, and rasterises through `icons/raster.js`, which runs only under the
Atrium kit's Playwright shim. For Autopilot, `--allow-outside-repo` without
`--out` also rewrites the inline `<symbol id="applogo">` in
`anime-rss-auto/static/index.html`, between its sentinels, when the page has
them. Builds under
`icons/_build/` stay out of git. The owner syncs the apps after signing off
on the marks.

```
NODE_PATH=/x/Github/atrium-wt/_kit/shim python icons/gen.py --brand autopilot --out icons/_build/autopilot
NODE_PATH=/x/Github/atrium-wt/_kit/shim python icons/gen.py --brand autopilot --allow-outside-repo
```

`tests/test_web_assets.py` checks that the page carries what the generator
draws, and that every velvet, as the sheets serve it, stays in the colour
family of the ground its mark is drawn on in the page, under the leaf's
luminance and apart from its wing's other cloths, open or dark, and a
little apart from the other wing's. It also fails if any rule or script
hangs a gate in a cloth by another road than the generated dyes and
`velvetFor`: a layer of colour over the velvet, a rule that singles out
one gate for anything but its custom properties, a filter or blend that
turns a house's hue, or a property name spelled in escapes or built from
pieces. No mark, cloth or card ink may be the clock's sapphire.

## Debug URL parameters

Not persisted, for testing only: `?theme=onyx|ivory|system` (anything else
is Follow system) · `?lang=en|zh` ·
`?wing=salon|bureau` · `?motion=full|reduced|system` · `?ui=s|m|l` (engraving
size) · `?entrance=0|1` · `?prefs=1` · `?ledger=1` (opens the drawer, which
a headless screenshot otherwise cannot reach, since it takes a click) ·
`?steam=1` (freezes a steam burst at four life stages for screenshot QA) ·
`?probe=1|2|3` (layout boxes in the page title; 2 adds the desk's hardware
and the Almanac's registers, 3 also paints the numbers and outlines the
hardware in the shot).

## Fonts and textures

Fonts are bundled locally (no CDN, no external fetches): EB Garamond
(OFL 1.1) and LXGW Heart Serif, 霞鹜铭心宋, a Kokoro Mincho derivative
under the IPA Font License, shipped byte-for-byte because a subset would be
a derived work under that licence. It replaced Noto Serif SC, which was a
modern Songti reading as a web page beside Garamond, and 25 MB to Heart
Serif's 11. See `static/fonts/LICENSE.txt`.

The textures in `static/assets/tex/` (leaf, stone, veneer, velvet, damask,
carpet, glass, smalti, card, bronze patina) are baked on the CPU with numpy
by `scripts/materials.py`, `materials_gates.py`, `materials_room.py`,
`cabinetry_tex.py` and `desk_materials.py`; rerun a script to rebake its
set. Two older ones (engine-turned steel, riveted iron plate) were generated
locally with FLUX.2 [dev] via ComfyUI and flattened to low-contrast mid-gray
so they overlay-blend into either theme.
