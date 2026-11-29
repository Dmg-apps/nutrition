import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Sin caché incremental: todas las páginas son dinámicas y con datos de salud.
export default defineCloudflareConfig({});
