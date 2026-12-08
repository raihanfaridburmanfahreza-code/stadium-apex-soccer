// Screen-space & 2.5D projected canvas HUD: centered tactical radar minimap, floating kinetic callouts & aim reticle.

import { WORLD } from './config.js';
import { project } from './projection.js';
import { clamp } from './rng.js';

export function createCalloutQueue() {
  return [];
}

export function pushCallout(queue, text, wx, wy, color = '#ffd15c', duration = 1.25, wz = 56, anchor = null) {
  queue.push({
    text,
    wx: clamp(wx, WORLD.pitchLeft + 75, WORLD.pitchRight - 75),
    wy: clamp(wy, WORLD.pitchTop + 26, WORLD.pitchBottom - 34),
    wz,
    color,
    life: duration,
    maxLife: duration,
    anchor,
  });
  if (queue.length > 5) queue.shift();
}

export function stepCallouts(queue, dt) {
  for (let i = queue.length - 1; i >= 0; i--) {
    queue[i].life -= dt;
    if (!queue[i].anchor) queue[i].wz += dt * 16;
    if (queue[i].life <= 0) queue.splice(i, 1);
  }
}

export function renderCallouts25D(ctx, queue) {
  if (queue.length === 0) return;
  ctx.save();
  ctx.font = '900 13.5px Bahnschrift, "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of queue) {
    const pt = project(c.wx, c.wy, c.wz);
    const t = clamp(c.life / Math.min(c.maxLife, 0.45), 0, 1);
    ctx.globalAlpha = t;
    const w = ctx.measureText(c.text).width + 18;
    const cx = clamp(pt.x, w * 0.5 + 16, WORLD.width - w * 0.5 - 16);
    const cy = clamp(pt.y, 68, 635);

    if (c.anchor) {
      const ap = project(c.anchor.wx, c.anchor.wy, c.anchor.wz ?? 0);
      const startY = ap.y >= cy ? cy + 12 : cy - 12;
      ctx.save();
      ctx.strokeStyle = c.color;
      ctx.globalAlpha = t * 0.68;
      ctx.lineWidth = 1.35;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, startY);
      ctx.lineTo(ap.x, ap.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(ap.x, ap.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(7, 12, 22, 0.93)';
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.5, cy - 12, w, 24, 3);
    ctx.fill();
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 1.65;
    ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, cx, cy + 0.6);
  }
  ctx.restore();
}

export function renderTacticalRadar(ctx, players, ball, controlled, homeClub, awayClub) {
  const w = 136;
  const h = 66;
  const x = (WORLD.width - w) * 0.5;
  const y = WORLD.height - h - 8;

  ctx.save();
  // Dark obsidian broadcast frame strictly centered on x=640, cleanly below south foreground shelf
  ctx.fillStyle = 'rgba(8, 14, 26, 0.94)';
  ctx.beginPath();
  ctx.roundRect(x - 7, y - 4, w + 14, h + 8, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#195c2e';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#20723a';
  const sw = w / 6;
  for (let i = 1; i < 6; i += 2) ctx.fillRect(x + i * sw, y, sw, h);

  // Mini goal pockets
  ctx.fillStyle = 'rgba(248, 250, 252, 0.42)';
  ctx.fillRect(x - 3, y + h * 0.36, 3, h * 0.28);
  ctx.fillRect(x + w, y + h * 0.36, 3, h * 0.28);

  // Crisp markings
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y); ctx.lineTo(x + w * 0.5, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y + h * 0.5, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(x + 1, y + h * 0.22, 19, h * 0.56);
  ctx.strokeRect(x + w - 20, y + h * 0.22, 19, h * 0.56);

  const mapX = (wx) => x + clamp((wx - WORLD.pitchLeft) / WORLD.pitchWidth, 0, 1) * w;
  const mapY = (wy) => y + clamp((wy - WORLD.pitchTop) / WORLD.pitchHeight, 0, 1) * h;

  for (const p of players) {
    const px = mapX(p.x);
    const py = mapY(p.y);
    const isHome = p.team === 'home';
    ctx.fillStyle = p.isKeeper ? (isHome ? homeClub.keeper : awayClub.keeper) : (isHome ? homeClub.primary : awayClub.primary);
    ctx.beginPath();
    ctx.arc(px, py, p === controlled ? 4.3 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p === controlled ? '#ffd15c' : '#09101c';
    ctx.lineWidth = p === controlled ? 1.6 : 0.85;
    ctx.stroke();
  }

  const bx = mapX(ball.x);
  const by = mapY(ball.y);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#09101c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(bx, by, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderStadiumVignette(ctx, goalFlash) {
  ctx.save();
  const vig = ctx.createRadialGradient(WORLD.centerX, 415, WORLD.width * 0.34, WORLD.centerX, 415, WORLD.width * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 6, 14, 0.36)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  if (goalFlash > 0.02) {
    ctx.strokeStyle = `rgba(255, 209, 92, ${(goalFlash * 0.6).toFixed(3)})`;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, WORLD.width - 8, WORLD.height - 8);
  }
  ctx.restore();
}

export function renderMouseAimReticle25D(ctx, worldX, worldY, isCharging, chargeRatio) {
  if (worldX === null || worldY === null) return;
  const pt = project(worldX, worldY, 0);
  ctx.save();
  const r = isCharging ? 10 + chargeRatio * 6 : 7;
  ctx.strokeStyle = isCharging ? 'rgba(255, 209, 92, 0.92)' : 'rgba(248, 250, 252, 0.45)';
  ctx.lineWidth = isCharging ? 2 : 1.3;
  ctx.beginPath();
  ctx.ellipse(pt.x, pt.y, r, r * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = isCharging ? '#ffd15c' : 'rgba(248, 250, 252, 0.65)';
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
