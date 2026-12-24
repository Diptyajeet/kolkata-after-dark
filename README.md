# Kolkata After Dark

Walk through a rainy 3D night in Kolkata where every lantern is a memory somebody left.

### [Visit the live city → kolkata-after-dark.vercel.app](https://kolkata-after-dark.vercel.app)

[![CI](https://github.com/Diptyajeet/kolkata-after-dark/actions/workflows/ci.yml/badge.svg)](https://github.com/Diptyajeet/kolkata-after-dark/actions/workflows/ci.yml)

[![A walk from the river to the pandal](docs/demo.gif)](https://kolkata-after-dark.vercel.app)

| Howrah | College Street | Kumartuli |
|---|---|---|
| ![Lanterns over the ghat](apps/web/public/stills/ghat-wide.webp) | ![A tram on a wet street](apps/web/public/stills/tram-wide.webp) | ![A lit puja pandal](apps/web/public/stills/pandal-wide.webp) |

## What works on the live site

| Feature | Live | On your computer |
|---|---|---|
| Walk the city in 12 stops, or roam freely | Yes | Yes |
| Read memories, search them and follow threads | Yes | Yes |
| See other visitors as paper boats | Yes | Yes |
| English and Bengali | Yes | Yes |
| Sign in and leave a memory with a photo or sound | Not open yet | Yes |
| Moderation, and new lanterns rising live | Not open yet | Yes |

The 40 memories in the city now are fiction, and each is labelled as a sample.

## What it does

- **A city drawn in code.** Three districts: Howrah Bridge and its ghat, College Street, and Kumartuli with a puja pandal.
- **Memories with care.** Each one can have a photo or up to one minute of sound. A person reads it before it is lit.
- **A live city.** An approved lantern rises on everyone's screen at once.
- **Search and threads.** Matching lanterns brighten. A thread joins related memories with light.
- **Works for everyone.** Everything in 3D is also a normal page. There are four graphics levels, and the lowest needs no 3D at all.
- **Your data stays yours.** Edit, hide, download or delete it at any time.

## How it fits together

```mermaid
flowchart LR
  B[Browser<br/>React, Three.js] -->|pages, forms| W[Next.js]
  B -->|upload with a signed link| E[Cloudflare Worker]
  B <-->|live events| R[Durable Object<br/>one per district]
  W -->|memory and event in one transaction| P[(Postgres)]
  W -->|signed events| E
  E --> R
  E --> F[(R2 files)]
  E --> J[Workflow] -->|one step at a time| W
```

| Part | Built with | Runs on |
|---|---|---|
| Website | Next.js 16, React 19, TypeScript, Tailwind CSS | Vercel |
| 3D city | Three.js (WebGPU, with WebGL 2 as fallback), React Three Fiber, GSAP | The browser |
| Data | Postgres with pgvector, Drizzle, Better Auth | Neon |
| Live events, files, background work | Durable Objects, R2, Workflows | Cloudflare |
| Tests | Vitest, fast-check, Playwright, axe | GitHub Actions |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) follows one memory through all of it.

## Run it yourself

You need Node 22 or newer. No accounts, database or Docker. It works offline after the install.

```powershell
npm install -g pnpm
git clone https://github.com/Diptyajeet/kolkata-after-dark.git
cd kolkata-after-dark
pnpm install
pnpm dev
```

Open http://localhost:3000. To moderate, sign in as `admin@kolkata.test`. The sign-in link is printed in the terminal.

| Command | What it does |
|---|---|
| `pnpm dev` | Runs everything locally |
| `pnpm build`, then `pnpm start` | Runs the production build locally |
| `pnpm test` | Unit, property and integration tests |
| `pnpm test:e2e` | Browser tests. Needs Chrome and a finished `pnpm build` |
| `pnpm typecheck`, `pnpm lint` | Code checks |
| `pnpm load`, `pnpm bench` | Load test, page speed and memory |

## Measured results

Taken on a laptop with an Intel Core Ultra 5 125H and integrated graphics. "Phone" means Chrome's simulation of a slow one. All results, including the weaker ones, are in [docs/BENCHMARKS.md](docs/BENCHMARKS.md).

| Measure | Where | Target | Result |
|---|---|---|---|
| Largest content shown (LCP), phone | Live site | under 2.5 s | 1.07 to 1.33 s |
| Layout shift (CLS), phone | Live site | under 0.1 | 0.002 at most |
| Slowest tap, phone | Live site | under 200 ms | 104 ms on the home page, 200 ms on a memory |
| Downloaded for the first 3D view | Live site | under 4 MB | 0.9 MB |
| Frames a second at Medium | Laptop | 60 | 60.0 in four views. 57.4 in the slowest view on WebGL 2 |
| Draw calls in the busiest view | Laptop | under 150 | 22 at Medium, 58 at High |
| Live connections held | Laptop | 200 | 200, none lost |

## Limitations

- Leaving a memory is not open on the live site until a sign-in method and file storage are added.
- It has not been tested on a real phone. Phone results come from Chrome's simulation, where the 3D view takes about 9 seconds to appear on slow mobile data. Text and a still picture come first.
- Photos lose all hidden data. Sound files are not re-encoded, so details inside a sound file may remain.
- Search by meaning is off until an embedding service is set. Search by word and by close spelling always works.
- The moderation page is in English only.
- The Bengali text should be read by a second fluent speaker.
- The city is an interpretation, not a map.

## More

[Architecture](docs/ARCHITECTURE.md) · [Graphics](docs/GRAPHICS.md) · [Decisions](docs/DECISIONS.md) · [Security](docs/SECURITY.md) · [Benchmarks](docs/BENCHMARKS.md) · [Study guide](docs/STUDY_GUIDE.md) · [Credits](docs/CREDITS.md) · [Visual log](docs/visual-log/README.md)
