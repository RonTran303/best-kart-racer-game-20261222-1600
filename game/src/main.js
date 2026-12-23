// BLOOMKART GP - main.js
// Game orchestration: screens (title / atlas / help / countdown / race /
// pause / results), input (keyboard, mouse, touch), the race loop, seeds
// blooming into boost flowers, cup progression, medals, particles, and the
// deterministic ?shot= scenes used for screenshots. Physics lives in
// karts.js, rivals in ai.js, items in items.js, drawing in render.js/hud.js.

import {
  COUNTS, TRACKS, RACERS, CUP_ROUNDS, LAPS, POINTS, ITEMS,
} from './data.js';
import { buildTrack, pointAt } from './track.js';
import { makeKart, placeOnGrid, updateKart, collideKarts, rankKarts } from './karts.js';
import { aiInput, seedAiOffsets } from './ai.js';
import { makeItemBoxes, makeCoins, updateItemBoxes, useItem, updateHazards } from './items.js';
import { drawWorld } from './render.js';
import {
  drawTitle, drawAtlas, drawHelp, drawRaceHud, drawPause, drawResults,
} from './hud.js';
import { Sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const G = {
  W: 1280, H: 720, time: 0, raceTime: 0,
  screen: 'title', prevScreen: 'title',
  mouse: { x: -99, y: -99 }, buttons: [], touchZones: [], touch: {}, touchMode: false,
  keys: {}, playerRacer: 0, atlasReverse: false,
  mode: 'single', cupRound: 0, cupPoints: new Array(RACERS.length).fill(0),
  track: null, karts: [], player: null, ranked: [],
  boxes: [], coins: [], seeds: [], traps: [], projectiles: [], particles: [],
  cam: null, countdown: 0, goFlash: 0, finalLapFlash: 0,
  toastText: '', toastUntil: 0, bestLap: 0, lapStart: 0, medalEarned: null,
  shotMode, sfx: new Sfx(), lastCorner: -1, finishDelay: 0,
  decoTrack: buildTrack(23, false),
};
window.__bloom = { counts: COUNTS, screen: 'title' };

G.toast = (msg) => { G.toastText = msg; G.toastUntil = G.time + 2.6; };
G.fx = {
  spark: (x, y, color) => spawnParticle(x, y, color, 3.4, 0.4),
  flame: (x, y, color) => spawnParticle(x, y, color, 6, 0.32),
  boost: (kart) => { if (kart.isPlayer) G.sfx.boost(); },
  tierUp: (kart, tier) => G.sfx.tier(tier),
  pickup: (kart) => {
    G.sfx.pickup();
    G.toast(`🎁 ${kart.item.name} — ${kart.item.blurb}`);
  },
  itemUsed: () => G.sfx.click(),
  coin: () => G.sfx.tone(1320, 0.09, 'sine', 0.07),
  thud: () => G.sfx.thud(),
  zap: () => G.sfx.zap(),
};
function spawnParticle(x, y, color, size, life) {
  if (G.particles.length > 700) return;
  G.particles.push({
    x, y, color, size, life, maxLife: life,
    vx: (Math.random() - 0.5) * 130, vy: (Math.random() - 0.5) * 130,
  });
}

G.plantSeed = (kart) => {
  if (G.seeds.length > 420) return;
  kart.seedsPlanted++;
  G.seeds.push({
    x: kart.x, y: kart.y, owner: kart,
    bloomLap: kart.lap + 1, bloomed: false, taken: false,
  });
};

G.hitKart = (kart, by) => {
  if (kart.spin > 0 || kart.star > 0) return; // spin exactly once
  if (kart.shield > 0) {
    kart.shield = 0;
    if (kart.isPlayer) G.toast('🫧 Bubble Shield ate the hit!');
    return;
  }
  kart.spin = 0.92;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.driftTier = 0;
  if (kart.isPlayer) { G.sfx.spin(); G.toast('💫 Spun out!'); }
  else if (by && by.isPlayer) G.toast(`💫 ${kart.racer.name} spun out!`);
};

G.rubberBand = (kart) => {
  const diff = (G.player.progress - kart.progress) / G.track.length;
  return Math.max(0.93, Math.min(1.07, 1 + diff * 0.55));
};
G.useItem = (kart) => useItem(G, kart);

G.onPlayerLap = (lap) => {
  const lapTime = G.raceTime - G.lapStart;
  G.lapStart = G.raceTime;
  if (lap > 1 && lapTime > 5 && (!G.bestLap || lapTime < G.bestLap)) G.bestLap = lapTime;
  if (lap === LAPS) {
    G.finalLapFlash = 2.4;
    G.sfx.fanfare();
  } else if (lap <= LAPS) {
    G.toast(`Lap ${lap}/${LAPS} — your seeds are blooming! 🌸`);
    G.sfx.bloom();
  }
};
G.onPlayerFinish = () => { G.finishDelay = 1.6; };

// ------------------------------------------------------------------ races
function startRace(trackIdx, reverse, mode) {
  G.mode = mode;
  G.track = buildTrack(trackIdx, reverse);
  G.karts = RACERS.map((racer, i) => makeKart(racer, i, i === G.playerRacer));
  G.player = G.karts[G.playerRacer];
  // Grid order: player starts mid-pack in single/cup round 1, then by
  // cup points (leader on pole) in later cup rounds.
  const order = G.karts.map((k) => k.racerIdx);
  if (mode === 'cup' && G.cupRound > 0) {
    order.sort((a, b) => G.cupPoints[b] - G.cupPoints[a]);
  } else {
    order.sort((a, b) => (a === G.playerRacer ? 7.5 : a) - (b === G.playerRacer ? 7.5 : b));
  }
  order.forEach((racerIdx, slot) => placeOnGrid(G.karts[racerIdx], G.track, slot));
  seedAiOffsets(G);
  G.boxes = makeItemBoxes(G.track);
  G.coins = makeCoins(G.track);
  G.seeds = []; G.traps = []; G.projectiles = []; G.particles = [];
  G.raceTime = 0; G.bestLap = 0; G.lapStart = 0;
  G.medalEarned = null; G.finishDelay = 0; G.lastCorner = -1;
  G.cam = null;
  G.ranked = rankKarts(G);
  G.screen = 'countdown';
  G.countdown = 3.2;
  G.countBeep = 4;
  G.toast('');
}

function finishRace() {
  G.ranked = rankKarts(G);
  if (G.mode === 'cup') {
    G.ranked.forEach((kart, i) => { G.cupPoints[kart.racerIdx] += POINTS[i]; });
  }
  // Medal: podium finish earns gold/silver/bronze on this layout.
  const pos = G.player.position;
  G.medalEarned = pos === 1 ? 'Gold' : pos === 2 ? 'Silver' : pos === 3 ? 'Bronze' : null;
  try {
    const key = 'bloomkart-medals';
    const owned = JSON.parse(localStorage.getItem(key) || '{}');
    if (G.medalEarned) {
      owned[`${G.track.idx}-${G.track.reverse ? 'r' : 'f'}`] = G.medalEarned;
      localStorage.setItem(key, JSON.stringify(owned));
    }
  } catch (e) { /* storage may be unavailable; medals still shown */ }
  G.screen = 'results';
  G.sfx.fanfare();
  G.sfx.setEngine(0, false);
}

function updateRace(dt) {
  G.raceTime += dt;
  const p = G.player;
  const input = playerInput();
  updateKart(G, p, input, dt);
  for (const kart of G.karts) {
    if (kart.isPlayer) continue;
    updateKart(G, kart, kart.finished ? aiInput(G, kart, dt) : aiInput(G, kart, dt), dt);
  }
  collideKarts(G);
  updateItemBoxes(G, dt);
  updateHazards(G, dt);
  updateSeeds(dt);
  G.ranked = rankKarts(G);
  checkCornerToast();
  G.goFlash = Math.max(0, G.goFlash - dt);
  G.finalLapFlash = Math.max(0, G.finalLapFlash - dt);
  G.sfx.setEngine(Math.min(1, Math.abs(p.fwdSpeed || 0) / 700), true);
  if (G.finishDelay > 0) {
    G.finishDelay -= dt;
    if (G.finishDelay <= 0) finishRace();
  }
}

function updateSeeds(dt) {
  const maxLap = Math.max(...G.karts.map((k) => Math.min(k.lap, LAPS + 1)));
  for (const seed of G.seeds) {
    if (seed.taken) continue;
    if (!seed.bloomed && maxLap >= seed.bloomLap) {
      seed.bloomed = true;
      if (Math.hypot(seed.x - G.player.x, seed.y - G.player.y) < 700) G.sfx.bloom();
    }
    if (!seed.bloomed) continue;
    for (const kart of G.karts) {
      if (kart.finished) continue;
      if (Math.hypot(kart.x - seed.x, kart.y - seed.y) < 38) {
        seed.taken = true;
        kart.bloomsTaken++;
        kart.boost = Math.max(kart.boost, 1.25);
        for (let i = 0; i < 14; i++) {
          spawnParticle(seed.x, seed.y, i % 2 ? '#ff8fb5' : '#ffd32a', 4.5, 0.55);
        }
        if (kart.isPlayer) {
          G.sfx.bloom();
          G.toast(seed.owner === kart
            ? '🌸 Your bloom! Boost!' : `🌸 Stole ${seed.owner.racer.name}'s bloom!`);
        } else if (seed.owner.isPlayer) {
          G.toast(`🌸 ${kart.racer.name} stole your bloom!`);
        }
        break;
      }
    }
  }
  G.seeds = G.seeds.filter((s) => !s.taken);
}

function checkCornerToast() {
  const p = G.player;
  G.track.corners.forEach((corner, i) => {
    let d = corner.s - p.s;
    if (d < -G.track.length / 2) d += G.track.length;
    if (d > G.track.length / 2) d -= G.track.length;
    if (Math.abs(d) < 90 && G.lastCorner !== i && G.raceTime > 4) {
      G.lastCorner = i;
      if (!G.toastText || G.time > G.toastUntil) {
        G.toast(`📍 ${corner.name} · ${G.track.def.name}`);
      }
    }
  });
}

function playerInput() {
  const k = G.keys, t = G.touch;
  const left = k.ArrowLeft || k.KeyA || t.left;
  const right = k.ArrowRight || k.KeyD || t.right;
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: (k.ArrowUp || k.KeyW || t.gas) ? 1 : 0,
    brake: (k.ArrowDown || k.KeyS || t.brake) ? 1 : 0,
    drift: !!(k.ShiftLeft || k.ShiftRight || k.Space || t.drift),
  };
}

// ------------------------------------------------------------------ input
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  G.sfx.ensure();
  if (e.repeat) { G.keys[e.code] = true; return; }
  G.keys[e.code] = true;
  if (e.code === 'KeyM') {
    const muted = G.sfx.toggleMute();
    G.toast(muted ? '🔇 Muted' : '🔊 Sound on');
  }
  if ((e.code === 'KeyP' || e.code === 'Escape')) {
    if (G.screen === 'race' || G.screen === 'countdown') {
      G.prevScreen = G.screen;
      G.screen = 'pause';
      G.sfx.setEngine(0, false);
    } else if (G.screen === 'pause') {
      G.screen = G.prevScreen;
    } else if (G.screen === 'atlas' || G.screen === 'help') {
      G.screen = 'title';
    }
  }
  if ((e.code === 'KeyE' || e.code === 'KeyX' || e.code === 'ControlLeft') &&
      G.screen === 'race') {
    useItem(G, G.player);
  }
  if (e.code === 'KeyR' && G.screen === 'race') resetPlayer();
  if (e.code === 'Enter' && G.screen === 'title') doAction('single');
});
addEventListener('keyup', (e) => { G.keys[e.code] = false; });

function resetPlayer() {
  const p = G.player;
  const pt = pointAt(G.track, p.s);
  p.x = pt.x; p.y = pt.y;
  p.angle = Math.atan2(pt.ty, pt.tx);
  p.vx = 0; p.vy = 0;
  p.drifting = false; p.driftCharge = 0; p.driftTier = 0;
  G.toast('↻ Back on track');
}

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * G.W,
    y: (e.clientY - rect.top) / rect.height * G.H,
  };
}
canvas.addEventListener('pointermove', (e) => { G.mouse = canvasPos(e); });
canvas.addEventListener('pointerdown', (e) => {
  G.sfx.ensure();
  const pos = canvasPos(e);
  G.mouse = pos;
  if (e.pointerType === 'touch') G.touchMode = true;
  for (const zone of G.touchZones) {
    if (Math.hypot(pos.x - zone.x, pos.y - zone.y) < zone.r) {
      G.touch[zone.key] = true;
      if (zone.key === 'item' && G.screen === 'race') useItem(G, G.player);
      return;
    }
  }
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      G.sfx.click();
      doAction(b.action);
      return;
    }
  }
});
addEventListener('pointerup', () => { G.touch = {}; });
canvas.addEventListener('pointercancel', () => { G.touch = {}; });

function doAction(action) {
  if (action === 'title') { G.screen = 'title'; G.sfx.setEngine(0, false); }
  else if (action === 'atlas') G.screen = 'atlas';
  else if (action === 'help') G.screen = 'help';
  else if (action === 'atlas-reverse') G.atlasReverse = !G.atlasReverse;
  else if (action === 'racer-prev') {
    G.playerRacer = (G.playerRacer + RACERS.length - 1) % RACERS.length;
  } else if (action === 'racer-next') {
    G.playerRacer = (G.playerRacer + 1) % RACERS.length;
  } else if (action === 'cup') {
    G.cupRound = 0;
    G.cupPoints = new Array(RACERS.length).fill(0);
    const r = CUP_ROUNDS[0];
    startRace(r.track, r.reverse, 'cup');
  } else if (action === 'single') {
    startRace(0, false, 'single');
  } else if (action.startsWith('atlas-race:')) {
    startRace(Number(action.split(':')[1]), G.atlasReverse, 'single');
  } else if (action === 'resume') {
    G.screen = G.prevScreen;
  } else if (action === 'restart') {
    if (G.mode === 'cup') {
      const r = CUP_ROUNDS[G.cupRound];
      startRace(r.track, r.reverse, 'cup');
    } else {
      startRace(G.track.idx, G.track.reverse, 'single');
    }
  } else if (action === 'next-round') {
    G.cupRound++;
    const r = CUP_ROUNDS[G.cupRound];
    startRace(r.track, r.reverse, 'cup');
  }
}

// ------------------------------------------------------- screenshot scenes
function setupShot(name) {
  if (name === 'title') { G.screen = 'title'; return; }
  if (name === 'atlas') { G.screen = 'atlas'; return; }
  if (name === 'grid') {
    startRace(0, false, 'cup');
    G.screen = 'countdown';
    G.countdown = 2.4;
    // Camera frames the grid: centre on the player, zoom out a touch.
    G.cam = { x: G.player.x + 170, y: G.player.y - 30, zoom: 0.76 };
    G.toast('');
    return;
  }
  if (name === 'race') {
    startRace(0, false, 'cup');
    G.screen = 'race';
    G.raceTime = 74.32;
    G.bestLap = 36.18;
    G.lapStart = 38;
    // Mid-race, lap 2: the field is strung along a bend, the player is
    // drifting with purple sparks through blooms planted last lap.
    const L = G.track.length;
    const baseS = L * 0.398;
    const slots = [
      // [racerIdx, sOffset, lateral, speed] - five ahead, ten behind
      [0, 0, -18, 505], [1, 190, 30, 498], [2, 380, -34, 500],
      [3, 570, 22, 496], [4, 760, -10, 494], [5, 950, 36, 492],
      [6, -185, 40, 490], [7, -370, -42, 488], [8, -555, 14, 486],
      [9, -740, -26, 484], [10, -925, 44, 482], [11, -1110, -14, 480],
      [12, -1295, 30, 478], [13, -1480, -38, 476], [14, -1665, 18, 474],
      [15, -1850, -30, 472],
    ];
    for (const [idx, off, lat, speed] of slots) {
      const kart = G.karts[idx];
      const pt = pointAt(G.track, baseS + off);
      kart.x = pt.x + pt.nx * lat;
      kart.y = pt.y + pt.ny * lat;
      kart.angle = Math.atan2(pt.ty, pt.tx) + (idx === 0 ? 0.42 : 0.05);
      kart.vx = pt.tx * speed;
      kart.vy = pt.ty * speed;
      kart.s = ((baseS + off) % L + L) % L;
      kart.sIdx = pt.idx;
      kart.lap = 2;
      kart.progress = L + baseS + off;
      kart.fwdSpeed = speed;
      kart.speed = speed;
    }
    const p = G.player;
    p.drifting = true;
    p.driftDir = 1;
    p.driftCharge = 2.05;
    p.driftTier = 2;
    // Rivals mid-drift at the lower tiers, one shielded, so all three
    // spark colours and the bubble read in a single frame.
    G.karts[1].drifting = true;
    G.karts[1].driftTier = 1;
    G.karts[6].drifting = true;
    G.karts[6].driftTier = 0;
    G.karts[3].shield = 4;
    p.seedsPlanted = 17;
    p.bloomsTaken = 3;
    p.coins = 9;
    p.item = { id: 'lantern', name: 'Homing Lantern', icon: '🏮', blurb: '' };
    p.itemCharges = 1;
    // Blooms ahead on the racing line + fresh seeds behind the player.
    for (let i = 0; i < 7; i++) {
      const pt = pointAt(G.track, baseS + 130 + i * 150);
      const off = Math.sin(i * 1.3) * 34;
      G.seeds.push({
        x: pt.x + pt.nx * off, y: pt.y + pt.ny * off,
        owner: p, bloomLap: 2, bloomed: true, taken: false,
      });
    }
    for (let i = 1; i <= 5; i++) {
      const pt = pointAt(G.track, baseS - i * 95);
      G.seeds.push({
        x: pt.x + pt.nx * -14, y: pt.y + pt.ny * -14,
        owner: p, bloomLap: 3, bloomed: false, taken: false,
      });
    }
    // Purple drift sparks streaming off the player's rear wheels.
    for (let i = 0; i < 90; i++) {
      const back = i * 4.6;
      const pt = pointAt(G.track, baseS - back);
      G.particles.push({
        x: pt.x + pt.nx * -18 + (Math.random() - 0.5) * 34,
        y: pt.y + pt.ny * -18 + (Math.random() - 0.5) * 34,
        color: i % 3 ? '#c56cf0' : '#ff9ff3',
        size: 3 + Math.random() * 3.4, life: 0.5, maxLife: 0.5, vx: 0, vy: 0,
      });
    }
    // A peel trap and a rolling melon in play for depth.
    const trapPt = pointAt(G.track, baseS + 470);
    G.traps.push({ x: trapPt.x + trapPt.nx * 40, y: trapPt.y + trapPt.ny * 40, age: 3, owner: G.karts[2] });
    G.ranked = rankKarts(G);
    G.cam = { x: p.x + Math.cos(p.angle) * 120, y: p.y + Math.sin(p.angle) * 120, zoom: 0.94 };
    G.toast('🌸 Your lap-1 seeds bloomed — grab them before Mira does!');
    G.toastUntil = G.time + 999;
  }
}

// ------------------------------------------------------------------- loop
let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.033, (ts - lastTs) / 1000);
  lastTs = ts;
  if (!shotMode) G.time += dt;
  else G.time = 12.5; // frozen clock: deterministic screenshots
  G.buttons = [];
  if (G.screen !== 'race') G.touchZones = [];

  if (!shotMode) {
    if (G.screen === 'countdown') {
      G.countdown -= dt;
      const beepAt = Math.ceil(G.countdown);
      if (beepAt !== G.countBeep && beepAt >= 0) {
        G.countBeep = beepAt;
        G.sfx.beep(beepAt === 0);
      }
      if (G.countdown <= 0) {
        G.screen = 'race';
        G.goFlash = 0.9;
        G.lapStart = 0;
      }
      // Karts idle on the grid; particles still settle.
      updateParticles(dt);
    } else if (G.screen === 'race') {
      updateRace(dt);
      updateParticles(dt);
    }
  }

  ctx.clearRect(0, 0, G.W, G.H);
  if (G.screen === 'title') drawTitle(ctx, G);
  else if (G.screen === 'atlas') drawAtlas(ctx, G);
  else if (G.screen === 'help') drawHelp(ctx, G);
  else {
    drawWorld(ctx, G);
    if (G.screen === 'results') drawResults(ctx, G);
    else {
      drawRaceHud(ctx, G);
      if (G.screen === 'pause') drawPause(ctx, G);
    }
  }
  publishState();
  requestAnimationFrame(frame);
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
}

function publishState() {
  const p = G.player;
  window.__bloom = {
    counts: COUNTS,
    screen: G.screen,
    mode: G.mode,
    track: G.track ? G.track.def.name : null,
    player: p ? {
      x: Math.round(p.x), y: Math.round(p.y),
      speed: Math.round(p.speed || 0), lap: p.lap, position: p.position,
      item: p.item ? p.item.id : null,
      seedsPlanted: p.seedsPlanted, bloomsTaken: p.bloomsTaken,
      drifting: p.drifting, driftTier: p.driftTier, coins: p.coins,
    } : null,
    seeds: G.seeds.filter((s) => !s.bloomed).length,
    blooms: G.seeds.filter((s) => s.bloomed && !s.taken).length,
    raceTime: G.raceTime,
    // Subtle hooks for automated play-testing.
    startRace: (i, rev) => startRace(i || 0, !!rev, 'single'),
    startCup: () => doAction('cup'),
    giveItem: (id) => {
      const item = ITEMS.find((i) => i.id === id);
      if (item && G.player) {
        G.player.item = item;
        G.player.itemCharges = id === 'triple' ? 3 : 1;
      }
      return !!item;
    },
    useItem: () => { if (G.player) useItem(G, G.player); },
    warpToLap: (lap) => {
      if (!G.player || !G.track) return;
      G.player.progress = (lap - 1) * G.track.length + 200;
      G.player.lap = Math.max(1, lap - 1); // next update crosses into `lap`
    },
  };
}

if (shotMode) setupShot(shotMode);
requestAnimationFrame(frame);
