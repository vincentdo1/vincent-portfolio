/**
 * The contact form's rules, apart from the route so they can be tested.
 * Nothing here touches the network.
 */

const MAX_NAME = 200;
const MAX_EMAIL = 320;
const MAX_MESSAGE = 5000;

/**
 * Honeypot field. Not called "company": browsers autofill organization fields,
 * which would trip the trap for real people. Autofill ignores `ref_id`.
 */
export const TRAP_FIELD = "ref_id";
const FIELDS = new Set(["name", "email", "message", TRAP_FIELD]);

// One address and nothing else. The excluded characters separate or quote
// addresses, and this one ends up in Reply-To.
const EMAIL = /^[^\s@,;:<>()[\]\\"]+@([\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+)$/u;
const LINK = /(https?:\/\/|www\.)/i;
// CR, LF, null bytes, and other C0/C1 control characters
const CONTROL = /[\u0000-\u001F\u007F-\u009F]/;

export type Checked =
  | { ok: true; name: string; email: string; domain: string; message: string }
  | { ok: false; status: number; error: string };

const reject = (status: number, error: string): Checked => ({
  ok: false,
  status,
  error,
});

/** Validates a parsed request body. Errors are written for the sender. */
export function checkMessage(body: unknown, directEmail: string): Checked {
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return reject(400, "Invalid JSON body.");

  const fields = body as Record<string, unknown>;
  if (Object.keys(fields).some((key) => !FIELDS.has(key)))
    return reject(400, "Unexpected field in request.");

  // A visible error, never a fake success: a person who trips the trap still
  // gets the direct address.
  const trap = fields[TRAP_FIELD];
  if (typeof trap === "string" && trap.trim())
    return reject(
      422,
      `That submission looked automated. Please email ${directEmail} directly.`,
    );

  if (
    typeof fields.name !== "string" ||
    typeof fields.email !== "string" ||
    typeof fields.message !== "string"
  )
    return reject(400, "Name, email, and message are required.");

  const name = fields.name.trim().normalize("NFC");
  const email = fields.email.trim().normalize("NFC");
  const message = fields.message.trim();

  if (!name || !email || !message)
    return reject(400, "Name, email, and message are required.");
  if (LINK.test(name))
    return reject(400, "Please enter your name without a link or web address.");
  if (CONTROL.test(name) || CONTROL.test(email))
    return reject(400, "Name or email contains invalid characters.");
  if (
    name.length > MAX_NAME ||
    email.length > MAX_EMAIL ||
    message.length > MAX_MESSAGE
  )
    return reject(400, "One of the fields is too long.");

  const domain = EMAIL.exec(email)?.[1].toLowerCase();
  if (!domain) return reject(400, "Please provide a valid email address.");

  return { ok: true, name, email, domain, message };
}

/**
 * Whether a domain is on the throwaway list. The list is the raw text of a
 * JSON array of 120,000 domains: searching it takes about a millisecond, and
 * parsing it into a Set took a hundred, on a Worker plan that allows ten.
 */
export function isDisposable(domain: string, list: string): boolean {
  return list.includes(`"${domain}"`);
}

/** A DNS reply in the JSON form Cloudflare's resolver gives. */
export type DnsReply = {
  Status: number;
  Answer?: { type: number; data: string }[];
};
export type Lookup = (
  domain: string,
  type: "MX" | "A",
) => Promise<DnsReply | null>;

const MX = 15;
const A = 1;
const NO_SUCH_DOMAIN = 3;

/**
 * Whether a domain can receive mail: it names a mail server, or has an
 * address to try instead (RFC 5321, section 5.1), and hasn't opted out with
 * the null MX "0 ." (RFC 7505). DNS trouble counts as yes, so it never stops
 * a person from writing.
 */
export async function acceptsMail(
  domain: string,
  lookup: Lookup,
): Promise<boolean> {
  const mx = await lookup(domain, "MX");
  if (mx?.Status === NO_SUCH_DOMAIN) return false;
  if (mx?.Status !== 0) return true;

  const servers = (mx.Answer ?? []).filter((r) => r.type === MX);
  if (servers.length > 0) return servers.some((r) => !/\s\.$/.test(r.data));

  const address = await lookup(domain, "A");
  if (address?.Status !== 0) return true;
  return (address.Answer ?? []).some((r) => r.type === A);
}

/**
 * What to count a client by. One IPv6 customer gets at least a /64, so
 * counting whole addresses would give them 2^64 fresh starts.
 */
export function clientKey(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const after = tail ? tail.split(":").length : 0;
    while (groups.length < 8 - after) groups.push("0");
  }
  return groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ""))
    .join(":");
}
