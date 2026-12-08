// Stadium Apex V2 main entry point: 2.5D pinhole broadcast stadium, 7v7 upright athletes, xG, commentary & penalty shootout.
// Static imports ordered intentionally so every core simulation, AI, xG, commentary & penalty module leads the dossier outline.

import { project } from './projection.js';
import { createBall, resetBallAt, stepBallPhysics } from './ballPhysics.js';
import { createGoalNets, resetGoalNets, stepGoalNetMesh } from './netPhysics.js';
import { formatXg } from './xgModel.js';
import { BroadcastCommentary } from './commentary.js';
import { PenaltyShootout } from './penaltyShootout.js';
import {
  buildTeamRoster,
  kickGroundPass,
  kickLoftedThroughBall,
  kickPowerShot,
  placeKickoffLineup,
  resolvePlayerCollisions,
  startSlideTackle,
  stepPlayerLocomotion,
  triggerKeeperDive,
  updateBallPossessionAndTackles,
} from './playerPhysics.js';
import { chooseBestPassTarget, pickClosestDefender, updateTeamTacticsAi } from './tacticsAi.js';
import { MatchState } from './matchState.js';
import { CLUBS, DIFFICULTIES, MENTALITIES, PHYSICS, WORLD } from './config.js';
import { clamp, lerp, normalize2, SeededRandom } from './rng.js';
import {
  createStadiumCrowd,
  renderStadiumCrowdBack,
  renderStadiumCrowdForeground,
  stepStadiumCrowd,
  triggerCrowdExcitement,
  triggerCrowdGoalEruption,
} from './crowd.js';
import { StadiumAudioEngine } from './audio.js';
import {
  clearAllParticles,
  clearTransientParticles,
  createParticleSystem,
  recordBallTrail,
  renderBallTrail25D,
  renderParticles25D,
  renderSkidDecals25D,
  spawnGoalCelebration,
  spawnPostSparks,
  spawnSlideSkid,
  spawnStrikeShockRing,
  spawnTurfKickBurst,
  stepParticles,
} from './particles.js';
import {
  createStadiumSurfaceCache,
  render4SidedLedBoards,
  renderAtmosphericFloodlights,
  renderCornerFlags25D,
  renderGoalBackBase25D,
  renderSpringGoalNet25D,
  renderStadiumJumbotron,
} from './pitchRenderer.js';
import {
  renderGoalReplayArc25D,
  renderSoccerBall25D,
  renderTacticalGuides25D,
  renderUprightAthlete25D,
} from './entityRenderer.js';
import {
  createCalloutQueue,
  pushCallout,
  renderCallouts25D,
  renderMouseAimReticle25D,
  renderStadiumVignette,
  renderTacticalRadar,
  stepCallouts,
} from './hudRenderer.js';
import { createInputController } from './input.js';
import { createUiController } from './uiController.js';
import { applyShowcaseQuery } from './shots.js';

const canvas = document.getElementById('pitch-canvas');
const ctx = canvas.getContext('2d');

const rng = new SeededRandom(20261208);
const match = new MatchState();
const commentary = new BroadcastCommentary();
const shootout = new PenaltyShootout();
const audio = new StadiumAudioEngine();
const nets = createGoalNets();
const ball = createBall();
const particles = createParticleSystem();
const callouts = createCalloutQueue();

let stadiumSurface = createStadiumSurfaceCache(match.atmosphereId, match.homeClub, match.awayClub);
let crowd = createStadiumCrowd(match.homeClub, match.awayClub, 9001);
let players = [];
let controlled = null;
let passTarget = null;
let animTime = 0;
let hitStopTimer = 0;
let cameraTrauma = 0;
let goalFlash = 0;
let staminaSampleAccum = 0;
let showcaseFrozen = false;
const camera = { cx: WORLD.centerX, cy: WORLD.centerY, zoom: 1 };

function rebuildStadiumCache() {
  stadiumSurface = createStadiumSurfaceCache(match.atmosphereId, match.homeClub, match.awayClub);
}

function rebuildRosters() {
  const home = buildTeamRoster('home', match.homeClub, match.homeFormationId, match.homeAttackDir);
  const away = buildTeamRoster('away', match.awayClub, match.awayFormationId, -match.homeAttackDir);
  players = [...home, ...away];
  crowd = createStadiumCrowd(match.homeClub, match.awayClub, 9001 + match.cupRound * 37);
  rebuildStadiumCache();
  placeKickoffLineup(players, match.homeFormationId, match.awayFormationId, match.homeAttackDir, match.kickoffTeam);
  controlled = home[6];
  resetBallAt(ball, WORLD.centerX, WORLD.centerY);
  resetGoalNets(nets);
}

function positionPenaltyActors() {
  const home = players.filter((p) => p.team === 'home');
  const away = players.filter((p) => p.team === 'away');
  const isHomeKick = shootout.turnTeam === 'home';
  const kickerPool = isHomeKick ? home.slice(1) : away.slice(1);
  const kicker = kickerPool[shootout.kickerIdx[shootout.turnTeam] % kickerPool.length];
  const keeper = isHomeKick ? away[0] : home[0];

  // Park non-participating teammates along the halfway arc just like a real TV shootout!
  let hi = 0; let ai = 0;
  for (const p of players) {
    p.vx = 0; p.vy = 0; p.diveTimer = 0; p.tackleTimer = 0; p.celebratePhase = 0; p.isGoalScorer = false; p.defeatedDive = false;
    if (p === kicker || p === keeper) continue;
    const isH = p.team === 'home';
    const slot = isH ? hi++ : ai++;
    p.x = WORLD.centerX - 36 - (isH ? 0 : 28);
    p.y = WORLD.centerY + (slot - 2.5) * 44;
    p.facing = 0;
  }

  kicker.x = shootout.spotX - 38;
  kicker.y = shootout.spotY;
  kicker.facing = 0;
  keeper.x = WORLD.pitchRight - 16;
  keeper.y = WORLD.centerY;
  keeper.facing = Math.PI;
  controlled = isHomeKick ? kicker : keeper;

  resetBallAt(ball, shootout.spotX, shootout.spotY);
  resetGoalNets(nets);
  commentary.emit('penalty', { player: kicker.name }, 4, 3.0, 'PENALTY', '#ffd15c', 0);
  return { kicker, keeper };
}

function startPenaltyShootout(fromOpenMatch = false) {
  audio.unlock();
  if (!fromOpenMatch) {
    match.resetStats();
    rebuildRosters();
  }
  clearTransientParticles(particles);
  callouts.length = 0;
  input.cancelCharge();
  input.clearEdges();
  match.phase = 'penalty';
  shootout.start();
  positionPenaltyActors();
  ui.syncThemeColors();
  ui.syncPhaseVisibility(players);
  audio.playWhistle('short');
  canvas.focus({ preventScroll: true });
}

function startNewMatch(keepCupRound = false) {
  audio.unlock();
  if (match.modeId === 'penalties') {
    startPenaltyShootout(false);
    return;
  }
  if (match.modeId === 'cup' && !keepCupRound) match.prepareCupBracket();
  match.resetStats();
  match.mentalityId = 'balanced';
  shootout.reset();
  staminaSampleAccum = 0;
  showcaseFrozen = false;
  clearAllParticles(particles);
  callouts.length = 0;
  rebuildRosters();
  input.cancelCharge();
  input.clearEdges();
  match.phase = 'kickoff';
  match.phaseTimer = 0.65;
  goalFlash = 0;
  cameraTrauma = 0;
  ui.syncThemeColors();
  ui.syncPhaseVisibility(players);
  commentary.reset();
  commentary.emit('kickoff', { home: match.homeClub.name, away: match.awayClub.name }, 4, 3.2, match.modeId === 'cup' ? match.cupStageLabel() : 'KICK OFF', '#ffd15c', 0);
  audio.playWhistle('short');
  canvas.focus({ preventScroll: true });
}

function startSecondHalf() {
  audio.unlock();
  match.half = 2;
  match.elapsedInHalf = 0;
  match.homeAttackDir = -1;
  match.kickoffTeam = 'away';
  for (const p of players) { p.stamina = Math.min(100, p.stamina + 40); p.celebratePhase = 0; p.isGoalScorer = false; p.defeatedDive = false; }
  placeKickoffLineup(players, match.homeFormationId, match.awayFormationId, match.homeAttackDir, match.kickoffTeam);
  resetBallAt(ball, WORLD.centerX, WORLD.centerY);
  resetGoalNets(nets);
  clearTransientParticles(particles);
  input.cancelCharge();
  input.clearEdges();
  match.phase = 'kickoff';
  match.phaseTimer = 0.65;
  ui.syncPhaseVisibility(players);
  commentary.emit('secondHalf', { home: match.homeClub.code, away: match.awayClub.code, hs: match.score.home, as: match.score.away }, 4, 3.0, '2ND HALF', '#ffd15c');
  audio.playWhistle('short');
  canvas.focus({ preventScroll: true });
}

function setupSetPiece(kind, takerTeam, x, y) {
  input.cancelCharge();
  resetBallAt(ball, x, y);
  const teamPlayers = players.filter((p) => p.team === takerTeam);
  const taker = kind === 'GOAL KICK' ? teamPlayers[0] : (pickClosestDefender(teamPlayers, { x, y, vx: 0, vy: 0 }) ?? teamPlayers[4]);
  const inX = x <= WORLD.pitchLeft + 10 ? 1 : x >= WORLD.pitchRight - 10 ? -1 : 0;
  const inY = y <= WORLD.pitchTop + 10 ? 1 : y >= WORLD.pitchBottom - 10 ? -1 : 0;
  taker.x = clamp(x - inX * 14, WORLD.pitchLeft - 14, WORLD.pitchRight + 14);
  taker.y = clamp(y - inY * 14, WORLD.pitchTop - 14, WORLD.pitchBottom + 14);
  taker.vx = 0; taker.vy = 0;
  taker.facing = Math.atan2(WORLD.centerY - y, WORLD.centerX - x);

  for (const p of players) {
    if (p === taker) continue;
    p.vx = 0; p.vy = 0;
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
  match.phaseTimer = takerTeam === 'home' ? 0.5 : 0.6;
  match.setPieceInfo = { kind, takerTeam, taker, x, y };
  const club = takerTeam === 'home' ? match.homeClub : match.awayClub;
  commentary.emit('setpiece', { kind, club: club.name }, 2, 1.8, kind, '#38bdf8');
}

function triggerGoalScored(goalSide) {
  const rightAtk = match.homeAttackDir > 0 ? 'home' : 'away';
  const scoringTeam = goalSide === 'right' ? rightAtk : (rightAtk === 'home' ? 'away' : 'home');
  const scorer = ball.lastTouchPlayer;
  const entry = match.recordGoal(scoringTeam, scorer, ball.lastShotSpeedKmh, ball.lastShotCurled, goalSide, ball.shotTrajectory, ball.lastShotXg ?? 0.26);
  const scoringClub = scoringTeam === 'home' ? match.homeClub : match.awayClub;

  match.phase = 'goal';
  match.phaseTimer = 3.0;
  match.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
  goalFlash = 1.0;
  cameraTrauma = 1.0;
  hitStopTimer = 0.05;
  input.cancelCharge();
  for (const p of players) {
    p.celebratePhase = p.team === scoringTeam ? 1 : 0;
    p.isGoalScorer = Boolean(entry && p.team === scoringTeam && p.num === entry.num);
    p.defeatedDive = p.isKeeper && p.team !== scoringTeam && p.diveTimer > 0;
  }

  triggerCrowdGoalEruption(crowd, scoringTeam, 3.4);
  spawnGoalCelebration(particles, goalSide, scoringClub, rng);
  audio.playNetSwish();
  audio.playCrowdGoalRoar();
  ui.showGoalBanner(entry);
  commentary.emit('goal', {
    num: entry.num, player: entry.scorerName, club: scoringClub.name,
    kmh: entry.speedKmh, xg: formatXg(entry.xg), min: entry.minute,
    hs: match.score.home, as: match.score.away,
  }, 10, 3.4, 'GOAL!', '#ffd15c', 0);
}

function finishMatch() {
  match.phase = 'fulltime';
  input.cancelCharge();
  ui.showGoalBanner(null);
  audio.playWhistle('fulltime');
  const hs = match.score.home; const as = match.score.away;
  const winnerKey = match.penaltyScore
    ? (match.penaltyScore.home > match.penaltyScore.away ? 'home' : 'away')
    : (hs > as ? 'home' : as > hs ? 'away' : null);

  const winnerName = winnerKey === 'home' ? match.homeClub.name : winnerKey === 'away' ? match.awayClub.name : 'neither side';
  match.closingQuote = commentary.emit(
    winnerKey ? 'fulltime' : 'fulltime',
    {
      home: match.homeClub.name, away: match.awayClub.name, hs, as, winner: winnerName,
      hxg: formatXg(match.stats.xg.home), axg: formatXg(match.stats.xg.away),
    },
    10, 99, 'FULL TIME', '#ffd15c', winnerKey ? 0 : 2,
  );
  if (winnerKey) {
    triggerCrowdGoalEruption(crowd, winnerKey, 5.0);
    for (const p of players) p.celebratePhase = p.team === winnerKey ? 1 : 0;
  }
  ui.syncPhaseVisibility(players);
}

const ui = createUiController(match, {
  onSelectClub(side, clubId) {
    if (side === 'home') {
      match.homeClubId = clubId;
      if (match.awayClubId === clubId) match.awayClubId = CLUBS.find((c) => c.id !== clubId).id;
    } else {
      match.awayClubId = clubId;
      if (match.homeClubId === clubId) match.homeClubId = CLUBS.find((c) => c.id !== clubId).id;
    }
    if (match.phase === 'title') rebuildRosters();
  },
  onSelectFormation(id) { match.homeFormationId = id; if (match.phase === 'title') rebuildRosters(); },
  onSelectAtmosphere(id) { match.atmosphereId = id; rebuildStadiumCache(); },
  onSelectMode(id) {
    match.modeId = id;
    if (id === 'cup') { match.prepareCupBracket(); if (match.phase === 'title') rebuildRosters(); }
  },
  onSelectDifficulty(id) { match.difficultyId = id; },
  onSelectMentality(id) {
    match.mentalityId = id;
    const m = MENTALITIES[id];
    if (m && match.phase !== 'title') commentary.say(m.code, `Tactical shift: ${match.homeClub.name} move into ${m.label} shape.`, id === 'press' ? '#f87171' : '#38bdf8', 2, 1.8);
  },
  onToggleCamera() { match.cameraMode = match.cameraMode === 'full' ? 'tv' : 'full'; },
  onToggleSound() { audio.toggle(); },
  onTogglePause() {
    if (['playing', 'kickoff', 'setpiece', 'penalty'].includes(match.phase)) {
      match.previousPhase = match.phase; match.phase = 'paused'; input.cancelCharge(); ui.syncPhaseVisibility(players);
    } else if (match.phase === 'paused') {
      match.phase = match.previousPhase; ui.syncPhaseVisibility(players); canvas.focus({ preventScroll: true });
    }
  },
  onKickoff() { startNewMatch(false); },
  onStartSecondHalf() { startSecondHalf(); },
  onStartPenalties() { startPenaltyShootout(false); },
  onRestart() { startNewMatch(match.modeId === 'cup'); },
  onNextCupRound() { if (match.advanceCupRound()) startNewMatch(true); else startNewMatch(false); },
  onReturnTitle() {
    match.phase = 'title'; match.resetStats(); shootout.reset(); rebuildRosters();
    ui.showGoalBanner(null); ui.syncPhaseVisibility(players);
  },
});

const input = createInputController(canvas, {
  isGameplayActive: () => ['playing', 'kickoff', 'setpiece', 'goal', 'penalty'].includes(match.phase),
  getCamera: () => camera,
  onUserGesture: () => audio.unlock(),
  onEscape: () => {
    if (['playing', 'kickoff', 'setpiece', 'penalty', 'paused'].includes(match.phase)) {
      if (match.phase === 'paused') match.phase = match.previousPhase;
      else { match.previousPhase = match.phase; match.phase = 'paused'; input.cancelCharge(); }
      ui.syncPhaseVisibility(players);
    }
  },
  onToggleSound: () => audio.toggle(),
  onToggleCamera: () => { match.cameraMode = match.cameraMode === 'full' ? 'tv' : 'full'; },
  onMentality: (id) => { match.mentalityId = id; },
  onConfirmOverlay: () => {
    if (match.phase === 'title') startNewMatch(false);
    else if (match.phase === 'halftime') startSecondHalf();
    else if (match.phase === 'paused') { match.phase = match.previousPhase; ui.syncPhaseVisibility(players); }
    else if (match.phase === 'fulltime') {
      if (match.modeId === 'cup' && match.score.home > match.score.away && match.advanceCupRound()) startNewMatch(true);
      else startNewMatch(false);
    }
  },
});

function stepPenaltyMode(dt) {
  const home = players.filter((p) => p.team === 'home');
  const away = players.filter((p) => p.team === 'away');
  const isHomeKick = shootout.turnTeam === 'home';
  const kickerPool = isHomeKick ? home.slice(1) : away.slice(1);
  const kicker = kickerPool[shootout.kickerIdx[shootout.turnTeam] % kickerPool.length];
  const keeper = isHomeKick ? away[0] : home[0];
  const ist = input.state;

  if (shootout.stage === 'ready') {
    shootout.setTargetFromInput(ist.moveY, ist.moveX, ist.mouseWorldY, ist.mouseActive, dt);
    if (isHomeKick) {
      input.stepCharge(dt, kicker, 1);
      if (ist.queuedShotRelease || ist.queuedPass) {
        const power = ist.queuedShotRelease ? ist.queuedShotRelease.power : 0.72;
        const curl = ist.queuedShotRelease ? ist.queuedShotRelease.curl : 0;
        kicker.x = shootout.spotX - 18;
        const res = kickPowerShot(kicker, ball, WORLD.pitchRight - shootout.spotX + 20, shootout.aimY - shootout.spotY, power, curl * 0.45, rng, match, [keeper], 1, true);
        spawnTurfKickBurst(particles, res.x, res.y, res.angle, 0.85, rng);
        audio.playKick(power, res.curled);
        // AI keeper guesses a corner based on difficulty
        const diff = DIFFICULTIES[match.difficultyId] ?? DIFFICULTIES.pro;
        const guessY = rng.next() < diff.keeperReact * 0.48
          ? shootout.aimY
          : WORLD.centerY + (rng.next() < 0.5 ? -44 : 44);
        triggerKeeperDive(keeper, guessY, -1);
        shootout.stage = 'flight';
        shootout.stageTimer = 0;
      }
    } else {
      shootout.stageTimer += dt;
      // User can lock dive with Space / Click, or auto-strike after 2.2s
      if (ist.queuedPass || ist.queuedTackle || ist.queuedShotRelease || shootout.stageTimer >= 2.2) {
        const aiTargetY = WORLD.centerY + rng.range(-WORLD.goalHalfH + 10, WORLD.goalHalfH - 10);
        kicker.x = shootout.spotX - 18;
        const res = kickPowerShot(kicker, ball, WORLD.pitchRight - shootout.spotX + 20, aiTargetY - shootout.spotY, rng.range(0.62, 0.84), rng.range(-0.35, 0.35), rng, match, [keeper], 1, true);
        spawnTurfKickBurst(particles, res.x, res.y, res.angle, 0.8, rng);
        audio.playKick(0.76, false);
        triggerKeeperDive(keeper, shootout.keeperDiveTargetY, -1);
        shootout.stage = 'flight';
        shootout.stageTimer = 0;
      }
    }
    input.clearEdges();
    return;
  }

  if (shootout.stage === 'flight') {
    shootout.stageTimer += dt;
    stepPlayerLocomotion(keeper, 0, 0, false, dt, 0.2, 1.05);
    const be = stepBallPhysics(ball, nets, dt, true);
    recordBallTrail(particles, ball);

    // Keeper save check
    const dist = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
    if (!ball.inGoalSide && dist <= 32 && ball.z <= 44 && ball.vx > 80) {
      ball.vx = -ball.vx * 0.38;
      ball.vy += (ball.y < WORLD.centerY ? -140 : 140);
      ball.vz = 95;
      audio.playKick(0.6, false);
      pushCallout(callouts, 'SAVED!', keeper.x, keeper.y, '#38bdf8', 1.4, 58);
      commentary.emit('penalty', { keeper: keeper.name }, 6, 2.2, 'SAVE!', '#38bdf8', 3);
      triggerCrowdExcitement(crowd, 0.94);
      shootout.recordKick('save');
      return;
    }

    for (const ev of be) {
      if (ev.type === 'goal') {
        const club = isHomeKick ? match.homeClub : match.awayClub;
        spawnGoalCelebration(particles, 'right', club, rng);
        triggerCrowdGoalEruption(crowd, shootout.turnTeam, 1.8);
        audio.playNetSwish();
        audio.playCrowdGoalRoar();
        goalFlash = 0.85;
        cameraTrauma = 0.7;
        pushCallout(callouts, 'GOAL!', WORLD.pitchRight - 28, ball.y, '#ffd15c', 1.4, 62);
        commentary.emit('penalty', { player: kicker.name }, 6, 2.2, 'GOAL!', '#ffd15c', 2);
        shootout.recordKick('goal');
        return;
      }
      if (ev.type === 'post') {
        spawnPostSparks(particles, ev.x, ev.y, rng);
        audio.playPostClang();
      }
      if (ev.type === 'out_end' || ev.type === 'out_side') {
        pushCallout(callouts, 'MISS!', WORLD.pitchRight - 36, WORLD.centerY, '#f87171', 1.3, 56);
        commentary.emit('penalty', {}, 6, 2.0, 'MISS', '#f87171', 4);
        shootout.recordKick('miss');
        return;
      }
    }
    if (shootout.stageTimer > 1.8) shootout.recordKick('miss');
    return;
  }

  if (shootout.stage === 'result') {
    stepBallPhysics(ball, nets, dt, false);
    shootout.stageTimer -= dt;
    if (shootout.stageTimer <= 0) {
      const finished = shootout.advanceTurn();
      if (finished) {
        match.penaltyScore = { ...shootout.score };
        finishMatch();
      } else {
        positionPenaltyActors();
      }
    }
  }
}

function handleUserActions(homePlayers, awayPlayers) {
  const ist = input.state;
  if (!controlled) return;
  const getAim = () => {
    if (Math.hypot(ist.moveX, ist.moveY) > 0.1) return normalize2(ist.moveX, ist.moveY);
    if (ist.mouseActive && ist.mouseWorldX !== null) return normalize2(ist.mouseWorldX - controlled.x, ist.mouseWorldY - controlled.y);
    return { x: Math.cos(controlled.facing), y: Math.sin(controlled.facing) };
  };

  if (ist.queuedSwitch && ball.owner !== controlled) {
    const next = pickClosestDefender(homePlayers, ball, controlled);
    if (next) controlled = next;
  }

  const hasBall = ball.owner === controlled;
  const nearLoose = !ball.owner && Math.hypot(controlled.x - ball.x, controlled.y - ball.y) < 42 && ball.z < 26;

  if (ist.queuedShotRelease && (hasBall || nearLoose)) {
    const req = ist.queuedShotRelease;
    const res = kickPowerShot(controlled, ball, req.aimX, req.aimY, req.power, req.curl, rng, match, awayPlayers, match.homeAttackDir);
    spawnTurfKickBurst(particles, res.x, res.y, res.angle, 0.55 + res.power * 0.6, rng);
    if (res.sweetSpot) spawnStrikeShockRing(particles, res.x, res.y, 6, '#ffd15c');
    audio.playKick(res.power, res.curled);
    triggerCrowdExcitement(crowd, 0.74 + res.power * 0.24);
    commentary.emit(res.curled ? 'curlShot' : 'shot', { player: controlled.name, num: controlled.num, kmh: res.kmh, xg: formatXg(res.xg) }, 5, 2.4, 'SHOT', '#ffd15c');
    if (res.sweetSpot) {
      hitStopTimer = 0.032;
      cameraTrauma = Math.max(cameraTrauma, 0.44);
      pushCallout(callouts, `${res.kmh} KM/H${res.curled ? ' CURL' : ''} · ${formatXg(res.xg)} xG`, controlled.x, controlled.y, '#ffd15c', 1.35, 62);
    } else if (res.curled) {
      pushCallout(callouts, `${res.kmh} KM/H CURVE`, controlled.x, controlled.y, '#bae6fd', 1.05, 58);
    }
  } else if (ist.queuedLob && (hasBall || nearLoose)) {
    const aim = getAim();
    const target = chooseBestPassTarget(controlled, homePlayers, awayPlayers, aim.x, aim.y, match.homeAttackDir);
    const dx = target ? target.x + match.homeAttackDir * 44 - controlled.x : aim.x * 260;
    const dy = target ? target.y + target.vy * 0.2 - controlled.y : aim.y * 260;
    const kick = kickLoftedThroughBall(controlled, ball, dx, dy, Math.hypot(dx, dy), rng, match);
    spawnTurfKickBurst(particles, kick.x, kick.y, kick.angle, 0.45, rng);
    audio.playKick(0.55, false);
    pushCallout(callouts, 'THROUGH LOB', controlled.x, controlled.y, '#bae6fd', 0.95, 56);
    commentary.emit('lob', { player: controlled.name, num: controlled.num }, 3, 2.1, 'LOB', '#bae6fd');
    if (target && !target.isKeeper) controlled = target;
  } else if (ist.queuedPass && (hasBall || nearLoose)) {
    const aim = getAim();
    const target = chooseBestPassTarget(controlled, homePlayers, awayPlayers, aim.x, aim.y, match.homeAttackDir);
    const dx = target ? target.x + target.vx * 0.18 - controlled.x : aim.x * 220;
    const dy = target ? target.y + target.vy * 0.18 - controlled.y : aim.y * 220;
    const kick = kickGroundPass(controlled, ball, target, dx, dy, null, false, rng, match);
    spawnTurfKickBurst(particles, kick.x, kick.y, kick.angle, 0.25, rng);
    audio.playKick(0.32, false);
    if (rng.next() < 0.45) commentary.emit('pass', { player: controlled.name, num: controlled.num, club: match.homeClub.code, away: match.awayClub.code }, 1, 2.2, 'LIVE', '#22c55e');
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

function stepFixed(dt) {
  animTime += dt;
  cameraTrauma = Math.max(0, cameraTrauma - dt * 2.1);
  goalFlash = Math.max(0, goalFlash - dt * 0.88);
  commentary.step(dt);

  if (match.phase === 'paused') return;
  if (hitStopTimer > 0) { hitStopTimer = Math.max(0, hitStopTimer - dt); stepParticles(particles, dt * 0.35); return; }

  stepGoalNetMesh(nets.left, dt);
  stepGoalNetMesh(nets.right, dt);
  stepParticles(particles, dt);
  stepCallouts(callouts, dt);
  stepStadiumCrowd(crowd, ball, dt);
  audio.updateCrowdBed(crowd.excitement);

  if (match.phase === 'penalty') { stepPenaltyMode(dt); updateCamera(dt); return; }

  const isTitleDemo = match.phase === 'title';

  if (match.phase === 'kickoff') {
    match.phaseTimer -= dt;
    const early = match.kickoffTeam === 'home' && (Math.hypot(input.state.moveX, input.state.moveY) > 0.1 || input.state.queuedPass || input.state.shotCharging);
    if (match.phaseTimer <= 0 || early) {
      match.phase = 'playing';
      const starter = players.filter((p) => p.team === match.kickoffTeam);
      ball.owner = starter[6];
      if (match.kickoffTeam === 'home') controlled = starter[6];
    }
    updateCamera(dt);
    return;
  }

  if (match.phase === 'setpiece') {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0 && match.setPieceInfo) {
      const { taker, takerTeam, kind } = match.setPieceInfo;
      const mates = players.filter((p) => p.team === takerTeam);
      const opps = players.filter((p) => p.team !== takerTeam);
      const dir = takerTeam === 'home' ? match.homeAttackDir : -match.homeAttackDir;
      const target = chooseBestPassTarget(taker, mates, opps, WORLD.centerX - taker.x, WORLD.centerY - taker.y, dir);
      const dx = target ? target.x - taker.x : WORLD.centerX - taker.x;
      const dy = target ? target.y - taker.y : WORLD.centerY - taker.y;
      const kick = kind === 'CORNER'
        ? kickLoftedThroughBall(taker, ball, dx, dy, Math.hypot(dx, dy), rng, match)
        : kickGroundPass(taker, ball, target, dx, dy, 465, false, rng, match);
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
    stepBallPhysics(ball, nets, dt, false);
    recordBallTrail(particles, ball);
    for (const p of players) {
      if (p.celebratePhase > 0) {
        const tx = clamp(WORLD.centerX + (ball.inGoalSide === 'right' ? 210 : -210), WORLD.pitchLeft + 90, WORLD.pitchRight - 90);
        const ty = WORLD.centerY + (p.index - 3) * 32;
        stepPlayerLocomotion(p, tx - p.x, ty - p.y, false, dt, 0.2, 0.78);
      } else {
        stepPlayerLocomotion(p, 0, 0, false, dt, 0.2, 0.5);
      }
    }
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      ui.showGoalBanner(null);
      for (const p of players) { p.celebratePhase = 0; p.isGoalScorer = false; p.defeatedDive = false; }
      if (match.half === 3) { finishMatch(); return; }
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
    for (const p of players) {
      if (p.celebratePhase > 0) stepPlayerLocomotion(p, Math.sin(animTime * 2 + p.index) * 0.4, Math.cos(animTime * 2 + p.index) * 0.4, false, dt, 0, 0.35);
    }
    updateCamera(dt);
    return;
  }

  const homePlayers = players.filter((p) => p.team === 'home');
  const awayPlayers = players.filter((p) => p.team === 'away');
  const diff = DIFFICULTIES[match.difficultyId] ?? DIFFICULTIES.pro;
  const mentality = MENTALITIES[match.mentalityId] ?? MENTALITIES.balanced;

  if (!isTitleDemo) {
    match.elapsedInHalf += dt;
    match.totalElapsed += dt;
    staminaSampleAccum += dt;
    if (staminaSampleAccum >= 0.5) { staminaSampleAccum -= 0.5; match.recordStaminaSample(players); }
    if (ball.owner) match.recordPossession(ball.owner.team, dt);
    else if (ball.lastTouchTeam) match.recordPossession(ball.lastTouchTeam, dt * 0.45);

    if (match.half === 1 && match.elapsedInHalf >= match.mode.halfDuration) {
      match.phase = 'halftime';
      input.cancelCharge();
      audio.playWhistle('halftime');
      const poss = match.possessionPct();
      commentary.emit('halftime', { home: match.homeClub.code, away: match.awayClub.code, hs: match.score.home, as: match.score.away, hxg: formatXg(match.stats.xg.home), axg: formatXg(match.stats.xg.away), poss: poss.home }, 8, 5, 'HALF TIME', '#ffd15c');
      ui.syncPhaseVisibility(players);
      return;
    }
    if (match.half === 2 && match.elapsedInHalf >= match.mode.halfDuration) {
      if (match.modeId === 'cup' && match.score.home === match.score.away) {
        startPenaltyShootout(true);
        return;
      }
      finishMatch();
      return;
    }

    if (ball.owner && ball.owner.team === 'home' && !ball.owner.isKeeper) controlled = ball.owner;
    else if (!controlled || controlled.isKeeper) controlled = pickClosestDefender(homePlayers, ball);
    if (ball.owner?.team !== 'home' && controlled) {
      const near = pickClosestDefender(homePlayers, ball);
      if (near && near !== controlled && Math.hypot(near.x - ball.x, near.y - ball.y) + 88 < Math.hypot(controlled.x - ball.x, controlled.y - ball.y) && !input.state.shotCharging) {
        controlled = near;
      }
    }

    input.stepCharge(dt, controlled, match.homeAttackDir);
    handleUserActions(homePlayers, awayPlayers);

    if (controlled && ball.owner === controlled) {
      const ax = Math.hypot(input.state.moveX, input.state.moveY) > 0.1 ? input.state.moveX : (input.state.mouseActive && input.state.mouseWorldX !== null ? input.state.mouseWorldX - controlled.x : Math.cos(controlled.facing));
      const ay = Math.hypot(input.state.moveX, input.state.moveY) > 0.1 ? input.state.moveY : (input.state.mouseActive && input.state.mouseWorldY !== null ? input.state.mouseWorldY - controlled.y : Math.sin(controlled.facing));
      passTarget = chooseBestPassTarget(controlled, homePlayers, awayPlayers, ax, ay, match.homeAttackDir);
    } else {
      passTarget = null;
    }
  }

  const noopMatch = { recordPassAttempt() {}, recordPassComplete() {}, recordShot() {}, recordTackle() {}, recordSave() {} };
  const aiEvents = updateTeamTacticsAi({
    players, ball, controlledPlayer: controlled, teamPressActive: !isTitleDemo && input.state.teamPress,
    homeFormationId: match.homeFormationId, awayFormationId: match.awayFormationId,
    homeMentalityId: match.mentalityId, homeAttackDir: match.homeAttackDir,
    difficultyId: match.difficultyId, demoMode: isTitleDemo, dt, rng, match: isTitleDemo ? noopMatch : match,
  });

  if (!isTitleDemo) {
    for (const ev of aiEvents) {
      if (ev.type === 'pass' || ev.type === 'lob') {
        spawnTurfKickBurst(particles, ev.x, ev.y, ev.angle, ev.type === 'lob' ? 0.4 : 0.2, rng);
        audio.playKick(ev.type === 'lob' ? 0.5 : 0.28, false);
      } else if (ev.type === 'shot') {
        spawnTurfKickBurst(particles, ev.x, ev.y, ev.angle, 0.65, rng);
        audio.playKick(ev.power ?? 0.72, ev.curled);
        triggerCrowdExcitement(crowd, 0.8);
        commentary.emit(ev.curled ? 'curlShot' : 'shot', { player: ev.player.name, num: ev.player.num, kmh: ev.kmh, xg: formatXg(ev.xg) }, 4, 2.2, 'SHOT', '#f87171');
      } else if (ev.type === 'tackle_start') {
        spawnSlideSkid(particles, ev.x, ev.y, ev.player.tackleDx, ev.player.tackleDy, rng);
        audio.playSlideTackle();
      }
    }
  }

  for (const p of players) {
    const df = ball.owner === p ? PHYSICS.dribbleSpeedMult : 1;
    if (!isTitleDemo && p === controlled) {
      stepPlayerLocomotion(p, input.state.moveX, input.state.moveY, input.state.sprint, dt, mentality.staminaSave, df * (input.state.shotCharging ? 0.72 : 1));
    } else {
      const dx = p.desiredX - p.x; const dy = p.desiredY - p.y; const d = Math.hypot(dx, dy);
      const ss = p.isKeeper ? (p.team === 'home' ? 0.96 : diff.keeperSpeed) : (p.team === 'home' ? 0.96 : diff.aiSpeedMult) * df;
      stepPlayerLocomotion(p, d > 6 ? dx / d : 0, d > 6 ? dy / d : 0, p.desiredSprint && d > 18, dt, p.team === 'home' ? mentality.staminaSave : 1, ss);
    }
    if (p.tackleTimer > 0 && rng.next() < 0.45) spawnSlideSkid(particles, p.x, p.y, p.tackleDx, p.tackleDy, rng);
  }

  resolvePlayerCollisions(players);
  const ballEvents = stepBallPhysics(ball, nets, dt, !isTitleDemo);
  recordBallTrail(particles, ball);

  for (const ev of ballEvents) {
    if (ev.type === 'bounce') audio.playBounce(ev.strength);
    else if (ev.type === 'post') {
      spawnPostSparks(particles, ev.x, ev.y, rng);
      audio.playPostClang();
      cameraTrauma = Math.max(cameraTrauma, 0.56);
      hitStopTimer = 0.032;
      triggerCrowdExcitement(crowd, 0.94);
      if (!isTitleDemo) {
        pushCallout(callouts, 'WOODWORK!', ev.x, ev.y, '#fef08a', 1.3, 62);
        commentary.emit('post', { club: ball.lastTouchTeam === 'home' ? match.homeClub.name : match.awayClub.name }, 6, 2.4, 'POST!', '#fef08a');
      }
    } else if (ev.type === 'goal' && !isTitleDemo) {
      triggerGoalScored(ev.side);
      return;
    } else if (ev.type === 'out_side' && !isTitleDemo) {
      setupSetPiece('THROW-IN', ball.lastTouchTeam === 'home' ? 'away' : 'home', ev.x, ev.y);
      return;
    } else if (ev.type === 'out_end' && !isTitleDemo) {
      const leftDef = match.homeAttackDir > 0 ? 'home' : 'away';
      const def = ev.end === 'left' ? leftDef : (leftDef === 'home' ? 'away' : 'home');
      const atk = def === 'home' ? 'away' : 'home';
      if (ev.overBar) pushCallout(callouts, 'OVER THE BAR', ev.end === 'left' ? WORLD.pitchLeft + 55 : WORLD.pitchRight - 55, WORLD.centerY - 40, '#cbd5e1', 1.1, 66);
      if (ball.lastTouchTeam === def) {
        setupSetPiece('CORNER', atk, ev.end === 'left' ? WORLD.pitchLeft + 6 : WORLD.pitchRight - 6, ev.y < WORLD.centerY ? WORLD.pitchTop + 6 : WORLD.pitchBottom - 6);
      } else {
        setupSetPiece('GOAL KICK', def, ev.end === 'left' ? WORLD.pitchLeft + WORLD.goalAreaDepth - 6 : WORLD.pitchRight - WORLD.goalAreaDepth + 6, WORLD.centerY);
      }
      return;
    }
  }

  const touches = updateBallPossessionAndTackles(players, ball, isTitleDemo ? noopMatch : match, rng, match.homeAttackDir);
  if (!isTitleDemo) {
    for (const te of touches) {
      if (te.type === 'save_parry') {
        audio.playKick(0.62, false);
        triggerCrowdExcitement(crowd, 0.92);
        cameraTrauma = Math.max(cameraTrauma, 0.32);
        pushCallout(callouts, 'GREAT SAVE!', te.x, te.y, '#38bdf8', 1.3, 62);
        commentary.emit('save', { keeper: te.keeper.name, club: te.keeper.club.code }, 6, 2.4, 'SAVE!', '#38bdf8');
      } else if (te.type === 'tackle_win') {
        audio.playKick(0.35, false);
        pushCallout(callouts, 'CLEAN TACKLE', te.x, te.y, '#4ade80', 0.95, 52);
        commentary.emit('tackle', { player: te.by.name, num: te.by.num }, 3, 2.0, 'TACKLE', '#4ade80');
      } else if (te.type === 'block') {
        audio.playKick(0.45, false);
      }
    }
  }
  updateCamera(dt);
}

function updateCamera(dt) {
  let tz = 1.0; let tx = WORLD.centerX; let ty = WORLD.centerY;
  const bp = project(ball.x, ball.y, 0);
  if (match.phase === 'penalty') {
    tz = 1.14; tx = 710; ty = 408;
  } else if (match.cameraMode === 'tv' && ['playing', 'setpiece', 'goal'].includes(match.phase)) {
    tz = match.phase === 'goal' ? 1.16 : 1.11;
    tx = clamp(lerp(WORLD.centerX, bp.x, 0.36), 555, 725);
    ty = clamp(lerp(WORLD.centerY, bp.y, 0.24), 360, 440);
  }
  const b = 1 - Math.exp(-5.2 * dt);
  camera.zoom = lerp(camera.zoom, tz, b);
  camera.cx = lerp(camera.cx, tx, b);
  camera.cy = lerp(camera.cy, ty, b);
}

function renderFrame() {
  ctx.save();
  ctx.fillStyle = '#050a14';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  const shake = cameraTrauma * cameraTrauma * 8.5;
  const sx = shake > 0.1 ? Math.sin(animTime * 61) * shake : 0;
  const sy = shake > 0.1 ? Math.cos(animTime * 73) * shake : 0;

  ctx.translate(WORLD.centerX + sx, WORLD.centerY + sy);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.cx, -camera.cy);

  // 1. Cached 2.5D Stadium Sky, Steel Roof Canopy, Floodlight Pylons, Grandstands & Foreshortened Mowed Pitch
  ctx.drawImage(stadiumSurface, 0, 0);

  // 2. Live Glowing Roof Jumbotron Scoreboard & 4-Sided LED Perimeter Ribbons
  const celTeam = match.phase === 'goal' ? match.lastGoal?.team : null;
  renderStadiumJumbotron(ctx, match, animTime, Boolean(celTeam));
  render4SidedLedBoards(ctx, animTime, celTeam, match.homeClub, match.awayClub);

  // 3. Far North, West & East Living Multi-Tier Spectators (waving flags/scarves!)
  renderStadiumCrowdBack(ctx, crowd, match.homeClub, match.awayClub);

  // 4. Projected Slide-Tackle Skid Marks & 3D Corner Flags
  renderSkidDecals25D(ctx, particles);
  renderCornerFlags25D(ctx, animTime);

  // 5. Left & Right 3D Goal Bases + Deformable Back Net Curtains
  renderGoalBackBase25D(ctx, nets.left);
  renderGoalBackBase25D(ctx, nets.right);

  // 6. Tactical Passing Triangles, Curved Shot Preview & Penalty Crosshair
  if (match.phase !== 'title') {
    renderTacticalGuides25D(ctx, { controlled, ball, passTarget, input: input.state, players, teamPressActive: input.state.teamPress, phase: match.phase, shootout });
  }

  // 7. 3D Broadcast Goal Replay Trajectory Arc + Ground Shadow Arc
  if (match.phase === 'goal' && match.lastGoal?.trajectory?.length > 2) {
    renderGoalReplayArc25D(ctx, match.lastGoal.trajectory, animTime);
  }

  // 8. 3D Curved Ball Comet Ribbon + Projected Turf Shadow Ribbon
  renderBallTrail25D(ctx, particles);

  // 9. Depth-sorted Upright 7v7 Athletes & 3D Football (exact y painter's order!)
  const ballDrawnInsideGoal = Boolean(ball.inGoalSide);
  if (ballDrawnInsideGoal) renderSoccerBall25D(ctx, ball);

  const sorted = [...players].sort((a, b) => a.y - b.y);
  let ballDrawn = ballDrawnInsideGoal;
  for (const p of sorted) {
    if (!ballDrawn && ball.z < 18 && ball.y < p.y) {
      renderSoccerBall25D(ctx, ball);
      ballDrawn = true;
    }
    const isCtrl = match.phase !== 'title' && p === controlled;
    renderUprightAthlete25D(ctx, p, isCtrl, ball.owner === p, animTime, match.phase !== 'title' && match.phase !== 'fulltime', isCtrl && input.state.shotCharging ? input.state.shotCharge : 0);
  }
  if (!ballDrawn) renderSoccerBall25D(ctx, ball);

  // 10. Upright 3D Goal Front Crossbars, Posts & Spring-Mass Roof/Side Nets
  renderSpringGoalNet25D(ctx, nets.left);
  renderSpringGoalNet25D(ctx, nets.right);

  // 11. Near South Foreground Crowd Silhouettes (jump & wave scarves/flags on GOAL!)
  renderStadiumCrowdForeground(ctx, crowd, match.homeClub, match.awayClub);

  // 12. Volumetric Night Floodlight Shafts, Anamorphic Lens Flares & Optional Storm Rain
  renderAtmosphericFloodlights(ctx, match.atmosphere, animTime, goalFlash, animTime);

  // 13. Full-Stadium 4-Stand Goal Confetti, Corner Pyro Plumes & 72 Camera Flash Starbursts
  renderParticles25D(ctx, particles);

  // 14. Floating Kinetic Callouts & Aim Reticle
  renderCallouts25D(ctx, callouts);
  if ((match.phase === 'playing' || match.phase === 'penalty') && input.state.mouseActive) {
    renderMouseAimReticle25D(ctx, input.state.mouseWorldX, input.state.mouseWorldY, input.state.shotCharging, input.state.shotCharge);
  }

  ctx.restore();

  // 15. Subtle Broadcast Vignette & Dead-Center 2D Tactical Radar Minimap
  renderStadiumVignette(ctx, goalFlash);
  if (['playing', 'kickoff', 'setpiece', 'goal', 'penalty'].includes(match.phase)) {
    renderTacticalRadar(ctx, players, ball, controlled, match.homeClub, match.awayClub);
  }

  ui.updateLiveHud(controlled, input.state, audio.enabled, commentary, shootout);
}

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

showcaseFrozen = applyShowcaseQuery({
  match, ball, particles, callouts, crowd, commentary, rng, input,
  startNewMatch, rebuildRosters, finishMatch, stepFixed,
  getPlayers: () => players,
  setControlled: (p) => { controlled = p; },
  setPassTarget: (p) => { passTarget = p; },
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
      if (p.diveTimer > 0 || p.tackleTimer > 0) stepPlayerLocomotion(p, 0, 0, false, dt, 1, 1);
      else p.stridePhase += Math.hypot(p.vx, p.vy) * dt * 0.05;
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

window.__APEX_GAME__ = {
  getState: () => ({
    phase: match.phase, half: match.half, clock: match.formatClock(),
    score: { ...match.score }, xg: { ...match.stats.xg },
    penaltyScore: shootout.active ? { ...shootout.score } : match.penaltyScore,
    atmosphere: match.atmosphereId, formation: match.homeFormationId,
    commentary: commentary.current,
    ball: { x: Math.round(ball.x), y: Math.round(ball.y), z: Number(ball.z.toFixed(1)), inGoalSide: ball.inGoalSide },
    netRipple: { left: Number(nets.left.rippleIntensity.toFixed(2)), right: Number(nets.right.rippleIntensity.toFixed(2)) },
    playersCount: players.length,
  }),
};

let lastTs = performance.now();
let accumulator = 0;
function mainLoop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
  lastTs = now;
  if (!showcaseFrozen) {
    accumulator += dt;
    while (accumulator >= PHYSICS.fixedDt) { stepFixed(PHYSICS.fixedDt); accumulator -= PHYSICS.fixedDt; }
  }
  renderFrame();
  requestAnimationFrame(mainLoop);
}
requestAnimationFrame(mainLoop);
