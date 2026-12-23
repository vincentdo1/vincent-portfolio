import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { clientKey } from "../lib/client-key.ts";
import {
  acceptsMail,
  checkMessage,
  isDisposable,
  type DnsReply,
} from "../lib/contact.ts";

const good = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Hello there.",
  ref_id: "",
};
const check = (changes: Record<string, unknown>) =>
  checkMessage({ ...good, ...changes }, "me@example.com");

test("a normal message passes, trimmed", () => {
  assert.deepEqual(
    check({ name: "  Ada Lovelace ", email: "Ada@Example.com " }),
    {
      ok: true,
      name: "Ada Lovelace",
      email: "Ada@Example.com",
      domain: "example.com",
      message: "Hello there.",
    },
  );
});

test("unusual but valid addresses pass", () => {
  for (const email of [
    "o'brien@example.com",
    "first.last+tag@mail.example.co.uk",
    "zoë@müller.example",
    "x@a-b.example",
  ])
    assert.equal(check({ email }).ok, true, email);
});

test("anything but one plain address is refused", () => {
  for (const email of [
    "ada",
    "ada@example",
    "ada@@example.com",
    "ada@example..com",
    "ada@exam ple.com",
    "ada@example.com, eve@example.com",
    "ada,eve@example.com",
    "Ada <ada@example.com>",
    "ada@example.com\r\nBcc: eve@example.com",
    'ada@example.com"',
  ])
    assert.equal(check({ email }).ok, false, email);
});

test("bad bodies are refused with a reason", () => {
  const cases: [unknown, number, RegExp][] = [
    [null, 400, /Invalid JSON/],
    [[good], 400, /Invalid JSON/],
    ["text", 400, /Invalid JSON/],
    [{ ...good, admin: true }, 400, /Unexpected field/],
    [{ ...good, ref_id: "x" }, 422, /me@example\.com/],
    [{ ...good, name: 5 }, 400, /required/],
    [{ ...good, message: "   " }, 400, /required/],
    [{ ...good, name: "see www.example.com" }, 400, /without a link/],
    [{ ...good, name: "Ada\nBcc: x" }, 400, /invalid characters/],
    [{ ...good, name: "a".repeat(201) }, 400, /too long/],
    [{ ...good, message: "a".repeat(5001) }, 400, /too long/],
  ];
  for (const [body, status, error] of cases) {
    const result = checkMessage(body, "me@example.com");
    assert.ok(!result.ok);
    assert.equal(result.status, status);
    assert.match(result.error, error);
  }
});

test("throwaway domains are found in the raw list, and only whole ones", () => {
  const file = createRequire(import.meta.url).resolve(
    "disposable-email-domains/index.json",
  );
  const list = readFileSync(file, "utf8");
  for (const domain of ["mailinator.com", "yopmail.com", "guerrillamail.com"])
    assert.equal(isDisposable(domain, list), true, domain);
  for (const domain of ["gmail.com", "illinois.edu", "ailinator.com", "com"])
    assert.equal(isDisposable(domain, list), false, domain);
  // the raw search relies on both
  const domains = JSON.parse(list) as string[];
  assert.ok(domains.every((d) => d === d.toLowerCase()));
  assert.ok(!list.includes("\\"));
});

test("a domain accepts mail if it has a server or an address", async () => {
  const mx = (data: string): DnsReply => ({
    Status: 0,
    Answer: [{ type: 15, data }],
  });
  const none: DnsReply = { Status: 0 };
  const address: DnsReply = {
    Status: 0,
    Answer: [{ type: 1, data: "192.0.2.1" }],
  };
  const alias: DnsReply = {
    Status: 0,
    Answer: [{ type: 5, data: "elsewhere.example." }],
  };
  const cases: [string, DnsReply | null, DnsReply | null, boolean][] = [
    ["a mail server", mx("10 mail.example.com."), null, true],
    ["a null MX", mx("0 ."), address, false],
    ["no MX but an address", none, address, true],
    ["neither", none, none, false],
    ["an alias to nothing", alias, alias, false],
    ["no such domain", { Status: 3 }, null, false],
    ["a server failure", { Status: 2 }, none, true],
    ["no reply", null, none, true],
    ["no reply to the second question", none, null, true],
  ];
  for (const [name, mxReply, aReply, expected] of cases)
    assert.equal(
      await acceptsMail("example.com", async (_, type) =>
        type === "MX" ? mxReply : aReply,
      ),
      expected,
      name,
    );
});

test("clients are counted by IPv4 address or IPv6 /64", () => {
  assert.equal(clientKey("203.0.113.7"), "203.0.113.7");
  const same = [
    "2001:db8:1:2::1",
    "2001:0db8:0001:0002:ffff:ffff:ffff:ffff",
    "2001:DB8:1:2:3::",
  ].map(clientKey);
  assert.deepEqual(new Set(same), new Set(["2001:db8:1:2"]));
  assert.notEqual(clientKey("2001:db8:1:3::1"), same[0]);
  assert.equal(clientKey("::1"), "0:0:0:0");
  assert.equal(clientKey("2001:db8::1"), "2001:db8:0:0");
});
