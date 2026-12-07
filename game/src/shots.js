// Reproducible real-simulation showcase frames triggered by ?shot=<id> query parameters.
// Runs genuine match engine steps, kicks, net-spring physics, crowd waves, and DOM overlays.
// Any user keypress or click seamlessly hands control back to live interactive play.

import { PHYSICS, WORLD } from './config.js';
import { triggerCrowdExcitement } from './crowd.js';
import { pushCallout } from './hudRenderer.js';
import { spawnSlideSkid, spawnTurfKickBurst } from './particles.js';
import { kickPowerShot, startSlideTackle, triggerKeeperDive } from './playerPhysics.js';

export function applyShowcaseQuery(api) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return false;

  const { match, ball, particles, callouts, crowd, rng, input } = api;

  api.startNewMatch(false);
  match.phase = 'playing';
  match.phaseTimer = 0;

  if (shot === 'broadcast') {
    // Rich open-pitch attacking build-up: BOTH goals visible, 6v6 tactical passing lanes, live clock & score
    match.half = 1;
    match.elapsedInHalf = 31;
    match.totalElapsed = 31;
    match.score.home = 1;
    match.score.away = 0;
    match.mentalityId = 'balanced';
    match.cameraMode = 'full';

    const players = api.getPlayers();
    const homeCoords = [
      [172, 400, 0, 96],
      [346, 252, 0.14, 88],
      [368, 544, -0.14, 85],
      [742, 530, -0.28, 76],
      [808, 254, 0.24, 72],
      [608, 402, -0.42, 81],
    ];
    const awayCoords = [
      [1112, 400, Math.PI, 97],
      [948, 282, Math.PI - 0.18, 86],
      [924, 502, Math.PI + 0.22, 84],
      [764, 344, Math.PI + 0.35, 78],
      [698, 488, Math.PI - 0.35, 75],
      [482, 386, 0.08, 82],
    ];
    homeCoords.forEach(([x, y, f, st], i) => {
      const p = players[i];
      p.x = x; p.y = y; p.facing = f; p.stamina = st; p.vx = 135; p.vy = (i === 5 ? -26 : i % 2 ? 20 : -20); p.stridePhase = i * 1.1;
    });
    awayCoords.forEach(([x, y, f, st], i) => {
      const p = players[6 + i];
      p.x = x; p.y = y; p.facing = f; p.stamina = st; p.vx = -100; p.vy = (i % 2 ? -18 : 18); p.stridePhase = i * 1.3;
    });

    const carrier = players[5];
    api.setControlled(carrier);
    ball.owner = carrier;
    ball.x = carrier.x + Math.cos(carrier.facing) * 25;
    ball.y = carrier.y + Math.sin(carrier.facing) * 25;
    ball.lastTouchTeam = 'home';
    ball.lastTouchPlayer = carrier;

    // Show authentic forward attacking passing triangle toward overlapping winger #11 K. DUARTE
    api.setPassTarget(players[4]);
    match.stats.possessionSec = { home: 18, away: 13 };
    match.stats.passesAttempted = { home: 9, away: 6 };
    match.stats.passesCompleted = { home: 8, away: 4 };
    match.stats.shots = { home: 4, away: 2 };
    match.stats.shotsOnTarget = { home: 2, away: 1 };
    match.recordStaminaSample(players);
    triggerCrowdExcitement(crowd, 0.45);
    api.setPill('LIVE · 1ST HALF', '#22c55e');
    api.stepVisuals(8);
    return true;
  }

  if (shot === 'powershot') {
    // Dynamic rising Magnus curved power shot mid-flight with diving goalkeeper & sliding defender!
    match.half = 2;
    match.elapsedInHalf = 28;
    match.totalElapsed = 73;
    match.score.home = 1;
    match.score.away = 1;
    match.mentalityId = 'press';
    match.cameraMode = 'full';

    const players = api.getPlayers();
    const homeCoords = [
      [188, 400, 0, 94],
      [440, 260, 0.1, 78],
      [470, 540, -0.1, 75],
      [740, 232, 0.35, 68],
      [768, 526, -0.3, 66],
      [818, 442, -0.34, 62],
    ];
    const awayCoords = [
      [1116, 422, Math.PI, 92],
      [964, 304, Math.PI + 0.25, 72],
      [924, 466, Math.PI - 0.4, 69],
      [848, 344, Math.PI + 0.5, 64],
      [742, 412, 0.15, 61],
      [580, 382, 0.05, 74],
    ];
    homeCoords.forEach(([x, y, f, st], i) => {
      const p = players[i];
      p.x = x; p.y = y; p.facing = f; p.stamina = st; p.vx = 95; p.vy = -12; p.stridePhase = i * 0.9;
    });
    awayCoords.forEach(([x, y, f, st], i) => {
      const p = players[6 + i];
      p.x = x; p.y = y; p.facing = f; p.stamina = st; p.vx = -65; p.vy = 10; p.stridePhase = i * 1.2;
    });

    const striker = players[5];
    api.setControlled(striker);
    ball.owner = striker;

    // Trigger genuine defender slide tackle with grass spray & skid streak
    const slider = players[8];
    startSlideTackle(slider, striker.x - slider.x, striker.y - slider.y);
    for (let s = 0; s < 5; s++) {
      spawnSlideSkid(particles, slider.x + s * 8, slider.y + s * 2, -0.92, -0.35, rng);
    }

    // Strike a REAL curved rising sweet-spot shot through the physics engine!
    const res = kickPowerShot(striker, ball, WORLD.pitchRight - striker.x, (WORLD.centerY - 46) - striker.y, 0.84, -0.92, rng, match);
    spawnTurfKickBurst(particles, res.x, res.y, res.angle, 1.0, rng);
    pushCallout(callouts, `${res.kmh} KM/H CURL!`, striker.x - 10, striker.y - 34, '#ffd15c', 1.4);

    // Step 15 real 60Hz frames so ball rises cleanly (z ~ 34), curves via Magnus force, and keeper dives mid-air!
    const keeper = players[6];
    for (let f = 0; f < 15; f++) {
      if (f === 6) triggerKeeperDive(keeper, WORLD.centerY - 50, -1);
      api.stepPhysicsRaw(PHYSICS.fixedDt);
    }

    // Reflect shot gauge state right after release for telemetry clarity
    input.state.shotCharging = true;
    input.state.shotCharge = 0.84;
    input.state.shotCurl = -0.78;
    triggerCrowdExcitement(crowd, 0.92);
    api.setPill('POWER SHOT · HIGH PRESS', '#ef4444');
    return true;
  }

  if (shot === 'goal') {
    // Authentic GOAL! celebration: ball buried inside deformed golden spring-mass net, replay curve, confetti, roaring crowd!
    match.half = 2;
    match.elapsedInHalf = 34;
    match.totalElapsed = 79;
    match.score.home = 1;
    match.score.away = 1;
    match.mentalityId = 'press';
    match.cameraMode = 'full';

    const players = api.getPlayers();
    const homeCoords = [
      [212, 400, 0, 92],
      [512, 268, 0.1, 76],
      [538, 532, -0.1, 72],
      [790, 262, 0.32, 65],
      [818, 504, -0.35, 64],
      [878, 434, -0.18, 58],
    ];
    const awayCoords = [
      [1112, 438, Math.PI, 88],
      [982, 294, Math.PI, 70],
      [958, 504, Math.PI, 68],
      [814, 336, Math.PI, 62],
      [748, 448, Math.PI, 60],
      [602, 392, Math.PI, 73],
    ];
    homeCoords.forEach(([x, y, f, st], i) => {
      const p = players[i];
      p.x = x; p.y = y; p.facing = f; p.stamina = st;
    });
    awayCoords.forEach(([x, y, f, st], i) => {
      const p = players[6 + i];
      p.x = x; p.y = y; p.facing = f; p.stamina = st;
    });

    const striker = players[5];
    api.setControlled(striker);
    ball.owner = striker;

    // Launch real blistering curling strike right into the top-right corner of the spring-mass net!
    const res = kickPowerShot(striker, ball, WORLD.pitchRight - striker.x + 20, (WORLD.centerY + 44) - striker.y, 0.76, -0.82, rng, match);
    spawnTurfKickBurst(particles, res.x, res.y, res.angle, 1.0, rng);

    const keeper = players[6];
    // Keeper wrong-footed diving toward the near post as the Magnus curl bends into the top corner!
    triggerKeeperDive(keeper, WORLD.centerY + 72, -1);

    // Step real physics until ball crosses the goal line and slams into the back spring mesh!
    let postGoalFrames = 0;
    for (let f = 0; f < 90; f++) {
      api.stepFixed(PHYSICS.fixedDt);
      if (match.phase === 'goal') {
        postGoalFrames++;
        if (postGoalFrames >= 13) break;
      }
    }
    return true;
  }

  if (shot === 'fulltime') {
    // Realistic complete 90s broadcast Cup Semi-Final victory (SOL 3 - 1 FJD) with rich telemetry & shot map!
    match.modeId = 'cup';
    match.prepareCupBracket();
    match.cupRound = 1; // Semi-Final -> shows NEXT CUP ROUND button too!
    match.awayClubId = 'fjord';
    match.resetStats();
    api.rebuildRosters();
    const players = api.getPlayers();

    match.half = 2;
    match.elapsedInHalf = 45;
    match.totalElapsed = 90;
    match.stats.possessionSec = { home: 52.4, away: 37.6 };
    match.stats.passesAttempted = { home: 34, away: 26 };
    match.stats.passesCompleted = { home: 29, away: 19 };
    match.stats.tacklesWon = { home: 9, away: 5 };
    match.stats.saves = { home: 4, away: 5 };
    match.stats.staminaSum = { home: 74, away: 68 };
    match.stats.staminaSamples = 1;

    // Realistic shot map shots across both halves
    const homeShots = [
      [0.74, 0.34, 'save', 88, players[3], 14],
      [0.82, 0.44, 'goal', 102, players[5], 22],
      [0.69, 0.62, 'miss', 81, players[4], 36],
      [0.86, 0.56, 'save', 95, players[5], 49],
      [0.78, 0.29, 'save', 91, players[3], 61],
      [0.84, 0.39, 'goal', 112, players[5], 68],
      [0.76, 0.66, 'save', 86, players[4], 77],
      [0.88, 0.48, 'goal', 106, players[4], 84],
      [0.72, 0.47, 'save', 79, players[3], 88],
    ];
    const awayShots = [
      [0.24, 0.58, 'save', 84, players[11], 19],
      [0.19, 0.42, 'goal', 94, players[11], 41],
      [0.28, 0.33, 'miss', 77, players[10], 54],
      [0.22, 0.64, 'save', 89, players[11], 71],
      [0.31, 0.49, 'save', 82, players[9], 79],
      [0.20, 0.38, 'save', 92, players[11], 86],
    ];
    for (const [nx, ny, outcome, kmh, pl, min] of homeShots) {
      match.shotLog.push({ team: 'home', nx, ny, outcome, kmh, scorer: pl.name, minute: min });
      match.stats.shots.home += 1;
      if (outcome !== 'miss') match.stats.shotsOnTarget.home += 1;
      if (kmh > match.stats.topShotKmh) match.stats.topShotKmh = kmh;
    }
    for (const [nx, ny, outcome, kmh, pl, min] of awayShots) {
      match.shotLog.push({ team: 'away', nx, ny, outcome, kmh, scorer: pl.name, minute: min });
      match.stats.shots.away += 1;
      if (outcome !== 'miss') match.stats.shotsOnTarget.away += 1;
      if (kmh > match.stats.topShotKmh) match.stats.topShotKmh = kmh;
    }

    match.score = { home: 3, away: 1 };
    players[5].goals = 2;
    players[4].goals = 1;
    players[11].goals = 1;
    players[0].saves = 4;
    match.goalLog = [
      { team: 'home', clubName: 'SOLARIS FC', clubCode: 'SOL', clubColor: '#d92d3a', num: 9, scorerName: 'M. VELA', minute: 22, speedKmh: 102, scoreline: '1 - 0' },
      { team: 'away', clubName: 'FJORD UNITED', clubCode: 'FJD', clubColor: '#1d4ed8', num: 10, scorerName: 'H. SOLBERG', minute: 41, speedKmh: 94, scoreline: '1 - 1' },
      { team: 'home', clubName: 'SOLARIS FC', clubCode: 'SOL', clubColor: '#d92d3a', num: 9, scorerName: 'M. VELA', minute: 68, speedKmh: 112, scoreline: '2 - 1' },
      { team: 'home', clubName: 'SOLARIS FC', clubCode: 'SOL', clubColor: '#d92d3a', num: 11, scorerName: 'K. DUARTE', minute: 84, speedKmh: 106, scoreline: '3 - 1' },
    ];

    api.finishMatch();
    return true;
  }

  return false;
}
