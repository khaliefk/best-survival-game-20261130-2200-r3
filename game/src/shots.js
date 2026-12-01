// Screenshot staging: ?shot=start|play|night|end arranges the live game into
// the scene a screenshot should show. Nothing here fakes the render — it only
// sets the real state (time of day, inventory, structures, creatures) and the
// normal draw code paints it. Used by the maker to take screenshots/.

import { addLog } from './state.js';

export function applyShot(g, shot) {
  const p = g.player;
  if (shot === 'start') {
    g.mode = 'title';
    g.clock = 0.22;
    return;
  }
  if (shot === 'play') {
    g.mode = 'play';
    g.clock = 0.25;
    p.inv.wood = 9;
    p.inv.stone = 6;
    p.inv.reed = 5;
    p.inv.kelp = 4;
    p.inv.berries = 3;
    p.inv.rope = 2;
    g.structures.push({ kind: 'campfire', x: p.x + 90, y: p.y + 60 });
    g.enemies.push(
      { kind: 'snapper', x: p.x + 220, y: p.y - 40, hp: 20, speed: 58, dmg: 8, radius: 16, hitCd: 0, flash: 0, wander: 0, wanderTimer: 0 },
      { kind: 'snapper', x: p.x - 190, y: p.y + 90, hp: 14, speed: 58, dmg: 8, radius: 16, hitCd: 0, flash: 0, wander: 0, wanderTimer: 0 },
    );
    addLog(g, 'Gathered driftwood near the shore.');
    addLog(g, 'Campfire built. Warmth, light, and a place to cook.');
    return;
  }
  if (shot === 'night') {
    g.mode = 'play';
    g.clock = 0.78;
    p.torch = true;
    p.spear = true;
    p.inv.wood = 14;
    p.inv.rope = 5;
    p.inv.stone = 5;
    p.inv.cooked = 2;
    g.structures.push({ kind: 'campfire', x: p.x + 80, y: p.y + 70 });
    g.enemies.push(
      { kind: 'eel', x: p.x + 200, y: p.y - 60, hp: 30, speed: 112, dmg: 12, radius: 14, hitCd: 0, flash: 0, wander: 0, wanderTimer: 0 },
      { kind: 'eel', x: p.x - 170, y: p.y - 110, hp: 30, speed: 112, dmg: 12, radius: 14, hitCd: 0, flash: 0, wander: 0, wanderTimer: 0 },
      { kind: 'snapper', x: p.x + 260, y: p.y + 80, hp: 20, speed: 58, dmg: 8, radius: 16, hitCd: 0, flash: 0, wander: 0, wanderTimer: 0 },
    );
    addLog(g, 'Night falls. The eels come out of the dark water.');
    addLog(g, 'Torch lit. The night cannot sneak up on you now.');
    return;
  }
  if (shot === 'end') {
    g.mode = 'won';
    g.day = 4;
    g.score.gathered = 87;
    g.score.crafted = 9;
    g.score.kills = 11;
    g.structures.push({ kind: 'raft', x: p.x + 120, y: p.y + 40 });
    g.structures.push({ kind: 'campfire', x: p.x - 90, y: p.y + 60 });
    return;
  }
}
