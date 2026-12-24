# Progress

State on 24 December 2026.

| Milestone | State |
|---|---|
| M1. Style frame | Done |
| M2. District 1 | Done. Not deployed, steps are in `OWNER_TODO.md` |
| M3. Backend | Done |
| M4. Live city | Done. 200 connections held |
| M5. Search, threads, share images, Bengali | Done |
| M6. Districts 2 and 3 | Done. Memory is stable between districts |
| M7. Release | Done, except what needs the owner |

## Not done, or not proven

- Nothing is deployed, so nothing is proven on Vercel, Neon, Cloudflare or Resend. Locally the same Worker code runs in Wrangler.
- Google and GitHub sign-in, email delivery and search by meaning were never run, because they need keys.
- No real phone, and no screen reader used by a person. Automatic checks and a keyboard journey pass.
- Sounds were not judged by ear.
- The pages for the list, About, your memories and moderation had two visual rounds, not three. They are plain text pages.

## Where to continue

1. `docs/OWNER_TODO.md`, from the top.
2. The 3D view takes about 10 seconds on slow mobile data. Splitting the 3D code further is the next gain.
