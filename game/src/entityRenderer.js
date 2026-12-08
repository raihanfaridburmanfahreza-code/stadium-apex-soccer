// Upright full-body 2.5D articulated athletes (NOT top-down discs!), long floodlight shadows, visible stamina bars,
// tactical passing/curve aim guides, 3D goal replay arcs, penalty target cursor & rotating 3D football.

import { PHYSICS, WORLD } from './config.js';
import { project } from './projection.js';
import { clamp, normalize2 } from './rng.js';

export function renderTacticalGuides25D(ctx, state) {
  const { controlled, ball, passTarget, input, players, teamPressActive, phase, shootout } = state;

  // Interactive Penalty Shootout target crosshairs inside the right 3D goal mouth!
  if (phase === 'penalty' && shootout?.active && shootout.stage === 'ready') {
    const isUserKick = shootout.turnTeam === 'home';
    const targetPt = project(WORLD.pitchRight, shootout.aimY, isUserKick ? shootout.aimZ : 22);
    ctx.save();
    ctx.strokeStyle = isUserKick ? '#ffd15c' : '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(targetPt.x, targetPt.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(targetPt.x - 19, targetPt.y); ctx.lineTo(targetPt.x - 6, targetPt.y);
    ctx.moveTo(targetPt.x + 6, targetPt.y); ctx.lineTo(targetPt.x + 19, targetPt.y);
    ctx.moveTo(targetPt.x, targetPt.y - 19); ctx.lineTo(targetPt.x, targetPt.y - 6);
    ctx.moveTo(targetPt.x, targetPt.y + 6); ctx.lineTo(targetPt.x, targetPt.y + 19);
    ctx.stroke();

    if (isUserKick) {
      const spot = project(shootout.spotX, shootout.spotY, 2);
      ctx.strokeStyle = 'rgba(255, 209, 92, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(spot.x, spot.y);
      ctx.lineTo(targetPt.x, targetPt.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    return;
  }

  if (phase !== 'playing' && phase !== 'kickoff' && phase !== 'setpiece') return;

  ctx.save();

  // Broadcast-grade tactical passing triangle + primary lane chevron + forward run arrow
  if (controlled && ball.owner === controlled && passTarget && !input.shotCharging) {
    const dist = Math.hypot(passTarget.x - controlled.x, passTarget.y - controlled.y);
    if (dist > 36) {
      const pA = project(controlled.x, controlled.y, 0);
      const pB = project(passTarget.x, passTarget.y, 0);

      // Prefer the most forward open third attacker to showcase an attacking triangle
      const candidates = players.filter(
        (m) => m.team === 'home' && !m.isKeeper && m !== controlled && m !== passTarget &&
        Math.hypot(m.x - controlled.x, m.y - controlled.y) < 360 &&
        Math.hypot(m.x - passTarget.x, m.y - passTarget.y) < 420,
      );
      candidates.sort((u, v) => v.x - u.x);
      const third = candidates[0] || null;

      if (third) {
        const pC = project(third.x, third.y, 0);
        // Translucent luminous tactical triangle fill readable even at 252x158 thumbnail size!
        ctx.fillStyle = 'rgba(255, 218, 102, 0.13)';
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.lineTo(pC.x, pC.y);
        ctx.closePath();
        ctx.fill();

        // Crisp secondary support triangle legs
        ctx.strokeStyle = 'rgba(255, 245, 200, 0.56)';
        ctx.lineWidth = 2.1;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pC.x, pC.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Support node ring on third vertex
        const rc = 14.5 * pC.scale;
        ctx.strokeStyle = 'rgba(255, 245, 200, 0.62)';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(pC.x, pC.y, rc, rc * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Soft outer glow under primary passing lane
      ctx.strokeStyle = 'rgba(255, 209, 92, 0.28)';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();

      // Primary sharp dashed passing lane
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
      ctx.lineWidth = 3.0;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Directional chevron arrowhead entering receiver ellipse
      const lang = Math.atan2(pB.y - pA.y, pB.x - pA.x);
      const ax = pB.x - Math.cos(lang) * (20 * pB.scale);
      const ay = pB.y - Math.sin(lang) * (12 * pB.scale);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(lang);
      ctx.fillStyle = '#ffd15c';
      ctx.strokeStyle = 'rgba(7, 12, 22, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(8, 0); ctx.lineTo(-5, -5.5); ctx.lineTo(-2.2, 0); ctx.lineTo(-5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Receiver ground lock ellipse
      const rr = 20 * pB.scale;
      ctx.strokeStyle = '#ffd15c';
      ctx.lineWidth = 2.9;
      ctx.beginPath();
      ctx.ellipse(pB.x, pB.y, rr, rr * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle curved overlapping forward run arrow ahead of receiver into space
      if (passTarget.x > controlled.x + 40 && passTarget.x < WORLD.pitchRight - 140) {
        const runMid = project(passTarget.x + 76, passTarget.y + (passTarget.y < WORLD.centerY ? 16 : -16), 0);
        const runEnd = project(passTarget.x + 148, passTarget.y + (passTarget.y < WORLD.centerY ? 46 : -46), 0);
        ctx.strokeStyle = 'rgba(255, 209, 92, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pB.x + 12 * pB.scale, pB.y);
        ctx.quadraticCurveTo(runMid.x, runMid.y, runEnd.x, runEnd.y);
        ctx.stroke();
        ctx.setLineDash([]);
        const rang = Math.atan2(runEnd.y - runMid.y, runEnd.x - runMid.x);
        ctx.save();
        ctx.translate(runEnd.x, runEnd.y);
        ctx.rotate(rang);
        ctx.fillStyle = '#ffd15c';
        ctx.beginPath();
        ctx.moveTo(7, 0); ctx.lineTo(-4.5, -4.5); ctx.lineTo(-2, 0); ctx.lineTo(-4.5, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Live 3D curved shot preview parabola while charging a power/finesse shot
  if (controlled && input.shotCharging && (ball.owner === controlled || Math.hypot(controlled.x - ball.x, controlled.y - ball.y) < 52)) {
    const p = clamp(input.shotCharge, 0.08, 1);
    const aim = normalize2(input.shotAimX, input.shotAimY);
    const curl = clamp(input.shotCurl, -1, 1);
    const len = 95 + p * 205;
    const perpX = -aim.y;
    const perpY = aim.x;
    const bend = curl * len * 0.34;
    const sweet = p >= 0.65 && p <= 0.86;
    const col = sweet ? 'rgba(255, 209, 92, 0.94)' : p > 0.86 ? 'rgba(248, 113, 113, 0.92)' : 'rgba(74, 222, 128, 0.88)';

    ctx.strokeStyle = col;
    ctx.lineWidth = sweet ? 4.2 : 3.2;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    let prev = null;
    let last = null;
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const wx = ball.x + aim.x * len * t + perpX * bend * t * t;
      const wy = ball.y + aim.y * len * t + perpY * bend * t * t;
      const wz = Math.sin(t * Math.PI * 0.78) * p * 38;
      const pt = project(wx, wy, wz);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
      prev = last;
      last = pt;
    }
    ctx.stroke();
    ctx.setLineDash([]);

    if (prev && last) {
      const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
      ctx.fillStyle = sweet ? '#ffd15c' : p > 0.86 ? '#f87171' : '#4ade80';
      ctx.save();
      ctx.translate(last.x, last.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Secondary team-press red dashed tether when holding C
  if (teamPressActive) {
    const bp = project(ball.x, ball.y, 0);
    for (const p of players) {
      if (p.team === 'home' && p.pressing && p !== controlled) {
        const pp = project(p.x, p.y, 0);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pp.x, pp.y);
        ctx.lineTo(bp.x, bp.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  ctx.restore();
}

export function renderGoalReplayArc25D(ctx, trajectory, time) {
  if (!trajectory || trajectory.length < 3) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Projected ground-shadow curve showing true 3D height separation!
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.lineWidth = 4.2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  for (let i = 0; i < trajectory.length; i++) {
    const gp = project(trajectory[i].x, trajectory[i].y, 0);
    if (i === 0) ctx.moveTo(gp.x, gp.y);
    else ctx.lineTo(gp.x, gp.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer amber-orange radiant halo
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.38)';
  ctx.lineWidth = 17;
  ctx.beginPath();
  for (let i = 0; i < trajectory.length; i++) {
    const pt = project(trajectory[i].x, trajectory[i].y, trajectory[i].z);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  // Golden broadcast 3D arc
  ctx.strokeStyle = 'rgba(255, 214, 70, 0.98)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = 0; i < trajectory.length; i++) {
    const pt = project(trajectory[i].x, trajectory[i].y, trajectory[i].z);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  // Hot white specular core
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  for (let i = 0; i < trajectory.length; i++) {
    const pt = project(trajectory[i].x, trajectory[i].y, trajectory[i].z);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  // Pulsing origin strike marker on turf
  const first = project(trajectory[0].x, trajectory[0].y, 0);
  const pulse = 9 + Math.sin(time * 9) * 2.5;
  ctx.fillStyle = '#ffd15c';
  ctx.strokeStyle = '#09101c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(first.x, first.y, pulse, pulse * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// Expressive upright full-body 2.5D articulated soccer athlete!
export function renderUprightAthlete25D(ctx, p, isControlled, isCarrier, time, showStamina, chargeRatio = 0) {
  const gp = project(p.x, p.y, 0);
  const s = gp.scale * 1.12;
  const speed = Math.hypot(p.vx, p.vy);
  const isDiving = p.diveTimer > 0;
  const isSliding = p.tackleTimer > 0;
  const isCelebrating = p.celebratePhase > 0;
  const dirSign = Math.cos(p.facing) >= -0.05 ? 1 : -1;

  const primary = p.isKeeper ? p.club.keeper : p.club.primary;
  const secondary = p.isKeeper ? p.club.keeperTrim : p.club.secondary;
  const shorts = p.isKeeper ? '#0f172a' : p.club.shorts;
  const socks = p.isKeeper ? p.club.keeper : (p.club.socks || primary);

  ctx.save();

  // 1. Long soft angled stadium floodlight shadow stretched across mowed turf!
  const floodDirX = (p.x - WORLD.centerX) * 0.024 + 9 * s;
  const floodDirY = 5.5 * s;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.ellipse(
    gp.x + floodDirX * 0.65,
    gp.y + floodDirY * 0.45,
    (isDiving || isSliding ? 25 : 15) * s,
    (isDiving || isSliding ? 5.5 : 4.8) * s,
    isDiving || isSliding ? 0 : Math.atan2(floodDirY, floodDirX) * 0.28,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  // Ground contact ambient occlusion shadow directly beneath boots
  ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
  ctx.beginPath();
  ctx.ellipse(gp.x, gp.y + 1.5 * s, (isDiving || isSliding ? 21 : 12.5) * s, 4.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Active-player ground selection ellipse & charge arc
  if (isControlled) {
    const halo = ctx.createRadialGradient(gp.x, gp.y, 6 * s, gp.x, gp.y, 26 * s);
    halo.addColorStop(0, 'rgba(255, 209, 92, 0.45)');
    halo.addColorStop(1, 'rgba(255, 209, 92, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y, 26 * s, 12.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffd15c';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y + 1, 18.5 * s, 8.2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (chargeRatio > 0.04) {
      const sweet = chargeRatio >= 0.65 && chargeRatio <= 0.86;
      ctx.strokeStyle = sweet ? '#ffd15c' : chargeRatio > 0.86 ? '#ef4444' : '#22c55e';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y + 1, 22.5 * s, 10.4 * s, 0, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * clamp(chargeRatio, 0, 1));
      ctx.stroke();
    }
  } else if (isCarrier) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y + 1, 15.5 * s, 7.0 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Sleek translucent ground stamina bar (vivid green / AMBER / RED without clunky black boxes!)
  if (showStamina && !p.isKeeper && (isControlled || p.stamina < 76)) {
    const frac = clamp(p.stamina / 100, 0, 1);
    const bw = 28 * s;
    const bh = 3.5 * s;
    const bx = gp.x - bw * 0.5;
    const by = gp.y + (isControlled ? 11.4 : 8.0) * s;
    ctx.fillStyle = 'rgba(10, 18, 32, 0.78)';
    ctx.beginPath();
    ctx.roundRect(bx - 1, by - 0.9, bw + 2, bh + 1.8, 1.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
    ctx.fillStyle = frac > 0.56 ? '#22c55e' : frac > 0.31 ? '#f59e0b' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(2, bw * frac), bh, 1.0);
    ctx.fill();
  }

  // 4. Articulated Full-Body Pose (Diving GK / Sliding Tackle / Hero Knee-Slide / Sprinting-Kicking-Celebrating!)
  const isKneeSlide = isCelebrating && p.isGoalScorer;
  const strideBob = isKneeSlide
    ? 0
    : isCelebrating
      ? Math.abs(Math.sin(time * 10.5 + p.index)) * 10 * s
      : speed > 18 && !isDiving && !isSliding
        ? Math.abs(Math.sin(p.stridePhase)) * 3.6 * s
        : 0;

  ctx.save();
  ctx.translate(gp.x, gp.y - strideBob);

  if (isDiving) {
    // Dramatic AIRBORNE full-stretch diving goalkeeper (collapses onto turf in final phase!)
    const diveFrac = clamp(p.diveTimer / 0.44, 0, 1);
    const isLateCollapse = p.defeatedDive || diveFrac < 0.32;
    const diveLift = isLateCollapse ? 6.5 * s : (Math.sin(diveFrac * Math.PI) * 20 * s + 10 * s);
    const reachUp = isLateCollapse ? 0.16 : (p.diveDy < 0 ? -0.42 : 0.28);
    const reachDir = p.x > WORLD.centerX ? -1 : 1;
    ctx.translate(0, -diveLift);
    ctx.scale(reachDir * s, s);
    ctx.rotate(reachUp);

    // Trailing socks & cleats
    ctx.strokeStyle = socks;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -2.5); ctx.lineTo(-23, -5);
    ctx.moveTo(-10, 2.5); ctx.lineTo(-22, 5.5);
    ctx.stroke();
    ctx.fillStyle = '#09101c';
    ctx.fillRect(-26, -7, 5, 3.8);
    ctx.fillRect(-25, 3.5, 5, 3.8);

    // Shorts
    ctx.fillStyle = shorts;
    ctx.strokeStyle = '#070c16';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-13, -6, 10, 12, 2);
    ctx.fill(); ctx.stroke();

    // Extended torso jersey
    drawUprightJersey(ctx, -4, -7.2, 16, 14.4, primary, secondary, 'solid', false);

    // Outstretched diving arms + huge bright white goalkeeper gloves!
    ctx.strokeStyle = primary;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(10, -5.5); ctx.lineTo(25, -8.5);
    ctx.moveTo(10, 5.5); ctx.lineTo(24, 6);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#09101c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(26.5, -8.5, 4.4, 0, Math.PI * 2);
    ctx.arc(25.5, 6, 4.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Head looking at incoming ball
    drawProfileHead(ctx, 14.5, -1, 5.6, p.skin, p.hair, p.hairStyle, 1);
  } else if (isSliding) {
    // Committed low horizontal slide tackle lunge!
    const slideDir = p.tackleDx >= 0 ? 1 : -1;
    ctx.translate(0, -6 * s);
    ctx.scale(slideDir * s, s);

    // Bent tucked back leg + lunging outstretched tackling boot
    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(1, 2); ctx.lineTo(13, 3.5);
    ctx.moveTo(-2, -1); ctx.lineTo(6, -6);
    ctx.stroke();
    ctx.strokeStyle = socks;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(11, 3.2); ctx.lineTo(20, 3.5);
    ctx.stroke();
    // Cleat studs forward
    ctx.fillStyle = '#09101c';
    ctx.beginPath();
    ctx.ellipse(22, 3, 4.5, 2.7, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Shorts
    ctx.fillStyle = shorts;
    ctx.strokeStyle = '#070c16';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-7, -4.5, 11, 10, 2);
    ctx.fill(); ctx.stroke();

    // Reclining leaned-back jersey torso
    ctx.save();
    ctx.translate(-9, -4);
    ctx.rotate(-0.48);
    drawUprightJersey(ctx, -7, -7, 14, 14, primary, secondary, p.club.pattern, true);
    ctx.restore();

    // Support arm braced behind
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-13, -6); ctx.lineTo(-19, 3);
    ctx.stroke();

    // Head raised eyeing the ball
    drawProfileHead(ctx, -14.5, -12, 5.6, p.skin, p.hair, p.hairStyle, 1);
  } else if (isKneeSlide) {
    // Signature goal-scorer hero knee-slide celebration with double fist-pump!
    ctx.scale(dirSign * s, s);
    ctx.translate(0, -4);
    // Bent sliding knees & trailing boots
    ctx.strokeStyle = socks;
    ctx.lineWidth = 4.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(1, 0); ctx.lineTo(-14, 2.5);
    ctx.moveTo(4, -2); ctx.lineTo(-10, -1.5);
    ctx.stroke();
    ctx.fillStyle = '#09101c';
    ctx.beginPath();
    ctx.ellipse(-16, 2.5, 4.0, 2.2, 0.1, 0, Math.PI * 2);
    ctx.ellipse(-12, -1.5, 3.8, 2.1, 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Shorts angled back on knees
    ctx.fillStyle = shorts;
    ctx.strokeStyle = '#070c16';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-6, -8.5, 13.5, 7.5, 2.5);
    ctx.fill(); ctx.stroke();
    // Back-leaning triumphant torso & double fist-pump
    ctx.save();
    ctx.translate(0, -7);
    ctx.rotate(-0.22);
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3.9;
    ctx.beginPath();
    ctx.moveTo(-7, -14); ctx.lineTo(-16, -24);
    ctx.stroke();
    drawHand(ctx, -16.5, -24.8, false, p.skin);
    drawUprightJersey(ctx, -8.8, -17.5, 17.6, 16.5, primary, secondary, p.club.pattern, true);
    const isLight = primary === '#f8fafc' || primary === '#facc15';
    ctx.font = '900 10px Bahnschrift, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.92)' : '#070c16';
    ctx.strokeText(String(p.num), 0, -9.2);
    ctx.fillStyle = isLight ? '#09101c' : '#ffffff';
    ctx.fillText(String(p.num), 0, -9.2);
    ctx.strokeStyle = primary;
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(7, -14); ctx.lineTo(15.5, -26);
    ctx.stroke();
    drawHand(ctx, 16, -26.8, false, p.skin);
    ctx.fillStyle = p.skin;
    ctx.fillRect(-2.0, -20.2, 4.0, 3.2);
    drawProfileHead(ctx, 0.8, -24.4, 5.1, p.skin, p.hair, p.hairStyle, 1);
    ctx.restore();
  } else {
    // Full upright sprinting / dribbling / shooting / celebrating 2.5D athletic footballer!
    const stride = speed > 14 ? Math.sin(p.stridePhase) : Math.sin(p.index * 1.9) * 0.24;
    const legSwing = stride * 9.8;
    const kickFrac = p.kickAnim > 0 ? Math.sin(clamp(p.kickAnim / 0.36, 0, 1) * Math.PI) : 0;
    const kickSwing = kickFrac * 16.5;
    const sprintLean = kickFrac > 0.08
      ? -dirSign * kickFrac * 0.28
      : (clamp(speed / 240, 0, 1) * 0.17 + 0.04) * dirSign;
    const celebStyle = p.index % 3; // 0: \o/ hands high, 1: running fist pump, 2: airplane wings

    ctx.scale(s, s);
    ctx.rotate(sprintLean);

    // Back arm (drawn behind torso: sweeping wide for balance during follow-through strike!)
    const armSwing = isCelebrating ? 0 : stride * 8.6;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let bhx = -dirSign * (9.2 + armSwing * 0.62);
    let bhy = -17.5 - Math.abs(armSwing) * 0.38;
    if (isCelebrating) {
      if (celebStyle === 0) { bhx = -14.2; bhy = -41; }
      else if (celebStyle === 1) { bhx = -dirSign * 13.5; bhy = -21; }
      else { bhx = -16.8; bhy = -28.5; }
      ctx.moveTo(-7.2, -28); ctx.lineTo(bhx, bhy);
    } else if (kickFrac > 0.1) {
      bhx = -dirSign * (13.5 + kickFrac * 4.5);
      bhy = -28.5 - kickFrac * 6.5;
      ctx.moveTo(-dirSign * 6.8, -27.5); ctx.lineTo(bhx, bhy);
    } else {
      ctx.moveTo(-dirSign * 6.5, -27.5);
      ctx.lineTo(bhx, bhy);
    }
    ctx.stroke();
    drawHand(ctx, bhx, bhy, p.isKeeper, p.skin);

    // Back leg (longer athletic legs: hip at -15.5!)
    const backFootX = -dirSign * (legSwing * 0.92 + (kickSwing > 0 ? 6.5 : 0));
    const backFootY = -1.2 - Math.max(0, legSwing * 0.34);
    drawLeg(ctx, -dirSign * 3.2, -15.2, backFootX, backFootY, shorts, p.skin, socks, secondary, dirSign);

    // Front leg (explosive follow-through kick extension!)
    const frontFootX = dirSign * (kickSwing > 0 ? 4.5 + kickSwing : legSwing * 0.92);
    const frontFootY = -1.2 - (kickSwing > 0 ? kickSwing * 0.56 : Math.max(0, -legSwing * 0.34));
    drawLeg(ctx, dirSign * 3.2, -15.2, frontFootX, frontFootY, shorts, p.skin, socks, secondary, dirSign);

    // Shorts waist/hips block
    ctx.fillStyle = shorts;
    ctx.strokeStyle = '#070c16';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-7.2, -17.6, 14.4, 6.2, 2);
    ctx.fill();
    ctx.stroke();

    // Athletic tapered V-shape jersey torso (`y = -32.8 .. -16.6`)
    drawUprightJersey(ctx, -8.8, -32.8, 17.6, 16.4, primary, secondary, p.isKeeper ? 'solid' : p.club.pattern, true);

    // Crisp dark-outlined jersey number (razor-sharp across diagonal white sashes & chest bands at 768x480!)
    const isLightShirt = primary === '#f8fafc' || primary === '#facc15';
    ctx.font = '900 10.2px Bahnschrift, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.7;
    ctx.strokeStyle = isLightShirt ? 'rgba(255,255,255,0.92)' : '#070c16';
    ctx.strokeText(String(p.num), 0, -24.4);
    ctx.fillStyle = isLightShirt ? '#09101c' : '#ffffff';
    ctx.fillText(String(p.num), 0, -24.4);

    // Front arm + hand / bright keeper glove
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let fhx = dirSign * (9.2 - armSwing * 0.62);
    let fhy = -17.5 - Math.abs(armSwing) * 0.32;
    if (isCelebrating) {
      if (celebStyle === 0) { fhx = 14.2; fhy = -41; }
      else if (celebStyle === 1) { fhx = dirSign * 11.5; fhy = -42; }
      else { fhx = 16.8; fhy = -28.5; }
      ctx.moveTo(7.2, -28); ctx.lineTo(fhx, fhy);
    } else if (kickFrac > 0.1) {
      fhx = dirSign * (11.2 + kickFrac * 2.4);
      fhy = -19.5 - kickFrac * 3.0;
      ctx.moveTo(dirSign * 6.8, -27.5); ctx.lineTo(fhx, fhy);
    } else {
      ctx.moveTo(dirSign * 6.8, -27.5);
      ctx.lineTo(fhx, fhy);
    }
    ctx.stroke();
    drawHand(ctx, fhx, fhy, p.isKeeper, p.skin);

    // Neck + Proportional Expressive Head cleanly ABOVE shoulders (~10% sleeker ratio)
    ctx.fillStyle = p.skin;
    ctx.fillRect(-1.9, -35.2, 3.8, 3.0);
    drawProfileHead(ctx, dirSign * 0.9, -39.2, 5.1, p.skin, p.hair, p.hairStyle, dirSign);
  }

  ctx.restore();

  // 5. Crisp overhead broadcast triangle arrow above controlled player
  if (isControlled) {
    const bob = Math.sin(time * 7.5) * 2.4;
    const headTopY = gp.y - strideBob - (isSliding ? 24 : isKneeSlide ? 39 : 50.5) * s + bob;
    ctx.fillStyle = '#ffd15c';
    ctx.strokeStyle = '#070c16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gp.x, headTopY + 7);
    ctx.lineTo(gp.x - 7, headTopY - 3.5);
    ctx.lineTo(gp.x + 7, headTopY - 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isCarrier && p.team === 'away') {
    const headTopY = gp.y - strideBob - 47 * s;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#070c16';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(gp.x, headTopY + 5.5);
    ctx.lineTo(gp.x - 5, headTopY - 2);
    ctx.lineTo(gp.x + 5, headTopY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawLeg(ctx, hipX, hipY, footX, footY, shorts, skin, socks, accent, dirSign) {
  const kneeX = (hipX + footX) * 0.5 + dirSign * 1.4;
  const kneeY = (hipY + footY) * 0.5;
  ctx.lineCap = 'round';
  // Shorts thigh + skin knee
  ctx.strokeStyle = skin;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(kneeX, kneeY);
  ctx.stroke();
  // Tall club sock
  ctx.strokeStyle = socks;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(kneeX, kneeY);
  ctx.lineTo(footX, footY);
  ctx.stroke();
  // Sock band highlight
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(kneeX - 1.5, kneeY - 0.5, 3, 1.5);
  // Boot / cleat
  ctx.fillStyle = '#09101c';
  ctx.beginPath();
  ctx.ellipse(footX + dirSign * 2.0, footY + 0.8, 3.9, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(footX + dirSign * 1.2, footY + 0.2, 2.2, 1.2);
}

function drawHand(ctx, x, y, isKeeper, skin) {
  ctx.fillStyle = isKeeper ? '#ffffff' : skin;
  ctx.strokeStyle = '#09101c';
  ctx.lineWidth = isKeeper ? 1.2 : 0.7;
  ctx.beginPath();
  ctx.arc(x, y, isKeeper ? 3.8 : 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawUprightJersey(ctx, x, y, w, h, primary, secondary, pattern, tapered) {
  ctx.save();
  ctx.beginPath();
  if (tapered) {
    // Athletic V-shaped broad shoulders tapering neatly to waist
    ctx.moveTo(x + 2, y);
    ctx.lineTo(x + w - 2, y);
    ctx.lineTo(x + w, y + 4);
    ctx.lineTo(x + w - 2.2, y + h);
    ctx.lineTo(x + 2.2, y + h);
    ctx.lineTo(x, y + 4);
    ctx.closePath();
  } else {
    ctx.roundRect(x, y, w, h, 4);
  }
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.clip();

  // Bold high-contrast club kit patterns readable at 252x158 thumbnail size!
  ctx.fillStyle = secondary;
  if (pattern === 'band') {
    ctx.fillRect(x, y + h * 0.26, w, h * 0.24);
    ctx.fillRect(x, y, w, 2.6);
  } else if (pattern === 'hoops') {
    ctx.fillRect(x, y + h * 0.16, w, h * 0.2);
    ctx.fillRect(x, y + h * 0.56, w, h * 0.2);
  } else if (pattern === 'sash') {
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + 6, y);
    ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - 6, y + h);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'stripes') {
    const sw = w / 5;
    ctx.fillRect(x + sw * 0.5, y, sw, h);
    ctx.fillRect(x + sw * 2.5, y, sw, h);
    ctx.fillRect(x + sw * 4.2, y, sw, h);
  } else if (pattern === 'chevron') {
    ctx.beginPath();
    ctx.moveTo(x, y + 2); ctx.lineTo(x + w * 0.5, y + h * 0.52); ctx.lineTo(x + w, y + 2);
    ctx.lineTo(x + w, y + 6.8); ctx.lineTo(x + w * 0.5, y + h * 0.8); ctx.lineTo(x, y + 6.8);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'halves') {
    ctx.fillRect(x + w * 0.5, y, w * 0.5, h);
  }

  // Subtle floodlight top-down rim lighting gradient for 3D depth!
  const lit = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  lit.addColorStop(0, 'rgba(255,255,255,0.28)');
  lit.addColorStop(0.5, 'rgba(255,255,255,0)');
  lit.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = lit;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // Sharp dark silhouette outline
  ctx.strokeStyle = '#070c16';
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  if (tapered) {
    ctx.moveTo(x + 2, y);
    ctx.lineTo(x + w - 2, y);
    ctx.lineTo(x + w, y + 4);
    ctx.lineTo(x + w - 2.2, y + h);
    ctx.lineTo(x + 2.2, y + h);
    ctx.lineTo(x, y + 4);
    ctx.closePath();
  } else {
    ctx.roundRect(x, y, w, h, 4);
  }
  ctx.stroke();

  // V-neck collar highlight
  if (tapered) {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.34, y);
    ctx.lineTo(x + w * 0.5, y + 3.2);
    ctx.lineTo(x + w * 0.66, y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawProfileHead(ctx, x, y, r, skin, hair, style, dirSign) {
  ctx.fillStyle = skin;
  ctx.strokeStyle = '#070c16';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Varied athletic hairstyles
  ctx.fillStyle = hair;
  if (style === 'afro') {
    ctx.beginPath();
    ctx.arc(x - dirSign * 0.8, y - 1.6, r * 1.06, Math.PI * 0.92, Math.PI * 2.08);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x - dirSign * 0.7, y - 1.1, r * 0.95, Math.PI * 0.96, Math.PI * 2.06);
    ctx.closePath();
    ctx.fill();
    if (style === 'swept') {
      ctx.beginPath();
      ctx.ellipse(x + dirSign * 1.4, y - r * 0.78, 3.6, 1.8, dirSign * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (style === 'headband') {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.85, y - r * 0.25);
    ctx.lineTo(x + r * 0.85, y - r * 0.25);
    ctx.stroke();
  }

  // Tiny directional eye dot for lively facing readability
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(x + dirSign * r * 0.44, y + 0.3, 0.95, 0, Math.PI * 2);
  ctx.fill();
}

export function renderSoccerBall25D(ctx, ball) {
  const gp = project(ball.x, ball.y, 0);
  const bp = project(ball.x, ball.y, ball.z);
  const speed = Math.hypot(ball.vx, ball.vy);
  const elev = ball.z;
  const r = PHYSICS.ballRadius * bp.scale * (1 + clamp(elev * 0.008, 0, 0.48));

  ctx.save();

  // 1. Crisp detached DARK ground shadow ellipse on the turf: unmistakable 3D ball rise!
  const shScale = clamp(1 - elev * 0.004, 0.58, 1.08);
  const shAlpha = clamp(0.64 - elev * 0.0032, 0.34, 0.64);
  const shOffX = 2 + elev * 0.14;
  ctx.fillStyle = `rgba(4, 10, 6, ${shAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(gp.x + shOffX, gp.y + 1.2, PHYSICS.ballRadius * 1.38 * gp.scale * shScale, PHYSICS.ballRadius * 0.58 * gp.scale * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Subtle vertical altitude drop-line on lofted rising shots/lobs (no pale white shadow ring!)
  if (elev > 7 && !ball.inGoalSide) {
    ctx.strokeStyle = `rgba(255, 240, 178, ${clamp((elev - 7) / 60, 0.18, 0.42).toFixed(3)})`;
    ctx.lineWidth = 1.35;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(gp.x, gp.y);
    ctx.lineTo(bp.x, bp.y + r * 0.85);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(4, 10, 6, 0.42)';
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y, PHYSICS.ballRadius * 0.85 * gp.scale, PHYSICS.ballRadius * 0.36 * gp.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Contrast halo (dark shadow pocket when inside bulging golden goal net so ball POPS at 252x158!)
  if (ball.inGoalSide) {
    const pocket = ctx.createRadialGradient(bp.x, bp.y, r * 0.72, bp.x, bp.y, r * 2.25);
    pocket.addColorStop(0, 'rgba(6, 12, 24, 0.72)');
    pocket.addColorStop(0.55, 'rgba(6, 12, 24, 0.28)');
    pocket.addColorStop(1, 'rgba(6, 12, 24, 0)');
    ctx.fillStyle = pocket;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, r * 2.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (speed > 260 || elev > 10) {
    const halo = ctx.createRadialGradient(bp.x, bp.y, r * 0.5, bp.x, bp.y, r * 2.4);
    const isShot = ball.lastKickType === 'shot';
    halo.addColorStop(0, isShot ? 'rgba(255, 214, 72, 0.62)' : 'rgba(255, 255, 255, 0.38)');
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Shaded 3D championship football with rotating pentagon panels
  const sphere = ctx.createRadialGradient(bp.x - r * 0.34, bp.y - r * 0.36, r * 0.1, bp.x, bp.y, r);
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.7, '#eef2f6');
  sphere.addColorStop(1, '#8fa0b5');

  ctx.save();
  ctx.beginPath();
  ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2);
  ctx.fillStyle = sphere;
  ctx.fill();
  ctx.clip();

  const px = Math.sin(ball.rollAngleX) * r * 0.46;
  const py = Math.sin(ball.rollAngleY) * r * 0.46;
  ctx.fillStyle = '#0b1220';
  drawPentagon(ctx, bp.x + px, bp.y + py, r * 0.36, ball.rollAngleX * 0.32);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + ball.rollAngleX * 0.36;
    drawPentagon(ctx, bp.x + px + Math.cos(a) * r * 0.88, bp.y + py + Math.sin(a) * r * 0.88, r * 0.28, a);
  }
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(bp.x + px, bp.y + py, r * 0.56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#070c16';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2);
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
