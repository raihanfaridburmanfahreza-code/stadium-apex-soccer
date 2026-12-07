// Procedural particles: rising curve trails, turf divots, slide-tackle skid marks, confetti, smoke, and camera flashes.

import { WORLD } from './config.js';
import { clamp } from './rng.js';

export function createParticleSystem() {
  return {
    items: [],
    skids: [],
    trail: [],
    flashes: [],
  };
}

export function clearTransientParticles(sys) {
  sys.items.length = 0;
  sys.trail.length = 0;
  sys.flashes.length = 0;
}

export function clearAllParticles(sys) {
  clearTransientParticles(sys);
  sys.skids.length = 0;
}

export function recordBallTrail(sys, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.owner || speed < 185) {
    if (sys.trail.length > 0) sys.trail.shift();
    return;
  }
  const kind =
    ball.lastKickType === 'shot'
      ? ball.lastShotCurled
        ? 'curl'
        : 'power'
      : ball.lastKickType === 'lob'
        ? 'lob'
        : 'pass';

  sys.trail.push({
    x: ball.x,
    y: ball.y,
    z: ball.z,
    life: kind === 'pass' ? 0.24 : 0.48,
    maxLife: kind === 'pass' ? 0.24 : 0.48,
    speed,
    kind,
  });
  if (sys.trail.length > 34) sys.trail.shift();
}

export function spawnTurfKickBurst(sys, x, y, angle, strength, rng) {
  const count = Math.round(6 + strength * 12);
  for (let i = 0; i < count; i++) {
    const spread = angle + Math.PI + (rng.next() - 0.5) * 1.45;
    const spd = rng.range(35, 130 + strength * 120);
    const isDust = rng.next() < 0.42;
    sys.items.push({
      x: x + rng.range(-4, 4),
      y: y + rng.range(-4, 4),
      z: rng.range(1, 5),
      vx: Math.cos(spread) * spd,
      vy: Math.sin(spread) * spd,
      vz: rng.range(35, 115),
      size: isDust ? rng.range(3.5, 7) : rng.range(2.2, 4.2),
      life: isDust ? rng.range(0.28, 0.48) : rng.range(0.32, 0.62),
      maxLife: 0.62,
      color: isDust ? 'rgba(235, 244, 232, 0.55)' : rng.next() < 0.5 ? '#1c5e2d' : '#3ea353',
      kind: isDust ? 'dust' : 'turf',
      rot: rng.range(0, Math.PI * 2),
      vrot: rng.range(-8, 8),
    });
  }
}

export function spawnSlideSkid(sys, x, y, dx, dy, rng) {
  sys.skids.push({
    x,
    y,
    angle: Math.atan2(dy, dx),
    len: rng.range(10, 18),
    alpha: 0.34,
  });
  if (sys.skids.length > 90) sys.skids.shift();
  for (let i = 0; i < 3; i++) {
    sys.items.push({
      x: x + rng.range(-5, 5),
      y: y + rng.range(-5, 5),
      z: 1,
      vx: -dx * rng.range(25, 85) + rng.range(-30, 30),
      vy: -dy * rng.range(25, 85) + rng.range(-30, 30),
      vz: rng.range(25, 70),
      size: rng.range(2, 4),
      life: rng.range(0.25, 0.45),
      maxLife: 0.45,
      color: i === 0 ? 'rgba(220, 235, 215, 0.45)' : '#1e5b2c',
      kind: 'turf',
      rot: rng.range(0, 6),
      vrot: rng.range(-6, 6),
    });
  }
}

export function spawnPostSparks(sys, x, y, rng) {
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, Math.PI * 2);
    const spd = rng.range(70, 230);
    sys.items.push({
      x,
      y,
      z: rng.range(8, 22),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      vz: rng.range(40, 140),
      size: rng.range(2.2, 4),
      life: rng.range(0.25, 0.5),
      maxLife: 0.5,
      color: i % 2 === 0 ? '#fef08a' : '#ffffff',
      kind: 'spark',
      rot: a,
      vrot: 0,
    });
  }
}

export function spawnGoalCelebration(sys, goalSide, club, rng) {
  const gx = goalSide === 'left' ? WORLD.pitchLeft - 24 : WORLD.pitchRight + 24;
  const inward = goalSide === 'left' ? 1 : -1;
  const palette = [club.primary, club.secondary, '#ffffff', '#ffd15c'];

  // Confetti cannons erupting behind and beside the scoring goal
  for (let i = 0; i < 135; i++) {
    const originY = WORLD.centerY + rng.range(-225, 225);
    const spread = (rng.next() - 0.5) * 1.55;
    const speed = rng.range(90, 355);
    sys.items.push({
      x: gx + rng.range(-24, 14) * inward,
      y: originY,
      z: rng.range(10, 56),
      vx: Math.cos(spread) * speed * inward + rng.range(-38, 38),
      vy: Math.sin(spread) * speed,
      vz: rng.range(75, 240),
      size: rng.range(5.5, 10.2),
      life: rng.range(1.9, 3.2),
      maxLife: 3.2,
      color: rng.pick(palette),
      kind: 'confetti',
      rot: rng.range(0, Math.PI * 2),
      vrot: rng.range(-9, 9),
    });
  }

  // Soft stadium pyro glow plumes behind goal corners
  for (const offsetY of [-105, 105]) {
    for (let j = 0; j < 10; j++) {
      sys.items.push({
        x: gx - inward * rng.range(8, 28),
        y: WORLD.centerY + offsetY + rng.range(-18, 18),
        z: rng.range(8, 28),
        vx: inward * rng.range(14, 52),
        vy: rng.range(-24, 24),
        vz: rng.range(20, 55),
        size: rng.range(14, 28),
        life: rng.range(1.1, 2.2),
        maxLife: 2.2,
        color: j % 2 === 0 ? club.primary : '#fde68a',
        kind: 'plume',
        rot: 0,
        vrot: 0,
      });
    }
  }

  // Camera flashes rippling across the stands
  for (let k = 0; k < 28; k++) {
    const band = k % 4;
    let fx = rng.range(40, WORLD.width - 40);
    let fy = rng.range(16, 76);
    if (band === 1) fy = rng.range(WORLD.height - 76, WORLD.height - 16);
    else if (band === 2) { fx = rng.range(16, 76); fy = rng.range(80, WORLD.height - 80); }
    else if (band === 3) { fx = rng.range(WORLD.width - 76, WORLD.width - 16); fy = rng.range(80, WORLD.height - 80); }
    sys.flashes.push({
      x: fx,
      y: fy,
      delay: rng.range(0, 1.4),
      life: 0.24,
      maxLife: 0.24,
      radius: rng.range(6, 15),
    });
  }
}

export function stepParticles(sys, dt) {
  for (let i = sys.trail.length - 1; i >= 0; i--) {
    sys.trail[i].life -= dt;
    if (sys.trail[i].life <= 0) sys.trail.splice(i, 1);
  }

  for (let i = sys.items.length - 1; i >= 0; i--) {
    const p = sys.items[i];
    p.life -= dt;
    if (p.life <= 0) {
      sys.items.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'confetti') {
      p.vz -= 120 * dt;
      p.vx *= 0.975;
      p.vy *= 0.975;
      p.z = Math.max(0, p.z + p.vz * dt);
      if (p.z === 0) { p.vx *= 0.86; p.vy *= 0.86; }
    } else if (p.kind === 'plume') {
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.size += dt * 14;
    } else {
      p.vz -= 340 * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
    p.rot += p.vrot * dt;
  }

  for (let i = sys.flashes.length - 1; i >= 0; i--) {
    const f = sys.flashes[i];
    if (f.delay > 0) {
      f.delay -= dt;
      continue;
    }
    f.life -= dt;
    if (f.life <= 0) sys.flashes.splice(i, 1);
  }

  for (const s of sys.skids) {
    s.alpha = clamp(s.alpha - dt * 0.0025, 0.08, 0.34);
  }
}

export function renderSkidDecals(ctx, sys) {
  if (sys.skids.length === 0) return;
  for (const s of sys.skids) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = `rgba(24, 58, 22, ${s.alpha.toFixed(3)})`;
    ctx.fillRect(-s.len * 0.5, -3.5, s.len, 2.5);
    ctx.fillRect(-s.len * 0.5, 1.2, s.len, 2.5);
    ctx.restore();
  }
}

export function renderBallTrail(ctx, sys) {
  const pts = sys.trail;
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const frac = i / pts.length;
    const alpha = clamp((b.life / b.maxLife) * frac, 0, 1);
    const isHeavy = b.kind === 'power' || b.kind === 'curl';
    const width = (b.kind === 'pass' ? 7.5 : isHeavy ? 18 : 11) * frac;

    if (isHeavy) {
      // Soft outer comet glow so rising curved shots pop in shrunk contact sheets
      ctx.strokeStyle = `rgba(249, 115, 22, ${(alpha * 0.34).toFixed(3)})`;
      ctx.lineWidth = width * 1.8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - a.z * 0.78);
      ctx.lineTo(b.x, b.y - b.z * 0.78);
      ctx.stroke();
    }

    let stroke = `rgba(248, 250, 252, ${(alpha * 0.62).toFixed(3)})`;
    if (b.kind === 'power') stroke = `rgba(245, 184, 46, ${(alpha * 0.92).toFixed(3)})`;
    else if (b.kind === 'curl') stroke = `rgba(255, 214, 70, ${(alpha * 0.96).toFixed(3)})`;
    else if (b.kind === 'lob') stroke = `rgba(186, 230, 253, ${(alpha * 0.76).toFixed(3)})`;

    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - a.z * 0.78);
    ctx.lineTo(b.x, b.y - b.z * 0.78);
    ctx.stroke();

    if (isHeavy) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.86).toFixed(3)})`;
      ctx.lineWidth = width * 0.38;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - a.z * 0.78);
      ctx.lineTo(b.x, b.y - b.z * 0.78);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderParticles(ctx, sys) {
  ctx.save();
  for (const p of sys.items) {
    const fade = clamp(p.life / Math.min(p.maxLife, 0.8), 0, 1);
    const py = p.y - p.z * 0.7;
    ctx.globalAlpha = p.kind === 'plume' ? fade * 0.24 : fade;
    if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, py);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
      ctx.restore();
    } else if (p.kind === 'plume') {
      const grad = ctx.createRadialGradient(p.x, py, 2, p.x, py, p.size);
      grad.addColorStop(0, p.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, py, p.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, py, p.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const f of sys.flashes) {
    if (f.delay > 0) continue;
    const t = f.life / f.maxLife;
    ctx.globalAlpha = t * 0.92;
    const grad = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, f.radius * (1.2 - t * 0.3));
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, 'rgba(254, 249, 195, 0.8)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
