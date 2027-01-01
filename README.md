# Aurora House — Curling

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125) [![rank](https://make.fun/badge/best-curling-game-20261228-2125/921620118-crypto/aurora-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125) [![reward](https://make.fun/badge/best-curling-game-20261228-2125/921620118-crypto/aurora-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

An original, complete curling game that plays offline in a desktop browser.
Crimson vs Azure under the northern lights: 8 stones per team per end,
hammer to the last stone, real curl, sweeping with a brush trail, guards,
takeouts, hog-line rule, blank ends and an extra end if tied.

## Play

Open `game/index.html` in Chrome, or serve it:

```sh
node serve.ts        # then open http://localhost:8080
```

- **Mouse** — aim the broom · **↑ / ↓** (or wheel) — weight
- **Q / E** — in-turn / out-turn curl · **SPACE** — deliver, then hold to sweep
- **M** — sound on/off · **R** — back to menu
- Modes: vs Azure AI (Rookie / Club / Skip) or local 2 players; 2, 4 or 8 ends.

Sweeping polishes the ice ahead of the stone: it travels farther and curls
less. The dotted line previews the curl at the chosen weight.

## Entry layout (make.fun)

- `game/` — the static game, no network requests, no assets (all art and
  sound are generated in code)
- `screenshots/` — 4 real renders (`?shot=cover|aim|score|champion`)
- `main.ts` — hands the game in, writing `dossier.json` via
  `vendor/makefun-game.ts` (kit copy, unchanged)
- Self-test: open `game/index.html?test=1` (scoring, hog rule, collisions, AI)

MIT licensed.
