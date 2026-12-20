import { defineConfig } from "cf/config";

export default defineConfig(({ isPreview }) => ({
  ...(process.env.CLOUDFLARE_ACCOUNT_ID
    ? { accountId: process.env.CLOUDFLARE_ACCOUNT_ID }
    : {}),
  worker: {
    name: "sieve-tech-site",
    compatibilityDate: "2026-12-19",
    workersDev: false,
    previewUrls: true,
    domains: isPreview ? [] : ["sieve-tech.com"],
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true },
    },
  },
}));
