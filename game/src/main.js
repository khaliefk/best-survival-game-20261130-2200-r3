// Tidewreck: Saltmarsh Castaway — bootstrap, main loop and mode machine.
// Wires input, audio, world, player, creatures, crafting, render and HUD
// together. Also hosts the ?selftest=1 scripted check, which drives the real
// game functions and reports pass/fail in the document title.

import { createGame, addLog, DAY_LENGTH } from './state.js';
import { createInput, endFrame, wasPressed } from './input.js';
import { createAudio } from './audio.js';
import { generateWorld, updateWorld, nearestNode, nearestPool, nodeLabel } from './world.js';
import { updatePlayer } from './player.js';
import { spawnTimerTick, updateCreatures } from './creatures.js';
import { RECIPES, doCraft } from './crafting.js';
import { drawWorld } from './render.js';
import { drawHud, drawTitle, drawPause, drawDead, drawWon } from './hud.js';
import { applyShot } from './shots.js';
import { clamp, dayPhase } from './util.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') || '20261130', 10) || 20261130;

let g = createGame(seed);
generateWorld(g);
const input = createInput(canvas);
const audio = createAudio();
window.__game = g; // handy for a human play-tester in devtools

const shot = params.get('shot');
if (shot) applyShot(g, shot);

let last = performance.now();
let selfTestDone = false;

function restart() {
  g = createGame(seed);
  generateWorld(g);
  window.__game = g;
  if (shot) applyShot(g, shot);
  else g.mode = 'play';
  addLog(g, 'Washed up on the saltmarsh. Survive. Build a raft. Go home.');
}

function updateHint() {
  const p = g.player;
  const node = nearestNode(g, p.x, p.y, 90);
  if (node) {
    g.hint = 'Hold E to gather ' + nodeLabel(node.kind);
    return;
  }
  const pool = nearestPool(g, p.x, p.y, 80);
  if (pool) {
    g.hint = 'Press F to drink (refills waterskin)';
    return;
  }
  const near = g.enemies.some((e) => Math.hypot(e.x - p.x, e.y - p.y) < 130);
  if (near) {
    g.hint = 'Press SPACE to swing!';
    return;
  }
  const fire = g.structures.some((s) => s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < 130);
  if (fire && p.inv.meat > 0) {
    g.hint = 'Press C to cook meat at the fire';
    return;
  }
  g.hint = '';
}

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;

  if (input.anyKey) audio.unlock();

  if (g.mode === 'title') {
    if (wasPressed(input, 'enter', ' ') || input.mouse.clicked) {
      audio.unlock();
      g.mode = 'play';
      addLog(g, 'Washed up on the saltmarsh. Survive. Build a raft. Go home.');
    }
  } else if (g.mode === 'play') {
    if (wasPressed(input, 'p', 'escape')) {
      g.mode = 'pause';
    } else {
      g.time += dt;
      const prevPhase = dayPhase(g.clock);
      g.clock += dt / DAY_LENGTH;
      if (g.clock >= 1) {
        g.clock -= 1;
        g.day += 1;
        addLog(g, 'Day ' + g.day + ' breaks over the marsh.');
      }
      const phase = dayPhase(g.clock);
      if (phase === 'night' && prevPhase !== 'night') {
        addLog(g, 'Night falls. The eels come out of the dark water.');
        audio.play('night');
      }
      updateWorld(g, dt);
      updatePlayer(g, input, audio, dt);
      spawnTimerTick(g, dt);
      updateCreatures(g, dt, audio);
      for (const f of g.floats) f.life -= dt;
      g.floats = g.floats.filter((f) => f.life > 0);
      // Crafting keys and clicked craft cards.
      for (let i = 0; i < RECIPES.length; i++) {
        if (wasPressed(input, RECIPES[i].key)) doCraft(g, i, audio);
      }
      if (typeof g.craftRequest === 'number') {
        doCraft(g, g.craftRequest, audio);
        g.craftRequest = undefined;
      }
      if (wasPressed(input, 'm')) audio.muted = !audio.muted;
      updateHint();
      // Camera eases after the player.
      g.cam.x += (g.player.x - g.cam.x) * Math.min(1, dt * 5);
      g.cam.y += (g.player.y - g.cam.y) * Math.min(1, dt * 5);
    }
  } else if (g.mode === 'pause') {
    if (wasPressed(input, 'p', 'escape')) g.mode = 'play';
  } else if (g.mode === 'dead' || g.mode === 'won') {
    if (wasPressed(input, 'r')) restart();
  }

  // --- draw ---
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, g);
  if (g.mode === 'play') drawHud(ctx, g, input);
  else if (g.mode === 'title') drawTitle(ctx, g);
  else if (g.mode === 'pause') { drawHud(ctx, g, input); drawPause(ctx); }
  else if (g.mode === 'dead') drawDead(ctx, g);
  else if (g.mode === 'won') drawWon(ctx, g);

  endFrame(input);
  if (params.get('selftest') === '1' && !selfTestDone) {
    selfTestDone = true;
    runSelfTest();
  }
  requestAnimationFrame(frame);
}

function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push((ok ? 'PASS' : 'FAIL') + ' ' + name);

  try {
    // 1. Fresh game starts on the title screen with a populated island.
    const t = createGame(7);
    generateWorld(t);
    check('world generates nodes', t.nodes.length > 20);
    check('world generates pools', t.pools.length === 3);
    check('title mode', t.mode === 'title');

    // 2. Gathering: stand on a node, hold E, stock grows.
    t.mode = 'play';
    const node = t.nodes.find((n) => n.amount > 0);
    t.player.x = node.x;
    t.player.y = node.y;
    const fakeInput = { keys: new Set(['e']), pressed: new Set(), mouse: { down: false, x: 0, y: 0, clicked: false } };
    const before = t.player.inv[node.kind] || 0;
    for (let i = 0; i < 40; i++) updatePlayer(t, fakeInput, audio, 0.05);
    check('gather yields ' + node.kind, (t.player.inv[node.kind] || 0) > before);

    // 3. Crafting: rope, then campfire, then the raft wins the game.
    t.player.inv.reed = 20;
    t.player.inv.wood = 30;
    t.player.inv.stone = 10;
    check('craft rope', doCraft(t, 0, audio) && t.player.inv.rope >= 1);
    check('craft campfire', doCraft(t, 1, audio) && t.structures.some((s) => s.kind === 'campfire'));
    t.player.inv.rope = 6;
    check('craft raft wins', doCraft(t, 5, audio) && t.mode === 'won');

    // 4. Combat: a snapper next to the player dies to a swing.
    const c = createGame(8);
    generateWorld(c);
    c.mode = 'play';
    c.enemies.push({ kind: 'snapper', x: c.player.x + 40, y: c.player.y, hp: 10, speed: 58, dmg: 8, radius: 16, hitCd: 0, flash: 0, wander: 0, wanderTimer: 0 });
    c.player.swing = 0.28;
    const idle = { keys: new Set(), pressed: new Set(), mouse: { down: false, x: 0, y: 0, clicked: false } };
    updateCreatures(c, 0.05, audio);
    check('swing kills snapper', c.enemies.length === 0 && c.score.kills === 1);

    // 5. Needs: hunger at zero drains health; eating restores it.
    const h = createGame(9);
    generateWorld(h);
    h.mode = 'play';
    h.player.hunger = 0;
    h.player.thirst = 100;
    const hpBefore = h.player.hp;
    updatePlayer(h, idle, audio, 1);
    check('starving drains hp', h.player.hp < hpBefore);
    h.player.inv.kelp = 2;
    h.player.pressed = new Set();
    updatePlayer(h, { keys: new Set(), pressed: new Set(['q']), mouse: { down: false, x: 0, y: 0, clicked: false } }, audio, 0.05);
    check('eating kelp restores hunger', h.player.hunger > 0);

    // 6. Night: clock advances and the phase turns to night.
    const n = createGame(10);
    generateWorld(n);
    n.mode = 'play';
    n.clock = 0.6;
    n.clock += 5 / DAY_LENGTH;
    check('night phase', dayPhase(n.clock) === 'night');
  } catch (err) {
    results.push('FAIL exception: ' + err.message);
  }

  const fails = results.filter((r) => r.startsWith('FAIL')).length;
  const div = document.createElement('div');
  div.id = 'selftest';
  div.textContent = (fails === 0 ? 'SELFTEST PASS ' : 'SELFTEST FAIL ') + results.length + ' checks, ' + fails + ' failed :: ' + results.join(' | ');
  document.body.appendChild(div);
  document.title = div.textContent;
}

requestAnimationFrame(frame);
