import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({
  // The page never changes between deploys, so the Worker answers with the
  // HTML from the build instead of rendering it again for every visitor.
  incrementalCache: staticAssetsCache,
  enableCacheInterception: true,
});
