# Study guide

For reading the code and explaining it to somebody else.

## Reading order

| | File | Look for |
|---|---|---|
| 1 | `packages/shared/src/memory.ts` | What a memory is, and which status may follow which |
| 2 | `packages/shared/src/city.ts` | Why events can arrive in any order |
| 3 | `packages/shared/src/domain.test.ts` | The rules, written as tests |
| 4 | `apps/web/src/server/db/migrations/0001_start.sql` | Tables, and the unique index on anchors |
| 5 | `apps/web/src/server/memories.ts` | The heart of the server: public reading, `move`, `decide`, the outbox |
| 6 | `apps/web/src/server/http.ts` | One wrapper that makes every route safe |
| 7 | `apps/web/src/server/pipeline.ts` | Steps that can repeat |
| 8 | `apps/edge/src/index.ts`, `room.ts`, `process.ts` | Files, live rooms, retries |
| 9 | `apps/web/src/lib/store.ts`, `live.ts` | State in the browser, and reconnecting |
| 10 | `apps/web/src/components/city-shell.tsx` | How the address, the page and the canvas meet |
| 11 | `packages/scene/src/CityCanvas.tsx` | The frame loop |
| 12 | `packages/scene/src/paper.ts`, `materials.ts` | Shapes and shaders |
| 13 | `packages/scene/src/path.ts`, `director.ts`, `stage.ts` | Camera, and loading districts |

A good exercise: leave a memory locally, approve it, and follow it through these files.

## 25 questions

**Data and correctness**

1. **How do you stop two people from taking the same place?**
   A unique index in Postgres. Checking first in code leaves a gap in which both checks pass. `createMemory` in `server/memories.ts` turns the database error into "taken".

2. **What is the outbox pattern, and why use it here?**
   Approval must change the database and tell the live room. Those are two systems, so one can fail alone. The event is saved in the same transaction as the approval and sent afterwards. See `decide` and `flushOutbox` in `server/memories.ts`.

3. **An event may be sent twice. Why is that safe?**
   Each event has a number. The room ignores a number it already stored (`publish` in `room.ts`), and the browser ignores one it has seen (`applyEvent` in `shared/src/city.ts`).

4. **How can events arrive in the wrong order and still give the right city?**
   For each memory, only the event with the highest number counts. A late, older event changes nothing. A property test shuffles and repeats events to prove it.

5. **How does a browser know what it missed?**
   Numbers have no gaps. `SeenRange` keeps the highest number below which nothing is missing. After reconnecting, the browser sends that number.

6. **How do the numbers stay without gaps when two approvals happen together?**
   `publish` in `server/memories.ts` adds one to the district's row inside the transaction. The row is locked until the transaction ends, so the second waits. A cancelled transaction gives its number back. A Postgres sequence would not.

7. **How are you sure that an unapproved memory is never public?**
   All public queries use `publicRows`, which adds the status check. Only `move` changes a status. A test runs random actions and compares every public answer with the real state.

8. **Why does `cityOf` use "repeatable read"?**
   It reads the event number and the lanterns with two queries. An approval between them would give a number that does not match the list. This level gives both queries the same moment.

**Background work**

9. **What makes a step safe to repeat?**
   `runStep` records each finished step and skips it next time. Each step also writes the same result to the same place, so stopping half way does no harm. See `server/pipeline.ts`.

10. **Which failures are tried again?**
    Failures outside our control, such as storage that does not answer. A broken file is a `BadFile`: it stops at once, because it will still be broken next time. `process.ts` turns that into `NonRetryableError`.

11. **Why does the Workflow call the website and not do the work itself?**
    The free Worker plan allows 10 ms of processor time, too little for photos. The Workflow counts, waits and tries again. The website does the work.

12. **How does a photo become public, and private again?**
    `syncFiles` in `server/files.ts` compares the database with the files and corrects the difference. It can run at any time, so a failed run is repaired by the next.

**Live connections**

13. **Why Durable Objects?**
    Each district is one object with one thread, so everybody in it meets in one place. No separate message system is needed.

14. **What is hibernation?**
    The object can leave memory while connections stay open, so quiet rooms cost nothing. That is why each visitor's data is stored with the connection (`serializeAttachment` in `room.ts`) and not in a variable.

15. **How do you stop somebody from flooding a room?**
    A token for three minutes, an `Origin` check, 512 bytes a message and 60 messages in 10 seconds. Boat positions are sent on at most every 400 ms, however many people move.

**Security**

16. **What does `route()` give you?**
    It makes the checks impossible to forget: origin, sign-in, role, limit, input. A new route must say who may use it, or it does not compile. See `server/http.ts`.

17. **Why answer "not found" and not "forbidden"?**
    "Forbidden" tells a stranger that the item exists.

18. **How do you handle an uploaded file you cannot trust?**
    The link is signed for one name, type and size. The type is read from the bytes with `sniff`. The photo is drawn again from pixels, which removes hidden data. It is served from another origin.

**Search**

19. **How does search work in two languages?**
    Text is split into words in JavaScript, the same way for memories and questions. Results come from whole words, close spellings, thread titles and, when a model is set, meaning.

20. **How do you join lists with different scores?**
    Reciprocal rank fusion. Only the position counts: each list gives 1 / (60 + position). Scores of different kinds never need comparing. See `fuse` in `shared/src/search.ts`.

**Graphics**

21. **How can thousands of lanterns be cheap?**
    Instancing. The shape is sent once with a list of positions, so they take two draw calls. Flicker is calculated in the shader. See `scene/src/lanterns.ts`.

22. **How do lights reflect in a wet road without ray tracing?**
    For each wet pixel, the reflected eye ray is compared with the direction to 20 lamps. Being strict sideways and loose up and down gives long columns. See `streaks` in `materials.ts`.

23. **Why must the frame loop not use React state?**
    A state change makes React compare components, 60 times a second. `useFrame` in `CityCanvas.tsx` changes objects directly. React is told only about real events, such as "arrived".

24. **How does the page stay smooth while a district loads?**
    `build.worker.ts` builds shapes in another thread and hands over the memory without copying. `Streamer` in `stage.ts` adds one district at a time, and drops it farther away than it loads, so it does not flicker at the edge.

25. **Tell me about a bug that was hard to find.**
    The city sometimes never started in tests, on a different test each time. The first idea, two windows at once, was wrong: it still happened with one. Traces showed pages from earlier tests still open and drawing. A small experiment settled it: 0 of 27 loads failed with pages closed, and 2 of 9 with pages left open. The browser never answered the request for the graphics chip. The tests now close their pages, and the product has a limit of ten seconds, because a real visitor could meet the same thing. See `START_LIMIT` in `CityCanvas.tsx`.
