# Notes

Working notes for this repo: what the page may claim, what's parked, how the
less obvious parts work, and how to check and deploy it. Notes from earlier
versions are in git history, for example
`git show ff0f33c:V3_IMPLEMENTATION_NOTES.md`.

## Content rules

All copy is in `lib/content.ts`, and `public/resume.pdf` is the source of
truth. When the résumé changes, update `content.ts` to match. Every number
should be defensible and appear once on the page.

These facts have been mixed up before:

- **Chess AI.** The card describes the current model: a 15.1M-parameter
  SE-ResNet trained on ~393M Stockfish-evaluated Lichess positions, playing
  with MCTS in the live app. The ResNet–LSTM, the alpha-beta search, and the
  60× per-epoch speedup belong to an older version.
- **Airport routing.** The live demo runs the C++ engine in the browser, as
  WebAssembly, on 500 airports and 16,379 routes. No server is deployed. The
  1,650+ rps and p99 <120 ms are the server's, from three 15-second local load
  tests on a 986-airport graph. Say which is which.
- **Boeing 1.5×.** A partner system sustained 1.5× its required throughput.
  It isn't a speedup, so keep "spec" next to it.
- **The two demos on the page.** The puzzle asks the hosted ResNet. When it
  doesn't answer, a small MCTS with random playouts in the browser solves it
  instead, and that one isn't the ResNet. The page always says which of the two
  answered, so keep that. The route finder has the live demo's 500 airports,
  routes, and two searches, but it's a rewrite in TypeScript and not the C++
  engine. The time it shows says nothing about the engine or the server.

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
  add it to `projects` (see "A third project") or as a line next to
  `profile.alsoBuilt`. Links:
  https://helium-hydride-visualizer.vercel.app and
  https://github.com/vincentdo1/helium-hydride-visualizer
- **No closing stage.** A full-screen closing section was built and removed
  twice, so ask before adding one. The `tree` shape made for it, and the
  unused `network` and `mesh` shapes, are in
  `git show ff0f33c:lib/three/shapes.ts`.
- **A third project.** `components/sections/featured-work.tsx` lays out two by
  name, each beside its demo. A third needs an `<article>` of its own there.

## How it works

**Big monitors** get the laptop layout, scaled. Past 1512x860 the root font size
grows with the window, and every section's column (`max-w-page`) keeps the same
share of the width. Both are in `app/globals.css`. Use rem and not px for sizes,
or they won't grow.

**The particle field** is one WebGL2 canvas behind the page, written by hand in
`lib/field/renderer.ts` (about 43 KB gzipped, airport data included).

- A section registers a shape, and the field draws it over that section's
  `[data-field-slot]` element. `lib/field/registry.ts` explains the rest. To
  move a shape, move its slot.
- To add or swap a shape: write it in `lib/field/shapes.ts`, put its name in
  `lib/field/order.ts` where it falls on the page, give it a style in
  `renderer.ts`, and render its picture with `scripts/render-stills.mjs`.
- It draws fewer points when frames are slow, and comes to rest after 20
  seconds without input.
- It never loads for visitors who asked for reduced motion or less data, or
  whose WebGL would run on the CPU. They get the pictures in `public/field/`
  and working demos. Headless Chrome without a GPU is one of them, so a
  Lighthouse score there is for the page with pictures. The scripts here get
  the field anyway, see `scripts/chrome.mjs`.
- The pause button is there for WCAG 2.2.2, which wants a way to stop anything
  that moves by itself for more than five seconds.

**The chess puzzle** asks `/api/chess`, and the Worker asks the server behind
the chess demo, which is `backend/app.py` in the playable-chess-AI repo.

- The route takes how many moves are left, not a position. White can only face
  two positions in this puzzle, and those are all it will ask about. For a new
  puzzle, change `puzzle` in `lib/content.ts` and `POSITIONS` in
  `lib/chess/resnet.ts`; the tests say what doesn't fit.
- Cloudflare keeps each answer for a day in each of its locations. A visitor
  whose location has none can wait for the server, so the page asks as soon as
  the board comes into view.
- After 3.5 seconds, or if the server fails, the browser's own search takes
  over. The Worker's log says why: look for `[chess]`.
- The bars need `mcts_visits` in the server's reply. Without it the page still
  shows the move, and asks again after ten minutes instead of a day.
- `CHESS_LIMIT` in `wrangler.jsonc` caps how often one visitor's questions
  reach the server (10 a minute).

**The airport data** in `lib/airports/data.ts` is generated by
`scripts/build-globe-data.mjs` from the airports-paths repo. It comes from
OpenFlights under the Open Database License, so the credit under the route
finder has to stay. `tests/airports.test.ts` checks its answers against ones
from the C++ engine.

**The Content-Security-Policy** is in `scripts/csp.mjs`, which `npm run build`
runs after `next build`. It allows each inline script by hash and nothing else
from outside, apart from Cloudflare Web Analytics. Don't add a policy to
`next.config.ts`: it would replace this one. To use a new outside service,
add its host here.

Cloudflare's bot protection also adds a script to the live page, a different
one each time. `worker.mjs` puts a fresh nonce in the policy of every page, and
Cloudflare copies it onto that script. Only the Worker does this, so it doesn't
show in `npm start`. After a deploy, look at the live page's console once: a
"Content Security Policy" error there means Cloudflare added something the
policy doesn't know.

**The contact form** checks a message in this order: same origin, size, the
fields, disposable addresses, how many this visitor has sent, whether the
domain takes mail, then one call to Resend. The rules are in `lib/contact.ts`.
Three limits stack: the rule on `/api/contact` in the Cloudflare dashboard,
`CONTACT_LIMIT` in `wrangler.jsonc` (5 a minute), and 5 in ten minutes per
isolate.

## Checks

```bash
npm run dev             # http://localhost:3002
npm run format:check
npm run lint
npm test                # needs Node 22.18 or later
npm run build           # type-checks too
npm run verify:ui       # browser checks against the dev server
```

GitHub Actions runs all but the last on every push. `verify:ui` takes a few
minutes. Name some sections to run only those, and point it at a production
build to check the content policy too, which `npm run dev` doesn't have:

```bash
npm run build && npm start        # in another terminal, on port 3000
URL=http://localhost:3000/ npm run verify:ui -- demos policy 390x844
```

`verify:ui` doesn't find the Puppeteer Chrome in `chrome/` on its own, so set
`CHROME_PATH` first:

```bash
export CHROME_PATH="$PWD/chrome/mac_arm-152.0.7977.42/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
```

Running `next dev` from an AI coding agent writes `AGENTS.md` and `CLAUDE.md`
into the repo root. Delete them rather than committing them.

Some files in `public/` are made by scripts that photograph the page, so run
them again after changing what they show:

```bash
node scripts/render-stills.mjs     # public/field/, after changing a shape
node scripts/render-share.mjs      # the link preview, favicon.ico, touch icon
```

## Deploy

- Cloudflare Workers Builds deploys the production branch (currently `v4`)
  on push. `npm run preview` runs the same Worker locally on port 8787.
- "No targets deployed" in the deploy log is expected: the vmd306.com custom
  domain is attached in the Cloudflare dashboard, not in `wrangler.jsonc`.
  Check a deploy at `https://vmd306.com/?cb=<anything>`, since workers.dev is
  off.
- The Worker answers `/` with the HTML from the build instead of rendering it
  for each visitor. `opennextjs-cloudflare deploy` uploads that HTML, and so
  does plain `wrangler deploy`, which hands over to it. If the page comes back
  without `x-opennext-cache: HIT`, it wasn't uploaded: the page still works,
  but it's slower and has no Content-Security-Policy.
- The other security headers are set twice: `next.config.ts` covers rendered
  responses and `public/_headers` covers static files. `npm test` fails if
  they differ.
- The Worker must stay under 3 MiB gzipped on the free plan. It was about
  1.8 MiB in December 2026.
- The contact form needs `RESEND_API_KEY` (see `.env.example`).
- `package.json` overrides `terser` to ^5.51.4 because OpenNext's
  `@node-minify/terser` pins 5.46.0, which `npm audit` flags. Remove the
  override once OpenNext ships a newer pin.
