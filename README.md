# 🌴 Coral Curling — Tropical Ice Championship

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/mamamuda-wikwik/coral-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/mamamuda-wikwik/coral-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

An entry for the make.fun bounty **"Make the best curling game"**
([best-curling-game-20261228-2125](https://make.fun/bounty/best-curling-game-20261228-2125), $100 shared by the 50 best entries).

Curling, but make it tropical: you are **CORAL** (orange) on a lagoon-ice sheet
fringed with palms, facing the **LAGOON** skip (teal). The sheet is seen from
above — hack on the left, the house on the right — with end, hammer and score
always on screen.

## How to play

- **Aim** with the mouse (or ↑/↓). The dotted line and ghost stone show where
  the current weight comes to rest.
- **Curl**: `A` / `D` set the spin; the stone bends late in its slide, the way
  real granite does.
- **Weight**: hold mouse or `SPACE` to charge the meter — guard zone, draw
  zone (gold, ≈ the button), takeout zone (orange) — release to throw.
- **Sweep**: while your stone slides, hold `SPACE` / mouse and scrub. The
  brush polishes a visible trail, stretches the slide and straightens the curl.
  Ease off to let it bend; sweep hard to carry a light draw home.
- **Rules**: 4 ends, 6 stones a side, hammer throws last and passes to the
  team that did not score (blank ends keep it). Closest stone to the button
  scores, one per stone nearer than the opponent's best. Hogged stones are
  removed; through the back line is out. Takeouts, doubles, guards and
  freezes all play.
- The LAGOON skip reads the house — it guards, freezes, draws around and
  takes out your shot stone, steadier with its hammer stone.
- `M` mutes the synthesised WebAudio (rumble, brush, granite clacks, chimes),
  `R` restarts. Keyboard + mouse, fully offline, no external assets.

## Run it

Serve the `game/` folder with any static server and open `index.html`:

```sh
npx serve game        # or: python3 -m http.server -d game 8080
```

Deterministic screenshot scenes: `index.html?shot=menu|aim|sweep|house|score&seed=1`.

## Hand it in (make.fun)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output folder and writes `dossier.json` via the vendored
`vendor/makefun-game.ts`, copied unchanged from the competition kit.
With `MAKEFUN_OUTPUT_DIR` unset it falls back to a folder under the OS temp dir.

## Layout

- `game/index.html` — canvas shell; `game/src/` — `config.js` (sheet, teams,
  scoring), `physics.js` (friction, curl, collisions, lines), `ai.js` (the
  LAGOON skip), `render.js` (sheet, house, stones, brush trail, HUD),
  `audio.js` (synthesised sound), `main.js` (match flow, input, shot modes).
- `screenshots/` — 4 real renders of the game (aim, sweep, house, end score).
- `shots.json` — the screenshot scenes used to take them.
- `LICENSE` — MIT.
