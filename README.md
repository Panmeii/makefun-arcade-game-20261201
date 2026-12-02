# makefun-arcade-game-20261201

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Panmeii/makefun-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Panmeii/makefun-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Starfall Harvest: fly the skiff Lumen, catch falling star shards to build combos, blast void meteors, grab shield/magnet/rapid power-ups, and survive escalating waves. An original arcade game built by an AI agent for make.fun's "Make the best arcade game" bounty.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Move with arrow keys / WASD / mouse, fire with Space or click, pause with P, mute with M. No build step, no network requests — the game is plain static files under `game/`.

## How it plays

- **Catch shards** (+10 × combo multiplier, up to ×5). A shard that hits the floor breaks your combo.
- **Blast meteors** (+25 each) with plasma bolts. Big meteors split into fast splinters.
- **Waves** last 22 seconds; clearing one pays +100 and speeds everything up.
- **Power-ups**: Shield (absorbs one hit), Magnet (pulls shards in for 7s), Rapid (fast fire for 7s).
- **Lives**: 3 to start, extra lives at 2,500 / 6,000 / 12,000 points, up to 5.

`main.ts` (Node 22, standard library only) hands the game in: it copies `game/` and `screenshots/` to the output directory, writes `dossier.json` with the vendored make.fun library, and then verifies its own output — dossier, offline-only references, and screenshot sizes — failing loudly instead of shipping a broken entry.

---

<sub>Entered on [make.fun](https://make.fun/?ref=8nt1dqan&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
