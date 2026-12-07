// Broadcast stadium renderer: offscreen mowed turf texture, chalk lines, grandstands, LED boards, floodlights, and 3D spring goals.

import { SPONSORS, WORLD } from './config.js';
import { nodeAt } from './netPhysics.js';
import { clamp, SeededRandom } from './rng.js';

export function createPitchSurfaceCache() {
  const off = document.createElement('canvas');
  off.width = WORLD.width;
  off.height = WORLD.height;
  const ctx = off.getContext('2d');
  renderStaticStadiumAndPitch(ctx);
  return off;
}

function renderStaticStadiumAndPitch(ctx) {
  const { width, height, pitchLeft, pitchRight, pitchTop, pitchBottom, pitchWidth, pitchHeight, centerX, centerY } = WORLD;

  // 1. Concrete stadium bowl base
  ctx.fillStyle = '#0e1726';
  ctx.fillRect(0, 0, width, height);

  // Tiered grandstand seating steps (north, south, west, east)
  const drawTierSteps = (x, y, w, h, count, vertical) => {
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#162235' : '#1b2940';
      if (vertical) {
        const step = h / count;
        ctx.fillRect(x, y + i * step, w, step);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x, y + (i + 1) * step - 1.5, w, 1.5);
      } else {
        const step = w / count;
        ctx.fillRect(x + i * step, y, step, h);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x + (i + 1) * step - 1.5, y, 1.5, h);
      }
    }
  };

  drawTierSteps(68, 0, width - 136, 74, 5, true);
  drawTierSteps(68, height - 74, width - 136, 74, 5, true);
  drawTierSteps(0, 74, 68, height - 148, 4, false);
  drawTierSteps(width - 68, 74, 68, height - 148, 4, false);

  // Vertical concrete aisle stairs in north & south stands
  ctx.fillStyle = '#24354f';
  for (const ax of [210, 425, 640, 855, 1070]) {
    ctx.fillRect(ax - 7, 0, 14, 74);
    ctx.fillRect(ax - 7, height - 74, 14, 74);
  }
  for (const ay of [220, 400, 580]) {
    ctx.fillRect(0, ay - 6, 68, 12);
    ctx.fillRect(width - 68, ay - 6, 68, 12);
  }

  // Stand concrete retaining walls / parapets
  ctx.fillStyle = '#2d405e';
  ctx.fillRect(68, 72, width - 136, 5);
  ctx.fillRect(68, height - 77, width - 136, 5);
  ctx.fillRect(64, 74, 5, height - 148);
  ctx.fillRect(width - 69, 74, 5, height - 148);

  // Corner architectural floodlight plinths
  for (const [cx, cy] of [[0, 0], [width - 68, 0], [0, height - 74], [width - 68, height - 74]]) {
    ctx.fillStyle = '#0c1320';
    ctx.fillRect(cx, cy, 68, 74);
    ctx.strokeStyle = '#263954';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 2, cy + 2, 64, 70);
  }

  // 2. Dark outer stadium track / synthetic apron turf
  const apronGrad = ctx.createRadialGradient(centerX, centerY, 260, centerX, centerY, 720);
  apronGrad.addColorStop(0, '#1e5e32');
  apronGrad.addColorStop(1, '#123820');
  ctx.fillStyle = apronGrad;
  ctx.fillRect(69, 77, width - 138, height - 154);

  // Subtle recessed shadow cast by retaining walls onto apron
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.fillRect(69, 77, width - 138, 9);
  ctx.fillRect(69, height - 86, width - 138, 9);
  ctx.fillRect(69, 77, 10, height - 154);
  ctx.fillRect(width - 79, 77, 10, height - 154);

  // Team technical dugouts (top sideline, left & right of halfway)
  drawDugout(ctx, centerX - 185, 92, 118, 14, '#d92d3a');
  drawDugout(ctx, centerX + 67, 92, 118, 14, '#1d4ed8');

  // 3. Lush mowed striped broadcast grass pitch (rich European floodlit contrast)
  const stripeW = pitchWidth / WORLD.stripes;
  for (let i = 0; i < WORLD.stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1f7737' : '#309a4d';
    ctx.fillRect(pitchLeft + i * stripeW, pitchTop, stripeW + 0.6, pitchHeight);
  }

  // Subtle horizontal cross-cut sheen for authentic championship turf weave
  const hBands = 6;
  const bandH = pitchHeight / hBands;
  for (let r = 0; r < hBands; r++) {
    ctx.fillStyle = r % 2 === 0 ? 'rgba(255, 255, 220, 0.036)' : 'rgba(6, 38, 18, 0.045)';
    ctx.fillRect(pitchLeft, pitchTop + r * bandH, pitchWidth, bandH);
  }

  // Subtle mowed concentric halo ring around the center circle for instant broadcast character
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, WORLD.centerCircleR * 1.0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 230, 0.038)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(centerX, centerY, WORLD.centerCircleR * 0.56, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(6, 36, 16, 0.045)';
  ctx.fill();
  ctx.restore();

  // Warm radial floodlight illumination pooling in heart of pitch + dramatic corner falloff
  const pitchLight = ctx.createRadialGradient(centerX, centerY, 95, centerX, centerY, 635);
  pitchLight.addColorStop(0, 'rgba(255, 252, 214, 0.13)');
  pitchLight.addColorStop(0.58, 'rgba(255, 248, 208, 0.025)');
  pitchLight.addColorStop(1, 'rgba(4, 16, 10, 0.34)');
  ctx.fillStyle = pitchLight;
  ctx.fillRect(pitchLeft, pitchTop, pitchWidth, pitchHeight);

  // Deterministic micro turf grain blades so grass never looks flat or plastic
  const rng = new SeededRandom(7731);
  ctx.save();
  ctx.beginPath();
  ctx.rect(pitchLeft, pitchTop, pitchWidth, pitchHeight);
  ctx.clip();
  for (let i = 0; i < 4200; i++) {
    const gx = pitchLeft + rng.next() * pitchWidth;
    const gy = pitchTop + rng.next() * pitchHeight;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(12, 48, 22, 0.095)' : 'rgba(180, 245, 165, 0.065)';
    ctx.fillRect(gx, gy, rng.range(1, 2.8), rng.range(1, 2.0));
  }

  // Slightly worn natural goalmouth & penalty-spot grass patches
  for (const gx of [pitchLeft + 18, pitchRight - 18]) {
    const wear = ctx.createRadialGradient(gx, centerY, 5, gx, centerY, 62);
    wear.addColorStop(0, 'rgba(138, 114, 68, 0.24)');
    wear.addColorStop(1, 'rgba(138, 114, 68, 0)');
    ctx.fillStyle = wear;
    ctx.beginPath();
    ctx.ellipse(gx, centerY, 38, 66, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Supporter terrace tifo banners draped along West and East retaining walls
  const drawWallBanner = (x, y, h, bg, accent) => {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, 6, h);
    ctx.fillStyle = accent;
    ctx.fillRect(x + 1.5, y + h * 0.28, 3, h * 0.44);
  };
  drawWallBanner(63, 128, 122, '#b91c1c', '#f5b82e');
  drawWallBanner(63, 550, 122, '#991b1b', '#fde68a');
  drawWallBanner(width - 69, 128, 122, '#1d4ed8', '#f8fafc');
  drawWallBanner(width - 69, 550, 122, '#1e40af', '#bae6fd');

  // Subtle corner grandstand roof overhang shadows framing the twilight bowl
  ctx.fillStyle = 'rgba(4, 10, 18, 0.26)';
  const overhang = 92;
  ctx.beginPath(); ctx.moveTo(68, 74); ctx.lineTo(68 + overhang, 74); ctx.lineTo(68, 74 + overhang); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(width - 68, 74); ctx.lineTo(width - 68 - overhang, 74); ctx.lineTo(width - 68, 74 + overhang); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(68, height - 74); ctx.lineTo(68 + overhang, height - 74); ctx.lineTo(68, height - 74 - overhang); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(width - 68, height - 74); ctx.lineTo(width - 68 - overhang, height - 74); ctx.lineTo(width - 68, height - 74 - overhang); ctx.closePath(); ctx.fill();

  // Soft outer border contrast line around the touchlines
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 6;
  ctx.strokeRect(pitchLeft, pitchTop, pitchWidth, pitchHeight);

  // 4. Crisp FIFA-style chalk pitch markings
  renderChalkLines(ctx);

  // 5. Recessed turf floor inside left and right goal cages
  const goalTop = centerY - WORLD.goalHalfH;
  const goalH = WORLD.goalHalfH * 2;
  ctx.fillStyle = '#18542a';
  ctx.fillRect(pitchLeft - WORLD.goalDepth, goalTop, WORLD.goalDepth, goalH);
  ctx.fillRect(pitchRight, goalTop, WORLD.goalDepth, goalH);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.fillRect(pitchLeft - WORLD.goalDepth, goalTop, WORLD.goalDepth, 10);
  ctx.fillRect(pitchRight, goalTop, WORLD.goalDepth, 10);

  // Technical area dashed boxes on north apron
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(centerX - 180, 108, 108, 8);
  ctx.strokeRect(centerX + 72, 108, 108, 8);
  ctx.restore();
}

function drawDugout(ctx, x, y, w, h, accent) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x + 2, y + 3, w, h);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, w, 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function renderChalkLines(ctx) {
  const {
    pitchLeft,
    pitchRight,
    pitchTop,
    pitchBottom,
    pitchWidth,
    pitchHeight,
    centerX,
    centerY,
    centerCircleR,
    penaltyDepth,
    penaltyHalfH,
    goalAreaDepth,
    goalAreaHalfH,
    penaltySpotDist,
    penaltyArcR,
    cornerArcR,
  } = WORLD;

  ctx.save();
  ctx.strokeStyle = 'rgba(248, 252, 248, 0.9)';
  ctx.fillStyle = 'rgba(248, 252, 248, 0.92)';
  ctx.lineWidth = 3.0;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  // Touchlines & goal lines
  ctx.strokeRect(pitchLeft, pitchTop, pitchWidth, pitchHeight);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(centerX, pitchTop);
  ctx.lineTo(centerX, pitchBottom);
  ctx.stroke();

  // Center circle + spot + subtle center crest ring
  ctx.beginPath();
  ctx.arc(centerX, centerY, centerCircleR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerX, centerY, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right penalty areas (18-yard box)
  ctx.strokeRect(pitchLeft, centerY - penaltyHalfH, penaltyDepth, penaltyHalfH * 2);
  ctx.strokeRect(pitchRight - penaltyDepth, centerY - penaltyHalfH, penaltyDepth, penaltyHalfH * 2);

  // Left & Right goal areas (6-yard box)
  ctx.strokeRect(pitchLeft, centerY - goalAreaHalfH, goalAreaDepth, goalAreaHalfH * 2);
  ctx.strokeRect(pitchRight - goalAreaDepth, centerY - goalAreaHalfH, goalAreaDepth, goalAreaHalfH * 2);

  // Penalty spots
  const leftSpotX = pitchLeft + penaltySpotDist;
  const rightSpotX = pitchRight - penaltySpotDist;
  ctx.beginPath();
  ctx.arc(leftSpotX, centerY, 3.6, 0, Math.PI * 2);
  ctx.arc(rightSpotX, centerY, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Penalty D-arcs clipped outside box edge
  const arcHalfAngle = Math.acos((penaltyDepth - penaltySpotDist) / penaltyArcR);
  ctx.beginPath();
  ctx.arc(leftSpotX, centerY, penaltyArcR, -arcHalfAngle, arcHalfAngle);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(rightSpotX, centerY, penaltyArcR, Math.PI - arcHalfAngle, Math.PI + arcHalfAngle);
  ctx.stroke();

  // Four corner quadrant arcs
  ctx.beginPath();
  ctx.arc(pitchLeft, pitchTop, cornerArcR, 0, Math.PI * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pitchRight, pitchTop, cornerArcR, Math.PI * 0.5, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pitchLeft, pitchBottom, cornerArcR, -Math.PI * 0.5, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pitchRight, pitchBottom, cornerArcR, Math.PI, Math.PI * 1.5);
  ctx.stroke();

  ctx.restore();
}

export function renderLedPerimeterBoards(ctx, time, goalCelebrateTeam, homeClub, awayClub) {
  const boardsTopY = 78;
  const boardsBotY = WORLD.height - 91;
  const startX = 112;
  const totalW = WORLD.width - 224;
  const count = SPONSORS.length;
  const segW = totalW / count;
  const isGoal = Boolean(goalCelebrateTeam);
  const goalClub = goalCelebrateTeam === 'home' ? homeClub : awayClub;
  const pulse = Math.sin(time * 14) > 0;

  ctx.save();
  ctx.font = '800 9.5px Bahnschrift, "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < count; i++) {
    const x = startX + i * segW;
    const sp = SPONSORS[(i + Math.floor(time * 0.12)) % count];
    const bg = isGoal ? (pulse ? goalClub.primary : '#f5b82e') : sp.bg;
    const fg = isGoal ? (pulse ? '#ffffff' : '#0b1220') : sp.fg;
    const label = isGoal ? `GOAL! · ${goalClub.name}` : sp.text;

    // North LED ribbon
    ctx.fillStyle = bg;
    ctx.fillRect(x + 1, boardsTopY, segW - 2, 12);
    ctx.fillStyle = fg;
    ctx.fillText(label, x + segW * 0.5, boardsTopY + 6.4);

    // Subtle soft LED glow spill onto apron
    ctx.fillStyle = isGoal ? 'rgba(245, 184, 46, 0.14)' : 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x + 1, boardsTopY + 12, segW - 2, 4);

    // South LED ribbon
    ctx.fillStyle = bg;
    ctx.fillRect(x + 1, boardsBotY, segW - 2, 12);
    ctx.fillStyle = fg;
    ctx.fillText(label, x + segW * 0.5, boardsBotY + 6.4);
  }
  ctx.restore();
}

export function renderCornerFlags(ctx, time) {
  const corners = [
    [WORLD.pitchLeft, WORLD.pitchTop, 1],
    [WORLD.pitchRight, WORLD.pitchTop, -1],
    [WORLD.pitchLeft, WORLD.pitchBottom, 1],
    [WORLD.pitchRight, WORLD.pitchBottom, -1],
  ];
  ctx.save();
  for (let i = 0; i < corners.length; i++) {
    const [x, y, dir] = corners[i];
    const wave = Math.sin(time * 6.5 + i * 1.4) * 3.2;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 3, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 16);
    ctx.stroke();

    ctx.fillStyle = '#f5b82e';
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x + dir * 11, y - 13 + wave);
    ctx.lineTo(x, y - 9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function renderGoalBackShadowAndBase(ctx, net) {
  const isLeft = net.side === 'left';
  const lineX = net.lineX;
  const dir = net.dir;
  const topY = WORLD.centerY - WORLD.goalHalfH;
  const botY = WORLD.centerY + WORLD.goalHalfH;

  ctx.save();
  // Diagonal stadium drop shadow thrown behind the goal posts
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.moveTo(lineX, topY);
  ctx.lineTo(lineX + dir * (WORLD.goalDepth + 12), topY + 6);
  ctx.lineTo(lineX + dir * (WORLD.goalDepth + 12), botY + 10);
  ctx.lineTo(lineX, botY + 4);
  ctx.closePath();
  ctx.fill();

  // Rear metal ground stanchion bar
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(lineX, topY);
  ctx.lineTo(lineX + dir * WORLD.goalDepth, topY);
  ctx.lineTo(lineX + dir * WORLD.goalDepth, botY);
  ctx.lineTo(lineX, botY);
  ctx.stroke();

  // Subtle glow highlight inside goal mouth on score!
  if (net.flash > 0.01) {
    const grad = ctx.createLinearGradient(lineX, 0, lineX + dir * WORLD.goalDepth, 0);
    grad.addColorStop(0, `rgba(255, 215, 90, ${(net.flash * 0.45).toFixed(3)})`);
    grad.addColorStop(1, `rgba(255, 215, 90, ${(net.flash * 0.12).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(
      isLeft ? lineX - WORLD.goalDepth : lineX,
      topY,
      WORLD.goalDepth,
      botY - topY,
    );
  }
  ctx.restore();
}

export function renderSpringGoalNet(ctx, net) {
  const { cols, rows, lineX, dir } = net;
  const topY = WORLD.centerY - WORLD.goalHalfH;
  const botY = WORLD.centerY + WORLD.goalHalfH;
  // Perspective lift: front crossbar floats visibly higher than ground posts
  const frontLiftY = -17;
  const backLiftY = -6;

  const projectNode = (n) => {
    const lift = frontLiftY * (1 - n.u) + backLiftY * n.u - n.zOff * 0.55;
    const xTaper = dir * (1 - n.u) * -2.2;
    return { x: n.x + xTaper, y: n.y + lift, energy: n.energy };
  };

  ctx.save();

  // Translucent dark-white mesh backdrop panel for crisp contrast against turf
  ctx.fillStyle = `rgba(241, 245, 249, ${(0.12 + net.flash * 0.22).toFixed(3)})`;
  ctx.beginPath();
  for (let c = 0; c <= cols; c++) {
    const p = projectNode(nodeAt(net, 0, c));
    if (c === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  for (let r = 1; r <= rows; r++) {
    const p = projectNode(nodeAt(net, r, cols));
    ctx.lineTo(p.x, p.y);
  }
  for (let c = cols - 1; c >= 0; c--) {
    const p = projectNode(nodeAt(net, rows, c));
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fill();

  // Draw rear vertical drop curtain from roof edge down to ground stanchion
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
  ctx.lineWidth = 1.05;
  for (let r = 0; r <= rows; r++) {
    const n = nodeAt(net, r, cols);
    const p = projectNode(n);
    ctx.beginPath();
    ctx.moveTo(n.x, n.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  // Horizontal spring mesh strands (ripple clearly on goal impact!)
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = projectNode(nodeAt(net, r, c));
      const b = projectNode(nodeAt(net, r, c + 1));
      const tension = clamp((a.energy + b.energy) * 0.5, 0, 1);
      ctx.strokeStyle =
        tension > 0.08
          ? `rgba(255, 224, 96, ${(0.68 + tension * 0.32).toFixed(3)})`
          : 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 1.35 + tension * 2.1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Vertical spring mesh strands
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r < rows; r++) {
      const a = projectNode(nodeAt(net, r, c));
      const b = projectNode(nodeAt(net, r + 1, c));
      const tension = clamp((a.energy + b.energy) * 0.5, 0, 1);
      ctx.strokeStyle =
        tension > 0.08
          ? `rgba(255, 224, 96, ${(0.68 + tension * 0.32).toFixed(3)})`
          : 'rgba(248, 250, 252, 0.68)';
      ctx.lineWidth = 1.25 + tension * 1.9;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Angled side-net support wires (top & bottom faces)
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.48)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(lineX, topY + frontLiftY);
  ctx.lineTo(lineX + dir * WORLD.goalDepth, topY + backLiftY);
  ctx.lineTo(lineX + dir * WORLD.goalDepth, topY);
  ctx.moveTo(lineX, botY + frontLiftY);
  ctx.lineTo(lineX + dir * WORLD.goalDepth, botY + backLiftY);
  ctx.lineTo(lineX + dir * WORLD.goalDepth, botY);
  ctx.stroke();

  // Thick metallic front crossbar + side posts
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 7.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lineX, topY);
  ctx.lineTo(lineX, topY + frontLiftY);
  ctx.lineTo(lineX, botY + frontLiftY);
  ctx.lineTo(lineX, botY);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(lineX, topY);
  ctx.lineTo(lineX, topY + frontLiftY);
  ctx.lineTo(lineX, botY + frontLiftY);
  ctx.lineTo(lineX, botY);
  ctx.stroke();

  // Bright post caps at ground line for exact collision clarity
  for (const py of [topY, botY]) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(lineX, py, WORLD.postRadius + 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function renderFloodlightBeams(ctx, time, goalFlash) {
  const towers = [
    { x: 24, y: 24, tx: 370, ty: 265 },
    { x: WORLD.width - 24, y: 24, tx: WORLD.width - 370, ty: 265 },
    { x: 24, y: WORLD.height - 24, tx: 370, ty: WORLD.height - 265 },
    { x: WORLD.width - 24, y: WORLD.height - 24, tx: WORLD.width - 370, ty: WORLD.height - 265 },
  ];

  const boost = 1 + goalFlash * (0.65 + 0.35 * Math.sin(time * 24));
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  for (const t of towers) {
    const grad = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, 490);
    grad.addColorStop(0, `rgba(255, 250, 224, ${(0.34 * boost).toFixed(3)})`);
    grad.addColorStop(0.28, `rgba(255, 246, 208, ${(0.115 * boost).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 246, 208, 0)');
    ctx.fillStyle = grad;

    const angle = Math.atan2(t.ty - t.y, t.tx - t.x);
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.arc(t.x, t.y, 495, angle - 0.4, angle + 0.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp physical corner floodlight bank housings
  ctx.save();
  for (const t of towers) {
    const angle = Math.atan2(t.ty - t.y, t.tx - t.x);
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-10, -14, 14, 28);
    ctx.fillStyle = '#fef9c3';
    for (let row = -10; row <= 6; row += 8) {
      ctx.fillRect(1, row, 4, 5);
    }
    ctx.restore();
  }
  ctx.restore();
}
