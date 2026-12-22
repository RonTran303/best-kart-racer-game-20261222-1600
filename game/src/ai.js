// BLOOMKART GP - ai.js
// The 15 rival drivers. Each aims at a point ahead on the racing line with a
// personal lateral offset (so the field spreads instead of forming a train),
// brakes for curvature it cannot hold, drifts through long bends - planting
// seeds of its own, so lap 2 blooms are contested - and uses items on a
// timer. Rubber-banding is mild and lives in main.js (G.rubberBand).

import { pointAt } from './track.js';

export function aiInput(G, kart, dt) {
  const track = G.track;
  const lookAhead = 130 + kart.speed * 0.42;
  // Racing line: swing toward the inside of the coming bend.
  const ahead = pointAt(track, kart.s + lookAhead + 160);
  const inside = Math.max(-1, Math.min(1, -ahead.curv * 2.4)) * track.halfW * 0.52;
  // Slow personal weave so offsets feel alive, plus item-row hunting.
  const weave = Math.sin(G.raceTime * 0.35 + kart.racerIdx * 1.7) * 26;
  let targetOff = kart.aiOffset + inside + weave;
  if (!kart.item) {
    // Drift toward the nearest item row's lane when one is coming up.
    for (const rowS of track.itemRows) {
      let d = rowS - kart.s;
      if (d < 0) d += track.length;
      if (d > 60 && d < 520) targetOff = kart.aiOffset * 0.4;
    }
  }
  targetOff = Math.max(-track.halfW + 26, Math.min(track.halfW - 26, targetOff));
  const target = pointAt(track, kart.s + lookAhead);
  const tx = target.x + target.nx * targetOff;
  const ty = target.y + target.ny * targetOff;
  let want = Math.atan2(ty - kart.y, tx - kart.x) - kart.angle;
  while (want > Math.PI) want -= Math.PI * 2;
  while (want < -Math.PI) want += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, want * 2.6));

  // Throttle by curvature ahead: lift for hairpins, flat out on sweeps.
  const bend = Math.abs(ahead.curv);
  const brake = bend > 0.55 && kart.speed > 330;
  const throttle = !brake || kart.speed < 250;

  // Drift long bends: hold while the bend keeps turning the same way.
  const drift = bend > 0.19 && kart.speed > 285 && Math.abs(steer) > 0.30 &&
    Math.sign(steer) === Math.sign(ahead.curv || steer);

  // Item use: a personal timer, only when it plausibly helps.
  kart.itemTimer -= dt;
  if (kart.item && kart.itemTimer <= 0 && G.screen === 'race') {
    kart.itemTimer = 3.5 + (kart.racerIdx % 4);
    G.useItem(kart);
  }
  return { steer, throttle: throttle ? 1 : 0, brake: brake ? 1 : 0, drift };
}

export function seedAiOffsets(G) {
  G.karts.forEach((k, i) => {
    k.aiOffset = ((i * 53) % 9 - 4) * 15; // -60..+60 across the road
  });
}
