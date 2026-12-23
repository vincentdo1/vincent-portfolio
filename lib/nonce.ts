/**
 * Puts a fresh nonce in a page's Content-Security-Policy.
 *
 * It's for Cloudflare, which adds a script to every page on its way out, to
 * tell browsers from bots. That script is different each time, so the policy
 * can't allow it by hash. Cloudflare reads the policy's nonce instead and
 * copies it onto what it adds. The page's own scripts still go by hash (see
 * scripts/csp.mjs), and none of them use this.
 *
 * https://developers.cloudflare.com/cloudflare-challenges/challenge-types/javascript-detections/
 */
export function addNonce(response: Response): Response {
  const policy = response.headers.get("content-security-policy");
  if (!policy) return response;

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = btoa(String.fromCharCode(...bytes));
  const page = new Response(response.body, response);
  page.headers.set(
    "content-security-policy",
    policy.replace("script-src ", `script-src 'nonce-${nonce}' `),
  );
  return page;
}
