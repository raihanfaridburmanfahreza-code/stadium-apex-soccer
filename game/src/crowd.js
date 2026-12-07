// Living multi-tiered stadium crowd with ambient sway, near-miss anticipation, waving scarves, and goal eruption.

import { WORLD } from './config.js';
import { clamp, SeededRandom } from './rng.js';

const NEUTRAL_SHIRTS = ['#334155', '#475569', '#64748b', '#e2e8f0', '#94a3b8', '#1e293b'];
const SKIN_TONES = ['#f2cfb6', '#e4b898', '#c88d67', '#8f593e', '#d9a480'];

export function createStadiumCrowd(homeClub, awayClub, seed = 9001) {
  const rng = new SeededRandom(seed);
  const spectators = [];

  const pushSeat = (x, y, stand, row, homeBias) => {
    const roll = rng.next();
    let shirt = rng.pick(NEUTRAL_SHIRTS);
    let allegiance = 'neutral';
    if (roll < homeBias) {
      shirt = rng.next() < 0.72 ? homeClub.primary : homeClub.secondary;
      allegiance = 'home';
    } else if (roll < homeBias + 0.34) {
      shirt = rng.next() < 0.72 ? awayClub.primary : awayClub.secondary;
      allegiance = 'away';
    }
    spectators.push({
      x: x + rng.range(-1.8, 1.8),
      y: y + rng.range(-1.3, 1.3),
      stand,
      row,
      shirt,
      skin: rng.pick(SKIN_TONES),
      allegiance,
      phase: rng.range(0, Math.PI * 2),
      hasScarf: allegiance !== 'neutral' && rng.next() < 0.34,
      scarfColor: allegiance === 'home' ? homeClub.secondary : awayClub.secondary,
      hasFlag: allegiance !== 'neutral' && rng.next() < 0.055,
      size: rng.range(3.6, 4.7),
    });
  };

  // North grandstand (top)
  for (let row = 0; row < 4; row++) {
    const y = 17 + row * 14.5;
    for (let x = 96; x <= WORLD.width - 96; x += 14.5) {
      const bias = x < WORLD.centerX ? 0.56 : 0.22;
      pushSeat(x, y, 'north', row, bias);
    }
  }

  // South grandstand (bottom)
  for (let row = 0; row < 4; row++) {
    const y = WORLD.height - 62 + row * 14.5;
    for (let x = 96; x <= WORLD.width - 96; x += 14.5) {
      const bias = x < WORLD.centerX ? 0.56 : 0.22;
      pushSeat(x, y, 'south', row, bias);
    }
  }

  // West end terrace (behind left goal, home ultras)
  for (let col = 0; col < 3; col++) {
    const x = 16 + col * 14;
    for (let y = 104; y <= WORLD.height - 104; y += 15) {
      pushSeat(x, y, 'west', col, 0.74);
    }
  }

  // East end terrace (behind right goal, away end)
  for (let col = 0; col < 3; col++) {
    const x = WORLD.width - 44 + col * 14;
    for (let y = 104; y <= WORLD.height - 104; y += 15) {
      pushSeat(x, y, 'east', col, 0.14);
    }
  }

  return {
    spectators,
    time: 0,
    excitement: 0.15,
    celebratingTeam: null,
    celebrationTimer: 0,
    waveAngle: 0,
  };
}

export function triggerCrowdExcitement(crowd, level) {
  crowd.excitement = Math.max(crowd.excitement, clamp(level, 0.15, 1));
}

export function triggerCrowdGoalEruption(crowd, scoringTeam, duration = 3.2) {
  crowd.celebratingTeam = scoringTeam;
  crowd.celebrationTimer = duration;
  crowd.excitement = 1.0;
}

export function stepStadiumCrowd(crowd, ball, dt) {
  crowd.time += dt;
  crowd.waveAngle += dt * 4.5;

  if (crowd.celebrationTimer > 0) {
    crowd.celebrationTimer = Math.max(0, crowd.celebrationTimer - dt);
    crowd.excitement = 0.85 + 0.15 * Math.sin(crowd.time * 10);
    if (crowd.celebrationTimer <= 0) crowd.celebratingTeam = null;
  } else {
    // Rise gently when ball enters either penalty area
    const nearLeft = ball.x < WORLD.pitchLeft + WORLD.penaltyDepth + 40;
    const nearRight = ball.x > WORLD.pitchRight - WORLD.penaltyDepth - 40;
    const target = nearLeft || nearRight ? 0.52 : 0.14;
    crowd.excitement += (target - crowd.excitement) * Math.min(1, dt * 1.8);
  }
}

export function renderStadiumCrowd(ctx, crowd, homeClub, awayClub) {
  const t = crowd.time;
  const exc = crowd.excitement;
  const cel = crowd.celebratingTeam;

  ctx.save();
  for (const s of crowd.spectators) {
    const isCel = cel && (s.allegiance === cel || s.allegiance === 'neutral');
    const isHomeGoalWave = isCel && s.allegiance === cel;
    const freq = isHomeGoalWave ? 11.5 : 3.2 + exc * 5.2;
    const bounceAmp = isHomeGoalWave ? 6.5 : isCel ? 3.2 : 0.6 + exc * 2.2;
    const jump = Math.abs(Math.sin(t * freq + s.phase + s.x * 0.014)) * bounceAmp;

    const sy = s.y - jump;
    const r = s.size;

    // Seat shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 3.2, r * 0.95, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Raised arms during excitement/goal eruption
    if (isHomeGoalWave || (exc > 0.65 && Math.sin(t * 7 + s.phase) > 0.25)) {
      ctx.strokeStyle = s.shirt;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(s.x - r * 0.8, sy + 0.5);
      ctx.lineTo(s.x - r * 1.25, sy - r * 1.15);
      ctx.moveTo(s.x + r * 0.8, sy + 0.5);
      ctx.lineTo(s.x + r * 1.25, sy - r * 1.15);
      ctx.stroke();

      // Waving overhead club scarf on goals!
      if (s.hasScarf && isHomeGoalWave) {
        const sway = Math.sin(t * 14 + s.phase) * 2.4;
        ctx.strokeStyle = s.scarfColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(s.x - r * 1.5, sy - r * 1.25 + sway);
        ctx.lineTo(s.x + r * 1.5, sy - r * 1.25 - sway);
        ctx.stroke();
      }
    }

    // Shoulders / torso
    ctx.fillStyle = s.shirt;
    ctx.beginPath();
    ctx.ellipse(s.x, sy + 1.2, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = s.skin;
    ctx.beginPath();
    ctx.arc(s.x, sy - 1.3, r * 0.52, 0, Math.PI * 2);
    ctx.fill();

    // Giant waving team flags
    if (s.hasFlag && (isHomeGoalWave || exc > 0.45)) {
      const wave = Math.sin(t * 9 + s.phase) * (isHomeGoalWave ? 6 : 2.5);
      const color = s.allegiance === 'home' ? homeClub.primary : awayClub.primary;
      const trim = s.allegiance === 'home' ? homeClub.secondary : awayClub.secondary;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(s.x + 2, sy);
      ctx.lineTo(s.x + 2 + wave * 0.4, sy - 15);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(s.x + 2 + wave * 0.4, sy - 15);
      ctx.lineTo(s.x + 15 + wave, sy - 12.5);
      ctx.lineTo(s.x + 13 + wave * 0.7, sy - 6);
      ctx.lineTo(s.x + 2 + wave * 0.25, sy - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = trim;
      ctx.fillRect(s.x + 5 + wave * 0.5, sy - 11.5, 6, 2);
    }
  }
  ctx.restore();
}
