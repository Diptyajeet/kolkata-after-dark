# Benchmarks

All numbers come from scripts in this repository, on the production build, on one laptop.

- **Hardware:** Intel Core Ultra 5 125H, Intel Arc integrated graphics, 16 GB memory, Windows 11, Node 24.11.1, installed Chrome
- **Date:** 24 December 2026. Times are UTC
- **Before each run:** `pnpm build`, then `pnpm start` in another terminal

## Frame rate

`node scripts/bench-frames.mjs "ghat=/?tier=medium#ghat"` in a visible window of 1440x900 at pixel ratio 1.5, 5 seconds for each view, 09:06.

| View | Mean fps | Middle frame | 95% under | 99% under |
|---|---|---|---|---|
| Medium, river | 60.0 | 16.7 ms | 16.8 ms | 16.8 ms |
| Medium, ghat | 60.0 | 16.7 ms | 16.8 ms | 16.8 ms |
| Medium, tram | 60.0 | 16.7 ms | 16.8 ms | 16.8 ms |
| Medium, pandal | 60.0 | 16.7 ms | 16.8 ms | 16.8 ms |
| Medium on WebGL 2, ghat | 60.0 | 16.7 ms | 16.9 ms | 17.2 ms |
| Medium on WebGL 2, tram | **57.4** | 16.7 ms | 17.1 ms | 33.5 ms |
| Low, ghat | 60.0 | 16.7 ms | 16.8 ms | 16.8 ms |
| High, ghat | 60.0 | 16.7 ms | 16.8 ms | 16.8 ms |

The screen shows 60 frames a second, so 60 is the most this can report.

**With little memory free it is slower.** An earlier run at 06:03, with 0.5 GB free, gave 56.2 fps at the ghat (99% under 49.9 ms) and 55.0 fps at High in the pandal.

## Draw calls and triangles

`node scripts/bench-web.mjs draws` visits all 12 stops, 09:07. Target: under 150 draw calls.

| Level | Most draw calls | Most triangles |
|---|---|---|
| High | 58 (ghat) | 283,901 (College Street) |
| Medium | 22 (ghat) | 286,861 (College Street) |
| Low | 18 (ghat) | 280,457 (College Street) |

## Memory

`node scripts/bench-web.mjs memory` visits every stop four times and collects garbage after each round. Target: no steady growth.

| Round | JavaScript heap | Geometries | Textures |
|---|---|---|---|
| 1 | 12.8 MB | 24 | 2 |
| 2 | 12.8 MB | 24 | 2 |
| 3 | 13.2 MB | 24 | 2 |
| 4 | 12.9 MB | 24 | 2 |

## Page speed on a simulated phone

`node scripts/bench-web.mjs vitals`, 09:10. Chrome with a 390x844 screen, a processor slowed four times, 1.6 Mbit/s and 150 ms delay. Middle of three runs.

| Page | LCP | CLS | Slowest tap | Downloaded | 3D shown after |
|---|---|---|---|---|---|
| Home | 1.30 s | 0.000 | 176 ms | 901 KB | 10.0 s |
| All memories | 1.44 s | 0.001 | under 16 ms | 500 KB | no 3D |
| One memory | 0.90 s | 0.000 | 144 ms | 808 KB | 9.3 s |

- "Downloaded" includes everything up to the first 3D view: page, fonts, code and pictures. There are no model files, because the city is built in code.
- "Slowest tap" opens and closes the menu. It stands in for INP, which needs real visitors.
- **10 seconds for the 3D view is slow.** Text and a still picture fill that time.

## Live connections and reading

`READ_URL=http://localhost:3000 pnpm load`: 200 visitors for 20 seconds, 50 boat moves a second, and 20 new lanterns sent to everyone. Two runs are shown because they differ.

| Measure | Run at 09:11 | Run at 09:19 |
|---|---|---|
| Connections opened / lost | 200 / 0 | 200 / 0 |
| Time to connect, middle / 95% | 76 / 121 ms | 269 / 865 ms |
| Events delivered | 4000 of 4000 | 4000 of 4000 |
| Event delay, middle / 95% / most | 14 / 42 / 57 ms | 29 / 116 / 195 ms |
| Data for each visitor | 1.68 KB/s | 2.42 KB/s |
| `GET /api/city/howrah`, 20 at a time | not measured | 100 a second, middle 184 ms, 95% 338 ms |

Everything ran on the same laptop: the visitors, the Worker simulation, the website and PGlite. This shows that the design holds 200 people. It does not predict the speed on Cloudflare or with real Postgres.

## The live site

`BASE_URL=https://kolkata-after-dark.vercel.app node scripts/bench-web.mjs vitals` on 25 December 2026 (India time), from the same laptop in India. Same simulated phone: 4 times slower processor, 1.6 Mbit/s, 150 ms delay. Middle of 3 runs.

| Page | LCP | CLS | Slowest tap | Downloaded | 3D shown after |
|---|---|---|---|---|---|
| Home | 1.33 s | 0.000 | 104 ms | 910 KB | 9.0 s |
| All memories | 1.13 s | 0.002 | under 16 ms | 494 KB | no 3D |
| One memory | 1.07 s | 0.000 | 200 ms | 813 KB | 8.8 s |

The slowest tap on a memory page is 200 ms, just over the target of under 200 ms.

Time for a whole answer, without the simulated phone:

| Address | Server in Washington, 3 requests | Server in Singapore, 4 requests |
|---|---|---|
| `/api/city/howrah` | 1.52 to 3.01 s | 0.44 to 0.48 s |
| `/memories` | 0.64 to 2.10 s | 0.31 to 0.34 s |

The first deployment ran in Washington, Vercel's default, while the database is in Singapore. Moving the server next to the database made the difference.

The 200-visitor load test has not been run against the live service, because it would use up the free daily limit.

## Not measured

- A real phone. The target there is 30 frames a second
- INP from real visitors
