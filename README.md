[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sun-justin/astral-prospector/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sun-justin/astral-prospector/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Entry for [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) on make.fun. Referral code: 1z18vzyj — https://make.fun/r/1z18vzyj

# Astral Prospector — Survey of the Kestrel Reach

A complete, original 2D space exploration game for the make.fun bounty
[best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
It runs offline in a desktop browser from static files — no build step, no network.

## The game

You are the survey pilot of the Kestrel Reach, a star system nobody has charted.
Seven worlds wait out there, each hiding resources the home base will pay good
credits for: Helium-3, Titanium, Xenocrystals and Water ice. Scan a world to learn
what it holds, dock to harvest it, and catalogue all seven before the 8-minute
mission clock runs out. Thrust burns fuel, and fuel only comes back at Meridian
Anchorage — fly too far, too fast, and you will drift home on empty tanks.

Beyond the seven worlds there is more to find: the Shatter Belt, the derelict
station *Kestrel's Rest*, and the anomaly the old charts only call *The Whisper*.

## How to play

Serve the game and open it in a desktop browser:

```
node serve.ts
```

then open http://localhost:8080.

| Key / mouse | Action |
| --- | --- |
| W or ↑ | Thrust (burns fuel) |
| A / D or ← / → | Steer |
| Space or left-click | Scan the nearest site in range (costs energy) |
| E | Dock with a nearby world, station or the home base (harvest / refuel) |
| Right-click | Drop a nav beacon |
| R (on the end screen) | Fly again |

The HUD always shows your credits and cargo, fuel and energy gauges, the mission
clock, how many worlds are catalogued, a discovery log of everything you found,
and a live system map.

## Screenshots

Deterministic scenes, staged by the game's own autopilot from a fresh world:

```
?shot=start&seed=1   title screen, full system map and mission brief
?shot=play&seed=1    mid-flight, thrusting toward a world
?shot=scan&seed=1    a scan ringing a world, log full of discoveries
?shot=end&seed=1     the mission-complete summary
```

## Layout

```
game/
  index.html        the page: one canvas, one module script
  src/
    config.js       tuning numbers, palette, world layout
    random.js       seeded random generator
    world.js        the survey simulation (ship, sites, scan, dock, log)
    input.js        keyboard and mouse state
    render.js       everything drawn: sky, worlds, ship, HUD, screens
    shots.js        deterministic screenshot scenes and the autopilot
    main.js         boot, fixed-step loop, shot mode
main.ts             hands the entry in (copies game/ + screenshots/, writes dossier.json)
serve.ts            local static server for play-testing
shots.json          the four screenshot scenes and their queries
```

All art is drawn in canvas at run time; there are no external assets. The game is
an original work — its names, places and fiction are its own.
