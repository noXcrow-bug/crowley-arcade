# Crowley Arcade

Free browser games by Noah Crowley. No accounts, no downloads.

- `index.html` — the arcade home page, with the "Who's playing?" player picker
- `parent.html` — PIN-locked parent area: play time, accuracy by skill, game progress, manage players, backups
- `profiles.js` — shared player-profile script loaded by every page
- `mathkit.js` — shared question maker, grade picker, shop and round screens for the four Grades 1–6
  arithmetic games (Maple Run +, Lily Leap −, Slime Patrol ×, Critter Café ÷). Change a grade's
  stages in `STAGES` there and all four games follow.
- `covers/` — each game's picture on the home page
- `games/` — one HTML file per game

  (Foxhole is the exception: `foxhole.html` is its page and `games/foxhole/` holds the Godot build,
  made by `tools/make_web.sh` in the Foxhole project. It's the whole game.)
- **Every game's menu needs a way back to the arcade.** Give a new game its own button, or add a line to `MENU` in
  `profiles.js`, which puts a shared "Arcade" button inside the menu you name.
- **Racing wheel buttons are the same in every game.** Each wheel setup recommends these, in this order. New wheel games should too:
  A = jump and menu pick (engine start in the trucks, handbrake in Crowley GT), right paddle = boost (or shift up / right signal),
  left paddle = handbrake or slide (or shift down / left signal), B = special move or back (super strike, speed-breaker, rewind, truck action),
  X = camera, Y = horn, flip back or get out of the car, Menu (three lines) = pause. Full Send's shift buttons are RSB and LSB,
  because its paddles are taken.
- **Gear Jammer** and Dispatch Dynasty share the same town, driving, engine sound and wheel setup code (`ca.wheel.truck`).
  Each game has its own copy, so a driving fix in one needs making in the other.
- **Dispatch Dynasty** (`games/dispatch-dynasty.html`) is the trucking company game, built on Gear Jammer's driving and lessons.
  It shares lesson stars with Gear Jammer (`gearjammer.v1`); the company is saved in `dispatchdynasty.v1`, one per driver.
  Prices are in `PRICE`, repair costs in `REP`, contracts and pay in `KINDS`. Crew runs are in `RUN`, customers in `CUST`,
  daily insurance in `BILLS`, yard upgrades in `CAPC` and `UPS`. Block length is `BL`, brakes and pull are in `TRUCKS`,
  directions are under `directions`, and the engine sound is `engineLoop`/`makeEngine`. The wheel setup is saved for the whole computer
  in `ca.wheel.truck`, and can start from Nitro United's `ca.wheel`.
- **Full Send** (`games/full-send.html`) is a 3D stunt-driving game in one file (three.js r128). Three maps: Downtown, the
  Construction Site and the Airport, each built in its own `build…()` function. Saves use keys starting with `fullsend.`
  (cleared through `savePrefix`). The wheel and gear setup is shared by every player on the computer in `ca.fullsend.pads`
  and `ca.fullsend.sens`. The master copy is the Claude artifact "Full Send"; copy it here and add the profiles line.
  The engine is real V8 recordings built into the file (`ENG`, freesound.org #133831 and #585215, both CC0), mixed by revs in
  `tickEngines`; `VOICE` gives each car its own pitch. Car speed, pull, turning and grip are in `CARS`; steering is in `step`, brakes and
  reverse in `drive`. Untouched wheel pedals read 0 in browsers, so always read them through `pedal()`.
  Downtown keeps its streets clear: put ramps inside blocks, never on a road. The Serpent grind rail is shaped by `serpentPath`; `stick:true` on a
  platform lets fast cars roll onto it from a ramp instead of flying over.
  Every stunt area is built in small coordinates inside `zone()`, which makes it `ZS` times bigger and drops it into the map; `at()` gives map
  coordinates. The map edge is a curve from `setEdge`, drawn by `buildEdge`; `edgeSteer` bends cars along the bank. `addRing` is the Ring Road.
  `batchWorld` glues small static boxes together so the big maps stay quick to draw.
- **Crowley GT** (`games/crowley-gt.html`, code in `games/crowley-gt/`) is a realistic racing game in plain JavaScript with
  three.js. Cars, parts, prices, events and rivals are in `data.js`; tracks in `track.js`; car physics in `phys.js`; computer
  drivers in `driver.js`; race rules in `race.js` (none of those five need a screen, so they can be tested in Node).
  `ffb.js` drives the G920's force feedback over WebHID (Chrome or Edge, wheel in PC mode), `input.js` reads the wheel,
  `carmesh.js` and `world.js` draw, `game.js` is the menus and race screen. `engine.js` is a live engine model that runs in the
  audio thread, `voices.js` says how each car sounds (idle, pops, exhaust), and `sound.js` plays it all; the exhaust recordings in
  `snd/` are MIT-licensed from engine-sim. Saved as
  `crowleygt.v1`. The wheel setup is shared in `ca.wheel.gt` and starts from `ca.wheel.truck` or `ca.wheel`; family lap records
  are shared in `ca.gt.best`. When files change, bump `?v=` in its page.
- **Ironvale** (`games/ironvale.html`, code in `games/ironvale/`) is the medieval building game in plain JavaScript with three.js r128.
  `art.js` holds the shared light and the modelling kit, `tiles.js` the painted blocks, `world.js` the land and how it is drawn (land and
  buildings are plain one-metre blocks; only trees, plants and furniture have free shapes), `beings.js` creatures, items and the six knight looks (`LOOKS`), `build.js` the build
  wheel, undo and chest crafting. Saved in `ironvale-save-v3`; block numbers must never change. Bump `?v=` in its page when files change.
- **Homestead Dynasty** (`games/homestead-dynasty.html`, code in `games/homestead-dynasty/`) is a farming sim in plain
  JavaScript, ported from the Claude artifact of the same name. The farm list is saved in `hd-profiles` and each farm in
  `hd-save:<id>` (cleared through `savePrefix` in `profiles.js`). Bump the `?v=` numbers in its page when its files change.
- **Wheels Up** (`games/wheels-up.html`, code in `games/wheels-up/`) is a Cessna 172 flight simulator in plain
  JavaScript with three.js and JSBSim (compiled to WebAssembly). `aircraft.js` holds the airplane's numbers, `testcard.js`
  the automatic handbook tests, `scene.js` the world, `panel.js` the instruments, `controls.js` the joystick and pedal setup, `game.js` the rest.
  Bump the `?v=` numbers in its page and imports when those files change. After changing
  `aircraft.js`, rerun the test card from the game's menu. The airplane data comes from JSBSim's c172p model, which is
  GPL and marked "not to be sold". Credits are in the game's menu and need to stay there.
- **Merryfield** (`games/merryfield.html`, code in `games/merryfield/`) is a theme park tycoon in plain JavaScript with
  three.js r128. Rides, stalls, scenery, parks, goals, wages and difficulty are in `data.js`; the rules (guests, queues, money,
  staff, research, saving) are in `sim.js`, which needs no screen and can be tested in Node; `models.js` builds every ride and
  prop, `view.js` draws, `sound.js` makes the sound and music, `game.js` is the menus and tools. Progress is saved in
  `merryfield.v1` and each park in `merryfield.park:<id>` (cleared through `savePrefix`). When files change, bump `?v=` in its page.
  `coasters.js` holds the 36 extra ready-made coasters and is written by `tools/make-coasters.js` (Node), which sketches layouts
  and nudges them until nothing clips. Next phase: build-your-own coasters (`Track` in `models.js` runs trains on any line of points).
- **Wildworks** (`games/wildworks.html`, build in `games/wildworks/`) is a Godot 4.3 "Web" export with threads off,
  gzipped into `.bin` files the page unpacks. Its zoo is saved as `wildworks.v1`. After a rebuild, update `V` and
  `SIZES` in the page.
- **What-If Lab** (`games/what-if-lab.html`, code in `games/what-if-lab/`) is a physics playground with a lab picker.
  Each lab has its physics on its own (`sim.js` for Tidal Wave, `hole-sim.js` for Black Hole, `shoot-sim.js` for Shoot Through Stuff, `light-sim.js` for Light Bender, `moon-sim.js` for Moon Smasher, `quake-sim.js` for Earthquake Table) and its drawing and controls
  in `tidal.js`, `hole.js`, `shoot.js`, `light.js`, `smash.js` and `quake.js`. `blocks.js` draws buildings and `toys.js` holds the shared models. It uses three.js and Rapier (Apache 2.0). To add a lab,
  add a card to the picker, a `<template id="t-name">` and a `name.js`.
  In Tidal Wave the map size is `NX`/`NZ`/`X0`/`Z0` in `sim.js`, wave power runs 0 to 2 (over 1 is MEGA) in `launch`, the pull back to sea is `ebb`,
  single building blocks are `BITS`/`addBlock`, rubble is `shatter` (capped by `maxBits`) the meteor is `meteor`/`strike`,
  and hurricanes are `hurricane`/`wind`/`weather` (wind speed and storm surge per category are in `STORMS`, how hard wind pushes is `GALE`). When `sim.js`, `tidal.js` or
  `blocks.js` change, bump the numbers in the page's import map.
- **Smash Stars** (`games/smash-stars.html`, code in `games/smash-stars/`) is a phone-first 4 against 4 team battle in plain
  JavaScript with three.js r128. Blocks and the three maps are in `maps.js` (anything placed with `box` is mirrored for the other
  team); the rules, weapons (`WEP`), bots (`SKILL`) and route finding are in `sim.js`. Neither needs a screen, so both can be tested in Node.
  `view.js` draws (block pictures in `atlas`, hats in `HAT`, capes in `CAPE`), `sound.js` makes every sound, `cabin.js` is the menu's cabin
  and trophies, `game.js` the controls, on-screen display, menus and loop. Hat and cape prices are in `SHOP`; nothing for sale changes play.
  A forged weapon also changes who you are (`sword` Knight, `bow` Ranger, `cross` Hunter, `cannon` Gunner, `staff` Wizard): the shapes are in `CLASS` in `view.js` and don't change how easy you are to hit.
  Shots go where the crosshair points: nothing picks a target. `SWEET`, `PERFECT` and `BONK` in `sim.js` set the gold-ring timing and helmet bonus;
  `AID` in `game.js` is the small aim help for thumbs (a little on Easy, none on Hard).
  Two players on one touch screen sit across from each other when it's upright (the top view is turned round) and side by side when it's sideways.
  Saved as `smash-stars.v1`. When files change, bump `?v=` in its page.
- **Smash Summit** (`games/smash-summit.html`, code in `games/smash-summit/`) is a party game for up to four controllers on one TV, in plain
  JavaScript with three.js r128. `sim.js` holds the rules (riders in `RIDERS`, computer riders in `SKILL`, the three summits in `MAPS`, match length in `T`,
  the giant in `bossTick`) and needs no screen, so it can be tested in Node. `models.js` builds riders, hats and Grumble; `view.js` draws (the arena is one shared screen; on the slope `split` gives each player a chase camera, and with three players the fourth corner is an overhead view); `sound.js` makes the
  sound, music and read-aloud voice (Noah's own songs are in `songs/`; `SONGS` says which play where and, in seconds of the song, where each starts, where GO lands, where its breakdowns hit and where it loops; matches take their length from that, so the avalanche arrives on the breakdown. An empty list uses the built-in band); `game.js` is controllers, menus and scoreboard. Menus ask one thing per
  screen, with pictures. The four slopes are in `SLOPES` (`sim.js`: bends, sides, obstacles, the giant jump) and `LOOK` and `scenery` (`view.js`: caves, houses, canyon).
  `cup.js` runs tournaments (heats, points, final; an unfinished one is kept in `smash-summit.cup`), and `SC.fight` in `game.js` is the best fighter show (computers can win it, with a quieter version). `SC.how` draws the labelled controller or keys, `coach` shows each player their next button during a match, and `navBar` is the Back and Menu buttons. Steering wheels are ignored so they don't take a player's spot. Saved as `smash-summit.v1`. Bump `?v=` in its page when files change.
  `node games/smash-summit/pack.js "Smash Summit.html"` makes the one-file version that runs without Wi-Fi. The font is Lilita One (SIL Open Font License).
- **Counterweight** (`games/counterweight.html`, code in `games/counterweight/`) is a siege game in plain JavaScript with
  three.js and Rapier 2D (Apache 2.0). Physics, engines and ammo numbers are in `sim.js`, the 30 castles and their star targets
  (`PAR`) in `castles.js`, models in `engines.js` and `field.js`, sounds in `sound.js`, the rest in `game.js` (difficulty is in
  `LEVELS`, history cards in `NOTES` and `LORE`). Saved as `counterweight.v1`. Called shots are sent to the parent area.
  The master copy is the Claude artifact "Counterweight". When its files change, bump `?v=` in its page and in every import (keep them all the same).
- **Inkwood** (`games/inkwood.html`, code in `games/inkwood/`) is a drawing game for a pen tablet (XP-Pen Deco 01), mouse or finger,
  in plain JavaScript on one 1280 x 800 canvas. `ink.js` is the pen, brushes, paint bucket, battle-mark reader (`readMark`), sound and saving;
  `hero.js` turns drawings into moving characters (`BONES`, `ANIM`) and reads weapon and sidekick shapes; `moon.js` is Moonbridge
  (levels in `LEVELS`); `firefly.js` is the Grade 1 side (letter strokes in `LET`, checking in `judge`); `studio.js` is the manga studio,
  trick scrolls and sketchbook; `main.js` the menus. Progress is saved in `inkwood.v1`, drawings in the IndexedDB `inkwood-art`.
  Difficulty lives in `moon.js`: `CARRY` (glide time), `RIDE` (whirlwind lift), the holes in `ground`, and each boss's `hp` and `bossStep`.
  Finished butterflies are shared between players in `ca.inkwood.guests`. Bump `?v=` in its page when files change.
- **Black Land** (`games/black-land.html`) is an Egyptian city builder in one file, drawn on a canvas with no libraries.
  Buildings, goods and houses are in the tables at the top of the script (`GOODS`, `T`, `LV`, `NEED1`, `NEED2`). Each city is one
  entry in `CITIES`: its river, ground, trade partners, raids, guide goals and win list, and they unlock in the order listed.
  `no` leaves buildings out of a city. Trade partners are in `PT`.
  Each city is saved under its own `key` (`blackland-1` Reedbank, `blackland-2` Memphis, `blackland-3` to `6` the cities between); a new city's key goes in `profiles.js` too.
  `blackland-sum` is the short summary the parent area reads. `SNAP` at the end is the finished Memphis shown by the tour.
  The master copy is the Claude artifact "Black Land"; copy it here and add the profiles line.
- **Mature tab** (`index.html#mature`) is locked with a parent password and holds the violent games:
  Drop Zone (`games/drop-zone/`, Godot 4.3) and Invasion Run (`games/invasion-run/`, Godot 4.4.1).
  Both are Godot "Web" exports with threads off, gzipped into `.bin` files the page unpacks.
  Whiteout Station (`games/whiteout-station.html`, code in `games/whiteout-station/`) is plain JavaScript with
  three.js: gun numbers and models are in `guns.js`, gun sounds in `takes.js` (real recordings packed in `takes.mp3`, from the Free Firearm Sound Library, CC0), all other sounds in `sound.js`, precomputed lamp light and the three quality steps in `light.js`, sky, screen effects and automatic quality in `gfx.js`, the sculpted Rimed, the second player's body and gun surfaces in `models.js`, the Rimed's voices, limbs, deaths and the Glazier and Douser in `rimed.js` (voices packed in `voices.mp3`), the pick-one-of-three rations in `perks.js`, the 45 medals and the end screen's closest goals in `medals.js` (a Locker item with a cost like `m:legs` is unlocked by that medal), the Locker and gun charms in `locker.js`, the rest in `game.js`
  (floor plans in metres are in `station.js`, XP and cosmetic skins in `locker.js`, the chainsaw, torch and their quests in `heavy.js`, menus in `menus.js`, fullscreen, mouse capture and everything Esc does in `screen.js`; the finale (`FN.st` runs board, ride, crash, fight, down; `BOSS` holds its numbers) in `finale.js`, and Overtime laps, twists and gun parts in `overtime.js`; `CRASH` in `station.js` says where each station's hole, ramps and walkable roofs go, and the roofs are a second sheet of the walking grid. Add `?boss=chopper`, `?boss=ground` or `?boss=overtime` to the page's address to practise that part, with nothing saved; radio gamble odds and prizes are `BUST` and `PRIZES`). Bump the
  `?v=` numbers in its page when those files change.
  Cold Front (`games/cold-front.html`, code in `games/cold-front/`) is a big-team shooter in plain JavaScript with its own
  build of three.js (r169). It loads `guns.js` and `sound.js` from Whiteout Station, so a change to a gun there shows up here too
  (then test both games). `arms.js` rebalances those guns (`WAR`) and adds the sniper rifles and scopes; `world.js` is the building kit,
  collision and walking map; `maps.js` the first four maps, `grounds.js` Foundry Nine and The Salient with their light, sky and big moments (the trenches are a grid of 3 m squares, `trPlan`); `troops.js` the soldiers and how they think (`SKILL`, and `nerves` for how close fighting rattles them);
  How it looks: `paint.js` works out every surface point by point (colour, relief, roughness, height) and holds the shared weather
  shader (snow, wet, dust, only where the sky reaches); `green.js` is trees and grass; `sky.js` the sky, haze and per-map light;
  `post.js` draws to an HDR film, then adds contact shade, glow, tone and grading (low settings skip the shade). Soldiers and their
  guns have a light copy past a few metres (`thin1` in `troops.js`). Triangles per frame should stay near 0.8 million for one player and
  1.3 million for two (`drawTroops` skips soldiers a view can't see; two players take turns having shadows redrawn; `pace` in `ui.js` steps quality down).
  Fullscreen is `goFull` in `ui.js`; it also claims the game's keys so Esc pauses and Ctrl+W doesn't close the tab.
  Big moments: `moments.js` (bell tower, avalanche, gun truck, tank, what posts pay) and `rides.js` (vehicles). Anything built with
  `W.tag = 'x'` disappears in a map's second shape and `'+x'` appears in it; both sets of routes are worked out at load (`plan`, `flip`,
  `turnTo` in `world.js`).
  Its gun, bolt, reload and spent-case sounds are recordings: `games/cold-front/sounds.mp3` is one long strip, cut up by `CLIPS` in `recs.js`,
  made from The Free Firearm Sound Library (Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney; CC0). `foley.js` and `audio.js` are the coded fallback;
  `armory.js` ranks, unlocks, gun parts and finishes (`OPEN`, `PARTS`, `FIN`, `DARE`); `killcam.js` the replay; `radio.js` voices and music, from `voices.mp3` and `music.mp3`
  (computer voices made with Kokoro, Apache 2.0; music written for the game and played on the MS Basic sound bank, MIT);
  `minds.js` what each soldier is like (`LEAN`, `TEMPER`), squads and smoke, for every mode but Reinforcements;
  `vendetta.js` badges and the Vendetta rule (`VEN` holds its numbers); soldiers are hit on the joints they are drawn with (`seg` in `troops.js`);
  `arms2.js` ten more guns and `FAM`, the gun families; `orders.js` perks (`PERKS`: one list for main guns, one for sidearms, earned per gun, one fitted at a time), assists (`ASSIST`, `helped`), what a shotgun does to whoever it hits or just misses (`touched`, `rattle`), stars, standing orders, the guns
  headquarters asks for, and rockets; `menu.js` every menu, the armory screen, the deploy cards and controller navigation (`maps.jpg` holds the map pictures, three to a row);
  `beach.js` Normandy, the machine guns on mounts (`gunMount`, any map can have them) and the run in; `breaker.js` the Breaker rifle and breakable walls (`breach` cuts a hole, `heal` mends everything for the next battle);
  solid shapes can be `air` (stops people only), `shot` (stops rounds only) or `rd` (round, for rounds): see `solid` and `bar` in `world.js`; rounds that touch a lumpy one are then checked against the drawn triangles (`roundHit`); `debris` in `fx.js` is what flies off a hit;
  `sword.mp3` the blade drawn at the start of a battle and at each border push (`Snd.sword` in `recs.js`; built from the public-domain RPG Sound Pack by artisticdude);
  `sounds3.mp3` the heavy rifles (shots, bolts and the big case; `CLIPS3`), and in `breaker.js` `POWER` is how hard each one throws a man, `PEP` the same for machine guns, `bite` and `CHEW` how fast each opens a wall;
  `sounds2.mp3` the new guns' recordings, from the same library, cut up by `CLIPS2`;
  `front.js` the Reinforcements mode (`WAVE` holds its timings; pillboxes and lines come from `works` in `maps.js`); `foley.js` the bolts, magazines and brass; `audio.js`, `fx.js`,
  `game.js` (rules and players) and `ui.js` (screens and loop) are the rest. Saved as `cold-front.v1`. Bump `?v=` when files change.
  Gunsmith Frontier (`games/gunsmith-frontier.html`, sounds and three.js r128 in `games/gunsmith-frontier/`) is one page of plain
  JavaScript. The master copy is the Claude artifact "Gunsmith Frontier"; copying it here adds the Mature lock, the profiles line,
  the "Back to the arcade" links and the `gunsmith-frontier/` paths. Saved as `gunsmith-frontier-1`; New world and Load it keep the
  last world as `gunsmith-frontier-old`. Settings can copy a world out as a code and load it in another copy.
  Gun recordings are from the Free Firearm Sound Library (CC0).
  Wyrmwall (`games/wyrmwall.html`, code in `games/wyrmwall/`) is a first-person castle defence game in plain JavaScript with
  three.js r169. `data.js` holds every number you'd tune (weapons, shop, dragons, waves, skies, deeds); `world.js` the sky, land, castle,
  walls that break stone by stone (`Wall`), film effects (`Post`) and the Fast graphics switch (`setLook`); `models.js` fire, people, weapons and
  dragons (`extras` is what sets each kind apart); `hits.js` tests shots against the dragon as drawn, and stops shots at your own castle; `beasts.js`
  how enemies behave (`roof` keeps dragons out of the stonework); `game.js` the player, crew, waves and saving; `ui.js` screens and input; `sound.js`
  plays `audio/` (`clips.js` says where each sound sits in `sfx.mp3`). The music was written for the game and played on the MS Basic sound bank (MIT);
  the cannon is built from Free Firearm Sound Library recordings (CC0). Saved as `wyrmwall.v1`. The master copy is the Claude artifact "Wyrmwall";
  copying it here adds the Mature lock, the profiles line, `window.WW` and the `wyrmwall/` paths. Bump `?v=` in its page when files change.
  Their pages send anyone who hasn't unlocked the tab back to it. The unlock lasts until the browser closes.

## Players

Each player's saves are kept apart automatically. `profiles.js` adds the player's id to every
localStorage key and IndexedDB name a game uses, so games need no special save code.
It also counts active play time and records answers.

## Adding a game

1. Drop its HTML file in `games/`.
2. Put this as the first line inside its `<head>` (use the file name without `.html`):
   `<script src="../profiles.js" data-game="my-game"></script>`
3. Add an entry to the `games` list in `index.html`.
   Add its picture as `covers/my-game.jpg`: square, 512 px, one big hero, no words (JPEG, so old tablets can show it).
4. Add it to `GAMES` in `profiles.js` (title, learn/fun, subject, its save keys, and
   `computer: true` if it has no touch controls, so tablets are told why it won't play).
5. Add it to `PLAY` in `index.html`: what it runs on and how many can play (shown on its card).
5. Optional, for the parent area's accuracy stats: where the game marks an answer right or
   wrong, call `window.CA&&CA.answer('Skill name', true_or_false, 'the question')`.
   Count only the first try at each question.
6. Optional: add a progress reader to `ADAPT` in `parent.html` to show stars, levels and so on.

To remove a game: delete its file and its entries.
