// Exact 2.5D broadcast TV-camera pinhole perspective projection & inverse unprojection.
// Keeps simulation physics in canonical flat pitch coordinates (wx, wy, wz) while rendering
// a dramatic foreshortened stadium trapezoid with true vertical height (z) and depth scaling.

import { WORLD } from './config.js';

export const PROJ = {
  topY: 212,          // screen Y of far north touchline
  bottomY: 662,       // screen Y of near south touchline
  farHalfW: 446,      // half screen width of pitch at far north touchline (span 892px)
  nearHalfW: 562,     // half screen width of pitch at near south touchline (span 1124px)
  farScale: 0.77,     // entity visual scale at far touchline
  nearScale: 1.08,    // entity visual scale at near touchline
  zLift: 1.18,        // screen pixels per world z unit (at scale = 1)
  perspK: 0.27,       // pinhole foreshortening factor (>0 compresses far rows naturally)
};

// Map normalized depth u in (-inf..+inf) (0=north touchline, 1=south touchline) to projective factor p
function depthToProj(u) {
  const k = PROJ.perspK;
  const denom = 1 + k * (1 - u);
  return u / Math.max(0.28, denom);
}

// Exact inverse of depthToProj for crisp mouse-to-pitch aiming
function projToDepth(p) {
  const k = PROJ.perspK;
  return (p * (1 + k)) / Math.max(0.25, 1 + k * p);
}

export function project(wx, wy, wz = 0) {
  const u = (wy - WORLD.pitchTop) / WORLD.pitchHeight;
  const p = depthToProj(u);
  const nx = (wx - WORLD.centerX) / (WORLD.pitchWidth * 0.5);
  const halfW = PROJ.farHalfW + (PROJ.nearHalfW - PROJ.farHalfW) * p;
  const scale = PROJ.farScale + (PROJ.nearScale - PROJ.farScale) * p;
  const sx = WORLD.centerX + nx * halfW;
  const groundY = PROJ.topY + (PROJ.bottomY - PROJ.topY) * p;
  const sy = groundY - wz * PROJ.zLift * scale;
  return { x: sx, y: sy, groundY, scale, u, p };
}

export function unproject(sx, sy) {
  const p = (sy - PROJ.topY) / (PROJ.bottomY - PROJ.topY);
  const u = projToDepth(p);
  const halfW = PROJ.farHalfW + (PROJ.nearHalfW - PROJ.farHalfW) * p;
  const nx = (sx - WORLD.centerX) / Math.max(120, halfW);
  return {
    x: WORLD.centerX + nx * (WORLD.pitchWidth * 0.5),
    y: WORLD.pitchTop + u * WORLD.pitchHeight,
  };
}

export function traceProjectedPolygon(ctx, points) {
  for (let i = 0; i < points.length; i++) {
    const pt = project(points[i][0], points[i][1], points[i][2] || 0);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.closePath();
}

export function traceProjectedArc(ctx, cx, cy, radius, startAngle, endAngle, steps = 40) {
  for (let i = 0; i <= steps; i++) {
    const a = startAngle + ((endAngle - startAngle) * i) / steps;
    const pt = project(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 0);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
}

export function getPitchScreenQuad() {
  return {
    tl: project(WORLD.pitchLeft, WORLD.pitchTop, 0),
    tr: project(WORLD.pitchRight, WORLD.pitchTop, 0),
    br: project(WORLD.pitchRight, WORLD.pitchBottom, 0),
    bl: project(WORLD.pitchLeft, WORLD.pitchBottom, 0),
  };
}
