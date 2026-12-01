// The castaway: movement, gathering, eating, drinking and swinging.
// Needs, cold and death are settled here too, so the loop stays readable.

import { clamp, dist } from './util.js';
import { addFloat, addLog, isLand, nearFire } from './state.js';
import { nearestNode, nearestPool, nodeLabel } from './world.js';

const SPEED = 175;
const GATHER_TIME = 0.55;
const GATHER_RANGE = 56;

export function updatePlayer(g, input, audio, dt) {
  const p = g.player;
  if (p.hp <= 0) return;

  // --- movement (WASD or arrows), clamped to the island ---
  let mx = 0;
  let my = 0;
  if (input.keys.has('w') || input.keys.has('arrowup')) my -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) my += 1;
  if (input.keys.has('a') || input.keys.has('arrowleft')) mx -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) mx += 1;
  const len = Math.hypot(mx, my) || 1;
  mx /= len;
  my /= len;
  p.moving = mx !== 0 || my !== 0;
  if (mx !== 0) p.face = mx > 0 ? 1 : -1;
  const nx = p.x + mx * SPEED * dt;
  const ny = p.y + my * SPEED * dt;
  if (isLand(nx, p.y)) p.x = nx;
  if (isLand(p.x, ny)) p.y = ny;

  // --- needs drain ---
  const skinFactor = p.skin > 0 ? 0.55 : 1;
  p.hunger = clamp(p.hunger - dt * 0.42, 0, 100);
  p.thirst = clamp(p.thirst - dt * 0.55 * skinFactor, 0, 100);
  if (p.hunger <= 0) p.hp -= dt * 2.2;
  if (p.thirst <= 0) p.hp -= dt * 3.0;

  // --- night chill: a campfire or a lit torch keeps it off ---
  const night = g.clock >= 0.62 && g.clock < 0.95;
  const warm = nearFire(g, p.x, p.y, 150) || p.torch;
  if (night && !warm) {
    p.cold += dt;
    if (p.cold > 8) p.hp -= dt * 1.4;
  } else {
    p.cold = Math.max(0, p.cold - dt * 2);
  }

  // --- slow recovery when fed, watered and warm ---
  if (p.hunger > 60 && p.thirst > 60 && (!night || warm)) {
    p.hp = clamp(p.hp + dt * 1.6, 0, 100);
  }

  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.swing > 0) p.swing -= dt;
  if (p.hurtCd > 0) p.hurtCd -= dt;

  // --- gathering: hold E (or click) beside a node ---
  const wantGather = input.keys.has('e') || input.mouse.down;
  const target = nearestNode(g, p.x, p.y, GATHER_RANGE);
  if (wantGather && target && !p.moving) {
    if (p.gatherTarget !== target) {
      p.gatherTarget = target;
      p.gather = 0;
    }
    p.gather += dt;
    if (p.gather >= GATHER_TIME) {
      p.gather = 0;
      takeFromNode(g, target, audio);
    }
  } else {
    p.gather = 0;
    p.gatherTarget = null;
  }

  // --- eat (Q), drink (F), cook at a fire (C) ---
  if (input.pressed.has('q')) eatFood(g, audio);
  if (input.pressed.has('f')) drinkWater(g, audio);
  if (input.pressed.has('c')) cookMeat(g, audio);

  // --- swing (Space): handled by creatures, which read p.swing ---
  if (input.pressed.has(' ') && p.swingCd <= 0) {
    p.swing = 0.28;
    p.swingCd = 0.45;
    audio.play('hit');
  }

  if (p.hp <= 0) {
    p.hp = 0;
    g.mode = 'dead';
    g.deadAt = g.time;
    audio.play('lose');
  }
}

function takeFromNode(g, node, audio) {
  const p = g.player;
  const got = Math.min(node.amount, node.kind === 'kelp' || node.kind === 'berries' ? 2 : 1);
  node.amount -= got;
  if (node.amount <= 0) node.regrow = 14 + g.rng() * 10;
  p.inv[node.kind] = (p.inv[node.kind] || 0) + got;
  g.score.gathered += got;
  addFloat(g, node.x, node.y - 18, '+' + got + ' ' + nodeLabel(node.kind), '#ffe9a8');
  audio.play('gather');
}

export function eatFood(g, audio) {
  const p = g.player;
  if (p.inv.cooked > 0) {
    p.inv.cooked -= 1;
    p.hunger = clamp(p.hunger + 42, 0, 100);
    p.hp = clamp(p.hp + 6, 0, 100);
    addLog(g, 'Ate smoked snapper. Warm and filling.');
    addFloat(g, p.x, p.y - 26, '+42 food', '#9fe08a');
    audio.play('eat');
  } else if (p.inv.berries > 0) {
    p.inv.berries -= 1;
    p.hunger = clamp(p.hunger + 20, 0, 100);
    addLog(g, 'Ate marsh berries. Sweet, for once.');
    addFloat(g, p.x, p.y - 26, '+20 food', '#9fe08a');
    audio.play('eat');
  } else if (p.inv.kelp > 0) {
    p.inv.kelp -= 1;
    p.hunger = clamp(p.hunger + 16, 0, 100);
    addLog(g, 'Ate raw kelp. Salty, but it keeps you going.');
    addFloat(g, p.x, p.y - 26, '+16 food', '#9fe08a');
    audio.play('eat');
  } else if (p.inv.meat > 0) {
    p.inv.meat -= 1;
    p.hunger = clamp(p.hunger + 22, 0, 100);
    p.hp = clamp(p.hp - 4, 0, 100);
    addLog(g, 'Ate raw snapper meat. Risky, but you were hungry.');
    audio.play('eat');
  } else {
    addLog(g, 'Nothing to eat. Gather kelp or hunt snappers.');
  }
}

export function drinkWater(g, audio) {
  const p = g.player;
  const pool = nearestPool(g, p.x, p.y, 70);
  if (pool) {
    p.thirst = clamp(p.thirst + 45, 0, 100);
    if (p.skinMax > 0) p.skin = p.skinMax;
    addLog(g, 'Drank from the freshwater pool. Waterskin refilled.');
    addFloat(g, p.x, p.y - 26, '+45 drink', '#8ec9ff');
    audio.play('splash');
  } else if (p.skin > 0) {
    p.skin -= 1;
    p.thirst = clamp(p.thirst + 34, 0, 100);
    addLog(g, 'Drank from the waterskin (' + p.skin + ' sips left).');
    addFloat(g, p.x, p.y - 26, '+34 drink', '#8ec9ff');
    audio.play('splash');
  } else {
    addLog(g, 'No water here. Find a freshwater pool (pale blue).');
  }
}

export function cookMeat(g, audio) {
  const p = g.player;
  const fire = nearFire(g, p.x, p.y, 130);
  if (!fire) {
    addLog(g, 'Cooking needs a campfire nearby.');
    return;
  }
  if (p.inv.meat <= 0) {
    addLog(g, 'No raw meat to cook.');
    return;
  }
  const n = p.inv.meat;
  p.inv.meat = 0;
  p.inv.cooked += n;
  g.score.cooked += n;
  addLog(g, 'Smoked ' + n + ' snapper meat over the fire.');
  addFloat(g, fire.x, fire.y - 30, 'cooked x' + n, '#ffb066');
  audio.play('craft');
}

export function hurtPlayer(g, dmg, fromX, fromY, audio) {
  const p = g.player;
  if (p.hurtCd > 0 || p.hp <= 0) return;
  p.hurtCd = 0.7;
  p.hp = clamp(p.hp - dmg, 0, 100);
  // Shove the player away from whatever bit them.
  const dx = p.x - fromX;
  const dy = p.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  p.x += (dx / d) * 18;
  p.y += (dy / d) * 18;
  addFloat(g, p.x, p.y - 26, '-' + dmg, '#ff7a6b');
  audio.play('hurt');
  if (p.hp <= 0) {
    g.mode = 'dead';
    g.deadAt = g.time;
    audio.play('lose');
  }
}
