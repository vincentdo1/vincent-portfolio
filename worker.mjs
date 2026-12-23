/**
 * What runs on Cloudflare: OpenNext's Worker, which the build writes, with a
 * nonce added to each page's content policy. `next dev` and `next start` don't
 * use this file.
 */
import openNext from "./.open-next/worker.js";
import { addNonce } from "./lib/nonce.ts";

const worker = {
  async fetch(request, env, ctx) {
    return addNonce(await openNext.fetch(request, env, ctx));
  },
};
export default worker;
