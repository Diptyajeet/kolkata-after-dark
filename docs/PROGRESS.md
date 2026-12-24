# Progress

State on 25 December 2026. Live at https://kolkata-after-dark.vercel.app

| Milestone | State |
|---|---|
| M1. Style frame | Done |
| M2. District 1 | Done |
| M3. Backend | Done |
| M4. Live city | Done. 200 connections held |
| M5. Search, threads, share images, Bengali | Done |
| M6. Districts 2 and 3 | Done. Memory is stable between districts |
| M7. Release | Live for reading. Leaving memories opens when the owner adds a sign-in method |

## Not done, or not proven

- Live and tested: the walk, reading, search, share images and live connections, on Vercel, Neon and Cloudflare.
- Not live yet: signing in, leaving a memory, moderation, photos and sounds. They need a sign-in method and Cloudflare R2. They pass every test locally.
- Google and GitHub sign-in, email delivery and search by meaning were never run, because they need keys.
- No real phone, and no screen reader used by a person. Automatic checks and a keyboard journey pass.
- Sounds were not judged by ear.
- The pages for the list, About, your memories and moderation had two visual rounds, not three. They are plain text pages.

## Where to continue

1. `docs/OWNER_TODO.md`, from the top.
2. The 3D view takes about 10 seconds on slow mobile data. Splitting the 3D code further is the next gain.
