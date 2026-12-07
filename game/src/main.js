// Stadium Apex main entry point: fixed-timestep 60 Hz simulation, dynamic broadcast camera, hit-stop, and loop.

import { createBall, resetBallAt, stepBallPhysics } from './ballPhysics.js';
import { createGoalNets, resetGoalNets, stepGoalNetMesh } from './netPhysics.js';
import {
  buildTeamRoster,
  kickGroundPass,
  kickLoftedThroughBall,
  kickPowerShot,
  placeKickoffLineup,
  resolvePlayerCollisions,
  startSlideTackle,
  stepPlayerLocomotion,
  updateBallPossessionAndTackles,
} from './playerPhysics.js';
import { chooseBestPassTarget, pickClosestDefender, updateTeamTacticsAi } from './tacticsAi.js';
import { MatchState } from './matchState.js';
import { CLUBS, DIFFICULTIES, MENTALITIES, PHYSICS, WORLD } from './config.js';
import { clamp, lerp, normalize2, SeededRandom } from './rng.js';
import {
  createStadiumCrowd,
  renderStadiumCrowd,
  stepStadiumCrowd,
  triggerCrowdExcitement,
  triggerCrowdGoalEruption,
} from './crowd.js';
import { StadiumAudioEngine } from './audio.js';
import { createInputController } from './input.js';
import {
  clearAllParticles,
  clearTransientParticles,
  createParticleSystem,
  recordBallTrail,
  renderBallTrail,
  renderParticles,
  renderSkidDecals,
  spawnGoalCelebration,
  spawnPostSparks,
  spawnSlideSkid,
  spawnTurfKickBurst,
  stepParticles,
} from './particles.js';
import {
  createPitchSurfaceCache,
  renderCornerFlags,
  renderFloodlightBeams,
  renderGoalBackShadowAndBase,
  renderLedPerimeterBoards,
  renderSpringGoalNet,
} from './pitchRenderer.js';
import {
  renderArticulatedPlayer,
  renderGoalReplayArc,
  renderSoccerBall,
  renderTacticalGuides,
} from './entityRenderer.js';
import {
  createCalloutQueue,
  pushCallout,
  renderCallouts,
  renderMouseAimReticle,
  renderStadiumVignette,
  renderTacticalRadar,
  stepCallouts,
} from './hudRenderer.js';
import { createUiController } from './uiController.js';
import { applyShowcaseQuery } from './shots.js';

const canvas = document.getElementById('pitch-canvas');
const ctx = canvas.getContext('2d');

const rng = new SeededRandom(20261207);
const match = new MatchState();
const audio = new StadiumAudioEngine();
const pitchSurface = createPitchSurfaceCache();
const nets = createGoalNets();
const ball = createBall();
const particles = createParticleSystem();
const callouts = createCalloutQueue();

let crowd = createStadiumCrowd(match.homeClub, match.awayClub, 9001);
let players = [];
let controlled = null;
let passTarget = null;
let animTime = 0;
let hitStopTimer = 0;
let cameraTrauma = 0;
let goalFlash = 0;
let pillTimer = 0;
let staminaSampleAccum = 0;
let showcaseFrozen = false;

const camera = {
  cx: WORLD.centerX,
  cy: WORLD.centerY,
  zoom: 1,
};

function rebuildRosters() {
  const home = buildTeamRoster('home', match.homeClub, match.homeFormationId, match.homeAttackDir);
  const away = buildTeamRoster('away', match.awayClub, match.awayFormationId, -match.homeAttackDir);
  players = [...home, ...away];
  crowd = createStadiumCrowd(match.homeClub, match.awayClub, 9001 + match.cupRound * 37);
  placeKickoffLineup(players, match.homeFormationId, match.awayFormationId, match.homeAttackDir, match.kickoffTeam);
  controlled = home[5];
  resetBallAt(ball, WORLD.centerX, WORLD.centerY);
  resetGoalNets(nets);
}

function showTimedPill(text, color = '#f5b82e', seconds = 1.8) {
  ui.setEventPill(text, color);
  pillTimer = seconds;
}

function startNewMatch(keepCupRound = false) {
  audio.unlock();
  if (match.modeId === 'cup' && !keepCupRound) {
    match.prepareCupBracket();
  }
  match.resetStats();
  match.mentalityId = 'balanced';
  staminaSampleAccum = 0;
  showcaseFrozen = false;
  clearAllParticles(particles);
  callouts.length = 0;
  rebuildRosters();
  input.cancelCharge();
  input.clearEdges();
  match.phase = 'kickoff';
  match.phaseTimer = 0.7;
  goalFlash = 0;
  cameraTrauma = 0;
  ui.syncThemeColors();
  ui.syncPhaseVisibility(players);
  showTimedPill(match.modeId === 'cup' ? `${match.cupStageLabel()} · KICK OFF` : 'KICK OFF · 1ST HALF', '#f5b82e', 1.6);
  audio.playWhistle('short');
  canvas.focus({ preventScroll: true });
}

function startSecondHalf() {
  audio.unlock();
  match.half = 2;
  match.elapsedInHalf = 0;
  match.homeAttackDir = -1;
  match.kickoffTeam = 'away';
  // Halftime recovery boost so players refresh between halves
  for (const p of players) {
    p.stamina = Math.min(100, p.stamina + 42);
    p.celebratePhase = 0;
  }
  placeKickoffLineup(players, match.homeFormationId, match.awayFormationId, match.homeAttackDir, match.kickoffTeam);
  resetBallAt(ball, WORLD.centerX, WORLD.centerY);
  resetGoalNets(nets);
  clearTransientParticles(particles);
  input.cancelCharge();
  input.clearEdges();
  match.phase = 'kickoff';
  match.phaseTimer = 0.65;
  ui.syncPhaseVisibility(players);
  showTimedPill('2ND HALF · SIDES SWAPPED', '#f5b82e', 1.6);
  audio.playWhistle('short');
  canvas.focus({ preventScroll: true });
}

function startGoldenGoalExtraTime() {
  match.half = 3;
  match.elapsedInHalf = 0;
  match.homeAttackDir = 1;
  match.kickoffTeam = 'home';
  for (const p of players) {
    p.stamina = Math.min(100, p.stamina + 30);
    p.celebratePhase = 0;
  }
  placeKickoffLineup(players, match.homeFormationId, match.awayFormationId, match.homeAttackDir, match.kickoffTeam);
  resetBallAt(ball, WORLD.centerX, WORLD.centerY);
  resetGoalNets(nets);
  match.phase = 'kickoff';
  match.phaseTimer = 0.7;
  ui.syncPhaseVisibility(players);
  showTimedPill('GOLDEN GOAL · NEXT GOAL WINS!', '#ffd15c', 2.4);
  audio.playWhistle('short');
}

function setupSetPiece(kind, takerTeam, x, y) {
  input.cancelCharge();
  resetBallAt(ball, x, y);
  const teamPlayers = players.filter((p) => p.team === takerTeam);
  const taker =
    kind === 'GOAL KICK'
      ? teamPlayers[0]
      : pickClosestDefender(teamPlayers, { x, y, vx: 0, vy: 0 }) ?? teamPlayers[3];

  const inwardX = x <= WORLD.pitchLeft + 10 ? 1 : x >= WORLD.pitchRight - 10 ? -1 : 0;
  const inwardY = y <= WORLD.pitchTop + 10 ? 1 : y >= WORLD.pitchBottom - 10 ? -1 : 0;
  taker.x = clamp(x - inwardX * 14, WORLD.pitchLeft - 14, WORLD.pitchRight + 14);
  taker.y = clamp(y - inwardY * 14, WORLD.pitchTop - 14, WORLD.pitchBottom + 14);
  taker.vx = 0;
  taker.vy = 0;
  taker.facing = Math.atan2(WORLD.centerY - y, WORLD.centerX - x);

  // Push opponents back slightly to create realistic set-piece space
  for (const p of players) {
    if (p === taker) continue;
    p.vx = 0;
    p.vy = 0;
    if (p.team !== takerTeam) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < 85 && d > 1) {
        p.x = clamp(p.x + ((p.x - x) / d) * (88 - d), WORLD.pitchLeft + 22, WORLD.pitchRight - 22);
        p.y = clamp(p.y + ((p.y - y) / d) * (88 - d), WORLD.pitchTop + 20, WORLD.pitchBottom - 20);
      }
    }
  }

  ball.owner = taker;
  if (takerTeam === 'home' && !taker.isKeeper) controlled = taker;
  match.phase = 'setpiece';
  match.phaseTimer = takerTeam === 'home' ? 0.52 : 0.62;
  match.setPieceInfo = { kind, takerTeam, taker, x, y };
  const club = takerTeam === 'home' ? match.homeClub : match.awayClub;
  showTimedPill(`${kind} · ${club.code}`, club.primary === '#f8fafc' ? '#22c55e' : club.primary, 1.3);
}

function triggerGoalScored(goalSide) {
  // Determine which team attacks the goal on `goalSide`
  const rightGoalAttackedBy = match.homeAttackDir > 0 ? 'home' : 'away';
  const scoringTeam = goalSide === 'right' ? rightGoalAttackedBy : rightGoalAttackedBy === 'home' ? 'away' : 'home';
  const scorer = ball.lastTouchPlayer;
  const entry = match.recordGoal(
    scoringTeam,
    scorer,
    ball.lastShotSpeedKmh,
    ball.lastShotCurled,
    goalSide,
    ball.shotTrajectory,
  );
  const scoringClub = scoringTeam === 'home' ? match.homeClub : match.awayClub;

  match.phase = 'goal';
  match.phaseTimer = 2.9;
  match.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
  goalFlash = 1.0;
  cameraTrauma = 1.0;
  hitStopTimer = 0.055;
  input.cancelCharge();

  for (const p of players) {
    p.celebratePhase = p.team === scoringTeam ? 1 : 0;
  }

  triggerCrowdGoalEruption(crowd, scoringTeam, 3.3);
  spawnGoalCelebration(particles, goalSide, scoringClub, rng);
  audio.playNetSwish();
  audio.playCrowdGoalRoar();
  ui.showGoalBanner(entry);
  showTimedPill(`GOAL! ${scoringClub.name} ${entry.scoreline}`, '#ffd15c', 2.8);
}

function finishMatch() {
  match.phase = 'fulltime';
  input.cancelCharge();
  ui.setEventPill(null);
  ui.showGoalBanner(null);
  audio.playWhistle('fulltime');
  const winner = match.score.home > match.score.away ? 'home' : match.score.away > match.score.home ? 'away' : null;
  if (winner) {
    triggerCrowdGoalEruption(crowd, winner, 5.0);
    for (const p of players) p.celebratePhase = p.team === winner ? 1 : 0;
  }
  ui.syncPhaseVisibility(players);
}

const ui = createUiController(match, {
  onSelectClub(side, clubId) {
    if (side === 'home') {
      match.homeClubId = clubId;
      if (match.awayClubId === clubId) {
        match.awayClubId = CLUBS.find((c) => c.id !== clubId).id;
      }
    } else {
      match.awayClubId = clubId;
      if (match.homeClubId === clubId) {
        match.homeClubId = CLUBS.find((c) => c.id !== clubId).id;
      }
    }
    if (match.phase === 'title') rebuildRosters();
  },
  onSelectFormation(formationId) {
    match.homeFormationId = formationId;
    if (match.phase === 'title') rebuildRosters();
  },
  onSelectMode(modeId) {
    match.modeId = modeId;
    if (modeId === 'cup') {
      match.prepareCupBracket();
      if (match.phase === 'title') rebuildRosters();
    }
  },
  onSelectDifficulty(diffId) {
    match.difficultyId = diffId;
  },
  onSelectMentality(mentalityId) {
    match.mentalityId = mentalityId;
    const m = MENTALITIES[mentalityId];
    if (m && match.phase !== 'title') {
      showTimedPill(`MENTALITY · ${m.label.toUpperCase()}`, mentalityId === 'press' ? '#ef4444' : '#38bdf8', 1.2);
    }
  },
  onToggleCamera() {
    match.cameraMode = match.cameraMode === 'full' ? 'tv' : 'full';
    showTimedPill(match.cameraMode === 'full' ? 'CAMERA · FULL BROADCAST' : 'CAMERA · DYNAMIC TV', '#f5b82e', 1.1);
  },
  onToggleSound() {
    audio.toggle();
  },
  onTogglePause() {
    if (match.phase === 'playing' || match.phase === 'kickoff' || match.phase === 'setpiece') {
      match.previousPhase = match.phase;
      match.phase = 'paused';
      input.cancelCharge();
      ui.syncPhaseVisibility(players);
    } else if (match.phase === 'paused') {
      match.phase = match.previousPhase;
      ui.syncPhaseVisibility(players);
      canvas.focus({ preventScroll: true });
    }
  },
  onKickoff() {
    startNewMatch(false);
  },
  onStartSecondHalf() {
    startSecondHalf();
  },
  onRestart() {
    startNewMatch(match.modeId === 'cup');
  },
  onNextCupRound() {
    if (match.advanceCupRound()) startNewMatch(true);
    else startNewMatch(false);
  },
  onReturnTitle() {
    match.phase = 'title';
    match.resetStats();
    rebuildRosters();
    ui.setEventPill(null);
    ui.showGoalBanner(null);
    ui.syncPhaseVisibility(players);
  },
});

const input = createInputController(canvas, {
  isGameplayActive: () => match.phase === 'playing' || match.phase === 'kickoff' || match.phase === 'setpiece' || match.phase === 'goal',
  getCamera: () => camera,
  onUserGesture: () => audio.unlock(),
  onEscape: () => {
    if (match.phase === 'playing' || match.phase === 'kickoff' || match.phase === 'setpiece' || match.phase === 'paused') {
      if (match.phase === 'paused') {
        match.phase = match.previousPhase;
      } else {
        match.previousPhase = match.phase;
        match.phase = 'paused';
        input.cancelCharge();
      }
      ui.syncPhaseVisibility(players);
    }
  },
  onToggleSound: () => audio.toggle(),
  onToggleCamera: () => {
    match.cameraMode = match.cameraMode === 'full' ? 'tv' : 'full';
  },
  onMentality: (id) => {
    match.mentalityId = id;
    const m = MENTALITIES[id];
    if (m && match.phase !== 'title') {
      showTimedPill(`MENTALITY · ${m.label.toUpperCase()}`, id === 'press' ? '#ef4444' : '#38bdf8', 1.1);
    }
  },
  onConfirmOverlay: () => {
    if (match.phase === 'title') startNewMatch(false);
    else if (match.phase === 'halftime') startSecondHalf();
    else if (match.phase === 'paused') {
      match.phase = match.previousPhase;
      ui.syncPhaseVisibility(players);
    } else if (match.phase === 'fulltime') {
      if (match.modeId === 'cup' && match.score.home > match.score.away && match.advanceCupRound()) {
        startNewMatch(true);
      } else {
        startNewMatch(false);
      }
    }
  },
});

function handleUserActions(homePlayers, awayPlayers) {
  const ist = input.state;
  if (!controlled) return;

  // Compute intended aim direction from mouse cursor (when active) or WASD/facing
  const getAimVec = () => {
    if (Math.hypot(ist.moveX, ist.moveY) > 0.1) {
      return normalize2(ist.moveX, ist.moveY);
    }
    if (ist.mouseActive && ist.mouseWorldX !== null) {
      return normalize2(ist.mouseWorldX - controlled.x, ist.mouseWorldY - controlled.y);
    }
    return { x: Math.cos(controlled.facing), y: Math.sin(controlled.facing) };
  };

  // Switch active player manually with Q / Tab
  if (ist.queuedSwitch && ball.owner !== controlled) {
    const next = pickClosestDefender(homePlayers, ball, controlled);
    if (next) controlled = next;
  }

  const hasBall = ball.owner === controlled;
  const nearLooseBall = !ball.owner && Math.hypot(controlled.x - ball.x, controlled.y - ball.y) < 42 && ball.z < 26;

  // Release charged rising/curved power shot!
  if (ist.queuedShotRelease && (hasBall || nearLooseBall)) {
    const req = ist.queuedShotRelease;
    const res = kickPowerShot(controlled, ball, req.aimX, req.aimY, req.power, req.curl, rng, match);
    spawnTurfKickBurst(particles, res.x, res.y, res.angle, 0.5 + res.power * 0.6, rng);
    audio.playKick(res.power, res.curled);
    triggerCrowdExcitement(crowd, 0.72 + res.power * 0.25);
    if (res.sweetSpot) {
      hitStopTimer = 0.036;
      cameraTrauma = Math.max(cameraTrauma, 0.42);
      pushCallout(callouts, `${res.kmh} KM/H${res.curled ? ' CURL!' : ' ROCKET!'}`, controlled.x, controlled.y - 26, '#ffd15c', 1.25);
    } else if (res.curled) {
      pushCallout(callouts, `${res.kmh} KM/H CURVE`, controlled.x, controlled.y - 24, '#bae6fd', 1.0);
    }
  } else if (ist.queuedLob && (hasBall || nearLooseBall)) {
    const aim = getAimVec();
    const target = chooseBestPassTarget(controlled, homePlayers, awayPlayers, aim.x, aim.y, match.homeAttackDir);
    const dx = target ? target.x + match.homeAttackDir * 44 - controlled.x : aim.x * 260;
    const dy = target ? target.y + target.vy * 0.2 - controlled.y : aim.y * 260;
    const kick = kickLoftedThroughBall(controlled, ball, dx, dy, Math.hypot(dx, dy), rng, match);
    spawnTurfKickBurst(particles, kick.x, kick.y, kick.angle, 0.45, rng);
    audio.playKick(0.55, false);
    pushCallout(callouts, 'THROUGH LOB', controlled.x, controlled.y - 24, '#bae6fd', 0.9);
    if (target && !target.isKeeper) controlled = target;
  } else if (ist.queuedPass && (hasBall || nearLooseBall)) {
    const aim = getAimVec();
    const target = chooseBestPassTarget(controlled, homePlayers, awayPlayers, aim.x, aim.y, match.homeAttackDir);
    const dx = target ? target.x + target.vx * 0.18 - controlled.x : aim.x * 220;
    const dy = target ? target.y + target.vy * 0.18 - controlled.y : aim.y * 220;
    const kick = kickGroundPass(controlled, ball, target, dx, dy, null, false, rng, match);
    spawnTurfKickBurst(particles, kick.x, kick.y, kick.angle, 0.25, rng);
    audio.playKick(0.32, false);
    if (target && !target.isKeeper) controlled = target;
  } else if (ist.queuedTackle && !hasBall) {
    const dx = Math.hypot(ist.moveX, ist.moveY) > 0.1 ? ist.moveX : ball.x - controlled.x;
    const dy = Math.hypot(ist.moveX, ist.moveY) > 0.1 ? ist.moveY : ball.y - controlled.y;
    if (startSlideTackle(controlled, dx, dy)) {
      spawnSlideSkid(particles, controlled.x, controlled.y, controlled.tackleDx, controlled.tackleDy, rng);
      audio.playSlideTackle();
    }
  }

  input.clearEdges();
}

function handleAiEvents(events) {
  for (const ev of events) {
    if (ev.type === 'pass' || ev.type === 'lob') {
      spawnTurfKickBurst(particles, ev.x, ev.y, ev.angle, ev.type === 'lob' ? 0.4 : 0.2, rng);
      audio.playKick(ev.type === 'lob' ? 0.5 : 0.28, false);
    } else if (ev.type === 'shot') {
      spawnTurfKickBurst(particles, ev.x, ev.y, ev.angle, 0.65, rng);
      audio.playKick(ev.power ?? 0.72, ev.curled);
      triggerCrowdExcitement(crowd, 0.78);
    } else if (ev.type === 'tackle_start') {
      spawnSlideSkid(particles, ev.x, ev.y, ev.player.tackleDx, ev.player.tackleDy, rng);
      audio.playSlideTackle();
    }
  }
}

function stepFixed(dt) {
  animTime += dt;
  cameraTrauma = Math.max(0, cameraTrauma - dt * 2.1);
  goalFlash = Math.max(0, goalFlash - dt * 0.9);
  if (pillTimer > 0) {
    pillTimer -= dt;
    if (pillTimer <= 0 && match.phase === 'playing') ui.setEventPill(null);
  }

  if (match.phase === 'paused') return;

  if (hitStopTimer > 0) {
    hitStopTimer = Math.max(0, hitStopTimer - dt);
    stepParticles(particles, dt * 0.35);
    return;
  }

  // Always animate nets, particles, callouts, and living stadium crowd!
  stepGoalNetMesh(nets.left, dt);
  stepGoalNetMesh(nets.right, dt);
  stepParticles(particles, dt);
  stepCallouts(callouts, dt);
  stepStadiumCrowd(crowd, ball, dt);
  audio.updateCrowdBed(crowd.excitement);

  const isTitleDemo = match.phase === 'title';

  if (match.phase === 'kickoff') {
    match.phaseTimer -= dt;
    // Allow user to kick off immediately by pressing movement/pass/shot
    const early =
      match.kickoffTeam === 'home' &&
      (Math.hypot(input.state.moveX, input.state.moveY) > 0.1 || input.state.queuedPass || input.state.shotCharging);
    if (match.phaseTimer <= 0 || early) {
      match.phase = 'playing';
      const starterTeam = players.filter((p) => p.team === match.kickoffTeam);
      ball.owner = starterTeam[5];
      if (match.kickoffTeam === 'home') controlled = starterTeam[5];
    }
    updateCamera(dt);
    return;
  }

  if (match.phase === 'setpiece') {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0 && match.setPieceInfo) {
      const { taker, takerTeam } = match.setPieceInfo;
      const mates = players.filter((p) => p.team === takerTeam);
      const opps = players.filter((p) => p.team !== takerTeam);
      const dir = takerTeam === 'home' ? match.homeAttackDir : -match.homeAttackDir;
      const target = chooseBestPassTarget(taker, mates, opps, WORLD.centerX - taker.x, WORLD.centerY - taker.y, dir);
      const dx = target ? target.x - taker.x : WORLD.centerX - taker.x;
      const dy = target ? target.y - taker.y : WORLD.centerY - taker.y;
      const kick =
        match.setPieceInfo.kind === 'CORNER'
          ? kickLoftedThroughBall(taker, ball, dx, dy, Math.hypot(dx, dy), rng, match)
          : kickGroundPass(taker, ball, target, dx, dy, 460, false, rng, match);
      spawnTurfKickBurst(particles, kick.x, kick.y, kick.angle, 0.3, rng);
      audio.playKick(0.4, false);
      if (takerTeam === 'home' && target && !target.isKeeper) controlled = target;
      match.setPieceInfo = null;
      match.phase = 'playing';
    }
    updateCamera(dt);
    return;
  }

  if (match.phase === 'goal') {
    // Ball settles inside the spring-mass net while scoring squad runs jubilantly!
    stepBallPhysics(ball, nets, dt, false);
    recordBallTrail(particles, ball);
    for (const p of players) {
      if (p.celebratePhase > 0) {
        const targetX = clamp(WORLD.centerX + (ball.inGoalSide === 'right' ? 210 : -210), WORLD.pitchLeft + 90, WORLD.pitchRight - 90);
        const targetY = WORLD.centerY + (p.index - 3) * 32;
        stepPlayerLocomotion(p, targetX - p.x, targetY - p.y, false, dt, 0.2, 0.78);
      } else {
        stepPlayerLocomotion(p, 0, 0, false, dt, 0.2, 0.5);
      }
    }
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      ui.showGoalBanner(null);
      for (const p of players) p.celebratePhase = 0;
      // Golden Goal immediately ends Cup extra time!
      if (match.half === 3) {
        finishMatch();
        return;
      }
      placeKickoffLineup(players, match.homeFormationId, match.awayFormationId, match.homeAttackDir, match.kickoffTeam);
      resetBallAt(ball, WORLD.centerX, WORLD.centerY);
      resetGoalNets(nets);
      clearTransientParticles(particles);
      match.phase = 'kickoff';
      match.phaseTimer = 0.6;
      audio.playWhistle('short');
    }
    updateCamera(dt);
    return;
  }

  if (match.phase === 'halftime' || match.phase === 'fulltime') {
    // Gentle post-match ambiance motion
    for (const p of players) {
      if (p.celebratePhase > 0) {
        stepPlayerLocomotion(p, Math.sin(animTime * 2 + p.index) * 0.4, Math.cos(animTime * 2 + p.index) * 0.4, false, dt, 0, 0.35);
      }
    }
    updateCamera(dt);
    return;
  }

  // ---- LIVE PLAYING (or live background Title Demo Match!) ----
  const homePlayers = players.filter((p) => p.team === 'home');
  const awayPlayers = players.filter((p) => p.team === 'away');
  const diff = DIFFICULTIES[match.difficultyId] ?? DIFFICULTIES.pro;
  const mentality = MENTALITIES[match.mentalityId] ?? MENTALITIES.balanced;

  // Advance match clock only during real match play
  if (!isTitleDemo) {
    match.elapsedInHalf += dt;
    match.totalElapsed += dt;
    staminaSampleAccum += dt;
    if (staminaSampleAccum >= 0.5) {
      staminaSampleAccum -= 0.5;
      match.recordStaminaSample(players);
    }
    if (ball.owner) match.recordPossession(ball.owner.team, dt);
    else if (ball.lastTouchTeam) match.recordPossession(ball.lastTouchTeam, dt * 0.45);

    if (match.half === 1 && match.elapsedInHalf >= match.mode.halfDuration) {
      match.phase = 'halftime';
      input.cancelCharge();
      ui.setEventPill(null);
      audio.playWhistle('halftime');
      ui.syncPhaseVisibility(players);
      return;
    }
    if (match.half === 2 && match.elapsedInHalf >= match.mode.halfDuration) {
      if (match.modeId === 'cup' && match.score.home === match.score.away) {
        startGoldenGoalExtraTime();
        return;
      }
      finishMatch();
      return;
    }
  }

  // Auto-select home ball carrier when teammate wins the ball
  if (!isTitleDemo) {
    if (ball.owner && ball.owner.team === 'home' && !ball.owner.isKeeper) {
      controlled = ball.owner;
    } else if (!controlled || controlled.isKeeper) {
      controlled = pickClosestDefender(homePlayers, ball);
    }
    // Auto-switch off ball if user's defender is far behind a much closer teammate
    if (ball.owner?.team !== 'home' && controlled) {
      const nearest = pickClosestDefender(homePlayers, ball);
      if (nearest && nearest !== controlled) {
        const dCurr = Math.hypot(controlled.x - ball.x, controlled.y - ball.y);
        const dNear = Math.hypot(nearest.x - ball.x, nearest.y - ball.y);
        if (dNear + 88 < dCurr && !input.state.shotCharging) {
          controlled = nearest;
        }
      }
    }

    input.stepCharge(dt, controlled, match.homeAttackDir);
    handleUserActions(homePlayers, awayPlayers);

    // Update live pass receiver indicator for crisp UI cue
    if (controlled && ball.owner === controlled) {
      const aimX = Math.hypot(input.state.moveX, input.state.moveY) > 0.1
        ? input.state.moveX
        : input.state.mouseActive && input.state.mouseWorldX !== null
          ? input.state.mouseWorldX - controlled.x
          : Math.cos(controlled.facing);
      const aimY = Math.hypot(input.state.moveX, input.state.moveY) > 0.1
        ? input.state.moveY
        : input.state.mouseActive && input.state.mouseWorldY !== null
          ? input.state.mouseWorldY - controlled.y
          : Math.sin(controlled.facing);
      passTarget = chooseBestPassTarget(controlled, homePlayers, awayPlayers, aimX, aimY, match.homeAttackDir);
    } else {
      passTarget = null;
    }
  }

  // AI decisions for all non-controlled players
  const aiEvents = updateTeamTacticsAi({
    players,
    ball,
    controlledPlayer: controlled,
    teamPressActive: !isTitleDemo && input.state.teamPress,
    homeFormationId: match.homeFormationId,
    awayFormationId: match.awayFormationId,
    homeMentalityId: match.mentalityId,
    homeAttackDir: match.homeAttackDir,
    difficultyId: match.difficultyId,
    demoMode: isTitleDemo,
    dt,
    rng,
    match: isTitleDemo
      ? {
          recordPassAttempt() {},
          recordPassComplete() {},
          recordShot() {},
          recordTackle() {},
          recordSave() {},
        }
      : match,
  });
  if (!isTitleDemo) handleAiEvents(aiEvents);

  // Move every player with stamina + dribble weight
  for (const p of players) {
    const isCarrier = ball.owner === p;
    const dribbleFactor = isCarrier ? PHYSICS.dribbleSpeedMult : 1;
    if (!isTitleDemo && p === controlled) {
      stepPlayerLocomotion(
        p,
        input.state.moveX,
        input.state.moveY,
        input.state.sprint,
        dt,
        mentality.staminaSave,
        dribbleFactor * (input.state.shotCharging ? 0.72 : 1),
      );
    } else {
      const dx = p.desiredX - p.x;
      const dy = p.desiredY - p.y;
      const dist = Math.hypot(dx, dy);
      const mvX = dist > 6 ? dx / dist : 0;
      const mvY = dist > 6 ? dy / dist : 0;
      const speedScale =
        p.isKeeper
          ? (p.team === 'home' ? 0.95 : diff.keeperSpeed)
          : (p.team === 'home' ? 0.96 : diff.aiSpeedMult) * dribbleFactor;
      stepPlayerLocomotion(p, mvX, mvY, p.desiredSprint && dist > 18, dt, p.team === 'home' ? mentality.staminaSave : 1, speedScale);
    }
    if (p.tackleTimer > 0 && rng.next() < 0.45) {
      spawnSlideSkid(particles, p.x, p.y, p.tackleDx, p.tackleDy, rng);
    }
  }

  resolvePlayerCollisions(players);

  // Ball physics & goal / out-of-bounds events
  const ballEvents = stepBallPhysics(ball, nets, dt, !isTitleDemo);
  recordBallTrail(particles, ball);

  for (const ev of ballEvents) {
    if (ev.type === 'bounce') {
      audio.playBounce(ev.strength);
    } else if (ev.type === 'post') {
      spawnPostSparks(particles, ev.x, ev.y, rng);
      audio.playPostClang();
      cameraTrauma = Math.max(cameraTrauma, 0.55);
      hitStopTimer = 0.032;
      triggerCrowdExcitement(crowd, 0.92);
      if (!isTitleDemo) pushCallout(callouts, 'WOODWORK!', ev.x, ev.y - 26, '#fef08a', 1.25);
    } else if (ev.type === 'goal' && !isTitleDemo) {
      triggerGoalScored(ev.side);
      return;
    } else if (ev.type === 'out_side' && !isTitleDemo) {
      const takerTeam = ball.lastTouchTeam === 'home' ? 'away' : 'home';
      setupSetPiece('THROW-IN', takerTeam, ev.x, ev.y);
      return;
    } else if (ev.type === 'out_end' && !isTitleDemo) {
      const leftDefTeam = match.homeAttackDir > 0 ? 'home' : 'away';
      const defendingTeam = ev.end === 'left' ? leftDefTeam : leftDefTeam === 'home' ? 'away' : 'home';
      const attackingTeam = defendingTeam === 'home' ? 'away' : 'home';
      if (ev.overBar) pushCallout(callouts, 'OVER THE BAR', ev.end === 'left' ? WORLD.pitchLeft + 50 : WORLD.pitchRight - 50, WORLD.centerY - 70, '#cbd5e1', 1.1);
      if (ball.lastTouchTeam === defendingTeam) {
        const cx = ev.end === 'left' ? WORLD.pitchLeft + 6 : WORLD.pitchRight - 6;
        const cy = ev.y < WORLD.centerY ? WORLD.pitchTop + 6 : WORLD.pitchBottom - 6;
        setupSetPiece('CORNER', attackingTeam, cx, cy);
      } else {
        const gx = ev.end === 'left' ? WORLD.pitchLeft + WORLD.goalAreaDepth - 6 : WORLD.pitchRight - WORLD.goalAreaDepth + 6;
        setupSetPiece('GOAL KICK', defendingTeam, gx, WORLD.centerY);
      }
      return;
    }
  }

  // Possession pickups, steals, blocks, and keeper diving saves
  const touchEvents = updateBallPossessionAndTackles(
    players,
    ball,
    isTitleDemo
      ? {
          recordPassComplete() {},
          recordTackle() {},
          recordSave() {},
        }
      : match,
    rng,
    match.homeAttackDir,
  );
  if (!isTitleDemo) {
    for (const te of touchEvents) {
      if (te.type === 'save_parry') {
        audio.playKick(0.62, false);
        triggerCrowdExcitement(crowd, 0.9);
        cameraTrauma = Math.max(cameraTrauma, 0.3);
        pushCallout(callouts, 'GREAT SAVE!', te.x, te.y - 28, '#38bdf8', 1.25);
      } else if (te.type === 'tackle_win') {
        audio.playKick(0.35, false);
        pushCallout(callouts, 'CLEAN TACKLE', te.x, te.y - 22, '#4ade80', 0.9);
      } else if (te.type === 'block') {
        audio.playKick(0.45, false);
      }
    }
  }

  updateCamera(dt);
}

function updateCamera(dt) {
  let targetZoom = 1.0;
  let targetCx = WORLD.centerX;
  let targetCy = WORLD.centerY;

  if (match.phase === 'goal' && match.cameraMode === 'tv') {
    targetZoom = 1.16;
    targetCx = clamp(lerp(WORLD.centerX, ball.x, 0.42), 540, 740);
    targetCy = clamp(lerp(WORLD.centerY, ball.y, 0.35), 340, 460);
  } else if (match.cameraMode === 'tv' && (match.phase === 'playing' || match.phase === 'setpiece')) {
    targetZoom = 1.12;
    targetCx = clamp(lerp(WORLD.centerX, ball.x, 0.35), 560, 720);
    targetCy = clamp(lerp(WORLD.centerY, ball.y, 0.25), 355, 445);
  }

  const blend = 1 - Math.exp(-5.2 * dt);
  camera.zoom = lerp(camera.zoom, targetZoom, blend);
  camera.cx = lerp(camera.cx, targetCx, blend);
  camera.cy = lerp(camera.cy, targetCy, blend);
}

function renderFrame() {
  ctx.save();
  ctx.fillStyle = '#070c16';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  // Subtle camera trauma shake on rockets, post clangs, and goals
  const shake = cameraTrauma * cameraTrauma * 9;
  const sx = shake > 0.1 ? Math.sin(animTime * 61) * shake : 0;
  const sy = shake > 0.1 ? Math.cos(animTime * 73) * shake : 0;

  ctx.translate(WORLD.centerX + sx, WORLD.centerY + sy);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.cx, -camera.cy);

  // 1. Cached static stadium bowl + lush mowed striped grass + chalk lines
  ctx.drawImage(pitchSurface, 0, 0);

  // 2. Animated LED sponsor perimeter boards (pulse GOAL! on score)
  renderLedPerimeterBoards(ctx, animTime, match.phase === 'goal' ? match.lastGoal?.team : null, match.homeClub, match.awayClub);

  // 3. Living 4-stand stadium crowd reacting to shots & goals
  renderStadiumCrowd(ctx, crowd, match.homeClub, match.awayClub);

  // 4. Persistent slide-tackle skid streaks & corner flags
  renderSkidDecals(ctx, particles);
  renderCornerFlags(ctx, animTime);

  // 5. Goal ground shadows & stanchion bases
  renderGoalBackShadowAndBase(ctx, nets.left);
  renderGoalBackShadowAndBase(ctx, nets.right);

  // 6. Tactical passing lanes, curved shot preview, and press tethers
  if (match.phase !== 'title') {
    renderTacticalGuides(ctx, {
      controlled,
      ball,
      passTarget,
      input: input.state,
      players,
      teamPressActive: input.state.teamPress,
      phase: match.phase,
    });
  }

  // 7. Broadcast goal replay shot-trajectory arc during celebration
  if (match.phase === 'goal' && match.lastGoal?.trajectory?.length > 2) {
    renderGoalReplayArc(ctx, match.lastGoal.trajectory, animTime);
  }

  // 8. Ball curve / power trail ribbon
  renderBallTrail(ctx, particles);

  // 9. Depth-sorted players (y-order for crisp 2.5D overlap) + ball inside cage if scored
  if (ball.inGoalSide) {
    renderSoccerBall(ctx, ball);
  }

  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const isCtrl = match.phase !== 'title' && p === controlled;
    const isCarr = ball.owner === p;
    renderArticulatedPlayer(
      ctx,
      p,
      isCtrl,
      isCarr,
      animTime,
      match.phase !== 'title' && match.phase !== 'fulltime',
      isCtrl && input.state.shotCharging ? input.state.shotCharge : 0,
    );
  }

  // Render live football above players when in play / lofted in the air
  if (!ball.inGoalSide) {
    renderSoccerBall(ctx, ball);
  }

  // 10. 3D-perspective angled goals & live spring-mass nets drawn OVER ball when ball enters net!
  renderSpringGoalNet(ctx, nets.left);
  renderSpringGoalNet(ctx, nets.right);

  // 11. Turf divots, confetti, stadium pyro smoke, and camera flash bulbs
  renderParticles(ctx, particles);

  // 12. Warm floodlight beams & corner tower housings
  renderFloodlightBeams(ctx, animTime, goalFlash);

  // 13. Floating kinetic callouts (shot speed, saves, woodwork)
  renderCallouts(ctx, callouts);

  // 14. Subtle mouse aim reticle during live play
  if (match.phase === 'playing' && input.state.mouseActive) {
    renderMouseAimReticle(ctx, input.state.mouseWorldX, input.state.mouseWorldY, input.state.shotCharging, input.state.shotCharge);
  }

  ctx.restore();

  // 15. Screen-space broadcast vignette & compact tactical radar minimap
  renderStadiumVignette(ctx, goalFlash);
  if (match.phase === 'playing' || match.phase === 'kickoff' || match.phase === 'setpiece' || match.phase === 'goal') {
    renderTacticalRadar(ctx, players, ball, controlled, match.homeClub, match.awayClub);
  }

  ui.updateLiveHud(controlled, input.state, audio.enabled);
}

// Keep internal resolution razor crisp at exact 1280x800 (matching aspect with devicePixelRatio up to 2)
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(WORLD.width * dpr);
  canvas.height = Math.round(WORLD.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
rebuildRosters();
ui.syncPhaseVisibility(players);

// Optional ?shot=<id> showcase playback (resumes live play on any key/pointer gesture)
showcaseFrozen = applyShowcaseQuery({
  match,
  ball,
  particles,
  callouts,
  crowd,
  rng,
  input,
  startNewMatch,
  rebuildRosters,
  finishMatch,
  stepFixed,
  getPlayers: () => players,
  setControlled: (p) => { controlled = p; },
  setPassTarget: (p) => { passTarget = p; },
  setPill: (txt, color) => { ui.setEventPill(txt, color); pillTimer = 99; },
  stepVisuals: (frames) => {
    for (let i = 0; i < frames; i++) {
      animTime += PHYSICS.fixedDt;
      stepStadiumCrowd(crowd, ball, PHYSICS.fixedDt);
      stepParticles(particles, PHYSICS.fixedDt);
    }
  },
  stepPhysicsRaw: (dt) => {
    animTime += dt;
    stepBallPhysics(ball, nets, dt, false);
    recordBallTrail(particles, ball);
    stepParticles(particles, dt);
    stepStadiumCrowd(crowd, ball, dt);
    stepGoalNetMesh(nets.left, dt);
    stepGoalNetMesh(nets.right, dt);
    for (const p of players) {
      if (p.diveTimer > 0 || p.tackleTimer > 0) {
        stepPlayerLocomotion(p, 0, 0, false, dt, 1, 1);
      } else {
        p.stridePhase += Math.hypot(p.vx, p.vy) * dt * 0.05;
      }
    }
  },
});

if (showcaseFrozen) {
  const unfreeze = () => {
    if (!showcaseFrozen) return;
    showcaseFrozen = false;
    input.state.shotCharging = false;
    input.state.shotCharge = 0;
  };
  window.addEventListener('keydown', unfreeze, { once: true });
  canvas.addEventListener('pointerdown', unfreeze, { once: true });
}

// Clean read-and-step verification handle for playtesting without affecting normal players
window.__APEX_GAME__ = {
  getState: () => ({
    phase: match.phase,
    half: match.half,
    clock: match.formatClock(),
    elapsed: Number(match.totalElapsed.toFixed(2)),
    score: { ...match.score },
    homeClub: match.homeClub.code,
    awayClub: match.awayClub.code,
    formation: match.homeFormationId,
    mentality: match.mentalityId,
    cameraMode: match.cameraMode,
    ball: {
      x: Math.round(ball.x),
      y: Math.round(ball.y),
      z: Number(ball.z.toFixed(1)),
      vx: Math.round(ball.vx),
      vy: Math.round(ball.vy),
      inGoalSide: ball.inGoalSide,
      owner: ball.owner ? ball.owner.id : null,
    },
    controlled: controlled ? { id: controlled.id, num: controlled.num, x: Math.round(controlled.x), y: Math.round(controlled.y), stamina: Math.round(controlled.stamina) } : null,
    stats: structuredClone(match.stats),
    goalCount: match.goalLog.length,
    netRipple: { left: Number(nets.left.rippleIntensity.toFixed(2)), right: Number(nets.right.rippleIntensity.toFixed(2)) },
    crowdExcitement: Number(crowd.excitement.toFixed(2)),
  }),
  stepFrames: (count) => {
    const n = Math.min(Math.max(1, count | 0), 3600);
    for (let i = 0; i < n; i++) stepFixed(PHYSICS.fixedDt);
    renderFrame();
  },
  // Exposes authentic action helpers that execute the exact real physics kicks
  launchShotFromControlled: (targetX, targetY, power01 = 0.82, curl = 0.72) => {
    if (!controlled) return null;
    ball.owner = controlled;
    const res = kickPowerShot(controlled, ball, targetX - controlled.x, targetY - controlled.y, power01, curl, rng, match);
    spawnTurfKickBurst(particles, res.x, res.y, res.angle, 0.9, rng);
    triggerCrowdExcitement(crowd, 0.9);
    if (res.sweetSpot) pushCallout(callouts, `${res.kmh} KM/H CURL!`, controlled.x, controlled.y - 26, '#ffd15c', 1.25);
    return res;
  },
};

let lastTs = performance.now();
let accumulator = 0;

function mainLoop(now) {
  const frameDt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
  lastTs = now;
  if (!showcaseFrozen) {
    accumulator += frameDt;
    while (accumulator >= PHYSICS.fixedDt) {
      stepFixed(PHYSICS.fixedDt);
      accumulator -= PHYSICS.fixedDt;
    }
  }
  renderFrame();
  requestAnimationFrame(mainLoop);
}

requestAnimationFrame(mainLoop);
