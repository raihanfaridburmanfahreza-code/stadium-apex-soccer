# STADIUM APEX · 2.5D Broadcast 7v7 Football (V2)

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/raihanfaridburmanfahreza-code/stadium-apex-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/raihanfaridburmanfahreza-code/stadium-apex-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original, 100% offline **2.5D floodlit broadcast 7v7 soccer game** built with pure HTML5 Canvas 2D pinhole perspective projection, 20 single-responsibility ES modules, and procedural Web Audio API sound effects (zero external assets, zero CDN dependencies, zero network requests). Built for make.fun's [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600) bounty.

## What's New in V2
- **True 2.5D Broadcast Stadium Perspective (`game/src/projection.js`, `game/src/pitchRenderer.js`)**: Exact pinhole camera projection & inverse mouse unprojection, foreshortened mowed emerald turf stripes, curved steel roof truss, glowing roof Jumbotron scoreboard, towering corner floodlight pylons with volumetric shafts & lens flares, 4-sided animated LED perimeter ribbons, and upright 3D box goals with deformable back/roof/side spring nets.
- **Full-Body Upright Articulated 7v7 Athletes (`game/src/entityRenderer.js`)**: Tapered athletic jerseys with 6 distinct two-tone club patterns, unobstructed chest/back numbers, varied hairstyles, swinging arms/legs/socks/cleats, airborne diving goalkeepers with white gloves, low horizontal slide tackles, long floodlight shadows, and high-visibility green/amber/red stamina bars.
- **Live Expected Goals (`game/src/xgModel.js`)**: Real geometric xG model per shot (distance, visible goal angle, blocking defenders, keeper offset, power sweet-spot & Magnus curl), shown live on the scorebug, goal lower-third, and Full-Time summary with xG-scaled two-way Shot Map circles.
- **72-Line Live TV Commentary Ticker (`game/src/commentary.js`)**: Dynamic context-aware commentary across kickoffs, passing triangles, lofted through-balls, curved power shots, keeper saves, woodwork hits, tackles, goals, set pieces, penalties, and full-time desk wrap-up.
- **Interactive Penalty Shootout (`game/src/penaltyShootout.js`)**: Best-of-5 + sudden-death shootout mode (standalone tab, Full-Time rematch option, and automatic Apex Cup tie-breaker) featuring both aiming/charging kicks and goalkeeper dive saves.
- **Stadium-Wide 4-Stand Goal Eruption (`game/src/crowd.js`, `game/src/particles.js`)**: Confetti cannons, warm corner pyro flares, 72 photographer camera flash starbursts, jumping spectators, waving scarves & club flags across North, West, East, and Near South foreground stands.
- **8 Original Clubs (56 Named Athletes) & 3 Atmospheres (`game/src/config.js`)**: `Night Lights`, `Golden Dusk`, and `Storm Night` (with wet pitch sheen & live diagonal rain).

## Controls
- `WASD` / `Arrow Keys`: Move athlete, aim passes/penalties & steer curl
- `SHIFT`: Sprint (drains visible green/amber/red stamina bar)
- `SPACE` / `Right Click`: Ground pass (with passing-triangle target lock) or slide tackle / keeper dive
- `E`: Lofted through-ball + give-and-go forward sprint
- `Hold Left Click` / `Hold J` (or `F`): Charge rising 3D power shot; drag or steer perpendicular for Magnus curl
- `C`: Secondary teammate high press
- `Q` / `Tab`: Switch active defender
- `1` / `2` / `3`: Team mentality (`DEF` / `BAL` / `PRS`)
- `V`: Toggle camera (`FULL` broadcast / `TV` dynamic) · `M`: Audio · `ESC`: Pause

## Run it

```sh
node serve.ts --port 8080
```

Package `game/`, `screenshots/`, and deterministic `dossier.json`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
