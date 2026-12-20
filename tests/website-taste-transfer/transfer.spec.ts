import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  EVAL_RUNS_DIR,
  collectPageHealth,
  fileUrl,
  rgbToHex,
  runSkillScript,
  waitPageSettled,
} from "./helpers.ts";

const TRANSFER_DIR = path.join(EVAL_RUNS_DIR, "transfer");

test.describe("AC3: Calibration, tokens, content mapping, 3 directions, and target migration", () => {
  test("isolated partial-clone calibration renders cleanly and v2 measurably reduces pixel mismatch vs v1", async ({
    page,
  }) => {
    const calDir = path.join(TRANSFER_DIR, "calibration");

    // Render both v1 and v2 isolated clones in real Chromium with zero errors
    for (const version of ["v1", "v2"] as const) {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      page.removeAllListeners("console");
      page.removeAllListeners("pageerror");
      page.on("console", (m) => {
        if (m.type() === "error") consoleErrors.push(m.text());
      });
      page.on("pageerror", (e) => pageErrors.push(e.message));

      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(fileUrl(path.join(calDir, version, "index.html")), { waitUntil: "load" });
      await waitPageSettled(page);
      const health = await collectPageHealth(page);
      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(health.brokenImages).toEqual([]);
      expect(health.hasHorizontalOverflow).toBe(false);
    }

    // Recompute pixel diffs directly via the skill's diff_screenshots.mjs (never blindly trusting JSON files)
    const tmpOut = await mkdtemp(path.join(os.tmpdir(), "wtt-ac3-cal-"));
    try {
      const refPng = path.join(calDir, "ref-header-hero.png");
      const v1Png = path.join(calDir, "calibration-v1.png");
      const v2Png = path.join(calDir, "calibration-v2.png");

      const { stdout: v1Out } = await runSkillScript("diff_screenshots.mjs", [
        "--ref",
        refPng,
        "--cand",
        v1Png,
        "--out",
        path.join(tmpOut, "diff-v1.png"),
      ]);
      const { stdout: v2Out } = await runSkillScript("diff_screenshots.mjs", [
        "--ref",
        refPng,
        "--cand",
        v2Png,
        "--out",
        path.join(tmpOut, "diff-v2.png"),
      ]);

      const diffV1 = JSON.parse(v1Out);
      const diffV2 = JSON.parse(v2Out);
      const savedV1 = JSON.parse(await readFile(path.join(calDir, "diff-v1.json"), "utf8"));
      const savedV2 = JSON.parse(await readFile(path.join(calDir, "diff-v2.json"), "utf8"));

      expect(diffV1.dimensionMismatch).toBe(false);
      expect(diffV2.dimensionMismatch).toBe(false);
      expect(diffV1.mismatchPct).toBeCloseTo(savedV1.mismatchPct, 1);
      expect(diffV2.mismatchPct).toBeCloseTo(savedV2.mismatchPct, 1);

      // v2 must demonstrably improve overall mismatch and Band 3 (hero CTA + figure bottom alignment)
      expect(diffV2.mismatchPct).toBeLessThan(diffV1.mismatchPct * 0.6);
      expect(diffV2.meanAbsChannelDelta).toBeLessThan(diffV1.meanAbsChannelDelta);
      expect(diffV2.bands[3].mismatchPct).toBeLessThan(diffV1.bands[3].mismatchPct * 0.25);
    } finally {
      await rm(tmpOut, { recursive: true, force: true });
    }
  });

  test("three exploration directions render identical Helios Telemetry content with genuinely distinct visual treatments", async ({
    page,
  }) => {
    const tokensCss = await readFile(path.join(TRANSFER_DIR, "tokens.css"), "utf8");
    const mappingMd = await readFile(path.join(TRANSFER_DIR, "content-mapping.md"), "utf8");
    const comparisonMd = await readFile(path.join(TRANSFER_DIR, "directions/comparison.md"), "utf8");
    expect(tokensCss).toContain(":root");
    expect(mappingMd).toMatch(/Inherit/i);
    expect(mappingMd).toMatch(/Adapt/i);
    expect(mappingMd).toMatch(/Drop/i);
    expect(comparisonMd).toMatch(/Faithful/i);
    expect(comparisonMd).toMatch(/Adapted/i);
    expect(comparisonMd).toMatch(/Evolved/i);

    const dirSnapshots: Record<
      string,
      { canvasHex: string; ctaBgHex: string; heroFigureWidth: number; h1Text: string }
    > = {};

    for (const name of ["faithful", "adapted", "evolved"] as const) {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      page.removeAllListeners("console");
      page.removeAllListeners("pageerror");
      page.on("console", (m) => {
        if (m.type() === "error") consoleErrors.push(m.text());
      });
      page.on("pageerror", (e) => pageErrors.push(e.message));

      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(fileUrl(path.join(TRANSFER_DIR, "directions", `${name}.html`)), {
        waitUntil: "load",
      });
      await waitPageSettled(page);
      const health = await collectPageHealth(page);

      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(health.brokenImages).toEqual([]);
      expect(health.hasHorizontalOverflow).toBe(false);

      const domCheck = await page.evaluate(() => {
        const text = (document.body.textContent ?? "").replace(/\s+/g, " ");
        const h1 = (document.querySelector("h1")?.textContent ?? "").replace(/\s+/g, " ").trim();
        const fig = document.querySelector("figure img")?.getBoundingClientRect();
        const cta = document.querySelector("main a[href='#benchmarks']") as HTMLElement | null;
        return {
          text,
          h1,
          figWidth: fig ? Math.round(fig.width) : 0,
          ctaBg: cta ? getComputedStyle(cta).backgroundColor : "",
          hasMailto: Boolean(document.querySelector('a[href="mailto:ops@helios-telemetry.example"]')),
          hasSpecLink: Boolean(
            document.querySelector('a[href="https://docs.helios-telemetry.example/spec"]'),
          ),
        };
      });

      // Exact same real target brand, copy, links, and tiers across all 3 directions
      expect(domCheck.h1).toBe(
        "Deterministic tail-based trace sampling across multi-region edge collectors without losing p99 latency outliers",
      );
      expect(domCheck.text).toContain("Helios Telemetry");
      expect(domCheck.text).toContain("HT-01");
      expect(domCheck.text).toContain("HT-04");
      expect(domCheck.text).toContain("Starter Collector");
      expect(domCheck.text).toContain("Enterprise Sovereign");
      expect(domCheck.text).not.toContain("Kuroda & Lind");
      expect(domCheck.hasMailto).toBe(true);
      expect(domCheck.hasSpecLink).toBe(true);

      dirSnapshots[name] = {
        canvasHex: health.bodyCanvasHex,
        ctaBgHex: rgbToHex(domCheck.ctaBg),
        heroFigureWidth: domCheck.figWidth,
        h1Text: domCheck.h1,
      };
    }

    // Prove genuine visual/structural distinction between the three directions (not 3 copies of 1 file)
    expect(dirSnapshots.adapted!.heroFigureWidth).toBeGreaterThan(
      dirSnapshots.faithful!.heroFigureWidth + 200,
    );
    expect(dirSnapshots.evolved!.ctaBgHex).not.toBe(dirSnapshots.faithful!.ctaBgHex);

    const { stdout: fVsA } = await runSkillScript("diff_screenshots.mjs", [
      "--ref",
      path.join(TRANSFER_DIR, "directions/faithful-1440x900.png"),
      "--cand",
      path.join(TRANSFER_DIR, "directions/adapted-1440x900.png"),
    ]);
    const { stdout: aVsE } = await runSkillScript("diff_screenshots.mjs", [
      "--ref",
      path.join(TRANSFER_DIR, "directions/adapted-1440x900.png"),
      "--cand",
      path.join(TRANSFER_DIR, "directions/evolved-1440x900.png"),
    ]);
    expect(JSON.parse(fVsA).mismatchPct).toBeGreaterThan(5);
    expect(JSON.parse(aVsE).mismatchPct).toBeGreaterThan(5);
  });

  test("final migrated target preserves Helios Telemetry copy, links, and interactions while enforcing transferred taste", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });
    page.on("pageerror", (e) => pageErrors.push(e.message));

    const migratedHtml = path.join(TRANSFER_DIR, "migrated-target/index.html");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(fileUrl(migratedHtml), { waitUntil: "load" });
    await waitPageSettled(page);

    const health = await collectPageHealth(page);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(health.hasHorizontalOverflow).toBe(false);
    expect(health.brokenImages).toEqual([]);
    expect(health.clippedElements).toEqual([]);

    // Transferred taste invariants verified via real computed styles
    expect(health.bodyCanvasHex).toBe("#F4F1EA");
    expect(health.bodyInkHex).toBe("#1A1917");
    expect(health.zeroBorderRadius).toBe(true);
    expect(health.zeroBoxShadows).toBe(true);
    expect(health.zeroGradients).toBe(true);

    const ctaStyle = await page.evaluate(() => {
      const cta = document.querySelector("main a[href='#benchmarks']") as HTMLElement;
      const h1 = document.querySelector("h1") as HTMLElement;
      return {
        ctaBg: getComputedStyle(cta).backgroundColor,
        h1Font: getComputedStyle(h1).fontFamily,
        bodyText: (document.body.textContent ?? "").replace(/\s+/g, " "),
      };
    });
    expect(rgbToHex(ctaStyle.ctaBg)).toBe("#8C3F2B");
    expect(ctaStyle.h1Font.toLowerCase()).toContain("serif");

    // Verbatim Helios Telemetry brand, copy, pricing, and links preserved; zero reference brand leak
    expect(ctaStyle.bodyText).toContain("Helios Telemetry");
    expect(ctaStyle.bodyText).toContain(
      "Deterministic tail-based trace sampling across multi-region edge collectors without losing p99 latency outliers",
    );
    expect(ctaStyle.bodyText).toContain("$450 / month");
    expect(ctaStyle.bodyText).toContain("$2,200 / month");
    expect(ctaStyle.bodyText).toContain("Custom contract");
    expect(ctaStyle.bodyText).not.toContain("Kuroda & Lind");
    expect(ctaStyle.bodyText).not.toContain("Kamakura");

    for (const href of [
      "#main-content",
      "#pipeline",
      "#benchmarks",
      "#tiers",
      "#contact",
      "mailto:ops@helios-telemetry.example",
      "https://docs.helios-telemetry.example/spec",
    ]) {
      expect(await page.locator(`a[href="${href}"]`).count(), `link ${href}`).toBeGreaterThan(0);
    }

    // Real interactive workload filter tabs
    const allRows = page.locator("#benchmark-rows tr");
    expect(await allRows.count()).toBe(4);
    await page.locator('button[data-workload="grpc"]').click();
    expect(await page.locator('button[data-workload="grpc"]').getAttribute("aria-selected")).toBe("true");
    expect(await page.locator("#benchmark-rows tr:not([hidden])").count()).toBe(2);
    await page.locator('button[data-workload="http"]').click();
    expect(await page.locator("#benchmark-rows tr:not([hidden])").count()).toBe(1);
    await page.locator('button[data-workload="all"]').click();
    expect(await page.locator("#benchmark-rows tr:not([hidden])").count()).toBe(4);

    // Real interactive deterministic hash-ring disclosure
    const ringToggle = page.locator("#ring-toggle");
    const ringSpec = page.locator("#ring-spec");
    expect(await ringToggle.getAttribute("aria-expanded")).toBe("false");
    expect(await ringSpec.isHidden()).toBe(true);
    await ringToggle.click();
    expect(await ringToggle.getAttribute("aria-expanded")).toBe("true");
    expect(await ringSpec.isVisible()).toBe(true);
    expect(await ringSpec.textContent()).toContain("xxHash3-64");
  });
});
