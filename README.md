[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/khaliefk/best-survival-game-20261130-2200-r3/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/khaliefk/best-survival-game-20261130-2200-r3/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Tidewreck: Saltmarsh Castaway

A shipwrecked sailor washes up on a tidal saltmarsh islet. Gather driftwood,
stone, reed, kelp and berries. Eat, drink, stay warm. Mudsnappers hunt by day,
gloom eels hunt by night. Build a signal raft and sail home.

## How it plays

- **Move** WASD / arrow keys. **Gather** hold E beside a node (or click).
  **Fight** Space to swing. **Eat** Q, **drink** F, **cook** C at a campfire.
  **Craft** keys 1-6 or click the craft bar. **Pause** P or Esc, **mute** M.
- **Needs:** hunger and thirst drain over time; at zero they eat your health.
  Night brings cold: stay near a campfire or carry a lit torch.
- **Crafting:** rope from reeds, campfire (warmth, light, cooking), torch
  (night light), spear (harder, longer swings), waterskin (drink anywhere),
  and the **signal raft** — 12 wood, 6 rope, 4 stone — which wins the game.
- **Creatures:** mudsnappers by day, faster gloom eels at night. Slain
  creatures drop raw meat; cook it at a campfire or eat it raw at a cost.
- **World:** a seeded island with a day/night cycle (90 seconds a day),
  drifting fog, and rain bands that roll in and out.

## Run it

Static files, no build step, no network. Serve `game/` any way you like:

```sh
node serve.ts   # then open http://localhost:8080
```

## Shots

`shots.json` lists the staged scenes used for `screenshots/`:

- `1-start.jpg` — title screen over the island
- `2-play.jpg` — midday play: campfire built, inventory stocked, snappers near
- `3-night.jpg` — night play: torch lit, campfire glowing, eels closing in
- `4-win.jpg` — the signal raft built, victory screen

Each is a real render of the game's own code, staged with `?shot=` presets
in `game/src/shots.js`.

## Layout

- `game/index.html` — page and canvas
- `game/src/main.js` — bootstrap, loop, mode machine, self-test
- `game/src/state.js` — the whole game state in one object
- `game/src/world.js` — island generation, nodes, pools, weather
- `game/src/player.js` — movement, gathering, eating, drinking, hurt
- `game/src/creatures.js` — snapper and eel AI, combat
- `game/src/crafting.js` — the six recipes, raft wins the game
- `game/src/render.js` — sea, island, entities, rain, night lighting
- `game/src/hud.js` — vitals, inventory, craft bar, title/pause/end screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio blips, no audio files
- `game/src/util.js` — math, seeded RNG, clock helpers
- `game/src/shots.js` — screenshot staging presets
- `main.ts` — hand-in program (copies game/ + screenshots/, writes dossier.json)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed. Original art, names and sounds; no assets borrowed from any
commercial game.
