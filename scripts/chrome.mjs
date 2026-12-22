import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

/**
 * Starts the first Chrome found: $CHROME_PATH, then Chrome or Chrome for
 * Testing in /Applications, then /usr/bin. A Chrome installed into ./chrome
 * with `npx @puppeteer/browsers install chrome@stable` needs $CHROME_PATH.
 *
 * The flags give a machine without a GPU software WebGL2. The particle field
 * refuses that by default, hence `--ignore-gpu-blocklist`.
 */
const CANDIDATES = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);

export async function launchChrome() {
  const executablePath = CANDIDATES.find((p) => existsSync(p));
  if (!executablePath) {
    console.error(
      "No Chrome found. Set CHROME_PATH, or run:\n" +
        "  npx @puppeteer/browsers install chrome@stable",
    );
    process.exit(2);
  }
  return puppeteer.launch({
    executablePath,
    headless: "shell",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
}
