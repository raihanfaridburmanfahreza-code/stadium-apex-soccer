# STADIUM APEX · Broadcast 6v6 Football

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/raihanfaridburmanfahreza-code/stadium-apex-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/raihanfaridburmanfahreza-code/stadium-apex-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original, 100% offline floodlit 2.5D broadcast 6v6 soccer game built with pure HTML5 Canvas 2D, modular ES modules, and procedural Web Audio API sound effects (zero external assets, zero CDN dependencies, zero network requests). Built for make.fun's [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600) bounty.

## Highlights
- **True 3D Ball Physics & Magnus Curl (`game/src/ballPhysics.js`)**: Elevation (`z`), gravity, turf restitution, rotating pentagon sphere panels, crossbar/post ricochets, and perpendicular swerve on charged power shots.
- **Spring-Mass Goal Net Physics (`game/src/netPhysics.js`)**: Deformable 2D spring grids for both left and right angled 3D-perspective goals that ripple and flash golden on goal impact.
- **Tactical 6v6 AI & Living Broadcast Stadium (`game/src/tacticsAi.js`, `game/src/crowd.js`, `game/src/pitchRenderer.js`)**: 4 original clubs (`SOLARIS FC`, `FJORD UNITED`, `VERDANT ATH`, `OBSIDIAN CITY`), 4 formations (`2-2-1 Diamond`, `1-3-1 Control`, `2-1-2 Blitz`, `3-1-1 Counter`), 3 match modes (`90s Arcade`, `3:00 Pro`, 3-round `Apex Cup` with Golden Goal), 3 AI difficulties, diving goalkeepers, secondary team press, and a 4-stand animated crowd that jumps and waves scarves/flags when a goal crosses the line.
- **Complete Broadcast Match Flow (`game/src/matchState.js`, `game/src/uiController.js`)**: Pre-match club/formation setup, Kickoff, Throw-ins, Corners, Goal Kicks, Goal Celebration lower-third with shot replay trajectory arc, Half-Time side swap & stats, and Full-Time match summary with possession/shot/pass/stamina telemetry and shot-map canvas.
- **100% Procedural Web Audio (`game/src/audio.js`)**: Pea-whistle trills, power-scaled leather kicks, air-whip whoosh, grass slide hiss, metallic post clangs, net swish, and reactive crowd roar.

## Controls
- `WASD` / `Arrow Keys`: Move active player & steer shot aim/curl
- `SHIFT`: Sprint (drains individual stamina bar)
- `SPACE` / `Right Click`: Ground pass (with target lock) or slide/poke tackle
- `E`: Lofted through-ball + give-and-go forward run
- `Hold Left Click` / `Hold J` (or `F`): Charge rising power shot; drag or steer perpendicular to apply Magnus curl
- `C`: Secondary teammate tactical press
- `Q` / `Tab`: Switch active defender
- `1` / `2` / `3`: Team mentality (`DEF` / `BAL` / `PRS`)
- `V`: Toggle camera (`FULL` broadcast / `TV CAM` dynamic)
- `M`: Toggle procedural audio · `ESC`: Pause menu

## Run it

Play locally in desktop Chrome (Node 22.18+):

```sh
node serve.ts --port 8080
```

Package `game/`, `screenshots/`, and deterministic `dossier.json`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
