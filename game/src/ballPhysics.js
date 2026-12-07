// 3D football physics: elevation (z), gravity, bounce, Magnus curve swerve, goalposts, and net coupling.

import { PHYSICS, WORLD } from './config.js';
import { disturbGoalNet } from './netPhysics.js';
import { clamp } from './rng.js';

export function createBall() {
  return {
    x: WORLD.centerX,
    y: WORLD.centerY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spinZ: 0,       // horizontal curve spin (rad/s-like signed magnitude)
    rollAngleX: 0,
    rollAngleY: 0,
    owner: null,
    lastTouchTeam: null,
    lastTouchPlayer: null,
    lastKickType: 'none', // 'pass' | 'lob' | 'shot' | 'save' | 'clear' | 'none'
    lastShotSpeedKmh: 0,
    lastShotCurled: false,
    lastShotOrigin: null,
    shotActive: false,
    shotTrajectory: [],
    pickupLock: 0,
    inGoalSide: null, // 'left' | 'right' | null
    crossbarHitCooldown: 0,
  };
}

export function resetBallAt(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spinZ = 0;
  ball.owner = null;
  ball.lastKickType = 'none';
  ball.shotActive = false;
  ball.inGoalSide = null;
  ball.pickupLock = 0;
  ball.shotTrajectory.length = 0;
}

export function applyMagnusCurve(ball, dt) {
  const speedSq = ball.vx * ball.vx + ball.vy * ball.vy;
  if (speedSq < 900 || Math.abs(ball.spinZ) < 0.05) return;
  const speed = Math.sqrt(speedSq);
  // Perpendicular vector (-vy, vx) / speed scaled by spinZ and velocity.
  const airFactor = ball.z > 1 ? 1.25 : 0.65;
  const accel = ball.spinZ * speed * PHYSICS.magnusStrength * airFactor;
  const nx = -ball.vy / speed;
  const ny = ball.vx / speed;
  ball.vx += nx * accel * dt * 60;
  ball.vy += ny * accel * dt * 60;
  ball.spinZ *= Math.pow(PHYSICS.ballSpinDecay, dt * 60);
}

function collidePost(ball, postX, postY, events) {
  const dx = ball.x - postX;
  const dy = ball.y - postY;
  const minDist = PHYSICS.ballRadius + WORLD.postRadius;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq < 1e-6) return false;
  if (ball.z > WORLD.goalCrossbarZ + PHYSICS.ballRadius) return false;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = postX + nx * minDist;
  ball.y = postY + ny * minDist;

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const rest = 0.78;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
    ball.spinZ *= -0.5;
    if (ball.crossbarHitCooldown <= 0) {
      ball.crossbarHitCooldown = 0.2;
      events.push({ type: 'post', x: postX, y: postY, speed: Math.abs(vn) });
    }
  }
  return true;
}

export function stepBallPhysics(ball, nets, dt, allowScoring) {
  const events = [];
  if (ball.pickupLock > 0) ball.pickupLock = Math.max(0, ball.pickupLock - dt);
  if (ball.crossbarHitCooldown > 0) ball.crossbarHitCooldown = Math.max(0, ball.crossbarHitCooldown - dt);

  if (ball.owner) {
    ball.shotActive = false;
    const speed = Math.hypot(ball.owner.vx, ball.owner.vy);
    ball.rollAngleX += ball.owner.vx * dt * 0.11;
    ball.rollAngleY += ball.owner.vy * dt * 0.11;
    if (speed > 20) ball.z = Math.abs(Math.sin(ball.owner.stridePhase * 2)) * 1.4;
    else ball.z = 0;
    return events;
  }

  const prevX = ball.x;
  const prevY = ball.y;

  applyMagnusCurve(ball, dt);

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Vertical integration
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= PHYSICS.ballGravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 42) {
        ball.vz = -ball.vz * PHYSICS.ballBounce;
        ball.vx *= 0.91;
        ball.vy *= 0.91;
        events.push({ type: 'bounce', x: ball.x, y: ball.y, strength: clamp(Math.abs(ball.vz) / 220, 0.2, 1) });
      } else {
        ball.vz = 0;
      }
    }
  }

  const drag = ball.z > 0.5 ? PHYSICS.ballAirDrag : PHYSICS.ballGroundDrag;
  const dragPow = Math.pow(drag, dt * 60);
  ball.vx *= dragPow;
  ball.vy *= dragPow;

  if (Math.hypot(ball.vx, ball.vy) < 4 && ball.z <= 0) {
    ball.vx = 0;
    ball.vy = 0;
    ball.spinZ = 0;
    ball.shotActive = false;
  }

  ball.rollAngleX += ball.vx * dt * 0.12 + ball.spinZ * dt * 0.8;
  ball.rollAngleY += ball.vy * dt * 0.12;

  // Record replay curve points for active shots/lobs
  if (ball.lastKickType === 'shot' || ball.lastKickType === 'lob') {
    const lastPt = ball.shotTrajectory[ball.shotTrajectory.length - 1];
    if (!lastPt || Math.hypot(ball.x - lastPt.x, ball.y - lastPt.y) > 9) {
      ball.shotTrajectory.push({ x: ball.x, y: ball.y, z: ball.z });
      if (ball.shotTrajectory.length > 72) ball.shotTrajectory.shift();
    }
  }

  const goalTop = WORLD.centerY - WORLD.goalHalfH;
  const goalBot = WORLD.centerY + WORLD.goalHalfH;

  // Collide with the four physical goalposts
  collidePost(ball, WORLD.pitchLeft, goalTop, events);
  collidePost(ball, WORLD.pitchLeft, goalBot, events);
  collidePost(ball, WORLD.pitchRight, goalTop, events);
  collidePost(ball, WORLD.pitchRight, goalBot, events);

  const inMouthY = ball.y > goalTop + PHYSICS.ballRadius * 0.35 && ball.y < goalBot - PHYSICS.ballRadius * 0.35;

  // Crossbar bounce when crossing goal line right at crossbar height
  const crossedLeft = prevX >= WORLD.pitchLeft && ball.x < WORLD.pitchLeft;
  const crossedRight = prevX <= WORLD.pitchRight && ball.x > WORLD.pitchRight;
  if (inMouthY && (crossedLeft || crossedRight)) {
    const barDiff = Math.abs(ball.z - WORLD.goalCrossbarZ);
    if (barDiff < 7.5 && ball.crossbarHitCooldown <= 0) {
      ball.crossbarHitCooldown = 0.22;
      ball.vx = -ball.vx * 0.65;
      ball.vz = Math.abs(ball.vz) * 0.45 + 65;
      ball.x = crossedLeft ? WORLD.pitchLeft + 4 : WORLD.pitchRight - 4;
      events.push({ type: 'post', x: crossedLeft ? WORLD.pitchLeft : WORLD.pitchRight, y: ball.y, speed: Math.hypot(ball.vx, ball.vy) });
    }
  }

  // Goal detection & inside-net spring containment
  if (ball.inGoalSide === 'left' || (inMouthY && ball.x < WORLD.pitchLeft - PHYSICS.ballRadius * 0.45 && ball.z <= WORLD.goalCrossbarZ)) {
    if (!ball.inGoalSide && allowScoring) {
      ball.inGoalSide = 'left';
      ball.shotActive = false;
      disturbGoalNet(nets.left, ball.x - 10, ball.y, ball.vx * 0.9, ball.vy * 0.7, 72, 0.75);
      events.push({ type: 'goal', side: 'left', x: ball.x, y: ball.y, z: ball.z });
    }
    const backX = WORLD.pitchLeft - WORLD.goalDepth + PHYSICS.ballRadius;
    if (ball.x < backX) {
      disturbGoalNet(nets.left, backX, ball.y, ball.vx * 1.15, ball.vy * 0.8, 78, 0.95);
      ball.x = backX;
      ball.vx = -ball.vx * 0.24;
      ball.vy *= 0.55;
      events.push({ type: 'net', side: 'left', x: ball.x, y: ball.y });
    }
    if (ball.y < goalTop + PHYSICS.ballRadius) {
      disturbGoalNet(nets.left, ball.x, goalTop, ball.vx * 0.5, ball.vy, 54, 0.75);
      ball.y = goalTop + PHYSICS.ballRadius;
      ball.vy = Math.abs(ball.vy) * 0.28;
    } else if (ball.y > goalBot - PHYSICS.ballRadius) {
      disturbGoalNet(nets.left, ball.x, goalBot, ball.vx * 0.5, ball.vy, 54, 0.75);
      ball.y = goalBot - PHYSICS.ballRadius;
      ball.vy = -Math.abs(ball.vy) * 0.28;
    }
    if (ball.z > WORLD.goalCrossbarZ - PHYSICS.ballRadius) {
      ball.z = WORLD.goalCrossbarZ - PHYSICS.ballRadius;
      ball.vz = -Math.abs(ball.vz) * 0.25;
      disturbGoalNet(nets.left, ball.x, ball.y, ball.vx * 0.4, 0, 52, 0.5);
    }
    ball.vx *= 0.95;
    ball.vy *= 0.95;
    return events;
  }

  if (ball.inGoalSide === 'right' || (inMouthY && ball.x > WORLD.pitchRight + PHYSICS.ballRadius * 0.45 && ball.z <= WORLD.goalCrossbarZ)) {
    if (!ball.inGoalSide && allowScoring) {
      ball.inGoalSide = 'right';
      ball.shotActive = false;
      disturbGoalNet(nets.right, ball.x + 10, ball.y, ball.vx * 0.9, ball.vy * 0.7, 72, 0.75);
      events.push({ type: 'goal', side: 'right', x: ball.x, y: ball.y, z: ball.z });
    }
    const backX = WORLD.pitchRight + WORLD.goalDepth - PHYSICS.ballRadius;
    if (ball.x > backX) {
      disturbGoalNet(nets.right, backX, ball.y, ball.vx * 1.15, ball.vy * 0.8, 78, 0.95);
      ball.x = backX;
      ball.vx = -ball.vx * 0.24;
      ball.vy *= 0.55;
      events.push({ type: 'net', side: 'right', x: ball.x, y: ball.y });
    }
    if (ball.y < goalTop + PHYSICS.ballRadius) {
      disturbGoalNet(nets.right, ball.x, goalTop, ball.vx * 0.5, ball.vy, 54, 0.75);
      ball.y = goalTop + PHYSICS.ballRadius;
      ball.vy = Math.abs(ball.vy) * 0.28;
    } else if (ball.y > goalBot - PHYSICS.ballRadius) {
      disturbGoalNet(nets.right, ball.x, goalBot, ball.vx * 0.5, ball.vy, 54, 0.75);
      ball.y = goalBot - PHYSICS.ballRadius;
      ball.vy = -Math.abs(ball.vy) * 0.28;
    }
    if (ball.z > WORLD.goalCrossbarZ - PHYSICS.ballRadius) {
      ball.z = WORLD.goalCrossbarZ - PHYSICS.ballRadius;
      ball.vz = -Math.abs(ball.vz) * 0.25;
      disturbGoalNet(nets.right, ball.x, ball.y, ball.vx * 0.4, 0, 52, 0.5);
    }
    ball.vx *= 0.95;
    ball.vy *= 0.95;
    return events;
  }

  // Detect out-of-bounds only during live play
  if (allowScoring) {
    const r = PHYSICS.ballRadius;
    if (ball.y < WORLD.pitchTop - r * 1.2) {
      events.push({ type: 'out_side', side: 'top', x: clamp(ball.x, WORLD.pitchLeft + 24, WORLD.pitchRight - 24), y: WORLD.pitchTop });
    } else if (ball.y > WORLD.pitchBottom + r * 1.2) {
      events.push({ type: 'out_side', side: 'bottom', x: clamp(ball.x, WORLD.pitchLeft + 24, WORLD.pitchRight - 24), y: WORLD.pitchBottom });
    } else if (ball.x < WORLD.pitchLeft - r * 1.3 && !(inMouthY && ball.z <= WORLD.goalCrossbarZ)) {
      events.push({ type: 'out_end', end: 'left', y: ball.y, overBar: inMouthY && ball.z > WORLD.goalCrossbarZ });
    } else if (ball.x > WORLD.pitchRight + r * 1.3 && !(inMouthY && ball.z <= WORLD.goalCrossbarZ)) {
      events.push({ type: 'out_end', end: 'right', y: ball.y, overBar: inMouthY && ball.z > WORLD.goalCrossbarZ });
    }
  } else {
    // Soft perimeter keep-in during celebrations/title
    const pad = 28;
    if (ball.x < WORLD.pitchLeft - pad) { ball.x = WORLD.pitchLeft - pad; ball.vx = Math.abs(ball.vx) * 0.5; }
    if (ball.x > WORLD.pitchRight + pad) { ball.x = WORLD.pitchRight + pad; ball.vx = -Math.abs(ball.vx) * 0.5; }
    if (ball.y < WORLD.pitchTop - pad) { ball.y = WORLD.pitchTop - pad; ball.vy = Math.abs(ball.vy) * 0.5; }
    if (ball.y > WORLD.pitchBottom + pad) { ball.y = WORLD.pitchBottom + pad; ball.vy = -Math.abs(ball.vy) * 0.5; }
  }

  return events;
}
