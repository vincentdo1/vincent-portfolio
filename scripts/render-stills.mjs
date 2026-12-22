#!/usr/bin/env node
/**
 * Renders public/field/<shape>.webp, the pictures that stand in for the
 * particle field when it's off. Run it again after changing a shape:
 *
 *   npm run dev
 *   node scripts/render-stills.mjs            # or name some: ... knight dna
 */
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { launchChrome } from "./chrome.mjs";
import { SECTIONS } from "./sections.mjs";

const URL = process.env.URL ?? "http://localhost:3002/";
const OUT = new globalThis.URL("../public/field/", import.meta.url).pathname;

// The shapes reach a little past their slot, so the picture does too.
// `.field-still` in globals.css scales it back up by the same 1.25, and blends
// away the black: a picture with real transparency is three times the size.
const SLOT = 640;
const SIZE = 800;
const VIEW = { width: 1000, height: 1400 };
const SCALE = 1.5;

async function shoot(browser, section) {
  const page = await browser.newPage();
  // narrower than `lg`, so every shape is in its own slot
  await page.setViewport({ ...VIEW, deviceScaleFactor: SCALE });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem("motion", "paused");
    // all the points, however few cores this machine has
    Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 });
  });
  await page.goto(URL, { waitUntil: "load" });
  await page.addStyleTag({
    content: `
      :root { --background: #000 !important; }
      html { scroll-behavior: auto !important; }
      body * { visibility: hidden !important; }
      canvas { visibility: visible !important; }
      [data-shot] { position: fixed !important; margin: auto !important;
        inset: 0 !important; width: ${SLOT}px !important;
        height: ${SLOT}px !important; }`,
  });
  await page.evaluate((id) => {
    const el = document.getElementById(id);
    el.querySelector("[data-field-slot]").dataset.shot = "";
    el.scrollIntoView({ block: "center" });
  }, section);
  await page.waitForFunction(
    () => document.documentElement.dataset.field === "on",
  );
  await new Promise((done) => setTimeout(done, 3500));
  const png = await page.screenshot();
  await page.close();
  return png;
}

/** Clear in the middle and black at the edge. */
const VIGNETTE = Buffer.from(
  `<svg width="${SIZE}" height="${SIZE}">
    <radialGradient id="g">
      <stop offset="0.68" stop-opacity="0"/>
      <stop offset="1"/>
    </radialGradient>
    <rect width="100%" height="100%" fill="url(#g)"/>
  </svg>`,
);

mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const queue = Object.entries(SECTIONS).filter(
  ([shape]) => only.length === 0 || only.includes(shape),
);
// one browser per lane: a tab in the background doesn't draw
await Promise.all(
  [1, 2, 3].map(async () => {
    const browser = await launchChrome();
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [shape, section] = next;
      const picture = await sharp(await shoot(browser, section))
        .extract({
          left: (SCALE * (VIEW.width - SIZE)) / 2,
          top: (SCALE * (VIEW.height - SIZE)) / 2,
          width: SCALE * SIZE,
          height: SCALE * SIZE,
        })
        .resize(SIZE)
        .toBuffer();
      const { size } = await sharp(picture)
        // the stars run past any frame, so theirs fades out
        .composite(shape === "scatter" ? [{ input: VIGNETTE }] : [])
        .webp({ quality: 45, effort: 6 })
        .toFile(`${OUT}${shape}.webp`);
      console.log(shape, `${(size / 1024).toFixed(0)} KB`);
    }
    await browser.close();
  }),
);
