# Kolkata After Dark

Walk through a rainy 3D night in Kolkata where every lantern is a memory somebody left.

![A walk from the river to the pandal](docs/demo.gif)

**Live site:** not deployed yet. [docs/OWNER_TODO.md](docs/OWNER_TODO.md) has the steps.

## What it does

- **A walk in 12 stops** through three districts: Howrah Bridge and its ghat, College Street, and Kumartuli with a puja pandal. Scroll to walk, or roam freely.
- **Leave a memory** in English or Bengali, with a photo or a sound of up to one minute. A person reads each one before it is lit.
- **A live city.** New lanterns rise on other people's screens as they are approved. Other visitors float past as paper boats.
- **Search and threads.** Matching lanterns brighten. A thread joins related memories with light.
- **Works for everyone.** Everything in 3D is also a normal page. There are four graphics levels, and the lowest needs no 3D at all.
- **Your data stays yours.** Edit, hide, download or delete it at any time.

The 40 memories in the city now are fiction, and each is labelled as a sample.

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

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) follows one memory through all of it.

## Quick start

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

Laptop with an Intel Core Ultra 5 125H and integrated graphics, 24 December 2026. Commands and all results, including the weaker ones, are in [docs/BENCHMARKS.md](docs/BENCHMARKS.md).

| Measure | Target | Result |
|---|---|---|
| Frames a second at Medium | 60 | 60.0 in four views. 57.4 in the slowest view on WebGL 2 |
| Largest content shown (LCP), simulated phone | under 2.5 s | 0.90 to 1.44 s |
| Layout shift (CLS) | under 0.1 | 0.001 at most |
| Slowest tap, simulated phone | under 200 ms | 176 ms |
| Downloaded for the first 3D view | under 4 MB | 0.9 MB |
| Draw calls in the busiest view | under 150 | 22 at Medium, 58 at High |
| Live connections held | 200 | 200, none lost |

## Limitations

- It has not been tested on a real phone. Phone results come from Chrome's simulation, where the 3D view takes about 10 seconds to appear on slow mobile data. Text and a still picture come first.
- Photos lose all hidden data. Sound files are not re-encoded, so details inside a sound file may remain.
- Search by meaning is off until an embedding service is set. Search by word and by close spelling always works.
- The moderation page is in English only.
- The Bengali text should be read by a second fluent speaker before launch.
- The city is an interpretation, not a map.

## More

[Architecture](docs/ARCHITECTURE.md) · [Graphics](docs/GRAPHICS.md) · [Decisions](docs/DECISIONS.md) · [Security](docs/SECURITY.md) · [Benchmarks](docs/BENCHMARKS.md) · [Study guide](docs/STUDY_GUIDE.md) · [Credits](docs/CREDITS.md) · [Visual log](docs/visual-log/README.md)
