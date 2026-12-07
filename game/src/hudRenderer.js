// Canvas HUD overlay: compact broadcast tactical minimap radar, floating kinetic callouts, and subtle edge polish.

import { WORLD } from './config.js';
import { clamp } from './rng.js';

export function createCalloutQueue() {
  return [];
}

export function pushCallout(queue, text, x, y, color = '#ffd15c', duration = 1.15) {
  queue.push({
    text,
    x: clamp(x, WORLD.pitchLeft + 70, WORLD.pitchRight - 70),
    y: clamp(y, WORLD.pitchTop + 36, WORLD.pitchBottom - 36),
    color,
    life: duration,
    maxLife: duration,
  });
  if (queue.length > 5) queue.shift();
}

export function stepCallouts(queue, dt) {
  for (let i = queue.length - 1; i >= 0; i--) {
    queue[i].life -= dt;
    queue[i].y -= dt * 24;
    if (queue[i].life <= 0) queue.splice(i, 1);
  }
}

export function renderCallouts(ctx, queue) {
  if (queue.length === 0) return;
  ctx.save();
  ctx.font = '900 13px Bahnschrift, "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of queue) {
    const t = clamp(c.life / Math.min(c.maxLife, 0.45), 0, 1);
    ctx.globalAlpha = t;
    const w = ctx.measureText(c.text).width + 14;
    ctx.fillStyle = 'rgba(9, 15, 28, 0.88)';
    ctx.beginPath();
    ctx.roundRect(c.x - w * 0.5, c.y - 11, w, 22, 3);
    ctx.fill();
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y + 0.5);
  }
  ctx.restore();
}

export function renderTacticalRadar(ctx, players, ball, controlled, homeClub, awayClub) {
  const w = 132;
  const h = 68;
  const x = (WORLD.width - w) * 0.5;
  const y = WORLD.height - h - 7;

  ctx.save();
  // Dark slate broadcast frame centered strictly on pitch halfway line (x = 640)
  ctx.fillStyle = 'rgba(9, 15, 28, 0.9)';
  ctx.beginPath();
  ctx.roundRect(x - 7, y - 4, w + 14, h + 8, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Mini striped turf
  ctx.fillStyle = '#1b5e30';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#22743c';
  const sw = w / 6;
  for (let i = 1; i < 6; i += 2) {
    ctx.fillRect(x + i * sw, y, sw, h);
  }

  // Mini goal pockets
  ctx.fillStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.fillRect(x - 3, y + h * 0.36, 3, h * 0.28);
  ctx.fillRect(x + w, y + h * 0.36, 3, h * 0.28);

  // Crisp mini pitch markings
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.56)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y);
  ctx.lineTo(x + w * 0.5, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y + h * 0.5, 11.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(x + 1, y + h * 0.22, 22, h * 0.56);
  ctx.strokeRect(x + w - 23, y + h * 0.22, 22, h * 0.56);

  const mapX = (wx) => x + clamp((wx - WORLD.pitchLeft) / WORLD.pitchWidth, 0, 1) * w;
  const mapY = (wy) => y + clamp((wy - WORLD.pitchTop) / WORLD.pitchHeight, 0, 1) * h;

  // Player dots
  for (const p of players) {
    const px = mapX(p.x);
    const py = mapY(p.y);
    const isHome = p.team === 'home';
    ctx.fillStyle = p.isKeeper ? (isHome ? homeClub.keeper : awayClub.keeper) : (isHome ? homeClub.primary : awayClub.primary);
    ctx.beginPath();
    ctx.arc(px, py, p === controlled ? 4.6 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p === controlled ? '#ffd15c' : '#09101c';
    ctx.lineWidth = p === controlled ? 1.7 : 0.9;
    ctx.stroke();
  }

  // Ball pip
  const bx = mapX(ball.x);
  const by = mapY(ball.y);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#09101c';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(bx, by, 2.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function renderStadiumVignette(ctx, goalFlash) {
  ctx.save();
  const vig = ctx.createRadialGradient(
    WORLD.centerX,
    WORLD.centerY,
    WORLD.width * 0.34,
    WORLD.centerX,
    WORLD.centerY,
    WORLD.width * 0.62,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3, 8, 16, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  if (goalFlash > 0.02) {
    ctx.strokeStyle = `rgba(255, 209, 92, ${(goalFlash * 0.55).toFixed(3)})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, WORLD.width - 10, WORLD.height - 10);
  }
  ctx.restore();
}

export function renderMouseAimReticle(ctx, mouseX, mouseY, isCharging, chargeRatio) {
  if (mouseX === null || mouseY === null) return;
  ctx.save();
  const r = isCharging ? 9 + chargeRatio * 6 : 6.5;
  ctx.strokeStyle = isCharging ? 'rgba(255, 209, 92, 0.85)' : 'rgba(248, 250, 252, 0.38)';
  ctx.lineWidth = isCharging ? 2 : 1.3;
  ctx.beginPath();
  ctx.arc(mouseX, mouseY, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = isCharging ? '#ffd15c' : 'rgba(248, 250, 252, 0.6)';
  ctx.beginPath();
  ctx.arc(mouseX, mouseY, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
