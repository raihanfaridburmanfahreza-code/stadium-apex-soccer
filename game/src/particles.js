// 2.5D projected particles: 3D curved ball comet ribbons + ground shadow ribbon, turf divots, slide skids,
// and FULL-STADIUM 4-stand goal confetti, warm corner pyro flares & 70+ twinkling photographer camera flashes!

import { WORLD } from './config.js';
import { project } from './projection.js';
import { clamp } from './rng.js';

export function createParticleSystem() {
  return {
    items: [],
    skids: [],
    trail: [],
    flashes: [],
    rings: [],
  };
}

export function clearTransientParticles(sys) {
  sys.items.length = 0;
  sys.trail.length = 0;
  sys.flashes.length = 0;
  sys.rings.length = 0;
}

export function clearAllParticles(sys) {
  clearTransientParticles(sys);
  sys.skids.length = 0;
}

export function recordBallTrail(sys, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.owner || speed < 175) {
    if (sys.trail.length > 0) sys.trail.shift();
    return;
  }
  const kind =
    ball.lastKickType === 'shot'
      ? (ball.lastShotCurled ? 'curl' : 'power')
      : ball.lastKickType === 'lob'
        ? 'lob'
        : 'pass';

  sys.trail.push({
    x: ball.x,
    y: ball.y,
    z: ball.z,
    life: kind === 'pass' ? 0.25 : 0.54,
    maxLife: kind === 'pass' ? 0.25 : 0.54,
    kind,
  });
  if (sys.trail.length > 38) sys.trail.shift();
}

export function spawnStrikeShockRing(sys, x, y, z, color = '#ffd15c') {
  sys.rings.push({ x, y, z, radius: 6, maxRadius: 46, life: 0.34, maxLife: 0.34, color });
}

export function spawnTurfKickBurst(sys, x, y, angle, strength, rng) {
  const count = Math.round(7 + strength * 14);
  for (let i = 0; i < count; i++) {
    const spread = angle + Math.PI + (rng.next() - 0.5) * 1.5;
    const spd = rng.range(38, 135 + strength * 125);
    const isDust = rng.next() < 0.42;
    sys.items.push({
      screenSpace: false,
      x: x + rng.range(-4, 4),
      y: y + rng.range(-4, 4),
      z: rng.range(1, 6),
      vx: Math.cos(spread) * spd,
      vy: Math.sin(spread) * spd,
      vz: rng.range(38, 125),
      size: isDust ? rng.range(3.5, 7.2) : rng.range(2.4, 4.5),
      life: isDust ? rng.range(0.28, 0.48) : rng.range(0.32, 0.62),
      maxLife: 0.62,
      color: isDust ? 'rgba(235, 244, 232, 0.58)' : rng.next() < 0.5 ? '#1b5e2b' : '#4ade80',
      kind: isDust ? 'dust' : 'turf',
      rot: rng.range(0, 6.28),
      vrot: rng.range(-8, 8),
    });
  }
}

export function spawnSlideSkid(sys, x, y, dx, dy, rng) {
  sys.skids.push({ x, y, dx, dy, len: rng.range(14, 22), alpha: 0.42 });
  if (sys.skids.length > 96) sys.skids.shift();
  for (let i = 0; i < 3; i++) {
    sys.items.push({
      screenSpace: false,
      x: x + rng.range(-5, 5),
      y: y + rng.range(-5, 5),
      z: 1,
      vx: -dx * rng.range(28, 90) + rng.range(-30, 30),
      vy: -dy * rng.range(28, 90) + rng.range(-30, 30),
      vz: rng.range(25, 75),
      size: rng.range(2.2, 4.4),
      life: rng.range(0.26, 0.48),
      maxLife: 0.48,
      color: i === 0 ? 'rgba(226, 240, 220, 0.5)' : '#1d5b2b',
      kind: 'turf',
      rot: rng.range(0, 6),
      vrot: rng.range(-6, 6),
    });
  }
}

export function spawnPostSparks(sys, x, y, rng) {
  spawnStrikeShockRing(sys, x, y, 22, '#fef08a');
  for (let i = 0; i < 18; i++) {
    const a = rng.range(0, Math.PI * 2);
    const spd = rng.range(75, 240);
    sys.items.push({
      screenSpace: false,
      x, y, z: rng.range(12, 34),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      vz: rng.range(45, 150),
      size: rng.range(2.5, 4.4),
      life: rng.range(0.28, 0.55),
      maxLife: 0.55,
      color: i % 2 === 0 ? '#fef08a' : '#ffffff',
      kind: 'spark',
      rot: a,
      vrot: 0,
    });
  }
}

// STADIUM-WIDE 4-STAND GOAL ERUPTION (spreads across North, South, West & East so 252x158 thumbnail explodes with energy!)
export function spawnGoalCelebration(sys, goalSide, club, rng) {
  const palette = [club.primary, club.secondary, '#ffffff', '#ffd15c', '#fef08a'];

  // A. North Grandstand overhead confetti cannons (88 streamers across full width!)
  for (let i = 0; i < 88; i++) {
    sys.items.push({
      screenSpace: true,
      x: rng.range(95, WORLD.width - 95),
      y: rng.range(84, 198),
      z: 0,
      vx: rng.range(-95, 95),
      vy: rng.range(40, 185),
      vz: 0,
      size: rng.range(6.5, 11.5),
      life: rng.range(2.1, 3.4),
      maxLife: 3.4,
      color: rng.pick(palette),
      kind: 'confetti',
      rot: rng.range(0, 6.28),
      vrot: rng.range(-10, 10),
    });
  }

  // B. West & East Endline confetti showers (72 streamers firing inward from BOTH ends!)
  for (const isLeft of [true, false]) {
    const baseX = isLeft ? 78 : WORLD.width - 78;
    const dir = isLeft ? 1 : -1;
    const count = (goalSide === 'left') === isLeft ? 48 : 28;
    for (let i = 0; i < count; i++) {
      sys.items.push({
        screenSpace: true,
        x: baseX + rng.range(-36, 26) * dir,
        y: rng.range(185, 650),
        z: 0,
        vx: dir * rng.range(55, 290),
        vy: rng.range(-135, 95),
        vz: 0,
        size: rng.range(6.5, 11.8),
        life: rng.range(2.0, 3.4),
        maxLife: 3.4,
        color: rng.pick(palette),
        kind: 'confetti',
        rot: rng.range(0, 6.28),
        vrot: rng.range(-11, 11),
      });
    }
  }

  // C. Near South foreground confetti eruption (54 big streamers rising over bottom stand!)
  for (let i = 0; i < 54; i++) {
    sys.items.push({
      screenSpace: true,
      x: rng.range(60, WORLD.width - 60),
      y: rng.range(662, 725),
      z: 0,
      vx: rng.range(-105, 105),
      vy: rng.range(-180, -55),
      vz: 0,
      size: rng.range(7.5, 12.8),
      life: rng.range(1.9, 3.2),
      maxLife: 3.2,
      color: rng.pick(palette),
      kind: 'confetti',
      rot: rng.range(0, 6.28),
      vrot: rng.range(-10, 10),
    });
  }

  // D. Soft warm pyro glow plumes across ALL 4 stadium corners + behind goal (never a tall narrow rectangle!)
  const pyroSpots = [
    [138, 194], [420, 188], [860, 188], [WORLD.width - 138, 194],
    [82, 340], [82, 540], [WORLD.width - 82, 340], [WORLD.width - 82, 540],
    [220, 682], [1060, 682],
  ];
  for (const [px, py] of pyroSpots) {
    for (let j = 0; j < 3; j++) {
      sys.items.push({
        screenSpace: true,
        x: px + rng.range(-18, 18),
        y: py + rng.range(-10, 10),
        z: 0,
        vx: rng.range(-18, 18),
        vy: rng.range(-48, -14),
        vz: 0,
        size: rng.range(24, 44),
        life: rng.range(1.4, 2.5),
        maxLife: 2.5,
        color: j % 2 === 0 ? club.primary : '#fde047',
        kind: 'plume',
        rot: 0,
        vrot: 0,
      });
    }
  }

  // E. 72 sparkling photographer camera flashes distributed evenly across ALL FOUR stands!
  for (let k = 0; k < 72; k++) {
    let fx = 0;
    let fy = 0;
    const band = k % 6;
    if (band <= 2) {
      fx = rng.range(112, WORLD.width - 112);
      fy = rng.range(92, 182); // North multi-tier grandstand
    } else if (band === 3) {
      fx = rng.range(14, 118);
      fy = rng.range(210, 650); // West ultras terrace
    } else if (band === 4) {
      fx = rng.range(WORLD.width - 118, WORLD.width - 14);
      fy = rng.range(210, 650); // East terrace
    } else {
      fx = rng.range(40, WORLD.width - 40);
      fy = rng.range(684, 722); // South near foreground stand
    }
    sys.flashes.push({
      x: fx,
      y: fy,
      delay: k < 38 ? 0 : rng.range(0.05, 1.15), // 38 flashes fire immediately on goal frame!
      life: 0.34,
      maxLife: 0.34,
      radius: rng.range(10, 22),
    });
  }
}

export function stepParticles(sys, dt) {
  for (let i = sys.trail.length - 1; i >= 0; i--) {
    sys.trail[i].life -= dt;
    if (sys.trail[i].life <= 0) sys.trail.splice(i, 1);
  }

  for (let i = sys.rings.length - 1; i >= 0; i--) {
    const r = sys.rings[i];
    r.life -= dt;
    r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 11);
    if (r.life <= 0) sys.rings.splice(i, 1);
  }

  for (let i = sys.items.length - 1; i >= 0; i--) {
    const p = sys.items[i];
    p.life -= dt;
    if (p.life <= 0) { sys.items.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.screenSpace) {
      if (p.kind === 'confetti') {
        p.vy += 45 * dt;
        p.vx *= 0.985;
        p.vy *= 0.985;
      } else if (p.kind === 'plume') {
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.size += dt * 16;
      }
    } else {
      p.vz -= 350 * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
    p.rot += p.vrot * dt;
  }

  for (let i = sys.flashes.length - 1; i >= 0; i--) {
    const f = sys.flashes[i];
    if (f.delay > 0) { f.delay -= dt; continue; }
    f.life -= dt;
    if (f.life <= 0) sys.flashes.splice(i, 1);
  }

  for (const s of sys.skids) {
    s.alpha = clamp(s.alpha - dt * 0.0022, 0.1, 0.42);
  }
}

export function renderSkidDecals25D(ctx, sys) {
  if (sys.skids.length === 0) return;
  ctx.save();
  for (const s of sys.skids) {
    const a = project(s.x - s.dx * s.len * 0.55, s.y - s.dy * s.len * 0.55, 0);
    const b = project(s.x + s.dx * s.len * 0.55, s.y + s.dy * s.len * 0.55, 0);
    const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    grad.addColorStop(0, `rgba(14, 38, 12, ${(s.alpha * 0.25).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(14, 38, 12, ${(s.alpha * 0.88).toFixed(3)})`);
    grad.addColorStop(1, `rgba(14, 38, 12, ${s.alpha.toFixed(3)})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3.1 * a.scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 2.1); ctx.lineTo(b.x, b.y - 2.1);
    ctx.moveTo(a.x, a.y + 2.3); ctx.lineTo(b.x, b.y + 2.3);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderBallTrail25D(ctx, sys) {
  const pts = sys.trail;
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // First draw subtle DARK projected ground-shadow ribbon on the turf to accentuate 3D vertical rise!
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (b.z < 3 && a.z < 3) continue;
    const ga = project(a.x, a.y, 0);
    const gb = project(b.x, b.y, 0);
    const frac = i / pts.length;
    const alpha = clamp((b.life / b.maxLife) * frac * 0.34, 0, 0.38);
    ctx.strokeStyle = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 7 * frac * gb.scale;
    ctx.beginPath();
    ctx.moveTo(ga.x + 3, ga.y + 2);
    ctx.lineTo(gb.x + 3, gb.y + 2);
    ctx.stroke();
  }

  // Elevated glowing 3D tapered comet ribbon
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const pa = project(a.x, a.y, a.z);
    const pb = project(b.x, b.y, b.z);
    const frac = i / pts.length;
    const alpha = clamp((b.life / b.maxLife) * frac, 0, 1);
    const isHeavy = b.kind === 'power' || b.kind === 'curl';
    const w = (b.kind === 'pass' ? 7 : isHeavy ? 17.5 : 10.5) * frac * pb.scale;

    if (isHeavy) {
      ctx.strokeStyle = `rgba(249, 115, 22, ${(alpha * 0.38).toFixed(3)})`;
      ctx.lineWidth = w * 1.9;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }

    ctx.strokeStyle =
      b.kind === 'curl' ? `rgba(255, 214, 68, ${(alpha * 0.98).toFixed(3)})`
        : b.kind === 'power' ? `rgba(245, 184, 46, ${(alpha * 0.94).toFixed(3)})`
          : b.kind === 'lob' ? `rgba(186, 230, 253, ${(alpha * 0.78).toFixed(3)})`
            : `rgba(248, 250, 252, ${(alpha * 0.65).toFixed(3)})`;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();

    if (isHeavy) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = w * 0.38;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderParticles25D(ctx, sys) {
  ctx.save();

  // Strike shockwave rings
  for (const r of sys.rings) {
    const pt = project(r.x, r.y, r.z);
    const t = clamp(r.life / r.maxLife, 0, 1);
    ctx.globalAlpha = t * 0.78;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3 * t + 1;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r.radius * pt.scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const p of sys.items) {
    const fade = clamp(p.life / Math.min(p.maxLife, 0.85), 0, 1);
    let sx = p.x;
    let sy = p.y;
    let sc = 1;
    if (!p.screenSpace) {
      const pt = project(p.x, p.y, p.z);
      sx = pt.x; sy = pt.y; sc = pt.scale;
    }

    if (p.kind === 'confetti') {
      // Keep roof Jumbotron text and inner goal-net pockets uncluttered so scoreline & ball pop clearly
      if (sx > 536 && sx < 744 && sy > 52 && sy < 95) continue;
      const inRightPocket = sx > 1076 && sx < 1205 && sy > 314 && sy < 448;
      const inLeftPocket = sx > 75 && sx < 204 && sy > 314 && sy < 448;
      if (inRightPocket || inLeftPocket) continue;
      ctx.globalAlpha = fade;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
      ctx.restore();
    } else if (p.kind === 'plume') {
      ctx.globalAlpha = fade * 0.26;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, p.size);
      g.addColorStop(0, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = fade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * 0.58 * sc, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sparkling photographer camera flash starbursts across all 4 stands!
  for (const f of sys.flashes) {
    if (f.delay > 0) continue;
    const t = clamp(f.life / f.maxLife, 0, 1);
    ctx.globalAlpha = t * 0.96;
    const g = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, f.radius);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, 'rgba(254, 249, 195, 0.88)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle 4-point star cross flash spike
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2;
    const arm = f.radius * 0.85;
    ctx.beginPath();
    ctx.moveTo(f.x - arm, f.y); ctx.lineTo(f.x + arm, f.y);
    ctx.moveTo(f.x, f.y - arm); ctx.lineTo(f.x, f.y + arm);
    ctx.stroke();
  }
  ctx.restore();
}
