import { getCloudflareContext } from "@opennextjs/cloudflare";
import { POSITIONS, readAnswer } from "@/lib/chess/resnet";
import { clientKey } from "@/lib/client-key";
import { isUsedUp } from "@/lib/limit";

/**
 * What the hosted ResNet plays at one step of the puzzle: GET ?left=2, then
 * ?left=1. The page asks this Worker and the Worker asks the chess server, so
 * the page's content policy stays closed to outside hosts. Answers are kept at
 * each Cloudflare location, so the server only hears from the first visitor.
 */

/** The server behind the chess demo. See .env.example to use another. */
const SERVER =
  process.env.CHESS_SERVER_URL ||
  "https://chess-ai-production-production.up.railway.app";
/** Enough for a server that was asleep to start and load the model. */
const TIMEOUT_MS = 30_000;
/** A day at Cloudflare: the answer only changes when the model does. */
const KEEP = "public, max-age=600, s-maxage=86400";
/**
 * For an answer without visit counts. A server that leaves them out may be
 * about to be updated, and the bars shouldn't take a day to appear.
 */
const KEEP_BRIEFLY = "public, max-age=600";
const NO_STORE = { "Cache-Control": "no-store" };

/** This location's cache. Node has none, so `next start` always asks. */
const cache = () =>
  (globalThis.caches as { default?: Cache } | undefined)?.default;

export async function GET(req: Request) {
  const left = Number(new URL(req.url).searchParams.get("left"));
  if (left !== 1 && left !== 2)
    return new Response(null, { status: 400, headers: NO_STORE });

  const key = new URL(`/api/chess?left=${left}`, req.url).href;
  const kept = await cache()?.match(key);
  if (kept) return new Response(kept.body, kept);

  // counted here, so that only what reaches the server uses the limit
  const client = clientKey(req.headers.get("cf-connecting-ip") ?? "local");
  if (await isUsedUp("CHESS_LIMIT", client))
    return new Response(null, { status: 429, headers: NO_STORE });

  try {
    const res = await fetch(`${SERVER}/api/move`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "portfolio-chess-puzzle",
      },
      body: JSON.stringify({ fen: POSITIONS[left], player: "magnus" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`it answered ${res.status}`);
    const answer = readAnswer(await res.json(), left);
    if (!answer) throw new Error("it answered without a legal move");

    const reply = Response.json(answer, {
      headers: { "Cache-Control": answer.visits.length ? KEEP : KEEP_BRIEFLY },
    });
    const store = cache();
    if (store)
      getCloudflareContext().ctx.waitUntil(store.put(key, reply.clone()));
    return reply;
  } catch (e) {
    console.error(
      "[chess] nothing from the server:",
      e instanceof Error ? `${e.name}: ${e.message}` : "unknown",
    );
    // Not an error status, which browsers print in red in the console. The
    // puzzle has its own search for this.
    return new Response(null, { status: 204, headers: NO_STORE });
  }
}
