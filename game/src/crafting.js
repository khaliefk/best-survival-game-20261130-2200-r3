// Crafting: six recipes, each turning gathered stock into something that
// answers a danger. The raft is the win: build it and you sail home.
// Keys 1-6, or click the craft bar. Costs are checked before anything moves.

import { addFloat, addLog } from './state.js';

export const RECIPES = [
  { key: '1', name: 'Rope', cost: { reed: 2 }, give: { rope: 1 }, hint: '2 reed' },
  { key: '2', name: 'Campfire', cost: { wood: 5, stone: 3 }, place: 'campfire', hint: '5 wood, 3 stone' },
  { key: '3', name: 'Torch', cost: { wood: 2, reed: 1 }, gear: 'torch', hint: '2 wood, 1 reed' },
  { key: '4', name: 'Spear', cost: { wood: 3, stone: 2 }, gear: 'spear', hint: '3 wood, 2 stone' },
  { key: '5', name: 'Waterskin', cost: { reed: 4 }, gear: 'skin', hint: '4 reed' },
  { key: '6', name: 'Signal Raft', cost: { wood: 12, rope: 6, stone: 4 }, place: 'raft', win: true, hint: '12 wood, 6 rope', hint2: '4 stone' },
];

export function canCraft(g, recipe) {
  const p = g.player;
  if (recipe.gear === 'torch' && p.torch) return false;
  if (recipe.gear === 'spear' && p.spear) return false;
  if (recipe.gear === 'skin' && p.skinMax > 0) return false;
  if (recipe.place === 'campfire') {
    let fires = 0;
    for (const s of g.structures) if (s.kind === 'campfire') fires++;
    if (fires >= 3) return false;
  }
  for (const k of Object.keys(recipe.cost)) {
    if ((p.inv[k] || 0) < recipe.cost[k]) return false;
  }
  return true;
}

export function craftCostText(recipe) {
  return recipe.hint;
}

export function doCraft(g, index, audio) {
  const recipe = RECIPES[index];
  if (!recipe) return false;
  if (!canCraft(g, recipe)) {
    const missing = Object.keys(recipe.cost)
      .filter((k) => (g.player.inv[k] || 0) < recipe.cost[k])
      .map((k) => recipe.cost[k] - (g.player.inv[k] || 0) + ' ' + k)
      .join(', ');
    addLog(g, 'Cannot craft ' + recipe.name + (missing ? ': need ' + missing : ' (already have it)') + '.');
    return false;
  }
  const p = g.player;
  for (const k of Object.keys(recipe.cost)) p.inv[k] -= recipe.cost[k];
  g.score.crafted += 1;

  if (recipe.give) {
    for (const k of Object.keys(recipe.give)) p.inv[k] = (p.inv[k] || 0) + recipe.give[k];
    addLog(g, 'Braided rope from reeds.');
  }
  if (recipe.gear === 'torch') {
    p.torch = true;
    addLog(g, 'Torch lit. The night cannot sneak up on you now.');
  }
  if (recipe.gear === 'spear') {
    p.spear = true;
    addLog(g, 'Spear hafted. Your swing hits harder and further.');
  }
  if (recipe.gear === 'skin') {
    p.skinMax = 3;
    p.skin = 3;
    addLog(g, 'Waterskin sewn. Fill it at a pool (F), drink anywhere (F).');
  }
  if (recipe.place) {
    const x = p.x + p.face * 46;
    const y = p.y + 30;
    g.structures.push({ kind: recipe.place, x, y });
    addFloat(g, x, y - 24, recipe.name + ' built!', '#ffe9a8');
    addLog(g, recipe.place === 'raft' ? 'The signal raft stands ready. You are going home.' : 'Campfire built. Warmth, light, and a place to cook.');
  }
  audio.play('craft');
  if (recipe.win) {
    g.mode = 'won';
    g.wonAt = g.time;
    audio.play('win');
  }
  return true;
}
