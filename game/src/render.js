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

export function drawWorld(ctx, G) {
  const cam = makeCamera(G);
  const track = G.track;
  const biome = BIOMES[track.def.biome];
  // Ground: two-tone checker of big soft squares in world space.
  ctx.fillStyle = biome.ground;
  ctx.fillRect(0, 0, G.W, G.H);
  const tile = 260;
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
  // Edge lines and centre dashes.
  strokePath(ctx, G, cam, halfW - 5, 5, 'rgba(255,255,255,0.9)');
  strokePath(ctx, G, cam, -halfW + 5, 5, 'rgba(255,255,255,0.9)');
  strokePath(ctx, G, cam, 0, 5, 'rgba(255,255,255,0.55)', [34 * cam.zoom, 40 * cam.zoom]);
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
}

function drawScenery(ctx, G, cam, biome, under) {
  for (const item of G.track.scenery) {
    const tall = item.kind === 'building' || item.kind === 'lamp' || item.kind === 'pine';
    if (tall === under) continue;
    if (!inView(G, cam, item.x, item.y)) continue;
    const [sx, sy] = worldToScreen(G, cam, item.x, item.y);
    const s = item.size * cam.zoom;
    ctx.save();
    ctx.translate(sx, sy);
    switch (item.kind) {
      case 'tree': case 'pine': case 'palm': {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.ellipse(4, 6, s * 0.9, s * 0.5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = biome.tree;
        if (item.kind === 'pine') {
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(0, -s * (1.5 - i * 0.42));
            ctx.lineTo(s * (0.42 + i * 0.24), s * (0.15 - i * 0.4));
            ctx.lineTo(-s * (0.42 + i * 0.24), s * (0.15 - i * 0.4));
            ctx.fill();
          }
        } else {
          ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.beginPath(); ctx.arc(-s * 0.3, -s * 0.3, s * 0.55, 0, 7); ctx.fill();
          if (G.track.def.biome === 'meadow' || G.track.def.biome === 'forest') {
            ctx.fillStyle = biome.accent;
            for (let i = 0; i < 4; i++) {
              const a = item.hue * 9 + i * 1.7;
              ctx.beginPath();
              ctx.arc(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6, 3.2, 0, 7);
              ctx.fill();
            }
          }
        }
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
    const w = Math.abs(Math.cos(coin.spin)) * 11 + 3;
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
      // A planted seed: soil dot with a two-leaf sprout.
      ctx.fillStyle = '#6e4f2a';
      ctx.beginPath(); ctx.ellipse(sx, sy + 3, 9, 5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2ed573'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(sx, sy + 3); ctx.lineTo(sx, sy - 7); ctx.stroke();
      ctx.fillStyle = '#2ed573';
      ctx.beginPath(); ctx.ellipse(sx - 5, sy - 9, 6, 3.4, -0.6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 5, sy - 9, 6, 3.4, 0.6, 0, 7); ctx.fill();
    } else {
      // A bloomed boost flower: glowing petals, pulsing ring.
      const pulse = 1 + Math.sin(G.time * 5 + seed.x * 0.01) * 0.14;
      ctx.fillStyle = 'rgba(255,143,181,0.30)';
      ctx.beginPath(); ctx.arc(sx, sy, 30 * pulse, 0, 7); ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + G.time * 0.8;
        ctx.fillStyle = i % 2 ? '#ff8fb5' : '#ffb7d5';
        ctx.beginPath();
        ctx.ellipse(sx + Math.cos(a) * 13 * pulse, sy + Math.sin(a) * 13 * pulse,
          10 * pulse, 6.5 * pulse, a, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd32a';
      ctx.beginPath(); ctx.arc(sx, sy, 8.5 * pulse, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('»', sx, sy);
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
  const scale = (kart.shrink > 0 ? 0.62 : 1) * cam.zoom;
  ctx.save();
  ctx.translate(sx, sy);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(3, 7, 26 * scale, 15 * scale, kart.angle, 0, 7);
  ctx.fill();
  ctx.translate(0, -hopLift);
  ctx.rotate(kart.angle);
  ctx.scale(scale, scale);
  const c = kart.racer.color;
  // Wheels
  ctx.fillStyle = '#20242e';
  for (const [wx, wy] of [[15, -15], [15, 15], [-15, -15], [-15, 15]]) {
    roundRect(ctx, wx - 8, wy - 5.5, 16, 11, 4);
    ctx.fill();
  }
  // Body: chunky rounded kart with nose, seat, spoiler.
  ctx.fillStyle = c;
  roundRect(ctx, -24, -14, 48, 28, 10); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  roundRect(ctx, 2, -11, 20, 22, 8); ctx.fill();
  ctx.fillStyle = shade(c, -28);
  roundRect(ctx, -27, -16, 9, 32, 4); ctx.fill(); // spoiler
  ctx.fillStyle = '#20242e';
  roundRect(ctx, -13, -11, 18, 22, 6); ctx.fill(); // seat
  // Driver: suit shoulders + helmet with visor stripe.
  ctx.fillStyle = shade(c, 22);
  ctx.beginPath(); ctx.arc(-3, 0, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = kart.racer.helmet;
  ctx.beginPath(); ctx.arc(-2, 0, 8.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#20242e';
  roundRect(ctx, 1, -6.2, 6.5, 12.4, 3); ctx.fill(); // visor
  // Number roundel on the nose.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(16, 0, 7, 0, 7); ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.racerIdx + 1), 16, 0.5);
  ctx.restore();

  // Shield bubble / star sparkle ring
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(84,200,255,0.85)';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(84,200,255,0.16)';
    ctx.beginPath(); ctx.arc(sx, sy - hopLift, 34 * scale, 0, 7); ctx.fill(); ctx.stroke();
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
    roundRect(ctx, sx - w / 2, sy - hopLift - 46, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd32a' : '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sx, sy - hopLift - 37);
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
