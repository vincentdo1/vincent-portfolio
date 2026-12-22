/**
 * Gives each prerendered page its Content-Security-Policy. `npm run build`
 * runs this after `next build`.
 *
 * Next puts inline scripts in every page, and a policy that allows them all
 * ('unsafe-inline') stops very little. This one allows each by the hash of its
 * text. It's stored with the page, in the .meta file whose headers `next
 * start` and the Worker both send, and not in next.config.ts, because the
 * hashes fit only this copy of the HTML: a page the Worker has to render
 * again has different scripts. That page goes out without a policy, which is
 * better than one that stops its JavaScript.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// `next start` reads the first, and the Cloudflare build copies the second.
const FOLDERS = [
  ".next/server/app",
  ".next/standalone/.next/server/app",
].filter(existsSync);

const policy = (hashes) =>
  [
    "default-src 'none'",
    // Cloudflare adds its Web Analytics script to the page from this host
    `script-src 'self' https://static.cloudflareinsights.com ${hashes.join(" ")}`,
    // React writes style attributes into the HTML
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

for (const folder of FOLDERS)
  for (const page of readdirSync(folder, { recursive: true })) {
    if (!page.endsWith(".html")) continue;
    const html = readFileSync(join(folder, page), "utf8");
    const hashes = [...html.matchAll(/<script\b([^>]*)>([^]*?)<\/script>/g)]
      // files are covered by 'self', and structured data never runs
      .filter(([, attributes]) => !/\ssrc=|\/ld\+json"/.test(attributes))
      .map(
        ([, , text]) =>
          `'sha256-${createHash("sha256").update(text).digest("base64")}'`,
      );

    const file = join(folder, page.replace(/html$/, "meta"));
    const meta = JSON.parse(readFileSync(file, "utf8"));
    meta.headers["content-security-policy"] = policy([...new Set(hashes)]);
    writeFileSync(file, JSON.stringify(meta, null, 2));
    console.log(`${file}: policy with ${hashes.length} inline scripts`);
  }
