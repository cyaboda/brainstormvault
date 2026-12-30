import { defineCloudflareConfig } from "@opennextjs/cloudflare";

declare global {
  interface CloudflareEnv {
    CMS_IMAGES?: CloudflareEnv["IMAGES"];
  }
}

export default defineCloudflareConfig();
