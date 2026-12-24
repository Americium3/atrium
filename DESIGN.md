# Atrium: design contract (v2)

Master entry portal for all local web UIs. Reviewed by a 4-judge panel
(requirements / art direction / UX / technical); every blocker and major
finding is folded in below. This document is the implementation contract.

## Concept

Atrium is a grand Art-Deco entrance hall. Every destination web UI is a
Gate: a tall arched portal opening off the hall. Two wings:

- Salon (play): Ground Station, Arsenal, Syzygy, Tau Ceti HIIT
- Bureau (work): Outreach Desk, The Press Room, Bourse

A brass mode lever re-lights the hall toward one wing. A gilded dispatch
column, the Ledger, collects the last week's news from *all* services
regardless of wing. First run: theme = follow system (resolved pre-paint),
wing = SALON, Ledger filter = ALL.

Since v6 the hall is dressed as the foyer of a 1930s picture palace. Every
surface follows the material law in "The picture palace (v6)" below.

## Color tokens (contrast-verified matrix)

| Token | Onyx (dark) | Ivory (light) |
|---|---|---|
| base | `#0c0a07` | `#f4efe4` |
| surface | `#141109` | `#ece5d4` |
| chrome neutral | `#3a3427` | greige `#d8d2c4` |
| ink (body/detail/time text) | `#e8dcc0` | `#2a2416` |
| ink faint | `#8a7f63` | `#6b6252` |
| gold accent | `#d4af37` (9.4:1 on base, AAA) | `#7a5f1e` for text (≥4.6:1); `#9a7b2d` only for display type ≥24px and decorative rules |
| champagne highlight | `#f1e3b6` | `#b8963e` |
| platinum accent | `#c9cfd8` | deep palladium `#5b6470` |
| platinum highlight | `#eef1f5` | `#8b93a0` |

Rules: all body-size text ≥4.5:1 against its base. In Ivory, small text is
ink, never gold. The wing metal is carried by **exactly three surfaces**:
lever needle, masthead underline, active-gate frames + stage glow, so the
re-light reads even in the weakest cell (Bureau × Ivory).

## Ornament density budget (anti-kitsch law)

Each ornament family is fenced to the surfaces named here. What it is made
of follows "The picture palace (v6)".

- Sunburst rays: **entrance only**, never in resting chrome. They are the
  entrance's etched door glass, the fanlights over its doors and on its
  canopy's crest, and the terrazzo poured at its threshold.
- Rosette: gone from resting chrome. The masthead monogram is an enamelled
  badge in a knurled turned-brass bezel, and the Preferences trigger is a
  nickel escutcheon with its keyhole cut through. The `#rosette` defs stay in
  the markup; nothing at rest draws them.
- Stepped frame: the gates, and the clock niche's mitred proscenium.
- Cartouche (a stepped lozenge with a black enamel field holding the service
  mark): the gates' fanlight hub and the Ledger's cards. On a gate it sits in
  a machined bezel.
- Turned-metal medallion (a spun disc drawn in sectors, so it takes the light
  as a bow tie): the three masthead controls only.
- Double hairline rule: the printed border of the Ledger's programme cards.
  The day breaks are a brass collar on the main and one engraved groove.
- Clock-only classes (v3.2): the octagonal case with its stepped
  shoulders, the four diagonal spandrels, the knurled bezel, the fret band
  and the guilloche field belong to the concourse clock and appear nowhere
  else. The clock is also the one place a fourth wing-metal surface is
  allowed (quarter numerals, spandrel lozenges, subdial rings, the seconds
  baton). It is the hall's single jewel. Since v6 the case is statuary bronze
  with leaf on its bevels only.
- Service marks (v3.2, redrawn in v7): gate cartouches and Ledger cards
  carry each service's own coloured mark rather than a monochrome sigil.
  This is the one sanctioned break in the hall's monochrome discipline. The
  marks are enamelled badges cut from one die (see "App marks (v7)"), and
  the service's own favicon, taskbar tile and masthead take the same
  drawing once the owner has signed off on them. Services with no mark fall
  back to the line-drawn keystone sigil, which still tints with `color`.
- Concourse vocabulary (v4, dressed in v6). *Wall*: a dentil cornice
  broken by console blocks over a relief frieze, damask hung bay by bay,
  antique-mirror pilasters between reeded fillets, torchieres in the outer
  bays, onyx pier lights between the portals. *Case*: the aisle boards are
  wall cases of the foyer (see v6). *Floor inlay*: a foyer medallion and two
  paired roundels of poured terrazzo, floor only; the compass and roulette
  language is banned there. The floor is still the one surface where
  ornament is **cut rather than stroked**.
- Palace families (v6), each fenced: velvet (gate houses, the stanchion
  rope, the entrance's rope), bulbs (the focus ring and the entrance's
  canopy),
  title cards (the day screen), smalti (the clock niche), stanchions (the
  near flanks of the floor), typewriter keys (the key plate).
- Hairline tokens: 1px and 1.5px; a double rule = 2×1px with 3px gap.
  Hairlines are for engraving, card borders and rules. Mouldings take real
  widths from the object they belong to.
- Ban list: no outer glows on gold. Only emitters bloom: lit glass,
  bulbs, coves, alabaster, onyx, jewel lamps and the opal dial. The v2 bans
  on multi-stop metallic gradients and bevel/emboss are lifted by the v6
  material law. Light may travel over gilt (a gate's sheen on hover and focus,
  the masthead's sweep, the clock's glints); it never crosses lettering.

## The picture palace (v6): the material law

A bake-off on 2026-09-23 built three directions on the real code (a
Chrysler lobby, a liner after midnight, a picture palace) and put them to
three judges. The picture palace won, with grafts from the other two. The
hall is the foyer of a 1930s cinema. Each gate is a small gilt proscenium:
archivolts telescoping out of a lit fanlight, a black glass sign on the
transom, a velvet house over a cinema screen, a lacquer apron carrying the
live line. The clock hangs in a bronze niche, brass call bells hang from the
canopy, and
the floor is waxed terrazzo with a foyer medallion, a wool runner and velvet
rope. Onyx is the house before the show, with its lamps lit. Ivory is the
foyer with the doors open to the street: nothing is lit, the tabs are tied
back and each screen shows its title card. The room is the same object in
both themes; only the hour changes.

### The law

1. Metal is six tones across a moulding, in this order: the glaze lying
   in the reveal, shade, body, the crest turned to the light, relief body,
   the lip. Per theme: `--au-*` gold leaf; `--ag-*` nickel silver, the
   Bureau's leaf (Onyx `#17140f #463d2f #938670 #f4e8c8 #b9a987 #dccaa2`,
   Ivory `#3c4046 #6e747b #aab0b6 #f6f8fa #c6cbd0 #e4e8ec`: cool and
   polished by day, a dark reflection band beside a white crest, so it never
   reads as plaster or as pale gold); `--cu-*` warm bronze; `--pl-*` bare
   plaster, for the reserved gate, chalky and matte (by day a narrow ramp
   with no specular crest); `--sb-*` statuary
   bronze, for the niche, the clock case and the house-lights board; `--br-*` a
   fixed brass for fittings that never follow the wing (bezels, lamps,
   screws, the dater, the switchgear).
2. Relief is drawn three times along the one key light: a shadow copy
   down and right, the body, a lit edge up and left. Bevels are drawn facets,
   each lit by its angle to the key.
3. Texture is baked on the CPU into `static/assets/tex` by
   `scripts/materials.py` and its siblings (`materials_gates.py`,
   `materials_room.py`, `cabinetry_tex.py`, `desk_materials.py`): leaf,
   stone, veneer, velvet, damask, carpet, glass, smalti, card, shagreen,
   bronze patina. Each is low in contrast and a few KB. Rust, verdigris and
   grime stay banned.
4. One light model per theme. At night only emitters glow; gold never
   does, it takes its light from them. Every lamp is its own layer faded by
   opacity (`.lit`, `--lamp-on`), lit only in Onyx and, on a gate, only while
   the gate stands in the lit wing and its line is open. By day nothing is lit
   and the skylight, up and a little left, is the key light.
5. The wing's leaf leads every fixture through `--lead-*`: gold in the
   Salon, nickel silver in the Bureau, plaster on a reserved gate. The lever
   re-leafs the hall. The three wing-metal surfaces of v2 still read
   `--metal`; the wordmark's nickel face and the crown join the throw as a
   crossfade, not as a fourth surface.
6. Nothing crosses lettering. No line, seam, joint or light ever crosses
   a line of lettering, including a curtain's meeting line. A plate that
   carries words is one piece.
7. Gate text has a floor: every gate string (name, description, status,
   address, lamp word, service note, launch notice) is 10px or more at every
   size from 1280x800 up, and none clips. The status tightens its tracking
   (never under 0.05em) and then takes a second line; the house gives up the
   height.
8. Siblings are a family, never twins. A gate's archivolt count, metal
   chord, relief programme, fanlight glass and glazing, the velvet's fold
   pitch, valance swags, crest and day card come from an FNV-1a hash of its
   service id, walked in the order the services joined the registry
   (`joined`), never the order they stand in, so neither a new service nor a
   new order repaints the ones already standing (`palace.js`). The velvet's colour and the ink of
   the day card are not hashed: each gate takes them from its own mark (see
   "App marks (v7)"). Dials, pier lights, damask bays,
   dado slabs, console blocks, Ledger cards and desk panels vary the same
   way. Fixtures do not vary: sign, transom, cartouche, imposts, apron, lamp
   and plinth are the same on every gate.
9. Specular: one hover sheen crosses a gate's gilding. Glass, crystal,
   mirror, lacquer and black glass signs each carry one reflection band,
   which stays where it is drawn and never doubles.
10. Reflections: each portal is flipped in the wax with its own paint,
    and the niche has its own. Every lamp throws a rippled streak on the
    floor (torchieres, pier lights, lit fanlights in their own glass
    colour); the streaks are lamp layers, never clones. By day
    the floor gives back only the gilt and the screen, at 1.5 × `--mirror-a`.
    The desk stands on wool and returns nothing.
11. Performance: only transform and opacity animate (v8 adds one canvas and
    one iris, see "The living house"). Blurs are static on
    inner elements, with the moving transform on a parent. The clock is two
    sheets, a still dial painted once and a thin moving sheet, and each part
    on the moving sheet is its own layer turned by the compositor, so the
    sweep costs the page no layout. The Statistics needles turn the same
    way, each a sheet over its dial. The floor's SVGs carry no paint servers
    (patterns or gradients): the inlays' figure and sheen are HTML layers
    over each inlay.

### Surface by surface

- The gates: see Gates (R9) for their states.
- The clock niche: statuary bronze glazed dark, with leaf near a tenth of
  it (measured 4.8% by night, 7.9% by day, dial excluded): the case's eight
  bevels, the fillet round the smalti, the crest, the sill nosing's lip and
  the bosses' crowns. The smalti are glazed and darken toward the foot. The
  sill is book-matched stone, Portoro by night and Calacatta by day, with a
  gilt fillet on the plinth line.
- The masthead is the canopy fascia, book-matched Portoro by night and
  Calacatta by day, laid slab by slab from the clock's axis. ATRIUM is cast
  gilt standing off the stone, with a nickel face that crossfades over it on
  the Bureau throw. GRAND CONCOURSE, the date and the captions are cut and
  gilded. A crown stands over the clock's axis, built as the Chrysler's is:
  three arched tiers telescoping up and back, pierced with triangular
  windows, lit at night. Framed relief panels fill the fascia either side of
  it as a pair, both the length of the narrower gap and neither hung under
  110px × `--ui`. The crown stands under the fascia's crest moulding, sized
  to the height between it and the fascia's foot, and is cast up to a fifth
  smaller again on a tight masthead; it is stowed only when even that would
  touch the title or the date. The Ledger hatch is a domed brass cap
  whose unread signal is a jewel lamp; Preferences is a nickel escutcheon
  that turns 22.5 degrees on hover and focus.
- The call bells: turned brass and nickel silver on cords from behind the
  canopy, one to a service. Night's black glass plate takes a red glow at its
  head when its bell is lit; by day the plate itself turns to oxblood. See
  "The call bells".
- The wall: a rolled crown, the dentil course (lit tops, shaded returns,
  cast shadows), a bed mould, the relief frieze and a fillet over the lamp
  trough, broken over every pier and pilaster by a cast console block. Onyx
  pier lights stand in every gap between two portals, and between each case
  and its nearest portal wherever the aisles stand, placed from the solved row and
  never beside the clock; at night the onyx is a lamp, by day dead stone.
  The damask is hung bay by bay, each bay its own dye lot. The dado is
  book-matched stone under a gilt chair rail, over a black skirting with two
  channelled nickel strips, whose top meets the portals' plinth nosing.
- The floor: polished terrazzo; the medallion and roundels poured into
  it; a red wool runner; brass stanchions with velvet rope along the near
  flanks, each rope's sag its own.
- The cases (Statistics, Almanac, wherever the aisles open, on an aisle
  tall enough to hang them): wall cases in
  book-matched veneer with crossbanding and stringing (macassar ebony for
  Statistics, figured walnut for the Almanac), a gilt bolection frame round
  a black glass door, a cast crest on the top rail and a brass picture lamp
  lit at night. The dials are turned brass bezels over enamel faces with a
  red lacquer arc from 85; the Almanac's sky plate is enamel in a satin
  bezel, and its moon a shaded ball under its own crystal.
- The Ledger and Preferences: see their sections.
- The house-lights board: an upright switchboard on a bronze standard at
  the foot of the runner (see "The house-lights board").
- The key plate: black verre eglomise in a gilt moulding, with each key
  set as a typewriter key (a ring in the wing's leaf, an ivory top, the
  legend cut and filled). Black glass in both themes, like every sign in the
  hall.

## The living house (v8): the law of motion and sound

Until v8 the hall at rest was silent architecture. The owner asked for the
opposite on 2026-12-22: the drawing stays as it is and the house around it is
awake. What is new is light, air, weight and sound, and each of them belongs
to something standing in the room. Two things did change in the drawing, both
at the owner's word: the wall, which was flat, is folded into an apse, and the
band of running news is gone, with call bells where it was.

### The law

1. Three tempos. The house breathes (loops of 6 s and longer, each too slow
   to pull the eye), it answers (a spring that starts in the frame of the
   pointer or the key), and it performs (one set piece per event: the throw,
   an opening, a landing, a dispatch, the hour). A set piece never delays the
   act it dresses.
2. Things move as they are made. Brass and iron ring and settle, velvet
   swings late and heavy, wax ripples, light has no mass. One spring solver
   (`Motion.spring`) serves them all, with a stiffness and a damping each.
3. Air and light are one canvas. `light.js` draws the lamps' breath, the dust
   in it, the follow spot, the ripples in the wax and the wave a throw sends
   through the room in one WebGL pass. It stands over the wall and the floor
   and under every arch, case and clock, so it never crosses lettering (law 6
   of v6 stands). It writes light premultiplied with no alpha, which adds to
   the room without a blend mode.
4. By night light is added. By day nothing is lit: the sun's own patches
   drift over the wall and floor and motes turn in them.
5. DOM moves by transform and opacity only, through the compositor (WAAPI) or
   the individual `rotate`, `translate` and `scale` properties, which compose
   with the transforms the hall already owns. The eight boxes the entrance
   poses are never moved; their children are. The one exception to transform
   and opacity is the iris the theme opens through, a clip on a picture.
6. Everything here waits for `whenLive` (the entrance landed, skipped or
   suppressed), stops in a hidden tab, stops behind the Ledger's scrim and
   Preferences, and is absent under reduced motion. A machine that cannot
   hold the frame loses the dust, then the canvas's resolution, then the
   canvas (`Motion.tier`); it never loses a function.
7. Sound is made on the spot, by things that touch. There are no sound files.
   `foley.js` works out each one from what happens in the drawing: how long a
   contact lasts, what it strikes and in how many ways that rings, how cloth
   and wood rub. It runs in a worker, so the page's own thread never waits for
   a sound. A browser opens audio only on the reader's own press, and the
   house never makes a noise before one. SOUND in Preferences is OFF, EFFECTS
   (the default) or FULL HOUSE, which adds a quiet room tone; M mutes and
   restores from anywhere, Preferences included. See "The foley room".
8. Modules talk by events and never reach into each other. `app.js` announces
   what happened (`atrium:throw`, `atrium:gate`, `atrium:ledger`,
   `atrium:dispatch` and the rest, listed in `motion.js`), and light, motion
   and sound each answer in their own file. Delete any of the three and the
   hall still works.
9. No text runs. Not a ticker, not a crawl, not a line that turns itself over.
   What is new is said once, by the thing it concerns, and stays where it was
   put until it is read (see "The call bells").
10. Depth is real. The room is seen by one eye (see "The apse"), and whatever
    is hung or stood in it takes its place and its size from that eye, never
    from a shadow drawn to look like depth.
11. The room stands still. The walls, the arches, the clock, the cases, the
    floor and every light band on them are built: no movement of the pointer
    moves them, not by a pixel (the owner, 2026-12-22: "a room which is
    immobile"). Until then the eye leaned with the pointer and the arches
    turned to look at it, and the whole hall read as shaky. What a hand really
    touches may give: a bell, a rope, a curtain, a knob. The light that
    follows the pointer is light, and moves nothing.
12. A hall at rest costs next to nothing. It is mostly still, so it is mostly
    not drawn again:
    - A loop runs on the compositor or it does not run. Chrome keeps a loop
      on the page's own thread, styling the whole hall in every frame, when it
      turns an `svg` by `rotate`, `translate` or `scale` (put a plain box
      round the drawing and turn that) and when its element is not displayed
      (a lamp's loop stands by day).
    - No standing `will-change` on what is drawn and still. What only a
      throw moves is lifted on to its own surfaces while a throw is on
      (`.astir`, `motion.js`) and laid down after: kept up, they more than
      doubled what the graphics card put together in every frame. Lifting and
      laying down each draw the whole floor again, so the hand has to rest on
      the switch or press it: the switch stands in the middle of the way from
      arch to arch, and a pointer crossing it lifts nothing.
    - What loops never takes a second animation of the same property. One
      flash on a looping light put that loop on the page's own thread for
      good, so a flash has a part of its own (`blaze` and `glint` beside the
      halo and the shine, `living-masthead.js`).
    - What is redrawn has a size of its own. The hall is exactly one screen
      high when it fits (`#hall.fits`), and a pane in a case grows from
      nothing: measured by their contents, both were laid out twice at two
      sizes for every new reading, and the marble was drawn again each time.
    - A `mix-blend-mode`, `filter` or `backdrop-filter` on or over anything
      that moves at rest is a surface of its own in every frame, so light laid
      on what moves is a low alpha and not a blend. A scrim that is not up is
      `visibility: hidden`: a clear one still blurred the hall behind it.
    - A job in `Motion.job` that can wait returns the ms it can wait, and the
      loop sleeps.

### The foley room

The first sounds of v8 were oscillators and filtered noise, and the owner
heard it at once: "synthesized and mechanically synthesized" (2026-12-22).
They were made again, one at a time, and measured beside real curtain rings,
switches, drawers and bells. No recording ships with the hall, and none was
copied into a table. What the measuring taught is written here.

- A contact has a length. Steel meets steel for a tenth of a millisecond and
  a palm for five, and the shorter it is the brighter it rings what it hits.
  Hardly anything touches only once, and the second touch is never on time.
- A body rings in dozens of ways that have nothing to do with one another,
  and the high ones die first. It keeps its own set for good; a take changes
  only where it was struck, and how hard.
- Nothing holds a note but a bell, the clock's gong and a glass. A line that
  stands still over a click is what gives a machine away. A bell is told from
  a glass by its low notes, which ring on when the top has already gone.
- Rings, cloth and drawers move in fits. A ring on a rod knocks in clusters
  with gaps between, cloth goes over fold by fold, and a drawer sticks before
  it lurches.
- A blow has an afterwards. Something loose answers it within half a second,
  25 to 35 dB down.
- Weight belongs to what is heavy. Cloth and light rings carry almost nothing
  under 500 Hz and take 10 ms or more to rise. With a hard front and a low
  end a curtain sounds like a shot.
- The walls are near. What stands in the room hears early returns and a tail
  that is gone in under half a second. A longer tail puts a haze on every
  click however faint it is, so only the call bells, the hour, the front
  doors and what is heard from two rooms off have the whole hall behind them.
- A take is heard once. The worker makes the next while the page is busy with
  something else, and the page keeps a shelf of them. Hover sounds are the
  quietest in the house, since a hand passes over things all day.
- A sound falls when the thing lands. The curtain's rings reach the bracket
  at 200 ms, the drawer its stop at 260, the notice its tacks at 127 and the
  dater its pad at 58. Change a movement and its take in `foley.js` changes
  with it; `tests/test_sound.py` holds the blows to these times.

The bench is `scripts/sound/`. `render.js` writes every take as a file and
`house.py` puts the room round it. `report.py` sets each take beside the
range measured on real things of its kind; those ranges are plain figures in
`real.json`. `lines.py` finds notes that are held too long, `vary.py` takes
that are too alike, and `ear.py` asks a sound classifier what it hears.

`sound.js` is the rest: which event is heard, from where, and what gives way
when more than 24 things sound at once.

## Geometry system

Gates 1:1.9 (design 300×570), stepped shoulders = 3 steps of 6px, keystone
sigil zone 96×96. All sigils drawn on that 96 grid, centred on (48,48). The
fallback sigil keeps the line rules (1.5px stroke, zero corner radius, at
most one accent-filled shape); the app marks are enamel and follow "App
marks (v7)". One shared
SVG `<defs>` block for frames, so every gate provably uses identical ornament
paths. A generic fallback sigil (plain deco keystone) exists for future
services without custom art.

## Typography

- Display caps: EB Garamond (wght ~540), tracking 0.18–0.28em, never below
  0.15em anywhere (including animation end states);
  `font-variant-ligatures: none` on tracked caps.
- Addresses / stat numerals: true caps + `font-variant-numeric: tabular-nums`,
  11–12px, tracking 0.08em. (Not "small caps"; digits have none.)
- CJK: LXGW Heart Serif (霞鹜铭心宋, a Kokoro Mincho derivative), second
  in `--serif`, so it sets every Chinese character in either language's
  hall (a CJK anime title in the English hall included). It fills only what
  EB Garamond lacks, and EB Garamond has every other glyph the hall uses.
  Runs in the other language carry `lang` for speech; the face does not
  depend on it. Tracking 0.25–0.35em on display lines only, body tracking 0,
  `text-transform: none`. Slightly larger CJK body size to reconcile x-height
  with Garamond. It replaced Noto Serif SC: a modern Songti reads as a web
  page beside Garamond's old-style, where a warm Mincho reads as the same
  hand cutting both alphabets. The face has ONE weight, and the `@font-face`
  declares 200–900 anyway: a face that claims the range is never
  synthetically bolded, and CJK strokes at 10px do not survive faux bold.
- Signage stays English in both languages: ATRIUM, SALON, BUREAU, lamp
  words OPEN/DARK, engraved architectural terms (zh translation provided as
  `title`/aria). Sentences (descriptions, headlines, day breaks, settings
  labels) localize fully with tracking 0.
- `@font-face`: `font-weight: 400 800` (EBGaramond-wght.ttf) and `200 900`
  (LXGWHeartSerif.ttf), `font-display: swap`, both preloaded; no italic
  styles anywhere. Long-lived Cache-Control on `/static/fonts`.
- The CJK face ships byte-for-byte. It is under the IPA Font License,
  where a subset is a "Derived Program" that must be renamed and shipped
  with its source, so the 11 MB file is not an optimization target, and
  woff2 recompression is off the table for this face.

## Entrance animation (timeline)

The reader arrives from the street and walks in. It plays on every load.
From the page's first frame to the lit hall at rest it takes 3.1 to 3.5 s at
1920 and 3.4 to 3.7 s at 3440 on a browser that has drawn the hall before
(4.4 s when the browser paints before the scripts have run, and 4.4 to
4.7 s on a new profile); its clock runs 2.74 s by night and 2.66 s by day
of that. A click, a tap, a
keypress or a turn of the wheel cuts it short and lands the finished hall,
lamps and all, any lamp still coming up by its own transition included.
Only the keys the hall acts on (Enter, Space, Tab, Escape, the arrows,
Home, End, Page Up and Down, the digits, W, L, P and ?) are swallowed, and
before anything in the hall sees them, so a focused lever is not thrown by
the key that skips. Every other key lands the entrance and goes on: F5,
Ctrl+R, Back, the context-menu key and the media keys still work. A tap's
click is swallowed along with it, so the tap that skips cannot also open
the gate under the finger. From done-fade on the hall is what shows, so a
click there lands the entrance and then does what it says. A change to the
whole hall while it plays (its theme, its language, its wing, from this tab
or another) and a gate opened without a press (assistive tech's click)
land it first. `?entrance=0` skips it. Under reduced motion (the hall's
setting or the system's, `?entrance=1` included) a load gets the 300 ms
fade instead: the walk would only be a run of hard cuts. PREFERENCES >
REPLAY ENTRANCE sets a one-shot `sessionStorage` flag and reloads; the
pre-paint script reads and clears it, so nothing sticks to the address
bar. The overlay is `aria-hidden`; the hall is usable underneath the moment
it lands, and the Ledger's hatch stays shut until then.

### The street and the foyer

The reader stands on the pavement 5.7 m out from the picture palace, under
the lip of its canopy. The canopy's fascia spells ATRIUM in bulbs, each
letter a gilt channel with its bulbs seated along it, between two chasing
rows of border bulbs, with a stepped crest carrying a little fanlight. Under
it hangs a coffered soffit with a downlight in every coffer. Ahead is the
entrance bay: a bronze storefront of three pairs of doors under three
fanlights, in a stepped surround, with fluted pilasters and poster cases
either side billing the hall's own rooms (THE SALON, THE BUREAU, THE LEDGER,
THE ALMANAC; under Chinese 沙龙翼, 事务翼, 消息总台 and 天象, each over 正在上映).
Brass stanchions and velvet rope make a lane to the centre pair, and a half
sunburst of two stones and brass strips is poured in the terrazzo at the
threshold.

The side pairs are etched plate glass as the cinemas of 1935 had it: a
clear field with a fountain etched into it in fine frosted hairlines (a
stepped basin, four jets a side falling to the corners with their drops, a
centre jet throwing up a sun), fans of rays in the corners, half a sunburst
in the head panel and speed lines in the low one. Each leaf has bronze
stiles and rails, a slim glazing bar, a push bar on two standoffs on the lock
rail, hinges, and an engraved kick plate. Every etched line is drawn three
times along the light that shows it: a dark line where the frost turns from
it, the frost, and a bright edge. By night the frost glows with the foyer
behind it and the canopy's downlights lie in the clear glass; by day the sky
and the sun's glare are in it. Through the clear field the foyer itself
shows. The centre pair is clear glass with an etched border and half a
sunburst on each leaf.

Behind the doors is the foyer, and it is built: a floor running from the
threshold to the far wall, a coffered ceiling, stone side walls with fluted
pilasters, and the bronze reveal of the doorway (its returns, head and sill,
16 cm deep). The far wall is the hall. The foyer is sized to it: its side
walls stand at the hall's edges, its ceiling meets the top of the screen at
rest, and its floor meets the hall's own floor on the line where that floor
leaves the bottom of the screen. The foyer's floor is the hall's floor
carried out to the doors: the same terrazzo at the size the hall's floor
shows it along that line, the same grade (by night it darkens toward the
doors as the hall's floor darkens toward the reader), its brass strips, and
the hall's woven runner with its border and fringe. The two meet on a soft
edge 25 cm deep, into which the arches' reflections fade, and the foyer's
floor goes as the reader reaches the threshold, when only that edge is
still on the screen. What the doorway and the glass show
is continuous at every moment, and it is all one room.

It is the hall's own material: Portoro by night and Calacatta by day,
statuary bronze, the wing's leaf on the fittings (gold in the Salon, nickel
silver in the Bureau), terrazzo, etched glass and bulbs. Only emitters glow
by night: the bulbs, the lit glass, the poster lamps and the frost with the
foyer behind it. By day nothing is lit, and the sun, its shadows, its
reflections and its sheen do the work.

### The walk

The camera is a person, eye 1.6 m up. It stands, takes a first step as the
sign lights, walks at a brisk pace (a steady 2.45 m/s by night and 2.6 m/s
by day at 1920, 2.6 and 2.8 m/s at 3440, a step every 1.1 m) and slows a
little at the threshold, standing still as the hall lands. Its head rises
and falls 3 cm at every step and sways 2 cm from side to side every two,
with a small roll and nod in time. It starts looking up at the sign, the
fascia's top moulding at the top of the screen (about 19 degrees up), and
lowers its gaze to level as it comes. The pitch is a real pitch about the
eye, with the principal point on the clock's dial, the hall's own eye
point. The centre pair swings in as the reader comes up to it. The walk ends
just short of the doors, the doorway's returns past the screen's edges.

Everything near moves against everything far: the fascia and the soffit go
overhead, the rope slides by at the knees, the pavement streams underfoot,
and through the doorway the hall grows slowest of all.

Before the clock starts the street is drawn out of focus (see "The hold"):
its big shapes and its light where the first frame has them, by night the
dark front and the lit doors, by day the stone under a cloud and the cool
glass. In the clock's first 200 ms it comes into focus.

Night:

- The building is dark but for its entrance: the foyer's light in all six
  doors and the fanlights, and a haze of it on the glass that hides the
  foyer.
- 130 ms: ATRIUM lights letter by letter, A to M, 68 ms apart, each with a
  stammer. The stone round the letters takes their light, and the crest's
  fanlight comes up with the last letter. From 150 ms the haze on the glass
  burns off, and through the clear glass the foyer shows, dimmed.
- 210 ms: the first step.
- 340 ms: the poster lamps. 400 ms: the soffit's downlights, row by row
  from the fascia to the wall, and with them their pools on the wet
  terrazzo, the wash down the wall, the scallops up the facade and the
  canopy's lamps in the side doors' glass. The brass of the stanchions comes
  out of the dark as they come up.
- 600 ms: the border bulbs chase, a bulb pitch every 100 ms.
- 680 ms: the centre pair swings in as the reader nears it, the right leaf
  60 ms behind the left, and folds back behind the side pairs, where it
  stays in sight through their glass. The foyer's light spills out over
  the wet stone. By about 1000 ms the fascia has passed overhead.
- 2110 ms: crossing the threshold, the foyer comes up to full light over
  half a second.
- 2240 ms: the fanlights light from the clock outward as the reader slows,
  the pair in each bay together, 100 ms a bay, their streaks on the floor
  with them.
- 2640 ms, done-fade: the overlay stops catching the pointer. 2660 ms: the
  walk ends.
- 2740 ms: the last fanlight is up and the hall lands.

Day, a low sun 15 degrees up behind the reader's left shoulder:

- The street stands under a cloud, its light cool and flat, and the doors
  give back the street. The canopy's shadow lies on the transom as a soft
  grey smudge.
- 40 ms: the cloud's shade slides off the street to the left and the sun
  comes out. As it does, the canopy's shadow sharpens and settles 16 cm
  down the wall, the glare comes up on the side doors' glass, and inside,
  the low sun lays the three doorways on the foyer's floor and up its far
  wall, the side pairs' bands broken by their bars.
- 320 ms: a glint runs along the gilt letters, A to M, the other way from
  the cloud, 38 ms apart, each crossing its letter in 200 ms, all of it
  while the whole word is in frame: gold taking the sun, never giving
  light. In the Bureau the glint is cool white on nickel silver.
- 340 ms: the first step.
- 640 ms: the centre pair swings in. As the right leaf turns through the
  angle that throws the sun at the reader, about 860 ms, its glass
  flashes: a white-hot core with a short star of light, held about 130 ms.
  The leaves' shadows draw back across the bands on the foyer's floor and
  wall as they open.
- The street's reflection thins in the glass as the reader comes close.
- 1760 ms: stepping out of the sun, the eye adjusts: the foyer, dim and cool
  at first, comes up to its own light, and the sun's bands settle out.
- 2600 ms: done-fade. 2640 ms: the walk ends. 2660 ms: the hall lands.

### How it is drawn

static/js/entrance.js draws the street as a small projective scene: every
object is a flat piece in the world, in metres, and one camera looks at all
of them. Every piece carries the camera as a CSS transform list
(`perspective()`, a roll and a pitch about the eye, the eye's place), then
the piece's own fixed place in the world. The lists are the same functions
in every keyframe, so the browser interpolates the camera's own numbers and
each frame is a true projection: nothing wobbles between keyframes. The
camera is sampled every 25 ms. A piece that has left the screen for good is
folded to nothing (`scale(0)`), never faded: an opacity animated on a piece
of many tiles drew the whole piece into a surface of its own every frame.

The hall is not a picture of the hall. Its own boxes (`#masthead`,
`#bells`, `#backwall`, `#stage`, the two cases, `#floorplane` and
`#signal-desk`) are posed by transform alone and keep their layout: the wall
pieces as a plane at the foyer's far wall, `#floorplane` as the foyer's
floor, its picture taken back through the lens that drew it (a fixed
`matrix3d`), and the board as a plane standing on the floor. The walk's last
keyframe is the identity itself, so every one of those transforms is none
as the reader stops and the hall lands without laying itself out again.
The floor's top is on a whole pixel (`round()` in atrium.css): a layer moved
by a transform starts on a whole pixel, and from its fractional top the
floor stepped up a pixel as the hall landed.
While the walk runs, anything that measures the hall to lay it out (the
band, the cases, the aisles, the masthead, the floor's streaks) reads it at
rest: `window.atRest` lifts the pose for the length of the measurement
(`html.e-rest`, `transform: none !important` on the posed boxes) inside the
one task, so no frame draws it lifted. SVG text laid out under the pose is
laid out for it (Chrome sizes the glyphs for the scale they are drawn at),
so a resize under the pose, or SVG text changed in the posed hall, is
marked, and the landing sets that text again at rest. A gate drawn again or
come alight while the walk runs joins the fanlights' cascade
(`Entrance.adopt`).

The inside is three layers over the hall and under the street: `#e-foyer`
(the foyer's floor, ceiling and walls), `#e-veil` (the inside as the street
sees it, multiplied in: warm and dim by night, cool by day) and `#e-sun` (by
day, the sun's bands, screened on). The street, `#entrance`, lies over all
of them, open at the doorway and clear through the glass. The cloud's shade
is a plain translucent blue over the street: a colour dodge and a multiply
over the whole screen were blends a GPU drawing for the first time held the
walk's start on.

Every layer is drawn once as SVG and painted into canvases while the street
stands, before the clock starts. A layer is cut into tiles, and each tile is
painted at the most pixels per metre the walk ever shows it at, times the
screen's `devicePixelRatio`, read off the camera over the whole walk (the
foyer's tiles only where the doorway or the glass shows them, and the
foyer's floor not where the hall's floor shows through it). The pieces the
reader comes closest to (the doors, their frames and reveal, the rope) are
painted for all of that, the side pairs' etched glass for 94% of it. The
rest, seen largest only as they leave the top or the bottom of the screen,
are painted for 60 to 90% of it, and the centre pair, largest when folded
behind the side pairs' glass, for 80%. Every canvas is a whole number of
pixels at each of its levels, the tile grown by under a pixel to fit, and
the side pairs, the transom, the fascia and the rope are cut only along
their bars, between their letters or below the rope: two tiles painted at
different sizes meet up to a pixel apart, and across a fine line that
shows. Each tile also keeps a copy at half size, shown until the tile has
grown past it (the level out of its stretch stands at 0.004, like a lamp
that is out, so its first showing is not its first draw), so the compositor
never shrinks a texture by more than half (it samples without mipmaps, and
a fine line shrunk further breaks into steps). A layer's own fade (a lamp
coming up, the haze burning off) is carried by its canvases, never by the
layer: an opacity animated on a layer of several canvases has the
compositor draw them into a surface at the layer's CSS size, 100 px a
metre, and enlarge it, and the rope at the reader's knees came out in
steps. Each layer's SVG is parsed once and drawn into each of its tiles at
the tile's own size. The tiles are planned while the textures and faces
come in, and the paint takes about 0.5 s at 1920 and 0.75 to 0.9 s at 3440
on this machine. Textures are inlined for the SVG, only the current
theme's, fetched only when the entrance plays, and the frost's grain comes
baked at half size (`grain-frost-small.webp`); every face the canvases set
type in is loaded first (1.5 s at most). The canvases come to 269 MB at
3440 by night and 262 MB by day, and 126 and 120 MB at 1920. Nothing is
freed until the hall lands, since freeing canvases as their pieces left the
screen made the page's thread wait on the GPU in the walk; at the landing
every canvas is emptied and every layer's picture let go at once, so the
memory does not wait for the next collection. Painting a tile during the
walk was tried and dropped: on the GPU it held the GPU's own thread for 60
to 200 ms a tile, and on the page's thread it cost the walk its frames.

### The hold

The dial and the floor line, which size the foyer, are laid out from the
page's first frame and do not move as the gates and the cases come in, so
the street is dressed at once: the plate's sketch goes in before the first
frame, and the street is built and planned in the task after it. A stage
solved later that does move them has the street dressed again. Until the
clock starts, the plate holds the screen: the street as its first frame
shows it, out of focus (`Entrance.sketch`, the big shapes and their light
projected by the same camera onto a canvas an eighth of the screen's size,
blurred, and enlarged by the screen). It is a hair short of opaque, so the
street and the hall under it are drawn now and not for the first time in
the walk's first frames, and it lifts over the clock's first 200 ms. The
hall stands at rest behind the doors while the street is painted, kept as
layers (`html.e-hold`, `will-change: transform`), so it is drawn at the size
it lands at. Once the hall has its first readings it takes its first pose
behind the glass (`Entrance.prepose`, behind the haze). Once the street is
painted, the GPU has run its drawing (a pixel read back from the last
canvas waits for it), the fanlights' cues are laid on the clock
(`Entrance.prime`, which measures the gates at rest) and three short
frames have gone out, the clock is handed its start 56 ms ahead, so the
frame that starts every animation goes out before anything moves.

A GPU drawing for the first time (a new profile) takes 1.4 to 1.9 s to run
the street's drawing, and then draws the hall at each new size it meets
for the first time: at 3440 the walk's first step met them all at once and
froze for 300 to 900 ms. Where the drawing took over 400 ms, the hall is
run through the walk for a few frames under the plate and put back, and
the clock waits for ten short frames, so the walk runs clean and the hold
takes about a second longer. A hub slow to answer holds the hall's pose
900 ms at most. Past 2.5 s the clock starts once the frames run under 50 ms
apart again, never inside a freeze. A street that has not started by 6 s
lands the hall (`performance.mark('entrance-give-up')`), since a walk
started inside a freeze would spend its first second in it; under a machine
held busy by other work the walk can still stall for a few hundred ms, as
the hall itself does. A hall loaded in a tab nobody is looking at holds the
street until the tab is first shown. A resize while the street stands
dresses it again for the new screen; once the walk has begun, a resize
lands the hall. At the landing the street's layers go at once, which costs
one frame of 100 to 180 ms at 3440 while the compositor draws the hall
again; the desk's breath waits for that frame to go out, and stands down
if the lever has been thrown in the meantime.
## Layout & viewport

Desktop-first: optimized 1440–1920px, supported down to 1280px, and opening
into a full three-bay concourse on a wide screen (see "The concourse (v4)").
Below 1280px the Ledger moves beneath the stage; below ~900px everything
stacks single-column (masthead, bells, lever, active gates, receded
gates, Ledger, top to bottom). Mobile is out of scope for v1 but must not break.

The hall stands on one screen. No vertical scrollbar at any supported
size, and no horizontal one either. The vertical budget is spent in this
order: masthead, the bells' air, arch module, floor. The module is capped by
`min(13.6vw, 26.5vh)` and by `296px x (0.62 + 0.38 x --ui)`, so a short
viewport shortens the arches instead of pushing the plinth off the bottom,
and the floor takes what is left. `--floor-min` is only the *reservation* it
insists on when the hall is taller than the screen. The concourse's grid row
is exactly `--stage-h`: a board is never allowed to dictate the hall's
height.

The wall claims its headroom back above 1080px. The arch is aspect-locked,
so on a tall screen every pixel the wall does not take goes to the floor, and
the floor was reading as the largest object in the room. `--stage-h` is
`--gh2 + clamp(80px, 100vh - 1080px, 100px)`: the term is inert below 1080px,
so no short screen inherits a taller hall than it can stand, and above it the
surplus goes to the wall and to the two cases hanging on it. On a 3440x1330
display that moves the floor from 31.6% of the viewport to 27.1%, the arches
up 6% and the boards up 9%.

That 100px was not enough on a tall screen. On 4:3 and 16:10 the arch is
held by the width, so the floor still took 42-43% of the height. The wall
now also takes the surplus down to 31% of the viewport: `budgetHall()`
writes `--headroom`, solved from `--gate-free` (the arch module with no
vertical cap), never leaving the floor less than it needs and never
standing taller over the arches than an arch. The arches keep their size.
1600x1200, 1280x1024, 1920x1200, 2560x1440, 2560x1600 and 3440x1440 now
land at 31%. Where the floor was already under that (1920x1080, 3440x1330,
the short laptops) the 80 to 100px term stands as it was.

Optical scale (`--ui`): what a 34" desk display changes is physical
size, not pixel count. The 12.5px engraving that reads at arm's length on a
laptop is illegible from across a room. One multiplier drives every piece of
hall lettering and the arch module: `--ui-auto` steps with the viewport
(1, rising to 1.12 at 1900px, 1.24 at 2400px and 1.40 at 3000px), `--ui-user` is the
reader's own correction from PREFERENCES (0.90 / 1 / 1.15), and `--ui` is
their product, registered with `@property` as a `<number>` so scripts read
the computed value instead of the raw `calc()` token. The arch module takes
only part of the rise (`0.62 + 0.38 × --ui`): the lettering was the
complaint, and a module scaled 1:1 with it costs the floor its depth.
The gates' lettering is set in `cqw` so it rides the arch, and below about
2400px the arch's width, not `--ui`, sets it; so the gate multiplies its
own `cqw` sizes by `--ui-user`, and its 10px floors too on the way up
(SIGNBOARD lifts them, FINE never goes under them). The house gives up
the height, and on a laptop arch at SIGNBOARD the day card stands a little
wider and tighter so it keeps to three lines.
SVG-internal font sizes (gear plates, lever plate, gauge, clock numerals)
are user units inside a viewBox and are deliberately **not** scaled.

Masthead, left to right: the monogram, an enamelled badge in a knurled
turned-brass bezel; "ATRIUM · GRAND CONCOURSE"; and at the right edge the
localized date line, the Ledger hatch and the Preferences escutcheon. The
hatch is named "Ledger: dispatch timeline" and described by the unread
count. The escutcheon is a nickel plate with its keyhole cut through and a
persistent PREFERENCES caption beneath, and that caption is its name, so it
carries no aria-label.

Short screens: under 860px of viewport height the hall gives up floor
and a little of the arch module before it gives up the one-screen rule:
`--gate-w`'s floor drops to 164px, `--floor-min` to `clamp(62px, 8vh,
210px)`, and the hall's top padding to 12px. A 1280x800 laptop has ~700px of
usable height for a composition whose stage alone wants 425 of it.

The machine comes down with the floor. The house-lights board stands *on*
the stone, so once the floor is a band rather than a field it has to fit
inside that band: `.assembly` scales 0.78 under 860px and 0.62 under 760px,
and never more than the floor under the stage allows. Its main-scale
coefficient is `0.62 + 0.4 x --ui` (see "The house-lights board"). The
signal desk before it used `0.80 + 0.14 x --ui` rather than tracking the
lettering 1:1. At the old slope a 3440 screen stood it 275px tall, which was
taller than the stone under it once the wall took its headroom back, and the
lever tip came up level with the skirting.

## The concourse clock (v3.2)

A grande-complication regulator in a stepped octagonal deco case, showing the
machine's local time. `static/js/clock.js` generates the geometry so the
1000-unit construction lives beside its drive loop; `atrium.css` owns every
colour. All strokes carry `vector-effect: non-scaling-stroke`, so the 1 /
1.5px hairline law holds whether the dial draws at 160px or 620px.

- Case: octagon with three-step shoulders (the gate language), a deco
  spandrel on each diagonal, rivets at the eight vertices.
- Dial (own 1000 space, scaled 0.855): knurled bronze bezel, fret band,
  guilloche field (concentric rules crossed by a 90-spoke fan, both under 10%
  ink), 60-mark chapter ring, **twelve** Roman numerals with the quarters in
  wing metal.
- Complications on the cardinal axes: 12 the true moon (Meeus: true new
  moons, illumination from the phase angle), its phase and age computed to
  the minute and shared with the Almanac through `window.AtriumMoon`, 3 date
  on a 31-step ring read through an aperture, 6 small seconds, 9 the works,
  two wheels geared 14:9 turning against each other off the seconds arbor.
- Hands: pierced Breguet with stepped counterweights; the hour hand
  carries a second, smaller piercing so the two never read alike.
- Drive: each hand, its shadow and each wheel of the works is a layer
  the size of the dial, turned about its arbor by a compositor animation.
  The animations are set in phase from `new Date()` and set again every ten
  seconds on the boundary, so the clock never accumulates, drift is
  structurally impossible, and a DST step, a suspend/resume or a throttled
  background tab all come right at the next re-set. `visibilitychange`
  stops the timer while hidden. Reduced motion swaps the sweep for a
  boundary-aligned 1 Hz deadbeat tick,
  `setTimeout(tick, 1000 - Date.now() % 1000)`, which is the mechanism a
  real regulator actually has.
- Subdial captions (LUNA, DATE, SEC, WORKS) are engraved only where the
  dial draws them at 10px or more: light on the dark moon and works wells,
  ink on the white dials.
- Stones and steel (v7). The moon's disc is polished sapphire: a deep blue
  body, darkest at its rim, with rutile silk running three ways at 60
  degrees, the light it gathers low on the right, and a still reflection of
  the key light at its upper left. The dial behind it lets a little light
  through by night; by day it is seen by reflection only. The moon and the
  stars on it stay in the wing's leaf. A star sapphire cabochon sits in a
  rub-over bezel of the wing's leaf at the head of the case, its six-rayed
  star fixed where the dome faces the key light (the hall's one moving
  highlight is the sheen across the gates, so the star never moves). The
  hour and minute hands are heat-blued steel ground to a ridge: each flank
  takes one of six blued tones (`--bs-0` to `--bs-5`, deep blue to a
  cornflower flash) from the angle the hand stands at, set with the drive's
  re-sets, and the ridge is polished. None of these colours comes from the
  leaf, so a throw changes the metal round them and never them
  (`test_the_clock_stones_do_not_change_with_the_wing`).
- Engraving (v7). SAPPHIRE is cut into the dial where a complicated watch
  sets the maker's name when twelve carries the moon: on the axis between
  the moon and the arbor. Two lines are engraved on the inner flange just
  inside the gilt rule, set as one run centred under six with a space of two
  characters between them, 11 units high, so from across the room they read
  as a fine engraved band. Their glyphs are outlines
  baked from Yu Mincho Demibold into `clock.js` (the generated
  `DEDICATION` block), so they draw the same in every language with no
  face loaded. Every cut is filled, and its far wall shows as a lit hair on
  the side away from the light.

### Composition

The clock is set into a niche in the back wall at the centre of the stage:
same baseline, same head height as the arches, one hairline wall rule running
behind them at the gates' plinth line. It is always fully visible at full
size. (It used to be winched up behind the cornice whenever a wing had an odd
number of gates, which with three in each wing was always; that stowage is
gone, see "Composition (v5)".) Every niche dimension derives from
`--gate-fit`, so the dial tracks the arches at any viewport.

Never write `margin: <custom-property> auto` on the clock box. The shorthand
resolves the property's second value into `margin-right` and `auto` into
`margin-left`, which end-aligns the dial. Vertical margin goes on its own
longhands; centring is `justify-self`.

## Composition (v5): the clock holds the axis, the wings stand in pairs

The owner's brief: the clock and every gate of a wing visible at once, the
clock never stowed, and nothing on the stage covering any part of anything
else.

- The clock stands at the centre, full size, always.
- Each wing stands in pairs, two arches left of the clock and two right.
  `slots()` pads a wing with an odd number of services with one RESERVED
  gate at its right-hand end: a `div.gate.vacant`, not a link and not a tab
  stop, `aria-hidden`, lamp reading SHUT, description "Held for the next
  hall." It must read as architecture waiting for a tenant, never as a
  service that is down (DARK means that). When a new service registers in
  that wing it takes the slot. Placeholders exist only in the stage's view of
  the registry; status, stats, the Ledger and the bells read the real
  `services`.
- Only the lit wing stands in the hall. The other wing waits in the same
  bays, `opacity: 0`, `visibility: hidden` and `inert`. Throwing the lever
  lets one wing's arches sink and fade while the other's rise in place. The
  flanking arches this replaced (receded wing at 0.62 either side) could not
  keep their width without either shrinking every arch by a fifth or letting
  one arch cover another; the owner chose the full-size row. The fade sits on
  `.gate`, the parent of the `preserve-3d` pose, never on the pose itself.
- No overlap, at any size. `layoutStage()` solves the row as one line,
  `[arches] [clock] [arches]`, at pitch 1.16 gate widths along the apse's
  canted walls, and takes its width as the eye sees it (`Apse.plan().edge`,
  see "The apse"). If that line is wider than the stage, it writes
  `--fit` (0..1) on `#stage`, and the arches, the niche and the plinth rule
  all size from `--gate-fit = --gate-w × --fit`. Widths are measured at fit 1
  so the solve never chases its own output. The line is always the longer
  wing's, lit or not, so both wings share one fit and one set of bays: a
  throw never resizes an arch or the clock, and a wing of three stands in
  the inner bays of a wing of five. Checked at twelve sizes from
  1280x800 to 3440x1440 in both wings with a Playwright overlap audit.
- A throw goes bay by bay, out from the clock on both sides, 60 ms a
  step. By night the lit arch's lamps go out first, in 120 ms. Then it
  sinks 14px and fades in 200 ms, the bay stands empty for 20 ms, and the
  other wing's arch rises into it. Two faces never
  share a bay, and an incoming arch takes no pointer until its fade is under
  way. Where both wings end in a RESERVED arch, that bay stays put. Lever
  re-light queues until any theme change in flight finishes.
- Slots never animate. A re-solve (first layout, a resize, the engraving
  size) writes every slot with the gates' transitions cut, so the row lands
  in the frame it is solved and no arch ever passes over another or over the
  clock. A resize is re-solved in the resize event itself.
- The gates keep the DOM order they were built in. The waiting wing is
  inert, so Tab walks only the lit one.

## The apse (v8): the wall is five walls

The arches used to hang on one flat wall, square to the reader, each tilted a
few degrees to pretend otherwise. The owner's word for that was "a deck of
cards on a flat table". The wall is folded now: a short far wall behind the
clock, a canted wall coming forward 40 degrees from each side of it with that
side's arches in it, and a near wall, square again, from the last arch out to
the screen's edge.

One eye sees all of it (`apse.js`). It stands on the clock's axis, as high
over the floor line as the floor is deep on the screen, which is where the
floor's own lines already meet. A point `s` along a canted wall stands nearer
by `s sin 40`, and is drawn `depth / (depth - z)` times the size it has at the
clock; the depth is solved so the near walls are drawn 1.25 times the clock's
scale whatever the row. Everything in the room takes `x` and `k` from that one
plan: the arches, the pier lights, the cornice and dado, the reflections and
streaks on the wax, the bells. All of it is linear in the arch's width, so
`--fit` still brings the whole row down by one factor, and no arch covers
another.

- An arch turns with its wall about its own middle and stands out from it: its
  jamb nearest the clock shows its reveal, and its foot runs along the wall's
  foot, over a plinth cut in the same marble.
- The clock's niche is a box let into the far wall, with four sides that
  meet the glass in perspective.
- The fold by the clock is the darkest place in the hall by night, because the
  lamps are out on the near walls and between the arches. By day the skylight
  falls from the west, so the east wall is lit and the west has its back to it.
- The eye stands still, on the clock's axis. Depth is not motion: it is all in
  how the room is drawn, and nothing leans, turns or slides to show it.

## The concourse (v4): the hall gets its aisles, its wall and its floor

Before v4 the hall was drawn as an object. At 1440px the object filled the
frame and read as architecture; on a 3440px display the 1720px cap left
860px of bare ground either side and the whole composition read as a diorama
in the middle of a beige desert. A room is made by a *continuous* wall and a
*continuous* floor, so both now run the full width of the screen and the
triptych stands on them.

Grid: `#concourse` is `aisle-l · stage · aisle-r`, opening from 2800px (v5; it was 2200)
where the full-size row leaves room for it (see below);
below that it collapses to the single centre column the hall shipped with
and both boards are hidden (they are ultrawide furniture, not a fallback).
`--aisle-w` spends the *surplus*, `clamp(300px, (100vw − 2150px) / 2.4,
520px)`, rather than a flat fraction, so decoration can never squeeze the
stage. The hall cap rises from 1720px to `min(3360px, 100%)`.

The breakpoint was 2200px until v5. The row the stage has to hold since then
(four full-size arches either side of the full-size clock, about 6.3 arch
widths, nothing touching) does not fit between two 300px aisles below about
2800px without shrinking the arches by a quarter, so the aisles now open at
2800 and cap at 520 (560 made the arches shrink at 3440). The flank-sizing
guard that used to live here (flanks sized to the clear column with an air
gap) went with the flanks; `--fit` is its successor, see "Composition (v5)".

How much room that row needs grows with the engraving size, which a width
query cannot see, so past 2800 the aisles open only where the row stands at
full size between two 300px cases, and each case is no wider than the room
the row leaves it (`layoutStage()` writes `data-aisles` and `--aisle-room` on
`#concourse`). At 2800 they used to open whatever the size, and the row
shrank to 305px arches at every engraving size. At the default size they now
open between 3100 and 3200px; at 3440x1330 they stand about 396px wide.

Full bleed from inside a centred grid: both scenery layers use
`left: calc(50% - 50vw); width: 100vw`. 50% is half the concourse, 50vw half
the viewport, and the concourse is centred, so the difference is exactly its
left offset, with no wrapper element, and it survives the max-width cap.

Back wall: a plaster field (one two-stop wash, top-lit), a dentil cornice,
and a dado of chair rail + recessed panels + skirting whose top edge lands
on `--gh2 × 0.079`, the gates' own plinth rule, so wall and arches share
one horizontal. Aisle bays carry fluted pilasters (stepped capital, shaft
proud of the field with a shadow behind it, plinth block), one sconce per
bay throwing a pool on the plaster, and a Roman bay number engraved on the
chair rail.

Whatever a bay holds stands clear between the shafts of the pilasters at
its two ends. A narrow bay, like the edge bays from 1280 to 1600 and at
3440, takes a smaller torchiere with 2u of wall either side, its wash
scaled with it, and a plate cut with the numeral alone (`II`) when the full
legend will not fit. A lamp is never cast below 0.45 of its size. A bay too
narrow even for that (3440 at SIGNBOARD) stands unlit and unnumbered, and
the numbers run on over the bays that carry a plate.

Bays are measured from the solved row. `layoutStage()` publishes
`triptychHalf`, how far the composition actually reaches from the axis,
flanks at 0.62 scale included, and the walls are cut against *that*, not
against the stage column, which is far wider than the triptych standing in
it. Each wall then skips the stretch its board is hung over: bays spaced
evenly across the whole span put every sconce and every bay number behind
the board, articulation built and then covered up. Laying them in the
daylight either side also lands a pilaster hard against each edge of the
board, so the board reads as set into the wall rather than stuck onto it.

Boards: `STATISTICS` (left) is an instrument case reading the machine the
hub runs on: four needle dials (processor, memory, the card's VRAM, traffic) on
one 240° scale with a red sector from 85 to 100, a tape of hours run
and store remaining, and the maker's plate off the retired rail at its foot.
It replaced a `DIRECTORY` that listed every service's mark, name, address
and lamp, i.e. said the gates' own three facts back at them a second time
and larger; a board in a hall has to say something the architecture cannot.

The signage reads STATISTICS; the DOM id, the CSS prefix and the route stay
`works`/`wk-`/`/api/works`. The board's *name* is what it shows the
reader, and `the works` is what the data is (the works of the
machine, read out of the host). `/api/stats` was already taken by the
services' own status route and a JS `stats` binding already holds it, so
renaming the internals would have collided with a live name to make two
different things share one word. The maker's plate still reads ATRIUM
WORKS because that is a manufacturer's mark, not the board's title.
Dials are sized by the ROW the grid gives them, never by their own width.
A flexed replaced box with an aspect ratio resolves off its intrinsic width
and shrinks to a thumbnail the moment the case is short, taking its own
caption out under the cell's clip. Captions run at 1.15 leading for the same
reason: the default 1.5 under two stacked lines costs the dial above them a
third of its face. The four cells share one grid (subgrid), so a reading that
takes a second line makes its row's reading track taller and never takes the
height out of its own dial; the dial tracks are equal, and the four dials
always match.

Hanging the pair: a case hangs from the cornice to the chair rail, and
the head and the tape keep their size while the dials and the sky plate take
what is left. On a short aisle that was nothing: captions over dials of 0px,
a sky plate with no height, and the Almanac's tape running out under its
station plate. `fitCases()` measures the pair as laid out, and when a dial
would be drawn under 80px or the sky plate under 90px, both cases fold away
(`data-fold="away"`) and the aisle walls take their bays. They fold as a pair,
because one case hanging in a symmetric hall reads as the other having fallen
off. At 3440 wide they hang from about 1200px of height at FINE and STANDARD,
and from about 1300 at SIGNBOARD. The same pass hands each dial its drawn
size, and the scale's figures and unit are cut from it at 7.4px x `--ui`,
never under 10px: a larger engraving size only ever makes them larger. The
traffic dial is engraved in MB/s (0 to 125, a saturated gigabit line), the
unit its window reads, so the window holds the two figures and the face
states its own full scale. The head of the glass carries the two corner fans;
the foot is where the ivorine strips are screwed, so it carries none.

The works poll: `/api/works` on a 4s cadence of its own, because instruments
read live or they are decoration, but only while the board is genuinely on
screen. Where the aisles are shut it is `display:none`, and a hidden panel must never
keep the host sampling: `worksVisible()` gates every tick, and the hub's own
TTL means an unopened panel spawns no `nvidia-smi` at all. One request is out
at a time (a tick is skipped while one is), and a reading whose `generated`
is older than the one on the dials is dropped: overlapping replies used to
land out of order and swing a needle back. A board that has heard nothing
for 10 s drops every needle to NO READING instead of holding the last figure
as if it were live. That holds for a reading kept while the board could not
poll (a hidden tab, a narrow window, a folded case): it comes down before the
next one is asked for, and a tab coming back asks at once.

The floor (v4.2) is one plane hinged on its NEAR edge,
`transform-origin: bottom center` with `rotateX(58deg)`, so the hall recedes
*toward* the wall the way a floor does. Hinged at the top it receded downward,
which is a ceiling seen from underneath. Its box runs from the stage baseline
to the screen's own bottom edge, and `#floorplane` is *backed* in `--terrazzo`
so whatever the plane's length and the perspective divide leave uncovered is
still stone.

v4.1 laid a 16-point compass rose over it in hairline geometry: uniform
strokes, perfect radial symmetry, ATRIUM set dead centre. That is a *logo
lying on the ground*, and it read as one: stiff, and pasted on rather than
built in. A real deco lobby floor is not drawn at all; it is quarried tones
butted against each other with brass divider strips in the joints. So the
whole inlay is now cut from stone (`--stone-a/-b/-c`, per theme), the pattern
is carried by VALUE because value is the only thing that survives being laid
flat and foreshortened to a third of its height, and the brass never outlines
a shape. It only fills a joint. The wordmark went with the line work, since
the masthead already carries it.

What is on the plane, near to far: a runner (a rectangle in floor space,
which the projection turns into the trapezoid a runner actually is), running
off the near edge with its fringe at the far end; the medallion, two
banded courses of alternating wedges on 32 and 16 divisions with a bronze
eight-point star, a tessera ring and a bronze boss. The *concentric* break is
what stops a radial fan reading as a paper doily; a square-in-circle
roundel over each aisle, a different construction so the floor reads as a
set of inlays rather than one motif stamped three times; aggregate, 700
chips on a fixed hash, three tones, one in eleven in brass, biased toward the
viewer; a border course and key band in plane units; and reflections.

Reflections: the stone is waxed, so every arch, the clock and both aisle
cases come back up off it. The smears are drawn in *plane* space and left to
the one `rotateX`, which is what makes each converge exactly as its own arch
does. Painted on the glass they would stay parallel and read as stripes. A
point at depth `u` divides by `f = 1/(1 + u/L)`, so a column that is vertical
*on screen* is a wedge on the plane: hence the trapezoid, 0.98 of the offset
at the wall and 0.49 at the near edge. They carry `--metal`, so the whole
floor changes temperature the moment the lever is thrown. They are cast from
the row as `layoutStage()` solved it, not from the arches' live boxes, which
on a quiet boot or after a resize were still at the centre or mid-move and
stacked every reflection under the clock. The waiting wing casts nothing. A
throw leaves the smears in place and their stops carry the new `--metal`
across with the arches.

Over all of it: a skylight pool, the room's own shadow across the near ground,
and a contact shadow where the stone meets the skirting, so a wall and a floor
share a hard junction, not a horizon, so there is no atmospheric fade there. A
foreground balustrade runs along the flanks only: carried edge to edge it read
as a fence pinned across the view, flattening the very depth it exists to
create.

Throw plates: `SALON` and `BUREAU` used to float on the terrazzo either
side of the lever: engraved ink on pale stone, foreshortened by the floor's
own projection, at the one place in the hall with no plate behind them, the
least legible lettering in the building, and it labelled its only control.
They are brass plates on the quadrant now, countersunk screws and all, with
the live wing lit. A signal lever's throws are named on metal because a plate
is a *thing* and not a caption, and it answers the question the bare machine
left open: what does pulling this do.

The perspective distance is a function of the floor's height. `d = 2H ·
tan θ` puts the horizon at twice the box height, and `377% = 2H / cos θ` is
the plane length whose far edge then projects exactly onto the box's own
top. H is the box's used height, which CSS cannot read back into a `calc`,
so `sizeFloor()` writes it as `--fh` on every layout pass, safe from
feedback because the plane is absolutely positioned. Fix `d` instead and the
far edge lands short of the skirting on a tall screen and long on a short
one. The plane is 204% of the screen wide for the same reason: at the
skirting the divide compresses it by exactly 2, and a plane only as wide as
the screen pulls away from the corners.

Six traps are recorded here so nobody springs them again. (1) A 3D-transformed
child still contributes to the scrollable overflow area: the plane's near
edge projects far past its own box and hung a scrollbar on a hall that
otherwise fit the screen exactly. `#floorplane` clips it. (2) Sizing a
floor inlay off the plane's *width* makes a circle whose diameter runs off
the near edge, so only its far arc ever reaches the screen; inlays are sized
off the plane's height and anchored to the near edge. (3) `#hall` needs
`min-height: 100vh` with the concourse as its `1fr` row. Content-height
alone left ~270px of page ground under the terrazzo, a band brighter than
both the floor above it and the machinery below, which is exactly how it
read, and nothing *inside* the floor could reach it. (4) A shadow on this
floor cannot be mixed from `--edge`: in ivory that token is within four
levels of `--terrazzo`, so the near-field gradient was invisible and the
whole floor sat inside an 18-level range. Shadows come from `--shade`, which
each theme derives from ink.
(5) A square `viewBox` with
`preserveAspectRatio="none"` stretched over a plane three to six times wider
than it is long turns a round chip into an 8:1 sliver that reads as a scratch
in the slab seams; `CHIP_SQUASH` puts `rx` back in the same ballpark as `ry`
across every viewport the hall supports. (6) `var()` does not resolve in an
SVG *presentation attribute*, so `stop-color="var(--metal)"` parses to
nothing and the reflections painted fully transparent, with all six polygons
present and correct in the DOM. Gradient stops take a class and the colour
comes from the stylesheet.

## The Almanac (v4.4): the east board

`BULLETIN` (right) was a glazed notice case: four dispatch stubs, drawn from
the unfiltered feed, under a band (since taken out) already telling them and
beside a Ledger already listing them. That is the DIRECTORY mistake a second
time: a board saying back what the architecture around it already says, and
this one said it three times. `ALMANAC` replaces it with the one fact
nothing else in the building carries: where the sun is standing over the
machine, right now.

The two halves fail independently. Sun and moon are ARITHMETIC: NOAA's
sunrise equation and the true moon (Meeus, the clock's own computation
through `window.AtriumMoon`), run in the page on the coordinates the
hub hands over. That is what keeps the bead moving through the day on a
board whose forecast is a quarter of an hour old, and what leaves an
instrument in the case when the weather service is unreachable. The forecast
is the only call in this hub that leaves the machine: `/api/almanac` behind
a 15-minute TTL and an `asyncio.Lock` (two tabs on a cold cache are two GETs
otherwise), a 6s timeout, and it never raises. An outage prints an em dash
and NO READING in the reading register, drains the vitals to 45% and leaves
the sky untouched, the same law as a dial with no reading resting at zero.

The plate is a horizon dial. The sun runs one ellipse
through the whole 24 hours (the circle of its own path, seen edge-on) with
the horizon cutting across it: solid above, dotted below, the two crossings
engraved RISE and SET with their times just outside the bezel (an ellipse
drawn to the full width leaves the only lettering on the instrument nowhere
to stand but on the curve). Elapsed daylight is inked in gold as far as the
day has got. After sunset that is all of it, because the plate reports
daylight SPENT, not merely where the sun is.

Two corrections came in v4.6, because the first draft was decorative rather
than true. A dial is a claim about the sky, and this one was making two false
ones, both invisible in a screenshot, both obvious the moment the drawing is
measured against the times engraved on it.

*The horizon is a chord, not a diameter.* Cutting the ellipse through its
centre draws a day of exactly half the ring (twelve hours) under a tape
reading DAYLIGHT 13:13 a centimetre below. On 2026-08-29 in Pittsburgh the
sun is above the horizon for 198° of the ring, so the chord sits at
`cy − ry·cos(180°·daylight/24)`, which today is 0.16 of the minor radius
BELOW the centre. That one term is the season made visible: a fat dome in
June, a shallow cap in December, two equal halves only at an equinox, the
single day the old drawing was right.

*The hour ring is 15° an hour.* Spreading the daylight hours evenly across a
half circle stretches them to fit: pinned at the crossings, wrong everywhere
between, by up to 8.8°, which is exactly where an eye checks a dial against
itself. The ring now runs all 24 hours at a constant 15°, longer marks at the
quarters, and the ones below the horizon keep the pitch while giving up the
ink.

Ticks stand on the ellipse's own **normal**, not on the radius from its
centre. Those agree only on a circle; on a squashed one the radius leans,
worst at the diagonals, and the marks read as if they had come loose from the
curve.

`scripts/dial.py` measures all three out of the SVG the browser actually drew
and exits non-zero on any of them. It is the check that would have caught
this, and the reason it exists is that every one of these faults renders as a
perfectly handsome dial.

Two things it deliberately does not draw. A meridian: local noon is the
midpoint of sunrise and sunset by construction, so the line would sit dead
centre on every plate ever printed: ornament impersonating an instrument.
A clock: there is a grande-complication regulator the size of a doorway
standing between the arches, and the bead's job is the one thing it cannot
say, which is *where in the day* this is.

Which sunrise wins: the page computes its own from NOAA's short-form equation,
which is what leaves it with a sky when the forecast service is down, but
that form lands 2–3 minutes off Open-Meteo, and the service's own times ride
in the payload already. When they are there they win, for the dial's geometry
as well as its lettering: the times engraved at the crossings have to be the
times those crossings stand for, and DAYLIGHT in the tape has to be the same
pair subtracted. The day-length delta against yesterday stays on the computed
pair. A difference wants one consistent source, not the better one.

The viewBox is measured from its register. The aisle is 300px wide at 2800
and 560 at 3440 while the case keeps its height, so one fixed aspect either
letterboxes the plate into a third of its register or balloons out of it,
and a void inside a lit case reads as a board that failed to draw. `skyBox()`
reads the register and inscribes the ellipse in it, measuring BEFORE the old
plate is removed (emptying the register first collapses it to nothing and
the new plate is inscribed in a box of zero height). A register wider than
the plate's own 2:1 widens the plate to match instead of letterboxing it. The
lettering at the crossings is cut in plate units at 10px or more on screen,
larger with the engraving size, and the ellipse gives up width before the
lettering gives up size. A register that changes size (a resize, a new
engraving size or language) re-cuts the plate at once instead of on the next
sky tick.

The moon is a real terminator: an ellipse, not a chord and not a second
circle offset sideways. Both shortcuts get gibbous phases visibly wrong,
which is the first thing an almanac reader looks at. The phase is carried by
VALUE, so the two faces keep their order in both themes: onyx prints a lit
moon on a night sky, ivory prints the engraver's moon with the shadow inked
and the lit face left as paper. That paper is `--base`, not `--surface`: on
the case's own tone a full moon comes out as an empty ring, which reads as a
disc that failed to render. The bezel is what says an object is there.

Signage stays English and sentences localize, as everywhere else. The
station line at the foot (`PITTSBURGH · 40.44°N 80.00°W`) is an ADDRESS
engraved on the case and keeps the gates' contract; the localized place name
lives in the subtitle, and the plate carries `lang="en"`. The plate's SVG
labels name `var(--serif)` themselves, and since `--serif` carries the CJK
face their Chinese is set in the same serif as every other Chinese word in
the hall.

Where the hall stands: `almanac.PLACE`, overridable by dropping
`state/almanac.json`. There is no place picker: this board is furniture, and
a hall does not get a control for moving itself. A malformed override is
ignored. A lobby board has nowhere to report a parse error to.

The almanac poll: `/api/almanac` every 10 minutes and the plate re-drawn
every 60 seconds, both gated on `almanacVisible()` for the same reason the
works board is: where the aisles are shut the case is `display:none`, and a hidden panel
must not have the hub calling a weather service on the reader's behalf. A
resize that opens the case reads it at once, since the boot fetch declined
while the case was hidden and the 60 s tick used to leave a blank plate for
up to a minute; the tick stays as the fallback. A payload with no weather
is the hub reporting a miss, and the board asks again 121 s later, just past
the hub's own 120 s retry, rather than keeping NO READING up for the whole
ten-minute poll. A request that fails outright re-arms the same retry,
with a forecast still on the board as well.

The reading holds two kinds of figure. HIGH, LOW and PRECIP are the day's
and stand for the day. The temperature, the condition and the wind are one
moment's, and they lapse to a dash and NO READING once that moment is half
an hour old (the hub's `age_s` when it was read, plus the time since). A
healthy board never shows one older than 25 minutes, the hub's 15 minute
cache plus the 10 minute poll. Without the lapse a silent hub left "10°
Clear" standing as the current weather for hours, beside dials that had
long since dropped to NO READING.

A forecast is for one local day at the place. Past the place's midnight the
one on the board is yesterday's, so the board takes it as no forecast (the
plate falls back on its own arithmetic, the reading on NO READING) and asks
for the new day's at that midnight. The ask is set for that midnight once and
stays set: the minute tick redraws the plate without moving it, and a machine
that slept through midnight asks as it wakes. If the ten-minute poll is still
out at that moment, the ask waits for it to come back and then goes. The hub
fetches again as well: a cached forecast dated for another day is stale
whatever its TTL says.

## Gates (R9)

Each gate is a gilt proscenium (v6). Face, top to bottom: the service mark
in a machined bezel on the fanlight's cartouche, the name on a black glass
sign, the house (velvet tabs, a valance, footlights, the description), and
the apron carrying one live stat (odometer roll on change), the address and
the lamp. A service's own warning is engraved in amber on the apron above
the lamp and takes the address line's place while it stands.

- Rest, open: the fanlight, coves and footlights are lit, and the
  description is a lantern slide on the closed tabs (a dark field ruled like
  the day card, carrying the gate's own corner ornament in light). By day the
  tabs are drawn back and tied, and the screen shows the title card: card
  stock in front of a matte silver screen, printed in the gate's own ink
  (oxblood, bottle green, Prussian, gunmetal or sepia, chosen with the mark
  so a green house never carries an oxblood card) with a border band, its
  corner motif, a
  headpiece and a rule, set semibold in `#160f06`, never
  smaller than its words.
- Lamp states: `…` (checking, until the first /api/status, lights at
  35%), OPEN, DARK. The lamp always renders its text label. State never
  depends on luminance alone.
- Hover (a pointer that can rest) and focus-visible: at night the
  curtain lifts 8% off the stage and the footlit foot of the screen shows
  under the fringe; the tabs never part. A DARK house keeps its curtain
  down. The arch itself stays where it is built, and one sheen crosses the
  gilding. By day the card stays.
  A gate takes the pointer only inside its arch and on its lettering, never
  on the wall above its shoulders.
- Focus traces the outer arch five units out from the arris as a
  string of bulbs: a 12-unit dark bed, a 5-unit lit core and, at night, a string of
  bulbs on the core. By day a cream bed and an oxblood core. Under forced
  colours a Highlight core on a Canvas bed.
- OPEN gate click: the tabs fly, the screen floods and the lips flash
  champagne inside 240 ms, then `window.open(url, 'atrium-<serviceId>')`, a
  named window so each service reuses one tab. A modifier or middle click is
  left to the browser.
- DARK gate: fanlight and coves off, tabs closed, and the velvet in
  shadow: its dye is mixed down below every open house's dye, by day as by
  night and whatever the two dyes. By day the pile and the light can bring
  the cloth itself level with the darkest open house; the unlit slide
  beside a lit card is what marks it there. The engraving sits at 35% (full strength under forced
  colours or more contrast), on the slide's black field with no light in
  it, so the tabs' meeting line never runs through the words. The lamp is
  a hollow diamond (extinguished, not alarmed, no red).
  Clicking pins a printed card on the curtain, a house notice headed DARK,
  with the service's launcher hint (from the registry) instead of opening a
  dead tab; a keyboard press pins it and says it every time, and Esc on
  the gate takes it down again (the key plate, when it shows, closes
  first). The path
  breaks only at its separators, so a copy is exact, and the card tightens
  a step at a time to stay inside the house. All-dark hall: every bell is
  dark, and the hall's name in the masthead gives way to NO SERVICE IS LIT.
- Reserved: the same architecture in bare plaster, its bezel holding a
  blank cover plate, behind an iron safety curtain: red oxide primer steel
  in three lapped courses, domed rivets lit on the lamp side, a stencilled
  border and a cast brass builder's plate carrying the words: a sand-cast
  field inside a raised bead, four slotted screws, and the letters in
  relief, polished on their faces. The lamp reads SHUT. It is never lit and
  never lifts.

## App marks (v7)

Each service's mark is a 1930s enamelled badge. The seven are cut from one
die, the way a cinema circuit's commissionaires wore one badge with their
own house's device in it. The die is a plain turned gilt lip in six tones
with one groove cut inside it, translucent enamel fired over an
engine-turned ground (laid as a pattern tile), and a stone in a collet at
the crown. It has no beads and no rivets: the gate's bezel owns the rivet
ring. The gilt is fixed, as `--br` is, so a mark stays its own object in a
gold bezel or a nickel one.

Inside the die each app carries one charge on plain enamel, with no
scenery round it, seen from the same place: level with it or eight degrees
above. The owner's rule for them: no lettering of any kind, no figure
pieced together from circles and rectangles, and colour laid in as the eye
remembers the thing. Each subject is drawn from photographs and period
drawings of the real object, traced for its proportions and its planes,
and its form is then cut into three or four flat planes of tone along the
hall's one key light, up and to the left, the way a woodcut or a Deco
poster cuts it. There is no gradient inside a plane and no outline round
one. `icons/solid.py` projects the solids (bound volumes, a paraboloid
dish on its tower, a globe on its stand, a gun turned from its profile on
a spoked wheel, turned stands and bobs) and traces the boundary between
two planes as an isoline of the form's lighting. The hand and the canary
are traced from photographs, and each one's volume is solved from its own
outline, so no ellipse is laid in by hand. Nothing on a mark glows and
nothing carries a gloss band: the domed crystal over the gate gives it the
one reflection glass is allowed. Each charge stays within about 39 units
of the centre, so the enamel shows all round it, and every one stands on
something of its own: the plank, the concrete cone, the arm's couped
sleeve, the globe's foot, the gun's wheel and trail, the perch. Every
crown is the same round cabochon in its own stone. No two marks share a
motif.

- Syzygy: the shelf. Five bindings stand on a mahogany
  plank, each modelled whole: boards overhanging the leaves by their
  squares, a back rounded between the joints, raised bands lying across
  the round, and a head where the leaves sit below the boards, capped by
  the leather rolled over the headband, which stands a little proud of the
  back and rises in a shallow arch above the boards. Tan calf, a tall red
  morocco lead with gilt bands and a gilt head, bottle-green morocco ruled
  in gilt and chocolate calf stand at their own heights, and a vellum
  volume has slipped to lean on its neighbour with its cover turned out.
  The labels are blank leather onlays. The row is turned 20 degrees, so a
  cover shows wherever a volume stands clear of a shorter one, and it sits
  on the field's centre line. Oxblood enamel over a barleycorn turning; an
  opal.
- Ground Station: an earth station's Cassegrain antenna, after Goonhilly's
  GHY-3 and the OTC dish at Carnarvon. A shallow paraboloid of
  white-painted panels, its focal length about half its diameter and the
  dish twice as wide as its tower is tall, turns up and to the right, seen
  three quarters on. The key light rakes the bowl, so the wall on the
  lamp's side falls into pale grey shade and the far wall takes the light,
  which is what makes it read as a bowl and not a plate. The dark lattice
  of the rim truss rings its edge, a dark backing truss runs to the hub,
  three legs hold the subreflector at the focus as at Carnarvon, and the
  hub turns at the front of a long head beam, under whose tail hangs the
  counterweight. The beam rides an azimuth turret on a railed gallery at
  the head of a squat concrete cone that flares to the ground. Amber enamel
  over a lined turning; an amber stone.
- Outreach Desk: an introduction held up to be seen. The desk briefs every
  introduction overnight and never sends one; the owner delivers each
  himself, so the charge is his hand, drawn as a heraldic cubit arm erect
  holding up one blank calling card. The card lies flat against the
  fingers, the four fingertips hook over its top edge with their nails to
  the reader, and the thumb presses across its foot, so the card is gripped
  top and bottom and is the largest and highest shape in the charge. The
  grip is the one a card or a ticket is held up by in the photographs
  (Pexels 4066294, Flickr 3431671190), and the anatomy comes from a
  photograph of a right palm with the thumb across it. The palm, the thumb
  and each fingertip are one outline of a real hand, inflated into a single
  skin that swells at the knuckles and the ball of the thumb; the palm is
  foreshortened behind the card, as heraldry allows. The card is larger
  than a visiting card, with a bevelled gilt edge and its lower corner
  turned down, the old sign of a card left in person. The sleeve is gold
  cloth, metal on colour as a crest's arm is, tapering to the wrist, and
  the folds a raised sleeve slides into cross it on the diagonal, each lit
  on its upper face with its shade under it (the vested arm of A Complete
  Guide to Heraldry, fig. 268). A white cuff is turned back over it,
  flaring to a rolled edge, with the dark of its mouth round the wrist.
  Prussian blue enamel over a basket weave; a citrine.
- The Press Room: the world on a news desk, a 1930s desk globe on its
  stand. It is drawn from the tin globe of about 1930 in the Palazzo
  Pretorio at Prato, an old tin globe on Wikimedia Commons and Weber
  Costello's black-ocean globe with its streamlined foot. The ball leans
  the globe-maker's 23.4 degrees with Europe and Africa toward the reader,
  and a nickel half meridian stands off it a finger's breadth, pinned at
  both poles with a nut at the north, cut with its degrees, and runs round
  the far side down to a turned stem on a stepped foot. The globe is
  printed as the Deco black-ocean globes were, in ink and paper: the oceans
  in a bottle-green ink darker than the enamel and the land in the bone of
  newsprint, so the land is the one light figure. The ball takes the key
  light in four planes, up and to the left like every other charge, and
  the meridian's rim falls into shade beside its lit face. There is no
  graticule and no ring round the ball. The coasts are Natural Earth's
  1:50m land simplified to 0.4 degrees. Green enamel over a halftone
  screen; an olive cabochon.
- Arsenal: the gun on its field carriage, laid for range with the gunner's
  square in its muzzle, as Tartaglia drew the piece in Nova Scientia
  (1537). The carriage follows the Gribeauval twelve-pounder in the
  Invalides and the Royal Artillery's side elevation of a field carriage: a
  wheel two thirds as high as the gun is long, twelve spokes in a turned
  nave with an iron hoop, six oak felloes and an iron tyre, and a deep cheek
  with the trunnion bedded on its top, running straight down to a trail
  shod in iron. The far wheel's rim shows past the near one. The gun is an
  iron muzzle-loader of the Blomefield pattern, turned from the labelled
  elevation of the gun on Martello Tower No. 24 (knob, base ring,
  reinforces, chase girdle, muzzle astragal and swell) a little fuller
  than the real one, laid at 37.5 degrees and turned so its muzzle and bore
  face the reader. The square is the gunner's quadrant of Sisson's pattern
  (Royal Museums Greenwich, about 1770): its long arm lies in the bore and
  runs out three times the radius of its arc, the short arm hangs square
  at the corner, and a turned brass bob on a hemp cord crosses the arc at
  its fifth point of twelve, the gun's elevation. Out of the muzzle it
  reads as a rule with a quarter arc at its end. Iron black with a cold
  blue on its lit back, oiled oak and brass, on a blued gun steel dark
  enough that they carry the figure; perlage under it and a signal-red
  stone.
- Bourse: the canary the desk keeps on watch, traced from a photograph of a
  perched domestic canary and turned to face the light, its breast full and
  carried forward of the throat. Its planes are canary yellow, cool lemon
  in the light and warm ochre in shade, and the folded wing is three
  feather masses a shade more olive. It grips a turned gilt show perch,
  three toes over the bar and down its near face and the hind toe back,
  each with its claw. The perch's foot rim is fired in the curtain's own
  olive gold, a dye the drawing reads from `HUE`. Olive enamel over the
  page's lozenge lattice; a ticker-amber stone.
- Tau Ceti HIIT: a runner's helmet on its collar, turned to the lamp with
  the chin a little raised. The app trains its owner as a runner, a figure in
  a pale shell with one bright visor, and the owner asked for the look of the
  2026 Marathon: acid lime, magenta, bone and black in hard flat fields. The
  mark takes that palette and none of the game's devices. The shell is one
  solid lofted through the section of a full-face helmet (half width, reach
  to the face, reach to the nape at each height, a little squarer than an
  ellipse), and the visor, its gasket, the crown strip and the chin guard are
  regions of that one skin, so they wrap it. The visor is a lens of its own
  and takes the lamp along its head. The ear cup is turned, and on its face is
  a four-pointed star for the star the app is named after. Neck, collar and
  foot are turned about one axis. Chartreuse enamel over clous de Paris, the
  small pyramids of a watch dial, set square like the pixels of the app's own
  sky; a magenta tourmaline. The app's page wears the same helmet as a flat
  three-colour favicon.

Each mark also has a small cut, `#mark-<id>-s`, drawn from the same
geometry with fewer planes and its struts and legs drawn heavier: nothing
in it is stroked finer than three units, a pixel on the 32px gate. It
drops the fine engraving, the meridian's degrees and the fingertips'
nails. Arsenal keeps the square's points as three coarse blocks, two
points to a block, draws its spokes fewer and heavier and fits the whole
piece a little larger; the Press Room fills the Mediterranean and the
Black Sea so Europe and Africa hold as one land, and draws the meridian
and the stem heavier. The Ledger's medal (20 to 35px) wears it, and so
does the gate wherever its cartouche comes to under 56 of the screen's own
pixels. The gate mounts one cut, and `markCut` in `app.js` picks it from
the cartouche's width times the screen's density, and picks again whenever
the gate changes size or the window moves to a screen of another density.
At ordinary density every hall up to 2200 wide shows the small cut (its
cartouche is 55.6 px there) and from 2560 up the full one (60 px at
2800); a 2560 screen at 125% shows the full one, and on a double-density
screen every gate does. It is also the drawing for a 16, 32 or 48px
favicon.

The page carries every path to a tenth of a unit, in relative steps where
those are shorter, which keeps the seven marks and their small cuts to about
375 KB of `index.html`, a quarter of it Arsenal's gun and carriage. A
turned solid lays each tone as one path between two steps. They stay inline, so they are drawn in the page's
first frame. The hall is served on 127.0.0.1 only, where the bytes cost
nothing and a compressor's time does, so the page goes out as it is.

The house follows the mark. `HUE` in `icons/gen.py` holds each mark's
enamel beside the dye of its velvet for Onyx and Ivory, the ink its day
card is printed in (oxblood, bottle, Prussian, gunmetal or sepia,
whichever sits nearest its house). The script writes them: the marks into the page's defs (each
full mark carries its ink as `data-ink`, which `inkFor` in `app.js` reads)
and the dyes into `palace-gates.css`, keyed on the service through
`velvetFor`. No hash picks a velvet or a marked gate's ink. The fanlight's
glass is not the mark's: `palace.js` picks it from the hash, as it always
has. The reserved gate keeps its iron, and a service with no mark hangs the
house claret.
`tests/test_web_assets.py` reads the marks and the dyes from the page and
the sheets as they are served, and fails when:

- a dye leaves the family of the ground its mark is drawn on (more than 20
  degrees of CIELAB hue from the ground each cut lays across its field, or
  nearer another mark's ground than its own; a steel ground takes a cloth
  of chroma 10 or less, in its own hue), or rises past three quarters of
  `--au-2`'s luminance;
- two velvets of a wing come within 15 CIEDE2000 open, or 10 with both
  houses dark, measured as the cloth renders under its fold map; two
  velvets of different wings come within 8 open or 4 dark; or a dark
  house's shade is as light as the darkest open dye;
- a mark is not fired in `HUE`'s own enamel or has a shape the size of its
  field painted over the enamel in another colour, carries text, a filter
  or `currentColor`, draws a ring of small beads, or strokes a line finer
  than three units in its small cut;
- any sheet, `<style>` block or style attribute sets `--velvet` outside the
  generated block (the reserved gate's iron aside) or a dark shade outside
  its two theme rules (read with the sheet's escapes decoded); any rule
  paints a gate's cloth in anything but its velvet, lays a coloured layer
  over the velvet, filters it, blends a hue into it or lays a colour of its
  own over it from a pseudo-element; a rule that names one gate sets
  anything but its custom properties; a rule turns the hue of a house or
  anything round it; a gate's footlights or spot are set for that gate
  alone;
- a script chooses a gate's cloth anywhere but `velvetFor` (a property
  name built from pieces counts), `velvetFor` is
  declared more than once or stops returning each service's own id when
  run under node, or a service in `server.py` is not its own sigil;
- two gates of a wing print their cards in one ink, or the cloth is forced
  to Canvas under forced colours;
- `markCut` stops picking the cut in the screen's own pixels when run under
  node.

Sapphire is kept for the concourse clock, so no mark or curtain is named
for it, and nothing any mark paints, and no ink a day card can be printed
in, falls in the clock's blue band or near the blue of its moon dial and
its hands.

`python icons/gen.py` writes only this repository's defs and velvet rules.
The apps' own favicons and brand files are rebuilt with `--brand` after
sign-off; until then the hall's marks are newer than the apps'.

## The Ledger (R10)

The drawer (v6) is a black lacquer cabinet drawer (ivory lacquer by day)
with one wide reflection band and a gilt bead down its leading edge. The
spine is the pneumatic main, a brass tube with couplings and lit collars at
the day breaks. Each dispatch is a programme card: cream laid card in a
small gilt holder that keeps the chamfered outline, with a printed double
rule inside, hanging from the main by its cartouche (the service mark in
black enamel; gold leaf for a Salon dispatch, nickel for a Bureau one). A
card leans up to 0.35 degrees off its dispatch's hash, its time is a violet
rubber stamp crooked by the same hash, and every card's right edge shares
one line. The head is a brass card frame holding THE LEDGER, with a close
knob beside it; the chips are a bank of three push-keys. Cards are links
opening the dispatch url. A press on the holder's rim or the medallion is a
press on the card, and a modifier or middle click is left to the browser,
as on a gate.

- Read is what the pointer rested on: an unread card carries a jewel
  lamp in its holder's corner (champagne at night, gold glass by day); the Ledger itself always shows the full window. A
  dispatch is marked read when the pointer has rested on its card for
  420 ms, when the keyboard caret has rested on it (the mark lands as
  the caret moves on, so a screen reader still hears "unread" on arrival),
  when it is followed through to its service, or when the reader presses
  the stamp. Nothing else marks
  anything: opening or closing the drawer clears no plaque, because a card
  three screens down was not read by the act of shutting a drawer over it.
  Two localStorage keys back this: `atrium.read`
  is the set of dispatch ids, pruned to the ids still inside the feed window
  so it cannot grow forever; `atrium.lastVisit` is now a frozen floor left
  by the old close-stamp, kept only so the change of model does not resurface
  a fortnight of dispatches the reader already dismissed.
- The stamp (v4.5), a brass rubber dater in a cradle since v6: one
  control that clears the whole window, docked
  under the head on its own line rather than beside the chips, where a fourth
  control on that baseline would read as a fourth filter. Nothing marks a
  dispatch read except the reader, and a press on the stamp is the reader
  saying so; it is the only wholesale path, and the drawer's own open and
  close still clear nothing.
  * It clears both wings even while a chip is filtering the column,
    because the annunciator on the masthead counts both: a control labelled
    "mark all read" that leaves the disc lit has not done what it says. The
    tooltip states this rather than leaving it to be found, and while a chip
    is filtering, the stamp engraves BOTH WINGS beside its label, because a
    tooltip never shows for keyboard focus.
  * It runs the dwell's own 420 ms drain, staggered down the column from
    the top, so the confirmation is the same mechanic the reader already
    knows, shown at scale, rather than a new one. The stagger is capped in
    TOTAL (`min(40ms, 640ms / n)`): at a flat per-card delay a full window
    takes longer to clear than the drawer takes to open, and the reader ends
    up watching an animation instead of receiving a confirmation. Reduced
    motion strikes in one tick.
  * With nothing to strike it goes inert rather than away, since a control that
    vanishes when idle moves every other control out from under the pointer
    and returns in a place nobody is looking. Inert is `aria-disabled` plus a
    class, never the `disabled` attribute, which would drop focus to the body
    at the exact moment the last dispatch is struck and lose the keyboard
    reader the drawer.
  * The drain is invisible to a screen reader, so the strike announces itself
    once through a polite live region, re-armed whenever the count grows.
  * One write and one re-sync for the whole window: `markReadMany()` is the
    single path and `markRead()` is a one-element call into it. Striking a
    window a dispatch at a time serializes a localStorage write and a full
    re-sync per card.
- The dwell shows its work: resting adds `.reading`, which drains the
  jewel over exactly the 420 ms the timer runs, leaving the empty bezel. A mechanic with no button to press otherwise does
  something invisible and then jumps; leaving early drops the class and the
  rim refills, so an aborted read looks aborted. Reduced motion keeps the
  timing and drops the travel (the diamond fades where it stands).
- 420 ms is chosen against the traverse, not the glance: reaching the drawer's
  close button crosses every plaque in the column, and marking on bare
  `pointerenter` would empty the badge as a side effect of aiming at the
  hatch. Touch is excluded outright, because a tap fires `pointerenter`, which would
  mark dispatches read for being scrolled past under a thumb.
- The dwell starts on a pointer **movement** that lands on the card, never on
  `pointerenter` by itself. When content moves under a parked pointer (the
  drawer sliding in, a poll pushing the column down, a chip reflowing it),
  Chrome raises enter events with no movement at all, and each of those used
  to strike whichever plaque arrived under the cursor. A card that leaves the
  column mid-dwell, or is moved by the poll, has its dwell cancelled; so does
  every card when the drawer opens or shuts. A dwell that runs its full
  420 ms on a card still in the column marks it read, even when a poll that
  drops that dispatch is already on its way. The reader rested on a plaque the
  hall was showing, and the hall cannot know the hub has let it go until the
  answer lands.
- Unread signal (masthead): a jewel lamp set at 45° in the Ledger
  hatch's housing, an annunciator on the dispatch cap rather than a badge
  pinned to the button's bounding box. It is an emitter, so at night it
  blooms (6 to 7px); by day it is coloured glass. It carries no numeral: the
  count is exposed through the button's tooltip and an `.sr-only` span, and
  on hover and keyboard focus the same count is engraved just outside the
  housing, clear of the focus ring, since a title tooltip never reaches
  focus. Motion is arrival-only: a single 260 ms seat when the count
  *grows*, never on a re-poll that returns the same dispatches, since the
  hall at rest is silent architecture.
- Filter chips ALL / SALON / BUREAU: session-only, reset to ALL on every
  load; **no code path ties the lever to the chips** (R11). Chips are a
  radiogroup with arrow keys.
- Empty state: small ornament + "No dispatches". Loading: hairline-pulse
  plaques (no gray skeleton blocks), kept until the first feed lands, the
  drawer opening included. A feed that could not be read says "The Ledger
  could not be read" under the same ornament; only a feed that answered
  empty may say "No dispatches". After one good read a failed poll keeps the
  plaques, since a dispatch that happened is still true when the hub goes
  quiet. Their ages keep counting, and once a beat has gone by without a
  fresh feed the drawer engraves NO WORD SINCE HH:MM beside the stamp. The
  first feed landing in an open drawer falls in as the opening cascade.
- Client keys DOM nodes by dispatch id, so re-polls never re-animate existing
  plaques; same-id dispatches update in place. A dispatch this page has
  already shown does not play its arrival again after dropping out of one
  poll (a hub restarting).
- Out of reach behind it: while the drawer is open the hall and the desk
  behind its scrim are inert, as behind Preferences, so a screen reader's
  cursor stays in the drawer that Tab already keeps it in. The key plate
  stays in reach over it. A line count that changes meanwhile is said once
  the hall is back.
- The main runs the drawer's working height whatever the feed holds and ends
  in a capped foot, so an empty or unreadable Ledger still shows the whole
  cabinet.

## The call bells

A band of news used to run under the masthead. The owner saw it in the first
preview of v8 and ruled on 2026-12-22: "Never use this kind of design ever
again in any of the projects I ever told you to do. Replace this with
something useful." So no text in this building runs, crawls or turns by
itself, and `test_no_text_ever_runs_across_the_hall` holds the page to it.

The bells answer the question the hall is opened with: is anything waiting,
where, and take me there. The arches show one wing at a time and the Ledger
keeps what is past; neither says it.

- A bell to each service that is given one (`bell` in `server.py`), in either
  wing, whichever is lit (R11). The owner keeps four (2026-12-22): Syzygy,
  Tau Ceti HIIT, the Press Room and Bourse. The Salon's are gilt and the Bureau's
  nickel, each with its service's fanlight glass as an enamel band.
- What rings one is work standing in the service, by its own count (Bourse's
  orders to review), or with none, its unread dispatches. A count that asks
  nothing of anyone (shows airing) rings no bell. `callOf()` in `app.js` is
  the one place this is decided.
- Syzygy's work is what it has ready and its owner has not been through: how
  many of the things it follows have at least one part waiting, each counted
  once (`waiting` in `/api/stats`, from the panel's `/api/progress`). The
  owner, 2026-12-22, over a bell that counted unread notices and lost one at
  every press: it only shows that number, "Only." So no notice of Syzygy's
  rings or counts here (they are in the Ledger), a press takes nothing off,
  and at nothing it is quiet. The plate says READY and not what is.
- Tau Ceti's work is today's session. Its bell calls from midnight until one
  is in (finished, or at least half cleared: the app's own rule for a day),
  and at the hour the owner usually starts, the middle one of the last
  fourteen sessions, the count goes from 1 to 2 so it rings once more and its
  plate changes from TRAIN TODAY to TIME TO TRAIN. A session just finished
  sends no dispatch: it is no news to the one who did it.
- Four states. `quiet`: brass and a name. `calling`: lit from inside by
  night, its plate turned to oxblood enamel by day, with the count on it.
  `dark`: the metal dead and the word DARK. `checking`: the same, unnamed as
  yet. With the hub lost every bell is `checking` and the hall's own name in
  the masthead reads NO WORD FROM THE HUB; with every service down it reads
  NO SERVICE IS LIT.
- A hand or the focus on a bell drops a paper leaf from its plate: the newest
  thing waiting, in one line. A press opens it in the service's own tab and,
  where the bell counts dispatches, marks that one read, as following its card
  in the Ledger does. A press
  on a dark bell throws the lever if it must, and goes to that arch and its
  launch card.
- They hang in the room, not on the glass, evenly to both sides of the clock:
  an odd one over the clock, a pair over the pier lights, and with more, at
  the fold by the clock and the outer end of the canted wall too
  (`Apse.plan().at`). All hang at one true height, so a nearer bell is larger
  and stands higher; only the one over the clock has a shorter cord, clear of
  the clock's crest. `--air` (60px x `--ui`) is the row they hang in, and the
  wall runs up behind it to the canopy. Where two plates would touch
  (`#bells.tight`) the plates keep the count and give up the name, which stays
  in the accessible name.
- Each is a pendulum with its clapper and plate hung in it
  (`living-bells.js`). A hand laid on it, its own stroke, the lever's
  shock and the hour move it, and a bell under the hand is held so its leaf
  can be read. A calling bell sways a degree and a half, never still. Each
  has its own note, low to high from left to right, and rings once when
  something new arrives for it: never for the same feed twice, and never on
  the hub coming back.

## Tau Ceti HIIT: few sounds

There were fifty, in the manner of Marathon's score, and they failed at the
one thing a cue is for. The owner, after a night with them: "too upbeat", "I
have to listen to many different cues, and these are just not intuitive. I
cannot tell which sound is which" (2026-12-22). Now there are ten.

- A sound earns its place by telling you something you need while you are not
  looking. Three knocks: a change is coming. A high bell: go. A low bell:
  rest. Two quick knocks: the other side. Two low bells: the run is over.
  That is a whole workout.
- High starts, low stops. Nobody has to learn it, and it holds under every
  sound pack. The tests measure it.
- A cue is the same every time. No variants, no fresh takes, nothing that
  moves from ear to ear.
- One instrument: a bar of metal or wood under a soft mallet. No chords, no
  voices, no tune, nothing that asks to be liked.
- Quiet is the background, except for the music of a workout (below). No hum,
  no sound under the pointer, none for a menu that opens. A press gives one small tap. The beat (a soft knock for
  each rep) is there for whoever switches it on.
- What is won is told once. Several things earned together ring one time.
- A phone has no bass. The low bell carries its octave, which a phone can
  play.
- Nothing is recorded and nothing is taken from the game.
- A workout is steered by ear, so silence is a fault. The cues play in an
  iPhone's Silent Mode as the voice does. If sound cannot start, one violet
  button above the controls says so, and a press on it tries again.

## Tau Ceti HIIT: the music

The owner asked for "synthwave, upbeat, gym music" during a run, and for it to
be "futuristic", "advanced", "sci-fi", as the original game is (2026-12-23).
Upbeat is the music's job. The cues stay few and plain.

- The music follows the workout, so it can be followed by ear. The warm-up adds
  one part at a time. A rise leads into GO, and the drums and bass land exactly
  on it. The lead joins halfway through an interval. At rest the drums stop and
  a filter shuts, and what is left is already the next track's harmony. The
  cool-down is a slow piece without drums.
- A new track every round, the fastest one for the finisher, another order
  every day.
- The cues win. The music steps back for each of the ten, and for the voice.
  All tracks are in keys that hold the notes of the bells.
- Synthwave is the frame: rolling bass, arpeggio, gated snare. The future is in
  the details: a voice cut to pieces on the grid, a bass that growls, machine
  chatter, slices that catch and repeat.
- It has its own switch and volume. Whoever trains to their own music turns it
  off with one press, on the workout screen itself.
- Nothing is recorded, nothing is sampled, and no tune is taken from the game.

## Tau Ceti HIIT: the muscles

- One colour means one thing. Orange-red is muscle at work, on the figure, on
  the small body and in the list. Green is a stretch. An instruction's mark
  stays violet.
- Solid is what the exercise is for, hatched is what helps. The difference is in
  the pattern as well as in the shade, so it does not hang on seeing colour.
- Names are the plain ones, "Front thighs" and not "Quadriceps", and there are
  at most three main ones.
- The figure moves and turns, so half its muscles are out of sight. Beside it
  stands the same body, still, from the front and from the back.
- After the run a map shows the whole session. It counts the seconds that were
  trained, not the ones that were planned: a skipped exercise lights nothing.

## Tau Ceti HIIT: the figure

The first figure was a set of capsules, and the owner saw a doll: "its knees
cannot bend", "weird movements", and in the film "not even a human form, its
shoulders are too narrow" (2026-12-22). Now it is a body.

- Human measure. 84 units stand for 1.83 m. Shoulders, hips, limbs and head
  keep the proportions of a man, and a test compares them.
- It has to be readable from across the room. The suit is one pale colour with
  seams where a body folds, the shoes are bright, and the part an instruction
  speaks of lights up whole. A near-black suit is lifted until its limbs part
  from each other.
- What touches the floor stays put. Hands and feet are set down first and the
  joints follow. A foot rolls over its ball or its heel; it does not slide.
- Nobody folds further than an ordinary man. The first inchworm put its hands
  beside its feet on straight legs, and the owner, a grown man, said there was
  "no way that I can bend like this". With straight knees the hips fold about
  80 degrees, with bent knees up to 130, and the back rounds 60 at most. A
  movement that needs more bends its knees or sets its hands further out, and
  its hint says so. The same goes for every other joint: how far a hip, an arm
  or an ankle turns, how far a wrist bends. A test measures every movement.
- Weight rests on something. Who sits has the seat on the floor, who kneels has
  the knee on it. In a slow movement the middle of the body stays over the hands
  and feet that carry it. A foot that steps out is down before the weight comes
  to it, and it leaves again only when the weight is off it.
- One curve runs through all the poses of a movement. It stops where a person
  would stop and passes through where they would not. Speed follows the
  exercise: a jump snaps, a lowering takes its time.
- The movement shows what the words say. If the hint is "back knee hovers", the
  back knee hovers, at the moment that hint is lit.
- The view belongs to the exercise. A side view is seen a little from the
  front, so that both arms and both legs show.

## Tau Ceti HIIT: the opening film

Opening the page plays 3.3 seconds, drawn live: the visor close up while its
lamps come on, the runner at full stride against one flat colour, then the
runner from the hips up beside the name.

- It is the figure that trains with you, on the same bones, in a better suit:
  white shells over knit, lime trim, the star's data printed on the chest.
- It is a render, not a clip. The helmet is worked out ray by ray, because it
  is looked at from a hand's breadth. The body is the mesh, with the suit's
  edges, folds and weave computed for every point. Both stand under the same
  three softboxes. A last pass prints it: halftone, colours slightly out of
  register, a tear on each cut.
- The stride runs at half speed. At full speed it is over before it is seen.
- Three shots, two cuts, and the sound holds its breath before each. The
  sound is made for this film and is heard only where the browser lets a page
  speak before it is touched, which an iPhone never does.
- It moves, or it is not shown. The hardest picture is drawn twice before the
  film starts, and the second time is measured. A strong graphics chip then
  gets every point, a weak one (this PC has one beside its good one) as many
  as it can keep moving, and where even that crawls the still opening plays.
- It never costs anyone their workout. A press or a key ends it. If the
  graphics driver needs more than three seconds, or there is no WebGL2, the
  still opening stands in. With reduced motion there is none.

## Tau Ceti HIIT: two distances

A phone is held; a big screen is looked at from across the room while doing
push-ups. From 2200 px by 1000 px everything that carries words is 30 to 40%
larger. On a phone the figure takes the height that the ring and the buttons
leave, so the move and its cue are both in view without scrolling, and no list
shows through the controls.

## Mode lever (R11)

Two-position lever plaque, SALON ◆ BUREAU: `role="switch"`, named for the
wing it lights ("Bureau wing"), with the Salon/Bureau explanation as its
description. Space or Enter toggles, a held key does not repeat, W throws it
from anywhere in the hall. Throwing it re-lights the three metal surfaces and
swaps the wings in place; it never touches the Ledger or what the bells say.
Persisted in localStorage. On the house-lights board the live wing is shown
by the blades lying in its jaws with the handle out past them to that side
of the frame, and at night by the lit pilot above them.

## Settings: PREFERENCES (R4/R5)

Full-screen overlay, focus-trapped, Esc closes, close button top-right. It
opens in half a second: the backdrop fades up, the sheet opens by its deco
clip-path sweep, the wells land on it one after another (40 ms apart, in
reading order), each one's live pilot blooms as it touches down, and one band
of light crosses the lacquer under the wells, never over a word. Everything
works from the first frame. Shutting it is immediate for the act (hidden,
inert, focus back in the hall) and 220 ms for the eye: the panel's picture
fades and sinks, held on the screen by the animation's own `display`, and
takes no press. The panel (v6) is Dunand black lacquer with a leaf
fillet and stepped gilt corner brackets, each preference in a shagreen well
(by day pale shagreen with ebonised fillets). The controls are switchgear
laid under the unchanged radios: appearance a three-way rotary with a pilot
jewel over each legend, language a double-throw knife switch on slate,
engraving size an interlocked push-button bank, motion a three-position bat
toggle, sound a stage dimmer whose handle rides a quadrant over an engraved
wedge that swells from nothing to full, REPLAY ENTRANCE a spring-return key.
On a screen of 960px or less in height the six stand in three columns
(theme, lang, motion / theme, ui / theme, sound, replay), so the sheet never
scrolls; the order read is the order seen in both layouts. Roles, roving
tabindex, the focus trap and Esc are unchanged; focus is a champagne collar
round the legend's jewel plus a rule under its name (by day both in the rope's
oxblood over a cream bed; the push keys, which have no jewel, take a gold ring
laid in ink). The hardware answers the pointer: a press on the rotary, the bat
toggle or the dimmer turns it to the detent nearest the press, a press on its
boss (the knob's round cap, which it turns on) steps it one detent, and either
half of the knife switch throws it to that side. The legend a mouse lights
over them is the one a press there picks, and a double-click is one press. A
press made during the theme's iris cuts it short and lands on its control.

Every part settles as what it is made of (`living-prefs.css`): the knob, the
bat, the dimmer, the push keys and the pilots on one spring at five
stiffnesses, written as CSS `linear()` curves, so the compositor runs them.
The knife blade falls over its hinge, the jaws throw it back once, and an arc
jumps where it leaves and where it lands. Under a mouse the knob, bat and
dimmer lean 6 degrees toward the detent a press there would pick. A new
engraving size grows or shrinks the panel from the size it had. The radios:

- Appearance: Onyx / Ivory / Follow system (follow-system attaches a
  `matchMedia` change listener and applies the change live). The new hall
  opens as an iris, 620 ms, from the jewel of the legend chosen; a change
  that comes from the OS or another tab opens from the crown.
- Language: English / 中文
- Engraving size: Fine / Standard / Signboard, the reader's `--ui-user`
  correction on top of the viewport's own step. Resolved pre-paint from
  `atrium.ui` like the theme: type that resizes after first paint reflows
  the whole hall in front of the reader. Changing it re-solves the stage,
  because `--ui` moves the arch module as well as the lettering.
- Motion: Full / Reduced / Follow system (the default). The choice is
  `data-motion-pref`; `data-motion` is what it resolves to, re-resolved live
  when the OS setting changes, and it is the only thing the stylesheet and
  the scripts read. There are no raw `prefers-reduced-motion` queries: they
  used to override a reader who chose Full.
- Sound: Off / Effects (the default) / Full house. `data-sound` on the root
  is the one switch (off, fx, full), resolved pre-paint from `atrium.sound`;
  every change dispatches `atrium:soundchange`. M mutes from anywhere, this
  panel included, and restores the setting last heard, a reload later as well
  (`atrium.sound.heard`), and says which in the live region in reach.
- Replay entrance (a one-shot flag, see "Entrance animation")

All persisted in localStorage, and carried to other open hall tabs by a
`storage` listener that applies without writing back. No theme or language
controls anywhere else. The dialog is `aria-modal` and makes everything
behind it `inert` while open.

## i18n

All strings via en/zh dictionary. Feed headlines composed client-side from
`kind` + `params` so already-fetched dispatches localize on switch. Relative
times and date line localized. Ages are floored (59 min, never a rounded
"60 min"), and past 48 h they count calendar days. No dispatch line says
"today": a plaque under EARLIER is read after its day has ended. Hairline
rules are flexbox-driven from text width, never absolutely positioned (zh/en
width shift).

## Backend (FastAPI, 127.0.0.1:8769)

Python 3.11 global interpreter (fastapi/uvicorn/httpx verified). Launcher:
`run_hub.bat` (`PYTHONUTF8=1`, `cd /d`, append log) + `run_hub_hidden.vbs`.

Endpoints:

- `GET /`: static frontend
- `GET /api/services`: the registry, drives gate rendering: `[{id, name,
  short, wing, url, addr, sigil, desc_key, launch_hint, order, joined}]`.
  `order` is the arch's place in its wing, `joined` its place in `SERVICES`.
  `short` is the name the band sets before the gate's figure. Registry entry
  mandatory per service; adapter and custom sigil optional (no adapter =
  lamp-only gate, no dispatches).
- `GET /api/status`: served **from adapter caches** (no on-demand probing):
  `{services: {id: {state: 'checking'|'open'|'dark', latency_ms, note}},
  generated, warm}`. `note` is a key the page letters (`qb_down`,
  `daemon_stale`, `digest_stale`, `fallback`, `slow`); `slow` comes with
  `latency_ms: null` on a gate that stays OPEN (see Robustness).
- `GET /api/feed`: `{dispatches: [{id, origin, wing, kind, params, ts,
  url}], generated, warm}`
- `GET /api/stats`: `{stats: {id: {...}}, warm}`, flat fields per service:
  autopilot `{watching, airing}`, groundstation `{mods, pending}`, outreach
  `{invited, target}` plus `{ready, total}` while the queue is known,
  pressroom `{stories, sections, date}`, arsenal `{tools}`, bourse `{date,
  orders}`, tauceti `{plan, call, done, streak, tier}`. A source not read yet is `{}`, and so are Arsenal and Bourse
  while dark. The page prints no figure on a dark gate either way.
- `GET /api/works`: host instrumentation for the west board:
  `{cpu:{pct,cores,threads}, mem:{pct,used_gb,total_gb}, gpu:{pct,used_gb,total_gb,
  util_pct,name}, net:{pct,down_mbs,up_mbs}, disk:{pct,free_gb,total_gb,
  label}, hub_uptime_s, host_uptime_s}`. Every member is nullable. No
  `psutil`, no NVIDIA card and no throughput baseline yet are all normal
  states. `psutil` supplies processor/memory/traffic/store, `nvidia-smi`
  the card; both sit behind TTLs (3.5s and 6s) and run in a worker thread,
  so an idle hub samples nothing and a subprocess never touches the loop.
  The traffic dial's full deflection is a saturated gigabit line.
- `GET /api/almanac` returns the east board: `{place:{name, name_zh, lat, lon,
  timezone}, weather:{code, label, label_zh, now_c/f, high_c/f, low_c/f,
  precip_prob, wind_kmh, sunrise, sunset, utc_offset_s}|null, age_s,
  generated}`. `weather` is nullable and the board is built for it; `place`
  never is, because the sun and the moon are drawn from it alone. `wind_kmh`
  is the wind now, printed beside the temperature now. Open-Meteo, no key,
  one GET per 15 min, or 120 s after a miss, since a service that is down
  stays down past one board poll, or at once when the cached forecast is
  dated for another local day; serialized on a lock.

- `GET /tauceti/`: Tau Ceti HIIT's page, and its log: `GET
  /api/tauceti/state` answers `{state, phone:{at, pending, link}}`; `POST` to the
  same merges a copy of the log into it and answers with the whole; `POST
  /api/tauceti/phone` takes `{log, seal}` from a Sync: it merges the log and
  keeps the seal, the hash of all the phone holds. `pending` is whether the
  hub's log has that same hash. These two are the hub's only write routes. They take
  `application/json` alone and refuse any `Origin` but the hub's own, so no
  page on another site can reach them, and neither can take a session out.

Time contract: feed `ts` is **epoch milliseconds**. Normalization:
Ground Station `ts*1000`; Autopilot ledger `ts*1000` (epoch seconds on the
wire); outreach `invitedAt` as-is,
`finishedAt*1000`; anime naive ISO via
`datetime.fromisoformat(s).timestamp()*1000` (machine-local, never
`utcnow()`; a UTC slip shifts every stamp by the zone offset). Same rule for
`last_sync` staleness. Day breaks computed in the browser's local timezone.

Deterministic dispatch ids (feed idempotent across hub restarts):
`gs:<seq>` · `ap:<seq>` · `anime:notif:<bgm_id>:<detected_at>` ·
`anime:unresolved:<bgm_id>` ·
`outreach:queue-ready:<local-date>` · `outreach:progress` (single mutable
item, replaced in place) · `outreach:invites:<local-date>` (mutable).

### Adapters

Syzygy (id `autopilot`, repo `anime-rss-auto`, called Autopilot below;
`127.0.0.1:8767`, GET-only, server-side, no CORS.
*Never POST*: `/api/notifications/read` would eat the user's panel banners):

- 60 s: `GET /api/notifications` (~50 ms). Known kinds enumerated:
  `kind == "completed"` maps to finished-show; **key absent** maps to premiere
  (`promoted` flag); any other kind value is dropped and logged, never defaulted
  into the premiere branch. Window: `read == false` + `detected_at` within 7 d.
  `GET /api/unresolved` feeds warning dispatches.
- 60 s: `GET /api/progress`, for the bell's number: the shows with `ready`
  over 0. One the panel has not read yet (`cold`) keeps its last value, and
  until every show has one no number is given.
- 5 min: `GET /api/overview` feeds grace alerts (`status=='grace'`,
  `grace.expires` epoch s), daemon health (`last_sync` stale >15 min,
  `qb_ok`), and the stat: the watching count, and AIRING TODAY. `airing_at`
  is episode 1's slot, so for each show Autopilot still calls `airing` it is
  walked forward a week at a time to the first broadcast on or after local
  midnight, as Autopilot's own panel does, and the show counts when that
  lands on today. A premiere still ahead counts on its own day. The shows are
  kept and counted again every 60 s, so the figure follows the date while the
  overview cannot be read, and a failed read is logged once per outage.
- Daemon health is a **Ledger line**, not just the lamp's hover title:
  `autopilot.stalled` (`since`, `hours`) or `autopilot.qb_down`, with the
  stall winning when both are true, because a daemon that is not running is not
  running to reach qB either, and naming the symptom would point at the wrong
  box. Both are stamped `now` and re-stamped every slow tick, because these
  are conditions still true rather than events that happened: dated at onset
  they would sink down the Ledger exactly as far as the outage is long. The
  id carries the stalled-since ms, so one outage is one line the reader can
  strike, while a stall after a recovery is a new id that speaks up again.
  Only the panel on `:8767` answers this API, so from here a dead watch
  daemon and a healthy one look identical apart from `last_sync`, which is
  how 2026-09-04 went unnoticed for two days behind a green lamp.
- Episodes ("which anime landed"): `GET /api/events?after_seq=<cursor>&limit=200`,
  Autopilot's append-only ledger, with the cursor in `state/cursors.json`.
  Kinds `episode.landed` / `show.subscribed`; any other kind is dropped and logged.
  `ts` is epoch **seconds** here and must be multiplied on the way in.
  Autopilot returns events **ascending** by seq (`hasMore` means NEWER matches
  remain), so the catch-up walks the cursor FORWARD, the mirror image of the
  Ground Station feed below. Cold start backfills the recent window only; a
  seq regression means the ledger was reset, so drop the group and resync.
  Offline fallback reads `X:\A-Code\Github\anime-rss-auto\events.json` directly.
  Superseded a qBittorrent snoop that inferred episodes from torrent names:
  the ledger means "hardlinked into the library" rather than "queued", it
  survives the dedupe pass deleting the torrent, and it is durable across a
  hub restart.
- What it looks after is not to be told from the hall, by a reader of
  English, Chinese or Japanese (the owner, 2026-12-22). The dispatches carry
  no title, group, episode or season, the page's strings for it are neutral,
  and the hint is `schtasks /run /tn AtriumConcierge`, since the launcher's
  path names the folder. `test_the_halls_words_do_not_give_autopilot_away`
  holds the strings.
- Link `http://127.0.0.1:8767/`.

Ground Station (`127.0.0.1:8768`, header `X-PMH: 1` on *every* call
including the ping probe):

- 60 s: `GET /api/ping`; if `.seq` == stored cursor, stop there. Else page
  `GET /api/feed?after_seq=<cursor>&limit=200` until short page. Relayed
  events `updated|removed|banned`; `downloaded` is muted (`GS_MUTED_KINDS`)
  because it retells what `updated` already said and is the one kind Ground
  Station raises regardless of the mod's *cared* flag. Map `appId` to its game via
  `/api/state` `games[]` (cached per session). Changelog snippet: local file
  `X:/A-Code/Github/pdx-mod-hub/data/changelogs/<modId>.json`, match
  `entries[].ts == event.ts`; never call `/api/mods/:id/changelog`.
- Cursor persisted in `state/cursors.json` (atomic temp+replace). Cold
  start: read current `.seq`, backfill only events within the 48 h window,
  set cursor.
- Offline fallback: `X:/A-Code/Github/pdx-mod-hub/data/events.json`, same cursor.
- Link `http://127.0.0.1:8768/#/updates`. Stat: mods tracked / updates
  pending, the latter counted as that page counts it (`gs_awaiting`: mods in
  state `update-unseen`), never by the games' wider `updatesPending`. Read
  every 60 s. Hint: `scripts\run_hub_hidden.vbs`.

Outreach Desk (`127.0.0.1:8802`, GET-only):

- 60 s: `GET /api/ping` then `GET /api/progress`. Queue ready: `total > 0`
  and the drafter's completion stamp falls on the local today, `finishedAt`
  when the desk still holds it, else the mtime of `data/ai_drafts.json`
  (the desk restarted since). `done` cannot decide it: the queue rotates as
  invitations go out, so `done` falls back to zero once the morning's
  candidates are contacted, and a hall that was not up at 04:00 never
  learned the queue had been prepared. Dispatches: queue-ready(N), progress
  (mutable), drafter error. Invites-today: `data/panel_state.json`
  (`invitedAt` epoch **ms**, local-day compare).
- Privacy enforced server-side: the adapter emits params through an
  allowlist of count keys only (`done, total, n, target`); `current`,
  names, draft text, non-panel URLs never leave the hub process; dispatch
  `url` is always `http://127.0.0.1:8802/index.html`. Unit test feeds a fake
  progress payload and asserts the serialized feed contains no `current`.
- Offline fallback: read the JSON files directly (UTF-8).
- Link `http://127.0.0.1:8802/index.html`. Hint: `run_server_hidden.vbs`.

### Robustness

Per-source TTL caches; 2 s timeouts, 5 s to connect; per-source
degradation. A refused connection or a broken answer puts that gate DARK
and the feed keeps the others. A timeout does not: the service took the
connection and is running, only slow, so the gate stays OPEN with the note
`slow` ("Running, but slow to answer"), keeps its last figure and still
opens the service. Ground Station answers late for minutes at a time, and
a DARK lamp over it told the reader to launch a second copy onto a port
already in use. The connect phase gets 5 s because Windows refuses a closed
local port only after about 2 s of retries, which inside a 2 s budget
arrived as a timeout too. File fallbacks catch `OSError` as well as
`JSONDecodeError` (Windows sharing violations) and reuse the last good
payload. Feed capped ~60 items, deduped by id, sorted ts desc.

Warm-up: until the first round of adapter ticks has come back, every source
is as its constructor left it (lamp checking, no dispatches, no stat).
`/api/status`, `/api/feed` and `/api/stats` hold a request for up to
`WARM_WAIT_S` (8 s) while that round is out, and every one of them carries
`warm`, false when it had to answer before the round finished. A page that
polled in that window used to take the empties as truth: the Ledger emptied,
then replayed every plaque as an arrival on the next poll.

## Client polling

`/api/services`, `/api/status`, `/api/feed` and `/api/stats`, asked
together every 45 s, gated on `document.visibilityState`, immediate refetch
on tab refocus. The dateline and the Ledger's TODAY / EARLIER break do not
wait for a poll: a timer aimed at the next local midnight turns them with
the clock's date aperture.

- Every request gives up after 12 s, so a hub that hangs is a failed poll
  rather than one that never ends.
- The registry is read on every poll. The hub serves it from memory, and
  the hall is a start page that stays open while the hub restarts with a
  changed `SERVICES`. A registry that differs from the one standing
  rebuilds the gates: a retired service leaves, a new one gets its arch,
  LINES OPEN counts what the hub has, and focus stays on the gate the
  reader was on. It is applied the moment it lands, so the gates never wait
  on a slow status. A dispatch from a hall the page's registry does not list
  is headed "A newly registered hall", never by its internal id.
- The hall says when it has lost touch. A `/api/status` that is refused,
  errors, or returns a body that is not a status puts every lamp back to
  "…", and the live region and the band say NO WORD FROM THE HUB instead of
  a line count nobody can vouch for. A failed `/api/stats` takes the stat
  lines off the gates. Holding the last good reading made a dead hub look
  exactly like a healthy hall.
- After a miss the hall asks again 15 s later instead of waiting out the
  beat. A miss is any answer not applied: a failed or unreadable status,
  stats or feed, a cold payload, or a registry that never came.
- A boot that cannot reach the hub says so when its first round fails: at
  once when the connection is refused, and after the 12 s timeout when the
  hub takes the connection and hangs. The band and the live region say NO
  WORD FROM THE HUB and the Ledger says it could not be read. The boot asks
  for the registry together with the rest; asked ahead of them, a hanging
  hub cost two timeouts of silence, 24 s with no gates and a blank band.
- A payload marked `warm: false` comes from a hub still on its first round
  of adapter polls. Its empties mean "not asked yet", so it is not applied,
  the status included: the last lamp reading stands.
- The live region `#hall-status` speaks the line count only when it
  changes, compared against what it last said. A DARK gate's launch card is
  said in a polite region of its own, `#gate-say`, emptied and written a
  beat later, so the same card pinned twice is heard twice. The card used
  to borrow `#hall-status`, and the next poll then said an unchanged count
  again.
- A DARK gate's notice is emptied when it is put away, whether the reader
  closes it or the lamp comes back OPEN. A lamp that is only asking again
  (one missed poll) has not come back: the card stays, and the gate stays
  dark to a press until a status says otherwise. The gate's `aria-describedby` names the
  card, and Chrome voices a named node even while it is hidden, so a gate
  back OPEN kept describing itself as "Dark. Launch with ...". The card
  that description names holds only "Launch with: ...", since the lamp
  word already opens it. The whole notice is said once in `#gate-say`,
  and the region is emptied five seconds later, so a reader browsing the
  hall does not meet the path again after the last gate.
- Polls overlap (the beat, a refocus, a retry); their answers apply in
  order, and an older one never overwrites a newer one.

## Implementation notes (60 fps)

Stage gates live in fixed slots placed by `transform`, which never
animates a slot; a throw moves them only by `translate` and opacity. The
theme changes as one 620 ms view transition: the old hall stands as a
picture, and the new one opens over it through a circle from the control
pressed, with a rim of light on the circle's edge (`openIris`; gold round the
night, sun-white round the day). The flip underneath lands with every
transition cut (`.theme-cut`), all but the rotary's, which starts 160 ms
ahead and is seen to finish its turn. Per-element transitions could not do
it: the wall, floor and dado are gradients, which do not interpolate, and
the ~1,100 colour transitions a flip started restyled the page every frame.
The iris waits on its first millisecond until the new hall has been drawn,
then opens in full. That first millisecond shows the whole new hall at an
opacity nobody can see, because a shut circle would leave nothing to draw
and move the wait to the opening. `atrium:theme` is said as it opens; the cut
is lifted in that wait, where its restyle of every element is not seen. Lifted
at `ready` it stalled the change, and lifted after `finished` it froze the
hall again once the change was over. The lever's re-leaf lands in one frame.
The fixtures it changes (the clock's gilt, the pilasters and the aisle walls,
the frieze panels and the cornice, the stage rule, the
console's leaf) carry no colour or filter transition: a fill fading on them
re-rastered them on every frame of the throw, 70 ms a frame at 3440, and a
room that eased half its gilt changed metal in two halves. The wing's metal is
set on the fixtures that carry it, never on `:root`, and they, the arches and
the lamps are layers of their own for as long as a throw is on. The lever moves from the key, a frame ahead
of the re-leaf, and its drive advances by drawn frames, never by the clock.
The arches start once the re-leaf is on screen (`afterDrawn()` waits out its
heavy frame), so the sink is seen. Only the crossfade layers (the wordmark's
nickel face, the crown) fade, by opacity. No universal `* { transition }`.
Custom properties don't interpolate; the consuming elements transition.
Wordmark letters are spans with transforms. `prefers-reduced-motion` and the
Motion setting collapse all of the above to fades/instant.

## Accessibility summary

- Tab order (v5): masthead (Ledger hatch, Preferences) > the call bells, left
  to right > the lit wing's gates, left to right > lever. The waiting wing and the shut Ledger
  are `inert`: the drawer used to sit in the tab order off screen, and since
  focus marks a dispatch read, one pass of Tab struck the whole Ledger.
  Where the aisle cases hang, the four dials come before the gates and the
  Almanac's reading after them, in the order they stand. Each is a tab stop
  because its tooltip says more than its face (the core and thread count,
  the card's load and name, the reading in °F), and a tooltip is out of
  reach without a mouse. Focus (Tab or a tap) lays that line on an ivorine
  slip inside the case: a dial's over the head of the tape, the reading's
  across the top of the sky plate. The °F line is also said.
- Keys: arrows walk the lit gates, digits jump to one, Enter opens it, W
  throws the lever (focus lands on the gate in the same bay of the other
  wing), L opens and closes the Ledger (arrows then walk its dispatches), P
  opens Preferences, M mutes and restores the sound, ? shows the key plate,
  Esc closes the top layer. With the drawer open W, P and M still work, and a
  digit shuts it on the way to its gate. A key held down that opens or shuts a
  layer acts once. Nothing fires with a modifier held or during
  the entrance, and over Preferences only M and Esc do. On the key plate every key, Enter and Tab included,
  acts from where the plate was called up, and putting it away hands focus
  back there. The plate drops across the bells and swings on the line between
  its two clips until it is still, and an engraved key goes down with the
  reader's own.
- The Ledger drawer lives at body level beside its scrim (inside `#hall`
  it painted under the scrim on every quiet boot). Opening it moves focus to
  its heading; while open, Tab cycles the drawer's own controls (the hatch
  lies under the drawer's head, so it is left out). Shutting the drawer
  puts focus back where it was when the drawer opened. The poll
  moves a plaque only when it is out of place, so focus survives it. When
  the focused dispatch leaves the feed, focus goes to the next plaque down
  (else the one above, else the heading), and that move marks nothing read:
  the hall put the caret there, not the reader.
- Names: a gate is named by its engraved name alone, so a name is voiced
  in one language. It is described by its lamp word, its description, its
  status line, its service note, the launch card while one is pinned, and
  "opens in its own tab" whenever a press would open one.
  Service warnings are engraved on the apron above the lamp, not hidden in
  a title. A call bell
  is a link named by its service, its count and its leaf ("GROUND STATION. 3
  UPDATES. …"), so nothing it says needs a pointer. Day breaks are
  headings. Plaques say "unread" while they are. The Almanac and Statistics
  speak their readings. English signage carries `lang="en"` in the Chinese
  hall.
- Forced colours: every selected or lit state gets a Highlight border or
  fill; the wall and floor keep their own colours, and so does each house's
  cloth, which carries no text, so the curtain still matches its mark. The masthead's fascia and
  the bells' plates carry lettering, so they give way to the system's
  Canvas and the words stand in CanvasText, with no backplate slabs on the
  stone; the crown, the frieze panels, the medallions and the bulbs keep
  their colours. Readers who ask for more contrast or less transparency get
  an opaque scrim.
- Chips radiogroup; lamps always carry text; AA contrast per the token
  matrix.

## Depth pass (v3)

The v3 brief was to give a flat hall depth and keep every motion it had.
v6 keeps this section's 3D chain and pose tilt; v8 takes the pose from the
apse and drops the parallax (law 11 of v8). Its slab, floor, reflection,
entrance and ban-list bullets are superseded by "The picture palace (v6)" and
the Entrance timeline.

Depth is built from the planes themselves, one key light and the shadows
it casts. The key light is near-vertical (skylight): every shadow offset
points down, slight x.

- Scene: `perspective` as a plain property on `.gate` (never
  `preserve-3d` on #gates, because it would replace the load-bearing active/receded
  z-index contract with depth sorting). Per-gate chain, outermost first:
  `.gate {perspective:900px}`, then `.g-pose` (`preserve-3d`, static wing tilt,
  transitioned with the stage choreography), then `.g-shell`, then flat children
  (the intra-gate z-index stack survives verbatim).
- Triptych pose: receded flanks tilt inward `rotateY(±10deg)` via
  `--side` set by layoutStage, an altar-wing composition.
- Slab thickness: `.g-back`, an arch-shaped backing layer (border-radius
  arch, so box-shadow works) offset along the light vector, carrying the
  two-shadow grounding pair: tight contact + broad soft penumbra
  (`--shadow-drop`/`--shadow-soft` theme tokens; ivory shadows derive from
  ink, never pure black).
- Floor: one-point-perspective plane under the gates
  (`rotateX(~55deg)`, own perspective), deco seam grid converging behind the
  stage, dissolving into the base color at the far edge (atmospheric
  falloff; the fade also hides aliasing). The stage-glow line remains as the
  horizon sheen at the plinth.
- Reflections: each gate carries a `.g-mirror`, a scaleY(−1) clone of
  its frame below the plinth, gradient-masked to die within ~35% height,
  polished-floor grounding that rides the gate's own transform.
- Entrance in 3D: `#entrance {perspective:1100px}`; panels hinge at the
  outer edges (`transform-origin: left/right center`) and swing open
  `rotateY(±74deg)` + outward translate, 0.9 s; a subtle stage dolly
  (scale 0.965 to 1) lands with the gates.
- Ledger/lever depth: chamfered plaques get
  `filter: drop-shadow()` ×2 on `.pl-frame` (box-shadow dies under
  clip-path), excluded on ghosts; hover lifts 2 px. Lever plaque gets one
  small drop-shadow.
- Atmosphere: one fixed front sheet (vignette + 2.5% grain, z between
  hall and entrance) unifies the layers and kills banding.
- Ban list (amended): occlusion shadows (dark, never gold-tinted), the
  floor grid and frame reflections are now sanctioned; still banned:
  multi-stop metallic gradients, bevel/emboss highlights, outer glows on
  gold. Static depth (pose tilt, shadows, floor) persists under reduced
  motion. Depth is not motion; only the entrance is.

## Steampunk pass (v3.1, revised v4.1): the signal desk and the deco-machine fusion

Design stance (from the BioShock/Rapture research): coherence keeps the
machinery from reading as kitsch, and every part is sublimated by the same
finishes. The mechanism lives inside architectural casework and is revealed
at exactly one deliberate aperture per region. Mechanism density is a
gradient that peaks at the machine standing on the floor and dies before the
architecture above.

### Material law: statuary bronze (v6)

The v3.1 oiled-bronze family (flat fills and hairlines, no bitmaps) is
retired on the desk. The console is statuary bronze under the palace's
material law: six stops, `--sb-oil` and `--sb-0` to `--sb-5` (oil in the
recess, shade, body, lit body, crest, hot rim), with `--sb-band` (the horizon
reflected in the faces) and `--sb-top-far` / `--sb-top-near` for the top
plane. Every coplanar face shares one gradient, so the horizon band runs
straight across pilasters, panels and field. `patina-statuary.webp` carries
the brushing, an uneven patina and a few casting pits as signed alpha, so it
relights any bronze with no blend mode. The house-lights board, whose
narrow rails and stiles made that brushing read as wood grain, takes its
own cast patina (`patina-board.webp`, a mottle with no strokes in it) and
its own tones: the same seven names redefined on `#signal-desk`, darker
and cooler, an olive-black body under a pale brass crest, so the clock's
case keeps the hall's warmer ramp (see "The house-lights board"). Leaf
sits only on wear points, in the wing's leaf: on the board, the stiles'
crests beside the handle's rest, the upper bosses' crowns, the fan's rim,
the feet's toes and the plinth's toe strip.
The board's bronze is the dark object in the room in both themes, and its
slab the light one. `--steam` and `--machine-edge`
keep their v3.1 meaning.

### New ornament classes (with their own density laws)

- Rivet line: retired from the desk in v6 (its screws have domed heads
  and hashed slots). Rivets survive on the reserved gate's iron and the
  cartouche bezels.
- Knurl band: short radial ticks at even pitch, the machined cousin of
  the Greek key; bridges deco and machine. Allowed on the masthead rosette's
  outer ring, dial bezels, grip surfaces. One ring per element.
- Machined gear: retired with the signal desk. The clock's own train is
  the only gearing left, and it turns only when driven. (The ban on idle
  motion that stood here ended with v8, "The living house". It still holds
  for machinery: a gear that drives nothing does not turn.)
- Steam puff: retired with the signal desk. The house-lights board's one
  event is the flash of the break.
- Pneumatic main: the Ledger spine re-read as a brass dispatch tube,
  shaded across its width, with lit collars at the day breaks; the cards'
  cartouches hang from it. Pipes must plumb something.

### The house-lights board (`#signal-desk`)

The wing switch is the theatre's own front-of-house switchboard, where the
house lights were thrown. A live-front board of the period was an upright
slab of marble bolted to a frame, with its meters at the head of the panel
and its knife switches on the face, and a double-throw switch was mounted to
throw sideways (the wiring rules asked for it, since one thrown up and down
could fall shut). This board is cut down to one circuit pair and stood on
its own bronze standard at the foot of the runner, facing the reader. It
replaces the signal desk of v4 to v6 and this board's first draft, a sloped
lectern top on a pedestal that still read as a box lying on the floor.

- Form: a Bardiglio panel cut in setbacks, the picture palace's skyline: a
  broad body for the switch, a step either side of the head for the two
  pilots, and a head for the ammeter with a cast fan standing on it. A
  statuary bronze bolection frame is swept round the whole outline, with a
  boss and a cast fan on each outside corner. The panel stands on two
  reeded bronze legs that corbel out under the frame; an apron of cast fans
  and lightning runs between them under the frame's foot, a stretcher with
  a sunburst runs low down, and a shallow Portoro plinth stands on the
  runner with a contact shadow in the pile and no return. Whatever runs
  back from the face is kept shallow (the frame's outer return, the bosses,
  the corbels, the feet and the plinth): seen from above, a deep top reads
  as a plan, and the board as furniture lying on the floor.
- The switch: one double-pole, double-throw knife switch, the largest thing
  on the panel. The hinge pin stands upright in the middle, the SALON jaws
  are to the left and the BUREAU jaws to the right. The two copper blades,
  bars 26 units wide and 10 thick, lie along the marble in the live wing's
  jaws, broad faces up, their tips joined by an ebonite crossbar, and the
  turned ebonite handle on its brass ferrule stands out along the blades
  past the jaws to the frame. The other
  pair of jaws stands empty, its slot dark between the spring leaves.
  Engraved brass plates, SALON and BUREAU, are screwed under the jaws; the
  pilots, jewels in knurled bezels, sit on the step above them (amber for
  the Salon, opal for the Bureau); the round ammeter's needle leans over
  the live wing's arc (gold leaf left, nickel right).
- Legibility: from across the room the copper runs from the hinge to one
  side and the black grip lies past it on that side, and at a quarter of
  its size that lopsided mass is what reads. By day nothing is lit and the
  blades and the handle carry it alone. At night the live pilot glows as
  well and lights its half of the panel.
- Drawing: every part is a solid (a prism, a chamfered box or a turned
  part) in board units (x right, y up from the wool, z out of the panel),
  projected through the floor's own camera: 32 degrees above the board,
  from a little further off than the floor's eye, so the uprights converge
  by a few percent and the tops of the frame, the jaws and the blades
  show. Boxes are shaded facet by facet from their normals against the
  room. The frame's moulding is shaded across its round: each run is one
  path with a gradient sampled from the profile's normals, smoothed between
  facets and broken only at the square outer arris, and laid along the run
  as the eye sees it. Shaded in flat facets it came out as parallel stripes
  of brown, and a moulding in stripes is wood. Turned parts that face the
  eye (the meter's case, the pilots' bezels, the stretcher's boss) are
  shaded the same way, one band of the profile at a time, and the legs'
  reeds and the handle across their round. Every face is sealed with a hair
  of its own colour, so no seam of what lies under shows between two faces.
  Polished copper mirrors the floor and the dark house low down, the lit
  wall and arches as a band a little above the horizon, the ceiling above
  that, and the hall's lit side walls for a ray sent sideways; a key up and
  a little left adds the highlight. The patinated bronze sees the same room
  darker: the lit wall is the brightest thing in it and the ceiling is the
  dark of the house, so its tops stay low and one hard line of light runs
  along each crest. Tones are the palace's custom properties mixed with
  color-mix, so one drawing serves both themes.
- The throw: the pin is upright, so the blades turn in a level plane. Seen
  from above, the handle comes round toward the room, points straight at
  it (shortened, and larger for being nearer) and goes on to the other
  side. The swing is a stack of 49 poses of the moving parts, each drawn at
  its own angle with its shadows on the marble: 1.5 degrees apart where the
  blades seat and bounce, about 5 through the swing. The drive shows the
  pose nearest the blades' angle, by opacity, and turns it the rest of the
  way about the pin, so a hand moving the blades sees no steps. The poses
  lie in five sheets, each its own SVG (the lower blade with every shadow, the lower pole's top cheek
  and leaves, the upper blade, the upper pole's, the crossbar and handle),
  an order that holds at every angle because whatever stands higher or
  further out is nearer the eye. They are drawn while the hall is idle.
- Drive: `--sw` (0 = the blades in the Salon's jaws, 1 = in the Bureau's)
  is registered and written by app.js on the parts CSS moves (the needle,
  the two lamps and their pools, the hit strip), and `setDrive()` hands the
  same number to `Desk.drive()` for the poses. The ease is a knife
  switch's. For 36 ms the jaws hold while the hand pulls (3.5% of the way);
  the break flashes as the blades clear the spring leaves at about 14
  degrees; the hand carries them over gathering speed and they land still
  moving; the springs throw them back out about 8 degrees once, and they
  drop in and stay by 400 ms of the 520. It is interrupt safe. Past 1 the
  value is the bounce (`bounced()` turns it back off the stop), and the
  needle takes it raw and swings past. A pilot goes out as its jaws open
  and the other lights as the blades land. The flash of the break is a
  spark at the jaws the blades leave and a smaller one where they land (Web
  Animations, opacity only, 150 ms each). Reduced motion snaps and shows no
  spark.
- Hit surfaces: the board's drawn shapes toggle the switch; each side's
  plate, pilot and jaws light that side and never the other. The hit strip
  inside `#lever` runs from the hinge past the handle's end and turns and
  shortens with the handle's projection, (-cos a, k sin a) with k = sin 32
  degrees; it takes a click as a throw. Pulled, the blades follow the hand
  on a spring: the jaws hold them for the first pixels, then let go; past
  half way they throw themselves; let go short of it they fall back. A tug
  of 6 px let go within 300 ms is still a throw that way. The wool under the plinth takes nothing.
- Placement: fixed, body level, centred at the foot of the runner, scaled
  by `--desk-s = min(--desk-k, --desk-room)` with `--desk-k` at
  `0.62 + 0.4 × --ui`. `fitDesk()` caps it to the floor under the stage from
  `Desk.BOX_H` (296) and `Desk.ART_TOP` (the top of the focus ring over the
  finial). `budgetHall()` asks the floor for exactly what the signal desk
  asked (198 units at 0.78, 0.62 under 760px), so the arches keep the width
  they had with it at every size; on 3440x900 and 1366x768 the board
  stands smaller in the floor it is given. The plates' lettering is set
  against the board's scale and is never under 10px on screen.
- Layers: `.desk-art` holds the static board (`.hl-board`, one SVG,
  painted once); then the two plates; then `.desk-fx`, with the pilots'
  pools and lit jewels and the meter's lamp, needle and glass; then
  `.desk-sw`, with the swing and the two sparks, outside the Bureau's
  re-leaf list because none of it reads the leaf. The board's namespace is
  `hb-` and the moving parts' `sw-`; `.board` and `bd-` belong to the aisle
  cases.
- Focus: a stepped string of bulbs round the silhouette (the fan, the setbacks, the
  legs and the plinth), drawn on the board behind everything and clear of
  both plates; Highlight under forced colours, where the live plate also
  keeps a Highlight border.
- Materials: the board's own statuary bronze (`--sb-*` redefined on
  `#signal-desk`, darker and cooler than the hall's) with its cast patina
  (`patina-board.webp`) for the frame, bosses, legs, apron and fan. The
  wing's leaf (`--lead-*`) only where the board is handled or walked into:
  the stiles' crests beside the handle's rest, the upper bosses' crowns,
  the fan's rim, the feet's toes and the plinth's toe strip. Copper
  (`--kc-*`) with a drawn grain (`brush-copper.webp`) for the blades, jaws
  and hinges; each blade's broad face carries the grain laid along it, the
  room as a streak across it and the run the jaws have burnished, and the
  chamfer on its long arris nearest the eye takes the key as a hot lip, one
  hard line brightest over the middle of the run. Ebonite (`--eb-*`) for
  the handle and crossbar, shaded across its round and bright where it
  mirrors the lamp. Fixed brass (`--bz-*`) for the bezels, ferrule, screws
  and plates and for the sunburst inlaid in the marble under the meter.
  Ivory enamel for the dial, printed heavy enough to read as a ring of
  strokes from across the room: a long stroke and a figure every quarter
  (50 and 25 either side of zero), the Salon's arc in gold leaf and the
  Bureau's in nickel, under a glass with one reflection band. The Bardiglio
  is a dove grey clouded with slate, with crisp dark streaks along the bed,
  a few slate veins across it and white calcite threads, cut strong enough
  that the night's veil does not flatten it. Its polish is one band on the
  diagonal, hard at its leading edge and soft behind, with a narrow second
  band after it: the room's opening and its glazing bar mirrored in the
  face. `stone-bardiglio.webp`, `patina-board.webp` and `brush-copper.webp`
  are baked by `scripts/board_materials.py`. Only the pilots, the meter's
  lamp and the spark glow, and only at night.

### Entrance beat

The v3.1 vault unlock, and the house curtain after it, are replaced by the
walk in through the doors (see "Entrance animation").

### Ban list (v3.1 additions)

No glued-on gears (every gear meshes and is driven); no costume tropes
(goggles, airships, clockwork octopi); no rust/verdigris/grunge bitmaps; no
idle machinery or looping steam; no Art-Nouveau scrollwork (machine
ornament is machined: knurl, flute, rivet, flange); no orphan pipework; no
sepia palette coup. Steampunk arrives as geometry plus one bronze family;
no steam-as-atmosphere; no mechanism in gate sigil/keystone zones, on
plaque bodies, or on the masthead (its knurl ring excepted); no
sound before the reader's own press (v8); the lever is never a styled checkbox that snaps, but
the ritual must not delay the actual mode switch beyond ~450 ms or break
`role=switch` semantics.

## Non-goals (v1)

No auth (localhost only), no write actions against services, no process
management, mobile layout. (woff2 recompression of the CJK face was a
standing future item under Noto Serif SC; it is now ruled out by the IPA
licence. See Typography. The face is 11 MB rather than 25, which is most of
what the recompression was for.)
