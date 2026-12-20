import { defineConfig } from "cf/config";

export default defineConfig(({ isPreview }) => ({
  ...(process.env.CLOUDFLARE_ACCOUNT_ID
    ? { accountId: process.env.CLOUDFLARE_ACCOUNT_ID }
    : {}),
  worker: {
    name: "sieve-banking-site",
    compatibilityDate: "2026-12-19",
    workersDev: false,
    previewUrls: true,
    domains: isPreview ? [] : ["banking.sieve-tech.com"],
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true },
    },
  },
}));
