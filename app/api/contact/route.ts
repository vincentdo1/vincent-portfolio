import { getCloudflareContext } from "@opennextjs/cloudflare";
import disposableDomains from "disposable-email-domains/index.json?raw";
import {
  acceptsMail,
  checkMessage,
  clientKey,
  isDisposable,
  type DnsReply,
} from "@/lib/contact";
import { site } from "@/lib/content";

declare global {
  interface CloudflareEnv {
    CONTACT_LIMIT?: {
      limit(options: { key: string }): Promise<{ success: boolean }>;
    };
  }
}

const MAX_BODY_BYTES = 16 * 1024;
const DNS_TIMEOUT_MS = 1500;
const SEND_TIMEOUT_MS = 10_000;

function reply(status: number, body: Record<string, unknown>) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}

/** Browsers put Origin on every POST, and a page can't change it. */
function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  return (
    origin !== null &&
    URL.canParse(origin) &&
    new URL(origin).host === req.headers.get("host")
  );
}

/** The body as text, or null once it passes the limit. */
async function readBody(req: Request): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    received += value.byteLength;
    if (received > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

const WINDOW_MS = 10 * 60 * 1000;
const MAX_IN_WINDOW = 5;
const MAX_CLIENTS = 2048;
const recent = new Map<string, number[]>();

/**
 * Whether this client has sent enough for now. The binding stops bursts
 * across a whole Cloudflare location, and the map stops a slow drip, but only
 * within one isolate. In front of both sits the zone's rate-limiting rule on
 * this path, which is dashboard configuration.
 */
async function isOverLimit(req: Request): Promise<boolean> {
  const key = clientKey(req.headers.get("cf-connecting-ip") ?? "local");

  const now = Date.now();
  const times = (recent.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= MAX_IN_WINDOW) return true;
  // inserted again, so the first key is always the one seen longest ago
  recent.delete(key);
  recent.set(key, [...times, now]);
  if (recent.size > MAX_CLIENTS) {
    const [oldest] = recent.keys();
    recent.delete(oldest);
  }

  try {
    const limiter = getCloudflareContext().env.CONTACT_LIMIT;
    return limiter ? !(await limiter.limit({ key })).success : false;
  } catch {
    // no bindings under `next dev` and `next start`
    return false;
  }
}

async function lookup(
  domain: string,
  type: "MX" | "A",
): Promise<DnsReply | null> {
  try {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`,
      {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(DNS_TIMEOUT_MS),
      },
    );
    return res.ok ? ((await res.json()) as DnsReply) : null;
  } catch {
    return null;
  }
}

/**
 * One call to Resend's API (https://resend.com/docs/api-reference/emails).
 * Env: RESEND_API_KEY, RESEND_FROM_EMAIL, RESEND_TO_EMAIL (see .env.example).
 */
async function send(name: string, email: string, message: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      // Workers send none by default, and Resend turns such requests away
      "User-Agent": "portfolio-contact-form",
    },
    body: JSON.stringify({
      from:
        process.env.RESEND_FROM_EMAIL || "Portfolio <onboarding@resend.dev>",
      to: process.env.RESEND_TO_EMAIL || site.email,
      reply_to: email,
      subject: `Portfolio: message from ${name}`,
      text: `From: ${name} <${email}>\n\n${message}`,
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}`);
}

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}

export async function POST(req: Request) {
  // in the reply and in the log, so that one can be matched to the other
  const correlationId = crypto.randomUUID().slice(0, 8);
  const refuse = (status: number, error: string) =>
    reply(status, { error, correlationId });

  if (!isSameOrigin(req)) return refuse(403, "Request rejected.");

  const mediaType = req.headers.get("content-type")?.split(";")[0].trim();
  if (mediaType?.toLowerCase() !== "application/json")
    return refuse(415, "Unsupported content type.");

  const raw = await readBody(req);
  if (raw === null) return refuse(413, "Request body too large.");

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return refuse(400, "Invalid JSON body.");
  }

  const checked = checkMessage(body, site.email);
  if (!checked.ok) return refuse(checked.status, checked.error);
  const { name, email, domain, message } = checked;

  if (isDisposable(domain, disposableDomains))
    return refuse(
      400,
      "Please use your own email address. Disposable ones aren't accepted.",
    );

  // counted here, so that a typo doesn't use up anyone's messages
  if (await isOverLimit(req))
    return refuse(
      429,
      `Too many messages from this address. Please try again shortly, or email ${site.email} directly.`,
    );

  if (!(await acceptsMail(domain, lookup)))
    return refuse(
      400,
      "That email domain doesn't appear to receive mail. Please double-check the address.",
    );

  if (!process.env.RESEND_API_KEY) {
    console.error(`[contact] ${correlationId} email service not configured`);
    return refuse(500, "Message could not be sent right now.");
  }

  try {
    await send(name, email, message);
  } catch (e) {
    // the reason only, never what was submitted
    console.error(
      `[contact] ${correlationId} not sent:`,
      e instanceof Error ? `${e.name}: ${e.message}` : "unknown",
    );
    return refuse(502, "Message could not be sent right now.");
  }

  return reply(200, { ok: true });
}
