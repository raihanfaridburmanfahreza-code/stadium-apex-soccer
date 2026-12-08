// True 2.5D floodlit championship stadium renderer: night sky, curved steel roof truss, towering floodlight pylons,
// multi-tier grandstands, live Jumbotron, 4-sided LED ribbons, foreshortened mowed turf, chalk lines & 3D spring goals.

import { getAtmosphereById, SPONSORS, WORLD } from './config.js';
import { nodeAt } from './netPhysics.js';
import { getPitchScreenQuad, PROJ, project, traceProjectedArc, traceProjectedPolygon } from './projection.js';
import { clamp, SeededRandom } from './rng.js';

export function createStadiumSurfaceCache(atmosphereId = 'night', homeClub = null, awayClub = null) {
  const off = document.createElement('canvas');
  off.width = WORLD.width;
  off.height = WORLD.height;
  const ctx = off.getContext('2d');
  const atm = getAtmosphereById(atmosphereId);
  renderStatic25DStadium(ctx, atm, homeClub, awayClub);
  return off;
}

function renderStatic25DStadium(ctx, atm, homeClub, awayClub) {
  const { width, height, pitchLeft, pitchRight, pitchTop, pitchBottom, pitchWidth, centerX, centerY } = WORLD;
  const q = getPitchScreenQuad();
  const hCol = homeClub?.primary === '#f8fafc' ? (homeClub?.secondary || '#dc2626') : (homeClub?.primary || '#dc2626');
  const hSec = homeClub?.secondary || '#fbbf24';
  const aCol = awayClub?.primary === '#f8fafc' ? (awayClub?.secondary || '#1d4ed8') : (awayClub?.primary || '#1d4ed8');
  const aSec = awayClub?.secondary || '#f8fafc';

  // 1. Twilight / Sunset / Storm Night Sky Backdrop
  const sky = ctx.createLinearGradient(0, 0, 0, 196);
  sky.addColorStop(0, atm.skyTop);
  sky.addColorStop(0.55, atm.skyMid);
  sky.addColorStop(1, atm.skyHor);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, 210);

  // Subtle stars in night sky
  const starRng = new SeededRandom(4409);
  if (atm.id === 'night') {
    for (let i = 0; i < 42; i++) {
      const sx = starRng.range(10, width - 10);
      const sy = starRng.range(4, 72);
      ctx.fillStyle = `rgba(240, 248, 255, ${starRng.range(0.18, 0.65).toFixed(2)})`;
      ctx.fillRect(sx, sy, starRng.range(1, 2), starRng.range(1, 2));
    }
  }

  // Warm atmospheric stadium horizon glow pooled over the arena bowl
  const bowlGlow = ctx.createRadialGradient(centerX, 185, 60, centerX, 185, 580);
  bowlGlow.addColorStop(0, atm.haze);
  bowlGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bowlGlow;
  ctx.fillRect(0, 0, width, 230);

  // Dark concrete lower bowl base
  ctx.fillStyle = '#09111f';
  ctx.fillRect(0, 192, width, height - 192);

  // 2. Monumental Far North Multi-Tier Grandstand (x=108..1172, y=72..192)
  const standL = 104;
  const standR = width - 104;
  const standW = standR - standL;

  // Back wall & subtle stadium canopy arch
  ctx.fillStyle = '#0e192c';
  ctx.fillRect(standL, 74, standW, 118);

  // Upper seating deck (4 stepped tiers)
  for (let r = 0; r < 5; r++) {
    const ry = 88 + r * 9.2;
    ctx.fillStyle = r % 2 === 0 ? '#16243a' : '#1c2d48';
    ctx.fillRect(standL, ry, standW, 9.2);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(standL, ry + 8, standW, 1.4);
  }

  // Glowing warm amber VIP Skyboxes & Press Gallery splitting upper/lower decks
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(standL, 134, standW, 13);
  for (let bx = standL + 14; bx < standR - 22; bx += 36) {
    const winGrad = ctx.createLinearGradient(0, 136, 0, 145);
    winGrad.addColorStop(0, 'rgba(255, 224, 148, 0.56)');
    winGrad.addColorStop(1, 'rgba(180, 115, 42, 0.25)');
    ctx.fillStyle = winGrad;
    ctx.fillRect(bx, 136, 28, 8.5);
  }
  ctx.fillStyle = '#334a6b';
  ctx.fillRect(standL, 146.5, standW, 2);

  // Lower seating deck (4 stepped tiers)
  for (let r = 0; r < 4; r++) {
    const ry = 148.5 + r * 8.6;
    ctx.fillStyle = r % 2 === 0 ? '#182842' : '#203354';
    ctx.fillRect(standL, ry, standW, 8.6);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(standL, ry + 7.4, standW, 1.3);
  }

  // Concrete radial aisle stairs
  ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
  for (const ax of [192, 312, 434, 558, 722, 846, 968, 1088]) {
    ctx.fillRect(ax - 5, 88, 10, 46);
    ctx.fillRect(ax - 6, 148.5, 12, 34);
  }

  // Draped North Curva ultras club tifo banners along retaining parapet (y=181..191)
  ctx.fillStyle = '#1e2f4a';
  ctx.fillRect(standL, 182, standW, 10);
  const drawNorthBanner = (x, w, bg, fg, text) => {
    ctx.fillStyle = bg;
    ctx.fillRect(x, 182.5, w, 9);
    ctx.fillStyle = fg;
    ctx.font = '800 7.2px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w * 0.5, 187.2);
  };
  drawNorthBanner(134, 132, hCol, hSec, `${homeClub?.code || 'SOL'} ULTRAS`);
  drawNorthBanner(294, 148, '#0f172a', '#fbbf24', 'NORTH CURVA · EST 1998');
  drawNorthBanner(472, 118, hCol, '#ffffff', 'FORZA APEX');
  drawNorthBanner(690, 118, aCol, '#ffffff', 'PRIDE & GLORY');
  drawNorthBanner(838, 148, '#0f172a', aSec, `${awayClub?.code || 'FJD'} AWAY END`);
  drawNorthBanner(1014, 132, aCol, aSec, 'MATCHDAY NIGHT');

  // Curved Steel Stadium Roof Truss Canopy sweeping above North Grandstand
  ctx.save();
  ctx.strokeStyle = '#334866';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(86, 84);
  ctx.quadraticCurveTo(centerX, 46, width - 86, 84);
  ctx.stroke();

  ctx.fillStyle = '#0c1626';
  ctx.beginPath();
  ctx.moveTo(86, 84);
  ctx.quadraticCurveTo(centerX, 46, width - 86, 84);
  ctx.lineTo(width - 96, 92);
  ctx.quadraticCurveTo(centerX, 57, 96, 92);
  ctx.closePath();
  ctx.fill();

  // Diagonal lattice truss struts & underside canopy flood lamps
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = 100 + t * (width - 200);
    const archY = 84 - Math.sin(t * Math.PI) * 19;
    ctx.beginPath();
    ctx.moveTo(x, archY - 6);
    ctx.lineTo(x + 16, archY + 5);
    ctx.stroke();
    if (i > 1 && i < 25 && i % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 248, 214, 0.85)';
      ctx.fillRect(x - 3, archY + 2, 6, 2.2);
    }
  }
  ctx.restore();

  // 3. Two Angled Perspective Side Terraces (West Home End & East Away End) + Enclosed Corner Roof Eaves
  for (const isLeft of [true, false]) {
    const colBg = '#142135';
    const xTopInner = isLeft ? q.tl.x - 68 : q.tr.x + 68;
    const xBotInner = isLeft ? q.bl.x - 56 : q.br.x + 56;
    const xOuter = isLeft ? 0 : width;
    const xCorner = isLeft ? standL : standR;
    const roofEdge = isLeft ? 86 : width - 86;

    // Angled corner bowl wraparound wall connecting North grandstand to side terraces (eliminates flat sky cutoff)
    const wallGrad = ctx.createLinearGradient(0, 122, 0, 198);
    wallGrad.addColorStop(0, '#0a1322');
    wallGrad.addColorStop(1, '#16263d');
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.moveTo(xOuter, 152);
    ctx.lineTo(xCorner, 126);
    ctx.lineTo(xCorner, 194);
    ctx.lineTo(xOuter, 194);
    ctx.closePath();
    ctx.fill();

    // Subtle stepped upper corner seats inside curved bowl wrap
    for (let cr = 0; cr < 4; cr++) {
      const f = cr / 4;
      const yOut = 158 + f * 32;
      const yIn = 136 + f * 52;
      ctx.strokeStyle = cr % 2 === 0 ? 'rgba(38, 60, 92, 0.72)' : 'rgba(6, 12, 22, 0.55)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(xOuter, yOut);
      ctx.lineTo(xCorner, yIn);
      ctx.stroke();
    }

    // Sloping dark steel side-roof eave sweeping down from the North arch to screen edge
    ctx.fillStyle = '#0b1424';
    ctx.beginPath();
    ctx.moveTo(xOuter, 134);
    ctx.lineTo(roofEdge, 84);
    ctx.lineTo(xCorner, 92);
    ctx.lineTo(xOuter, 154);
    ctx.closePath();
    ctx.fill();

    // Structural eave rim & diagonal steel ribs + warm underside soffit strip
    ctx.strokeStyle = '#385070';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(xOuter, 134);
    ctx.lineTo(roofEdge, 84);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 240, 200, 0.24)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xOuter, 153);
    ctx.lineTo(xCorner, 93);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.2;
    for (let rib = 1; rib <= 4; rib++) {
      const rf = rib / 5;
      const rxTop = xOuter + (roofEdge - xOuter) * rf;
      const ryTop = 134 + (84 - 134) * rf;
      const rxBot = xOuter + (xCorner - xOuter) * rf;
      const ryBot = 154 + (92 - 154) * rf;
      ctx.beginPath();
      ctx.moveTo(rxTop, ryTop);
      ctx.lineTo(rxBot, ryBot);
      ctx.stroke();
    }

    // Curved corner parapet railing cap
    ctx.strokeStyle = '#2d4464';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(xOuter, 192);
    ctx.lineTo(xTopInner, 198);
    ctx.stroke();

    ctx.fillStyle = colBg;
    ctx.beginPath();
    ctx.moveTo(xOuter, 192);
    ctx.lineTo(xTopInner, 198);
    ctx.lineTo(xBotInner, 678);
    ctx.lineTo(xOuter, 694);
    ctx.closePath();
    ctx.fill();

    // Perspective rising step lines on side terrace
    for (let s = 1; s <= 4; s++) {
      const f = s / 5;
      ctx.strokeStyle = s % 2 === 0 ? '#243856' : 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(xOuter + (xTopInner - xOuter) * f, 192 + f * 6);
      ctx.lineTo(xOuter + (xBotInner - xOuter) * f, 694 - f * 16);
      ctx.stroke();
    }

    // Club retaining wall stripe along inner side terrace
    ctx.strokeStyle = isLeft ? hCol : aCol;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(xTopInner, 200);
    ctx.lineTo(xBotInner, 676);
    ctx.stroke();
  }

  // 4. Outer Stadium Turf Apron (trapezoid surrounding the marked grass pitch)
  const apTL = project(pitchLeft - 74, pitchTop - 16, 0);
  const apTR = project(pitchRight + 74, pitchTop - 16, 0);
  const apBR = project(pitchRight + 62, pitchBottom + 16, 0);
  const apBL = project(pitchLeft - 62, pitchBottom + 16, 0);

  const apronGrad = ctx.createRadialGradient(centerX, 430, 190, centerX, 430, 680);
  apronGrad.addColorStop(0, atm.apronA);
  apronGrad.addColorStop(1, atm.apronB);
  ctx.fillStyle = apronGrad;
  ctx.beginPath();
  ctx.moveTo(apTL.x, apTL.y);
  ctx.lineTo(apTR.x, apTR.y);
  ctx.lineTo(apBR.x, apBR.y);
  ctx.lineTo(apBL.x, apBL.y);
  ctx.closePath();
  ctx.fill();

  // Team technical dugouts with acrylic canopy roofs on north apron
  drawDugout25D(ctx, centerX - 188, 201, 108, 10, hCol);
  drawDugout25D(ctx, centerX + 80, 201, 108, 10, aCol);

  // 5. Lush Perspective-Foreshortened Mowed Broadcast Grass Pitch
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(q.tl.x, q.tl.y);
  ctx.lineTo(q.tr.x, q.tr.y);
  ctx.lineTo(q.br.x, q.br.y);
  ctx.lineTo(q.bl.x, q.bl.y);
  ctx.closePath();
  ctx.clip();

  // Alternating perspective mowed vertical stripes converging naturally toward vanishing point
  const stripeW = pitchWidth / WORLD.stripes;
  for (let i = 0; i < WORLD.stripes; i++) {
    const x0 = pitchLeft + i * stripeW;
    const x1 = x0 + stripeW + 0.8;
    ctx.fillStyle = i % 2 === 0 ? atm.turfA : atm.turfB;
    ctx.beginPath();
    traceProjectedPolygon(ctx, [
      [x0, pitchTop],
      [x1, pitchTop],
      [x1, pitchBottom],
      [x0, pitchBottom],
    ]);
    ctx.fill();
  }

  // Horizontal cross-cut mowing weave bands (gives real TV broadcast turf texture!)
  const hBands = 6;
  const bandH = WORLD.pitchHeight / hBands;
  for (let r = 0; r < hBands; r++) {
    const y0 = pitchTop + r * bandH;
    const y1 = y0 + bandH;
    ctx.fillStyle = r % 2 === 0 ? 'rgba(255, 255, 224, 0.042)' : 'rgba(5, 34, 16, 0.05)';
    ctx.beginPath();
    traceProjectedPolygon(ctx, [
      [pitchLeft, y0],
      [pitchRight, y0],
      [pitchRight, y1],
      [pitchLeft, y1],
    ]);
    ctx.fill();
  }

  // Concentric mowed halo inside the projected elliptical center circle
  ctx.fillStyle = 'rgba(255, 255, 225, 0.05)';
  ctx.beginPath();
  traceProjectedArc(ctx, centerX, centerY, WORLD.centerCircleR, 0, Math.PI * 2, 48);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(4, 34, 16, 0.055)';
  ctx.beginPath();
  traceProjectedArc(ctx, centerX, centerY, WORLD.centerCircleR * 0.54, 0, Math.PI * 2, 36);
  ctx.closePath();
  ctx.fill();

  // Deterministic micro grass-blade texture for organic photographic finish
  const grassRng = new SeededRandom(7731);
  for (let i = 0; i < 4600; i++) {
    const gx = q.bl.x + grassRng.next() * (q.br.x - q.bl.x);
    const gy = PROJ.topY + grassRng.next() * (PROJ.bottomY - PROJ.topY);
    const t = (gy - PROJ.topY) / (PROJ.bottomY - PROJ.topY);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(10, 44, 20, 0.095)' : 'rgba(186, 248, 170, 0.065)';
    ctx.fillRect(gx, gy, 1.2 + t * 1.8, 1 + t * 1.1);
  }

  // Natural slightly worn turf in both goalmouths & penalty spots
  for (const wx of [pitchLeft + 18, pitchRight - 18]) {
    const pt = project(wx, centerY, 0);
    const wear = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, 58);
    wear.addColorStop(0, 'rgba(134, 108, 64, 0.25)');
    wear.addColorStop(1, 'rgba(134, 108, 64, 0)');
    ctx.fillStyle = wear;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, 34, 52, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm overhead floodlight pool + subtle dramatic corner depth shading
  const lightPool = ctx.createRadialGradient(centerX, 420, 90, centerX, 420, 610);
  lightPool.addColorStop(0, 'rgba(255, 252, 218, 0.14)');
  lightPool.addColorStop(0.55, 'rgba(255, 248, 208, 0.025)');
  lightPool.addColorStop(1, 'rgba(4, 16, 10, 0.32)');
  ctx.fillStyle = lightPool;
  ctx.fillRect(0, PROJ.topY, width, PROJ.bottomY - PROJ.topY);

  // Wet pitch subtle night sheen under Storm Night rain mode
  if (atm.rain) {
    const wet = ctx.createLinearGradient(0, PROJ.topY, 0, PROJ.bottomY);
    wet.addColorStop(0, 'rgba(186, 230, 253, 0.11)');
    wet.addColorStop(0.5, 'rgba(186, 230, 253, 0.03)');
    wet.addColorStop(1, 'rgba(15, 23, 42, 0.14)');
    ctx.fillStyle = wet;
    ctx.fillRect(0, PROJ.topY, width, PROJ.bottomY - PROJ.topY);
  }

  ctx.restore();

  // Recessed darker turf inside left & right goal cages
  for (const isLeft of [true, false]) {
    const x0 = isLeft ? pitchLeft - WORLD.goalDepth : pitchRight;
    const x1 = isLeft ? pitchLeft : pitchRight + WORLD.goalDepth;
    ctx.fillStyle = 'rgba(8, 36, 18, 0.65)';
    ctx.beginPath();
    traceProjectedPolygon(ctx, [
      [x0, centerY - WORLD.goalHalfH],
      [x1, centerY - WORLD.goalHalfH],
      [x1, centerY + WORLD.goalHalfH],
      [x0, centerY + WORLD.goalHalfH],
    ]);
    ctx.fill();
  }

  // 6. Crisp Perspective-Projected FIFA Chalk Pitch Markings
  renderProjectedChalkLines(ctx);

  // 7. Two Colossal Far-Corner Floodlight Steel Pylon Towers
  drawFloodlightTower(ctx, 88, 196, 114, 52, 1);
  drawFloodlightTower(ctx, width - 88, 196, width - 114, 52, -1);

  // 8. South Near Foreground Stand Concrete Shelf (behind bottom crowd silhouettes & HUD)
  ctx.fillStyle = '#09101d';
  ctx.fillRect(0, 678, width, height - 678);
  const nearGrad = ctx.createLinearGradient(0, 678, 0, 742);
  nearGrad.addColorStop(0, '#142034');
  nearGrad.addColorStop(1, '#070c16');
  ctx.fillStyle = nearGrad;
  ctx.fillRect(0, 678, width, 64);
}

function drawDugout25D(ctx, x, y, w, h, accent) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(x + 2, y + h - 1, w, 4);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, w, 2.8);
  // Subtle seat pips inside bench
  ctx.fillStyle = 'rgba(248,250,252,0.35)';
  for (let bx = x + 8; bx < x + w - 8; bx += 12) {
    ctx.fillRect(bx, y + 4.5, 6, 3.5);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x, y, w, h);
}

function drawFloodlightTower(ctx, baseX, baseY, headX, headY, dir) {
  ctx.save();
  // Tapered lattice steel mast
  ctx.strokeStyle = '#3c506e';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(baseX - 9, baseY);
  ctx.lineTo(headX - 3, headY + 14);
  ctx.moveTo(baseX + 9, baseY);
  ctx.lineTo(headX + 3, headY + 14);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.1;
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    const lx = baseX - 9 + (headX - 3 - (baseX - 9)) * t;
    const rx = baseX + 9 + (headX + 3 - (baseX + 9)) * t;
    const y = baseY + (headY + 14 - baseY) * t;
    ctx.beginPath();
    ctx.moveTo(lx, y);
    ctx.lineTo(rx, y);
    ctx.stroke();
  }

  // Lamp bank housing angled slightly inward toward pitch center
  ctx.translate(headX, headY);
  ctx.rotate(dir * 0.22);
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-22, -13, 44, 24, 3);
  ctx.fill();
  ctx.stroke();

  // 3x5 gleaming LED flood lamps
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      ctx.fillStyle = '#fffef0';
      ctx.fillRect(-18 + c * 7.6, -9.5 + r * 6.4, 5.6, 4.2);
    }
  }
  ctx.restore();
}

function renderProjectedChalkLines(ctx) {
  const {
    pitchLeft, pitchRight, pitchTop, pitchBottom,
    centerX, centerY, centerCircleR,
    penaltyDepth, penaltyHalfH, goalAreaDepth, goalAreaHalfH,
    penaltySpotDist, penaltyArcR, cornerArcR,
  } = WORLD;

  ctx.save();
  ctx.strokeStyle = 'rgba(250, 253, 250, 0.92)';
  ctx.fillStyle = 'rgba(250, 253, 250, 0.94)';
  ctx.lineWidth = 2.7;
  ctx.lineJoin = 'miter';

  // Outer pitch touchlines & goal lines
  ctx.beginPath();
  traceProjectedPolygon(ctx, [
    [pitchLeft, pitchTop],
    [pitchRight, pitchTop],
    [pitchRight, pitchBottom],
    [pitchLeft, pitchBottom],
  ]);
  ctx.stroke();

  // Halfway line
  const hmTop = project(centerX, pitchTop, 0);
  const hmBot = project(centerX, pitchBottom, 0);
  ctx.beginPath();
  ctx.moveTo(hmTop.x, hmTop.y);
  ctx.lineTo(hmBot.x, hmBot.y);
  ctx.stroke();

  // Elliptical projected center circle + spot
  ctx.beginPath();
  traceProjectedArc(ctx, centerX, centerY, centerCircleR, 0, Math.PI * 2, 52);
  ctx.stroke();
  const cSpot = project(centerX, centerY, 0);
  ctx.beginPath();
  ctx.ellipse(cSpot.x, cSpot.y, 4.8, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right 18-yard penalty areas
  ctx.beginPath();
  traceProjectedPolygon(ctx, [
    [pitchLeft, centerY - penaltyHalfH],
    [pitchLeft + penaltyDepth, centerY - penaltyHalfH],
    [pitchLeft + penaltyDepth, centerY + penaltyHalfH],
    [pitchLeft, centerY + penaltyHalfH],
  ]);
  ctx.stroke();
  ctx.beginPath();
  traceProjectedPolygon(ctx, [
    [pitchRight - penaltyDepth, centerY - penaltyHalfH],
    [pitchRight, centerY - penaltyHalfH],
    [pitchRight, centerY + penaltyHalfH],
    [pitchRight - penaltyDepth, centerY + penaltyHalfH],
  ]);
  ctx.stroke();

  // Left & Right 6-yard goal areas
  ctx.beginPath();
  traceProjectedPolygon(ctx, [
    [pitchLeft, centerY - goalAreaHalfH],
    [pitchLeft + goalAreaDepth, centerY - goalAreaHalfH],
    [pitchLeft + goalAreaDepth, centerY + goalAreaHalfH],
    [pitchLeft, centerY + goalAreaHalfH],
  ]);
  ctx.stroke();
  ctx.beginPath();
  traceProjectedPolygon(ctx, [
    [pitchRight - goalAreaDepth, centerY - goalAreaHalfH],
    [pitchRight, centerY - goalAreaHalfH],
    [pitchRight, centerY + goalAreaHalfH],
    [pitchRight - goalAreaDepth, centerY + goalAreaHalfH],
  ]);
  ctx.stroke();

  // Penalty spots & D-arcs
  const leftSpotX = pitchLeft + penaltySpotDist;
  const rightSpotX = pitchRight - penaltySpotDist;
  for (const sx of [leftSpotX, rightSpotX]) {
    const sp = project(sx, centerY, 0);
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, 4.0, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const arcHalf = Math.acos((penaltyDepth - penaltySpotDist) / penaltyArcR);
  ctx.beginPath();
  traceProjectedArc(ctx, leftSpotX, centerY, penaltyArcR, -arcHalf, arcHalf, 24);
  ctx.stroke();
  ctx.beginPath();
  traceProjectedArc(ctx, rightSpotX, centerY, penaltyArcR, Math.PI - arcHalf, Math.PI + arcHalf, 24);
  ctx.stroke();

  // Four corner quadrant arcs
  ctx.beginPath(); traceProjectedArc(ctx, pitchLeft, pitchTop, cornerArcR, 0, Math.PI * 0.5, 10); ctx.stroke();
  ctx.beginPath(); traceProjectedArc(ctx, pitchRight, pitchTop, cornerArcR, Math.PI * 0.5, Math.PI, 10); ctx.stroke();
  ctx.beginPath(); traceProjectedArc(ctx, pitchLeft, pitchBottom, cornerArcR, -Math.PI * 0.5, 0, 10); ctx.stroke();
  ctx.beginPath(); traceProjectedArc(ctx, pitchRight, pitchBottom, cornerArcR, Math.PI, Math.PI * 1.5, 10); ctx.stroke();

  ctx.restore();
}

export function renderStadiumJumbotron(ctx, match, time, isGoal) {
  const w = 186;
  const h = 28;
  const x = WORLD.centerX - w * 0.5;
  const y = 59;
  const hc = match.homeClub;
  const ac = match.awayClub;
  const pulse = Math.sin(time * 14) > 0;

  ctx.save();
  // Support struts into roof truss
  ctx.fillStyle = '#334866';
  ctx.fillRect(x + 28, y - 6, 4, 7);
  ctx.fillRect(x + w - 32, y - 6, 4, 7);

  // Outer frame + subtle glow
  ctx.fillStyle = '#060b14';
  ctx.strokeStyle = isGoal ? '#fbbf24' : '#475e80';
  ctx.lineWidth = isGoal ? 2.2 : 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();

  if (isGoal) {
    const gClub = match.lastGoal?.team === 'home' ? hc : ac;
    ctx.fillStyle = pulse ? (gClub.primary === '#f8fafc' ? gClub.secondary : gClub.primary) : '#fbbf24';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = pulse ? '#ffffff' : '#09101d';
    ctx.font = '900 13px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`GOAL!  ${hc.code} ${match.score.home} - ${match.score.away} ${ac.code}`, WORLD.centerX, y + h * 0.5 + 0.5);
  } else {
    ctx.fillStyle = '#0c182c';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = hc.primary === '#f8fafc' ? hc.secondary : hc.primary;
    ctx.fillRect(x + 4, y + 5, 4, h - 10);
    ctx.fillStyle = ac.primary === '#f8fafc' ? ac.secondary : ac.primary;
    ctx.fillRect(x + w - 8, y + 5, 4, h - 10);

    ctx.font = '900 11.5px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${hc.code}  ${match.score.home} : ${match.score.away}  ${ac.code}`, WORLD.centerX - 18, y + h * 0.5 + 0.5);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 9.5px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillText(`${match.virtualMinute()}'`, WORLD.centerX + 58, y + h * 0.5 + 0.5);
  }
  ctx.restore();
}

export function render4SidedLedBoards(ctx, time, goalCelebrateTeam, homeClub, awayClub) {
  const isGoal = Boolean(goalCelebrateTeam);
  const goalClub = goalCelebrateTeam === 'home' ? homeClub : awayClub;
  const gCol = goalClub?.primary === '#f8fafc' ? goalClub.secondary : (goalClub?.primary || '#dc2626');
  const pulse = Math.sin(time * 14) > 0;
  const count = SPONSORS.length;
  const shift = Math.floor(time * 0.14);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 1. North LED ribbon (y=192..203)
  const nL = 132;
  const nW = WORLD.width - 264;
  const nSeg = nW / count;
  ctx.font = '800 8.5px Bahnschrift, "Segoe UI", sans-serif';
  for (let i = 0; i < count; i++) {
    const sp = SPONSORS[(i + shift) % count];
    const bg = isGoal ? (pulse ? gCol : '#fbbf24') : sp.bg;
    const fg = isGoal ? (pulse ? '#ffffff' : '#09101d') : sp.fg;
    const x = nL + i * nSeg;
    ctx.fillStyle = bg;
    ctx.fillRect(x + 1, 191.5, nSeg - 2, 10.5);
    ctx.fillStyle = fg;
    const txOff = !isGoal && i === count - 1 ? -10 : !isGoal && i === 0 ? 10 : 0;
    ctx.fillText(isGoal ? `GOAL! · ${goalClub.name}` : sp.text, x + nSeg * 0.5 + txOff, 197);
  }

  // 2. South foreground LED ribbon (y=666..678)
  const sL = 62;
  const sW = WORLD.width - 124;
  const sSeg = sW / count;
  ctx.font = '800 9.2px Bahnschrift, "Segoe UI", sans-serif';
  for (let i = 0; i < count; i++) {
    const sp = SPONSORS[(i + shift + 2) % count];
    const bg = isGoal ? (pulse ? gCol : '#fbbf24') : sp.bg;
    const fg = isGoal ? (pulse ? '#ffffff' : '#09101d') : sp.fg;
    const x = sL + i * sSeg;
    ctx.fillStyle = bg;
    ctx.fillRect(x + 1, 666, sSeg - 2, 11.5);
    ctx.fillStyle = fg;
    ctx.fillText(isGoal ? `GOAL! · ${goalClub.name}` : sp.text, x + sSeg * 0.5, 672);
  }

  // 3. West & East angled perspective endline LED ribbons (behind both goals!)
  const endSegs = 4;
  for (const isLeft of [true, false]) {
    const wx = isLeft ? WORLD.pitchLeft - 64 : WORLD.pitchRight + 64;
    for (let i = 0; i < endSegs; i++) {
      const y0 = WORLD.pitchTop + (WORLD.pitchHeight * i) / endSegs;
      const y1 = WORLD.pitchTop + (WORLD.pitchHeight * (i + 1)) / endSegs;
      const p0 = project(wx, y0, 0);
      const p1 = project(wx, y1, 0);
      const sp = SPONSORS[(i + shift + (isLeft ? 1 : 4)) % count];
      ctx.strokeStyle = isGoal ? (pulse ? gCol : '#fbbf24') : sp.bg;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      ctx.strokeStyle = isGoal ? (pulse ? '#ffffff' : '#09101d') : sp.fg;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderCornerFlags25D(ctx, time) {
  const corners = [
    [WORLD.pitchLeft, WORLD.pitchTop, 1],
    [WORLD.pitchRight, WORLD.pitchTop, -1],
    [WORLD.pitchLeft, WORLD.pitchBottom, 1],
    [WORLD.pitchRight, WORLD.pitchBottom, -1],
  ];
  ctx.save();
  for (let i = 0; i < corners.length; i++) {
    const [wx, wy, dir] = corners[i];
    const base = project(wx, wy, 0);
    const top = project(wx, wy, 20);
    const wave = Math.sin(time * 7 + i * 1.6) * 3 * base.scale;

    ctx.strokeStyle = 'rgba(0,0,0,0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(base.x + dir * 10 * base.scale, base.y + 3 * base.scale);
    ctx.stroke();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.9 * base.scale;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + dir * 12 * base.scale, top.y + 3 * base.scale + wave);
    ctx.lineTo(top.x, top.y + 7 * base.scale);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function renderGoalBackBase25D(ctx, net) {
  const { lineX, dir } = net;
  const topY = WORLD.centerY - WORLD.goalHalfH;
  const botY = WORLD.centerY + WORLD.goalHalfH;
  const backX = lineX + dir * WORLD.goalDepth;
  const barZ = WORLD.goalCrossbarZ;

  const ft = project(lineX, topY, 0);
  const fb = project(lineX, botY, 0);
  const bt = project(backX, topY, 0);
  const bb = project(backX, botY, 0);
  const btt = project(backX, topY, barZ * 0.88);
  const bbt = project(backX, botY, barZ * 0.88);

  ctx.save();
  // Deep diagonal stadium drop shadow across turf inside cage for crisp 3D depth
  ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
  ctx.beginPath();
  ctx.moveTo(ft.x, ft.y);
  ctx.lineTo(bt.x + dir * 9, bt.y + 5);
  ctx.lineTo(bb.x + dir * 9, bb.y + 7);
  ctx.lineTo(fb.x, fb.y + 3);
  ctx.closePath();
  ctx.fill();

  // Golden inner cage glow on goal impact (balanced so the white/black ball pops inside!)
  if (net.flash > 0.01) {
    ctx.fillStyle = `rgba(255, 208, 64, ${(net.flash * 0.30).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(ft.x, ft.y);
    ctx.lineTo(bt.x, bt.y);
    ctx.lineTo(bb.x, bb.y);
    ctx.lineTo(fb.x, fb.y);
    ctx.closePath();
    ctx.fill();
  }

  // Far back wall steel ground stanchion & rear vertical support poles
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(ft.x, ft.y);
  ctx.lineTo(bt.x, bt.y);
  ctx.lineTo(bb.x, bb.y);
  ctx.lineTo(fb.x, fb.y);
  ctx.moveTo(bt.x, bt.y);
  ctx.lineTo(btt.x, btt.y);
  ctx.moveTo(bb.x, bb.y);
  ctx.lineTo(bbt.x, bbt.y);
  ctx.stroke();

  // Render FAR side-net curtain behind the ball/keeper
  renderGoalBackWallMesh(ctx, net, barZ);
  ctx.restore();
}

function renderGoalBackWallMesh(ctx, net, barZ) {
  const { cols, rows } = net;
  const hSteps = 5;
  // Translucent back curtain fill
  ctx.fillStyle = `rgba(241, 245, 249, ${(0.09 + net.flash * 0.16).toFixed(3)})`;
  ctx.beginPath();
  const topBack = nodeAt(net, 0, cols);
  const botBack = nodeAt(net, rows, cols);
  const pTL = project(topBack.x, topBack.y, barZ * 0.88 + topBack.zOff * 0.4);
  const pBL = project(topBack.x, topBack.y, 0);
  const pBR = project(botBack.x, botBack.y, 0);
  const pTR = project(botBack.x, botBack.y, barZ * 0.88 + botBack.zOff * 0.4);
  ctx.moveTo(pTL.x, pTL.y);
  ctx.lineTo(pTR.x, pTR.y);
  ctx.lineTo(pBR.x, pBR.y);
  ctx.lineTo(pBL.x, pBL.y);
  ctx.closePath();
  ctx.fill();

  // Deformable vertical back-net strands (bulge dramatically outward in 3D when ball impacts!)
  for (let r = 0; r <= rows; r++) {
    const n = nodeAt(net, r, cols);
    const dispX = (n.x - n.baseX) * 1.45;
    const dispY = (n.y - n.baseY) * 1.25;
    const ten = clamp(n.energy, 0, 1);
    ctx.strokeStyle = ten > 0.08
      ? `rgba(255, 224, 88, ${(0.72 + ten * 0.28).toFixed(3)})`
      : 'rgba(241, 245, 249, 0.56)';
    ctx.lineWidth = 1.15 + ten * 2.0;
    ctx.beginPath();
    for (let k = 0; k <= hSteps; k++) {
      const f = k / hSteps;
      const belly = Math.sin(f * Math.PI); // maximum net bulge mid-height!
      const pt = project(n.baseX + dispX * (0.25 + belly * 0.95), n.baseY + dispY * belly, f * barZ * 0.88 + n.zOff * 0.35 * f);
      if (k === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }

  // Deformable horizontal back-net strands
  for (let k = 1; k <= hSteps; k++) {
    const f = k / hSteps;
    const belly = Math.sin(f * Math.PI);
    for (let r = 0; r < rows; r++) {
      const a = nodeAt(net, r, cols);
      const b = nodeAt(net, r + 1, cols);
      const ten = clamp((a.energy + b.energy) * 0.5, 0, 1);
      const pa = project(a.baseX + (a.x - a.baseX) * (0.25 + belly * 1.2), a.baseY + (a.y - a.baseY) * belly, f * barZ * 0.88 + a.zOff * 0.35 * f);
      const pb = project(b.baseX + (b.x - b.baseX) * (0.25 + belly * 1.2), b.baseY + (b.y - b.baseY) * belly, f * barZ * 0.88 + b.zOff * 0.35 * f);
      ctx.strokeStyle = ten > 0.08
        ? `rgba(255, 224, 88, ${(0.72 + ten * 0.28).toFixed(3)})`
        : 'rgba(241, 245, 249, 0.52)';
      ctx.lineWidth = 1.1 + ten * 1.85;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }
}

export function renderSpringGoalNet25D(ctx, net) {
  const { cols, rows, lineX, dir } = net;
  const topY = WORLD.centerY - WORLD.goalHalfH;
  const botY = WORLD.centerY + WORLD.goalHalfH;
  const barZ = WORLD.goalCrossbarZ;

  const projectRoof = (n) => {
    const z = barZ * (1 - n.u * 0.12) + n.zOff * 0.55;
    return { ...project(n.x, n.y, z), energy: n.energy };
  };

  ctx.save();

  // Translucent roof net canopy
  ctx.fillStyle = `rgba(248, 250, 252, ${(0.1 + net.flash * 0.18).toFixed(3)})`;
  ctx.beginPath();
  for (let c = 0; c <= cols; c++) {
    const p = projectRoof(nodeAt(net, 0, c));
    if (c === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  for (let r = 1; r <= rows; r++) {
    const p = projectRoof(nodeAt(net, r, cols));
    ctx.lineTo(p.x, p.y);
  }
  for (let c = cols - 1; c >= 0; c--) {
    const p = projectRoof(nodeAt(net, rows, c));
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fill();

  // Roof spring net mesh strands
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = projectRoof(nodeAt(net, r, c));
      const b = projectRoof(nodeAt(net, r, c + 1));
      const ten = clamp((a.energy + b.energy) * 0.5, 0, 1);
      ctx.strokeStyle = ten > 0.08
        ? `rgba(255, 224, 88, ${(0.75 + ten * 0.25).toFixed(3)})`
        : 'rgba(248, 250, 252, 0.66)';
      ctx.lineWidth = 1.2 + ten * 2.0;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r < rows; r++) {
      const a = projectRoof(nodeAt(net, r, c));
      const b = projectRoof(nodeAt(net, r + 1, c));
      const ten = clamp((a.energy + b.energy) * 0.5, 0, 1);
      ctx.strokeStyle = ten > 0.08
        ? `rgba(255, 224, 88, ${(0.75 + ten * 0.25).toFixed(3)})`
        : 'rgba(248, 250, 252, 0.62)';
      ctx.lineWidth = 1.15 + ten * 1.9;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Near-side vertical net mesh wall (r = rows)
  for (let c = 1; c <= cols; c++) {
    const n = nodeAt(net, rows, c);
    const bot = project(n.x, n.y, 0);
    const top = projectRoof(n);
    ctx.strokeStyle = n.energy > 0.08 ? 'rgba(255, 224, 88, 0.85)' : 'rgba(241, 245, 249, 0.52)';
    ctx.lineWidth = 1.1 + n.energy * 1.4;
    ctx.beginPath();
    ctx.moveTo(bot.x, bot.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
  }
  for (let k = 1; k <= 3; k++) {
    const f = k / 4;
    const p0 = project(lineX, botY, barZ * f);
    const p1 = project(lineX + dir * WORLD.goalDepth, botY, barZ * 0.88 * f);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.44)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }

  // Crisp metallic white upright 3D front posts + crossbar!
  const pTopBase = project(lineX, topY, 0);
  const pTopBar = project(lineX, topY, barZ);
  const pBotBar = project(lineX, botY, barZ);
  const pBotBase = project(lineX, botY, 0);

  // Dark contrast outline
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#070c16';
  ctx.lineWidth = 8.4;
  ctx.beginPath();
  ctx.moveTo(pTopBase.x, pTopBase.y);
  ctx.lineTo(pTopBar.x, pTopBar.y);
  ctx.lineTo(pBotBar.x, pBotBar.y);
  ctx.lineTo(pBotBase.x, pBotBase.y);
  ctx.stroke();

  // Bright gleaming white posts & crossbar
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.moveTo(pTopBase.x, pTopBase.y);
  ctx.lineTo(pTopBar.x, pTopBar.y);
  ctx.lineTo(pBotBar.x, pBotBar.y);
  ctx.lineTo(pBotBase.x, pBotBase.y);
  ctx.stroke();

  // Subtle steel stanchion top side wires
  const pBackTop = project(lineX + dir * WORLD.goalDepth, topY, barZ * 0.88);
  const pBackBot = project(lineX + dir * WORLD.goalDepth, botY, barZ * 0.88);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(pTopBar.x, pTopBar.y);
  ctx.lineTo(pBackTop.x, pBackTop.y);
  ctx.moveTo(pBotBar.x, pBotBar.y);
  ctx.lineTo(pBackBot.x, pBackBot.y);
  ctx.stroke();

  ctx.restore();
}

export function renderAtmosphericFloodlights(ctx, atm, time, goalFlash, rainTime) {
  const boost = 1 + goalFlash * (0.72 + 0.28 * Math.sin(time * 22));
  const rgb = atm.beamColor;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Subtle central Champions-League pitch floodlight pool so turf gleams in the middle
  const pool = ctx.createRadialGradient(WORLD.centerX, 428, 60, WORLD.centerX, 428, 490);
  pool.addColorStop(0, `rgba(${rgb}, ${clamp(0.085 * boost, 0, 0.16).toFixed(3)})`);
  pool.addColorStop(0.62, `rgba(${rgb}, ${clamp(0.032 * boost, 0, 0.08).toFixed(3)})`);
  pool.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(WORLD.centerX, 428, 490, 210, 0, 0, Math.PI * 2);
  ctx.fill();

  // Far-left & far-right towering floodlight feathered volumetric shafts (soft layered cross-fade, zero hard edges!)
  const pylons = [
    { x: 114, y: 52, tx: 525, ty: 445, r: 620, spread: 0.34 },
    { x: WORLD.width - 114, y: 52, tx: WORLD.width - 525, ty: 445, r: 620, spread: 0.34 },
    // Subtle near-corner rim light blooms
    { x: 12, y: 690, tx: 340, ty: 460, r: 320, spread: 0.36 },
    { x: WORLD.width - 12, y: 690, tx: WORLD.width - 340, ty: 460, r: 320, spread: 0.36 },
  ];

  const layers = [
    { mult: 1.0, weight: 0.13 },
    { mult: 0.78, weight: 0.17 },
    { mult: 0.56, weight: 0.21 },
    { mult: 0.36, weight: 0.24 },
    { mult: 0.19, weight: 0.25 },
  ];

  for (let i = 0; i < pylons.length; i++) {
    const t = pylons[i];
    const baseA = (i < 2 ? atm.beamAlpha : atm.beamAlpha * 0.38) * boost;
    const a = Math.atan2(t.ty - t.y, t.tx - t.x);

    for (const ly of layers) {
      const la = baseA * ly.weight;
      const lr = t.r * (0.86 + (1 - ly.mult) * 0.16);
      const grad = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, lr);
      grad.addColorStop(0, `rgba(${rgb}, ${clamp(la * 1.45, 0, 0.26).toFixed(3)})`);
      grad.addColorStop(0.28, `rgba(${rgb}, ${clamp(la * 0.52, 0, 0.11).toFixed(3)})`);
      grad.addColorStop(0.68, `rgba(${rgb}, ${clamp(la * 0.14, 0, 0.04).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = grad;
      const sp = t.spread * ly.mult;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.arc(t.x, t.y, lr, a - sp, a + sp);
      ctx.closePath();
      ctx.fill();
    }

    // Warm soft halo & crisp horizontal anamorphic lens-flare streak on the two far pylons!
    if (i < 2) {
      const haze = ctx.createRadialGradient(t.x, t.y, 6, t.x, t.y, 138 * boost);
      haze.addColorStop(0, `rgba(255, 252, 232, ${clamp(0.42 * boost, 0, 0.65).toFixed(3)})`);
      haze.addColorStop(0.45, `rgba(${rgb}, 0.12)`);
      haze.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = haze;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 138 * boost, 0, Math.PI * 2);
      ctx.fill();

      const flare = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, 52 * boost);
      flare.addColorStop(0, `rgba(255, 255, 244, ${clamp(0.8 * boost, 0, 0.96).toFixed(3)})`);
      flare.addColorStop(0.35, `rgba(${rgb}, 0.24)`);
      flare.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 52 * boost, 0, Math.PI * 2);
      ctx.fill();

      const streak = ctx.createLinearGradient(t.x - 115, t.y, t.x + 115, t.y);
      streak.addColorStop(0, `rgba(${rgb}, 0)`);
      streak.addColorStop(0.5, `rgba(255, 252, 232, ${(0.36 * boost).toFixed(3)})`);
      streak.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = streak;
      ctx.fillRect(t.x - 115, t.y - 2.0, 230, 4.0);
    }
  }
  ctx.restore();

  // Diagonal rain streaks in Storm Night atmosphere
  if (atm.rain) {
    ctx.save();
    ctx.strokeStyle = 'rgba(205, 235, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 120; i++) {
      const rx = ((i * 97 + rainTime * 290) % (WORLD.width + 80)) - 40;
      const ry = ((i * 53 + rainTime * 680) % (WORLD.height + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 18);
    }
    ctx.stroke();
    ctx.restore();
  }
}
