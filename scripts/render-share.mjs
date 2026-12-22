#!/usr/bin/env node
/**
 * Renders the pictures other sites and devices show for this one:
 *
 *   public/card.jpg              the preview when someone shares the link
 *   public/apple-touch-icon.png  the home screen and Safari's bookmarks
 *   public/favicon.ico           browsers that can't use icon.svg
 *
 * Run it again after changing the globe, the fonts, or public/icon.svg:
 *
 *   npm run dev
 *   node scripts/render-share.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { launchChrome } from "./chrome.mjs";

const URL = process.env.URL ?? "http://localhost:3002/";
const OUT = new globalThis.URL("../public/", import.meta.url).pathname;
const CARD = { width: 1200, height: 630 };

const css = `
  html { scroll-behavior: auto !important; }
  body * { visibility: hidden !important; }
  canvas, .card, .card * { visibility: visible !important; }
  [data-shot] { position: fixed !important; margin: 0 !important;
    left: 676px !important; top: 82px !important;
    width: 466px !important; height: 466px !important; }
  .card { position: fixed; inset: 0; z-index: 99; padding: 60px 72px 64px;
    background: linear-gradient(90deg, var(--background) 34%, transparent 58%); }
  .card strong { display: block; margin-left: -6px; text-transform: uppercase;
    font: 800 212px/0.84 var(--font-big-shoulders); }
  .card p { margin: 30px 0 0; font: 400 30px/1.4 var(--font-space-grotesk); }
  .card small { position: absolute; bottom: 64px; color: var(--primary);
    font: 500 24px/1 var(--font-jetbrains-mono); letter-spacing: 0.04em; }`;

const html = `
  <strong>Vincent<br>Do</strong>
  <p>Software engineer in Chicago</p>
  <small>vmd306.com</small>`;

async function card() {
  const browser = await launchChrome();
  const page = await browser.newPage();
  await page.setViewport(CARD);
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem("motion", "paused");
    // all the points, however few cores this machine has
    Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 });
  });
  await page.goto(URL, { waitUntil: "load" });
  await page.addStyleTag({ content: css });
  await page.evaluate((content) => {
    const work = document.getElementById("airport-routing");
    work.querySelector("[data-field-slot]").dataset.shot = "";
    work.scrollIntoView({ block: "center" });
    const overlay = document.createElement("div");
    overlay.className = "card";
    overlay.innerHTML = content;
    document.body.append(overlay);
  }, html);
  await page.waitForFunction(
    () => document.documentElement.dataset.field === "on",
  );
  await new Promise((done) => setTimeout(done, 3500));
  await sharp(await page.screenshot())
    .jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true })
    .toFile(`${OUT}card.jpg`);
  await browser.close();
}

const icon = readFileSync(`${OUT}icon.svg`, "utf8");
const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: 72 * (size / 32) * 4 })
    .resize(size)
    .png({ compressionLevel: 9 })
    .toBuffer();

/** iOS rounds the corners itself and paints transparent ones black. */
async function touchIcon() {
  const square = icon.replace(/M0 0h25[^"]*/, "M0 0h32v32H0z");
  writeFileSync(`${OUT}apple-touch-icon.png`, await png(square, 180));
}

/** An .ico is a six-byte header, sixteen bytes per picture, then the PNGs. */
async function favicon() {
  const sizes = [16, 32, 48];
  const pictures = await Promise.all(sizes.map((size) => png(icon, size)));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  pictures.forEach((picture, i) => {
    const entry = 6 + 16 * i;
    head[entry] = head[entry + 1] = sizes[i];
    head.writeUInt16LE(1, entry + 4);
    head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(picture.length, entry + 8);
    head.writeUInt32LE(offset, entry + 12);
    offset += picture.length;
  });
  writeFileSync(`${OUT}favicon.ico`, Buffer.concat([head, ...pictures]));
}

await Promise.all([card(), touchIcon(), favicon()]);
