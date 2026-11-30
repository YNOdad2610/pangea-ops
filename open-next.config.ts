// Cloudflare build config for Pangea Ops. All pages are dynamic (Supabase data),
// so no incremental cache bucket is needed.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig();
