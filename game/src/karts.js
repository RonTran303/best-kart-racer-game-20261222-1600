// BLOOMKART GP - karts.js
// Kart physics and the drift-seed hook. A kart is a heading plus a velocity
// vector split into forward/lateral parts; grip eats the lateral part.
// Holding drift while steering loosens grip, turns the nose harder, and
// charges mini-turbo tiers (blue, orange, purple sparks). While drifting,
// the kart PLANTS A SEED in the track every half second. On the next lap
// each seed blooms into a boost flower that whoever reaches first triggers.
// Releasing the drift fires the charged boost.

import { SURFACES, WEATHERS, LAPS } from './data.js';
import { nearest, surfaceAt, pointAt } from './track.js';

export const BASE_MAX_SPEED = 545;

export function makeKart(racer, racerIdx, isPlayer) {
  return {
    racer, racerIdx, isPlayer,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0, fwdSpeed: 0,
    s: 0, sIdx: 0, lateral: 0, dist: 0, surface: 0,
    lap: 1, progress: 0, position: racerIdx + 1,
    finished: false, finishTime: 0,
    drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0, seedTimer: 0,
    boost: 0, spin: 0, shrink: 0, shield: 0, star: 0, ink: 0, mirror: 0,
    hop: 0, item: null, itemCharges: 0, coins: 0,
    seedsPlanted: 0, bloomsTaken: 0, wrongWay: false,
    aiOffset: 0, aiSkill: 0.92 + ((racerIdx * 37) % 10) / 62,
    itemTimer: 2 + (racerIdx % 5),
  };
}

export function placeOnGrid(kart, track, slot) {
  // Two columns behind the start line, pole at the front.
  const row = Math.floor(slot / 2), col = slot % 2;
  const s = track.length - 70 - row * 86;
  const p = pointAt(track, s);
  const off = col === 0 ? -42 : 42;
  kart.x = p.x + p.nx * off;
  kart.y = p.y + p.ny * off;
  kart.angle = Math.atan2(p.ty, p.tx);
  kart.vx = 0; kart.vy = 0;
  kart.s = ((s % track.length) + track.length) % track.length;
  kart.sIdx = p.idx;
  kart.lap = 1;
  kart.progress = -70 - row * 86;
  kart.finished = false;
}

const TIER_COLORS = ['#54c8ff', '#ff9f43', '#c56cf0'];
export function tierColor(tier) { return TIER_COLORS[Math.min(2, tier)]; }

// input: {steer -1..1, throttle 0/1, brake 0/1, drift bool}
// fx: {spark(x,y,color), seed(kart), tierUp(kart,tier), boost(kart)}
export function updateKart(G, kart, input, dt) {
  const track = G.track;
  const near = nearest(track, kart.x, kart.y, kart.sIdx);
  kart.sIdx = near.idx;
  kart.lateral = near.lateral;
  kart.dist = near.dist;
  kart.surface = surfaceAt(track, near, kart.x, kart.y);
  const surf = SURFACES[kart.surface];
  const weather = WEATHERS[track.def.weather];

  // Progress: unwrap centreline arc length, clamped so shortcuts and
  // nearest-sample hops cannot teleport a kart up the order.
  let ds = near.s - kart.s;
  if (ds > track.length / 2) ds -= track.length;
  if (ds < -track.length / 2) ds += track.length;
  ds = Math.max(-34, Math.min(34, ds));
  kart.s = near.s;
  if (G.screen === 'race' && !kart.finished) {
    kart.progress += ds;
    const lapNow = Math.floor(kart.progress / track.length) + 1;
    if (lapNow > kart.lap) {
      kart.lap = lapNow;
      if (kart.isPlayer) G.onPlayerLap(kart.lap);
      if (kart.lap > LAPS) {
        kart.finished = true;
        kart.finishTime = G.raceTime;
        if (kart.isPlayer) G.onPlayerFinish();
      }
    } else if (lapNow >= 1) kart.lap = Math.max(1, lapNow);
  }

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;
  const speed = Math.hypot(kart.vx, kart.vy);

  kart.boost = Math.max(0, kart.boost - dt);
  kart.spin = Math.max(0, kart.spin - dt);
  kart.shrink = Math.max(0, kart.shrink - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.star = Math.max(0, kart.star - dt);
  kart.ink = Math.max(0, kart.ink - dt);
  kart.mirror = Math.max(0, kart.mirror - dt);
  kart.hop = Math.max(0, kart.hop - dt);

  const locked = G.screen !== 'race' || kart.spin > 0;
  let steer = locked ? 0 : input.steer;
  if (kart.mirror > 0 && !kart.isPlayer) steer = -steer;
  if (kart.mirror > 0 && kart.isPlayer) steer = -steer;

  // --- Drift state -------------------------------------------------------
  const wantDrift = !locked && input.drift && Math.abs(steer) > 0.1 && fwd > 210;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(steer);
    kart.driftCharge = 0;
    kart.driftTier = 0;
    kart.seedTimer = 0.12; // first seed drops almost at once
  }
  if (kart.drifting) {
    if (!input.drift || fwd < 120 || kart.spin > 0) {
      // Release: fire the mini-turbo the charge bought.
      if (kart.driftTier > 0 && kart.spin <= 0) {
        kart.boost = Math.max(kart.boost, 0.55 + kart.driftTier * 0.5);
        G.fx.boost(kart);
      }
      kart.drifting = false;
      kart.driftCharge = 0;
      kart.driftTier = 0;
    } else {
      kart.driftCharge += dt * (0.75 + Math.abs(steer) * 0.45);
      const tier = kart.driftCharge > 1.9 ? 2 : kart.driftCharge > 0.85 ? 1 : 0;
      if (tier > kart.driftTier) {
        kart.driftTier = tier;
        if (kart.isPlayer) G.fx.tierUp(kart, tier);
      }
      // THE HOOK: drifting plants seeds in the track.
      kart.seedTimer -= dt;
      if (kart.seedTimer <= 0) {
        kart.seedTimer = 0.5;
        G.plantSeed(kart);
      }
      if (G.fx.spark && Math.random() < 0.85) {
        G.fx.spark(kart.x - fx * 20, kart.y - fy * 20, tierColor(kart.driftTier));
      }
    }
  }

  // --- Steering ----------------------------------------------------------
  const gripBase = surf.grip * weather.grip;
  const steerAuthority = Math.min(1, Math.abs(fwd) / 190) * (fwd < 0 ? -1 : 1);
  let turnRate = 2.05 * kart.racer.handling * (0.55 + 0.45 * gripBase);
  if (kart.drifting) {
    // Nose points into the drift; counter-steer only softens it.
    const driftSteer = kart.driftDir * (0.72 + 0.38 * Math.max(0, steer * kart.driftDir));
    kart.angle += driftSteer * turnRate * 1.18 * steerAuthority * dt;
  } else {
    kart.angle += steer * turnRate * steerAuthority * dt;
  }
  if (kart.spin > 0) kart.angle += 11 * dt; // exactly one full spin-out

  // --- Drive forces --------------------------------------------------------
  let maxSpeed = BASE_MAX_SPEED * kart.racer.speed * surf.speed;
  if (!kart.isPlayer) maxSpeed *= kart.aiSkill * (G.rubberBand ? G.rubberBand(kart) : 1);
  if (kart.shrink > 0) maxSpeed *= 0.62;
  if (kart.ink > 0) maxSpeed *= 0.78;
  if (kart.boost > 0) maxSpeed *= 1.42;
  if (kart.star > 0) maxSpeed *= 1.3;

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  fwd = kart.vx * nfx + kart.vy * nfy;
  lat = -kart.vx * nfy + kart.vy * nfx;

  if (!locked && input.throttle) {
    const accel = kart.boost > 0 || kart.star > 0 ? 640 : 430;
    fwd += accel * dt * Math.max(0, 1 - fwd / (maxSpeed * 1.25));
  }
  if (!locked && input.brake) {
    fwd -= (fwd > 30 ? 620 : 240) * dt; // brake, then gentle reverse
    if (fwd < -150) fwd = -150;
  }
  // Drag toward the surface/weather speed cap; off-road caps bite hard.
  const dragK = fwd > maxSpeed ? 2.6 : 0.32;
  fwd -= fwd * dragK * dt * (input.throttle ? 0.35 : 1);
  if (kart.spin > 0) fwd -= fwd * 3.2 * dt;

  // Grip: lateral velocity bleeds off; drifting keeps the slide alive.
  const grip = (kart.drifting ? 1.7 : 8.5) * gripBase * (kart.hop > 0 ? 0.4 : 1);
  lat -= lat * Math.min(1, grip * dt);

  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.fwdSpeed = fwd;
  kart.speed = Math.hypot(kart.vx, kart.vy);
  // Chevron boost pads on the racing line give a short, honest shove.
  if (G.screen === 'race' && track.boostPads) {
    for (const pad of track.boostPads) {
      const dx = kart.x - pad.x, dy = kart.y - pad.y;
      if (dx * dx + dy * dy < 52 * 52) {
        kart.boost = Math.max(kart.boost, 0.85);
        break;
      }
    }
  }
  kart.wrongWay = fwd > 60 && (nfx * near.tx + nfy * near.ty) < -0.35;
  if ((kart.boost > 0 || kart.star > 0) && G.fx.flame && Math.random() < 0.7) {
    G.fx.flame(kart.x - nfx * 24, kart.y - nfy * 24,
      kart.star > 0 ? '#f9ca24' : '#ff9f43');
  }
  return near;
}

// Soft kart-kart collision: push apart, trade a little speed. A star kart
// spins whoever it touches (once - spin timer gates re-hits).
export function collideKarts(G) {
  const ks = G.karts;
  for (let i = 0; i < ks.length; i++) {
    for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 40;
      if (!(d2 < min * min) || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (min - d) / 2;
      const ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      if (a.star > 0 && b.spin <= 0 && b.shield <= 0) G.hitKart(b, a);
      else if (b.star > 0 && a.spin <= 0 && a.shield <= 0) G.hitKart(a, b);
      else if (a.isPlayer || b.isPlayer) G.fx.thud();
    }
  }
}

export function rankKarts(G) {
  const sorted = [...G.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}
