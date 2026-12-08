// Player entity creation, locomotion, stamina management, dribbling, passes, curved shots, tackles, and keeper dives.

import { FORMATIONS, PHYSICS, WORLD } from './config.js';
import { clamp, normalize2 } from './rng.js';
import { computeShotXg } from './xgModel.js';

export function buildTeamRoster(teamKey, club, formationId, attackDir) {
  const formation = FORMATIONS[formationId] ?? FORMATIONS.control;
  return club.roster.map((bio, idx) => {
    const role = formation.roles[idx] ?? 'CM';
    const anchor = formation.anchors[idx] ?? { x: 0.4, y: 0.5 };
    const pos = anchorToWorld(anchor, attackDir);
    return {
      id: `${teamKey}_${idx}`,
      index: idx,
      team: teamKey,
      isKeeper: idx === 0,
      role,
      num: bio.num,
      name: bio.name,
      skin: bio.skin,
      hair: bio.hair,
      hairStyle: bio.style ?? 'short',
      club,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      facing: attackDir > 0 ? 0 : Math.PI,
      stamina: 100,
      stridePhase: idx * 0.9,
      kickAnim: 0,
      tackleTimer: 0,
      tackleCooldown: 0,
      tackleDx: 0,
      tackleDy: 0,
      stunTimer: 0,
      diveTimer: 0,
      diveDx: 0,
      diveDy: 0,
      diveHoldTimer: 0,
      runForwardTimer: 0,
      celebratePhase: 0,
      aiThinkTimer: 0.08 * idx,
      desiredX: pos.x,
      desiredY: pos.y,
      desiredSprint: false,
      pressing: false,
      touchCooldown: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      passesCompleted: 0,
      tacklesWon: 0,
    };
  });
}

export function anchorToWorld(anchor, attackDir) {
  const nx = attackDir > 0 ? anchor.x : 1 - anchor.x;
  const ny = attackDir > 0 ? anchor.y : 1 - anchor.y;
  return {
    x: WORLD.pitchLeft + nx * WORLD.pitchWidth,
    y: WORLD.pitchTop + ny * WORLD.pitchHeight,
  };
}

export function placeKickoffLineup(players, formationHomeId, formationAwayId, homeAttackDir, kickoffTeam) {
  const fHome = FORMATIONS[formationHomeId] ?? FORMATIONS.control;
  const fAway = FORMATIONS[formationAwayId] ?? FORMATIONS.counter;

  for (const p of players) {
    const dir = p.team === 'home' ? homeAttackDir : -homeAttackDir;
    const form = p.team === 'home' ? fHome : fAway;
    const raw = form.anchors[p.index] ?? { x: 0.35, y: 0.5 };
    const safeNx = Math.min(raw.x * 0.72, 0.43);
    const pos = anchorToWorld({ x: safeNx, y: raw.y }, dir);
    p.x = pos.x;
    p.y = pos.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = dir > 0 ? 0 : Math.PI;
    p.tackleTimer = 0;
    p.diveTimer = 0;
    p.diveHoldTimer = 0;
    p.stunTimer = 0;
    p.kickAnim = 0;
    p.pressing = false;
    p.runForwardTimer = 0;
    p.touchCooldown = 0;

    // 7v7 striker is index 6; support midfielder index 5
    if (p.index === 6) {
      if (p.team === kickoffTeam) {
        p.x = WORLD.centerX - dir * 20;
        p.y = WORLD.centerY;
      } else {
        p.x = WORLD.centerX - dir * (WORLD.centerCircleR + 20);
        p.y = WORLD.centerY;
      }
    } else if (p.index === 4 && p.team === kickoffTeam) {
      p.x = WORLD.centerX - dir * 56;
      p.y = WORLD.centerY + 46;
    }
  }
}

export function kickGroundPass(player, ball, targetPlayer, dirX, dirY, speedHint, isThrough, rng, match) {
  const n = normalize2(dirX, dirY);
  const fatigueErr = (1 - player.stamina / 100) * 0.065;
  const jitter = (rng.next() - 0.5) * fatigueErr;
  const angle = Math.atan2(n.y, n.x) + jitter;
  const dist = targetPlayer ? Math.hypot(targetPlayer.x - player.x, targetPlayer.y - player.y) : 230;
  const baseSpeed = speedHint ?? clamp(dist * 1.95 + 150, PHYSICS.passSpeedMin, PHYSICS.passSpeedMax);

  ball.owner = null;
  ball.x = player.x + Math.cos(angle) * (PHYSICS.playerRadius + 7);
  ball.y = player.y + Math.sin(angle) * (PHYSICS.playerRadius + 7);
  ball.z = isThrough ? 4 : 1;
  ball.vx = Math.cos(angle) * baseSpeed;
  ball.vy = Math.sin(angle) * baseSpeed;
  ball.vz = isThrough ? 44 : 10;
  ball.spinZ = (rng.next() - 0.5) * 0.5;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayer = player;
  ball.lastKickType = 'pass';
  ball.shotActive = false;
  ball.pickupLock = 0.14;
  ball.shotTrajectory.length = 0;
  player.touchCooldown = 0.24;
  player.kickAnim = 0.26;
  player.facing = angle;

  match.recordPassAttempt(player);
  return { x: ball.x, y: ball.y, speed: baseSpeed, angle };
}

export function kickLoftedThroughBall(player, ball, dirX, dirY, distHint, rng, match) {
  const n = normalize2(dirX, dirY);
  const angle = Math.atan2(n.y, n.x) + (rng.next() - 0.5) * 0.04;
  const speed = clamp((distHint ?? 290) * 1.5 + 135, 390, 565);

  ball.owner = null;
  ball.x = player.x + Math.cos(angle) * (PHYSICS.playerRadius + 8);
  ball.y = player.y + Math.sin(angle) * (PHYSICS.playerRadius + 8);
  ball.z = 5;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = PHYSICS.lobLiftZ;
  ball.spinZ = (rng.next() - 0.5) * 1.4;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayer = player;
  ball.lastKickType = 'lob';
  ball.shotActive = false;
  ball.pickupLock = 0.2;
  ball.shotTrajectory = [{ x: ball.x, y: ball.y, z: ball.z }];
  player.touchCooldown = 0.3;
  player.kickAnim = 0.32;
  player.facing = angle;
  // Trigger intelligent give-and-go forward sprint!
  player.runForwardTimer = 2.6;

  match.recordPassAttempt(player);
  return { x: ball.x, y: ball.y, speed, angle };
}

export function kickPowerShot(player, ball, dirX, dirY, power01, curlInput, rng, match, opponents = [], attackDir = 1, isPenalty = false) {
  const n = normalize2(dirX, dirY);
  const p = clamp(power01, 0.15, 1.0);
  const sweetSpot = p >= 0.65 && p <= 0.86;
  const clubMult = player.club.shot ?? 1;
  const staminaFactor = 0.88 + 0.12 * clamp(player.stamina / 100, 0, 1);

  const speed =
    (PHYSICS.shotSpeedMin + (PHYSICS.shotSpeedMax - PHYSICS.shotSpeedMin) * p) *
    clubMult *
    staminaFactor *
    (sweetSpot ? 1.07 : 1.0);

  const loftRatio = p > 0.88 ? p * 1.18 : p * 0.88;
  const liftZ = clamp(
    PHYSICS.shotLiftMin + (PHYSICS.shotLiftMax - PHYSICS.shotLiftMin) * loftRatio,
    PHYSICS.shotLiftMin,
    275,
  );

  const errScale = isPenalty ? 0.01 : ((sweetSpot ? 0.015 : 0.045) + (1 - player.stamina / 100) * 0.06);
  const angle = Math.atan2(n.y, n.x) + (rng.next() - 0.5) * errScale;
  const spin = clamp(curlInput, -1, 1) * (5.2 + p * 5.4);
  const curled = Math.abs(spin) > 2.4;
  const keeper = opponents.find((o) => o.isKeeper) ?? null;
  const xg = computeShotXg({ x: player.x, y: player.y, attackDir, opponents, keeper, power01: p, curled, isPenalty });

  ball.owner = null;
  ball.x = player.x + Math.cos(angle) * (PHYSICS.playerRadius + 8);
  ball.y = player.y + Math.sin(angle) * (PHYSICS.playerRadius + 8);
  ball.z = 4;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = liftZ;
  ball.spinZ = spin;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayer = player;
  ball.lastKickType = 'shot';
  ball.lastShotCurled = curled;
  ball.lastShotSpeedKmh = Math.round(speed * 0.145);
  ball.lastShotXg = xg;
  ball.lastShotOrigin = { x: player.x, y: player.y, team: player.team, player, xg };
  ball.shotActive = true;
  ball.pickupLock = 0.18;
  ball.shotTrajectory = [{ x: ball.x, y: ball.y, z: ball.z }];
  player.touchCooldown = 0.34;
  player.kickAnim = 0.38;
  player.facing = angle;
  player.stamina = Math.max(0, player.stamina - (isPenalty ? 0 : 7 + p * 8));

  if (!isPenalty) match.recordShot(player, player.x, player.y, ball.lastShotSpeedKmh, xg);
  return {
    x: ball.x,
    y: ball.y,
    speed,
    kmh: ball.lastShotSpeedKmh,
    xg,
    power: p,
    sweetSpot,
    curled,
    angle,
  };
}

export function startSlideTackle(player, dirX, dirY) {
  if (player.tackleTimer > 0 || player.tackleCooldown > 0 || player.stunTimer > 0 || player.isKeeper) {
    return false;
  }
  const n = normalize2(dirX, dirY);
  player.tackleTimer = PHYSICS.tackleDuration;
  player.tackleCooldown = PHYSICS.tackleCooldown;
  player.tackleDx = n.x;
  player.tackleDy = n.y;
  player.facing = Math.atan2(n.y, n.x);
  player.vx = n.x * PHYSICS.tackleSpeed;
  player.vy = n.y * PHYSICS.tackleSpeed;
  player.stamina = Math.max(0, player.stamina - PHYSICS.staminaDrainTackle);
  return true;
}

export function triggerKeeperDive(keeper, targetY, attackDir) {
  if (keeper.diveTimer > 0) return false;
  const dy = targetY - keeper.y;
  const sign = dy >= 0 ? 1 : -1;
  keeper.diveTimer = 0.44;
  keeper.diveDx = attackDir * 0.18;
  keeper.diveDy = sign;
  keeper.vx = keeper.diveDx * 160;
  keeper.vy = sign * clamp(Math.abs(dy) * 5.1, 155, 315);
  keeper.facing = Math.atan2(keeper.vy, attackDir * 0.55);
  return true;
}

export function stepPlayerLocomotion(player, moveX, moveY, wantSprint, dt, mentalityDrainMult, speedScale = 1) {
  if (player.kickAnim > 0) player.kickAnim = Math.max(0, player.kickAnim - dt);
  if (player.tackleCooldown > 0) player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  if (player.touchCooldown > 0) player.touchCooldown = Math.max(0, player.touchCooldown - dt);
  if (player.stunTimer > 0) player.stunTimer = Math.max(0, player.stunTimer - dt);
  if (player.runForwardTimer > 0) player.runForwardTimer = Math.max(0, player.runForwardTimer - dt);
  if (player.diveHoldTimer > 0) player.diveHoldTimer = Math.max(0, player.diveHoldTimer - dt);

  if (player.diveTimer > 0) {
    player.diveTimer = Math.max(0, player.diveTimer - dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.vx *= Math.pow(0.92, dt * 60);
    player.vy *= Math.pow(0.92, dt * 60);
    constrainPlayerToArena(player);
    return;
  }

  if (player.tackleTimer > 0) {
    player.tackleTimer = Math.max(0, player.tackleTimer - dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.vx *= Math.pow(0.91, dt * 60);
    player.vy *= Math.pow(0.91, dt * 60);
    constrainPlayerToArena(player);
    return;
  }

  if (player.stunTimer > 0) {
    player.vx *= Math.pow(0.84, dt * 60);
    player.vy *= Math.pow(0.84, dt * 60);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    constrainPlayerToArena(player);
    return;
  }

  const mag = Math.hypot(moveX, moveY);
  const activeMove = mag > 0.05;
  const nx = activeMove ? moveX / Math.max(mag, 1) : 0;
  const ny = activeMove ? moveY / Math.max(mag, 1) : 0;

  const canSprint = wantSprint && activeMove && player.stamina > 3;
  const fatigueScale = 0.68 + 0.32 * clamp(player.stamina / 100, 0, 1);
  const clubPace = player.club.pace ?? 1;
  const topSpeed =
    PHYSICS.baseSpeed *
    clubPace *
    speedScale *
    fatigueScale *
    (canSprint ? PHYSICS.sprintMult : 1);

  if (activeMove) {
    const targetVx = nx * topSpeed;
    const targetVy = ny * topSpeed;
    const blend = 1 - Math.exp(-PHYSICS.playerAccel * dt);
    player.vx += (targetVx - player.vx) * blend;
    player.vy += (targetVy - player.vy) * blend;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > 18) {
      const targetAngle = Math.atan2(player.vy, player.vx);
      let diff = targetAngle - player.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.facing += diff * Math.min(1, dt * 14);
      player.stridePhase += speed * dt * 0.068;
    }
  } else {
    const damp = Math.exp(-PHYSICS.playerFriction * dt);
    player.vx *= damp;
    player.vy *= damp;
    if (Math.hypot(player.vx, player.vy) < 4) {
      player.vx = 0;
      player.vy = 0;
    }
  }

  // Stamina drain & recovery rewards shaping moves over blind sprinting
  const stamTrait = player.club.stamina ?? 1;
  if (canSprint) {
    const drain = (PHYSICS.staminaDrainSprint * mentalityDrainMult) / stamTrait;
    player.stamina = Math.max(0, player.stamina - drain * dt);
  } else if (player.pressing && activeMove) {
    const drain = (PHYSICS.staminaDrainPress * mentalityDrainMult) / stamTrait;
    player.stamina = Math.max(0, player.stamina - drain * dt);
  } else if (activeMove) {
    player.stamina = Math.min(100, player.stamina + PHYSICS.staminaRegenWalk * stamTrait * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PHYSICS.staminaRegenIdle * stamTrait * dt);
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;
  constrainPlayerToArena(player);
}

function constrainPlayerToArena(player) {
  const padX = player.isKeeper ? 4 : 20;
  const padY = 18;
  player.x = clamp(player.x, WORLD.pitchLeft - padX, WORLD.pitchRight + padX);
  player.y = clamp(player.y, WORLD.pitchTop - padY, WORLD.pitchBottom + padY);
}

export function resolvePlayerCollisions(players) {
  const minSep = PHYSICS.playerRadius * 2 - 2;
  for (let i = 0; i < players.length; i++) {
    const a = players[i];
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dSq = dx * dx + dy * dy;
      if (dSq >= minSep * minSep || dSq < 1e-5) continue;
      const d = Math.sqrt(dSq);
      const overlap = (minSep - d) * 0.5;
      const nx = dx / d;
      const ny = dy / d;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
    }
  }
}

export function updateBallPossessionAndTackles(players, ball, match, rng, homeAttackDir) {
  const events = [];

  // Keep ball glued smoothly in front of its dribbler
  if (ball.owner) {
    const o = ball.owner;
    const reach = o.isKeeper ? 16 : PHYSICS.playerRadius + 7.5;
    const wobble = Math.sin(o.stridePhase * 1.4) * (Math.hypot(o.vx, o.vy) > 40 ? 2.2 : 0.3);
    const tx = o.x + Math.cos(o.facing) * (reach + wobble);
    const ty = o.y + Math.sin(o.facing) * (reach + wobble);
    ball.x += (tx - ball.x) * 0.55;
    ball.y += (ty - ball.y) * 0.55;
    ball.vx = o.vx;
    ball.vy = o.vy;

    // Check defensive tackles against the dribbler
    for (const def of players) {
      if (def.team === o.team || def.stunTimer > 0 || def.touchCooldown > 0) continue;
      const d = Math.hypot(def.x - ball.x, def.y - ball.y);
      const isSlide = def.tackleTimer > 0;
      const stealRadius = isSlide ? 26 : def.isKeeper ? 26 : 19;
      if (d < stealRadius) {
        const winChance = isSlide ? 0.9 : def.isKeeper ? 0.85 : 0.22;
        if (rng.next() < winChance) {
          o.stunTimer = isSlide ? 0.55 : 0.25;
          o.touchCooldown = 0.55;
          ball.owner = def;
          ball.lastTouchTeam = def.team;
          ball.lastTouchPlayer = def;
          ball.lastKickType = 'none';
          def.tacklesWon += 1;
          match.recordTackle(def.team);
          if (def.isKeeper) {
            def.diveHoldTimer = 0.55;
            def.saves += 1;
            match.recordSave(def.team);
          }
          events.push({ type: isSlide ? 'tackle_win' : 'steal', x: ball.x, y: ball.y, by: def, victim: o });
          break;
        }
      }
    }
    return events;
  }

  // Free ball pickup or goalkeeper shot save
  if (ball.pickupLock > 0 || ball.inGoalSide) return events;

  for (const p of players) {
    if (p.stunTimer > 0 || p.touchCooldown > 0) continue;
    const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);

    if (p.isKeeper) {
      const reach = p.diveTimer > 0 ? 31 : 24;
      const maxZ = p.diveTimer > 0 ? 42 : 34;
      if (dist <= reach && ball.z <= maxZ) {
        if (ball.shotActive && ball.lastTouchTeam !== p.team && ballSpeed > 260) {
          p.saves += 1;
          match.recordSave(p.team, ball.lastShotOrigin);
          if (ballSpeed > 520) {
            // Dramatic diving parry away from goal mouth!
            const ownAttackDir = p.team === 'home' ? homeAttackDir : -homeAttackDir;
            const parryY = ball.y < WORLD.centerY ? -1 : 1;
            ball.vx = ownAttackDir * clamp(ballSpeed * 0.36, 170, 290);
            ball.vy = parryY * (145 + rng.range(20, 110));
            ball.vz = 90 + rng.range(10, 60);
            ball.spinZ *= -0.4;
            ball.lastTouchTeam = p.team;
            ball.lastTouchPlayer = p;
            ball.lastKickType = 'save';
            ball.shotActive = false;
            ball.pickupLock = 0.16;
            p.touchCooldown = 0.35;
            events.push({ type: 'save_parry', x: ball.x, y: ball.y, keeper: p });
            return events;
          }
        }
        // Clean catch
        ball.owner = p;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        ball.z = 0;
        ball.spinZ = 0;
        ball.shotActive = false;
        ball.lastTouchTeam = p.team;
        ball.lastTouchPlayer = p;
        p.diveHoldTimer = 0.65;
        events.push({ type: 'save_catch', x: ball.x, y: ball.y, keeper: p });
        return events;
      }
      continue;
    }

    // Outfield interception / first touch
    const reach = p.tackleTimer > 0 ? 25 : PHYSICS.controlDist;
    if (dist <= reach && ball.z <= PHYSICS.controlMaxZ) {
      // Fast screamer deflects off defenders instead of sticking magically
      if (ball.shotActive && ball.lastTouchTeam !== p.team && ballSpeed > 560 && p.tackleTimer <= 0) {
        const deflectAngle = Math.atan2(ball.y - p.y, ball.x - p.x) + (rng.next() - 0.5) * 0.5;
        ball.vx = Math.cos(deflectAngle) * ballSpeed * 0.42;
        ball.vy = Math.sin(deflectAngle) * ballSpeed * 0.42;
        ball.vz = 65;
        ball.shotActive = false;
        ball.lastTouchTeam = p.team;
        ball.lastTouchPlayer = p;
        ball.pickupLock = 0.12;
        p.touchCooldown = 0.28;
        events.push({ type: 'block', x: ball.x, y: ball.y, by: p });
        return events;
      }

      if (ball.lastKickType === 'pass' || ball.lastKickType === 'lob') {
        if (ball.lastTouchTeam === p.team && ball.lastTouchPlayer !== p) {
          match.recordPassComplete(p.team, ball.lastTouchPlayer);
        }
      }
      ball.owner = p;
      ball.z = 0;
      ball.vz = 0;
      ball.spinZ = 0;
      ball.shotActive = false;
      ball.lastKickType = 'none';
      ball.lastTouchTeam = p.team;
      ball.lastTouchPlayer = p;
      if (p.tackleTimer > 0) {
        p.tacklesWon += 1;
        match.recordTackle(p.team);
      }
      events.push({ type: 'pickup', x: ball.x, y: ball.y, by: p });
      return events;
    }
  }

  return events;
}
