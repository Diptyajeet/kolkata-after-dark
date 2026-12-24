# Graphics

The city is a paper model lit at night. It has no model files and no image textures: every shape is made in code, and every surface is a small shader written in TSL. The renderer is Three.js `WebGPURenderer`, which uses WebGPU or falls back to WebGL 2 by itself.

## Effects

| Effect | How it works | Cost | Where |
|---|---|---|---|
| Buildings | Simple shapes merged into a few meshes. Lamp light is calculated once and stored in each corner | Few draw calls | `paper.ts` |
| Windows | Each window has a random number. It lights when the evening passes that number | None extra | `paperMaterial` |
| Wet street | Noise decides where puddles are. The reflected eye ray looks up the sky colour | Shader only | `paperMaterial` with `wet` |
| Light streaks | The reflected ray is compared with the direction to the 20 nearest lamps: strictly sideways, loosely up and down. That gives the long columns seen on wet roads | A loop of 20 for each wet pixel. The most expensive part | `streaks` |
| River | Six moving waves bend the reflection | Shader only | `waterMaterial` |
| Reflected bridge | High: the scene is drawn again in a mirror at half size. Medium and Low: an upside-down copy of the bridge, broken into strips by the waves | High more than doubles the draw calls | `waterMaterial`, `mirror` |
| Rain rings | The ground is divided into cells. Each cell holds one ring that restarts at a new place | Shader only | `rings` |
| Rain | Thin quads in a box that follows the camera. Drops near a lamp take its colour | One draw call | `rainMaterial` |
| Mist | A few wide cards with soft edges. Fog takes the sky's colour, so far things melt into it | Overlapping pixels | `mistMaterial`, `fogged` |
| Lanterns | Paper bodies near the camera, and one soft light for every lantern. Flicker is in the shader | Two draw calls for thousands | `lanterns.ts` |
| Bloom | A soft glow around bright things | A few full-screen passes, High only | `CityCanvas.tsx` |

## Levels

| | High | Medium | Low | Still |
|---|---|---|---|---|
| Pixel ratio, at most | 2 | 1.5 | 1 | |
| Raindrops | 5200 | 2200 | 600 | |
| Mist cards | 6 | 4 | 2 | |
| River | Mirror | Copy and streaks | Copy and streaks | Pictures |
| Wet street streaks | Yes | Yes | No | |
| Paper grain, stars, clouds | Yes | Yes | No | |
| Bloom | Yes | No | No | |
| Lantern bodies | 420 | 240 | 90 | |

The numbers are in `shared/src/tiers.ts`. A first guess comes from the device. After the first second the app takes the middle of 120 frame times: above 22 ms it goes down a level, and below 10 ms it may go up once. A person's own choice is never changed.

## Lanterns

- **Far away:** a light keeps a smallest size on screen, so it becomes a point and does not vanish. Beyond 130 metres, crowded lights are grouped.
- **Choosing one:** `PointTree` in `shared/src/grid.ts` tests only the branches a ray passes through.
- **Arriving:** a new lantern rises from the river to its place in 7 seconds.

## Camera

`path.ts` holds 12 authored stops with position, target and lens. Between districts the camera climbs over the roofs and looks ahead. Near a lantern, `director.ts` chooses a view from the side the lantern faces. With reduced motion the camera moves without travel, rain is hidden, and a frame is drawn only when something changes.

## The hour

`shared/src/daycycle.ts` is one list of moments from dusk to first light. Each has sky, fog, lamps, windows, rain and traffic. Light, picture and sound all read from it, so they cannot disagree. The list passes midnight without a jump, and a test checks that.

## Limits that are chosen

- Only 20 lamps make streaks at once, chosen by distance and direction.
- Baked light does not move. The tram's glow on the road comes from the streaks.
- High at pixel ratio 2 was not measured. The test window used 1.5.
