# vincent-portfolio

Source for [vmd306.com](https://vmd306.com), Vincent Do's portfolio.

Built with Next.js 16 (App Router), React 19, and Tailwind CSS v4. The point
field behind the page is three.js through React Three Fiber, and every shape in
it is generated in code. The contact form sends mail through Resend. The site
runs on Cloudflare Workers through OpenNext.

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
  layout.tsx              metadata and fonts
  api/contact/route.ts    contact form endpoint (validation, rate limit, Resend)
  opengraph-image.tsx     social preview image
components/
  sections/               intro, featured work, experience, contact, readout
  profile/                the "How I work" section
  contact/                contact dialog provider and triggers
  three/                  the point field: canvas, shader, eligibility gate
  top-bar.tsx             fixed header
  scroll-reveal.tsx       fade-in on scroll
lib/
  content.ts              all copy on the page
  three/                  shape generators, section-to-shape wiring, device checks
scripts/verify-ui.mjs     browser checks with Puppeteer
public/                   résumé, favicon, headers for static files
```
