// Reproducible real-simulation showcase frames triggered by ?shot=<id> query parameters.
// Runs genuine 2.5D 7v7 physics, xG model, spring-mass goal nets, 4-stand crowd eruption & commentary ticker.

import { PHYSICS, WORLD } from './config.js';
import { triggerCrowdExcitement } from './crowd.js';
import { pushCallout } from './hudRenderer.js';
import { spawnStrikeShockRing, spawnTurfKickBurst } from './particles.js';
import { kickPowerShot, startSlideTackle, triggerKeeperDive } from './playerPhysics.js';

export function applyShowcaseQuery(api) {
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (!shot) return false;

  const { match, ball, particles, callouts, crowd, commentary, rng, input } = api;
  api.startNewMatch(false);
  match.phase = 'playing';
  match.phaseTimer = 0;

  // 1. COVER: Electric rising 3D curved power shot mid-flight, airborne diving GK, sliding defender, visible amber/red stamina bars!
  if (shot === 'powershot') {
    match.half = 2; match.elapsedInHalf = 28; match.totalElapsed = 73;
    match.score = { home: 1, away: 1 };
    match.stats.xg = { home: 1.02, away: 0.86 };
    match.mentalityId = 'press';
    match.cameraMode = 'full';

    const players = api.getPlayers(); // 7v7 (0..6 home, 7..13 away)
    const homePos = [
      [182, 400, 0, 94],
      [392, 250, 0.1, 74],
      [426, 542, -0.1, 71],
      [624, 224, 0.25, 42],   // AMBER stamina: wingback sprinted up!
      [612, 420, 0.08, 25],   // RED stamina: pressing box-to-box mid!
      [756, 558, -0.3, 47],   // AMBER stamina: overlapping winger!
      [810, 444, -0.34, 44],  // AMBER stamina: #9 M. VELA striking!
    ];
    const awayPos = [
      [1116, 418, Math.PI, 92],
      [964, 286, Math.PI + 0.2, 68],
      [918, 470, Math.PI - 0.35, 39], // AMBER: sliding defender!
      [848, 356, Math.PI + 0.4, 26],  // RED: fatigued pressing midfielder!
      [738, 410, 0.1, 46],            // AMBER
      [678, 290, Math.PI, 63],
      [518, 394, 0.05, 72],
    ];
    homePos.forEach(([x, y, f, st], i) => Object.assign(players[i], { x, y, facing: f, stamina: st, vx: 110, vy: -14, stridePhase: i * 1.1 }));
    awayPos.forEach(([x, y, f, st], i) => Object.assign(players[7 + i], { x, y, facing: f, stamina: st, vx: -85, vy: 12, stridePhase: i * 1.3 }));

    const striker = players[6];
    api.setControlled(striker);
    ball.owner = striker;

    const slider = players[9];
    startSlideTackle(slider, striker.x - slider.x, striker.y - slider.y);

    // Authentic dipping top-right Magnus curler that bends straight into the upper-right stanchion!
    const awayTeam = players.slice(7);
    const res = kickPowerShot(striker, ball, WORLD.pitchRight - striker.x + 12, (WORLD.centerY + 76) - striker.y, 0.80, -0.82, rng, match, awayTeam, 1);
    spawnTurfKickBurst(particles, res.x, res.y, res.angle, 1.0, rng);
    spawnStrikeShockRing(particles, res.x, res.y, 6, '#ffd15c');
    commentary.emit('curlShot', { player: striker.name, num: striker.num, kmh: res.kmh, xg: res.xg.toFixed(2) }, 5, 99, 'SHOT', '#ffd15c', 0);

    const keeper = players[7];
    for (let f = 0; f < 16; f++) {
      if (f === 6) triggerKeeperDive(keeper, WORLD.centerY - 48, -1);
      api.stepPhysicsRaw(PHYSICS.fixedDt);
    }

    // Keep #9 in expressive follow-through strike pose on the hero frame
    striker.kickAnim = 0.19;

    // Continuous tapered slide skid marks attached flush to the sliding defender's trailing body!
    particles.skids.length = 0;
    const sdLen = Math.hypot(slider.tackleDx, slider.tackleDy) || 1;
    const sdx = slider.tackleDx / sdLen;
    const sdy = slider.tackleDy / sdLen;
    for (let s = 0; s < 6; s++) {
      particles.skids.push({
        x: slider.x - sdx * (s * 9.5 + 3),
        y: slider.y - sdy * (s * 9.5 + 3),
        dx: sdx,
        dy: sdy,
        len: 13.5,
        alpha: 0.44 * (1 - s * 0.12),
      });
    }

    // Place broadcast telemetry pill over wide open far-right green turf (ZERO player head/boot collision!)
    // anchored by a crisp dashed gold leader tick to the soaring ball arc.
    const midTrail = particles.trail[Math.floor(particles.trail.length * 0.62)] || { x: ball.x - 42, y: ball.y + 8, z: ball.z * 0.78 };
    pushCallout(
      callouts,
      `${res.kmh} KM/H CURL · ${res.xg.toFixed(2)} xG`,
      860,
      204,
      '#ffd15c',
      1.6,
      14,
      { wx: midTrail.x, wy: midTrail.y, wz: midTrail.z },
    );

    input.state.shotCharging = true;
    input.state.shotCharge = 0.84;
    input.state.shotCurl = -0.78;
    triggerCrowdExcitement(crowd, 0.94);
    return true;
  }

  // 2. TACTICAL BROADCAST: Open 7v7 passing triangle shaping a move, both 3D goals & night floodlights!
  if (shot === 'broadcast') {
    match.half = 1; match.elapsedInHalf = 31; match.totalElapsed = 31;
    match.score = { home: 1, away: 0 };
    match.stats.xg = { home: 0.92, away: 0.41 };
    match.mentalityId = 'balanced';
    match.cameraMode = 'full';

    const players = api.getPlayers();
    const homePos = [
      [172, 400, 0, 96],
      [326, 250, 0.14, 86],
      [352, 542, -0.14, 83],
      [482, 368, 0.06, 68],
      [754, 524, -0.28, 49], // AMBER
      [818, 256, 0.22, 44],  // AMBER: overlapping winger #11
      [602, 402, -0.42, 74], // #9 M. VELA on the ball
    ];
    const awayPos = [
      [1112, 400, Math.PI, 97],
      [968, 256, Math.PI - 0.12, 82],
      [932, 518, Math.PI + 0.18, 79],
      [884, 376, Math.PI, 62],
      [744, 412, Math.PI + 0.25, 46], // AMBER: split cleanly inside the passing lane!
      [682, 504, Math.PI - 0.3, 38],  // AMBER
      [464, 424, 0.08, 77],
    ];
    homePos.forEach(([x, y, f, st], i) => Object.assign(players[i], { x, y, facing: f, stamina: st, vx: 135, vy: i === 6 ? -24 : 16, stridePhase: i * 1.1 }));
    awayPos.forEach(([x, y, f, st], i) => Object.assign(players[7 + i], { x, y, facing: f, stamina: st, vx: -102, vy: -14, stridePhase: i * 1.3 }));

    const carrier = players[6];
    api.setControlled(carrier);
    ball.owner = carrier;
    ball.x = carrier.x + Math.cos(carrier.facing) * 26;
    ball.y = carrier.y + Math.sin(carrier.facing) * 26;
    ball.lastTouchTeam = 'home';
    ball.lastTouchPlayer = carrier;
    api.setPassTarget(players[5]);
    commentary.emit('pass', { player: carrier.name, num: carrier.num, club: match.homeClub.code, away: match.awayClub.code }, 4, 99, 'LIVE', '#22c55e', 0);
    triggerCrowdExcitement(crowd, 0.44);
    api.stepVisuals(8);
    return true;
  }

  // 3. GOAL CELEBRATION: Ball inside deformed 3D spring net, golden replay arc & FULL 4-STAND stadium confetti + flashes!
  if (shot === 'goal') {
    match.half = 2; match.elapsedInHalf = 34; match.totalElapsed = 79;
    match.score = { home: 1, away: 1 };
    match.stats.xg = { home: 1.24, away: 0.86 };
    match.mentalityId = 'press';
    match.cameraMode = 'full';

    const players = api.getPlayers();
    const homePos = [
      [208, 400, 0, 92],
      [476, 266, 0.1, 74],
      [502, 530, -0.1, 70],
      [648, 378, 0.08, 46],
      [786, 260, 0.34, 42],
      [812, 512, -0.35, 39],
      [878, 434, -0.18, 34],
    ];
    const awayPos = [
      [1112, 438, Math.PI, 88],
      [982, 290, Math.PI, 68],
      [958, 508, Math.PI, 64],
      [840, 290, Math.PI, 54],
      [796, 356, Math.PI, 41],
      [742, 464, Math.PI, 36],
      [584, 396, Math.PI, 71],
    ];
    homePos.forEach(([x, y, f, st], i) => Object.assign(players[i], { x, y, facing: f, stamina: st }));
    awayPos.forEach(([x, y, f, st], i) => Object.assign(players[7 + i], { x, y, facing: f, stamina: st }));

    const striker = players[6];
    api.setControlled(striker);
    ball.owner = striker;
    const awayTeam = players.slice(7);
    const res = kickPowerShot(striker, ball, WORLD.pitchRight - striker.x + 20, (WORLD.centerY + 44) - striker.y, 0.76, -0.82, rng, match, awayTeam, 1);
    spawnTurfKickBurst(particles, res.x, res.y, res.angle, 1.0, rng);

    // Keeper reaction dive wrong-footed near-post so he sprawls defeated on turf as the net bulges!
    let postGoalFrames = 0;
    for (let f = 0; f < 95; f++) {
      if (f === 11) triggerKeeperDive(players[7], WORLD.centerY + 72, -1);
      api.stepFixed(PHYSICS.fixedDt);
      if (match.phase === 'goal') {
        postGoalFrames++;
        if (postGoalFrames >= 12) break;
      }
    }
    players[7].diveTimer = Math.max(players[7].diveTimer, 0.11);
    players[7].defeatedDive = true;
    striker.isGoalScorer = true;
    striker.facing = 0.22;
    // Short celebratory knee-slide turf streaks behind scorer #9 M. VELA
    for (let k = 0; k < 4; k++) {
      particles.skids.push({
        x: striker.x - (k * 8 + 4),
        y: striker.y - k * 1.4,
        dx: 0.98,
        dy: 0.18,
        len: 11,
        alpha: 0.42 * (1 - k * 0.16),
      });
    }
    return true;
  }

  // 4. FULL-TIME DELUXE SUMMARY: 3-1 Apex Cup Semi-Final victory with live xG, two-way xG shot map & goal log!
  if (shot === 'fulltime') {
    match.modeId = 'cup';
    match.prepareCupBracket();
    match.cupRound = 1;
    match.awayClubId = 'fjord';
    match.resetStats();
    api.rebuildRosters();
    const players = api.getPlayers();

    match.half = 2; match.elapsedInHalf = 45; match.totalElapsed = 90;
    match.stats.possessionSec = { home: 52.8, away: 37.2 };
    match.stats.passesAttempted = { home: 38, away: 27 };
    match.stats.passesCompleted = { home: 33, away: 20 };
    match.stats.tacklesWon = { home: 10, away: 6 };
    match.stats.saves = { home: 4, away: 5 };
    match.stats.staminaSum = { home: 68, away: 63 };
    match.stats.staminaSamples = 1;

    const homeShots = [
      [0.74, 0.34, 'save', 90, 0.16, players[4], 14],
      [0.83, 0.44, 'goal', 104, 0.38, players[6], 22],
      [0.69, 0.62, 'miss', 82, 0.08, players[5], 36],
      [0.86, 0.56, 'save', 96, 0.29, players[6], 49],
      [0.78, 0.28, 'save', 92, 0.14, players[4], 61],
      [0.84, 0.39, 'goal', 118, 0.28, players[6], 68],
      [0.76, 0.67, 'save', 88, 0.13, players[5], 77],
      [0.89, 0.48, 'goal', 109, 0.54, players[5], 84],
      [0.73, 0.46, 'save', 84, 0.24, players[3], 88],
    ];
    const awayShots = [
      [0.24, 0.58, 'save', 85, 0.15, players[13], 19],
      [0.18, 0.43, 'goal', 95, 0.34, players[13], 41],
      [0.29, 0.32, 'miss', 76, 0.07, players[12], 54],
      [0.22, 0.64, 'save', 89, 0.17, players[13], 71],
      [0.31, 0.49, 'save', 82, 0.12, players[11], 79],
      [0.20, 0.38, 'save', 93, 0.17, players[13], 86],
    ];
    for (const [nx, ny, outcome, kmh, xg, pl, min] of homeShots) {
      match.shotLog.push({ team: 'home', nx, ny, outcome, kmh, xg, scorer: pl.name, minute: min });
      match.stats.shots.home += 1;
      match.stats.xg.home = Number((match.stats.xg.home + xg).toFixed(2));
      if (outcome !== 'miss') match.stats.shotsOnTarget.home += 1;
      if (kmh > match.stats.topShotKmh) match.stats.topShotKmh = kmh;
    }
    for (const [nx, ny, outcome, kmh, xg, pl, min] of awayShots) {
      match.shotLog.push({ team: 'away', nx, ny, outcome, kmh, xg, scorer: pl.name, minute: min });
      match.stats.shots.away += 1;
      match.stats.xg.away = Number((match.stats.xg.away + xg).toFixed(2));
      if (outcome !== 'miss') match.stats.shotsOnTarget.away += 1;
      if (kmh > match.stats.topShotKmh) match.stats.topShotKmh = kmh;
    }

    match.score = { home: 3, away: 1 };
    players[6].goals = 2; players[5].goals = 1; players[13].goals = 1; players[0].saves = 4;
    match.goalLog = [
      { team: 'home', clubName: 'SOLARIS FC', clubCode: 'SOL', clubColor: '#dc2626', num: 9, scorerName: 'M. VELA', minute: 22, speedKmh: 104, xg: 0.38, scoreline: '1 - 0' },
      { team: 'away', clubName: 'FJORD UNITED', clubCode: 'FJD', clubColor: '#1d4ed8', num: 10, scorerName: 'H. SOLBERG', minute: 41, speedKmh: 95, xg: 0.34, scoreline: '1 - 1' },
      { team: 'home', clubName: 'SOLARIS FC', clubCode: 'SOL', clubColor: '#dc2626', num: 9, scorerName: 'M. VELA', minute: 68, speedKmh: 118, xg: 0.28, scoreline: '2 - 1' },
      { team: 'home', clubName: 'SOLARIS FC', clubCode: 'SOL', clubColor: '#dc2626', num: 11, scorerName: 'K. DUARTE', minute: 84, speedKmh: 109, xg: 0.54, scoreline: '3 - 1' },
    ];
    api.finishMatch();
    return true;
  }

  return false;
}
