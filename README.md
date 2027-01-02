# Aurora House Curling

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![make.fun rank](https://make.fun/badge/best-curling-game-20261228-2125/921620118-crypto/aurora-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![make.fun reward](https://make.fun/badge/best-curling-game-20261228-2125/921620118-crypto/aurora-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

An offline browser curling game built for the make.fun
[best curling game bounty](https://make.fun/bounty/best-curling-game-20261228-2125).
You skip the Aurora rink against the Ember rival over four ends, eight stones
each per end, with the hammer passing to the team that did not score.

## Play

Serve the game folder with any static server, or use the bundled one:

```sh
node serve.ts
# open http://localhost:8080
```

- **Aim** with mouse or touch (drag while charging), or **W / S** and
  Up / Down on the keyboard; the dotted preview bends with your curl.
- **A / D** or Left / Right pick the in-turn or out-turn.
- **Call Draw / Guard / Hit** buttons preset the skip's line and weight.
- A broadcast-style **house cam** inset and gold counting markers show
  exactly which stones are scoring.
- **Hold and release** the mouse button or Space to set the weight:
  green is draw weight, amber a hit, red peel weight.
- **Sweep** by holding while your stone slides. Brushing leaves a frost
  trail, carries the stone farther, and holds it straighter.
- Stones stopping short of the hog line are removed. Only the team closest
  to the button scores, one point per stone beating the rival's best.
- The Ember skip reads the house and calls draws, guards, freezes and
  take-outs at three difficulty levels, simulating candidate lines and
  weights on the real physics before choosing. A tied match goes to an
  extra end.
- **Tutorial** runs a guided first end: aim, curl, weight, sweeping, each
  step advancing as you play it. On touch screens, curl toggles and a big
  hold-to-sweep button appear under the sheet.
- Arena crowd, animated aurora, floodlit ice, polished granite with spin
  transfer on hits, and ice spray on every take-out.

## Layout

- `game/index.html` - page shell, controls and help
- `game/style.css` - rink-side styling
- `game/src/physics.js` - friction, curl, collisions and end scoring
- `game/src/ai.js` - the rival skip's shot selection
- `game/src/render.js` - sheet, house, stones, brush trails, scoreboard
- `game/src/audio.js` - synthesized granite clicks and brush swishes
- `game/src/main.js` - match flow, input, sweeping and screenshot scenes
- `main.ts` - hands `game/` and `screenshots/` in and writes the dossier
- `vendor/makefun-game.ts` - the kit's dossier library, unchanged

The game is plain static files with no build step and no network requests:
every script and style it loads lives under `game/`.

## Hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT, see `LICENSE`.
