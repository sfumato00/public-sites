import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  EVAL_RUNS_DIR,
  FIXTURES_DIR,
  collectPageHealth,
  fileUrl,
  findHostAbsolutePaths,
  rgbToHex,
  runSkillScript,
  sha256File,
  waitPageSettled,
} from "./helpers.ts";

const TRANSFER_DIR = path.join(EVAL_RUNS_DIR, "transfer");
const BLIND_DIR = path.join(EVAL_RUNS_DIR, "blind-test");

test.describe("AC4: Multi-viewport final review, interactive stability, and isolated holdout blind test", () => {
  test("final migrated page passes desktop, mobile, narrow, reduced-motion, focus, and before/after review gates", async ({
    browser,
  }) => {
    const migratedHtml = path.join(TRANSFER_DIR, "migrated-target/index.html");
    const viewports: Array<[number, number]> = [
      [1440, 900],
      [375, 812],
      [320, 568],
    ];

    for (const [width, height] of viewports) {
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
        reducedMotion: width === 375 ? "reduce" : "no-preference",
      });
      const page = await context.newPage();
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error") consoleErrors.push(m.text());
      });
      page.on("pageerror", (e) => pageErrors.push(e.message));

      await page.goto(fileUrl(migratedHtml), { waitUntil: "load" });
      await waitPageSettled(page);

      const health = await collectPageHealth(page);
      expect(consoleErrors, `${width}x${height} console errors`).toEqual([]);
      expect(pageErrors, `${width}x${height} page errors`).toEqual([]);
      expect(health.hasHorizontalOverflow, `${width}x${height} horizontal overflow`).toBe(false);
      expect(health.brokenImages, `${width}x${height} broken images`).toEqual([]);
      expect(health.clippedElements, `${width}x${height} clipped elements`).toEqual([]);

      // Keyboard Tab focus visibility
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      const focusOutline = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) return null;
        const s = getComputedStyle(el);
        return { style: s.outlineStyle, width: s.outlineWidth };
      });
      expect(focusOutline?.style).not.toBe("none");
      expect(parseFloat(focusOutline?.width ?? "0")).toBeGreaterThanOrEqual(2);

      // Interactive workload filter & disclosure work on mobile & desktop alike
      await page.locator('button[data-workload="batch"]').click();
      expect(await page.locator("#benchmark-rows tr:not([hidden])").count()).toBe(1);
      await page.locator("#ring-toggle").click();
      expect(await page.locator("#ring-toggle").getAttribute("aria-expanded")).toBe("true");
      expect(await page.locator("#ring-spec").isVisible()).toBe(true);

      // Verify internal #anchor links resolve to live DOM targets
      for (const id of ["main-content", "pipeline", "benchmarks", "tiers", "contact"]) {
        expect(await page.locator(`#${id}`).count(), `#${id} exists`).toBe(1);
      }

      await context.close();
    }

    // Verify before/after screenshots, review report, and genuine measured visual transformation
    const reviewDir = path.join(TRANSFER_DIR, "review");
    for (const file of [
      "target-before-1440x900.png",
      "target-before-375x812.png",
      "target-after-1440x900.png",
      "target-after-375x812.png",
      "target-after-320x568.png",
      "evidence-after.json",
      "review-report.md",
    ]) {
      const s = await stat(path.join(reviewDir, file));
      expect(s.size, `review artifact ${file}`).toBeGreaterThan(500);
    }

    const { stdout: beforeAfterJson } = await runSkillScript("diff_screenshots.mjs", [
      "--ref",
      path.join(reviewDir, "target-before-1440x900.png"),
      "--cand",
      path.join(reviewDir, "target-after-1440x900.png"),
    ]);
    const beforeAfter = JSON.parse(beforeAfterJson);
    expect(beforeAfter.mismatchPct).toBeGreaterThan(25);

    const reviewReport = await readFile(path.join(reviewDir, "review-report.md"), "utf8");
    expect(reviewReport).toMatch(/baseline/i);
    expect(reviewReport).toMatch(/deviation|issue|fixed/i);
    expect(reviewReport).toMatch(/remaining/i);
  });

  test("holdout blind test preserves pre-reveal SHA-256 integrity and verifies both predicted & holdout pages on desktop and mobile", async ({
    browser,
  }) => {
    const predDir = path.join(BLIND_DIR, "prediction");
    const revealDir = path.join(BLIND_DIR, "reveal");

    // 1. Verify Phase 1 sealed prediction manifest & recompute every SHA-256 hash
    const predManifest = JSON.parse(
      await readFile(path.join(predDir, "prediction-manifest.json"), "utf8"),
    );
    expect(predManifest.phase).toBe("sealed-before-reveal");
    expect(predManifest.holdoutVisualsRead).toBe(false);
    expect(
      (predManifest.inputsUsed as string[]).every(
        (p) => !p.includes("/sealed/") && !p.includes("dossier.html"),
      ),
    ).toBe(true);

    const hashEntries = Object.entries(predManifest.hashes as Record<string, string>);
    expect(hashEntries.length).toBeGreaterThanOrEqual(4);
    for (const [relFile, expectedHash] of hashEntries) {
      const actualHash = await sha256File(path.join(predDir, relFile));
      expect(actualHash, `sealed hash for prediction/${relFile}`).toBe(expectedHash);
    }

    // 2. Verify Phase 2 reveal happened strictly AFTER sealing
    const revealManifest = JSON.parse(
      await readFile(path.join(revealDir, "reveal-manifest.json"), "utf8"),
    );
    expect(revealManifest.predictionHashesVerified).toBe(true);
    expect(revealManifest.sealedAt).toBe(predManifest.sealedAt);
    expect(Date.parse(revealManifest.revealedAt)).toBeGreaterThan(Date.parse(predManifest.sealedAt));

    for (const artifact of [
      "diff-1440x900.png",
      "diff-1440x900.json",
      "diff-375x812.png",
      "diff-375x812.json",
      "blind-test-report.md",
    ]) {
      const s = await stat(path.join(revealDir, artifact));
      expect(s.size, `blind reveal artifact ${artifact}`).toBeGreaterThan(100);
    }

    const blindReport = await readFile(path.join(revealDir, "blind-test-report.md"), "utf8");
    expect(blindReport).toMatch(/Rule Missing/i);
    expect(blindReport).toMatch(/Rule Ambiguous/i);

    // 3. Render BOTH the blind-predicted holdout page and the real reference holdout page at 1440x900 and 375x812
    const pagesToCheck = [
      { label: "blind-prediction", html: path.join(predDir, "index.html") },
      { label: "reference-holdout", html: path.join(FIXTURES_DIR, "reference-holdout/sealed/dossier.html") },
    ];

    for (const target of pagesToCheck) {
      for (const [width, height] of [
        [1440, 900],
        [375, 812],
      ] as Array<[number, number]>) {
        const context = await browser.newContext({
          viewport: { width, height },
          deviceScaleFactor: 1,
        });
        const page = await context.newPage();
        const consoleErrors: string[] = [];
        const pageErrors: string[] = [];
        page.on("console", (m) => {
          if (m.type() === "error") consoleErrors.push(m.text());
        });
        page.on("pageerror", (e) => pageErrors.push(e.message));

        await page.goto(fileUrl(target.html), { waitUntil: "load" });
        await waitPageSettled(page);
        const health = await collectPageHealth(page);

        expect(consoleErrors, `${target.label} ${width}x${height} console errors`).toEqual([]);
        expect(pageErrors, `${target.label} ${width}x${height} page errors`).toEqual([]);
        expect(health.hasHorizontalOverflow, `${target.label} ${width}x${height} overflow`).toBe(false);
        expect(health.brokenImages, `${target.label} ${width}x${height} broken images`).toEqual([]);
        expect(health.clippedElements, `${target.label} ${width}x${height} clipped`).toEqual([]);

        // Shared design system invariants held on unseen holdout page
        expect(health.bodyCanvasHex).toBe("#F4F1EA");
        expect(health.bodyInkHex).toBe("#1A1917");
        expect(health.zeroBorderRadius).toBe(true);
        expect(health.zeroBoxShadows).toBe(true);
        expect(health.zeroGradients).toBe(true);

        const ctaBg = await page.evaluate(() =>
          getComputedStyle(document.querySelector('main a[href="#inquiry"]')!).backgroundColor,
        );
        expect(rgbToHex(ctaBg)).toBe("#8C3F2B");

        // Disclosure toggle functions on both desktop and mobile
        const toggle = page.locator("#assembly-toggle");
        const panel = page.locator("#assembly-panel");
        expect(await toggle.getAttribute("aria-expanded")).toBe("false");
        expect(await panel.isHidden()).toBe(true);
        await toggle.click();
        expect(await toggle.getAttribute("aria-expanded")).toBe("true");
        expect(await panel.isVisible()).toBe(true);

        await context.close();
      }
    }

    // 4. Verify zero host-absolute paths leaked into any eval-run text artifacts
    const leakedPaths = await findHostAbsolutePaths(EVAL_RUNS_DIR);
    expect(leakedPaths).toEqual([]);
  });
});
