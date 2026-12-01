// The whole game state in one plain object, built fresh per run so a
// restart is just createGame(seed) again. Every other module takes this
// object and mutates it; nothing keeps a second copy of the truth.

import { mulberry32 } from './util.js';

export const DAY_LENGTH = 90; // seconds per full day/night cycle
export const WORLD_RX = 860;
export const WORLD_RY = 600;

export function createGame(seed) {
  const rng = mulberry32(seed || 20261130);
  return {
    seed,
    rng,
    mode: 'title', // title | play | pause | dead | won
    time: 0,
    day: 1,
    clock: 0.12, // fraction of the day; 0 is dawn
    wonAt: 0,
    deadAt: 0,
    score: { gathered: 0, crafted: 0, kills: 0, cooked: 0 },
    player: {
      x: 0, y: 40,
      vx: 0, vy: 0,
      face: 1, // 1 right, -1 left
      moving: false,
      hp: 100, hunger: 100, thirst: 100,
      swing: 0, swingCd: 0, hurtCd: 0,
      gather: 0, gatherTarget: null,
      inv: { wood: 0, stone: 0, reed: 0, kelp: 0, berries: 0, meat: 0, cooked: 0, rope: 0 },
      torch: false, spear: false, skin: 0, skinMax: 0, // waterskin drinks carried
      cold: 0, // seconds exposed to night chill
    },
    nodes: [], // {kind,x,y,amount,regrow}
    pools: [], // freshwater pools {x,y}
    structures: [], // {kind,x,y} campfire | raft
    enemies: [], // {kind,x,y,hp,speed,dmg,hitCd,flash}
    floats: [], // floating pickup/feedback text {x,y,text,life,color}
    log: [],
    weather: { rain: 0, rainTimer: 26, fog: 0.25 },
    cam: { x: 0, y: 0 },
    spawnTimer: 5,
    nightWarned: false,
    message: '',
    messageTimer: 0,
  };
}

export function addLog(g, text) {
  g.log.unshift(text);
  if (g.log.length > 5) g.log.pop();
}

export function addFloat(g, x, y, text, color) {
  g.floats.push({ x, y, text, life: 1.4, color: color || '#ffffff' });
  if (g.floats.length > 24) g.floats.shift();
}

export function isLand(x, y) {
  const nx = x / WORLD_RX;
  const ny = y / WORLD_RY;
  return nx * nx + ny * ny <= 1;
}

export function nearFire(g, x, y, range) {
  for (const s of g.structures) {
    if (s.kind === 'campfire') {
      const dx = s.x - x;
      const dy = s.y - y;
      if (dx * dx + dy * dy < range * range) return s;
    }
  }
  return null;
}
