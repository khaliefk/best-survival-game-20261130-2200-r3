// The HUD and the full-screen states: title, pause, death and victory.
// Drawn on the same canvas as the world, in the same flat art style, so a
// screenshot always reads as one game.

import { clamp, dayPhase, fmtClock } from './util.js';
import { RECIPES, canCraft } from './crafting.js';

const W = 960;
const H = 600;

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(10,16,24,0.65)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#20262e';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 5, y + h - 4);
}

export function drawHud(ctx, g, input) {
  const p = g.player;
  // --- top-left: vitals ---
  ctx.textAlign = 'left';
  bar(ctx, 14, 14, 190, 16, p.hp / 100, '#e0524d', 'HP ' + Math.ceil(p.hp));
  bar(ctx, 14, 36, 190, 14, p.hunger / 100, '#e8a33d', 'FOOD ' + Math.ceil(p.hunger));
  bar(ctx, 14, 54, 190, 14, p.thirst / 100, '#4da6e8', 'DRINK ' + Math.ceil(p.thirst));
  if (p.skinMax > 0) {
    ctx.fillStyle = 'rgba(10,16,24,0.65)';
    ctx.fillRect(12, 72, 110, 18);
    ctx.fillStyle = '#8ec9ff';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('Waterskin ' + p.skin + '/' + p.skinMax, 18, 85);
  }

  // --- top-right: day, clock, weather ---
  const phase = dayPhase(g.clock);
  ctx.fillStyle = 'rgba(10,16,24,0.65)';
  ctx.fillRect(W - 216, 12, 202, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('DAY ' + g.day + '  ' + fmtClock(g.clock), W - 24, 32);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = phase === 'night' ? '#b48cff' : '#ffe9a8';
  ctx.fillText(phase.toUpperCase() + (g.weather.rain > 0 ? '  + RAIN' : ''), W - 24, 52);
  // Day progress arc.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W - 196, 38, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(W - 196, 38, 12, -Math.PI / 2, -Math.PI / 2 + g.clock * Math.PI * 2);
  ctx.stroke();

  // --- bottom-left: inventory, 2 rows x 4 columns so it never runs
  // into the craft bar on the right ---
  const inv = [
    ['Wood', p.inv.wood, '#a8875e'],
    ['Stone', p.inv.stone, '#b9b9c0'],
    ['Reed', p.inv.reed, '#7fae4e'],
    ['Rope', p.inv.rope, '#d9c184'],
    ['Kelp', p.inv.kelp, '#57b98a'],
    ['Berries', p.inv.berries, '#e06b8a'],
    ['Meat', p.inv.meat, '#d88a7a'],
    ['Cooked', p.inv.cooked, '#ffb066'],
  ];
  ctx.font = 'bold 11px sans-serif';
  inv.forEach(([name, n, color], i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const ix = 14 + col * 64;
    const iy = H - 60 + row * 26;
    ctx.fillStyle = 'rgba(10,16,24,0.65)';
    ctx.fillRect(ix, iy, 60, 22);
    ctx.fillStyle = color;
    ctx.fillRect(ix + 4, iy + 6, 10, 10);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(name + ' ' + n, ix + 17, iy + 15);
  });

  // --- bottom-right: crafting bar (keys 1-6, click works too) ---
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px sans-serif';
  let cx = W - 14 - RECIPES.length * 108;
  for (let i = 0; i < RECIPES.length; i++) {
    const r = RECIPES[i];
    const ok = canCraft(g, r);
    const hover = input.mouse.x >= cx && input.mouse.x < cx + 104 && input.mouse.y >= H - 64 && input.mouse.y < H - 12;
    ctx.fillStyle = hover ? 'rgba(255,209,102,0.35)' : 'rgba(10,16,24,0.65)';
    ctx.fillRect(cx, H - 64, 104, 52);
    ctx.strokeStyle = ok ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = ok ? 2 : 1;
    ctx.strokeRect(cx + 1, H - 63, 102, 50);
    ctx.fillStyle = ok ? '#ffe9a8' : '#cfcfcf';
    ctx.fillText('[' + r.key + '] ' + r.name, cx + 6, H - 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = '10px sans-serif';
    ctx.fillText(r.hint, cx + 6, H - 30);
    if (r.hint2) ctx.fillText(r.hint2, cx + 6, H - 18);
    ctx.font = 'bold 12px sans-serif';
    cx += 108;
  }
  if (input.mouse.clicked) {
    // Clicking a craft card crafts it.
    let bx = W - 14 - RECIPES.length * 108;
    for (let i = 0; i < RECIPES.length; i++) {
      if (input.mouse.x >= bx && input.mouse.x < bx + 104 && input.mouse.y >= H - 64 && input.mouse.y < H - 12) {
        g.craftRequest = i;
      }
      bx += 108;
    }
  }

  // --- message log, above the inventory grid ---
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  g.log.forEach((line, i) => {
    ctx.globalAlpha = 1 - i * 0.18;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(line, 16, H - 76 - i * 17);
  });
  ctx.globalAlpha = 1;

  // --- context hint: what is nearest, under the top bar ---
  if (g.hint) {
    ctx.fillStyle = 'rgba(10,16,24,0.7)';
    const tw = ctx.measureText(g.hint).width + 20;
    ctx.fillRect(W / 2 - tw / 2, 100, tw, 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(g.hint, W / 2, 117);
  }

  // --- cold warning ---
  if (g.player.cold > 4) {
    ctx.fillStyle = '#8ec9ff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FREEZING — get to a campfire or light a torch!', W / 2, 96);
  }
}

function panel(ctx, title, lines, foot) {
  ctx.fillStyle = 'rgba(8,14,22,0.82)';
  ctx.fillRect(180, 110, W - 360, 380);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.strokeRect(180, 110, W - 360, 380);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, 162);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, 198 + i * 24);
  });
  if (foot) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(foot, W / 2, 468);
  }
}

export function drawTitle(ctx, g) {
  panel(ctx, 'TIDEWRECK', [
    'Saltmarsh Castaway',
    '',
    'Your boat broke on the rocks. The tide owns this islet now.',
    'Gather driftwood, stone, reed and kelp. Eat, drink, stay warm.',
    'Mudsnappers hunt by day. Gloom eels hunt by night.',
    'Build a signal raft and sail home.',
    '',
    'Move: WASD / arrows    Gather: hold E    Fight: Space',
    'Eat: Q    Drink: F    Cook: C (at a fire)    Craft: 1-6',
    'Pause: P or Esc',
  ], 'Press ENTER or click to begin');
}

export function drawPause(ctx) {
  panel(ctx, 'PAUSED', [
    'The tide waits for no one, but it will wait for you.',
    '',
    'Crafting: 1 Rope  2 Campfire  3 Torch',
    '4 Spear  5 Waterskin  6 Signal Raft (win)',
    '',
    'M to mute sound',
  ], 'Press P or Esc to keep surviving');
}

export function drawDead(ctx, g) {
  const p = g.player;
  panel(ctx, 'THE TIDE TOOK YOU', [
    'You survived ' + g.day + ' day' + (g.day === 1 ? '' : 's') + ' on the saltmarsh.',
    'Gathered ' + g.score.gathered + ' things, crafted ' + g.score.crafted + ', slew ' + g.score.kills + ' creatures.',
    '',
    'Hunger, thirst, cold or teeth — something always wins',
    'in the end. The islet keeps your hat.',
  ], 'Press R to wash up on the shore again');
}

export function drawWon(ctx, g) {
  panel(ctx, 'YOU SAIL HOME', [
    'The signal raft caught the morning tide.',
    'You survived ' + g.day + ' day' + (g.day === 1 ? '' : 's') + ', gathered ' + g.score.gathered + ' things,',
    'crafted ' + g.score.crafted + ' tools and slew ' + g.score.kills + ' creatures.',
    '',
    'Somewhere past the fog, a harbour light answers.',
  ], 'Press R to survive it all over again');
}
