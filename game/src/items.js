// BLOOMKART GP - items.js
// Item boxes and the 12 items. The roll is position-weighted (the comeback
// rule): leaders draw gentle tier-0 items, the back of the field draws
// tier-2 race-changers. Every item is functional: boosts, a shield, ink
// that splatters rivals ahead, a dropped peel, a rolling melon, a homing
// lantern, starfruit invincibility, a lightning bell that shrinks the
// field ahead, a magnet that pulls coins and blooms, a feather hop, and
// mirror mist that flips rival steering.

import { ITEMS } from './data.js';
import { pointAt } from './track.js';

export function makeItemBoxes(track) {
  const boxes = [];
  for (const rowS of track.itemRows) {
    for (const off of [-62, -31, 0, 31, 62]) {
      const p = pointAt(track, rowS);
      boxes.push({
        x: p.x + p.nx * off, y: p.y + p.ny * off,
        active: true, respawn: 0, spin: Math.random() * 6,
      });
    }
  }
  return boxes;
}

export function rollItem(position, fieldSize) {
  const back = (position - 1) / Math.max(1, fieldSize - 1); // 0 lead, 1 last
  const weights = ITEMS.map((it) => {
    if (it.tier === 0) return 3.2 - back * 2.2;
    if (it.tier === 1) return 1.2 + back * 1.6;
    return 0.15 + back * back * 3.4;
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < ITEMS.length; i++) {
    r -= weights[i];
    if (r <= 0) return ITEMS[i];
  }
  return ITEMS[0];
}

export function updateItemBoxes(G, dt) {
  for (const box of G.boxes) {
    box.spin += dt * 2.4;
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of G.karts) {
      if (kart.item || kart.finished) continue;
      const d = Math.hypot(kart.x - box.x, kart.y - box.y);
      if (d < 40) {
        box.active = false;
        box.respawn = 6;
        kart.item = rollItem(kart.position, G.karts.length);
        kart.itemCharges = kart.item.id === 'triple' ? 3 : 1;
        if (kart.isPlayer) G.fx.pickup(kart);
        break;
      }
    }
  }
}

// Coins sit in arcs on the racing line; the magnet and plain driving
// collect them. Coins add a small top-speed nudge, capped.
export function makeCoins(track) {
  const coins = [];
  for (let row = 0; row < 8; row++) {
    const baseS = (row / 8 + 0.105) * track.length;
    for (let i = 0; i < 5; i++) {
      const p = pointAt(track, baseS + i * 52);
      const off = Math.sin(i / 4 * Math.PI) * 44 - 22;
      coins.push({ x: p.x + p.nx * off, y: p.y + p.ny * off, taken: false, spin: i });
    }
  }
  return coins;
}

export function useItem(G, kart) {
  if (!kart.item || kart.spin > 0 || G.screen !== 'race') return;
  const id = kart.item.id;
  const ahead = G.karts.filter((k) => k !== kart && k.progress > kart.progress && !k.finished);
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  switch (id) {
    case 'chili':
      kart.boost = Math.max(kart.boost, 1.15); G.fx.boost(kart); break;
    case 'triple':
      kart.boost = Math.max(kart.boost, 1.0); G.fx.boost(kart); break;
    case 'shield':
      kart.shield = 9; break;
    case 'ink':
      for (const k of ahead.slice(0, 6)) if (k.shield <= 0) k.ink = 3.2;
      if (kart.isPlayer) G.toast('Ink Squid! Rivals ahead are splattered');
      break;
    case 'peel':
      G.traps.push({ x: kart.x - fx * 46, y: kart.y - fy * 46, age: 0, owner: kart });
      break;
    case 'melon':
      G.projectiles.push({
        kind: 'melon', x: kart.x + fx * 40, y: kart.y + fy * 40,
        vx: fx * 760 + kart.vx * 0.4, vy: fy * 760 + kart.vy * 0.4,
        owner: kart, life: 4,
      });
      break;
    case 'lantern': {
      const target = ahead.sort((a, b) => a.progress - b.progress)[0] || null;
      G.projectiles.push({
        kind: 'lantern', x: kart.x + fx * 40, y: kart.y + fy * 40,
        vx: fx * 520, vy: fy * 520, owner: kart, life: 6, target,
      });
      break;
    }
    case 'star':
      kart.star = 6; kart.boost = Math.max(kart.boost, 2.5); break;
    case 'bell':
      for (const k of ahead) if (k.shield <= 0 && k.star <= 0) k.shrink = 4.5;
      G.fx.zap();
      if (kart.isPlayer) G.toast('Lightning Bell! The field ahead shrinks');
      break;
    case 'magnet': {
      let pulled = 0;
      for (const coin of G.coins) {
        if (!coin.taken && Math.hypot(coin.x - kart.x, coin.y - kart.y) < 340) {
          coin.taken = true; pulled++;
        }
      }
      for (const seed of G.seeds) {
        if (seed.bloomed && !seed.taken &&
            Math.hypot(seed.x - kart.x, seed.y - kart.y) < 300) {
          seed.taken = true; kart.bloomsTaken++; pulled++;
          kart.boost = Math.max(kart.boost, 0.9);
        }
      }
      kart.coins += pulled;
      if (kart.isPlayer) G.toast(`Magnet Coin pulled in ${pulled}`);
      break;
    }
    case 'feather':
      kart.hop = 0.65; kart.boost = Math.max(kart.boost, 0.8);
      break;
    case 'mist':
      for (const k of ahead.slice(0, 8)) if (k.shield <= 0) k.mirror = 3.5;
      if (kart.isPlayer) G.toast('Mirror Mist! Rivals steer backwards');
      break;
  }
  kart.itemCharges--;
  if (kart.itemCharges <= 0) kart.item = null;
  if (kart.isPlayer) G.fx.itemUsed(id);
}

export function updateHazards(G, dt) {
  // Peel traps: spin whoever touches one (shield eats it, hop clears it).
  for (const trap of G.traps) {
    trap.age += dt;
    for (const kart of G.karts) {
      if (trap.age < 0.6 && kart === trap.owner) continue;
      if (kart.hop > 0 || kart.star > 0) continue;
      if (Math.hypot(kart.x - trap.x, kart.y - trap.y) < 30) {
        trap.dead = true;
        G.hitKart(kart, trap.owner);
        break;
      }
    }
  }
  G.traps = G.traps.filter((t) => !t.dead && t.age < 40);

  for (const proj of G.projectiles) {
    proj.life -= dt;
    if (proj.kind === 'lantern' && proj.target && !proj.target.finished) {
      const dx = proj.target.x - proj.x, dy = proj.target.y - proj.y;
      const d = Math.hypot(dx, dy) || 1;
      proj.vx += (dx / d) * 1500 * dt;
      proj.vy += (dy / d) * 1500 * dt;
      const sp = Math.hypot(proj.vx, proj.vy);
      const cap = 640;
      if (sp > cap) { proj.vx *= cap / sp; proj.vy *= cap / sp; }
    }
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    for (const kart of G.karts) {
      if (kart === proj.owner && proj.life > 3.4) continue;
      if (kart.hop > 0 || kart.star > 0) continue;
      if (Math.hypot(kart.x - proj.x, kart.y - proj.y) < 34) {
        proj.life = 0;
        G.hitKart(kart, proj.owner);
        break;
      }
    }
  }
  G.projectiles = G.projectiles.filter((p) => p.life > 0);

  for (const coin of G.coins) {
    if (coin.taken) continue;
    coin.spin += dt * 3;
    for (const kart of G.karts) {
      if (Math.hypot(kart.x - coin.x, kart.y - coin.y) < 34) {
        coin.taken = true;
        kart.coins = Math.min(20, kart.coins + 1);
        if (kart.isPlayer) G.fx.coin();
        break;
      }
    }
  }
}
