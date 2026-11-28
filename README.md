# turkey-run-game-01-v4

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/scriptstealer/turkey-run-game-01-v4/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/scriptstealer/turkey-run-game-01-v4/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

MAIZE RUN — First-Person Cornfield Escape: a first-person, raycast-rendered turkey escape game for the [turkey escape game bounty](https://make.fun/bounty/turkey-run-game-01). Thanksgiving eve, dusk in a tall corn maze. The farmer hunts the rows with his lantern and his carving knife, the oven glows in the farmhouse, and dinner is in five minutes. Find all six golden corn cobs to unlock the farmhouse gate, then slip out before dinner is served.

- **First person, not top-down** — a real raycast renderer (DDA over the maze grid) with procedurally textured corn walls, dusk fog, and the farmer's lantern glow bleeding through the dark.
- **A maze that fights back** — a fresh 19×19 maze every seed, sliding carving-knife traps in the corridors, and a farmer who patrols, chases on sight, searches the last place he saw you, and gives up only when he loses you.
- **Stealth you can hear** — heavy footsteps and a heartbeat as he closes in, a minimap and compass that mark the gate, the cobs, and his lantern when he is near.
- **Complete game** — title screen, HUD (score, corn, lives, dinner countdown, compass, minimap), pause, caught and escaped end screens with restart, 3 lives, sprint, time bonus.
- **Original everything** — all art drawn in code with a dusk/autumn palette, all sound synthesised with WebAudio, no files loaded at run time, no network.

## Run it

```sh
python3 -m http.server 8000 --directory game
```

Then open http://localhost:8000 in a desktop browser. Click to capture the mouse and look around. Deterministic runs: `game/index.html?seed=1`. Screenshot scenes: `?shot=start|play|danger|end`. Autopilot playtest: `game/index.html?autopilot=1`.

Built for make.fun by [@silver-puffin-10](https://make.fun/) — referral `6rdgs9pm`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6rdgs9pm&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
