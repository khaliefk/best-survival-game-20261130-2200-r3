// All canvas drawing of the world: sea, island, nodes, structures,
// creatures, the castaway, floating feedback, rain and night lighting.
// The HUD and the screens live in hud.js; this file only draws the world.

import { clamp, darkness, dayPhase, lerp } from './util.js';
import { WORLD_RX, WORLD_RY } from './state.js';

const VIEW_W = 960;
const VIEW_H = 600;

// Fixed texture dots for the grass, computed once from a fixed seed so the
// island looks the same every run.
const TUFTS = (() => {
  let a = 1234567;
  const out = [];
  for (let i = 0; i < 90; i++) {
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    out.push({ x: (a / 0x7fffffff) * 2 - 1, y: 0 });
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    out[i].y = (a / 0x7fffffff) * 2 - 1;
  }
  return out;
})();

export function worldToScreen(g, x, y) {
  return { x: x - g.cam.x + VIEW_W / 2, y: y - g.cam.y + VIEW_H / 2 };
}

export function drawWorld(ctx, g) {
  const phase = dayPhase(g.clock);
  const dark = darkness(g.clock);

  // --- sea ---
  const seaTop = phase === 'night' ? '#0d2438' : phase === 'dusk' ? '#274b63' : '#2f7d8c';
  const seaBot = phase === 'night' ? '#081826' : phase === 'dusk' ? '#1d3a4d' : '#1f5f74';
  const sea = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sea.addColorStop(0, seaTop);
  sea.addColorStop(1, seaBot);
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Slow wave strokes so the water reads as moving.
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const wy = ((i * 97 + g.time * 14) % (VIEW_H + 40)) - 20;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 24) {
      const y = wy + Math.sin(x * 0.02 + g.time * 0.8 + i) * 4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // --- island: sand ring, grass heart ---
  const c = worldToScreen(g, 0, 0);
  ctx.fillStyle = phase === 'night' ? '#8a7a58' : '#d9c184';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, WORLD_RX, WORLD_RY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = phase === 'night' ? '#4d6b35' : '#6f9a4e';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, WORLD_RX * 0.78, WORLD_RY * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scattered grass tufts and pebbles for texture.
  for (let i = 0; i < TUFTS.length; i++) {
    const t = TUFTS[i];
    const px = c.x + t.x * WORLD_RX * 0.85;
    const py = c.y + t.y * WORLD_RY * 0.85;
    const nx = (px - c.x) / WORLD_RX;
    const ny = (py - c.y) / WORLD_RY;
    if (nx * nx + ny * ny > 0.95) continue;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.10)';
    ctx.fillRect(px, py, 3, 3);
  }

  // --- freshwater pools ---
  for (const p of g.pools) {
    const s = worldToScreen(g, p.x, p.y);
    ctx.fillStyle = '#7ec8e8';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 34, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(s.x - 6, s.y - 4, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- resource nodes ---
  for (const n of g.nodes) {
    if (n.amount <= 0) continue;
    const s = worldToScreen(g, n.x, n.y);
    drawNode(ctx, n, s, g.time);
  }

  // --- structures ---
  for (const s of g.structures) {
    const p = worldToScreen(g, s.x, s.y);
    if (s.kind === 'campfire') drawCampfire(ctx, p, g.time);
    else drawRaft(ctx, p);
  }

  // --- creatures ---
  for (const e of g.enemies) {
    const s = worldToScreen(g, e.x, e.y);
    if (e.kind === 'snapper') drawSnapper(ctx, s, e, g.time);
    else drawEel(ctx, s, e, g.time);
  }

  // --- the castaway ---
  drawPlayer(ctx, g);

  // --- floating feedback text ---
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  for (const f of g.floats) {
    const s = worldToScreen(g, f.x, f.y - (1.4 - f.life) * 30);
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, s.x, s.y);
  }
  ctx.globalAlpha = 1;

  // --- rain ---
  if (g.weather.rain > 0) {
    ctx.strokeStyle = 'rgba(180,210,255,0.4)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 60; i++) {
      const rx = ((i * 173 + g.time * 320) % (VIEW_W + 40)) - 20;
      const ry = ((i * 131 + g.time * 520) % (VIEW_H + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      ctx.stroke();
    }
  }

  // --- night lighting: darkness with warm holes around lights ---
  if (dark > 0.05) {
    const light = document.createElement('canvas');
    light.width = VIEW_W;
    light.height = VIEW_H;
    const lctx = light.getContext('2d');
    lctx.fillStyle = 'rgba(6,12,28,' + (dark * 0.88).toFixed(2) + ')';
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const pp = worldToScreen(g, g.player.x, g.player.y);
    holes.push([pp.x, pp.y, g.player.torch ? 150 : 85]);
    for (const s of g.structures) {
      if (s.kind === 'campfire') {
        const sp = worldToScreen(g, s.x, s.y);
        holes.push([sp.x, sp.y - 8, 170]);
      }
    }
    for (const [hx, hy, hr] of holes) {
      const grad = lctx.createRadialGradient(hx, hy, 10, hx, hy, hr);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(hx, hy, hr, 0, Math.PI * 2);
      lctx.fill();
    }
    ctx.drawImage(light, 0, 0);
    // Warm tint inside the lit holes.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of g.structures) {
      if (s.kind !== 'campfire') continue;
      const sp = worldToScreen(g, s.x, s.y);
      const glow = ctx.createRadialGradient(sp.x, sp.y - 8, 4, sp.x, sp.y - 8, 120);
      glow.addColorStop(0, 'rgba(255,170,60,0.20)');
      glow.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y - 8, 120, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- fog: slow pale drifts ---
  if (g.weather.fog > 0.05) {
    ctx.fillStyle = 'rgba(220,230,235,' + (g.weather.fog * 0.35).toFixed(2) + ')';
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 260 + g.time * (6 + i * 3)) % (VIEW_W + 320)) - 160;
      const fy = 60 + i * 110;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 190, 34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawNode(ctx, n, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  if (n.kind === 'driftwood') {
    ctx.fillStyle = '#8a6b46';
    ctx.fillRect(-14, -4, 28, 8);
    ctx.fillStyle = '#a8875e';
    ctx.fillRect(-10, -7, 20, 4);
    ctx.fillStyle = '#6b4f33';
    ctx.fillRect(6, -9, 4, 12);
  } else if (n.kind === 'stone') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-6, -10);
    ctx.lineTo(6, -12);
    ctx.lineTo(13, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b9b9c0';
    ctx.beginPath();
    ctx.moveTo(-6, -10);
    ctx.lineTo(6, -12);
    ctx.lineTo(2, -2);
    ctx.closePath();
    ctx.fill();
  } else if (n.kind === 'reed') {
    ctx.strokeStyle = '#5d8f3e';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(time * 1.4 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(i * 5, 8);
      ctx.quadraticCurveTo(i * 5 + sway, -8, i * 5 + sway * 2, -20);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(-2, -24, 4, 6);
  } else if (n.kind === 'kelp') {
    ctx.strokeStyle = '#2e8b6a';
    ctx.lineWidth = 5;
    for (let i = -1; i <= 1; i++) {
      const sway = Math.sin(time * 1.1 + i * 2) * 5;
      ctx.beginPath();
      ctx.moveTo(i * 8, 8);
      ctx.quadraticCurveTo(i * 8 + sway, -6, i * 8 - sway, -18);
      ctx.stroke();
    }
    ctx.fillStyle = '#57b98a';
    ctx.beginPath();
    ctx.arc(0, -16, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (n.kind === 'berries') {
    ctx.fillStyle = '#3f7a34';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b8455e';
    for (const [bx, by] of [[-6, -4], [4, -6], [0, 4], [7, 2]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Amount pips: how much is left to gather.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < n.amount; i++) {
    ctx.fillRect(-8 + i * 6, 12, 4, 4);
  }
  ctx.restore();
}

function drawCampfire(ctx, s, time) {
  ctx.fillStyle = '#6b6b72';
  ctx.beginPath();
  ctx.arc(s.x - 10, s.y + 4, 6, 0, Math.PI * 2);
  ctx.arc(s.x + 10, s.y + 4, 6, 0, Math.PI * 2);
  ctx.arc(s.x, s.y + 6, 6, 0, Math.PI * 2);
  ctx.fill();
  const flick = Math.sin(time * 9) * 3 + Math.sin(time * 23) * 2;
  ctx.fillStyle = '#e25822';
  ctx.beginPath();
  ctx.moveTo(s.x - 9, s.y + 2);
  ctx.quadraticCurveTo(s.x - 4, s.y - 18 - flick, s.x, s.y - 24 - flick);
  ctx.quadraticCurveTo(s.x + 4, s.y - 18 - flick, s.x + 9, s.y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(s.x - 5, s.y + 2);
  ctx.quadraticCurveTo(s.x, s.y - 12 - flick, s.x + 5, s.y + 2);
  ctx.closePath();
  ctx.fill();
}

function drawRaft(ctx, s) {
  ctx.fillStyle = '#8a6b46';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(s.x - 34, s.y - 18 + i * 9, 68, 7);
  }
  ctx.fillStyle = '#a8875e';
  ctx.fillRect(s.x - 34, s.y - 18, 68, 3);
  ctx.strokeStyle = '#5d4026';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 18);
  ctx.lineTo(s.x, s.y - 58);
  ctx.stroke();
  ctx.fillStyle = '#e8e0c8';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 58);
  ctx.lineTo(s.x + 26, s.y - 30);
  ctx.lineTo(s.x, s.y - 26);
  ctx.closePath();
  ctx.fill();
}

function drawSnapper(ctx, s, e, time) {
  const bob = Math.sin(time * 6 + e.x) * 2;
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  if (e.flash > 0) ctx.fillStyle = '#ffffff';
  else ctx.fillStyle = '#7a4a8c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#5d3670';
  ctx.beginPath();
  ctx.arc(-10, -6, 4, 0, Math.PI * 2);
  ctx.arc(10, -6, 4, 0, Math.PI * 2);
  ctx.fill();
  // Claws.
  ctx.fillStyle = '#c9a0d8';
  ctx.beginPath();
  ctx.arc(-18, 4, 5, 0, Math.PI * 2);
  ctx.arc(18, 4, 5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-5, -4, 3, 0, Math.PI * 2);
  ctx.arc(5, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(-5, -4, 1.5, 0, Math.PI * 2);
  ctx.arc(5, -4, 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Health pips.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(-14, -20, 28, 4);
  ctx.fillStyle = '#ff6b6b';
  ctx.fillRect(-14, -20, 28 * clamp(e.hp / 20, 0, 1), 4);
  ctx.restore();
}

function drawEel(ctx, s, e, time) {
  const wig = Math.sin(time * 10 + e.x * 0.05) * 5;
  ctx.save();
  ctx.translate(s.x, s.y);
  if (e.flash > 0) ctx.strokeStyle = '#ffffff';
  else ctx.strokeStyle = '#3a3f6b';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, wig);
  ctx.quadraticCurveTo(0, -wig, 14, wig);
  ctx.stroke();
  ctx.fillStyle = '#8a90c9';
  ctx.beginPath();
  ctx.arc(16, wig, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.arc(17, wig - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(-14, -20, 28, 4);
  ctx.fillStyle = '#b48cff';
  ctx.fillRect(-14, -20, 28 * clamp(e.hp / 30, 0, 1), 4);
  ctx.restore();
}

function drawPlayer(ctx, g) {
  const p = g.player;
  const s = worldToScreen(g, p.x, p.y);
  const bob = p.moving ? Math.sin(g.time * 12) * 2 : Math.sin(g.time * 2) * 1;
  ctx.save();
  ctx.translate(s.x, s.y + bob);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 12 - bob, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Swing arc.
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const a0 = p.face === 1 ? -0.9 : Math.PI - 0.9;
    const a1 = p.face === 1 ? 0.9 : Math.PI + 0.9;
    ctx.arc(0, 0, p.spear ? 52 : 40, a0, a1);
    ctx.stroke();
  }

  // Body: teal coat, head, straw hat.
  ctx.fillStyle = '#2e6f6a';
  ctx.beginPath();
  ctx.ellipse(0, 2, 11, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -12, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9c184';
  ctx.beginPath();
  ctx.ellipse(0, -16, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6b46';
  ctx.fillRect(-4, -24, 8, 6);
  // Eyes face the walking direction.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(p.face * 3, -12, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Spear on the back, torch in hand.
  if (p.spear) {
    ctx.strokeStyle = '#6b4f33';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.lineTo(10, -22);
    ctx.stroke();
    ctx.fillStyle = '#c9c9cf';
    ctx.beginPath();
    ctx.moveTo(10, -22);
    ctx.lineTo(14, -14);
    ctx.lineTo(7, -14);
    ctx.closePath();
    ctx.fill();
  }
  if (p.torch) {
    ctx.strokeStyle = '#6b4f33';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.face * 12, 4);
    ctx.lineTo(p.face * 16, -8);
    ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.face * 16, -10, 4 + Math.sin(g.time * 11) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gather progress ring.
  if (p.gatherTarget && p.gather > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -4, 20, -Math.PI / 2, -Math.PI / 2 + (p.gather / 0.55) * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
