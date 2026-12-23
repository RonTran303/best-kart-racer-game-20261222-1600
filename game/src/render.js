// BLOOMKART GP - render.js
// World rendering: biome ground, scenery, the road ribbon with kerbs and
// edge lines, start gantry, item boxes, coins, planted seeds, bloomed
// boost flowers, traps, projectiles, 16 distinct karts, drift sparks and
// boost flames, plus weather overlays (rain, snow, fog, blossom, aurora,
// dusk, storm). Everything is drawn shapes - no image assets.

import { BIOMES, SURFACES } from './data.js';
import { pointAt } from './track.js';

export function makeCamera(G) {
  const p = G.player;
  const lookX = p.x + Math.cos(p.angle) * 90;
  const lookY = p.y + Math.sin(p.angle) * 90;
  if (!G.cam) G.cam = { x: lookX, y: lookY, zoom: 0.92 };
  const k = G.shotMode ? 1 : 0.12;
  G.cam.x += (lookX - G.cam.x) * k;
  G.cam.y += (lookY - G.cam.y) * k;
  const targetZoom = p.boost > 0 ? 0.86 : 0.94;
  G.cam.zoom += (targetZoom - G.cam.zoom) * 0.05;
  return G.cam;
}

export function worldToScreen(G, cam, x, y) {
  return [
    (x - cam.x) * cam.zoom + G.W / 2,
    (y - cam.y) * cam.zoom + G.H / 2,
  ];
}

function inView(G, cam, x, y, pad = 140) {
  const [sx, sy] = worldToScreen(G, cam, x, y);
  return sx > -pad && sx < G.W + pad && sy > -pad && sy < G.H + pad;
}

// Stable 0..1 hash of a world cell, for ground texture placement.
function cellHash(cx, cy, salt) {
  let h = (cx * 374761393 + cy * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function drawGroundTexture(ctx, G, cam, biome) {
  const cell = 86;
  const cx0 = Math.floor((cam.x - G.W / cam.zoom / 2) / cell);
  const cy0 = Math.floor((cam.y - G.H / cam.zoom / 2) / cell);
  const cx1 = cx0 + Math.ceil(G.W / cam.zoom / cell) + 1;
  const cy1 = cy0 + Math.ceil(G.H / cam.zoom / cell) + 1;
  const lush = ['meadow', 'forest', 'swamp', 'alpine'].includes(G.track.def.biome);
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cy = cy0; cy <= cy1; cy++) {
      const wx = cx * cell, wy = cy * cell;
      // One soft worn patch in some cells, under everything else.
      if (cellHash(cx, cy, 7) < 0.30) {
        const [px, py] = worldToScreen(G, cam,
          wx + cellHash(cx, cy, 8) * cell, wy + cellHash(cx, cy, 9) * cell);
        ctx.fillStyle = 'rgba(0,0,0,0.07)';
        ctx.beginPath();
        ctx.ellipse(px, py, (26 + cellHash(cx, cy, 10) * 30) * cam.zoom,
          (15 + cellHash(cx, cy, 11) * 17) * cam.zoom, cellHash(cx, cy, 12) * 3, 0, 7);
        ctx.fill();
      }
      // Three tufts / pebbles per cell.
      for (let i = 0; i < 3; i++) {
        const hx = cellHash(cx, cy, i * 3 + 1), hy = cellHash(cx, cy, i * 3 + 2);
        const [sx, sy] = worldToScreen(G, cam, wx + hx * cell, wy + hy * cell);
        if (lush) {
          ctx.strokeStyle = 'rgba(24,80,36,0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let b = -1; b <= 1; b++) {
            ctx.moveTo(sx + b * 3, sy + 3);
            ctx.quadraticCurveTo(sx + b * 5, sy - 4, sx + b * 7, sy - 8 - hx * 4);
          }
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, 4 + hx * 5, 2.5 + hy * 3, hx * 3, 0, 7);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.20)';
          ctx.beginPath();
          ctx.ellipse(sx - 1.5, sy - 1.5, 2 + hx * 2.5, 1.4 + hy * 1.6, hx * 3, 0, 7);
          ctx.fill();
        }
      }
      // Wildflower dots on green biomes, sparkle flecks elsewhere.
      const roll = cellHash(cx, cy, 21);
      if (roll < (lush ? 0.55 : 0.22)) {
        const [sx, sy] = worldToScreen(G, cam,
          wx + cellHash(cx, cy, 22) * cell, wy + cellHash(cx, cy, 23) * cell);
        const petal = ['#ffffff', '#ffd32a', '#ffb7d5', biome.accent][
          Math.floor(cellHash(cx, cy, 24) * 4)];
        ctx.fillStyle = petal;
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(sx + Math.cos(a) * 3.4, sy + Math.sin(a) * 3.4, 2.6, 0, 7);
          ctx.fill();
        }
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath(); ctx.arc(sx, sy, 2, 0, 7); ctx.fill();
      }
    }
  }
}

export function drawWorld(ctx, G) {
  const cam = makeCamera(G);
  const track = G.track;
  const biome = BIOMES[track.def.biome];
  // Ground: mown two-tone checker, then a deterministic sprinkle of
  // texture (grass tufts, wildflower dots, pebbles, worn patches) hashed
  // from world-cell coordinates so it is stable as the camera moves.
  ctx.fillStyle = biome.ground;
  ctx.fillRect(0, 0, G.W, G.H);
  const tile = 170;
  const x0 = Math.floor((cam.x - G.W / cam.zoom / 2) / tile) * tile;
  const y0 = Math.floor((cam.y - G.H / cam.zoom / 2) / tile) * tile;
  ctx.fillStyle = biome.ground2;
  for (let x = x0; x < cam.x + G.W / cam.zoom; x += tile) {
    for (let y = y0; y < cam.y + G.H / cam.zoom; y += tile) {
      if (((x / tile) + (y / tile)) % 2 === 0) {
        const [sx, sy] = worldToScreen(G, cam, x, y);
        ctx.fillRect(sx, sy, tile * cam.zoom + 1, tile * cam.zoom + 1);
      }
    }
  }
  drawGroundTexture(ctx, G, cam, biome);
  drawScenery(ctx, G, cam, biome, true);
  if (track.shortcut) drawShortcut(ctx, G, cam);
  drawRoad(ctx, G, cam);
  drawStartLine(ctx, G, cam);
  drawCoinsAndBoxes(ctx, G, cam);
  drawSeedsAndBlooms(ctx, G, cam);
  drawHazards(ctx, G, cam);
  drawParticles(ctx, G, cam);
  // Karts sorted by y so overlaps read naturally.
  const sorted = [...G.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, G, cam, kart);
  drawScenery(ctx, G, cam, biome, false);
  drawWeather(ctx, G);
  if (G.player.ink > 0) drawInk(ctx, G);
}

function strokePath(ctx, G, cam, offset, width, style, dash) {
  const pts = G.track.pts;
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i += 3) {
    const p = pts[i % pts.length];
    const [sx, sy] = worldToScreen(G, cam, p.x + p.nx * offset, p.y + p.ny * offset);
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.strokeStyle = style;
  ctx.lineWidth = width * cam.zoom;
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRoad(ctx, G, cam) {
  const track = G.track;
  const halfW = track.halfW;
  // Soft drop shadow so the ribbon sits ON the ground, not in it.
  ctx.save();
  ctx.translate(10 * cam.zoom, 14 * cam.zoom);
  strokePath(ctx, G, cam, 0, halfW * 2 + 34, 'rgba(20,40,24,0.28)');
  ctx.restore();
  // Kerbs: red/white dashes just outside the ribbon.
  strokePath(ctx, G, cam, 0, halfW * 2 + 26, '#f4f4f8');
  ctx.save();
  strokePath(ctx, G, cam, halfW + 6, 13, '#e84141', [46 * cam.zoom, 46 * cam.zoom]);
  strokePath(ctx, G, cam, -halfW - 6, 13, '#e84141', [46 * cam.zoom, 46 * cam.zoom]);
  ctx.restore();
  // Main ribbon, then surface patches in their own material colour.
  strokePath(ctx, G, cam, 0, halfW * 2, SURFACES[0].road);
  if (track.surfacePatches.length) {
    const surf = SURFACES[track.def.surface];
    for (const patch of track.surfacePatches) {
      ctx.beginPath();
      const steps = Math.max(4, Math.floor((patch.to - patch.from) / 60));
      for (let i = 0; i <= steps; i++) {
        const p = pointAt(track, patch.from + (patch.to - patch.from) * i / steps);
        const [sx, sy] = worldToScreen(G, cam, p.x, p.y);
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = surf.road;
      ctx.lineWidth = halfW * 2 * cam.zoom;
      ctx.stroke();
      if (track.def.surface === 7) { // boardwalk planks
        ctx.strokeStyle = 'rgba(90,60,30,0.35)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10 * cam.zoom, 26 * cam.zoom]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  // Polished wheel tracks where the field actually drives.
  strokePath(ctx, G, cam, 34, 30, 'rgba(0,0,0,0.13)');
  strokePath(ctx, G, cam, -34, 30, 'rgba(0,0,0,0.13)');
  strokePath(ctx, G, cam, 0, 44, 'rgba(255,255,255,0.05)');
  // Skid marks baked into the sharp bends: paired dark arcs that follow
  // the curvature, darker the tighter the corner.
  const pts = track.pts;
  ctx.lineCap = 'round';
  for (const off of [30, -30]) {
    for (let i = 0; i < pts.length; i += 4) {
      const p = pts[i], q = pts[(i + 4) % pts.length];
      const bend = Math.abs(p.curv);
      if (bend < 0.055) continue;
      const [ax, ay] = worldToScreen(G, cam, p.x + p.nx * off, p.y + p.ny * off);
      if (ax < -60 || ax > G.W + 60 || ay < -60 || ay > G.H + 60) continue;
      const [bx, by] = worldToScreen(G, cam, q.x + q.nx * off, q.y + q.ny * off);
      ctx.strokeStyle = `rgba(18,18,24,${Math.min(0.5, bend * 3.4)})`;
      ctx.lineWidth = 7 * cam.zoom;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
  }
  ctx.lineCap = 'butt';
  // Edge lines and centre dashes.
  strokePath(ctx, G, cam, halfW - 5, 5, 'rgba(255,255,255,0.9)');
  strokePath(ctx, G, cam, -halfW + 5, 5, 'rgba(255,255,255,0.9)');
  strokePath(ctx, G, cam, 0, 5, 'rgba(255,255,255,0.55)', [34 * cam.zoom, 40 * cam.zoom]);
  drawBoostPads(ctx, G, cam);
}

// Glowing chevron boost pads: three stacked arrows in a cyan plate.
function drawBoostPads(ctx, G, cam) {
  for (const pad of G.track.boostPads || []) {
    if (!inView(G, cam, pad.x, pad.y, 110)) continue;
    const [sx, sy] = worldToScreen(G, cam, pad.x, pad.y);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(pad.angle);
    ctx.scale(cam.zoom, cam.zoom);
    const pulse = 0.75 + Math.sin(G.time * 6 + pad.x * 0.01) * 0.25;
    ctx.fillStyle = `rgba(46,213,255,${0.20 * pulse})`;
    roundRect(ctx, -40, -52, 80, 104, 14); ctx.fill();
    ctx.strokeStyle = `rgba(140,240,255,${0.9 * pulse})`;
    ctx.lineWidth = 3;
    roundRect(ctx, -40, -52, 80, 104, 14); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const x = -26 + i * 26;
      ctx.fillStyle = `rgba(255,255,255,${(0.45 + i * 0.27) * pulse})`;
      ctx.beginPath();
      ctx.moveTo(x - 9, -40); ctx.lineTo(x + 13, 0); ctx.lineTo(x - 9, 40);
      ctx.lineTo(x - 9, 22); ctx.lineTo(x - 1, 0); ctx.lineTo(x - 9, -22);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawShortcut(ctx, G, cam) {
  const sc = G.track.shortcut;
  const [ax, ay] = worldToScreen(G, cam, sc.ax, sc.ay);
  const [bx, by] = worldToScreen(G, cam, sc.bx, sc.by);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
  ctx.strokeStyle = '#a97e52';
  ctx.lineWidth = sc.halfW * 2 * cam.zoom;
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
  ctx.strokeStyle = 'rgba(70,45,20,0.5)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16 * cam.zoom, 22 * cam.zoom]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
}

function drawStartLine(ctx, G, cam) {
  const track = G.track;
  const p = pointAt(track, 0);
  const cells = 10, rows = 3, cellW = (track.halfW * 2) / cells, cellH = 15;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cells; c++) {
      const off = -track.halfW + cellW * (c + 0.5);
      const along = (r - 1) * cellH;
      const x = p.x + p.nx * off + p.tx * along;
      const y = p.y + p.ny * off + p.ty * along;
      const [sx, sy] = worldToScreen(G, cam, x, y);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillStyle = (r + c) % 2 ? '#20242e' : '#ffffff';
      ctx.fillRect(-cellH / 2 * cam.zoom, -cellW / 2 * cam.zoom,
        cellH * cam.zoom + 1, cellW * cam.zoom + 1);
      ctx.restore();
    }
  }
  // Gantry: two posts and a banner across the line.
  const post = (side) => {
    const x = p.x + p.nx * side * (track.halfW + 34);
    const y = p.y + p.ny * side * (track.halfW + 34);
    const [sx, sy] = worldToScreen(G, cam, x, y);
    ctx.fillStyle = '#39415a';
    ctx.beginPath(); ctx.arc(sx, sy, 13 * cam.zoom, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd32a';
    ctx.beginPath(); ctx.arc(sx, sy, 7 * cam.zoom, 0, 7); ctx.fill();
    return [sx, sy];
  };
  const [x1, y1] = post(-1), [x2, y2] = post(1);
  ctx.strokeStyle = '#39415a';
  ctx.lineWidth = 10 * cam.zoom;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(Math.atan2(y2 - y1, x2 - x1));
  ctx.fillStyle = '#ff4757';
  const bw = 210 * cam.zoom, bh = 34 * cam.zoom;
  ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(11, 19 * cam.zoom)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('BLOOMKART GP', 0, 1);
  ctx.restore();
  // Bunting: two sagging strings of pennant flags from the posts.
  const flagCols = ['#ff4757', '#ffd32a', '#2ed573', '#54c8ff', '#ff8fb5', '#c56cf0'];
  for (const [px, py, dir] of [[x1, y1, -1], [x2, y2, 1]]) {
    const ex = px + dir * 190 * cam.zoom, ey = py - 26 * cam.zoom;
    ctx.strokeStyle = 'rgba(30,34,52,0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo((px + ex) / 2, Math.max(py, ey) + 34 * cam.zoom, ex, ey);
    ctx.stroke();
    for (let i = 1; i <= 7; i++) {
      const t = i / 8, mt = 1 - t;
      const fx = mt * mt * px + 2 * mt * t * ((px + ex) / 2) + t * t * ex;
      const fy = mt * mt * py + 2 * mt * t * (Math.max(py, ey) + 34 * cam.zoom) + t * t * ey;
      ctx.fillStyle = flagCols[i % flagCols.length];
      ctx.beginPath();
      ctx.moveTo(fx - 9 * cam.zoom, fy);
      ctx.lineTo(fx + 9 * cam.zoom, fy);
      ctx.lineTo(fx, fy + 20 * cam.zoom);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawScenery(ctx, G, cam, biome, under) {
  for (const item of G.track.scenery) {
    const tall = ['building', 'lamp', 'pine', 'grandstand', 'house',
      'billboard', 'flag'].includes(item.kind);
    if (tall === under) continue;
    if (!inView(G, cam, item.x, item.y, 220)) continue;
    const [sx, sy] = worldToScreen(G, cam, item.x, item.y);
    const s = item.size * cam.zoom;
    ctx.save();
    ctx.translate(sx, sy);
    if (item.angle && ['grandstand', 'billboard', 'house', 'tent'].includes(item.kind)) {
      ctx.rotate(item.angle);
    }
    // Every solid prop casts the same soft shadow, offset down-right.
    if (!['water', 'lava', 'dune', 'flower', 'reed'].includes(item.kind)) {
      ctx.fillStyle = 'rgba(18,38,24,0.24)';
      ctx.beginPath();
      ctx.ellipse(s * 0.28, s * 0.42, s * 1.05, s * 0.5, 0.3, 0, 7);
      ctx.fill();
    }
    switch (item.kind) {
      case 'tree': case 'pine': case 'palm': {
        // Trunk first, then a layered canopy: dark base, mid blobs,
        // sunlit top-left highlights and blossom/fruit dots.
        ctx.fillStyle = '#6e4f2a';
        ctx.fillRect(-s * 0.09, s * 0.35, s * 0.18, s * 0.55);
        if (item.kind === 'pine') {
          for (let i = 0; i < 4; i++) {
            ctx.fillStyle = i % 2 ? biome.tree : shade(biome.tree, -16);
            ctx.beginPath();
            ctx.moveTo(0, -s * (1.65 - i * 0.4));
            ctx.lineTo(s * (0.36 + i * 0.22), s * (0.3 - i * 0.38));
            ctx.lineTo(-s * (0.36 + i * 0.22), s * (0.3 - i * 0.38));
            ctx.closePath(); ctx.fill();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.20)';
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.65); ctx.lineTo(s * 0.2, -s * 1.15);
          ctx.lineTo(-s * 0.05, -s * 1.1); ctx.closePath(); ctx.fill();
        } else if (item.kind === 'palm') {
          ctx.strokeStyle = '#8a6844';
          ctx.lineWidth = Math.max(3, s * 0.16);
          ctx.beginPath();
          ctx.moveTo(0, s * 0.8);
          ctx.quadraticCurveTo(s * 0.25, 0, s * 0.1, -s * 0.7);
          ctx.stroke();
          ctx.strokeStyle = biome.tree;
          ctx.lineWidth = Math.max(3, s * 0.13);
          ctx.lineCap = 'round';
          for (let i = 0; i < 7; i++) {
            const a = i / 7 * Math.PI * 2 + item.hue * 3;
            ctx.beginPath();
            ctx.moveTo(s * 0.1, -s * 0.7);
            ctx.quadraticCurveTo(
              s * 0.1 + Math.cos(a) * s * 0.75, -s * 0.7 + Math.sin(a) * s * 0.45 - s * 0.25,
              s * 0.1 + Math.cos(a) * s * 1.15, -s * 0.7 + Math.sin(a) * s * 0.8);
            ctx.stroke();
          }
          ctx.lineCap = 'butt';
          ctx.fillStyle = '#a97e52';
          ctx.beginPath(); ctx.arc(s * 0.02, -s * 0.62, s * 0.13, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(s * 0.22, -s * 0.58, s * 0.12, 0, 7); ctx.fill();
        } else {
          const blobs = [[0, 0, 1], [-0.55, 0.25, 0.66], [0.55, 0.3, 0.7],
            [-0.3, -0.45, 0.62], [0.35, -0.42, 0.66], [0, 0.5, 0.6]];
          ctx.fillStyle = shade(biome.tree, -18);
          for (const [bx, by, br] of blobs) {
            ctx.beginPath(); ctx.arc(bx * s, by * s + 3, br * s, 0, 7); ctx.fill();
          }
          ctx.fillStyle = biome.tree;
          for (const [bx, by, br] of blobs) {
            ctx.beginPath(); ctx.arc(bx * s, by * s, br * s * 0.92, 0, 7); ctx.fill();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          for (const [bx, by, br] of blobs.slice(0, 4)) {
            ctx.beginPath();
            ctx.arc(bx * s - br * s * 0.3, by * s - br * s * 0.35, br * s * 0.45, 0, 7);
            ctx.fill();
          }
          ctx.fillStyle = biome.accent;
          for (let i = 0; i < 7; i++) {
            const a = item.hue * 11 + i * 1.9;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * s * 0.68, Math.sin(a) * s * 0.6, Math.max(2.4, s * 0.11), 0, 7);
            ctx.fill();
          }
        }
        break;
      }
      case 'bush': {
        for (const [bx, by, br] of [[0, 0, 0.62], [-0.45, 0.18, 0.45], [0.45, 0.2, 0.48]]) {
          ctx.fillStyle = shade(biome.tree, -10);
          ctx.beginPath(); ctx.arc(bx * s, by * s, br * s, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.beginPath();
          ctx.arc(bx * s - br * s * 0.3, by * s - br * s * 0.35, br * s * 0.45, 0, 7);
          ctx.fill();
        }
        ctx.fillStyle = biome.accent;
        for (let i = 0; i < 5; i++) {
          const a = item.hue * 13 + i * 2.4;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.36, 2.8, 0, 7);
          ctx.fill();
        }
        break;
      }
      case 'tent': {
        const cols = [['#ff6b81', '#ffffff'], ['#54c8ff', '#ffffff'],
          ['#ffd32a', '#ff8fb5'], ['#2ed573', '#ffffff']][Math.floor(item.hue * 4)];
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = cols[i % 2];
          ctx.beginPath();
          ctx.moveTo(0, -s * 0.15);
          ctx.arc(0, -s * 0.15, s, i / 6 * Math.PI, (i + 1) / 6 * Math.PI);
          ctx.closePath(); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(30,34,52,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -s * 0.15, s, 0, Math.PI); ctx.stroke();
        ctx.fillStyle = '#39415a';
        ctx.fillRect(-1.5, -s * 1.35, 3, s * 0.55);
        ctx.fillStyle = cols[0];
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.35); ctx.lineTo(s * 0.5, -s * 1.18); ctx.lineTo(0, -s * 1.0);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'house': {
        const wall = ['#f7e8c9', '#f9d5c0', '#d9ecf7', '#e6f4d7'][Math.floor(item.hue * 4)];
        const roof = ['#c0392b', '#7a5ba6', '#2e7d6b', '#d97b29'][Math.floor(item.hue * 7) % 4];
        ctx.fillStyle = wall;
        ctx.fillRect(-s * 0.95, -s * 0.35, s * 1.9, s * 1.25);
        ctx.fillStyle = roof;
        ctx.beginPath();
        ctx.moveTo(-s * 1.12, -s * 0.35); ctx.lineTo(0, -s * 1.25);
        ctx.lineTo(s * 1.12, -s * 0.35); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.25); ctx.lineTo(s * 1.12, -s * 0.35);
        ctx.lineTo(s * 0.35, -s * 0.35); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#6e4f2a';
        ctx.fillRect(-s * 0.18, s * 0.28, s * 0.36, s * 0.62);
        ctx.fillStyle = '#ffe9a3';
        ctx.fillRect(-s * 0.78, -s * 0.05, s * 0.36, s * 0.36);
        ctx.fillRect(s * 0.42, -s * 0.05, s * 0.36, s * 0.36);
        ctx.strokeStyle = 'rgba(90,60,30,0.6)';
        ctx.lineWidth = 2;
        ctx.strokeRect(-s * 0.78, -s * 0.05, s * 0.36, s * 0.36);
        ctx.strokeRect(s * 0.42, -s * 0.05, s * 0.36, s * 0.36);
        break;
      }
      case 'grandstand': {
        // Roofed stand: stepped benches full of crowd dots.
        ctx.fillStyle = '#39415a';
        ctx.fillRect(-s * 1.5, -s * 0.95, s * 3, s * 0.22);
        ctx.fillStyle = '#ff4757';
        ctx.fillRect(-s * 1.5, -s * 1.08, s * 3, s * 0.16);
        for (let row = 0; row < 4; row++) {
          ctx.fillStyle = ['#5d6a94', '#54628a', '#4b5880', '#424e76'][row];
          ctx.fillRect(-s * 1.42, -s * 0.68 + row * s * 0.4, s * 2.84, s * 0.38);
          for (let i = 0; i < 16; i++) {
            const hx = cellHash(i, row, Math.floor(item.hue * 97));
            ctx.fillStyle = ['#ffd9b3', '#f2c49b', '#c98d64', '#8a5a3b'][i % 4];
            ctx.beginPath();
            ctx.arc(-s * 1.3 + i * s * 0.173, -s * 0.55 + row * s * 0.4 + hx * 3,
              Math.max(2.2, s * 0.07), 0, 7);
            ctx.fill();
            ctx.fillStyle = ['#ff6b81', '#54c8ff', '#ffd32a', '#2ed573', '#c56cf0'][
              (i + row * 2) % 5];
            ctx.fillRect(-s * 1.3 + i * s * 0.173 - s * 0.055,
              -s * 0.47 + row * s * 0.4 + hx * 3, s * 0.11, s * 0.13);
          }
        }
        ctx.fillStyle = '#2c3350';
        ctx.fillRect(-s * 1.42, s * 0.92, s * 2.84, s * 0.16);
        break;
      }
      case 'billboard': {
        ctx.fillStyle = '#39415a';
        ctx.fillRect(-s * 0.08, 0, s * 0.16, s * 0.9);
        const grad = ctx.createLinearGradient(-s, -s, s, 0);
        grad.addColorStop(0, '#ff8fb5');
        grad.addColorStop(1, '#c56cf0');
        ctx.fillStyle = grad;
        roundRect(ctx, -s * 1.25, -s * 1.05, s * 2.5, s * 1.15, 8);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        roundRect(ctx, -s * 1.25, -s * 1.05, s * 2.5, s * 1.15, 8);
        ctx.stroke();
        // Bloom logo: five petals around a gold centre.
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * Math.PI * 2 - Math.PI / 2;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(-s * 0.72 + Math.cos(a) * s * 0.24,
            -s * 0.48 + Math.sin(a) * s * 0.24, s * 0.17, s * 0.11, a, 0, 7);
          ctx.fill();
        }
        ctx.fillStyle = '#ffd32a';
        ctx.beginPath(); ctx.arc(-s * 0.72, -s * 0.48, s * 0.13, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.max(11, s * 0.42)}px system-ui, sans-serif`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('BLOOM', -s * 0.28, -s * 0.62);
        ctx.font = `bold ${Math.max(9, s * 0.3)}px system-ui, sans-serif`;
        ctx.fillText('KART GP', -s * 0.28, -s * 0.24);
        break;
      }
      case 'flag': {
        const cols = ['#ff4757', '#ffd32a', '#2ed573', '#54c8ff', '#c56cf0'];
        ctx.fillStyle = '#39415a';
        ctx.fillRect(-2, -s * 1.5, 4, s * 2.1);
        ctx.fillStyle = '#ffd32a';
        ctx.beginPath(); ctx.arc(0, -s * 1.55, 4.5, 0, 7); ctx.fill();
        const wave = Math.sin(G.time * 5 + item.hue * 20) * s * 0.1;
        ctx.fillStyle = cols[Math.floor(item.hue * 5)];
        ctx.beginPath();
        ctx.moveTo(2, -s * 1.45);
        ctx.quadraticCurveTo(s * 0.55, -s * 1.5 + wave, s * 1.05, -s * 1.22 + wave);
        ctx.quadraticCurveTo(s * 0.55, -s * 1.05 + wave, 2, -s * 0.95);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(s * 0.42, -s * 1.2 + wave * 0.6, s * 0.13, 0, 7); ctx.fill();
        break;
      }
      case 'tires': {
        // Stacked tyre wall, alternating red/white painted rings.
        const stack = [[-0.55, 0.32], [0.05, 0.38], [0.62, 0.3],
          [-0.28, -0.12], [0.34, -0.1], [0.02, -0.52]];
        stack.forEach(([tx, ty], i) => {
          ctx.fillStyle = i % 2 ? '#f4f4f8' : '#e84141';
          ctx.beginPath(); ctx.arc(tx * s, ty * s, s * 0.34, 0, 7); ctx.fill();
          ctx.fillStyle = '#20242e';
          ctx.beginPath(); ctx.arc(tx * s, ty * s, s * 0.19, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.arc(tx * s - s * 0.1, ty * s - s * 0.12, s * 0.08, 0, 7);
          ctx.fill();
        });
        break;
      }
      case 'rock':
        ctx.fillStyle = '#8b8fa3';
        ctx.beginPath();
        ctx.moveTo(-s, s * 0.5); ctx.lineTo(-s * 0.3, -s * 0.7);
        ctx.lineTo(s * 0.7, -s * 0.4); ctx.lineTo(s, s * 0.5);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.moveTo(-s * 0.3, -s * 0.7); ctx.lineTo(s * 0.7, -s * 0.4);
        ctx.lineTo(0, s * 0.1); ctx.closePath(); ctx.fill();
        break;
      case 'water':
        ctx.fillStyle = 'rgba(79,179,217,0.75)';
        ctx.beginPath(); ctx.ellipse(0, 0, s * 1.7, s, item.hue, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, s * 1.1, s * 0.6, item.hue, 0.4, 2.4); ctx.stroke();
        break;
      case 'lava':
        ctx.fillStyle = '#ff6b2a';
        ctx.beginPath(); ctx.ellipse(0, 0, s * 1.5, s * 0.9, item.hue, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffc53d';
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.8, s * 0.45, item.hue, 0, 7); ctx.fill();
        break;
      case 'flower':
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * Math.PI * 2 + item.hue * 6;
          ctx.fillStyle = ['#ff8fb5', '#ffd32a', '#ffffff'][i % 3];
          ctx.beginPath();
          ctx.arc(Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.4, s * 0.32, 0, 7);
          ctx.fill();
        }
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath(); ctx.arc(0, 0, s * 0.26, 0, 7); ctx.fill();
        break;
      case 'cactus':
        ctx.fillStyle = '#4e9a51';
        ctx.fillRect(-s * 0.22, -s, s * 0.44, s * 1.8);
        ctx.fillRect(-s * 0.75, -s * 0.55, s * 0.34, s * 0.7);
        ctx.fillRect(s * 0.42, -s * 0.8, s * 0.34, s * 0.9);
        break;
      case 'lamp':
        ctx.fillStyle = '#39415a';
        ctx.fillRect(-2, -s * 1.2, 4, s * 1.4);
        ctx.fillStyle = '#ffe9a3';
        ctx.beginPath(); ctx.arc(0, -s * 1.3, s * 0.34, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,233,163,0.25)';
        ctx.beginPath(); ctx.arc(0, -s * 1.3, s * 0.85, 0, 7); ctx.fill();
        break;
      case 'building': {
        const w = s * 2.4, h = s * 2.9;
        ctx.fillStyle = ['#6b7290', '#7d84a0', '#5d6480'][Math.floor(item.hue * 3)];
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.fillStyle = '#4a5068';
        ctx.fillRect(-w / 2, -h / 2, w, 8);
        ctx.fillStyle = '#ffe9a3';
        for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
          if ((r * 3 + c + Math.floor(item.hue * 10)) % 3) {
            ctx.fillRect(-w / 2 + 8 + c * (w / 3), -h / 2 + 16 + r * (h / 4.4), w / 5, h / 7);
          }
        }
        break;
      }
      case 'snowman':
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, s * 0.4, s * 0.75, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(0, -s * 0.55, s * 0.5, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff7b33';
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.7, -s * 0.42); ctx.lineTo(0, -s * 0.35);
        ctx.fill();
        break;
      case 'crystal':
        ctx.fillStyle = 'rgba(140,220,255,0.85)';
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.3); ctx.lineTo(s * 0.5, s * 0.5); ctx.lineTo(-s * 0.5, s * 0.5);
        ctx.closePath(); ctx.fill();
        break;
      case 'dune':
        ctx.fillStyle = 'rgba(210,170,100,0.55)';
        ctx.beginPath(); ctx.ellipse(0, 0, s * 2, s * 0.8, item.hue, 0, 7); ctx.fill();
        break;
      case 'reed':
        ctx.strokeStyle = '#4e7d4a'; ctx.lineWidth = 3;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 5, s * 0.6);
          ctx.quadraticCurveTo(i * 7, 0, i * 9, -s);
          ctx.stroke();
        }
        break;
      default:
        ctx.fillStyle = biome.tree;
        ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
}

function drawCoinsAndBoxes(ctx, G, cam) {
  for (const coin of G.coins) {
    if (coin.taken || !inView(G, cam, coin.x, coin.y, 60)) continue;
    const [sx, sy] = worldToScreen(G, cam, coin.x, coin.y);
    const w = Math.abs(Math.cos(coin.spin)) * 12 + 3;
    ctx.fillStyle = 'rgba(18,38,24,0.25)';
    ctx.beginPath(); ctx.ellipse(sx + 3, sy + 12, 11, 4.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,211,42,0.28)';
    ctx.beginPath(); ctx.arc(sx, sy, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd32a';
    ctx.beginPath(); ctx.ellipse(sx, sy, w, 11, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d9a40a'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#d9a40a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (w > 8) ctx.fillText('★', sx, sy + 1);
  }
  for (const box of G.boxes) {
    if (!box.active || !inView(G, cam, box.x, box.y, 80)) continue;
    const [sx, sy] = worldToScreen(G, cam, box.x, box.y);
    const bob = Math.sin(G.time * 3 + box.spin) * 4;
    ctx.fillStyle = 'rgba(18,38,24,0.28)';
    ctx.beginPath(); ctx.ellipse(sx + 4, sy + 24, 20, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(197,108,240,0.22)';
    ctx.beginPath(); ctx.arc(sx, sy + bob, 33, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(sx, sy + bob);
    ctx.rotate(Math.sin(box.spin) * 0.35);
    const s = 21;
    const grad = ctx.createLinearGradient(-s, -s, s, s);
    grad.addColorStop(0, '#7bedff');
    grad.addColorStop(0.5, '#c56cf0');
    grad.addColorStop(1, '#ff8fb5');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    roundRect(ctx, -s, -s, s * 2, s * 2, 7);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawSeedsAndBlooms(ctx, G, cam) {
  for (const seed of G.seeds) {
    if (seed.taken || !inView(G, cam, seed.x, seed.y, 70)) continue;
    const [sx, sy] = worldToScreen(G, cam, seed.x, seed.y);
    if (!seed.bloomed) {
      // A planted seed: soil mound with a two-leaf sprout and a soft ring
      // so the player can spot where next lap's boost will bloom.
      ctx.strokeStyle = 'rgba(46,213,115,0.55)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(sx, sy, 17, G.time, G.time + 7); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#6e4f2a';
      ctx.beginPath(); ctx.ellipse(sx, sy + 4, 12, 6.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#8a6844';
      ctx.beginPath(); ctx.ellipse(sx - 3, sy + 2, 7, 4, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2ed573'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(sx, sy + 4); ctx.lineTo(sx, sy - 10); ctx.stroke();
      ctx.fillStyle = '#2ed573';
      ctx.beginPath(); ctx.ellipse(sx - 8, sy - 13, 9, 4.8, -0.6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 8, sy - 13, 9, 4.8, 0.6, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(sx - 9, sy - 15, 4.5, 2.2, -0.6, 0, 7); ctx.fill();
    } else {
      // A bloomed boost flower: glowing petals, pulsing ring, sparkles.
      const pulse = 1 + Math.sin(G.time * 5 + seed.x * 0.01) * 0.14;
      ctx.fillStyle = 'rgba(255,143,181,0.30)';
      ctx.beginPath(); ctx.arc(sx, sy, 40 * pulse, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,183,213,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy, 34 * pulse, 0, 7); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + G.time * 0.8;
        ctx.fillStyle = i % 2 ? '#ff8fb5' : '#ffb7d5';
        ctx.beginPath();
        ctx.ellipse(sx + Math.cos(a) * 17 * pulse, sy + Math.sin(a) * 17 * pulse,
          13 * pulse, 8.5 * pulse, a, 0, 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(sx + Math.cos(a) * 20 * pulse, sy + Math.sin(a) * 20 * pulse,
          6 * pulse, 3.6 * pulse, a, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd32a';
      ctx.beginPath(); ctx.arc(sx, sy, 11 * pulse, 0, 7); ctx.fill();
      ctx.strokeStyle = '#d9a40a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, 11 * pulse, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('»', sx, sy);
      ctx.fillStyle = '#ffe9a3';
      for (let i = 0; i < 4; i++) {
        const a = G.time * 2.4 + i * 1.57 + seed.x * 0.01;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a) * 30, sy + Math.sin(a) * 30, 2.6, 0, 7);
        ctx.fill();
      }
    }
  }
}

function drawHazards(ctx, G, cam) {
  for (const trap of G.traps) {
    if (!inView(G, cam, trap.x, trap.y, 60)) continue;
    const [sx, sy] = worldToScreen(G, cam, trap.x, trap.y);
    ctx.font = '26px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🍌', sx, sy);
  }
  for (const proj of G.projectiles) {
    if (!inView(G, cam, proj.x, proj.y, 80)) continue;
    const [sx, sy] = worldToScreen(G, cam, proj.x, proj.y);
    ctx.font = '30px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(proj.kind === 'melon' ? '🍉' : '🏮', sx, sy);
    ctx.fillStyle = 'rgba(255,159,67,0.35)';
    ctx.beginPath(); ctx.arc(sx, sy, 22, 0, 7); ctx.fill();
  }
}

function drawParticles(ctx, G, cam) {
  for (const p of G.particles) {
    if (!inView(G, cam, p.x, p.y, 40)) continue;
    const [sx, sy] = worldToScreen(G, cam, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(sx, sy, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawKart(ctx, G, cam, kart) {
  if (!inView(G, cam, kart.x, kart.y, 90)) return;
  const [sx, sy] = worldToScreen(G, cam, kart.x, kart.y);
  const hopLift = kart.hop > 0 ? Math.sin((0.65 - kart.hop) / 0.65 * Math.PI) * 22 : 0;
  const scale = (kart.shrink > 0 ? 0.62 : 1) * cam.zoom * 1.22;
  ctx.save();
  ctx.translate(sx, sy);
  // Shadow, offset down-right and stretched along the heading.
  ctx.fillStyle = 'rgba(14,30,20,0.34)';
  ctx.beginPath();
  ctx.ellipse(6, 10, 34 * scale, 19 * scale, kart.angle, 0, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(14,30,20,0.20)';
  ctx.beginPath();
  ctx.ellipse(9, 13, 40 * scale, 23 * scale, kart.angle, 0, 7);
  ctx.fill();
  ctx.translate(0, -hopLift);
  ctx.rotate(kart.angle);
  ctx.scale(scale, scale);
  const c = kart.racer.color;
  // Boost flames from twin exhausts, layered and flickering.
  if (kart.boost > 0 || kart.star > 0) {
    const flick = 0.85 + Math.sin(G.time * 42 + kart.racerIdx * 3) * 0.3;
    for (const ey of [-7, 7]) {
      const layers = kart.star > 0
        ? [['#f9ca24', 34], ['#ff9f43', 24], ['#ffffff', 14]]
        : [['#ff6b35', 32], ['#ffd32a', 22], ['#fff3b0', 13]];
      for (const [col, len] of layers) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-26, ey - 4.5);
        ctx.quadraticCurveTo(-26 - len * flick, ey, -26, ey + 4.5);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  // Drift sparks streaming off both rear tyres, coloured by charge tier
  // (blue, then orange, then purple) so the mini-turbo reads at a glance.
  if (kart.drifting) {
    const tierCols = ['#54c8ff', '#ff9f43', '#c56cf0'];
    const col = tierCols[Math.min(2, kart.driftTier)];
    for (const wy of [-16, 16]) {
      for (let i = 0; i < 7; i++) {
        const back = 6 + i * 6.5 + Math.sin(G.time * 30 + i * 2.2 + wy) * 2.5;
        const spread = Math.sin(i * 2.7 + kart.racerIdx) * (3 + i * 1.6);
        ctx.globalAlpha = 1 - i * 0.12;
        ctx.fillStyle = i % 3 === 2 ? '#ffffff' : col;
        ctx.beginPath();
        ctx.arc(-20 - back, wy + spread, 3.6 - i * 0.32, 0, 7);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Tyre smoke puffs under the sparks.
    ctx.fillStyle = 'rgba(240,244,250,0.35)';
    for (const wy of [-16, 16]) {
      ctx.beginPath(); ctx.arc(-34, wy, 8, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-46, wy + 3, 6, 0, 7); ctx.fill();
    }
  }
  // Wheels with pale hubcaps; rears are fatter than fronts.
  for (const [wx, wy, ww, wh] of [[16, -16, 15, 10], [16, 16, 15, 10],
    [-16, -17, 18, 12], [-16, 17, 18, 12]]) {
    ctx.fillStyle = '#171b26';
    roundRect(ctx, wx - ww / 2, wy - wh / 2, ww, wh, 4);
    ctx.fill();
    ctx.fillStyle = '#3a4157';
    roundRect(ctx, wx - ww / 2 + 2, wy - wh / 2 + 2, ww - 4, wh - 4, 3);
    ctx.fill();
    ctx.fillStyle = '#cfd6e6';
    ctx.beginPath(); ctx.arc(wx, wy, 3.1, 0, 7); ctx.fill();
  }
  // Rear wing on twin struts, with endplates.
  ctx.fillStyle = shade(c, -46);
  ctx.fillRect(-26, -9, 7, 4);
  ctx.fillRect(-26, 5, 7, 4);
  ctx.fillStyle = shade(c, -30);
  roundRect(ctx, -31, -19, 8, 38, 3.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-31, -19, 8, 4);
  ctx.fillRect(-31, 15, 8, 4);
  // Exhaust pipes peeking under the wing.
  ctx.fillStyle = '#8b93a8';
  roundRect(ctx, -29, -9.5, 7, 5, 2); ctx.fill();
  roundRect(ctx, -29, 4.5, 7, 5, 2); ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.beginPath(); ctx.arc(-28.5, -7, 2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(-28.5, 7, 2, 0, 7); ctx.fill();
  // Body: side pods, floor, nose cone and front wing.
  ctx.fillStyle = shade(c, -22);
  roundRect(ctx, -20, -17, 34, 8, 4); ctx.fill();
  roundRect(ctx, -20, 9, 34, 8, 4); ctx.fill();
  const bodyGrad = ctx.createLinearGradient(0, -15, 0, 15);
  bodyGrad.addColorStop(0, shade(c, 34));
  bodyGrad.addColorStop(0.5, c);
  bodyGrad.addColorStop(1, shade(c, -26));
  ctx.fillStyle = bodyGrad;
  roundRect(ctx, -23, -14, 47, 28, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,38,0.35)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, -23, -14, 47, 28, 10); ctx.stroke();
  // Racing stripe down the spine.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  roundRect(ctx, -6, -3.2, 29, 6.4, 3); ctx.fill();
  // Front wing.
  ctx.fillStyle = shade(c, -34);
  roundRect(ctx, 21, -18, 7, 36, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(21, -18, 7, 4);
  ctx.fillRect(21, 14, 7, 4);
  // Seat and headrest.
  ctx.fillStyle = '#20242e';
  roundRect(ctx, -15, -11, 19, 22, 6); ctx.fill();
  ctx.fillStyle = '#39415a';
  roundRect(ctx, -15, -6, 6, 12, 3); ctx.fill();
  // Driver: suit shoulders, arms reaching to a steering wheel, helmet
  // with a centre stripe, dark visor and a shine spot.
  ctx.fillStyle = shade(c, 26);
  ctx.beginPath(); ctx.arc(-4, 0, 11, 0, 7); ctx.fill();
  ctx.strokeStyle = shade(c, 8);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(7, -5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 8); ctx.lineTo(7, 5); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#20242e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(9, 0, 6, 0, 7); ctx.stroke();
  ctx.fillStyle = kart.racer.helmet;
  ctx.beginPath(); ctx.arc(-3, 0, 9.4, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,38,0.3)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(-3, 0, 9.4, 0, 7); ctx.stroke();
  ctx.fillStyle = c;
  roundRect(ctx, -12, -2.6, 17, 5.2, 2.4); ctx.fill(); // helmet stripe
  ctx.fillStyle = '#20242e';
  roundRect(ctx, 0.5, -6.6, 7, 13.2, 3.4); ctx.fill(); // visor
  ctx.fillStyle = 'rgba(140,220,255,0.75)';
  roundRect(ctx, 2.2, -5.4, 3, 5, 1.6); ctx.fill(); // visor shine
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(-7, -5, 2.6, 0, 7); ctx.fill();
  // Number roundel on the nose.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(17, 0, 7.4, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,38,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(17, 0, 7.4, 0, 7); ctx.stroke();
  ctx.fillStyle = '#20242e';
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.racerIdx + 1), 17, 0.5);
  ctx.restore();

  // Shield bubble / star sparkle ring
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(84,200,255,0.85)';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(84,200,255,0.16)';
    ctx.beginPath(); ctx.arc(sx, sy - hopLift, 42 * scale, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (kart.star > 0) {
    ctx.fillStyle = '#f9ca24';
    ctx.font = '17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = G.time * 6 + i * 2.1;
      ctx.fillText('★', sx + Math.cos(a) * 34, sy - hopLift + Math.sin(a) * 22);
    }
  }
  if (kart.ink > 0) {
    ctx.fillStyle = 'rgba(40,30,70,0.75)';
    for (let i = 0; i < 4; i++) {
      const a = kart.racerIdx * 2 + i * 1.6;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 17, sy - hopLift + Math.sin(a) * 12, 7 - i, 0, 7);
      ctx.fill();
    }
  }
  // Name tag for the player and nearby rivals.
  const nearPlayer = Math.hypot(kart.x - G.player.x, kart.y - G.player.y) < 560;
  if (kart.isPlayer || nearPlayer) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = kart.isPlayer ? '▼ YOU' : kart.racer.name;
    ctx.fillStyle = 'rgba(20,24,38,0.72)';
    const w = ctx.measureText(label).width + 12;
    roundRect(ctx, sx - w / 2, sy - hopLift - 56, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd32a' : '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sx, sy - hopLift - 47);
  }
}

function drawWeather(ctx, G) {
  const id = G.track.def.weather;
  const t = G.time;
  if (id === 4) { // dusk tint
    ctx.fillStyle = 'rgba(255,120,60,0.13)';
    ctx.fillRect(0, 0, G.W, G.H);
  }
  if (id === 7) { // aurora bands
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = `rgba(${80 + i * 40},255,190,${0.10 - i * 0.025})`;
      ctx.beginPath();
      for (let x = 0; x <= G.W; x += 40) {
        const y = 60 + i * 46 + Math.sin(x * 0.008 + t * 0.7 + i) * 26;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineTo(G.W, 0); ctx.lineTo(0, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(10,16,50,0.20)';
    ctx.fillRect(0, 0, G.W, G.H);
  }
  if (id === 1 || id === 5) { // rain / storm streaks
    ctx.strokeStyle = 'rgba(190,220,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const n = id === 5 ? 150 : 90;
    for (let i = 0; i < n; i++) {
      const x = ((i * 173 + t * 620) % (G.W + 80)) - 40;
      const y = ((i * 271 + t * 980) % (G.H + 60)) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 20);
    }
    ctx.stroke();
    if (id === 5) {
      ctx.fillStyle = 'rgba(30,36,70,0.16)';
      ctx.fillRect(0, 0, G.W, G.H);
    }
  }
  if (id === 2) { // snowfall
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 110; i++) {
      const x = ((i * 149 + Math.sin(t + i) * 24 + t * 30) % G.W + G.W) % G.W;
      const y = ((i * 211 + t * 95) % G.H + G.H) % G.H;
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fill();
    }
  }
  if (id === 6) { // drifting blossom petals
    ctx.fillStyle = 'rgba(255,183,213,0.85)';
    for (let i = 0; i < 70; i++) {
      const x = ((i * 181 + t * 55 + Math.sin(t * 1.4 + i) * 30) % G.W + G.W) % G.W;
      const y = ((i * 239 + t * 42) % G.H + G.H) % G.H;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t + i);
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 3.2, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
  }
  if (id === 0) { // sunshine: warm corner glow and drifting leaves
    const sun = ctx.createRadialGradient(G.W, 0, 40, G.W, 0, 560);
    sun.addColorStop(0, 'rgba(255,236,170,0.34)');
    sun.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, G.W, G.H);
    for (let i = 0; i < 34; i++) {
      const x = ((i * 197 + t * 70 + Math.sin(t * 1.8 + i) * 26) % G.W + G.W) % G.W;
      const y = ((i * 263 + t * 34) % G.H + G.H) % G.H;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 2 + i);
      ctx.fillStyle = i % 3 ? 'rgba(120,200,90,0.75)' : 'rgba(255,211,42,0.75)';
      ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.6, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
  }
  if (id === 4) { // dusk fireflies over the tint
    for (let i = 0; i < 42; i++) {
      const x = ((i * 223 + Math.sin(t * 0.9 + i * 2.1) * 46) % G.W + G.W) % G.W;
      const y = ((i * 167 + Math.cos(t * 0.7 + i * 1.7) * 34) % G.H + G.H) % G.H;
      const glow = 0.35 + Math.abs(Math.sin(t * 2.2 + i * 1.9)) * 0.65;
      ctx.fillStyle = `rgba(255,240,150,${glow})`;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,240,150,${glow * 0.25})`;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
    }
  }
  if (id === 3) { // fog vignette
    const grad = ctx.createRadialGradient(G.W / 2, G.H / 2, G.H * 0.28, G.W / 2, G.H / 2, G.H * 0.78);
    grad.addColorStop(0, 'rgba(230,238,245,0)');
    grad.addColorStop(1, 'rgba(230,238,245,0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, G.W, G.H);
  }
}

function drawInk(ctx, G) {
  ctx.fillStyle = 'rgba(35,26,64,0.82)';
  const blobs = [[180, 120, 90], [1050, 140, 110], [640, 90, 70], [240, 600, 100],
    [1080, 590, 95], [700, 650, 75], [90, 360, 65], [1190, 370, 70]];
  for (const [x, y, r] of blobs) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + r * 0.5, y + r * 0.4, r * 0.55, 0, 7); ctx.fill();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amt), g = clamp(((n >> 8) & 255) + amt), b = clamp((n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

// Mini track outline for minimap / atlas cards.
export function drawTrackOutline(ctx, track, cx, cy, w, h, opts = {}) {
  const { minX, minY, maxX, maxY } = track.bounds;
  const scale = Math.min(w / (maxX - minX), h / (maxY - minY)) * 0.92;
  const ox = cx - (minX + maxX) / 2 * scale;
  const oy = cy - (minY + maxY) / 2 * scale;
  const toXY = (x, y) => [x * scale + ox, y * scale + oy];
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    if (i % 4) return;
    const [sx, sy] = toXY(p.x, p.y);
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.strokeStyle = opts.road || 'rgba(255,255,255,0.92)';
  ctx.lineWidth = opts.lineWidth || 7;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = opts.center || 'rgba(60,70,100,0.85)';
  ctx.lineWidth = (opts.lineWidth || 7) * 0.45;
  ctx.stroke();
  // Start tick
  const p0 = track.pts[0];
  const [sx, sy] = toXY(p0.x, p0.y);
  ctx.fillStyle = '#ffd32a';
  ctx.beginPath(); ctx.arc(sx, sy, 4, 0, 7); ctx.fill();
  return toXY;
}
