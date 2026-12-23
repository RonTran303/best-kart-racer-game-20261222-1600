// BLOOMKART GP - track.js
// Circuit geometry. Each circuit is a closed polar spline: the radius is a
// sum of seeded harmonics of the angle, so every track has a distinct,
// non-self-intersecting silhouette (kidney, figure-eight-ish lobes, long
// straights) from one small seed. Samples carry tangent/normal/curvature;
// everything else (physics, AI, minimap, atlas cards) reads these samples.

import { TRACKS, cornerName } from './data.js';

export function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SAMPLES = 720;
export const HALF_W = 96; // road half-width in world units

export function buildTrack(trackIdx, reverse) {
  const def = TRACKS[trackIdx];
  const rand = rng(def.seed + (reverse ? 777 : 0));
  const base = 1250 + rand() * 420;
  const stretchX = 1 + rand() * 0.45;
  const stretchY = 0.78 + rand() * 0.3;
  const harm = [];
  const kinds = [2, 3, 3, 4, 5];
  for (let i = 0; i < 3; i++) {
    harm.push({
      k: kinds[Math.floor(rand() * kinds.length)],
      amp: 0.10 + rand() * 0.16,
      phase: rand() * Math.PI * 2,
    });
  }
  const rot = rand() * Math.PI * 2;
  let pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    const th = (i / SAMPLES) * Math.PI * 2;
    let r = base;
    for (const h of harm) r *= 1 + h.amp * Math.sin(h.k * th + h.phase);
    const x = Math.cos(th) * r * stretchX;
    const y = Math.sin(th) * r * stretchY;
    pts.push({
      x: x * Math.cos(rot) - y * Math.sin(rot),
      y: x * Math.sin(rot) + y * Math.cos(rot),
    });
  }
  if (reverse) pts = pts.reverse();
  // Tangents, normals, curvature, arc length.
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const p = pts[i], a = pts[(i - 1 + SAMPLES) % SAMPLES], b = pts[(i + 1) % SAMPLES];
    let tx = b.x - a.x, ty = b.y - a.y;
    const m = Math.hypot(tx, ty) || 1;
    tx /= m; ty /= m;
    p.tx = tx; p.ty = ty; p.nx = -ty; p.ny = tx;
    p.s = length;
    length += Math.hypot(b.x - p.x, b.y - p.y);
  }
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[(i - 4 + SAMPLES) % SAMPLES], b = pts[(i + 4) % SAMPLES];
    const cross = a.tx * b.ty - a.ty * b.tx;
    const dot = a.tx * b.tx + a.ty * b.ty;
    pts[i].curv = Math.atan2(cross, dot); // signed turn over the window
  }
  const track = {
    def, idx: trackIdx, reverse, pts, length, halfW: HALF_W,
    bounds: boundsOf(pts),
  };
  track.corners = pickCorners(track);
  track.itemRows = [0.16, 0.42, 0.68, 0.9].map((f) => f * length);
  track.shortcut = def.shortcut ? buildShortcut(track) : null;
  track.scenery = buildScenery(track);
  track.surfacePatches = buildPatches(track);
  // Six chevron boost pads on the racing line, spaced around the lap.
  track.boostPads = [0.07, 0.24, 0.41, 0.58, 0.75, 0.92].map((f) => {
    const p = pointAt(track, f * track.length);
    return { x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx) };
  });
  return track;
}

function boundsOf(pts) {
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

// Named corners sit on the sharpest bends: curvature peaks, spaced apart.
function pickCorners(track) {
  const peaks = [];
  for (let i = 0; i < SAMPLES; i += 2) {
    peaks.push({ i, c: Math.abs(track.pts[i].curv) });
  }
  peaks.sort((a, b) => b.c - a.c);
  const chosen = [];
  for (const pk of peaks) {
    if (chosen.length >= track.def.corners) break;
    if (chosen.every((c) => Math.min(Math.abs(c.i - pk.i), SAMPLES - Math.abs(c.i - pk.i)) > 46)) {
      chosen.push(pk);
    }
  }
  chosen.sort((a, b) => a.i - b.i);
  return chosen.map((pk, n) => ({
    s: track.pts[pk.i].s,
    name: cornerName(track.idx, n),
    x: track.pts[pk.i].x, y: track.pts[pk.i].y,
  }));
}

// A dirt chord cutting across one bend: shorter, but dirt grip/speed.
function buildShortcut(track) {
  const rand = rng(track.def.seed * 3 + 5);
  const f = 0.22 + rand() * 0.5;
  const a = pointAt(track, f * track.length);
  const b = pointAt(track, (f + 0.13) * track.length);
  return { ax: a.x, ay: a.y, bx: b.x, by: b.y, halfW: 62 };
}

// Stretches where the circuit's own surface (ice, boardwalk, cobble...)
// replaces plain asphalt, so surfaces are felt, not just listed.
function buildPatches(track) {
  if (track.def.surface === 0) return [];
  const rand = rng(track.def.seed * 7 + 11);
  const patches = [];
  let f = 0.08 + rand() * 0.1;
  while (f < 0.95) {
    const len = 0.10 + rand() * 0.14;
    patches.push({ from: f * track.length, to: Math.min(1, f + len) * track.length });
    f += len + 0.12 + rand() * 0.16;
  }
  return patches;
}

function buildScenery(track) {
  const rand = rng(track.def.seed * 13 + 29);
  const items = [];
  const { minX, minY, maxX, maxY } = track.bounds;
  const kindsByBiome = {
    meadow: ['tree', 'flower', 'tree', 'bush', 'tent', 'house', 'flag', 'rock'],
    forest: ['pine', 'pine', 'tree', 'bush', 'tent', 'flag', 'rock'],
    harbor: ['palm', 'water', 'tent', 'flag', 'lamp', 'house', 'rock'],
    snow: ['pine', 'snowman', 'rock', 'pine', 'tent', 'flag'],
    lava: ['rock', 'lava', 'rock', 'crystal', 'flag', 'tires'],
    desert: ['cactus', 'rock', 'dune', 'cactus', 'tent', 'flag'],
    city: ['lamp', 'building', 'tree', 'house', 'billboard', 'tires', 'lamp'],
    swamp: ['tree', 'water', 'reed', 'bush', 'flag', 'rock'],
    alpine: ['pine', 'rock', 'pine', 'crystal', 'tent', 'flag', 'grandstand'],
  };
  const kinds = kindsByBiome[track.def.biome] || ['tree', 'rock'];
  let tries = 0;
  while (items.length < 520 && tries < 9000) {
    tries++;
    const x = minX - 500 + rand() * (maxX - minX + 1000);
    const y = minY - 500 + rand() * (maxY - minY + 1000);
    let dMin = 1e9;
    for (let i = 0; i < SAMPLES; i += 6) {
      const p = track.pts[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < dMin) dMin = d;
    }
    dMin = Math.sqrt(dMin);
    if (dMin < HALF_W + 46) continue; // keep the road clear
    items.push({
      x, y, kind: kinds[Math.floor(rand() * kinds.length)],
      size: 16 + rand() * 30, hue: rand(),
    });
  }
  // Trackside dressing hugging the ribbon so every camera frame reads as a
  // race venue: tyre stacks and flags close in, tents / grandstands /
  // billboards a little further out, alternating sides around the lap.
  const propCycle = ['tires', 'flag', 'grandstand', 'tires', 'tent',
    'flag', 'billboard', 'tires', 'house', 'flag'];
  const step = 340;
  for (let s = 260, n = 0; s < track.length - 120; s += step, n++) {
    const p = pointAt(track, s);
    const side = n % 2 ? 1 : -1;
    const kind = propCycle[n % propCycle.length];
    const far = kind === 'grandstand' || kind === 'house' || kind === 'billboard';
    const off = side * (HALF_W + (far ? 118 : 58) + rand() * 26);
    const x = p.x + p.nx * off, y = p.y + p.ny * off;
    // Skip if another leg of the circuit passes through the prop.
    let dMin = 1e9;
    for (let i = 0; i < SAMPLES; i += 6) {
      const q = track.pts[i];
      const d = (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y);
      if (d < dMin) dMin = d;
    }
    if (Math.sqrt(dMin) < HALF_W + 34) continue;
    items.push({
      x, y, kind, hue: rand(),
      size: kind === 'grandstand' ? 54 : kind === 'billboard' ? 40
        : kind === 'house' ? 38 : kind === 'tent' ? 34 : 24 + rand() * 10,
      angle: Math.atan2(p.ty, p.tx),
    });
  }
  return items;
}

export function pointAt(track, s) {
  const L = track.length;
  s = ((s % L) + L) % L;
  // Binary search the sample whose arc length brackets s.
  let lo = 0, hi = SAMPLES - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.pts[mid].s <= s) lo = mid; else hi = mid - 1;
  }
  const a = track.pts[lo], b = track.pts[(lo + 1) % SAMPLES];
  const segLen = ((b.s - a.s) + L) % L || 1;
  const t = Math.min(1, (s - a.s) / segLen);
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, curv: a.curv, idx: lo,
  };
}

// Nearest centreline sample to (x,y), searching around a hint index first
// (karts move continuously) and falling back to a coarse full scan.
export function nearest(track, x, y, hintIdx) {
  let best = -1, bestD = Infinity;
  const test = (i) => {
    const p = track.pts[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  };
  if (hintIdx != null && hintIdx >= 0) {
    for (let k = -26; k <= 26; k++) test((hintIdx + k + SAMPLES) % SAMPLES);
    if (bestD < (HALF_W * 3.2) ** 2) return finish(track, best, x, y);
  }
  best = -1; bestD = Infinity;
  for (let i = 0; i < SAMPLES; i += 4) test(i);
  const coarse = best;
  for (let k = -5; k <= 5; k++) test((coarse + k + SAMPLES) % SAMPLES);
  return finish(track, best, x, y);
}

function finish(track, i, x, y) {
  const p = track.pts[i];
  const dx = x - p.x, dy = y - p.y;
  return {
    idx: i, s: p.s, dist: Math.hypot(dx, dy),
    lateral: dx * p.nx + dy * p.ny, // signed offset from centreline
    tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny, curv: p.curv,
  };
}

export function distToSegment(x, y, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(x - (ax + vx * t), y - (ay + vy * t));
}

// Which surface is under a kart right now? Shortcut dirt first, then
// off-road ground, then the circuit's surface patches, else asphalt.
export function surfaceAt(track, near, x, y) {
  if (track.shortcut) {
    const sc = track.shortcut;
    if (distToSegment(x, y, sc.ax, sc.ay, sc.bx, sc.by) < sc.halfW &&
        near.dist > track.halfW * 0.55) return 1; // dirt
  }
  if (near.dist > track.halfW) {
    // Off the ribbon: grass / sand / snow-drift by biome.
    if (track.def.biome === 'desert' || track.def.biome === 'harbor') return 3;
    if (track.def.biome === 'snow') return 2;
    if (track.def.biome === 'lava') return 8;
    if (track.def.biome === 'swamp') return 4;
    return 5;
  }
  for (const patch of track.surfacePatches) {
    if (near.s >= patch.from && near.s <= patch.to) return track.def.surface;
  }
  return 0;
}
