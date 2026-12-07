// Articulated 2.5D top-broadcast players, kit patterns, stamina arcs, tactical aim curves, and rotating 3D football.

import { PHYSICS, WORLD } from './config.js';
import { clamp, normalize2 } from './rng.js';

export function renderTacticalGuides(ctx, state) {
  const { controlled, ball, passTarget, input, players, teamPressActive, phase } = state;
  if (phase !== 'playing' && phase !== 'kickoff' && phase !== 'setpiece') return;

  ctx.save();

  // Subtle dashed passing lane + lock ring on intended receiver when user has possession
  if (controlled && ball.owner === controlled && passTarget && !input.shotCharging) {
    const dx = passTarget.x - controlled.x;
    const dy = passTarget.y - controlled.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 36) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(controlled.x, controlled.y);
      ctx.lineTo(passTarget.x, passTarget.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target lock ring around open teammate
      ctx.strokeStyle = 'rgba(255, 209, 92, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(passTarget.x, passTarget.y + 2, PHYSICS.playerRadius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Live curved shot preview parabola while charging a power/finesse shot!
  if (controlled && input.shotCharging && (ball.owner === controlled || Math.hypot(controlled.x - ball.x, controlled.y - ball.y) < 52)) {
    const p = clamp(input.shotCharge, 0.08, 1);
    const aim = normalize2(input.shotAimX, input.shotAimY);
    const curl = clamp(input.shotCurl, -1, 1);
    const len = 85 + p * 195;
    const perpX = -aim.y;
    const perpY = aim.x;
    const bend = curl * len * 0.34;
    const startX = ball.x;
    const startY = ball.y;
    const ctrlX = startX + aim.x * len * 0.55 + perpX * bend * 0.55;
    const ctrlY = startY + aim.y * len * 0.55 + perpY * bend * 0.55;
    const endX = startX + aim.x * len + perpX * bend;
    const endY = startY + aim.y * len + perpY * bend;

    const sweet = p >= 0.65 && p <= 0.86;
    ctx.strokeStyle = sweet ? 'rgba(255, 209, 92, 0.92)' : p > 0.86 ? 'rgba(239, 68, 68, 0.9)' : 'rgba(74, 222, 128, 0.85)';
    ctx.lineWidth = sweet ? 4.2 : 3.2;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Aim chevron at tip of curve
    const tipDir = normalize2(endX - ctrlX, endY - ctrlY);
    const tipAngle = Math.atan2(tipDir.y, tipDir.x);
    ctx.fillStyle = sweet ? '#ffd15c' : p > 0.86 ? '#f87171' : '#4ade80';
    ctx.save();
    ctx.translate(endX, endY);
    ctx.rotate(tipAngle);
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Secondary teammate press tether when holding C off the ball
  if (teamPressActive) {
    for (const p of players) {
      if (p.team === 'home' && p.pressing && p !== controlled) {
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(ball.x, ball.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y + 2, PHYSICS.playerRadius + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

export function renderGoalReplayArc(ctx, trajectory, time) {
  if (!trajectory || trajectory.length < 3) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground shadow projection of shot path
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  for (let i = 0; i < trajectory.length; i++) {
    const pt = trajectory[i];
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer warm glow halo on elevated broadcast shot arc
  ctx.strokeStyle = 'rgba(245, 184, 46, 0.34)';
  ctx.lineWidth = 15;
  ctx.beginPath();
  for (let i = 0; i < trajectory.length; i++) {
    const pt = trajectory[i];
    const py = pt.y - pt.z * 0.78;
    if (i === 0) ctx.moveTo(pt.x, py);
    else ctx.lineTo(pt.x, py);
  }
  ctx.stroke();

  // Elevated glowing golden-white broadcast shot arc
  ctx.strokeStyle = 'rgba(255, 209, 92, 0.96)';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  for (let i = 0; i < trajectory.length; i++) {
    const pt = trajectory[i];
    const py = pt.y - pt.z * 0.78;
    if (i === 0) ctx.moveTo(pt.x, py);
    else ctx.lineTo(pt.x, py);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i < trajectory.length; i++) {
    const pt = trajectory[i];
    const py = pt.y - pt.z * 0.78;
    if (i === 0) ctx.moveTo(pt.x, py);
    else ctx.lineTo(pt.x, py);
  }
  ctx.stroke();

  // Origin strike pulse marker
  const first = trajectory[0];
  const r = 8.5 + Math.sin(time * 8) * 2.2;
  ctx.fillStyle = '#ffd15c';
  ctx.strokeStyle = '#0b1220';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(first.x, first.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function renderArticulatedPlayer(ctx, p, isControlled, isCarrier, time, showStaminaArc, chargeRatio = 0) {
  const speed = Math.hypot(p.vx, p.vy);
  const isDiving = p.diveTimer > 0;
  const isSliding = p.tackleTimer > 0;
  const isCelebrating = p.celebratePhase > 0;
  const r = p.isKeeper ? PHYSICS.keeperRadius : PHYSICS.playerRadius;

  // Dynamic stadium floodlight drop shadow offset slightly away from pitch center
  const shadOffX = (p.x - WORLD.centerX) * 0.012 + 3.5;
  const shadOffY = (p.y - WORLD.centerY) * 0.01 + 6.5;

  ctx.save();

  // Selection ring & individual stamina arc beneath feet (bold contrast for shrunk thumbnails)
  if (isControlled) {
    const halo = ctx.createRadialGradient(p.x, p.y + 4, r * 0.6, p.x, p.y + 4, r + 15);
    halo.addColorStop(0, 'rgba(255, 209, 92, 0.38)');
    halo.addColorStop(1, 'rgba(255, 209, 92, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 4, r + 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffd15c';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4, r + 7.5, (r + 7.5) * 0.76, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner fill tint for instant readability even in small thumbnails
    ctx.fillStyle = 'rgba(245, 184, 46, 0.18)';
    ctx.fill();

    // Radial charge bar hugging player's feet while charging shot
    if (chargeRatio > 0.03) {
      const sweet = chargeRatio >= 0.65 && chargeRatio <= 0.86;
      ctx.strokeStyle = sweet ? '#ffd15c' : chargeRatio > 0.86 ? '#ef4444' : '#22c55e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 4, r + 12.5, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * clamp(chargeRatio, 0, 1));
      ctx.stroke();
    }
  } else if (isCarrier) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4, r + 5.5, (r + 5.5) * 0.76, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp subtle stamina bar under active or tired players
  if (showStaminaArc && !p.isKeeper && (isControlled || p.stamina < 82)) {
    const frac = clamp(p.stamina / 100, 0, 1);
    const barW = 24;
    const bx = p.x - barW * 0.5;
    const by = p.y + r + 5;
    ctx.fillStyle = 'rgba(7, 12, 22, 0.78)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, 5);
    ctx.fillStyle = frac > 0.5 ? '#22c55e' : frac > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(bx, by, barW * frac, 3);
  }

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(
    p.x + shadOffX,
    p.y + shadOffY,
    isDiving || isSliding ? r * 1.45 : r * 0.92,
    isDiving || isSliding ? r * 0.6 : r * 0.56,
    isDiving || isSliding ? p.facing : 0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  const bounce = isCelebrating
    ? Math.abs(Math.sin(time * 10 + p.index)) * 8
    : speed > 22 && !isSliding && !isDiving
      ? Math.abs(Math.sin(p.stridePhase)) * 2.4
      : 0;

  ctx.translate(p.x, p.y - bounce);

  const primary = p.isKeeper ? p.club.keeper : p.club.primary;
  const secondary = p.isKeeper ? p.club.keeperTrim : p.club.secondary;
  const shorts = p.isKeeper ? '#0f172a' : p.club.shorts;

  ctx.save();
  ctx.rotate(p.facing);

  if (isDiving) {
    // Full horizontal outstretched goalkeeper dive with bright white gloves!
    // Legs trailing back
    ctx.fillStyle = shorts;
    ctx.fillRect(-20, -6, 13, 12);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-22, -4, 4.5, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(-21, 4, 4.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Extended torso
    drawJerseyShape(ctx, -10, -8.5, 21, 17, primary, secondary, 'solid');

    // Outstretched diving arms + keeper gloves
    ctx.strokeStyle = primary;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -6);
    ctx.lineTo(22, -7);
    ctx.moveTo(8, 6);
    ctx.lineTo(22, 7);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(23, -7, 4.2, 0, Math.PI * 2);
    ctx.arc(23, 7, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    drawHead(ctx, 6, 0, p.skin, p.hair, 6.2);
  } else if (isSliding) {
    // Committed slide tackle lunge with extended cleat
    ctx.fillStyle = shorts;
    ctx.fillRect(-10, -6, 14, 12);
    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.lineTo(19, 3);
    ctx.moveTo(0, -3);
    ctx.lineTo(11, -8);
    ctx.stroke();
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.ellipse(21, 3, 5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    drawJerseyShape(ctx, -15, -8.5, 16, 17, primary, secondary, p.club.pattern);
    drawHead(ctx, -9, 0, p.skin, p.hair, 6.2);
  } else {
    // Standing / running / kicking articulated top-broadcast sprite
    const stride = speed > 14 ? Math.sin(p.stridePhase) * 8.5 : 0;
    const kickSwing = p.kickAnim > 0 ? Math.sin((p.kickAnim / 0.34) * Math.PI) * 11 : 0;

    // Alternating boots & socks
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(stride * 0.9 + kickSwing, 5.2, 5.2, 3.0, 0, 0, Math.PI * 2);
    ctx.ellipse(-stride * 0.9, -5.2, 5.2, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    // Subtle cleat highlight
    ctx.fillStyle = secondary;
    ctx.fillRect(stride * 0.9 + kickSwing + 1.5, 4.2, 2.2, 2);
    ctx.fillRect(-stride * 0.9 + 1.5, -6.2, 2.2, 2);

    // Shorts hint beneath jersey
    ctx.fillStyle = shorts;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 7.5, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Swinging arms (raised wide when celebrating!)
    const armSwing = isCelebrating ? 0 : -stride * 0.55;
    const armOut = isCelebrating ? 15.5 : 11.2;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.lineTo(isCelebrating ? 6 : armSwing, -armOut);
    ctx.moveTo(0, 8.5);
    ctx.lineTo(isCelebrating ? 6 : -armSwing, armOut);
    ctx.stroke();

    // Hands or goalkeeper gloves
    ctx.fillStyle = p.isKeeper ? '#ffffff' : p.skin;
    ctx.beginPath();
    ctx.arc(isCelebrating ? 7 : armSwing, -armOut, p.isKeeper ? 3.8 : 2.7, 0, Math.PI * 2);
    ctx.arc(isCelebrating ? 7 : -armSwing, armOut, p.isKeeper ? 3.8 : 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Broad expressive shoulders & authentic patterned club jersey (scaled +14% for thumbnail clarity)
    drawJerseyOval(ctx, 13.0, 15.2, primary, secondary, p.isKeeper ? 'solid' : p.club.pattern);

    // Head placed cleanly forward so rear jersey number is 100% unobstructed
    drawHead(ctx, 6.2, 0, p.skin, p.hair, 5.7);
  }
  ctx.restore();

  // Crisp upright jersey number stamped clearly behind shoulders (always unobstructed!)
  if (!isDiving && !isSliding) {
    const numColor = primary === '#f8fafc' ? '#064e3b' : '#ffffff';
    ctx.font = '900 10px Bahnschrift, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const nx = -Math.cos(p.facing) * 7.6;
    const ny = -Math.sin(p.facing) * 7.6 + 0.3;
    ctx.fillStyle = 'rgba(0,0,0,0.86)';
    ctx.fillText(String(p.num), nx + 0.9, ny + 0.9);
    ctx.fillStyle = numColor;
    ctx.fillText(String(p.num), nx, ny);
  }

  // Overhead gold broadcast arrow above user-controlled player
  if (isControlled) {
    const bob = Math.sin(time * 7) * 2.2;
    const ay = -r - 13 + bob;
    ctx.fillStyle = '#ffd15c';
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, ay + 9);
    ctx.lineTo(-7.5, ay - 2.5);
    ctx.lineTo(7.5, ay - 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isCarrier && p.team === 'away') {
    const ay = -r - 10;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, ay + 6);
    ctx.lineTo(-4.8, ay - 1);
    ctx.lineTo(4.8, ay - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawJerseyOval(ctx, rx, ry, primary, secondary, pattern) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.clip();

  ctx.fillStyle = secondary;
  if (pattern === 'hoops') {
    ctx.fillRect(-rx, -ry * 0.25, rx * 2, ry * 0.5);
  } else if (pattern === 'sash') {
    ctx.beginPath();
    ctx.moveTo(-rx, -ry);
    ctx.lineTo(-rx + 6, -ry);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rx - 6, ry);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'stripes') {
    ctx.fillRect(-rx, -ry * 0.85, rx * 2, 4.2);
    ctx.fillRect(-rx, -2.1, rx * 2, 4.2);
    ctx.fillRect(-rx, ry * 0.5, rx * 2, 4.2);
  } else if (pattern === 'chevron') {
    ctx.beginPath();
    ctx.moveTo(-rx + 2, -ry);
    ctx.lineTo(rx * 0.6, 0);
    ctx.lineTo(-rx + 2, ry);
    ctx.lineTo(-rx + 7, ry);
    ctx.lineTo(rx + 2, 0);
    ctx.lineTo(-rx + 7, -ry);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle top-left floodlight specular sheen
  const sheen = ctx.createLinearGradient(-rx, -ry, rx, ry);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.26)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  ctx.restore();

  // Sharp dark silhouette outline for maximum figure-ground pop on green grass!
  ctx.strokeStyle = '#09101c';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawJerseyShape(ctx, x, y, w, h, primary, secondary, pattern) {
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  if (pattern !== 'solid') {
    ctx.fillStyle = secondary;
    ctx.fillRect(x + w * 0.35, y + 1, w * 0.25, h - 2);
  }
  ctx.strokeStyle = '#09101c';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawHead(ctx, x, y, skin, hair, radius) {
  ctx.fillStyle = skin;
  ctx.strokeStyle = '#09101c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Styled hair cap facing slightly forward
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(x - 1.1, y, radius * 0.9, Math.PI * 0.38, Math.PI * 1.62);
  ctx.closePath();
  ctx.fill();
}

export function renderSoccerBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  const elev = ball.z;
  const scale = 1 + clamp(elev * 0.0135, 0, 0.85);
  const r = PHYSICS.ballRadius * scale;
  const drawX = ball.x;
  const drawY = ball.y - elev * 0.78;

  ctx.save();

  // Detached ground shadow shows unmistakable 3D ball elevation!
  const shadowScale = clamp(1 - elev * 0.004, 0.58, 1.08);
  const shadowAlpha = clamp(0.54 - elev * 0.0038, 0.22, 0.54);
  const shadowX = ball.x + 4 + elev * 0.2;
  const shadowY = ball.y + 5 + elev * 0.1;
  ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(shadowX, shadowY, PHYSICS.ballRadius * 1.24 * shadowScale, PHYSICS.ballRadius * 0.72 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Faint drop ring + vertical elevation cue on genuinely lofted shots/lobs
  if (elev > 8) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${clamp((elev - 8) / 56, 0.14, 0.48).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3.5, 3.5]);
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y);
    ctx.lineTo(drawX, drawY + r * 0.72);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y, PHYSICS.ballRadius * 0.96, PHYSICS.ballRadius * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle high-visibility contrast ring so ball ALWAYS reads at high speed & in shrunk views!
  if (speed > 280 || elev > 10) {
    const halo = ctx.createRadialGradient(drawX, drawY, r * 0.6, drawX, drawY, r * 2.15);
    const isShot = ball.lastKickType === 'shot';
    halo.addColorStop(0, isShot ? 'rgba(255, 215, 90, 0.48)' : 'rgba(255, 255, 255, 0.32)');
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(drawX, drawY, r * 2.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp classic 3D shaded white football sphere
  const sphere = ctx.createRadialGradient(drawX - r * 0.34, drawY - r * 0.36, r * 0.12, drawX, drawY, r);
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.72, '#eef2f6');
  sphere.addColorStop(1, '#94a3b8');

  ctx.save();
  ctx.beginPath();
  ctx.arc(drawX, drawY, r, 0, Math.PI * 2);
  ctx.fillStyle = sphere;
  ctx.fill();
  ctx.clip();

  // Rotating classic dark pentagon patches mapped onto sphere
  const px = Math.sin(ball.rollAngleX) * r * 0.48;
  const py = Math.sin(ball.rollAngleY) * r * 0.48;
  ctx.fillStyle = '#0f172a';
  drawPentagon(ctx, drawX + px, drawY + py, r * 0.36, ball.rollAngleX * 0.3);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + ball.rollAngleX * 0.35;
    drawPentagon(
      ctx,
      drawX + px + Math.cos(a) * r * 0.88,
      drawY + py + Math.sin(a) * r * 0.88,
      r * 0.28,
      a,
    );
  }
  // Fine gold championship seam ring hint
  ctx.strokeStyle = 'rgba(245, 184, 46, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(drawX + px, drawY + py, r * 0.56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // High-contrast ink outline
  ctx.strokeStyle = '#09101c';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(drawX, drawY, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawPentagon(ctx, cx, cy, radius, angle) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = angle + (i * Math.PI * 2) / 5;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}
