# Notes

Working notes for this repo: what the page may claim, what's parked, and how
to check and deploy it. Notes from earlier versions are in git history, for
example `git show ff0f33c:V3_IMPLEMENTATION_NOTES.md`.

## Content rules

All copy is in `lib/content.ts`, and `public/resume.pdf` is the source of
truth. When the résumé changes, update `content.ts` to match. Every number
should be defensible and appear once on the page.

These facts have been mixed up before:

- **Chess AI.** The card describes the current model: a 15.1M-parameter
  SE-ResNet trained on ~393M Stockfish-evaluated Lichess positions, playing
  with MCTS in the live app. The ResNet–LSTM, the alpha-beta search, and the
  60× per-epoch speedup belong to an older version.
- **Airport routing.** The deployed service has 500 airports and 16,379
  routes. The 1,650+ rps and p99 <120 ms come from three 15-second local load
  tests on a 986-airport graph. Say which is which.
- **Boeing 1.5×.** A partner system sustained 1.5× its required throughput.
  It isn't a speedup, so keep "spec" next to it.

Northrop Grumman:

- Describe the work the way the résumé does. Keep it generic: no program,
  customer, or platform names, and nothing about what the hardware is for.
- Don't claim firmware or FPGA-logic work, results that weren't measured, or
  a size for the SDK.
- The peer-review defect finding stays on the résumé, not the site.

Wording:

- Skill labels say how a tool is used: "FPGA-based hardware" and
  "CUDA-backed training", not bare "FPGA" or "CUDA", which read as RTL design
  and kernel writing. No "BSP".
- Role cards link only to third-party pages that name Vincent.
- Voice: first person, plain, and specific. No em-dash asides, no closing
  one-liners, no lists of three.
- The titles stay as written, including "Neural network" and "Iteration until
  imperfection".

## Parked

- **Relocation.** Hidden for now. To show it, uncomment the Relocation
  readout in `lib/content.ts` and change `Based in {site.location}.` to
  `Based in {site.location}, open to relocation.` in
  `components/sections/contact-section.tsx`. Do both together.
- **Helium Hydride Visualizer.** A finished project, held back until it's
  ready to show. Its media is in `held-back/projects/heh-*` (gitignored, and
  outside `public/` so no build uploads it). To ship it, move the media to
  `public/projects/` (`public/_headers` already has a cache rule for it) and
  add a card to `projects` or a line next to `profile.alsoBuilt`. Links:
  https://helium-hydride-visualizer.vercel.app and
  https://github.com/vincentdo1/helium-hydride-visualizer
- **Expedia's field shape** (`handset` in `lib/three/shapes.ts`) is the
  weakest of the shapes, and its artwork could be redone.
- **No closing stage.** A full-screen closing section was built and removed
  twice, so ask before adding one. The `tree` shape made for it, and the
  unused `network` and `mesh` shapes, are in
  `git show ff0f33c:lib/three/shapes.ts`.

## Known issues

- The airport demo's API (`airport-routing-vmd306.fly.dev`) wasn't responding
  on 2026-12-05. The demo page loads, but route search fails until the Fly.io
  app is running again.

## Checks

```bash
npm run dev             # http://localhost:3002
npm run lint
npx tsc --noEmit
npm run format:check
npm run verify:ui       # browser checks against the dev server
```

`verify:ui` doesn't find the Puppeteer Chrome in `chrome/` on its own, so set
`CHROME_PATH` first:

```bash
export CHROME_PATH="$PWD/chrome/mac_arm-152.0.7977.42/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
```

Running `next dev` from an AI coding agent writes `AGENTS.md` and `CLAUDE.md`
into the repo root. Delete them rather than committing them.

## Deploy

- Cloudflare Workers Builds deploys the production branch (currently `v3`)
  on push. `npm run preview` runs the same Worker locally on port 8787.
- "No targets deployed" in the deploy log is expected: the vmd306.com custom
  domain is attached in the Cloudflare dashboard, not in `wrangler.jsonc`.
  Check a deploy at `https://vmd306.com/?cb=<anything>`, since workers.dev is
  off.
- Security headers are set twice: `next.config.ts` covers rendered responses
  and `public/_headers` covers static files. Change them together.
- The Worker must stay under 3 MiB gzipped on the free plan. It was about
  2.5 MiB in December 2026.
- The contact form needs `RESEND_API_KEY` (see `.env.example`). A Cloudflare
  rate-limiting rule on `/api/contact` is the main abuse protection, and the
  route adds a small per-isolate limit.
- `package.json` overrides `terser` to ^5.51.4 because OpenNext's
  `@node-minify/terser` pins 5.46.0, which `npm audit` flags. Remove the
  override once OpenNext ships a newer pin.
