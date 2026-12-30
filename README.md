# Moontow

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/vonzzzz0504-ship-it/open-world-game/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/vonzzzz0504-ship-it/open-world-game/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Haul the moon. Move the sea.** Moontow is an open world game for a desktop browser. You are Ilo, the last
towkeeper, and the moon is on the end of your rope. Haul her down and the sea drains away, leaving sand roads
between the islands. Let her climb and the flood returns, deep enough to sail over the rooftops.

![Ilo hauls the moon down beside the Needle's Eye](screenshots/1-haul-the-moon.jpg)

Light the six lamps of the sea of Tetherholm in any order, then climb the great stone hand in the north and tie
the moon to it. Every place can be reached two ways, on foot at ebb or under sail at flood, and the chart shows
both roads with their times.

## Run it

Needs [Node.js](https://nodejs.org/) 22.18 or later and a desktop browser with WebGL 2. Nothing to install and no
network needed: every file the game uses is in this repository.

```sh
node tools/serve.ts
```

Then open <http://localhost:8080>.

| Key | On foot | In the boat | On the kite |
| --- | --- | --- | --- |
| W A S D | Walk | Sail and steer | Bank, and S slows you to land |
| Mouse | Look around | Look around | Look around |
| Q, or left mouse button | Haul the moon down | Haul the moon down | |
| E, or right mouse button | Let the moon climb | Let the moon climb | |
| Space | Jump, then again for the kite | Leap off with the kite | Fold the kite |
| Shift | Run | | Dive |
| F | Light, talk, board | Step ashore | |
| C | Whistle for the boat | | |
| M or Tab | Chart | Chart | Chart |
| N, Esc | Sound, rest | Sound, rest | Sound, rest |

The voyage is saved in your browser as you go.

## What is out there

- **Six lamps**: a lighthouse, a whale's ribs, a drowned belfry, a red rock arch, basalt organ pipes and a wood
  grown around a flooded well. Some are best reached dry, some only when the sea lifts you.
- **27 shards of sea-glass** that improve the boat and the kite.
- **Blowholes** that throw a kite into the sky at flood, manta rays, gulls, and people with something to tell you.

## How it is made

The world, the figures, the sounds and the chart are all built in code when the game starts. The only outside
parts are [three.js](https://threejs.org/) and two typefaces, each with its licence beside it.

| Folder | Its job |
| --- | --- |
| `game/src/world` | Islands, ocean, sky, plants, animals and what you can stand on |
| `game/src/landmarks` | One file for each place worth walking to |
| `game/src/tide` | The moon on her rope, and the sea that follows |
| `game/src/player` | Ilo, the outrigger, the kite and the camera |
| `game/src/quest` | Lamps, sea-glass, people, and the two-way route planner |
| `game/src/render` | The woodblock print look: ink lines, paper, light |
| `game/src/ui` | Chart, compass, tide gauge and title sheet |
| `tools` | Local server, screenshots, and a bot that sails the whole voyage |
| `stills` | Two original still images, KUBARA and TAMAN RAKIT: `node stills/render.mjs` |
| `stills/darah-donor` | Locked script, treatment and ten key stills for a blood donation explainer: props sculpted in Blender, lit and rendered in three.js; how to render is in its `TREATMENT.md` |

```sh
npm test                               # the bot plays from the first step to the last knot
npm run shots                          # renders screenshots/ from the running game (needs Playwright)
MAKEFUN_OUTPUT_DIR=out node main.ts    # writes the hand-in: the game, the screenshots and the dossier
```

MIT licensed. three.js is MIT, and the typefaces Young Serif and Alegreya Sans are under the SIL Open Font License.

---

Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards
