import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { renderPitchDeckHtml } from "../src/deck/render.ts";
import { computeForecast } from "../src/telemetry/forecast.ts";
import { assertSanitizedText, verifyCaseStudyBundle } from "../src/telemetry/schema.ts";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("@public-sites/sieve-tech 12-slide pitch deck HTML", () => {
  it("renders exactly 12 anonymized 16:9 slides with 4 inline vector SVGs and zero banned terms", async () => {
    const bundle = await verifyCaseStudyBundle(path.join(SITE_DIR, "bundles", "agent-commerce"));
    expect(bundle.ok).toBe(true);

    const forecast = computeForecast(bundle.telemetry!, bundle.milestones!.milestones);
    const sieveCss = await readFile(path.join(SITE_DIR, "brand", "sieve.css"), "utf8");
    const lockupSvg = await readFile(path.join(SITE_DIR, "brand", "sieve-lockup-color.svg"), "utf8");

    const html = renderPitchDeckHtml({
      telemetry: bundle.telemetry!,
      forecast,
      sieveCss,
      lockupSvg,
      contactEmail: "contact@sieve-tech.com",
      siteUrl: "https://sieve-tech.com",
    });

    const slideCount = (html.match(/<section class="slide(?:\s|")/g) ?? []).length;
    expect(slideCount).toBe(12);
    expect((html.match(/<svg class="diagram-svg"/g) ?? []).length).toBe(4);
    expect(html).toContain(bundle.telemetry!.snapshot_date);
    expect(html).toContain(bundle.telemetry!.head_sha_short);
    expect(html).toContain("US Custom Fine Jewelry D2C Platform");
    expect(html).toContain("Clopper-Pearson");
    expect(html).not.toMatch(/TODO:|TBD/);
    expect(assertSanitizedText(html, "deck.html")).toEqual([]);
  });
});
