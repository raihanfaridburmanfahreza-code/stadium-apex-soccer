// Real geometric Expected Goals (xG) model based on distance, visible goal angle, defenders in cone, keeper offset & strike curl.

import { WORLD } from './config.js';
import { clamp } from './rng.js';

export function computeShotXg({ x, y, attackDir, opponents = [], keeper = null, power01 = 0.7, curled = false, isPenalty = false }) {
  if (isPenalty) return 0.78;

  const goalX = attackDir > 0 ? WORLD.pitchRight : WORLD.pitchLeft;
  const postTopY = WORLD.centerY - WORLD.goalHalfH;
  const postBotY = WORLD.centerY + WORLD.goalHalfH;

  // Subtended visible angle theta between near and far goalposts
  const dx = goalX - x;
  const dyTop = postTopY - y;
  const dyBot = postBotY - y;
  const dTop = Math.hypot(dx, dyTop);
  const dBot = Math.hypot(dx, dyBot);
  const dot = dx * dx + dyTop * dyBot;
  const cosTheta = clamp(dot / Math.max(1, dTop * dBot), -1, 1);
  const goalAngle = Math.acos(cosTheta); // radians

  // Distance scaled for 7v7 championship pitch (pitchWidth = 1016 ~ 66m -> ~15.4 px/m)
  const distPx = Math.hypot(dx, WORLD.centerY - y);
  const distMeters = distPx / 15.4;

  // Count outfield defenders blocking the shooting triangle toward goal
  let blockers = 0;
  for (const opp of opponents) {
    if (opp.isKeeper) continue;
    const progress = (opp.x - x) * attackDir;
    const totalDx = Math.abs(dx);
    if (progress <= 6 || progress >= totalDx) continue;
    const t = progress / Math.max(1, totalDx);
    const lineY = y + (WORLD.centerY - y) * t;
    const halfCone = 16 + t * (WORLD.goalHalfH * 0.65);
    if (Math.abs(opp.y - lineY) < halfCone) blockers += 1;
  }

  // Goalkeeper displacement bonus (off-line or diving leaves open net!)
  let keeperBonus = 0;
  if (keeper) {
    const idealY = WORLD.centerY + clamp((y - WORLD.centerY) * 0.25, -36, 36);
    const offset = Math.abs(keeper.y - idealY);
    keeperBonus = clamp(offset / 85, 0, 0.45) + (keeper.diveTimer > 0 ? 0.22 : 0);
  }

  // Logistic xG regression calibrated for 7v7 (edge-of-box ~0.22-0.34, 6yd box ~0.62-0.82, long range ~0.06)
  const logit =
    -1.65 +
    goalAngle * 2.95 -
    distMeters * 0.082 -
    blockers * 0.34 +
    keeperBonus * 0.6 +
    (power01 >= 0.65 && power01 <= 0.86 ? 0.3 : 0) +
    (curled ? 0.22 : 0);

  const prob = 1 / (1 + Math.exp(-logit));
  return Number(clamp(prob, 0.02, 0.88).toFixed(2));
}

export function classifyChanceQuality(xg) {
  if (xg >= 0.45) return 'BIG CHANCE';
  if (xg >= 0.24) return 'PRIME SHOT';
  if (xg >= 0.11) return 'HALF CHANCE';
  return 'LONG RANGE';
}

export function formatXg(val) {
  return (val || 0).toFixed(2);
}
