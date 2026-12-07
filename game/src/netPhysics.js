// 2D spring-mass goal net mesh solver for both left and right 3D-perspective goals.

import { WORLD } from './config.js';
import { clamp } from './rng.js';

const COLS = 6;
const ROWS = 10;

export function createGoalNetMesh(side) {
  const isLeft = side === 'left';
  const lineX = isLeft ? WORLD.pitchLeft : WORLD.pitchRight;
  const dir = isLeft ? -1 : 1;
  const topY = WORLD.centerY - WORLD.goalHalfH;
  const spanY = WORLD.goalHalfH * 2;
  const nodes = [];

  for (let r = 0; r <= ROWS; r++) {
    const v = r / ROWS;
    const baseY = topY + v * spanY;
    for (let c = 0; c <= COLS; c++) {
      const u = c / COLS;
      const baseX = lineX + dir * u * WORLD.goalDepth;
      const pinned = c === 0 || (r === 0 && c <= 1) || (r === ROWS && c <= 1);
      nodes.push({
        baseX,
        baseY,
        x: baseX,
        y: baseY,
        vx: 0,
        vy: 0,
        zOff: 0,
        vz: 0,
        u,
        v,
        pinned,
        energy: 0,
      });
    }
  }

  return {
    side,
    cols: COLS,
    rows: ROWS,
    dir,
    lineX,
    nodes,
    flash: 0,
    rippleIntensity: 0,
  };
}

export function createGoalNets() {
  return {
    left: createGoalNetMesh('left'),
    right: createGoalNetMesh('right'),
  };
}

export function nodeAt(net, r, c) {
  return net.nodes[r * (net.cols + 1) + c];
}

export function disturbGoalNet(net, hitX, hitY, vx, vy, radius = 58, scale = 0.65) {
  let maxBoost = 0;
  for (const n of net.nodes) {
    if (n.pinned) continue;
    const dx = n.x - hitX;
    const dy = n.y - hitY;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < radius) {
      const falloff = (1 - d / radius) ** 1.35;
      const pushX = clamp(vx * scale, -480, 480);
      const pushY = clamp(vy * scale, -320, 320);
      n.vx += pushX * falloff;
      n.vy += pushY * falloff;
      n.vz += (Math.abs(vx) * 0.16 + 38) * falloff;
      n.energy = clamp(n.energy + falloff * 1.15, 0, 1.4);
      if (falloff > maxBoost) maxBoost = falloff;
    }
  }
  net.flash = clamp(net.flash + maxBoost * 0.9, 0, 1);
  net.rippleIntensity = clamp(net.rippleIntensity + maxBoost, 0, 1.5);
}

export function stepGoalNetMesh(net, dt) {
  const springAnchor = 95;
  const springNeighbor = 165;
  const damping = Math.exp(-5.4 * dt);
  const { cols, rows, nodes } = net;
  const stride = cols + 1;

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const n = nodes[r * stride + c];
      if (n.pinned) {
        n.x = n.baseX;
        n.y = n.baseY;
        n.vx = 0;
        n.vy = 0;
        n.zOff = 0;
        n.energy *= 0.85;
        continue;
      }

      let fx = (n.baseX - n.x) * springAnchor;
      let fy = (n.baseY - n.y) * springAnchor;
      let fz = -n.zOff * 78;

      if (c > 0) {
        const l = nodes[r * stride + (c - 1)];
        fx += (l.x - l.baseX - (n.x - n.baseX)) * springNeighbor;
        fy += (l.y - l.baseY - (n.y - n.baseY)) * springNeighbor;
        fz += (l.zOff - n.zOff) * 90;
      }
      if (c < cols) {
        const ri = nodes[r * stride + (c + 1)];
        fx += (ri.x - ri.baseX - (n.x - n.baseX)) * springNeighbor;
        fy += (ri.y - ri.baseY - (n.y - n.baseY)) * springNeighbor;
        fz += (ri.zOff - n.zOff) * 90;
      }
      if (r > 0) {
        const t = nodes[(r - 1) * stride + c];
        fx += (t.x - t.baseX - (n.x - n.baseX)) * springNeighbor;
        fy += (t.y - t.baseY - (n.y - n.baseY)) * springNeighbor;
        fz += (t.zOff - n.zOff) * 90;
      }
      if (r < rows) {
        const b = nodes[(r + 1) * stride + c];
        fx += (b.x - b.baseX - (n.x - n.baseX)) * springNeighbor;
        fy += (b.y - b.baseY - (n.y - n.baseY)) * springNeighbor;
        fz += (b.zOff - n.zOff) * 90;
      }

      n.vx = (n.vx + fx * dt) * damping;
      n.vy = (n.vy + fy * dt) * damping;
      n.vz = (n.vz + fz * dt) * damping;
      n.energy = Math.max(0, n.energy - dt * 1.15);
    }
  }

  let peakDisp = 0;
  for (const n of nodes) {
    if (n.pinned) continue;
    n.x += n.vx * dt;
    n.y += n.vy * dt;
    n.zOff = clamp(n.zOff + n.vz * dt, -14, 22);
    const dispX = clamp(n.x - n.baseX, -32, 32);
    const dispY = clamp(n.y - n.baseY, -24, 24);
    n.x = n.baseX + dispX;
    n.y = n.baseY + dispY;
    const mag = Math.sqrt(dispX * dispX + dispY * dispY);
    if (mag > peakDisp) peakDisp = mag;
  }

  net.flash = Math.max(0, net.flash - dt * 1.3);
  net.rippleIntensity = clamp(peakDisp / 24, 0, 1.4);
}

export function resetGoalNets(nets) {
  for (const net of [nets.left, nets.right]) {
    net.flash = 0;
    net.rippleIntensity = 0;
    for (const n of net.nodes) {
      n.x = n.baseX;
      n.y = n.baseY;
      n.vx = 0;
      n.vy = 0;
      n.zOff = 0;
      n.vz = 0;
      n.energy = 0;
    }
  }
}
