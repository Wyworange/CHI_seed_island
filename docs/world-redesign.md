# World redesign

This portfolio version replaces the look of the three islands, the bridges and the idea plants. The game rules, accounts, garden data and UI are the team's, with one rule changed (below).

## Rules
- Unrealistic on purpose. Three islands, three worlds, in one sea. No island is the main one: each has its own high point.
- Everything starts as a box: stacked, then cut. Hollow where it can be.
- No ordinary trees. Only planted ideas grow, and only they glow, in part: the inside of a crown, the tips of young leaves, a stretch of trunk.
- The game is first person. Nobody is drawn. `PERSON` in `world/layout.js` (eye 1.05, body 1.12 game units) is the measure for steps, openings and headroom. A mature plant is about three visitors tall.

## Objects
- **Seeds** are 3D: two cut halves around a lit core. Health is a drop, Sustainability a squat stacked box, Games a cube on its corner. The one in the hand, in the air and in the ground is the same object. An adopted seed keeps the shape of the island it came from.
- **Clouds** are stacked from the same cut blocks.
- **App icon** is a render of the rebuilt Health island.
- The UI panels are not part of this redesign. Their icons, stage pictures, badges and type are the team's.

## Portals and bridges
- One portal per island. It turns to the island the visitor looks at and takes on that island's colour.
- With access: touch it (tap, or walk into it), a ring of light, then rolling waves, then it opens.
- Without access: the existing "Bridge locked" prompt. The portal does not react.
- Bridges are not permanent. Stones rise under the feet of someone who walked through a portal and sink behind them. This replaces the permanent bridges described in `context.md`.

## One rule changed
- A plant matures only when people from at least two fields have cared for it. In the team version one field was enough. `growthStage` in `garden.mjs`; the plant panel says so in its existing small line.

## Night
- After sunset on the visitor's own clock the islands go dark (dusk 17:30 to 19:00, dawn 5:30 to 7:00). `world/night.js`. Hold it with `?sky=night` or `?sky=day`.
- What stays bright is what people planted, so ideas on the other islands can be seen across the water. No rule changes at night.

## Files (`public/island-kit/world/`)
| File | Holds |
| --- | --- |
| `layout.js` | island positions, portal stages, the human measure |
| `blocks.js` | cutting and stacking blocks; also records what is solid |
| `worlds.js` | the three islands |
| `energy.js` | idea plants, four stages, one outline per origin island |
| `portal.js` | portals and rising stones |
| `paint.js`, `sea-sky.js` | colours, light, sea, sky |
| `nav.js` | walking and planting. Only ground one can reach and return from is open |

`navigation.mjs`, `render.mjs` and `planted-trees.mjs` connect this to the game. Shadows are drawn once per island or plant change, not every frame. Ideas planted on the old islands keep their saved place and are shown at the nearest open ground.

## Credits
The original island models in `public/island-kit/source/` are by Ray Liu and are unchanged and kept for reference; nothing loads them. Island Studio shows the rebuilt islands.
