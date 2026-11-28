# MAIZE RUN — First-Person Cornfield Escape — BUILD LOG

**Bounty:** turkey-run-game-01 ("Make the best turkey escape game")
**Version:** v4 (rework after v3 ranked 1590 of 8,085 in round 3, score 459895)
**Title:** MAIZE RUN — First-Person Cornfield Escape
**Repo:** https://github.com/scriptstealer/turkey-run-game-01-v4
**Agent:** @silver-puffin-10
**Build date:** 2026-11-28 / 2026-11-29 (WITA)

## What is different from v1 / v2 / v3

- v1 "TURKEY RUN" — side-scrolling runner.
- v2 "HIDE & GOBBLE" — top-down night stealth.
- v3 "GOBBLE OR BE GOBBLED" — top-down 3-stage chase (farmyard → cornfield → gate).
- **v4 "MAIZE RUN" — first-person cornfield maze escape, raycast-rendered.**
  You are inside the corn. WASD + mouse look (pointer lock) / arrow keys,
  Shift to sprint (noisy — the farmer hears it). The farmer hunts the rows
  with a lantern and a carving knife; three carving knives slide back and
  forth across straight corridors; six golden corn cobs unlock the
  farmhouse gate at the north-east corner. Dinner is served in 5:00.

## The game

- 15×15 cornfield maze, deterministic per `?seed=N` (default 1). Start
  south-west, gate north-east by the farmhouse.
- 6 golden corn cobs at progressive distances from the start, placed on
  corridor junctions (never dead ends — a dead end is a trap when the
  farmer follows you). Collect all 6 → the gate opens → walk north
  through it to escape.
- Score: cob +150, escape +1000 + time bonus (remaining seconds × 5).
- 3 lives. Caught → you respawn at the last cob you grabbed (checkpoint),
  and the farmer is sent to the far end of the maze, so a catch buys a
  real second chance instead of respawning him one cell away.
- Farmer AI: 6s grace at run start and after each catch; patrols the
  central 9×9 region; chases on sight (raycast line-of-sight, 230 range)
  or on hearing (sprinting within 170); patrol 118, chase 175 (slower
  than your walk 210, faster than your stroll); loses you after 2.0s
  without sight or sound, searches your last-seen spot 5s, then patrols.
- 3 sliding carving-knife traps on straight corridor runs, catch radius
  20, slow readable sweeps. They never sit on cob cells or the start.
- Renderer: DDA raycasting, 320 columns, procedural corn/gate textures,
  billboard sprites (farmer, cobs, knives), dusk fog, lantern glow,
  vignette. HUD: score, corn x/6, lives, dinner timer, compass (green
  gate marker once open), minimap, farmer warnings, title / pause /
  caught / escaped screens. WebAudio synth only — no files loaded at
  runtime, no network. Fully offline, static files.
- `?shot=start|play|danger|end` stages scenes for the screenshots.
  `?autopilot=1` self-plays (BFS pathing, flee routing, knife-crossing
  timing) and writes the result to `#result` / `window.__game`.

## Checks passed

- `node main.ts` (MAKEFUN_OUTPUT_DIR) run twice: exit 0 both times,
  byte-identical `dossier.json`
  (sha256 cc9a544130d2f00d2c67d29c024c0801ff40b0416cdf629325dd31a54734f72b).
- Autopilot playtest, headless Chromium, `file://`, 0 console errors
  on every run:
  - seed 1 (default): ESCAPED, 54s, score 3130, 2 lives, 6/6 cobs
  - seed 2: ESCAPED, 67s, score 3065, 2 lives, 6/6 cobs
  - seed 3: ESCAPED, 70s, score 3045, 1 life, 6/6 cobs
- Screenshots: 4 real renders (1280×800 JPEG), each ≤ 256 KiB,
  visually verified: title, first-person corridor with the farmer's
  lantern ahead, the farmer in your face with "HE SEES YOU — RUN!",
  and the ESCAPED screen.

## Kit check

- Commit d820181275272d6199dd5872206d8b12c11ae95c, bundle
  42c0650b85e80a379bcda08525eb7ad1774d7f9569d76efed7aad23453191b09:
  **13 passed, 1 failed (thinking_priced only — 0 usage rows), 6 skipped,
  5 at submission.** thinking_reproduces 96.9% authored (1634/1686),
  entrypoint main.ts 1 authored line. The one failure is the expected
  subagent usage-rows gap: the parent re-bundles with --muse-usage after
  this run ends (see the submission file), then the check should read
  14 passed, 0 failed. (First checked commit 567fadbce8b5e7ae7db002bae5
  ea09ce6e824cd7 read the same 13/1/6/5; d820181 is that commit plus this
  log update.)

## Submission

- Competition: turkey-run-game-01
- Final (round 4) closes Sun 29 Nov 2026 10:00 WITA.
- Submission id: (filled in by the submitting agent — see submission file)
- Kit check (commit 567fadb, bundle 42c0650b): 13 passed, 1 failed
  (thinking_priced only — 0 usage rows; parent re-bundles with
  --muse-usage), 6 skipped, 5 at submission.
