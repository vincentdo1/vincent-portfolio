import assert from "node:assert/strict";
import { test } from "node:test";
import { addNonce } from "../lib/nonce.ts";

const POLICY =
  "default-src 'none'; script-src 'self' 'sha256-abc='; style-src 'self' 'unsafe-inline'";
const page = () =>
  new Response("<p>hello</p>", {
    status: 404,
    headers: { "content-security-policy": POLICY, "x-frame-options": "DENY" },
  });
const nonceOf = (response: Response) =>
  /^default-src 'none'; script-src 'nonce-([A-Za-z0-9+/]{22}==)' 'self' 'sha256-abc='; style-src 'self' 'unsafe-inline'$/.exec(
    response.headers.get("content-security-policy")!,
  )?.[1];

test("a page's scripts get a nonce, and nothing else changes", async () => {
  const response = addNonce(page());
  assert.ok(
    nonceOf(response),
    response.headers.get("content-security-policy")!,
  );
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(await response.text(), "<p>hello</p>");
});

test("no two responses share one", () => {
  const seen = new Set(
    Array.from({ length: 50 }, () => nonceOf(addNonce(page()))),
  );
  assert.equal(seen.size, 50);
});

test("a response without a policy is passed on as it is", () => {
  const file = new Response(null, { status: 304 });
  assert.equal(addNonce(file), file);
});
