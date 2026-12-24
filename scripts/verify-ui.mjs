#!/usr/bin/env node
/**
 * Browser checks for the page: layout, clipping, focus, demos, and fallbacks,
 * which static checks can't catch.
 *
 *   npm run dev                 # or `npm start` against a prod build
 *   npm run verify:ui           # all of it
 *   npm run verify:ui -- demos 390x844    # only sections with these in the name
 *
 * It takes a few minutes, so running two or three slices at once helps.
 * Chrome comes from scripts/chrome.mjs. The target defaults to
 * http://localhost:3002 and honours $URL.
 */
import sharp from "sharp";
import { launchChrome } from "./chrome.mjs";
import { SECTIONS } from "./sections.mjs";

const URL = process.env.URL ?? "http://localhost:3002/";

const SIZES = [
  [320, 568],
  [390, 844],
  [844, 390],
  [1280, 720],
  [1440, 900],
  [1920, 950],
  [2560, 1300],
];

let pass = 0;
let fail = 0;
const ok = (n, c, extra = "") => {
  if (c) {
    pass++;
    console.log(`  PASS  ${n}`);
  } else {
    fail++;
    console.log(`  FAIL  ${n} ${extra}`);
  }
};

const only = process.argv.slice(2).map((name) => name.toLowerCase());
async function section(name, run) {
  if (only.length && !only.some((o) => name.toLowerCase().includes(o))) return;
  console.log(`\n${name}`);
  await run();
}

const browser = await launchChrome();

const blocked = new Set();
async function fresh({ js = true, reduced = false, webgl = "yes" } = {}) {
  const page =
    webgl === "emulated"
      ? await browser.defaultBrowserContext().newPage() // see chrome.mjs
      : await browser.newPage();
  page.on("console", (m) => {
    if (m.text().includes("Content Security Policy")) blocked.add(m.text());
  });
  await page.setViewport({ width: 1440, height: 900 });
  if (!js) await page.setJavaScriptEnabled(false);
  if (reduced)
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
  if (webgl === "none")
    await page.evaluateOnNewDocument(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, ...r) {
        return String(t).startsWith("webgl") ? null : orig.call(this, t, ...r);
      };
    });
  await page.goto(URL, { waitUntil: js ? "networkidle0" : "domcontentloaded" });
  if (js) await new Promise((r) => setTimeout(r, 2200));
  return page;
}
const text = (p) => p.evaluate(() => document.body.innerText);
/** The project buttons: a live demo and the source for each of the two. */
const projectLinks = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll("#work article a[href^='http']")]
      .filter((a) => /live demo|source/i.test(a.textContent))
      .map((a) => ({
        href: a.href,
        label: a.textContent.trim().slice(0, 12),
        w: Math.round(a.getBoundingClientRect().width),
        hh: Math.round(a.getBoundingClientRect().height),
      })),
  );
// browser Find is case-insensitive, and these headings are uppercased by CSS
const has = (t, term) => t.toLowerCase().includes(term.toLowerCase());

// ── Navigation and scanning ───────────────────────────────────────────────
await section("NAVIGATION AND SCANNING", async () => {
  const p = await fresh();
  const t = await text(p);

  ok(
    "exactly one <h1>",
    (await p.evaluate(() => document.querySelectorAll("h1").length)) === 1,
  );
  ok(
    "the <h1> is Vincent's identity",
    /vincent do/i.test(
      await p.evaluate(() => document.querySelector("h1").innerText),
    ),
  );

  for (const id of [
    "work",
    "experience",
    "profile",
    "contact",
    "chess-engine",
    "airport-routing",
    "northrop-grumman",
    "boeing",
    "expedia-group",
    "uw-madison",
  ])
    ok(`#${id} anchor exists`, (await p.$(`#${id}`)) !== null);

  // Browser Find can locate all six subjects at once, no scrolling
  for (const term of [
    "Neural network",
    "Airports routing",
    "Northrop Grumman",
    "Boeing",
    "Expedia",
    "UW–Madison",
  ])
    ok(
      `"${term}" is in rendered text at rest (Find would match)`,
      has(t, term),
    );

  ok(
    "header exposes a Work destination",
    await p.evaluate(() =>
      [...document.querySelectorAll("header a")].some(
        (a) => a.getAttribute("href") === "#work",
      ),
    ),
  );

  // every project link is in the DOM at rest, at the top of the page
  const links = await projectLinks(p);
  ok(
    "all 4 project links present at rest",
    links.length === 4,
    links.map((l) => l.href).join(","),
  );

  ok(
    "heading order is h1 → h2 → h3 with no skips",
    await p.evaluate(() => {
      const ls = [...document.querySelectorAll("h1,h2,h3,h4")].map((h) =>
        Number(h.tagName[1]),
      );
      return ls.every((l, i) => i === 0 || l - ls[i - 1] <= 1);
    }),
  );

  ok("no leftover SYS stage numbering", !/SYS \/\//.test(t));
  ok("no 'Play it' / 'Live demo' mismatch", !t.includes("Play it"));
  ok(
    "header CTA says Message, not Email",
    /MESSAGE/i.test(t) && !/^EMAIL$/im.test(t),
  );

  ok(
    "page stays short",
    (await p.evaluate(() => document.documentElement.scrollHeight)) < 5200,
    `height=${await p.evaluate(() => document.documentElement.scrollHeight)}`,
  );
  ok("exactly one canvas", (await p.$$("canvas")).length === 1);
  await p.close();
});

// ── Keyboard and focus ────────────────────────────────────────────────────
await section("KEYBOARD AND FOCUS", async () => {
  const p = await fresh();

  // skip link actually moves focus into main
  await p.keyboard.press("Tab");
  await p.keyboard.press("Enter");
  await new Promise((r) => setTimeout(r, 400));
  ok(
    "skip link moves focus to <main>",
    await p.evaluate(() => document.activeElement?.id === "main-content"),
  );

  // tab through the whole page; nothing focused may be invisible
  const bad = await p.evaluate(async () => {
    // the reveal has a 0.45s opacity transition; without this we sample the
    // animation rather than the state the rule actually resolves to
    const kill = document.createElement("style");
    kill.textContent = "*,*::before,*::after{transition:none!important}";
    document.head.appendChild(kill);
    const focusables = [
      ...document.querySelectorAll(
        "a[href], button, input, textarea, [tabindex]:not([tabindex='-1'])",
      ),
    ].filter((el) => el.offsetParent !== null || el.tagName === "A");
    const problems = [];
    for (const el of focusables) {
      el.focus();
      const wrap = el.closest("[data-reveal]");
      const style = getComputedStyle(wrap ?? el);
      if (Number(style.opacity) < 0.85)
        problems.push(
          (el.textContent || el.ariaLabel || "?").trim().slice(0, 24) +
            " @" +
            style.opacity,
        );
    }
    kill.remove();
    return problems;
  });
  ok(
    "no focused control sits below 0.85 opacity",
    bad.length === 0,
    bad.join(" | "),
  );

  ok(
    "project CTAs appear in sequential DOM order",
    await p.evaluate(() => {
      const order = [...document.querySelectorAll("a[href], button")];
      const work = [...document.querySelectorAll("#work a[href^='http']")];
      const idx = work.map((w) => order.indexOf(w));
      return idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1]));
    }),
  );
  await p.close();
});

// ── Fallbacks ─────────────────────────────────────────────────────────────
await section("NO JS", async () => {
  const p = await fresh({ js: false });
  const t = await text(p);
  ok("no canvas", (await p.$$("canvas")).length === 0);
  for (const term of [
    "Neural network",
    "Airports routing",
    "Northrop Grumman",
    "Boeing",
    "Expedia",
  ])
    ok(`"${term}" in server HTML`, has(t, term));
  ok(
    "all 4 project links in server HTML",
    (await projectLinks(p)).length === 4,
  );
  ok(
    "résumé + mailto work without JS",
    await p.evaluate(() => {
      const a = [...document.querySelectorAll("a")];
      return (
        a.some((x) => x.getAttribute("href")?.endsWith("/resume.pdf")) &&
        a.some((x) => x.getAttribute("href")?.startsWith("mailto:"))
      );
    }),
  );
  ok(
    "no viewports of dead space",
    (await p.evaluate(() => document.documentElement.scrollHeight)) < 5200,
  );
  await p.close();
});

await section("NO WEBGL", async () => {
  const emulated = await fresh({ webgl: "emulated" });
  ok(
    "WebGL emulated on the CPU counts as none",
    (await emulated.evaluate(() => document.documentElement.dataset.field)) ===
      "off",
  );
  await emulated.close();

  const p = await fresh({ webgl: "none" });
  const t = await text(p);
  ok("no canvas mounted", (await p.$$("canvas")).length === 0);
  for (const term of ["Neural network", "Airports routing", "Boeing"])
    ok(`"${term}" still present`, has(t, term));
  ok(
    "no empty cinematic screens (page is normal flow)",
    (await p.evaluate(() => document.documentElement.scrollHeight)) < 5200,
  );
  await p.close();
});

await section("REDUCED MOTION", async () => {
  const p = await fresh({ reduced: true });
  const t = await text(p);
  ok("no canvas at all", (await p.$$("canvas")).length === 0);
  ok("content intact", has(t, "Neural network") && has(t, "Boeing"));
  ok(
    "nothing hidden by reveal",
    await p.evaluate(
      () => !document.documentElement.classList.contains("reveal-ready"),
    ),
  );
  ok(
    "pictures stand in for the shapes",
    await p.evaluate(async () => {
      const stills = [...document.querySelectorAll("img.field-still")].filter(
        (img) => img.offsetWidth > 0,
      );
      for (const img of stills) {
        img.scrollIntoView();
        await img.decode();
      }
      return stills.length >= 7 && stills.every((img) => img.naturalWidth > 0);
    }),
  );

  // They overlap the copy and each other, and should only ever add light.
  await p.addStyleTag({
    content:
      "html { scroll-behavior: auto !important; }" +
      ".bare .field-still { visibility: hidden; }",
  });
  const covering = [];
  for (const [shape, id] of Object.entries(SECTIONS)) {
    await p.evaluate(
      (id) => document.getElementById(id).scrollIntoView({ block: "center" }),
      id,
    );
    await new Promise((r) => setTimeout(r, 300)); // the header's highlight
    const shots = [];
    for (const hide of [false, true]) {
      await p.evaluate(
        (hide) => document.documentElement.classList.toggle("bare", hide),
        hide,
      );
      const png = await p.screenshot();
      shots.push(await sharp(png).extractChannel("green").raw().toBuffer());
    }
    const [shown, bare] = shots;
    const darker = bare.filter((v, i) => v - shown[i] > 8).length;
    // a few edges come out differently where Chrome joins its tiles
    if (darker > 500) covering.push(`${shape} (${darker} px)`);
  }
  ok("and cover nothing", covering.length === 0, covering.join(", "));
  await p.evaluate(() =>
    document.getElementById("airport-routing").scrollIntoView(),
  );
  ok(
    "the route finder draws its own globe",
    await p
      .waitForSelector("#airport-routing svg circle", { timeout: 5000 })
      .then(() => true)
      .catch(() => false),
  );
  ok(
    "no pause button when nothing moves",
    await p.evaluate(() =>
      [...document.querySelectorAll(".field-control")].every(
        (el) => el.offsetWidth === 0,
      ),
    ),
  );
  await p.close();
});

// ── Contact ───────────────────────────────────────────────────────────────
await section("CONTACT", async () => {
  const p = await fresh();
  await new Promise((r) => setTimeout(r, 2500)); // idle prefetch

  ok(
    "honeypot is not named 'company' (autofill-safe)",
    await p.evaluate(() => !document.querySelector("[name='company']")),
  );

  await p.evaluate(() =>
    [...document.querySelectorAll("header a")]
      .find((x) => /message/i.test(x.textContent))
      ?.click(),
  );
  await new Promise((r) => setTimeout(r, 600));
  ok(
    "dialog opens on click",
    await p.evaluate(() => !!document.querySelector("dialog")?.open),
  );
  ok(
    "trap field present but non-semantic",
    await p.evaluate(() => {
      const el = document.querySelector("dialog [name='ref_id']");
      return !!el && el.tabIndex === -1 && el.autocomplete === "off";
    }),
  );
  ok(
    "dialog scrolls rather than clipping",
    await p.evaluate(() => {
      const d = document.querySelector("dialog");
      return getComputedStyle(d).overflowY === "auto";
    }),
  );
  ok(
    "direct-email fallback visible in dialog",
    await p.evaluate(
      () => !!document.querySelector("dialog a[href^='mailto:']"),
    ),
  );
  await p.close();
});

// ── Contact API: every message here is one it must turn away ──────────────
await section("CONTACT API", async () => {
  const send = async (changes = {}, headers = {}) => {
    const body = {
      name: "Ada Lovelace",
      email: "ada@example.com",
      message: "Hello.",
      ref_id: "",
      ...changes,
    };
    const res = await fetch(new globalThis.URL("/api/contact", URL), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: new globalThis.URL(URL).origin,
        ...headers,
      },
      body: JSON.stringify(body),
    });
    return `${res.status} ${(await res.json()).error}`;
  };
  const cases = [
    ["another site", {}, { Origin: "https://example.com" }, /^403/],
    ["a plain form post", {}, { "Content-Type": "text/plain" }, /^415/],
    ["an oversized body", { message: "a".repeat(17_000) }, {}, /^413/],
    ["a filled-in trap field", { ref_id: "x" }, {}, /^422 .*directly/],
    ["two addresses in one", { email: "a@b.co,c@d.co" }, {}, /^400 .*valid/],
    ["a throwaway address", { email: "a@mailinator.com" }, {}, /^400 .*own/],
  ];
  for (const [name, changes, headers, expected] of cases) {
    const got = await send(changes, headers);
    ok(`refuses ${name}`, expected.test(got), got);
  }
});

// ── Chess API: it knows the puzzle's two positions and nothing else ───────
await section("CHESS API", async () => {
  const status = async (query, init) =>
    (await fetch(new globalThis.URL(`/api/chess${query}`, URL), init)).status;
  for (const query of ["", "?left=0", "?left=3", "?left=x", "?fen=8/8/8/8 w"])
    ok(`refuses "${query}"`, (await status(query)) === 400);
  ok("only answers GET", (await status("?left=2", { method: "POST" })) === 405);
});

// ── Real Tab order, not programmatic focus ────────────────────────────────
await section("REAL TAB ORDER", async () => {
  const p = await fresh();
  const seen = [];
  await p.evaluate(() => document.body.focus());
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press("Tab");
    const info = await p.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      // the Next.js dev overlay injects a 0x0 focusable portal; it does not
      // exist in a production build
      if (el.tagName.includes("NEXTJS")) return null;
      const r = el.getBoundingClientRect();
      const wrap = el.closest("[data-reveal]");
      return {
        tag: el.tagName,
        href: el.getAttribute("href") || "",
        label: (el.textContent || el.ariaLabel || "").trim().slice(0, 28),
        opacity: Number(getComputedStyle(wrap ?? el).opacity),
        w: r.width,
        h: r.height,
      };
    });
    if (info) seen.push(info);
  }
  ok(
    "Tab reaches at least 15 controls",
    seen.length >= 15,
    `saw ${seen.length}`,
  );
  const invisible = seen.filter((s) => s.opacity < 0.85);
  ok(
    "nothing reached by real Tab is faded below 0.85",
    invisible.length === 0,
    invisible.map((i) => i.label).join(" | "),
  );
  const zero = seen.filter((s) => s.w === 0 || s.h === 0);
  ok(
    "nothing reached by real Tab is zero-sized",
    zero.length === 0,
    zero.map((z) => z.label).join(" | "),
  );
  ok(
    "Tab reaches both project demos",
    new Set(seen.filter((s) => /github\.io/.test(s.href)).map((s) => s.href))
      .size === 2,
  );
  await p.close();
});

// ── Cold contact click: the mailto must survive an unready dialog ─────────
await section("COLD CONTACT CLICK", async () => {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  // click immediately, before the idle prefetch can resolve
  const prevented = await page.evaluate(() => {
    const a = [...document.querySelectorAll("header a")].find((x) =>
      /message/i.test(x.textContent),
    );
    if (!a) return "no-trigger";
    if (!a.getAttribute("href")?.startsWith("mailto:")) return "not-mailto";
    let defaultPrevented = false;
    a.addEventListener(
      "click",
      (e) => {
        defaultPrevented = e.defaultPrevented;
        e.preventDefault(); // don't actually launch a mail client
      },
      { capture: false },
    );
    a.click();
    return defaultPrevented ? "swallowed" : "fell-through";
  });
  ok(
    "cold click falls through to mailto rather than dying",
    prevented === "fell-through",
    String(prevented),
  );
  await page.close();
});

// ── Contrast of real rendered colours ─────────────────────────────────────
await section("CONTRAST", async () => {
  const p = await fresh();
  const results = await p.evaluate(() => {
    // Chrome returns computed colours in the authored space — lab(), oklch()
    // — so scraping numbers out of the string is meaningless. Rasterise one
    // pixel instead and read the real sRGB bytes back.
    const ctx = document.createElement("canvas").getContext("2d");
    const parse = (c) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    const lum = (rgb) => {
      const f = (u) => {
        u /= 255;
        return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
    };
    const ratio = (a, b) => {
      const [hi, lo] = lum(a) > lum(b) ? [lum(a), lum(b)] : [lum(b), lum(a)];
      return (hi + 0.05) / (lo + 0.05);
    };
    const bg = parse(getComputedStyle(document.body).backgroundColor);
    const out = {};

    const heading = document.querySelector("#work h2");
    out.heading = ratio(parse(getComputedStyle(heading).color), bg);

    const body = document.querySelector("#chess-engine p:nth-of-type(2)");
    out.body = ratio(parse(getComputedStyle(body).color), bg);

    const dt = document.querySelector("#chess-engine dl dt");
    out.readoutLabel = ratio(parse(getComputedStyle(dt).color), bg);

    // interactive outline: the Source button
    const outlined = [...document.querySelectorAll("#work a")].find((a) =>
      /source/i.test(a.textContent),
    );
    out.outlinedBorder = ratio(
      parse(getComputedStyle(outlined).borderTopColor),
      bg,
    );
    return out;
  });

  ok(
    `section heading text >= 4.5 (${results.heading.toFixed(2)}:1)`,
    results.heading >= 4.5,
  );
  ok(
    `project body text >= 4.5 (${results.body.toFixed(2)}:1)`,
    results.body >= 4.5,
  );
  ok(
    `readout label >= 4.5 (${results.readoutLabel.toFixed(2)}:1)`,
    results.readoutLabel >= 4.5,
  );
  ok(
    `outlined control border >= 3.0 (${results.outlinedBorder.toFixed(2)}:1)`,
    results.outlinedBorder >= 3.0,
  );
  await p.close();
});

// ── The particle field ───────────────────────────────────────────────────
await section("PARTICLE FIELD", async () => {
  const p = await fresh();
  ok(
    "the field is drawing",
    (await p.evaluate(() => document.documentElement.dataset.field)) === "on",
  );
  ok(
    "no two shapes' sections share a vertical band",
    await p.evaluate((ids) => {
      const boxes = ids
        .map((id) => document.getElementById(id).getBoundingClientRect())
        .sort((a, b) => a.top - b.top);
      return boxes.every((b, i) => i === 0 || b.top >= boxes[i - 1].bottom - 1);
    }, Object.values(SECTIONS)),
  );

  // Look at the canvas alone. A screenshot sees it; toDataURL reads back blank.
  await p.addStyleTag({
    content:
      "html { scroll-behavior: auto !important; }" +
      "body * { visibility: hidden !important; }" +
      "canvas { visibility: visible !important; }",
  });
  for (const [shape, id] of Object.entries(SECTIONS)) {
    const slot = await p.evaluate((sectionId) => {
      const el = document.getElementById(sectionId);
      el.scrollIntoView({ block: "center" });
      const scope = el.closest("[data-field-scope]") ?? el;
      const stage = scope.querySelector("[data-field-stage]");
      const place = stage?.offsetWidth
        ? stage
        : el.querySelector("[data-field-slot]");
      const box = place.getBoundingClientRect();
      const left = Math.max(0, Math.round(box.left));
      const top = Math.max(0, Math.round(box.top));
      return {
        left,
        top,
        width: Math.min(innerWidth, Math.round(box.right)) - left,
        height: Math.min(innerHeight, Math.round(box.bottom)) - top,
      };
    }, id);
    await new Promise((r) => setTimeout(r, 1800));
    const marked = await p.evaluate(
      () => document.querySelector("[data-current]")?.id,
    );
    const green = await sharp(await p.screenshot())
      .extract(slot)
      .extractChannel("green")
      .raw()
      .toBuffer();
    const lit = green.filter((v) => v > 60).length / green.length;
    ok(`${shape} is drawn in its place`, lit > 0.01, `lit=${lit.toFixed(4)}`);
    ok("and its section is marked as current", marked === id, marked);
  }
  await p.close();
});

// ── The two demos ─────────────────────────────────────────────────────────
/** Stands in for the ResNet: by moves left, what it answers. */
const RESNET = {
  2: { move: "c4g8", simulations: 64, seconds: 1.9 },
  1: { move: "h6f7", simulations: 64, seconds: 0.4 },
};
for (const move of Object.values(RESNET))
  move.visits = [
    { move: move.move, visits: 50 },
    { move: "h2h3", visits: 14 },
  ];

await section("DEMOS", async () => {
  const p = await fresh();
  let answering = true;
  await p.setRequestInterception(true);
  p.on("request", (req) => {
    const { pathname, searchParams } = new globalThis.URL(req.url());
    if (pathname !== "/api/chess") return req.continue();
    if (!answering) return req.respond({ status: 204 });
    return req.respond({
      contentType: "application/json",
      body: JSON.stringify(RESNET[searchParams.get("left")]),
    });
  });
  const status = (id) =>
    p.evaluate(
      (sectionId) =>
        document
          .getElementById(sectionId)
          .querySelector("[role='status']")
          .textContent.replace(/\s+/g, " ")
          .trim(),
      id,
    );
  const until = async (id, wanted, ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (wanted.test(await status(id))) return true;
      await new Promise((r) => setTimeout(r, 100));
    }
    return false;
  };
  const press = (name) =>
    p.evaluate((label) => {
      const buttons = document.querySelectorAll("#chess-engine button");
      [...buttons]
        .find((b) => b.textContent.toLowerCase().includes(label))
        .click();
    }, name);

  // squares are numbered 16 to a rank: Qc4-g8, and once it's taken, Nh6-f7
  await p.click("[data-square='50']");
  await p.click("[data-square='118']");
  await new Promise((r) => setTimeout(r, 1500));
  await p.click("[data-square='87']");
  await p.click("[data-square='101']");
  ok(
    "the puzzle can be solved by hand",
    await until("chess-engine", /mate/i, 3000),
    await status("chess-engine"),
  );
  /** Who the page says answered, and how many bars it drew for them. */
  const answered = () =>
    p.evaluate(() => {
      const line = document.querySelector("#chess-engine [role='status'] ~ p");
      const bars = document.querySelectorAll("#chess-engine tbody tr").length;
      return `${line.textContent.trim()}, ${bars} bars`;
    });
  await press("reset");
  await new Promise((r) => setTimeout(r, 400));
  await press("ask the resnet");
  await until("chess-engine", /The ResNet plays Qg8\+/, 3000);
  ok(
    "the ResNet's move is shown with its name and counts",
    (await answered()) === "ResNet: 64 simulations, 1.9 s, 2 bars",
    await answered(),
  );
  ok(
    "and solves the puzzle",
    await until("chess-engine", /Nf7#/, 8000),
    await status("chess-engine"),
  );

  // answers are kept for the visit, so this needs a new one
  answering = false;
  await p.reload({ waitUntil: "networkidle0" });
  await press("ask the resnet");
  ok(
    "without an answer, the browser's own search takes over",
    await until("chess-engine", /isn't answering/, 3000),
    await status("chess-engine"),
  );
  ok(
    "solves the puzzle too",
    await until("chess-engine", /Nf7#/, 30_000),
    await status("chess-engine"),
  );
  ok(
    "and gets the credit",
    /^Browser search: [\d,]+ playouts/.test(await answered()),
    await answered(),
  );

  ok(
    "the route finder opens on ORD to CPT by way of London",
    /ORD.*LHR.*CPT.*2 flights, 16,016 km/.test(await status("airport-routing")),
    await status("airport-routing"),
  );
  await p.evaluate(() =>
    document.querySelector("#airport-routing input[value='distance']").click(),
  );
  ok(
    "shortest distance finds the four-flight route",
    await until("airport-routing", /YUL.*4 flights, 14,898 km/, 5000),
    await status("airport-routing"),
  );
  const [, to] = await p.$$("#airport-routing input[list]");
  await to.click();
  await to.type("los angeles");
  await p.keyboard.press("Enter");
  ok(
    "a city's name works, though LOS is Lagos",
    await until("airport-routing", /ORD.*LAX.*1 flight, /, 5000),
    await status("airport-routing"),
  );
  await to.type("hnd");
  ok(
    "a whole code needs no Enter",
    await until("airport-routing", /ORD.*HND/, 5000),
    await status("airport-routing"),
  );

  const motionLabel = () =>
    p.evaluate(() =>
      document.querySelector("footer .field-control").textContent.trim(),
    );
  await p.click("footer .field-control");
  await p.reload({ waitUntil: "networkidle0" });
  ok(
    "a paused field stays paused on the next visit",
    (await motionLabel()) === "Play motion",
  );

  // From Auckland to Honolulu the globe turns the short way round, past 180°.
  // Once it's there nothing moves, so nothing should be drawn.
  await p.evaluate(() => {
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    window.draws = 0;
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      window.draws++;
      return draw.apply(this, args);
    };
    document
      .getElementById("airport-routing")
      .scrollIntoView({ block: "center", behavior: "instant" });
  });
  await new Promise((r) => setTimeout(r, 1500));
  const ends = await p.$$("#airport-routing input[list]");
  for (const pair of [
    ["SYD", "AKL"],
    ["LAX", "HNL"],
  ]) {
    for (const [i, code] of pair.entries()) {
      await ends[i].click();
      await new Promise((r) => setTimeout(r, 150));
      await ends[i].type(code);
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  const drawn = await p.evaluate(() => window.draws);
  await new Promise((r) => setTimeout(r, 1000));
  const since = (await p.evaluate(() => window.draws)) - drawn;
  ok(
    "and draws nothing once the globe has turned",
    drawn > 0 && since === 0,
    `${drawn}, then ${since} more`,
  );

  await p.click("footer .field-control");
  ok("and can be started again", (await motionLabel()) === "Pause motion");
  await p.close();
});

// ── Console errors and failed requests ────────────────────────────────────
await section("RUNTIME CLEANLINESS", async () => {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const errors = [];
  const failed = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 120));
  });
  page.on("pageerror", (e) =>
    errors.push("pageerror: " + String(e).slice(0, 120)),
  );
  page.on("requestfailed", (r) => failed.push(r.url().slice(0, 120)));
  await page.goto(URL, { waitUntil: "networkidle0" });
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 600) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await new Promise((r) => setTimeout(r, 120));
  }
  ok("no console errors", errors.length === 0, errors.join(" | "));
  ok("no failed requests", failed.length === 0, failed.join(" | "));
  await page.close();
});

// ── Content-Security-Policy ───────────────────────────────────────────────
await section("CONTENT SECURITY POLICY", async () => {
  const policyOf = async (path) =>
    (await fetch(new globalThis.URL(path, URL))).headers.get(
      "content-security-policy",
    );
  const policy = await policyOf("/");
  // scripts/csp.mjs runs in `npm run build`, so `npm run dev` has none
  if (!policy) return console.log("  SKIP  no policy on this server");

  for (const [name, value] of [
    ["the page", policy],
    ["a missing page", await policyOf("/no-such-page")],
  ])
    ok(
      `${name} allows inline scripts by hash only`,
      /script-src [^;]*'sha256-/.test(value) &&
        !/script-src [^;]*'unsafe/.test(value),
      value,
    );

  const nonce = (value) => /'nonce-([^']+)'/.exec(value)?.[1];
  if (nonce(policy))
    ok(
      "Cloudflare's own scripts get a new nonce on every visit",
      nonce(policy) !== nonce(await policyOf("/")),
    );
  else console.log("  SKIP  no nonce here, only the Worker adds one");

  const p = await fresh();
  const before = new Set(blocked);
  ok(
    "an injected inline script doesn't run",
    await p.evaluate(() => {
      const script = document.createElement("script");
      script.textContent = "window.injected = true";
      document.body.append(script);
      return window.injected === undefined;
    }),
  );
  const own = [...blocked].filter((message) => !before.has(message));
  ok("and that was the policy's doing", own.length > 0);
  own.forEach((message) => blocked.delete(message));
  await p.close();
});

// ── On paper ──────────────────────────────────────────────────────────────
await section("PRINT", async () => {
  const p = await fresh();
  await p.emulateMediaType("print");
  const paper = await p.evaluate(() => {
    const shows = (el) => el.checkVisibility({ opacityProperty: true });
    const copy = [...document.querySelectorAll("main h2, main h3, main p")];
    return {
      // whatever is only there for the screen, or only for a screen reader
      missing: copy
        .filter((el) => !shows(el) && !el.closest("[class*='print:hidden']"))
        .map((el) => el.textContent.slice(0, 40)),
      header: shows(document.querySelector("header")),
      background: getComputedStyle(document.body).backgroundColor,
    };
  });
  ok(
    "all of the copy prints, scrolled to or not",
    paper.missing.length === 0,
    paper.missing.join(" | "),
  );
  ok(
    "in dark ink on white, without the header",
    !paper.header && paper.background === "rgb(255, 255, 255)",
    JSON.stringify(paper),
  );
  await p.close();
});

// ── Link previews, icons, and addresses that don't exist ──────────────────
await section("SHARING AND MISSING PAGES", async () => {
  const at = (path) => new globalThis.URL(path, URL);
  const p = await browser.newPage();
  await p.goto(URL, { waitUntil: "domcontentloaded" });
  const head = await p.evaluate(() => {
    const meta = (name) =>
      document.querySelector(`meta[property="og:${name}"]`)?.content;
    return {
      card: meta("image"),
      size: `${meta("image:width")}x${meta("image:height")}`,
      icons: [
        ...document.querySelectorAll("link[rel~='icon'], link[rel^='apple']"),
      ].map((link) => link.getAttribute("href")),
    };
  });
  // the tag names the live site, so ask this server for the same path
  const card = await fetch(at(new globalThis.URL(head.card).pathname));
  const { width, height } = await sharp(await card.arrayBuffer()).metadata();
  ok(
    "the link preview has the size the page gives for it",
    `${width}x${height}` === head.size,
    `${width}x${height} vs ${head.size}`,
  );
  const icons = await Promise.all(
    head.icons.map(async (href) => {
      const reply = await fetch(at(href));
      return reply.ok && reply.headers.get("content-type").startsWith("image/");
    }),
  );
  ok(
    "every icon loads",
    icons.length === 3 && icons.every(Boolean),
    `${head.icons} ${icons}`,
  );
  const resume = await fetch(at("/resume"));
  ok(
    "/resume leads to the PDF",
    resume.headers.get("content-type") === "application/pdf",
    resume.url,
  );

  for (const [w, h] of [
    [320, 568],
    [844, 390],
    [1440, 900],
  ]) {
    await p.setViewport({ width: w, height: h });
    const reply = await p.goto(at("/no-such-page"), {
      waitUntil: "networkidle0",
    });
    const missing = await p.evaluate(() => {
      const home = document.querySelector("main a[href='/']");
      const box = home?.getBoundingClientRect();
      return {
        h1s: document.querySelectorAll("h1").length,
        reachable:
          !!box && box.bottom <= innerHeight && box.right <= innerWidth,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    ok(
      `${w}px: a missing page says 404 and shows the way home`,
      reply.status() === 404 &&
        missing.h1s === 1 &&
        missing.reachable &&
        missing.overflow <= 0,
      JSON.stringify({ status: reply.status(), ...missing }),
    );
  }
  await p.click("main a[href='/']");
  await p.waitForSelector("#work");
  ok("and that link works", at("/").href === p.url(), p.url());
  await p.close();
});

// ── Responsive matrix ─────────────────────────────────────────────────────
for (const [w, h] of SIZES)
  await section(`RESPONSIVE ${w}x${h}`, async () => {
    const p = await browser.newPage();
    await p.setViewport({ width: w, height: h });
    await p.goto(URL, { waitUntil: "networkidle0" });
    await new Promise((r) => setTimeout(r, 1800));

    const H = await p.evaluate(() => document.documentElement.scrollHeight);

    // 1. no horizontal overflow anywhere down the page
    let overflow = null;
    for (let y = 0; y < H; y += Math.round(h * 0.6)) {
      await p.evaluate((yy) => window.scrollTo(0, yy), y);
      await new Promise((r) => setTimeout(r, 90));
      const bad = await p.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      if (bad) overflow = y;
    }
    ok("no horizontal overflow", overflow === null, `at y=${overflow}`);

    // 2. header actions all inside the viewport
    await p.evaluate(() => window.scrollTo(0, 0));
    await new Promise((r) => setTimeout(r, 150));
    const clipped = await p.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll("header a, header button")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        if (r.right > window.innerWidth + 0.5 || r.left < -0.5)
          bad.push((el.textContent || el.ariaLabel || "?").trim().slice(0, 18));
      }
      return bad;
    });
    ok("no clipped header action", clipped.length === 0, clipped.join(","));

    // the name stays in the column, and on a big monitor the column stays near
    // the left edge, which keeps the name off the middle of the galaxy
    const name = await p.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById("intro-heading"));
      const { right } = range.getBoundingClientRect();
      const column = document
        .querySelector("header nav")
        .parentElement.getBoundingClientRect();
      const slot = document
        .querySelector("#intro [data-field-slot]")
        .getBoundingClientRect();
      return {
        past: right - column.right,
        margin: column.left / innerWidth,
        toGalaxy: slot.left + slot.width / 2 - right,
      };
    });
    ok("the name stays inside the column", name.past <= 1, `${name.past}px`);
    if (w >= 1920)
      ok(
        "a big monitor has a laptop's left margin and a clear galaxy",
        name.margin < 0.09 && name.toGalaxy > 0,
        JSON.stringify(name),
      );

    // 3. fixed header never covers a section heading after an anchor jump
    const covered = [];
    for (const id of ["work", "experience", "profile", "contact"]) {
      await p.evaluate((i) => {
        location.hash = "";
        location.hash = i;
      }, id);
      await new Promise((r) => setTimeout(r, 350));
      const bad = await p.evaluate((i) => {
        const sec = document.getElementById(i);
        const hd = sec.querySelector("h2") || sec;
        const r = hd.getBoundingClientRect();
        const headerH = document
          .querySelector("header")
          .getBoundingClientRect().bottom;
        return r.top < headerH - 1;
      }, id);
      if (bad) covered.push(id);
    }
    ok(
      "header covers no heading after anchor jump",
      covered.length === 0,
      covered.join(","),
    );

    // 4. every project CTA reachable and non-zero sized
    const ctas = await projectLinks(p);
    ok("all 4 project CTAs present", ctas.length === 4, JSON.stringify(ctas));
    ok(
      "project CTAs >=44px tall",
      ctas.every((c) => c.hh >= 44),
      JSON.stringify(ctas.filter((c) => c.hh < 44)),
    );

    // 5. readout cells do not collide (3 equal columns, no overlap)
    const collide = await p.evaluate(() => {
      const bad = [];
      for (const dl of document.querySelectorAll("dl[class*='grid']")) {
        const cells = [...dl.children];
        const boxes = cells.map((c) => c.getBoundingClientRect());
        for (let i = 1; i < boxes.length; i++)
          if (
            boxes[i].left < boxes[i - 1].right - 1 &&
            boxes[i].top < boxes[i - 1].bottom - 1
          )
            bad.push("cells overlap");
        // BOTH dt and dd must stay inside their own cell. Checking only dd was
        // how a real 320px failure got through: the labels were the overflow.
        for (const c of cells) {
          const box = c.getBoundingClientRect();
          for (const kid of c.querySelectorAll("dt,dd")) {
            const k = kid.getBoundingClientRect();
            if (k.right > box.right + 1 || k.left < box.left - 1)
              bad.push(
                `${kid.tagName} "${kid.textContent.trim().slice(0, 14)}" spills`,
              );
            // scrollWidth beats getBoundingClientRect for text clipped by the box
            if (kid.scrollWidth > Math.ceil(k.width) + 1)
              bad.push(
                `${kid.tagName} "${kid.textContent.trim().slice(0, 14)}" clipped`,
              );
          }
        }
      }
      return bad;
    });
    ok(
      "readout labels and values stay inside their cells",
      collide.length === 0,
      collide.slice(0, 4).join(" | "),
    );

    // 6. nothing pinned/sticky hides content on a short viewport
    const stuck = await p.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll("main *")) {
        const s = getComputedStyle(el);
        if (s.position === "sticky" || s.position === "fixed") {
          if (el.getBoundingClientRect().height > window.innerHeight * 0.9)
            bad.push(el.tagName + "." + String(el.className).slice(0, 30));
        }
        // .sr-only is a 1px clipped box by design — that is how it hides text
        // from sighted users while keeping it for screen readers
        if (
          s.overflow === "hidden" &&
          !el.classList.contains("sr-only") &&
          el.scrollHeight > el.clientHeight + 2
        )
          bad.push(
            "clipped:" + el.tagName + "." + String(el.className).slice(0, 30),
          );
      }
      return bad;
    });
    ok(
      "no pinned/clipping block hides content",
      stuck.length === 0,
      stuck.join(" | "),
    );

    // 7. contact dialog actions reachable
    await p.evaluate(() => window.scrollTo(0, 0));
    await new Promise((r) => setTimeout(r, 2400)); // let the idle prefetch land
    await p.evaluate(() => {
      const b = [...document.querySelectorAll("header a")].find((x) =>
        /message/i.test(x.textContent),
      );
      b?.click();
    });
    await new Promise((r) => setTimeout(r, 700));
    const dlg = await p.evaluate(() => {
      const d = document.querySelector("dialog");
      if (!d || !d.open) return null;
      const r = d.getBoundingClientRect();
      const send = [...d.querySelectorAll("button")].find((b) =>
        /send/i.test(b.textContent),
      );
      const mailto = d.querySelector("a[href^='mailto:']");
      const inView = (el) => {
        if (!el) return false;
        // reachable = inside the dialog's own scrollable box
        const er = el.getBoundingClientRect();
        return (
          er.height > 0 && er.top >= r.top - 1 && er.bottom <= r.bottom + 1
        );
      };
      // scroll the dialog to the bottom, then re-check
      d.scrollTop = d.scrollHeight;
      return {
        fitsViewport: r.height <= window.innerHeight + 1,
        scrollable: d.scrollHeight > d.clientHeight,
        sendReachable: inView(send) || d.scrollHeight > d.clientHeight,
        mailtoPresent: !!mailto,
      };
    });
    ok("contact dialog opened", dlg !== null);
    if (dlg) {
      ok("dialog fits the viewport", dlg.fitsViewport, JSON.stringify(dlg));
      ok("send reachable", dlg.sendReachable);
      ok("direct-email fallback present", dlg.mailtoPresent);
    }

    await p.close();
  });

ok(
  "the policy blocked nothing the page needs",
  blocked.size === 0,
  [...blocked].join(" | "),
);

console.log(
  `\n${pass}/${pass + fail} checks passed` + (fail ? ` — ${fail} FAILED` : ""),
);
await browser.close();
process.exit(fail ? 1 : 0);
