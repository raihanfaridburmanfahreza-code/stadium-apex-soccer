// Living 4-stand 2.5D stadium crowd (North 2-tier grandstand, West/East perspective terraces & Near South foreground row)
// with ambient sway, near-miss lean, giant waving club flags, raised scarves & full-stadium goal eruption!

import { WORLD } from './config.js';
import { getPitchScreenQuad } from './projection.js';
import { clamp, SeededRandom } from './rng.js';

const NEUTRAL = ['#334155', '#475569', '#64748b', '#cbd5e1', '#1e293b', '#94a3b8'];
const SKINS = ['#f2cfb6', '#e4b898', '#c88d67', '#8f593e', '#d9a480'];

export function createStadiumCrowd(homeClub, awayClub, seed = 9001) {
  const rng = new SeededRandom(seed);
  const bgSpecs = [];
  const fgSpecs = [];
  const q = getPitchScreenQuad();

  const makeFan = (x, y, stand, homeBias, size) => {
    const roll = rng.next();
    let shirt = rng.pick(NEUTRAL);
    let allegiance = 'neutral';
    if (roll < homeBias) {
      shirt = rng.next() < 0.72 ? homeClub.primary : homeClub.secondary;
      allegiance = 'home';
    } else if (roll < homeBias + 0.34) {
      shirt = rng.next() < 0.72 ? awayClub.primary : awayClub.secondary;
      allegiance = 'away';
    }
    return {
      x: x + rng.range(-1.6, 1.6),
      y: y + rng.range(-0.9, 0.9),
      stand,
      shirt,
      skin: rng.pick(SKINS),
      allegiance,
      phase: rng.range(0, Math.PI * 2),
      hasScarf: allegiance !== 'neutral' && rng.next() < 0.42,
      scarfColor: allegiance === 'home' ? homeClub.secondary : awayClub.secondary,
      hasFlag: allegiance !== 'neutral' && rng.next() < 0.068,
      size,
    };
  };

  // 1. Far North Upper Deck (4 dense rows)
  for (let row = 0; row < 4; row++) {
    const y = 95 + row * 9.2;
    for (let x = 114; x <= WORLD.width - 114; x += 11.5) {
      const bias = x < WORLD.centerX ? 0.62 : 0.2;
      bgSpecs.push(makeFan(x, y, 'north-up', bias, 2.9));
    }
  }

  // 2. Far North Lower Deck (4 slightly larger rows)
  for (let row = 0; row < 4; row++) {
    const y = 152 + row * 8.4;
    for (let x = 112; x <= WORLD.width - 112; x += 12.2) {
      const bias = x < WORLD.centerX ? 0.6 : 0.22;
      bgSpecs.push(makeFan(x, y, 'north-lo', bias, 3.35));
    }
  }

  // 3. West Perspective Side Terrace (home ultras behind left goal)
  for (let row = 0; row < 28; row++) {
    const f = row / 27;
    const y = 208 + f * 456;
    const innerX = (q.tl.x - 74) + ((q.bl.x - 62) - (q.tl.x - 74)) * f;
    const cols = innerX > 60 ? 4 : 2;
    for (let c = 0; c < cols; c++) {
      const x = 10 + (c / Math.max(1, cols - 1)) * Math.max(14, innerX - 18);
      bgSpecs.push(makeFan(x, y, 'west', 0.82, 3.2 + f * 1.1));
    }
  }

  // 4. East Perspective Side Terrace (away end behind right goal)
  for (let row = 0; row < 28; row++) {
    const f = row / 27;
    const y = 208 + f * 456;
    const innerX = (q.tr.x + 74) + ((q.br.x + 62) - (q.tr.x + 74)) * f;
    const span = WORLD.width - 10 - (innerX + 8);
    const cols = span > 40 ? 4 : 2;
    for (let c = 0; c < cols; c++) {
      const x = innerX + 8 + (c / Math.max(1, cols - 1)) * Math.max(12, span);
      bgSpecs.push(makeFan(x, y, 'east', 0.16, 3.2 + f * 1.1));
    }
  }

  // 5. Near South Foreground Stand Row (along y=694..718, rises visibly with scarves & waving flags on GOAL!)
  for (let row = 0; row < 2; row++) {
    const y = 696 + row * 15;
    for (let x = 26; x <= WORLD.width - 26; x += 20) {
      const bias = x < WORLD.centerX ? 0.62 : 0.24;
      fgSpecs.push(makeFan(x + row * 9, y, 'south', bias, 6.2 + row * 1.1));
    }
  }

  return {
    bgSpecs,
    fgSpecs,
    time: 0,
    excitement: 0.18,
    celebratingTeam: null,
    celebrationTimer: 0,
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
  if (crowd.celebrationTimer > 0) {
    crowd.celebrationTimer = Math.max(0, crowd.celebrationTimer - dt);
    crowd.excitement = 0.88 + 0.12 * Math.sin(crowd.time * 10);
    if (crowd.celebrationTimer <= 0) crowd.celebratingTeam = null;
  } else {
    const nearBox = ball.x < WORLD.pitchLeft + WORLD.penaltyDepth + 50 || ball.x > WORLD.pitchRight - WORLD.penaltyDepth - 50;
    const target = nearBox ? 0.56 : 0.16;
    crowd.excitement += (target - crowd.excitement) * Math.min(1, dt * 1.9);
  }
}

function drawFanGroup(ctx, list, crowd, homeClub, awayClub, isForeground) {
  const t = crowd.time;
  const exc = crowd.excitement;
  const cel = crowd.celebratingTeam;

  ctx.save();
  for (const s of list) {
    // On GOAL, erupt across ALL FOUR stands (home fans jump wildly, neutral/away stir!)
    const isScorerFan = cel && s.allegiance === cel;
    const isCel = Boolean(cel);
    const freq = isScorerFan ? 12.2 : isCel ? 8.0 : 3.0 + exc * 5.0;
    const amp = isScorerFan ? (isForeground ? 11.5 : 7.5) : isCel ? (isForeground ? 6.5 : 4.2) : (0.5 + exc * 2.2);
    const jump = Math.abs(Math.sin(t * freq + s.phase + s.x * 0.015)) * amp;
    const sy = s.y - jump;
    const r = s.size;

    // Raised cheering arms & waving club scarves
    if (isScorerFan || (isCel && s.allegiance === 'neutral' && Math.sin(s.phase * 3) > -0.2) || (exc > 0.66 && Math.sin(t * 7 + s.phase) > 0.25)) {
      ctx.strokeStyle = isForeground ? s.shirt : s.shirt;
      ctx.lineWidth = isForeground ? 3.2 : 1.7;
      ctx.beginPath();
      ctx.moveTo(s.x - r * 0.8, sy);
      ctx.lineTo(s.x - r * 1.35, sy - r * 1.45);
      ctx.moveTo(s.x + r * 0.8, sy);
      ctx.lineTo(s.x + r * 1.35, sy - r * 1.45);
      ctx.stroke();

      if (s.hasScarf && isCel) {
        const sway = Math.sin(t * 15 + s.phase) * (isForeground ? 4.2 : 2.6);
        ctx.strokeStyle = s.scarfColor;
        ctx.lineWidth = isForeground ? 4.0 : 2.4;
        ctx.beginPath();
        ctx.moveTo(s.x - r * 1.65, sy - r * 1.45 + sway);
        ctx.lineTo(s.x + r * 1.65, sy - r * 1.45 - sway);
        ctx.stroke();
      }
    }

    // Shoulders / torso
    ctx.fillStyle = s.shirt;
    ctx.globalAlpha = isForeground ? 0.92 : 0.95;
    ctx.beginPath();
    ctx.ellipse(s.x, sy + r * 0.45, r * 1.15, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = isForeground ? '#1a2333' : s.skin;
    ctx.beginPath();
    ctx.arc(s.x, sy - r * 0.35, r * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rim light on foreground silhouettes so they pop cleanly off dark shelf
    if (isForeground) {
      ctx.strokeStyle = 'rgba(255, 240, 200, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Giant waving team flags across ALL 4 stands during goal eruption & big moments!
    if (s.hasFlag && (isCel || exc > 0.42)) {
      const wave = Math.sin(t * 9.5 + s.phase) * (isCel ? 8.5 : 3.2);
      const fh = isForeground ? 26 : 18;
      const fw = isForeground ? 22 : 15;
      const fCol = s.allegiance === 'home' ? homeClub.primary : awayClub.primary;
      const fTrim = s.allegiance === 'home' ? homeClub.secondary : awayClub.secondary;

      ctx.globalAlpha = 0.96;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(s.x + 2, sy);
      ctx.lineTo(s.x + 2 + wave * 0.38, sy - fh);
      ctx.stroke();

      ctx.fillStyle = fCol;
      ctx.beginPath();
      ctx.moveTo(s.x + 2 + wave * 0.38, sy - fh);
      ctx.lineTo(s.x + fw + wave, sy - fh + 3);
      ctx.lineTo(s.x + fw - 2 + wave * 0.72, sy - fh + 11);
      ctx.lineTo(s.x + 2 + wave * 0.2, sy - fh + 9);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = fTrim;
      ctx.fillRect(s.x + 5 + wave * 0.48, sy - fh + 4.5, fw * 0.48, 2.5);
    }
  }
  ctx.restore();
}

export function renderStadiumCrowdBack(ctx, crowd, homeClub, awayClub) {
  drawFanGroup(ctx, crowd.bgSpecs, crowd, homeClub, awayClub, false);
}

export function renderStadiumCrowdForeground(ctx, crowd, homeClub, awayClub) {
  drawFanGroup(ctx, crowd.fgSpecs, crowd, homeClub, awayClub, true);
}
