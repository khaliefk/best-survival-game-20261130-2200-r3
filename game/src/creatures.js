// The things that want to eat you: mudsnappers by day, gloom eels at night.
// They wander, chase when close, bite on contact, and die to your swing.

import { clamp, dist } from './util.js';
import { addFloat, addLog } from './state.js';
import { randomLandPoint } from './world.js';
import { hurtPlayer } from './player.js';

const KINDS = {
  snapper: { hp: 20, speed: 58, dmg: 8, radius: 16, meat: 0.55 },
  eel: { hp: 30, speed: 112, dmg: 12, radius: 14, meat: 0.4 },
};

export function spawnTimerTick(g, dt) {
  g.spawnTimer -= dt;
  if (g.spawnTimer > 0) return;
  g.spawnTimer = 5 + g.rng() * 3;
  const night = g.clock >= 0.62 && g.clock < 0.95;
  const cap = 2 + g.day + (night ? 2 : 0);
  if (g.enemies.length >= cap) return;
  const kind = night ? (g.rng() < 0.7 ? 'eel' : 'snapper') : 'snapper';
  const spot = randomLandPoint(g, 0.6);
  // Never spawn on top of the player.
  if (dist(spot.x, spot.y, g.player.x, g.player.y) < 260) return;
  const def = KINDS[kind];
  g.enemies.push({
    kind, x: spot.x, y: spot.y,
    hp: def.hp, speed: def.speed, dmg: def.dmg, radius: def.radius,
    hitCd: 0, flash: 0, wander: g.rng() * Math.PI * 2, wanderTimer: 0,
  });
}

export function updateCreatures(g, dt, audio) {
  const p = g.player;
  const range = p.spear ? 96 : 70;
  const dmg = p.spear ? 22 : 10;

  for (let i = g.enemies.length - 1; i >= 0; i--) {
    const e = g.enemies[i];
    if (e.flash > 0) e.flash -= dt;
    if (e.hitCd > 0) e.hitCd -= dt;
    const d = dist(e.x, e.y, p.x, p.y);

    // Your swing: anything in front of you inside range takes the hit.
    if (p.swing > 0 && d < range + e.radius) {
      const facing = p.face;
      const dx = e.x - p.x;
      if ((facing === 1 && dx > -20) || (facing === -1 && dx < 20)) {
        e.hp -= dmg;
        e.flash = 0.18;
        const kd = Math.hypot(dx, e.y - p.y) || 1;
        e.x += (dx / kd) * 26;
        e.y += ((e.y - p.y) / kd) * 26;
        addFloat(g, e.x, e.y - 20, '-' + dmg, '#ffd166');
        audio.play('hit');
        p.swing = 0; // one swing, one hit each at most
        if (e.hp <= 0) {
          killCreature(g, e, i, audio);
          continue;
        }
      }
    }

    // Chase when close, wander when far.
    if (d < 260) {
      const dx = (p.x - e.x) / (d || 1);
      const dy = (p.y - e.y) / (d || 1);
      e.x += dx * e.speed * dt;
      e.y += dy * e.speed * dt;
    } else {
      e.wanderTimer -= dt;
      if (e.wanderTimer <= 0) {
        e.wander = g.rng() * Math.PI * 2;
        e.wanderTimer = 2 + g.rng() * 2;
      }
      e.x += Math.cos(e.wander) * e.speed * 0.35 * dt;
      e.y += Math.sin(e.wander) * e.speed * 0.35 * dt;
    }

    // Bite on contact.
    if (dist(e.x, e.y, p.x, p.y) < e.radius + 16 && e.hitCd <= 0) {
      e.hitCd = 1.0;
      hurtPlayer(g, e.dmg, e.x, e.y, audio);
    }
  }
}

function killCreature(g, e, index, audio) {
  g.enemies.splice(index, 1);
  g.score.kills += 1;
  addFloat(g, e.x, e.y, e.kind === 'eel' ? 'eel down!' : 'snapper down!', '#ffd166');
  if (g.rng() < KINDS[e.kind].meat) {
    g.player.inv.meat += 1;
    addLog(g, 'The ' + e.kind + ' left raw meat. Cook it at a campfire (C).');
  }
  audio.play('pickup');
}

export function creatureCount(g) {
  return g.enemies.length;
}
