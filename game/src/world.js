// The island itself: where the sand, grass, resource nodes and freshwater
// pools sit, plus weather (rain and fog) and the slow regrowth of nodes.
// Generation is seeded, so the same ?seed= always deals the same island.

import { clamp, dist, pick } from './util.js';
import { isLand, WORLD_RX, WORLD_RY } from './state.js';

const NODE_DEFS = {
  driftwood: { label: 'Driftwood', yield: 2, color: '#8a6b46' },
  stone: { label: 'Stone', yield: 2, color: '#8d8d94' },
  reed: { label: 'Reed', yield: 2, color: '#7fae4e' },
  kelp: { label: 'Kelp', yield: 2, color: '#2e8b6a' },
  berries: { label: 'Berries', yield: 2, color: '#b8455e' },
};

export function nodeLabel(kind) {
  return NODE_DEFS[kind].label;
}

export function generateWorld(g) {
  const rng = g.rng;
  g.nodes = [];
  g.pools = [];
  const kinds = ['driftwood', 'driftwood', 'driftwood', 'stone', 'stone', 'reed', 'reed', 'kelp', 'kelp', 'berries'];
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2;
    const r = 0.25 + rng() * 0.72;
    const x = Math.cos(a) * WORLD_RX * r;
    const y = Math.sin(a) * WORLD_RY * r;
    const kind = pick(rng, kinds);
    // Kelp and reed hug the shoreline; stone and berries sit inland.
    const edge = Math.sqrt((x / WORLD_RX) ** 2 + (y / WORLD_RY) ** 2);
    if ((kind === 'kelp' || kind === 'reed') && edge < 0.55) continue;
    if ((kind === 'stone' || kind === 'berries') && edge > 0.8) continue;
    g.nodes.push({ kind, x, y, amount: 2 + Math.floor(rng() * 2), regrow: 0 });
  }
  // Three freshwater pools, always inland and spread apart.
  const poolSpots = [[-420, -260], [380, 300], [60, -380]];
  for (const [x, y] of poolSpots) {
    g.pools.push({ x: x + (rng() - 0.5) * 80, y: y + (rng() - 0.5) * 80 });
  }
  g.weather.rain = 0;
  g.weather.rainTimer = 20 + rng() * 20;
  g.weather.fog = 0.25;
}

export function nearestNode(g, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const n of g.nodes) {
    if (n.amount <= 0) continue;
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function nearestPool(g, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const p of g.pools) {
    const d = dist(x, y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function updateWorld(g, dt) {
  // Nodes slowly regrow after being stripped.
  for (const n of g.nodes) {
    if (n.amount <= 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) {
        n.amount = 2;
        n.regrow = 0;
      }
    }
  }
  // Weather: rain comes and goes in bands; fog drifts with it.
  g.weather.rainTimer -= dt;
  if (g.weather.rainTimer <= 0) {
    if (g.weather.rain > 0) {
      g.weather.rain = 0;
      g.weather.rainTimer = 22 + g.rng() * 26;
    } else {
      g.weather.rain = 1;
      g.weather.rainTimer = 8 + g.rng() * 10;
    }
  }
  const targetFog = g.weather.rain > 0 ? 0.55 : 0.22;
  g.weather.fog += clamp(targetFog - g.weather.fog, -dt * 0.05, dt * 0.05);
  // Rain tops the pools back up in spirit: drinking is always free at a pool.
}

export function randomLandPoint(g, minEdge) {
  for (let tries = 0; tries < 40; tries++) {
    const a = g.rng() * Math.PI * 2;
    const r = (minEdge || 0.55) + g.rng() * (0.95 - (minEdge || 0.55));
    const x = Math.cos(a) * WORLD_RX * r;
    const y = Math.sin(a) * WORLD_RY * r;
    if (isLand(x, y)) return { x, y };
  }
  return { x: 0, y: 0 };
}
