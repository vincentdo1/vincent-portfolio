# vincent-portfolio

Source for [vmd306.com](https://vmd306.com), Vincent Do's portfolio.

Built with Next.js 16 (App Router), React 19, and Tailwind CSS v4. The point
field behind the page is hand-written WebGL2, and every shape in it is
generated in code. The route finder runs in the browser, and the chess puzzle
asks the ResNet from the chess project. The contact form sends mail through
Resend. The site runs on Cloudflare Workers through OpenNext.

## Run it

```bash
npm install
cp .env.example .env.local   # add RESEND_API_KEY to send contact mail
npm run dev                  # http://localhost:3002
```

[`NOTES.md`](NOTES.md) covers checks, deploys, and the rules for editing the
content.

## Layout

```
app/
  page.tsx                the page and its footer
  not-found.tsx           the 404 page
  layout.tsx              metadata and fonts
  api/contact/route.ts    contact form endpoint
  api/chess/route.ts      asks the chess server about the puzzle
components/
  sections/               intro, featured work, experience, contact
  profile/                the "How I work" section
  work/                   the chess puzzle and the route finder
  contact/                contact dialog provider and triggers
  field/                  puts the point field on the page
  top-bar.tsx             fixed header
lib/
  content.ts              all copy on the page
  field/                  the point field: shapes, renderer, placement
  airports/               the route graph and its two searches
  chess/                  the rules of chess, a small MCTS, and the
                          questions for the chess server
  contact.ts              what the contact form accepts
worker.mjs                what runs on Cloudflare: OpenNext's Worker, plus a
                          nonce in each page's content policy
scripts/                  browser checks, the build's content policy, and
                          the files generated into lib/ and public/
tests/                    unit tests
public/                   résumé, icons, pictures, headers for static files
```

## Data

The airports and routes come from [OpenFlights](https://openflights.org/data),
under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
The globe's land is from [Natural Earth](https://www.naturalearthdata.com).
The display font, Big Shoulders, is under the SIL Open Font License
([`app/fonts/OFL.txt`](app/fonts/OFL.txt)).
