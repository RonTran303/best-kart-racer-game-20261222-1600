// BLOOMKART GP - hud.js
// Everything drawn over the world or instead of it: title screen, track
// atlas, help, countdown, the race HUD (lap counter, position tower,
// minimap, speed, item slot, drift charge bar, seed/bloom counters, race
// timer, corner toast), pause overlay and the results podium. Buttons are
// registered into G.buttons as they are drawn; main.js hit-tests clicks.

import {
  COUNTS, COUNTS_LINE, TRACKS, RACERS, ITEMS, SURFACES, WEATHERS, BIOMES,
  CUP_ROUNDS, POINTS, LAPS,
} from './data.js';
import { roundRect, drawTrackOutline, shade } from './render.js';
import { buildTrack } from './track.js';
import { tierColor } from './karts.js';

const FONT = 'system-ui, sans-serif';
export function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
export function panel(ctx, x, y, w, h, fill = 'rgba(18,22,38,0.82)', r = 14) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
export function button(G, ctx, x, y, w, h, label, action, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.fillStyle = opts.color || (hover ? '#ff5c6c' : '#e8414f');
  if (opts.ghost) ctx.fillStyle = hover ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, h, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 21, '#fff', 'center');
  G.buttons.push({ x, y, w, h, action });
  return hover;
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

// A pocket top-down kart for menus: wheels, wing, body, helmet, number.
export function drawMiniKart(ctx, x, y, racer, scale = 0.8, angle = -Math.PI / 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(14,30,20,0.30)';
  ctx.beginPath(); ctx.ellipse(2, 5, 24 * scale, 14 * scale, angle, 0, 7); ctx.fill();
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#171b26';
  for (const [wx, wy] of [[13, -14], [13, 14], [-13, -15], [-13, 15]]) {
    roundRect(ctx, wx - 6, wy - 4.5, 12, 9, 3.5);
    ctx.fill();
  }
  ctx.fillStyle = shade(racer.color, -30);
  roundRect(ctx, -26, -16, 7, 32, 3); ctx.fill(); // rear wing
  roundRect(ctx, 19, -15, 6, 30, 3); ctx.fill(); // front wing
  ctx.fillStyle = racer.color;
  roundRect(ctx, -20, -13, 42, 26, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  roundRect(ctx, -4, -2.8, 25, 5.6, 2.6); ctx.fill();
  ctx.fillStyle = '#20242e';
  roundRect(ctx, -13, -9.5, 16, 19, 5); ctx.fill();
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(-3, 0, 8.2, 0, 7); ctx.fill();
  ctx.fillStyle = racer.color;
  roundRect(ctx, -11, -2.2, 15, 4.4, 2); ctx.fill();
  ctx.fillStyle = '#20242e';
  roundRect(ctx, 1, -5.6, 6, 11.2, 3); ctx.fill();
  ctx.restore();
}

// Title side panels: the 12 items on the left, cup + medals on the right,
// so the content volume is visible before the first click.
function drawTitleSidePanels(ctx, G) {
  panel(ctx, 30, 248, 196, 316, 'rgba(18,22,38,0.62)');
  text(ctx, `🎁 ${COUNTS.items} ITEMS`, 128, 274, 16, '#ffd32a', 'center');
  ITEMS.forEach((item, i) => {
    const x = 62 + (i % 3) * 66, y = 312 + Math.floor(i / 3) * 58;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, x - 27, y - 24, 54, 48, 10);
    ctx.fill();
    text(ctx, item.icon, x, y - 4, item.icon.length > 2 ? 19 : 24, '#fff', 'center');
    text(ctx, item.name.split(' ')[0], x, y + 15, 10.5, '#cfe0ff', 'center');
  });
  text(ctx, 'back of the field', 128, 536, 12, '#9fb4d8', 'center');
  text(ctx, 'draws the big ones', 128, 552, 12, '#9fb4d8', 'center');

  panel(ctx, G.W - 226, 248, 196, 316, 'rgba(18,22,38,0.62)');
  text(ctx, `🏆 ${COUNTS.cupRounds}-ROUND CUP`, G.W - 128, 274, 16, '#ffd32a', 'center');
  const medalRows = [['🥇', 'Gold', '#ffd32a'], ['🥈', 'Silver', '#e8edf8'],
    ['🥉', 'Bronze', '#e09a5c']];
  medalRows.forEach(([icon, label, col], i) => {
    const y = 312 + i * 44;
    text(ctx, icon, G.W - 196, y, 26, '#fff', 'left');
    text(ctx, label, G.W - 158, y, 17, col, 'left');
    text(ctx, `× ${COUNTS.layouts}`, G.W - 52, y, 15, '#9fb4d8', 'right');
  });
  text(ctx, `${COUNTS.medals} medals in all`, G.W - 128, 448, 15, '#ffe9a3', 'center');
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(G.W - 206, 470); ctx.lineTo(G.W - 50, 470); ctx.stroke();
  text(ctx, `${COUNTS.surfaces} surfaces`, G.W - 128, 492, 14.5, '#cfe0ff', 'center');
  text(ctx, `${COUNTS.weathers} weathers`, G.W - 128, 516, 14.5, '#cfe0ff', 'center');
  text(ctx, `${COUNTS.corners} named corners`, G.W - 128, 540, 14.5, '#cfe0ff', 'center');
}

// ---------------------------------------------------------------- title
export function drawTitle(ctx, G) {
  const grad = ctx.createLinearGradient(0, 0, 0, G.H);
  grad.addColorStop(0, '#2b3a67');
  grad.addColorStop(0.55, '#4a6fa5');
  grad.addColorStop(1, '#79c25f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, G.W, G.H);
  // A giant circuit silhouette behind the logo.
  const deco = G.decoTrack;
  ctx.save();
  ctx.globalAlpha = 0.5;
  drawTrackOutline(ctx, deco, G.W / 2, 350, 1050, 560,
    { road: 'rgba(255,255,255,0.85)', center: '#4a4f5e', lineWidth: 34 });
  ctx.restore();
  // Drifting petals
  ctx.fillStyle = 'rgba(255,183,213,0.9)';
  for (let i = 0; i < 46; i++) {
    const x = ((i * 173 + G.time * 46) % G.W + G.W) % G.W;
    const y = ((i * 131 + G.time * 30) % G.H + G.H) % G.H;
    ctx.save(); ctx.translate(x, y); ctx.rotate(G.time + i);
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  // Logo
  ctx.textAlign = 'center';
  ctx.font = `900 92px ${FONT}`;
  ctx.fillStyle = 'rgba(20,24,38,0.55)';
  ctx.fillText('BLOOMKART GP', G.W / 2 + 4, 118);
  const logoGrad = ctx.createLinearGradient(0, 60, 0, 150);
  logoGrad.addColorStop(0, '#fff3b0');
  logoGrad.addColorStop(0.55, '#ffb7d5');
  logoGrad.addColorStop(1, '#ff6b9d');
  ctx.fillStyle = logoGrad;
  ctx.fillText('BLOOMKART GP', G.W / 2, 112);
  text(ctx, 'Every drift plants a seed. Next lap it blooms into a boost flower — for whoever reaches it first.',
    G.W / 2, 168, 20, '#ffffff', 'center');
  // Counts strip (computed from data)
  panel(ctx, 140, 192, 1000, 40, 'rgba(18,22,38,0.72)');
  text(ctx, COUNTS_LINE, G.W / 2, 213, 18.5, '#ffe9a3', 'center');
  // Racer picker
  const racer = RACERS[G.playerRacer];
  panel(ctx, 390, 248, 500, 54, 'rgba(18,22,38,0.72)');
  text(ctx, 'RACER', 430, 276, 15, '#9fb4d8', 'left');
  ctx.fillStyle = racer.color;
  ctx.beginPath(); ctx.arc(520, 276, 17, 0, 7); ctx.fill();
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(520, 276, 10, 0, 7); ctx.fill();
  text(ctx, racer.name === 'YOU' ? 'You (red kart)' : racer.name, 548, 276, 22, '#fff', 'left');
  button(G, ctx, 742, 258, 44, 34, '◀', 'racer-prev', { ghost: true, size: 16 });
  button(G, ctx, 796, 258, 44, 34, '▶', 'racer-next', { ghost: true, size: 16 });
  // Roster strip: all 16 racers as little karts, the picked one ringed.
  RACERS.forEach((r, i) => {
    const x = G.W / 2 - 15 * 25 + i * 50;
    if (i === G.playerRacer) {
      ctx.fillStyle = 'rgba(255,211,42,0.30)';
      ctx.beginPath(); ctx.arc(x, 332, 25, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffd32a';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, 332, 25, 0, 7); ctx.stroke();
    }
    drawMiniKart(ctx, x, 332, r, i === G.playerRacer ? 0.92 : 0.78);
  });
  text(ctx, `${COUNTS.racers} racers on every grid`, G.W / 2, 366, 15, 'rgba(255,255,255,0.9)', 'center');
  drawTitleSidePanels(ctx, G);
  // Menu buttons
  button(G, ctx, 440, 386, 400, 58, `🏆  GRAND CUP · ${COUNTS.cupRounds} ROUNDS`, 'cup');
  button(G, ctx, 440, 456, 400, 58, '🏁  SINGLE RACE', 'single', { color: '#2e9e5b' });
  button(G, ctx, 440, 526, 196, 52, '🗺  TRACK ATLAS', 'atlas', { color: '#4a6fa5', size: 18 });
  button(G, ctx, 644, 526, 196, 52, '❓  HOW TO PLAY', 'help', { color: '#7a5ba6', size: 18 });
  text(ctx, 'Arrows / WASD drive · Shift or Space drift (plant seeds!) · E use item · P pause · M mute',
    G.W / 2, 616, 17, '#ffffff', 'center');
  text(ctx, `Drift sparks: blue → orange → purple mini-turbo · ${COUNTS.medals} medals to chase · dirt shortcuts cut corners`,
    G.W / 2, 646, 15.5, 'rgba(255,255,255,0.88)', 'center');
}

// ---------------------------------------------------------------- atlas
let atlasCache = null;
export function drawAtlas(ctx, G) {
  ctx.fillStyle = '#232a42';
  ctx.fillRect(0, 0, G.W, G.H);
  text(ctx, 'TRACK ATLAS', 44, 44, 36, '#fff', 'left');
  text(ctx, `${COUNTS.circuits} circuits × 2 directions = ${COUNTS.layouts} layouts · ${COUNTS.corners} named corners · click a card to race it`,
    44, 80, 17, '#9fb4d8', 'left');
  button(G, ctx, 1010, 24, 226, 46, G.atlasReverse ? '⇄  REVERSED' : '⇄  FORWARD',
    'atlas-reverse', { color: G.atlasReverse ? '#e8414f' : '#4a6fa5', size: 18 });
  if (!atlasCache) atlasCache = TRACKS.map((_, i) => buildTrack(i, false));
  const cols = 6, cardW = 196, cardH = 132, gap = 10;
  const x0 = (G.W - cols * cardW - (cols - 1) * gap) / 2, y0 = 104;
  TRACKS.forEach((def, i) => {
    const x = x0 + (i % cols) * (cardW + gap);
    const y = y0 + Math.floor(i / cols) * (cardH + gap);
    const hover = G.mouse.x >= x && G.mouse.x <= x + cardW && G.mouse.y >= y && G.mouse.y <= y + cardH;
    panel(ctx, x, y, cardW, cardH, hover ? 'rgba(70,86,140,0.95)' : 'rgba(38,46,72,0.95)', 12);
    // Biome colour wash behind the outline so cards read at a glance.
    const biome = BIOMES[def.biome];
    ctx.save();
    roundRect(ctx, x + 5, y + 5, cardW - 10, 66, 9);
    ctx.clip();
    ctx.fillStyle = biome.ground;
    ctx.fillRect(x + 5, y + 5, cardW - 10, 66);
    ctx.fillStyle = biome.ground2;
    for (let tx = 0; tx < 4; tx++) for (let ty = 0; ty < 2; ty++) {
      if ((tx + ty) % 2 === 0) {
        ctx.fillRect(x + 5 + tx * (cardW / 4), y + 5 + ty * 33, cardW / 4, 33);
      }
    }
    ctx.fillStyle = biome.tree;
    for (const [dx, dy, dr] of [[18, 16, 8], [cardW - 20, 14, 9],
      [26, 56, 7], [cardW - 28, 58, 8], [cardW / 2 + 52, 12, 6]]) {
      ctx.beginPath(); ctx.arc(x + dx, y + dy, dr, 0, 7); ctx.fill();
      ctx.fillStyle = biome.accent;
      ctx.beginPath(); ctx.arc(x + dx - 2, y + dy - 2, 2.4, 0, 7); ctx.fill();
      ctx.fillStyle = biome.tree;
    }
    ctx.restore();
    drawTrackOutline(ctx, atlasCache[i], x + cardW / 2, y + 40, cardW - 40, 64,
      { lineWidth: 7, road: 'rgba(32,38,58,0.88)', center: 'rgba(255,255,255,0.95)' });
    text(ctx, def.name, x + cardW / 2, y + 84, 14, '#fff', 'center');
    text(ctx, `${SURFACES[def.surface].name} · ${WEATHERS[def.weather].name}`,
      x + cardW / 2, y + 103, 12, '#9fb4d8', 'center');
    text(ctx, `${def.corners} corners${def.shortcut ? ' · ⛏ shortcut' : ''}`,
      x + cardW / 2 - 20, y + 119, 12, '#7bed9f', 'center');
    // Gold / silver / bronze waiting on this layout.
    ['#ffd32a', '#e8edf8', '#e09a5c'].forEach((col, m) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x + cardW - 42 + m * 15, y + 119, 5.5, 0, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x + cardW - 42 + m * 15, y + 119, 5.5, 0, 7);
      ctx.stroke();
    });
    G.buttons.push({ x, y, w: cardW, h: cardH, action: 'atlas-race:' + i });
  });
  button(G, ctx, 44, 668, 170, 42, '←  BACK', 'title', { ghost: true, size: 17 });
  text(ctx, `${COUNTS.surfaces} surfaces · ${COUNTS.weathers} weathers · gold/silver/bronze on every layout = ${COUNTS.medals} medals`,
    G.W - 44, 690, 15, '#9fb4d8', 'right');
}

// ---------------------------------------------------------------- help
export function drawHelp(ctx, G) {
  ctx.fillStyle = '#232a42';
  ctx.fillRect(0, 0, G.W, G.H);
  text(ctx, 'HOW TO PLAY', G.W / 2, 52, 38, '#fff', 'center');
  panel(ctx, 190, 92, 900, 500);
  const lines = [
    ['🌱  THE HOOK', 'Hold a drift and your kart plants seeds in the track. On the next lap each'],
    ['', 'seed blooms into a glowing boost flower. Drive through one for a boost —'],
    ['', 'but rivals can steal your flowers, so plant your racing line wisely.'],
    ['🏎  DRIVE', 'Arrows / WASD: steer, accelerate, brake. R resets to the track.'],
    ['💨  DRIFT', 'Hold Shift / Space while steering at speed. Sparks charge blue → orange'],
    ['', '→ purple; release for a mini-turbo. Longer drift, bigger boost.'],
    ['🎁  ITEMS', 'Drive through ? boxes. E / X / Ctrl uses the item. The further back you'],
    ['', 'are, the stronger the item: 12 in all, from Chili Boost to Lightning Bell.'],
    ['🗺  TRACKS', `${COUNTS.circuits} circuits, both directions (${COUNTS.layouts} layouts), ${COUNTS.corners} named corners.`],
    ['', 'Dirt shortcuts cut some corners: shorter line, slower ground.'],
    ['🏆  CUP', `${COUNTS.cupRounds} rounds, points every race, ${COUNTS.medals} medals (3 per layout).`],
    ['⌨  KEYS', 'P / Esc pause · M mute · mouse works on every menu · touch buttons appear on touch.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 132 + i * 38;
    if (head) text(ctx, head, 240, y, 19, '#ffd32a', 'left');
    text(ctx, body, 470, y, 18, '#e8edf8', 'left', 'normal');
  });
  button(G, ctx, 530, 622, 220, 52, '←  BACK', 'title');
}

// ---------------------------------------------------------------- race HUD
export function drawRaceHud(ctx, G) {
  const p = G.player;
  // Top-left: lap, position, timer
  panel(ctx, 18, 16, 252, 104);
  text(ctx, `LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 38, 46, 34, '#fff', 'left');
  text(ctx, ordinal(p.position), 196, 46, 34, '#ffd32a', 'left');
  text(ctx, `⏱ ${fmtTime(G.raceTime)}`, 38, 86, 19, '#cfe0ff', 'left');
  text(ctx, `Best ${G.bestLap ? fmtTime(G.bestLap) : '--:--'}`, 150, 86, 16, '#9fb4d8', 'left');
  // Track name + mode, top centre
  const modeLabel = G.mode === 'cup'
    ? `CUP ROUND ${G.cupRound + 1}/${COUNTS.cupRounds}` : 'SINGLE RACE';
  panel(ctx, G.W / 2 - 230, 16, 460, 44, 'rgba(18,22,38,0.66)');
  text(ctx, `${G.track.def.name}${G.track.reverse ? ' (Reverse)' : ''} · ${modeLabel}`,
    G.W / 2, 39, 17, '#fff', 'center');
  // Corner toast
  if (G.toastText && G.time < G.toastUntil) {
    panel(ctx, G.W / 2 - 260, 70, 520, 42, 'rgba(232,65,79,0.88)');
    text(ctx, G.toastText, G.W / 2, 92, 19, '#fff', 'center');
  }
  if (p.wrongWay && G.screen === 'race') {
    text(ctx, '⚠ WRONG WAY!', G.W / 2, 150, 34, '#ff4757', 'center');
  }
  // Top-right: minimap + position tower
  panel(ctx, G.W - 238, 16, 220, 196);
  const toXY = drawTrackOutline(ctx, G.track, G.W - 128, 104, 196, 158, { lineWidth: 6 });
  for (const seed of G.seeds) {
    if (seed.taken) continue;
    const [sx, sy] = toXY(seed.x, seed.y);
    ctx.fillStyle = seed.bloomed ? '#ff8fb5' : '#2ed573';
    ctx.beginPath(); ctx.arc(sx, sy, seed.bloomed ? 3.4 : 2.2, 0, 7); ctx.fill();
  }
  for (const kart of G.karts) {
    const [sx, sy] = toXY(kart.x, kart.y);
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(sx, sy, kart.isPlayer ? 6 : 4.2, 0, 7); ctx.fill();
    ctx.strokeStyle = kart.isPlayer ? '#ffd32a' : 'rgba(0,0,0,0.4)';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1;
    ctx.stroke();
  }
  text(ctx, `${SURFACES[G.track.def.surface].name} · ${WEATHERS[G.track.def.weather].name}`,
    G.W - 128, 196, 13.5, '#9fb4d8', 'center');
  // Tower: the full 16-kart field in two compact columns of eight, so
  // every rival is accounted for without covering the road.
  const ranked = G.ranked;
  panel(ctx, G.W - 238, 222, 220, 30 + 8 * 24);
  text(ctx, `POSITIONS · ${COUNTS.racers} KARTS`, G.W - 220, 240, 13.5, '#9fb4d8', 'left');
  ranked.forEach((kart, i) => {
    const col = Math.floor(i / 8), row = i % 8;
    const x = G.W - 230 + col * 108;
    const y = 264 + row * 24;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,211,42,0.25)';
      roundRect(ctx, x - 2, y - 11, 104, 22, 6);
      ctx.fill();
    } else if (row % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      roundRect(ctx, x - 2, y - 11, 104, 22, 6);
      ctx.fill();
    }
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(x + 8, y, 6.5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x + 8, y, 6.5, 0, 7); ctx.stroke();
    text(ctx, `${kart.position}. ${kart.isPlayer ? 'YOU' : kart.racer.name}`,
      x + 19, y, 14, kart.isPlayer ? '#ffd32a' : '#e8edf8', 'left');
  });
  // Bottom-left: item slot + seed/bloom/coin counters
  panel(ctx, 18, G.H - 142, 300, 124);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, 34, G.H - 128, 82, 82, 12);
  ctx.stroke();
  if (p.item) {
    text(ctx, p.item.icon, 75, G.H - 88, p.item.icon.length > 2 ? 30 : 40, '#fff', 'center');
    text(ctx, p.item.name, 132, G.H - 108, 19, '#fff', 'left');
    text(ctx, p.itemCharges > 1 ? `× ${p.itemCharges} left · E to use` : 'Press E to use',
      132, G.H - 82, 14.5, '#9fb4d8', 'left');
  } else {
    text(ctx, '—', 75, G.H - 86, 34, 'rgba(255,255,255,0.5)', 'center');
    text(ctx, 'No item', 132, G.H - 108, 19, 'rgba(255,255,255,0.75)', 'left');
    text(ctx, 'Hit a ? box', 132, G.H - 82, 14.5, '#9fb4d8', 'left');
  }
  const bloomed = G.seeds.filter((s) => s.bloomed && !s.taken).length;
  text(ctx, `🌱 ${p.seedsPlanted} planted   🌸 ${bloomed} blooming   🪙 ${p.coins}`,
    34, G.H - 32, 16, '#ffe9a3', 'left');
  // Bottom-right: speed + drift charge
  panel(ctx, G.W - 318, G.H - 142, 300, 124);
  const kmh = Math.round(Math.abs(p.fwdSpeed || 0) * 0.36);
  text(ctx, p.drifting ? 'DRIFTING — planting seeds!' :
    p.boost > 0 ? 'BOOST!' : SURFACES[p.surface].name + ' surface',
    G.W - 298, G.H - 122, 15.5, p.drifting ? '#7bed9f' : '#cfe0ff', 'left');
  text(ctx, `${kmh}`, G.W - 118, G.H - 90, 48, p.boost > 0 ? '#ffd32a' : '#fff', 'right');
  text(ctx, 'km/h', G.W - 108, G.H - 76, 18, '#9fb4d8', 'left');
  const barX = G.W - 298, barY = G.H - 60, barW = 260;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, barX, barY, barW, 16, 8); ctx.fill();
  const fill = Math.min(1, p.driftCharge / 2.2);
  if (fill > 0) {
    ctx.fillStyle = tierColor(p.driftTier);
    roundRect(ctx, barX, barY, Math.max(16, barW * fill), 16, 8); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const f of [0.85 / 2.2, 1.9 / 2.2]) ctx.fillRect(barX + barW * f - 1, barY - 3, 2.5, 22);
  text(ctx, 'DRIFT CHARGE · blue → orange → purple', barX, barY + 29, 12.5, '#9fb4d8', 'left');
  // Countdown / GO
  if (G.screen === 'countdown') {
    const n = Math.ceil(G.countdown);
    ctx.font = `900 120px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(18,22,38,0.65)';
    ctx.fillText(n > 0 ? String(n) : 'GO!', G.W / 2 + 4, 176);
    ctx.fillStyle = n > 0 ? '#ffffff' : '#2ed573';
    ctx.fillText(n > 0 ? String(n) : 'GO!', G.W / 2, 172);
    panel(ctx, G.W / 2 - 330, 458, 660, 44, 'rgba(18,22,38,0.78)');
    text(ctx, `${G.track.def.name} · ${LAPS} laps · ${COUNTS.racers} karts · drift to plant seeds`,
      G.W / 2, 481, 20, '#fff', 'center');
  } else if (G.goFlash > 0) {
    text(ctx, 'GO!', G.W / 2, 172, 120, '#2ed573', 'center');
  }
  if (G.finalLapFlash > 0) {
    text(ctx, 'FINAL LAP!', G.W / 2, 170, 44, '#ffd32a', 'center');
  }
  if (G.touchMode && G.screen === 'race') drawTouchButtons(ctx, G);
}

function drawTouchButtons(ctx, G) {
  const btn = (x, y, label, key) => {
    ctx.fillStyle = G.touch[key] ? 'rgba(255,211,42,0.55)' : 'rgba(18,22,38,0.5)';
    ctx.beginPath(); ctx.arc(x, y, 42, 0, 7); ctx.fill();
    text(ctx, label, x, y, 22, '#fff', 'center');
    G.touchZones.push({ x, y, r: 46, key });
  };
  G.touchZones = [];
  btn(80, G.H - 230, '◀', 'left');
  btn(190, G.H - 230, '▶', 'right');
  btn(G.W - 80, G.H - 230, '▲', 'gas');
  btn(G.W - 190, G.H - 230, '▼', 'brake');
  btn(G.W - 80, G.H - 340, '💨', 'drift');
  btn(80, G.H - 340, '🎁', 'item');
}

export function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(10,13,26,0.62)';
  ctx.fillRect(0, 0, G.W, G.H);
  panel(ctx, G.W / 2 - 220, 190, 440, 330);
  text(ctx, 'PAUSED', G.W / 2, 240, 40, '#fff', 'center');
  text(ctx, `${G.track.def.name} · Lap ${Math.min(G.player.lap, LAPS)}/${LAPS} · ${ordinal(G.player.position)} of ${COUNTS.racers}`,
    G.W / 2, 282, 17, '#9fb4d8', 'center');
  button(G, ctx, G.W / 2 - 150, 312, 300, 52, '▶  RESUME', 'resume');
  button(G, ctx, G.W / 2 - 150, 376, 300, 52, '↻  RESTART RACE', 'restart', { color: '#4a6fa5' });
  button(G, ctx, G.W / 2 - 150, 440, 300, 52, '⌂  QUIT TO TITLE', 'title', { color: '#57606f' });
}

// ---------------------------------------------------------------- results
export function drawResults(ctx, G) {
  ctx.fillStyle = 'rgba(16,20,36,0.88)';
  ctx.fillRect(0, 0, G.W, G.H);
  const p = G.player;
  const title = G.mode === 'cup' && G.cupRound >= CUP_ROUNDS.length - 1
    ? 'GRAND CUP FINAL' : 'RACE RESULTS';
  text(ctx, title, G.W / 2, 46, 40, '#fff', 'center');
  text(ctx, `${G.track.def.name}${G.track.reverse ? ' (Reverse)' : ''} · you finished ${ordinal(p.position)} · ${fmtTime(G.raceTime)} · 🌱 ${p.seedsPlanted} seeds · 🌸 ${p.bloomsTaken} blooms taken`,
    G.W / 2, 84, 17.5, '#cfe0ff', 'center');
  // Podium top 3
  const podium = [G.ranked[1], G.ranked[0], G.ranked[2]];
  const heights = [86, 128, 62];
  podium.forEach((kart, i) => {
    if (!kart) return;
    const x = G.W / 2 - 240 + i * 170, baseY = 320, h = heights[i];
    ctx.fillStyle = ['#c0c8d8', '#ffd32a', '#e09a5c'][i];
    roundRect(ctx, x, baseY - h, 150, h, 8);
    ctx.fill();
    text(ctx, String(kart.position), x + 75, baseY - h / 2, 44, '#20242e', 'center');
    drawMiniKart(ctx, x + 75, baseY - h - 36, kart.racer, 1.15);
    text(ctx, kart.isPlayer ? 'YOU' : kart.racer.name, x + 75, baseY + 24, 19, '#fff', 'center');
  });
  if (G.medalEarned) {
    text(ctx, `🏅 ${G.medalEarned} medal on this layout! (${COUNTS.medals} to collect)`,
      G.W / 2, 372, 20, '#ffd32a', 'center');
  }
  // Full standings, two columns of 8
  G.ranked.forEach((kart, i) => {
    const col = Math.floor(i / 8), row = i % 8;
    const x = 190 + col * 500, y = 412 + row * 30;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,211,42,0.20)';
      roundRect(ctx, x - 14, y - 14, 440, 28, 7);
      ctx.fill();
    }
    ctx.fillStyle = kart.racer.color;
    ctx.beginPath(); ctx.arc(x + 8, y, 8, 0, 7); ctx.fill();
    text(ctx, `${kart.position}. ${kart.isPlayer ? 'YOU' : kart.racer.name}`,
      x + 26, y, 17, kart.isPlayer ? '#ffd32a' : '#e8edf8', 'left');
    const pts = G.mode === 'cup' ? `+${POINTS[i]} pts · ${G.cupPoints[kart.racerIdx]} total` : `+${POINTS[i]} pts`;
    text(ctx, pts, x + 410, y, 15, '#9fb4d8', 'right');
  });
  if (G.mode === 'cup' && G.cupRound < CUP_ROUNDS.length - 1) {
    const next = CUP_ROUNDS[G.cupRound + 1];
    button(G, ctx, G.W / 2 - 230, 662, 460, 48,
      `▶  ROUND ${G.cupRound + 2}: ${TRACKS[next.track].name}${next.reverse ? ' (R)' : ''}`,
      'next-round');
  } else {
    button(G, ctx, G.W / 2 - 230, 662, 220, 48, '↻  RACE AGAIN', 'restart');
    button(G, ctx, G.W / 2 + 10, 662, 220, 48, '⌂  TITLE', 'title', { color: '#57606f' });
  }
}
