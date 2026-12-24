# Credits

## Fonts

| Font | Used for | Source | Licence |
|---|---|---|---|
| Tiro Bangla, by Tiro Typeworks (The Indigo Project Authors, 2020) | Memories and headings, Bengali and English | `@fontsource/tiro-bangla` | SIL Open Font License 1.1 |
| Hind Siliguri, by Indian Type Foundry (2015) | Buttons, labels and notes | `@fontsource/hind-siliguri` | SIL Open Font License 1.1 |
| `apps/web/assets/bengali.ttf` and `latin.ttf` | Share images | The two halves of Tiro Bangla, unpacked by `scripts/make-fonts.mjs` and renamed "Kad Bengali" and "Kad English". The outlines are unchanged | SIL Open Font License 1.1 |

## Made in this project

| What | Made by |
|---|---|
| Every building, boat, tram, tree, person and lantern | Code in `packages/scene/src`. There are no model files |
| Every surface, the sky, rain and mist | Shaders in `packages/scene/src/materials.ts`. There are no image textures |
| Every sound: rain, river, kettle, ferry horn, tram bell, drum, birds | Web Audio in `apps/web/src/lib/sound.ts`. There are no sound files |
| Still pictures in `apps/web/public/stills` | Pictures of the 3D city, taken by `scripts/stills.mjs` |
| Icons | Drawn in `apps/web/src/components/icons.tsx` |
| The 40 sample memories | Fiction written for this project, and labelled so |

## Main software

| Package | Licence |
|---|---|
| Next.js, React, React Three Fiber, Three.js, Better Auth, Zod, Tailwind CSS, node-postgres | MIT |
| Drizzle ORM, PGlite, sharp, OpenTelemetry API | Apache 2.0 |
| GSAP | GSAP Standard "No Charge" licence. Free to use here, but not an open source licence. Read https://gsap.com/standard-license before selling a tool built with it |

`pnpm licenses list` shows every package.
