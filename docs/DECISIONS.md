# Decisions

Each entry gives the choice, what was turned down, and why.

## Tools

| Choice | Turned down | Why |
|---|---|---|
| Three.js 0.188.0, pinned exactly | A version range | Node materials change between releases. The scene should not change by itself |
| TypeScript 6.0, Vitest 4.1 | Newest major versions | The lint and build tools in use support these |
| No Drei | Drei helpers | The helpers needed here had to work with `WebGPURenderer`. A few small ones were written instead |
| Own migration runner, 20 lines | drizzle-kit | One SQL file is easier to read, and it runs the same way on PGlite and Postgres |
| Wrangler for local work | A hand-made imitation | It runs the real Worker code with simulated storage, with no account |
| Playwright with installed Chrome locally | Playwright's own browser | Its browser did not start on the owner's laptop. CI uses Playwright's Chromium |

## The city

| Choice | Turned down | Why |
|---|---|---|
| Everything built in code | Blender models | Blender is not installed. Code also makes the download small |
| Lamp light stored in corners | Real-time lights | Hundreds of lamps cost nothing at run time |
| Streaks calculated from lamp positions | Stretched sprites, screen-space reflections | They stay correct as the camera moves, and need no extra pass |
| Upside-down copy of the bridge at Medium and Low | A mirror for everyone | A mirror draws the scene twice |
| Low uses the copy and river streaks | A baked reflection texture, as the brief suggested | It needed no extra file and still held 60 frames a second on the laptop |
| No KTX2 or Meshopt | Compressed files | There are no texture or model files to compress |
| Districts built in a Web Worker | Building on the page | The page would freeze while a district is made |
| Choosing lanterns with a tree of points | An ID colour pass | No reading back from the graphics card |
| Lanterns hang at fixed anchors | Free placement | Two lanterns can never overlap, and the database can enforce it |
| The hour follows the walk | Always real time | A visitor at noon still gets the night. "Kolkata now" is a choice in the menu |
| Direct links open at night | Dusk, where the walk starts | A lantern looks best in the dark |
| Ten seconds for the graphics chip to answer, then still pictures | Waiting | A busy chip can leave the request without an answer. This happened in tests |

## Data

| Choice | Turned down | Why |
|---|---|---|
| Uploads go to the Worker with an HMAC link | S3 presigned links | No second set of keys. The Worker also checks the exact size |
| Files copied to `public/` on approval | One folder with a check on each read | A public read needs no database, and a mistake cannot open a private file |
| Words split in JavaScript | Postgres text search parsing | Postgres can cut Bengali words at vowel signs, depending on the server |
| Outbox table | Calling the Worker inside the transaction | A lost call would lose the event, or save one that never happened |
| Numbers without gaps in each district | Times | A browser can see exactly what it missed |
| Threads found by their title | Only words inside memories | People search for "puja" |
| Share images with sharp | next/og | next/og cannot shape Bengali letters correctly |
| Samples are text only | Invented photos and sounds | A false photo would look like evidence |

## Smaller choices

- Language is a cookie, so the server sends the right one at once.
- The content policy allows inline styles, not inline scripts. The interface sets positions through style attributes.
- Three-dimensional tests take turns, and each closes its pages. Cities left open keep drawing until the graphics chip stops answering.
- Picture tests are skipped in CI. It has no graphics card, so its pixels differ.
- Sound is not re-encoded. That needs ffmpeg, which is too large for this server. See `SECURITY.md`.

## Will it fit the free plans?

Limits were read on 24 December 2026 from Cloudflare's pages through a web search. **Check them again before launch.** Sources: [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [Workflows limits](https://developers.cloudflare.com/workflows/reference/limits/).

| Limit on the free plan | What this app uses | Enough for about |
|---|---|---|
| 100,000 Durable Object requests a day | A visit that moves along the river for 3 minutes sends at most 300 boat messages, and joins 3 rooms. Cloudflare counts 20 messages as 1 request **for billing**, so about 18 | 5,500 visits a day. If the free limit counts each message instead, about 330 |
| 13,000 GB-seconds a day | A room of 128 MB counts only while it works: 13,000 / 0.128 = 101,000 seconds | 28 hours of active rooms a day, shared by three |
| 100,000 Worker requests a day | 720 for the timer, 3 for each visit, and one for each file shown | Tens of thousands of visits |
| 3,000 Workflow steps a day | 6 for each memory | 500 new memories a day |
| R2: 1 million writes a month | At most 5 for each photo | 200,000 photos a month |
| R2: 10 GB stored | Not measured with real photos | Watch it in the dashboard |

The first row is the one to watch. If it is reached, live updates stop until midnight UTC and the rest of the site keeps working. Sending boats less often, in `apps/web/src/lib/live.ts`, is the simplest fix.
