// Tactical AI: formation shifts, pass triangle evaluation, overlapping runs, team press, opponent offense, and keeper dives.

import { DIFFICULTIES, FORMATIONS, MENTALITIES, WORLD } from './config.js';
import {
  anchorToWorld,
  kickGroundPass,
  kickLoftedThroughBall,
  kickPowerShot,
  startSlideTackle,
  triggerKeeperDive,
} from './playerPhysics.js';
import { clamp, normalize2 } from './rng.js';

export function chooseBestPassTarget(passer, teammates, opponents, aimX, aimY, attackDir) {
  const hasAim = Math.hypot(aimX, aimY) > 0.12;
  const aim = hasAim ? normalize2(aimX, aimY) : { x: Math.cos(passer.facing), y: Math.sin(passer.facing) };

  let best = null;
  let bestScore = -Infinity;

  for (const mate of teammates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 42 || dist > 680) continue;

    const dirX = dx / dist;
    const dirY = dy / dist;
    const align = dirX * aim.x + dirY * aim.y;
    if (hasAim && align < 0.08) continue;

    // Penalize blocked passing lanes
    let laneRisk = 0;
    for (const opp of opponents) {
      const ox = opp.x - passer.x;
      const oy = opp.y - passer.y;
      const proj = ox * dirX + oy * dirY;
      if (proj > 18 && proj < dist - 14) {
        const perp = Math.abs(ox * -dirY + oy * dirX);
        if (perp < 34) laneRisk += (34 - perp) * 0.06;
      }
    }

    const forwardBonus = ((mate.x - passer.x) * attackDir) / 420;
    const distScore = 1 - Math.abs(dist - 210) / 520;
    const keeperPenalty = mate.isKeeper ? -0.45 : 0;
    const score = align * 2.5 + distScore * 0.65 + forwardBonus * 0.55 - laneRisk + keeperPenalty;

    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function pickClosestDefender(teamPlayers, ball, excludePlayer = null) {
  let best = null;
  let bestDist = Infinity;
  for (const p of teamPlayers) {
    if (p.isKeeper || p === excludePlayer) continue;
    const leadX = ball.x + ball.vx * 0.18;
    const leadY = ball.y + ball.vy * 0.18;
    const d = Math.hypot(p.x - leadX, p.y - leadY);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function updateGoalkeeperAi(keeper, ball, attackDir, diff, teammates, opponents, rng, match, events) {
  const goalX = attackDir > 0 ? WORLD.pitchLeft + 24 : WORLD.pitchRight - 24;
  const lineX = attackDir > 0 ? WORLD.pitchLeft : WORLD.pitchRight;

  // Distribute promptly after making a save
  if (ball.owner === keeper) {
    keeper.desiredX = goalX + attackDir * 14;
    keeper.desiredY = WORLD.centerY;
    keeper.desiredSprint = false;
    if (keeper.diveHoldTimer <= 0) {
      const target = chooseBestPassTarget(keeper, teammates, opponents, attackDir, 0, attackDir);
      if (target) {
        const leadX = target.x + attackDir * 24;
        const kick = kickGroundPass(keeper, ball, target, leadX - keeper.x, target.y - keeper.y, 495, false, rng, match);
        events.push({ type: 'pass', ...kick, team: keeper.team });
      } else {
        const kick = kickLoftedThroughBall(keeper, ball, attackDir, (rng.next() - 0.5) * 0.4, 340, rng, match);
        events.push({ type: 'lob', ...kick, team: keeper.team });
      }
    }
    return;
  }

  // Predict incoming shot crossing goal line and dive!
  const headingTowardGoal = attackDir > 0 ? ball.vx < -140 : ball.vx > 140;
  if (!ball.owner && headingTowardGoal && Math.abs(ball.x - lineX) < 390) {
    const tImpact = (lineX - ball.x) / ball.vx;
    if (tImpact > 0.04 && tImpact < 0.72) {
      // Account for subtle Magnus bend
      const curveEst = ball.spinZ * tImpact * tImpact * 18 * (attackDir > 0 ? 1 : -1);
      const predY = clamp(
        ball.y + ball.vy * tImpact + curveEst,
        WORLD.centerY - WORLD.goalHalfH + 6,
        WORLD.centerY + WORLD.goalHalfH - 6,
      );
      keeper.desiredX = goalX;
      keeper.desiredY = predY;
      keeper.desiredSprint = true;

      if (
        tImpact < 0.34 &&
        Math.abs(predY - keeper.y) > 22 &&
        Math.abs(predY - WORLD.centerY) <= WORLD.goalHalfH + 8 &&
        keeper.diveTimer <= 0 &&
        rng.next() < diff.keeperReact
      ) {
        triggerKeeperDive(keeper, predY, attackDir);
        events.push({ type: 'dive', x: keeper.x, y: keeper.y, keeper });
      }
      return;
    }
  }

  // Narrow the shooting angle smartly along the 6-yard arc
  const distToBall = Math.hypot(ball.x - lineX, ball.y - WORLD.centerY);
  const angle = Math.atan2(ball.y - WORLD.centerY, (ball.x - lineX) * attackDir);
  const stepOut = clamp((420 - distToBall) * 0.09, 0, 32);
  const maxTrackY = WORLD.goalHalfH - 12;
  const targetY = WORLD.centerY + clamp(Math.sin(angle) * (46 + stepOut * 0.65), -maxTrackY, maxTrackY);

  keeper.desiredX = goalX + attackDir * stepOut;
  keeper.desiredY = targetY;
  keeper.desiredSprint = Math.abs(targetY - keeper.y) > 16;

  // Sweep loose slow balls inside the 6-yard box
  if (
    !ball.owner &&
    Math.hypot(ball.vx, ball.vy) < 120 &&
    Math.abs(ball.x - lineX) < WORLD.goalAreaDepth + 24 &&
    Math.abs(ball.y - WORLD.centerY) < WORLD.goalAreaHalfH
  ) {
    keeper.desiredX = ball.x;
    keeper.desiredY = ball.y;
    keeper.desiredSprint = true;
  }
}

export function updateTeamTacticsAi({
  players,
  ball,
  controlledPlayer,
  teamPressActive,
  homeFormationId,
  awayFormationId,
  homeMentalityId,
  homeAttackDir,
  difficultyId,
  demoMode,
  dt,
  rng,
  match,
}) {
  const events = [];
  const diff = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.pro;
  const homeMentality = MENTALITIES[homeMentalityId] ?? MENTALITIES.balanced;
  const homePlayers = players.filter((p) => p.team === 'home');
  const awayPlayers = players.filter((p) => p.team === 'away');

  const ballNx = clamp((ball.x - WORLD.pitchLeft) / WORLD.pitchWidth, 0, 1);
  const ballNy = clamp((ball.y - WORLD.pitchTop) / WORLD.pitchHeight, 0, 1);

  // Determine pressing defender for each team
  const homePresser =
    ball.owner?.team === 'away' || (!ball.owner && teamPressActive)
      ? pickClosestDefender(homePlayers, ball, demoMode ? null : controlledPlayer)
      : demoMode
        ? pickClosestDefender(homePlayers, ball, null)
        : null;

  const awayPresser =
    ball.owner?.team !== 'away' ? pickClosestDefender(awayPlayers, ball, null) : null;

  const awaySecondPresser =
    ball.owner?.team === 'home' && diff.pressFreq > 0.65
      ? pickClosestDefender(awayPlayers, ball, awayPresser)
      : null;

  for (const p of players) {
    p.pressing = false;
    const isHome = p.team === 'home';
    const attackDir = isHome ? homeAttackDir : -homeAttackDir;
    const mates = isHome ? homePlayers : awayPlayers;
    const opps = isHome ? awayPlayers : homePlayers;
    const form = FORMATIONS[isHome ? homeFormationId : awayFormationId] ?? FORMATIONS.control;
    const mentality = isHome ? homeMentality : MENTALITIES.balanced;

    if (p.isKeeper) {
      const keeperDiff = isHome ? DIFFICULTIES.pro : diff;
      updateGoalkeeperAi(p, ball, attackDir, keeperDiff, mates, opps, rng, match, events);
      continue;
    }

    if (!demoMode && p === controlledPlayer) continue;

    // AI ball-carrier brain (for opponent team AND demo title screen)
    if (ball.owner === p) {
      p.aiThinkTimer -= dt;
      const oppGoalX = attackDir > 0 ? WORLD.pitchRight : WORLD.pitchLeft;
      const distGoal = Math.hypot(oppGoalX - p.x, WORLD.centerY - p.y);

      // Compute nearest oncoming defender pressure
      let nearestOpp = null;
      let nearestOppDist = Infinity;
      for (const o of opps) {
        if (o.isKeeper) continue;
        const d = Math.hypot(o.x - p.x, o.y - p.y);
        if (d < nearestOppDist) {
          nearestOppDist = d;
          nearestOpp = o;
        }
      }

      // Check clean shooting chance (measured tempo so matches finish at authentic scorelines)
      if (p.aiThinkTimer <= 0) {
        p.aiThinkTimer = rng.range(0.36, 0.68) / Math.max(0.5, diff.aiReaction);

        const inShotRange = distGoal < 275 && (p.x - oppGoalX) * -attackDir > 16;
        if (inShotRange && (distGoal < 180 || (nearestOppDist < 85 && rng.next() < 0.45) || rng.next() < 0.28)) {
          const cornerSign = p.y < WORLD.centerY ? 1 : -1;
          const aimSpread = (1 - diff.aiPassAcc) * 55;
          const aimY = WORLD.centerY + cornerSign * rng.range(16, WORLD.goalHalfH - 14) + (rng.next() - 0.5) * aimSpread;
          const power = clamp((distGoal / 390) * 0.48 + rng.range(0.28, 0.44), 0.42, 0.82) * diff.aiShotPower;
          const curl = -cornerSign * attackDir * rng.range(0.2, 0.72);
          const shot = kickPowerShot(p, ball, oppGoalX - p.x, aimY - p.y, power, curl, rng, match, opps, attackDir);
          events.push({ type: 'shot', ...shot, team: p.team, player: p });
          continue;
        }

        // Look for progressive passing triangle when pressed or teammate ahead
        const forwardMate = chooseBestPassTarget(p, mates, opps, attackDir, (WORLD.centerY - p.y) * 0.002, attackDir);
        const underPressure = nearestOppDist < 72;
        const mateFarAhead = forwardMate && (forwardMate.x - p.x) * attackDir > 75;
        if (forwardMate && (underPressure || (mateFarAhead && rng.next() < 0.44 * diff.aiPassAcc))) {
          const leadX = forwardMate.x + attackDir * clamp(Math.hypot(forwardMate.x - p.x, forwardMate.y - p.y) * 0.16, 14, 58);
          const leadY = forwardMate.y + forwardMate.vy * 0.22;
          if (Math.hypot(leadX - p.x, leadY - p.y) > 290 && rng.next() < 0.35) {
            const kick = kickLoftedThroughBall(p, ball, leadX - p.x, leadY - p.y, 310, rng, match);
            events.push({ type: 'lob', ...kick, team: p.team, player: p });
          } else {
            const kick = kickGroundPass(p, ball, forwardMate, leadX - p.x, leadY - p.y, null, mateFarAhead, rng, match);
            events.push({ type: 'pass', ...kick, team: p.team, player: p });
          }
          continue;
        }
      }

      // Intelligent dribbling away from defender pressure toward goal channel
      let steerX = oppGoalX - p.x;
      let steerY = (WORLD.centerY - p.y) * 0.55;
      if (nearestOpp && nearestOppDist < 105) {
        const awayX = p.x - nearestOpp.x;
        const awayY = p.y - nearestOpp.y;
        const avoidWeight = (105 - nearestOppDist) * 1.9;
        steerX += awayX * avoidWeight * 0.45;
        steerY += awayY * avoidWeight * 1.35;
      }
      const sn = normalize2(steerX, steerY);
      p.desiredX = clamp(p.x + sn.x * 110, WORLD.pitchLeft + 34, WORLD.pitchRight - 34);
      p.desiredY = clamp(p.y + sn.y * 110, WORLD.pitchTop + 34, WORLD.pitchBottom - 34);
      p.desiredSprint = p.stamina > 36 && (distGoal < 360 || nearestOppDist < 90);
      continue;
    }

    // Team Press / Defending runner
    const shouldPressHome =
      isHome &&
      p === homePresser &&
      (teamPressActive || demoMode || (!ball.owner && Math.hypot(p.x - ball.x, p.y - ball.y) < 120));
    const shouldPressAway =
      !isHome &&
      (p === awayPresser ||
        (p === awaySecondPresser && Math.hypot(p.x - ball.x, p.y - ball.y) < 165 && p.stamina > 40));

    if (shouldPressHome || shouldPressAway) {
      p.pressing = true;
      const leadX = ball.x + ball.vx * 0.16;
      const leadY = ball.y + ball.vy * 0.16;
      // Slightly shade goal-side when containing an opponent carrier
      const goalSide = ball.owner ? -attackDir * 14 : 0;
      p.desiredX = clamp(leadX + goalSide, WORLD.pitchLeft + 24, WORLD.pitchRight - 24);
      p.desiredY = clamp(leadY, WORLD.pitchTop + 20, WORLD.pitchBottom - 20);
      const d = Math.hypot(ball.x - p.x, ball.y - p.y);
      p.desiredSprint = d > 48 && p.stamina > 24;

      // Attempt timed AI slide tackle when close to carrier
      if (
        ball.owner &&
        ball.owner.team !== p.team &&
        d < 54 &&
        d > 24 &&
        p.tackleCooldown <= 0 &&
        p.stamina > 30 &&
        rng.next() < (isHome ? 0.015 : 0.022 * diff.pressFreq)
      ) {
        if (startSlideTackle(p, ball.x - p.x, ball.y - p.y)) {
          events.push({ type: 'tackle_start', x: p.x, y: p.y, player: p });
        }
      }
      continue;
    }

    // Dynamic formation anchor positioning (rewards shaping moves & wide triangles)
    const raw = form.anchors[p.index];
    const teamHasBall = ball.owner?.team === p.team || (!ball.owner && ball.lastTouchTeam === p.team);
    const ballProgress = attackDir > 0 ? ballNx : 1 - ballNx;
    const attackShift = teamHasBall ? 0.14 : -0.09;
    const ballPullX = (ballProgress - 0.5) * 0.34;
    const runBonus = p.runForwardTimer > 0 ? 0.19 : 0;

    const dynNx = clamp(raw.x + attackShift + ballPullX + mentality.pushShift + runBonus, 0.13, 0.89);
    const ballSideOffset = ((attackDir > 0 ? ballNy : 1 - ballNy) - 0.5) * 0.24;
    // Stretch width when team has possession, compact centrally when defending
    const widthScale = teamHasBall ? 1.12 : 0.82;
    const dynNy = clamp(0.5 + (raw.y - 0.5) * widthScale + ballSideOffset, 0.1, 0.9);

    const pos = anchorToWorld({ x: dynNx, y: dynNy }, attackDir);

    // Subtle repulsion from own ball carrier so teammates offer clean triangle outlets!
    if (teamHasBall && ball.owner && ball.owner !== p) {
      const dx = pos.x - ball.owner.x;
      const dy = pos.y - ball.owner.y;
      const d = Math.hypot(dx, dy);
      if (d < 125 && d > 1) {
        pos.x = clamp(pos.x + (dx / d) * (125 - d) * 0.75, WORLD.pitchLeft + 36, WORLD.pitchRight - 36);
        pos.y = clamp(pos.y + (dy / d) * (125 - d) * 0.75, WORLD.pitchTop + 34, WORLD.pitchBottom - 34);
      }
    }

    p.desiredX = pos.x;
    p.desiredY = pos.y;
    const gap = Math.hypot(pos.x - p.x, pos.y - p.y);
    p.desiredSprint = (p.runForwardTimer > 0 || gap > 140) && p.stamina > 42;
  }

  return events;
}
