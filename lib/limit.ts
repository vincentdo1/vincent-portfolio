import { getCloudflareContext } from "@opennextjs/cloudflare";

/** The `ratelimits` in wrangler.jsonc. */
type RateLimiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};
declare global {
  interface CloudflareEnv {
    CONTACT_LIMIT?: RateLimiter;
    CHESS_LIMIT?: RateLimiter;
  }
}

/** Counts one use against a limit, and says whether it's used up for `key`. */
export async function isUsedUp(
  name: "CONTACT_LIMIT" | "CHESS_LIMIT",
  key: string,
): Promise<boolean> {
  try {
    const limiter = getCloudflareContext().env[name];
    return limiter ? !(await limiter.limit({ key })).success : false;
  } catch {
    // no bindings under `next dev` and `next start`
    return false;
  }
}
