# Architecture

Four parts, each with one job:

| Part | Where | Job |
|---|---|---|
| Website | `apps/web` | Pages, forms, rules, the database |
| Worker | `apps/edge` | Files, live connections, background steps |
| Scene | `packages/scene` | The 3D city |
| Shared | `packages/shared` | Pure rules used by all of them, with no framework |

## The journey of one memory

Sumitra leaves a photo of the ghat on her phone.

1. **Choose a place.** `components/leave.tsx` shows free places as small lights and as a list. Places are fixed points called anchors (`shared/src/anchors.ts`).
2. **Prepare the photo.** `lib/media.worker.ts` makes it smaller in the browser, off the main thread. The words are saved on the device, so a lost connection loses nothing.
3. **Upload.** `POST /api/uploads` checks the person, size and type, then returns a link signed for one file and a few minutes. The phone sends the file straight to the Worker, which stores it under `upload/` in R2. That folder can never be read from outside.
4. **Save.** `POST /api/memories` checks the words with Zod and calls `createMemory` in `server/memories.ts`. Two people may choose the same anchor at the same moment. A unique index in Postgres lets one through, and the other is asked to choose again.
5. **Process.** The website asks the Worker to start a Workflow (`edge/src/process.ts`). It calls the website once for each step in `server/pipeline.ts`: verify the file, make sizes, check the waveform, look for warning signs, prepare search, place in the queue. Finished steps are skipped, so a repeat is harmless. A failed step waits and tries again up to five times, then appears in the admin page.
6. **Read by a person.** A moderator approves it. `decide` changes the status, adds an event to the `outbox` table and writes the log **in one transaction**. Either all of it happens or none of it does.
7. **Send.** `flushOutbox` passes waiting events to the Worker with a signature. If the Worker is down, the event stays in the table and is sent later.
8. **Arrive.** The Durable Object for that district (`edge/src/room.ts`) keeps the event and tells every open browser. `applyEvent` in `shared/src/city.ts` adds the lantern, and it rises from the river.
9. **Publish the photo.** `syncFiles` copies the finished sizes to `public/`, the only folder that can be read. When a memory is hidden or deleted, the copies are removed.

## Three rules that always hold

| Rule | How it is kept |
|---|---|
| An unapproved memory never appears in public | Every public query goes through `publicRows`, which adds the status check. Only `move` can change a status |
| Events in any order, with repeats, give the same city | The state is "the newest event for each memory". An older or repeated number changes nothing |
| Two lanterns never share an anchor | A unique index in Postgres, not a check in code |

Property tests check the first two with random histories. The third is tested with requests at the same time, on real Postgres in CI.

## Coming back after a lost connection

Events in a district are numbered without gaps. The browser remembers the highest number it has without a hole (`SeenRange`). On return it says "I have up to 41", and the room sends 42 onwards. If the room no longer keeps that far back (it keeps 1000), it answers "reload".

## The camera and the address

The page address decides what the camera does. `/m/...` visits a lantern, `/` returns to the walk. Links, the Back button and the canvas therefore always agree. The camera itself is a small state machine (`shared/src/camera.ts`): path, flying, visiting, returning, roam. Every state can be interrupted.

## Loading the 3D city

The server sends text and a still picture first. Then the 3D code loads. A Web Worker (`scene/src/build.worker.ts`) builds each district from code, so the page never freezes. `Streamer` loads a district within 300 metres and drops it beyond 350.

If the 3D view cannot start, stops, or gets no answer from the graphics chip in 10 seconds, the still pictures take over and everything can still be read.

## Local and production

| Need | Locally | In production |
|---|---|---|
| Database | PGlite in `apps/web/.data` | Postgres with pgvector |
| Files, live connections, steps | Wrangler's simulation | Cloudflare |
| Email | Printed in the terminal | Resend |

The code is the same. Only `server/db/connect.ts` and `server/mail.ts` know the difference.
