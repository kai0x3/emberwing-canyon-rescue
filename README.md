# Emberwing — Canyon Rescue Patrol

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/kai0x3/emberwing-canyon-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/kai0x3/emberwing-canyon-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

Entry for the make.fun bounty [Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200).

## The game

**Emberwing** puts you in the EW-07 rescue plane over the Ember Valley at
dawn: a voxel-space landscape of sea and beach, patchwork fields, a winding
river, a red-rock canyon, snow peaks, a harbour town, wind turbines and a
striped lighthouse — all drawn in code, no assets, no libraries, no network.

Three sorties, three different kinds of flying:

1. **Dawn Ring Run** — thread 8 glowing rescue rings from the shoreline
   into the canyon; dead-centre passes score most, time saved is bonus.
2. **Rescue Drop** — drop parachute supply crates to a stranded boat and a
   canyon camp. Wind drifts the crates, so low-and-slow upwind drops land
   closest; you carry 5 crates for 3 deliveries.
3. **Lighthouse Landing** — come home past the lighthouse gate and land on
   Runway 27: gear down, flaps set, gentle descent, or the hull pays.

Plus **Free Flight** over the whole valley. Throttle, bank and energy are
simulated honestly: climbs bleed speed, hard banks tighten the turn and add
drag, flaps lower the stall, boost burns fuel fast, and fuel/hull turn every
sortie into decisions. Stall, terrain and low-fuel warnings, a compass tape,
radar, objective pointer and big ALT / SPD / HDG / VSI readouts keep the
pilot oriented; press **C** for the lit-instrument cockpit with its own
gauges, warning lamps and yoke. Engine and wind sound is synthesized with
WebAudio and follows the throttle.

## Controls

| Input | Action |
|---|---|
| Mouse / ↑ ↓ | pitch |
| Mouse / ← → or A D | bank & turn |
| W / S | throttle |
| Shift | boost (burns fuel) |
| F / G | flaps / landing gear |
| Space / Click | drop rescue crate |
| C | chase / cockpit camera |
| P / M / H / R | pause / mute / handbook / restart |

## Run it

Open `game/index.html` in a desktop browser, or `node serve.ts` and visit
http://localhost:8080. The hand-in program is `main.ts` (Node 22): it copies
`game/` and `screenshots/` to the output and writes `dossier.json` with the
kit's `buildDossier` from `vendor/makefun-game.ts`.

## Source layout

- `game/src/terrain.js` — the Ember Valley heightfield and scenery
- `game/src/render.js` — voxel terrain, sky, runway, rings, drop targets
- `game/src/aircraft.js` — the EW-07 chase model and lit cockpit
- `game/src/flight.js` — flight model, stall, fuel, damage, crates
- `game/src/missions.js` — the three sorties and free flight
- `game/src/hud.js` — compass, mission card, radar, instruments, screens
- `game/src/audio.js`, `game/src/input.js`, `game/src/main.js` — sound, controls, game loop

MIT licensed; original idea, art, names and sounds.
