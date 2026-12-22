import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import config from "../next.config.ts";

test("files and pages get the same security headers", async () => {
  const [{ headers }] = await config.headers!();
  const file = readFileSync(
    new URL("../public/_headers", import.meta.url),
    "utf8",
  );
  const block = file.split(/^\/\*$/m)[1].split(/\n\s*\n/)[0];
  const forFiles = block
    .trim()
    .split("\n")
    .map((line) => {
      const [key, ...value] = line.trim().split(": ");
      return { key, value: value.join(": ") };
    });
  assert.deepEqual(forFiles, headers);
});
