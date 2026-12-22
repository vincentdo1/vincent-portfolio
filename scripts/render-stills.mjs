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

const URL = process.env.URL ?? "http://localhost:3002/";
const OUT = new globalThis.URL("../public/field/", import.meta.url).pathname;

// The shapes reach a little past their slot, so the picture does too.
// `.field-still` in globals.css scales it back up by the same 1.25.
const SLOT = 640;
const SIZE = 800;
const VIEW = { width: 1000, height: 1400 };
const SCALE = 1.5;
const BACKGROUND = [6, 11, 7]; // --background

/** Which section draws each shape. */
const SECTIONS = {
  scatter: "intro",
  brain: "chess-engine",
  globe: "airport-routing",
  chip: "northrop-grumman",
  rocket: "boeing",
  handset: "expedia-group",
  dna: "uw-madison",
  knight: "profile",
};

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

/**
 * Crops the picture out and swaps the page's background for transparency. Each
 * pixel becomes the least opaque colour that looks the same over it.
 */
async function cutOut(png, fade) {
  const { data, info } = await sharp(png)
    .extract({
      left: ((VIEW.width - SIZE) / 2) * SCALE,
      top: ((VIEW.height - SIZE) / 2) * SCALE,
      width: SIZE * SCALE,
      height: SIZE * SCALE,
    })
    .resize(SIZE)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    const over = BACKGROUND.map((b, c) => data[i * 3 + c] - b);
    let alpha = Math.max(0, ...over.map((v, c) => v / (255 - BACKGROUND[c])));
    if (alpha > 0)
      BACKGROUND.forEach((b, c) => {
        out[i * 4 + c] = Math.max(0, Math.min(255, b + over[c] / alpha));
      });
    if (fade) {
      const x = (i % info.width) / info.width - 0.5;
      const y = Math.floor(i / info.width) / info.height - 0.5;
      const edge = (0.5 - Math.hypot(x, y)) / 0.16;
      alpha *= Math.max(0, Math.min(1, edge));
    }
    out[i * 4 + 3] = Math.round(alpha * 255);
  }
  return sharp(out, {
    raw: { width: info.width, height: info.height, channels: 4 },
  });
}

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
      // the stars run past any frame, so theirs fades out
      const picture = await cutOut(
        await shoot(browser, section),
        shape === "scatter",
      );
      const { size } = await picture
        .webp({ quality: 50, alphaQuality: 50, effort: 6 })
        .toFile(`${OUT}${shape}.webp`);
      console.log(shape, `${(size / 1024).toFixed(0)} KB`);
    }
    await browser.close();
  }),
);
