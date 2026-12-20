import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  EVAL_RUNS_DIR,
  FIXTURES_DIR,
  collectPageHealth,
  fileUrl,
  rgbToHex,
  runSkillScript,
  snapshotDirHashes,
  waitPageSettled,
} from "./helpers.ts";

test.describe("AC2: Live reference site & single-screenshot extraction", () => {
  test("live capture_evidence.mjs measures real computed styles, interactions, omissions, and leaves target untouched", async ({
    page,
  }) => {
    const refHtml = path.join(FIXTURES_DIR, "reference-site/index.html");
    const targetDir = path.join(FIXTURES_DIR, "target-site");
    const targetHashesBefore = await snapshotDirHashes(targetDir);

    const tmpOut = await mkdtemp(path.join(os.tmpdir(), "wtt-ac2-extract-"));
    try {
      const { stdout } = await runSkillScript("capture_evidence.mjs", [
        "--url",
        refHtml,
        "--out",
        tmpOut,
        "--viewports",
        "1440x900,768x1024,375x812",
        "--clip-rect",
        "0,0,1440,681",
        "--click-selector",
        '[data-filter="civic"],#method-toggle',
      ]);

      const cliResult = JSON.parse(stdout.trim());
      expect(cliResult.ok).toBe(true);
      expect(cliResult.screenshots).toContain("viewport-1440x900-full.png");
      expect(cliResult.screenshots).toContain("viewport-768x1024-full.png");
      expect(cliResult.screenshots).toContain("viewport-375x812-full.png");
      expect(cliResult.screenshots).toContain("viewport-1440x900-clip.png");
      expect(cliResult.screenshots).toContain("reduced-motion-1440x900.png");

      const evidence = JSON.parse(await readFile(path.join(tmpOut, "evidence.json"), "utf8"));
      expect(evidence.sourceUrl).not.toContain("/Users/");

      // Verify all three viewports have zero overflow, zero broken images, zero console/page errors
      for (const vpKey of ["1440x900", "768x1024", "375x812"]) {
        const vp = evidence.viewports[vpKey];
        expect(vp, `viewport ${vpKey} captured`).toBeTruthy();
        expect(vp.consoleErrors).toEqual([]);
        expect(vp.pageErrors).toEqual([]);
        expect(vp.telemetry.hasHorizontalOverflow).toBe(false);
        expect(vp.telemetry.brokenImages).toEqual([]);
        expect(vp.telemetry.clippedElements).toEqual([]);
        expect(vp.omissions.zeroBorderRadius).toBe(true);
        expect(vp.omissions.zeroBoxShadows).toBe(true);
        expect(vp.omissions.zeroGradients).toBe(true);
      }

      // Cross-check captured values against live browser rendering of reference-site
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(fileUrl(refHtml), { waitUntil: "load" });
      await waitPageSettled(page);

      const liveComputed = await page.evaluate(() => {
        const body = getComputedStyle(document.body);
        const cta = getComputedStyle(document.querySelector(".cta-primary")!);
        const h1 = getComputedStyle(document.querySelector("h1")!);
        return {
          bodyBg: body.backgroundColor,
          bodyColor: body.color,
          ctaBg: cta.backgroundColor,
          h1Size: h1.fontSize,
        };
      });

      const desktop = evidence.viewports["1440x900"];
      expect(desktop.bodyCanvasHex).toBe(rgbToHex(liveComputed.bodyBg));
      expect(desktop.bodyInkHex).toBe(rgbToHex(liveComputed.bodyColor));
      expect(desktop.palette.background.some((b: { hex: string }) => b.hex === rgbToHex(liveComputed.ctaBg))).toBe(
        true,
      );

      // Verify post-refinement typography, wrapper alignment, hover, focus, scroll, click & reduced-motion probes
      const h1Entry = desktop.typography.find((t: { role: string }) => t.role === "h1");
      expect(h1Entry.fontSize).toBe(liveComputed.h1Size);
      expect(desktop.typography.some((t: { selector: string }) => t.selector === "a.cta-primary")).toBe(true);
      expect(desktop.typography.some((t: { selector: string }) => t.selector === "p.section-intro")).toBe(true);
      expect(desktop.typography.some((t: { role: string }) => t.role === "figcaption")).toBe(true);
      expect(
        desktop.layoutWrappers.some(
          (w: { selector: string; alignItems: string }) =>
            w.selector.includes("hero-grid") && w.alignItems === "end",
        ),
      ).toBe(true);
      expect(
        desktop.layoutWrappers.some(
          (w: { selector: string; alignItems: string }) =>
            w.selector.includes("section-header") && w.alignItems === "baseline",
        ),
      ).toBe(true);

      expect(evidence.interactions.hover.some((h: { changedProps: string[] }) => h.changedProps.length > 0)).toBe(
        true,
      );
      expect(
        evidence.interactions.focusVisible.some(
          (f: { matchesFocusVisible: boolean; outlineWidth: string }) =>
            f.matchesFocusVisible && f.outlineWidth === "2px",
        ),
      ).toBe(true);
      expect(evidence.interactions.scroll.after.position).toBe("sticky");
      expect(evidence.interactions.clicks).toHaveLength(2);
      const disclosureClick = evidence.interactions.clicks.find(
        (c: { selector: string }) => c.selector === "#method-toggle",
      );
      expect(disclosureClick.before.ariaExpanded).toBe("false");
      expect(disclosureClick.after.ariaExpanded).toBe("true");
      expect(disclosureClick.controlledPanel.visible).toBe(true);
      expect(disclosureClick.controlledPanel.borderLeft).toContain("2px solid");
      expect(evidence.reducedMotion.prefersReducedMotionMatched).toBe(true);

      // Verify independent analysis-url eval run traced measured values back to evidence.json
      const urlDesignMd = await readFile(path.join(EVAL_RUNS_DIR, "analysis-url/DESIGN.md"), "utf8");
      const urlEvidence = JSON.parse(
        await readFile(path.join(EVAL_RUNS_DIR, "analysis-url/evidence/evidence.json"), "utf8"),
      );
      expect(urlDesignMd).toContain(urlEvidence.viewports["1440x900"].bodyCanvasHex);
      expect(urlDesignMd).toContain(urlEvidence.viewports["1440x900"].bodyInkHex);
      expect(urlDesignMd).toContain("#8C3F2B");
      expect(urlDesignMd).toContain("#D5CFC2");
      expect(urlDesignMd).toContain("Measured");
      expect(urlDesignMd).not.toContain("/Users/");
    } finally {
      await rm(tmpOut, { recursive: true, force: true });
    }

    // Confirm target fixture files were completely untouched by analysis mode
    const targetHashesAfter = await snapshotDirHashes(targetDir);
    expect(targetHashesAfter).toEqual(targetHashesBefore);

    // Also render original target fixture to prove it still has its untouched pre-transfer SaaS styles
    await page.goto(fileUrl(path.join(targetDir, "index.html")), { waitUntil: "load" });
    await waitPageSettled(page);
    const targetHealth = await collectPageHealth(page);
    expect(targetHealth.bodyCanvasHex).toBe("#FFFFFF");
    expect(targetHealth.zeroBorderRadius).toBe(false);
    expect(targetHealth.zeroBoxShadows).toBe(false);
  });

  test("single-screenshot analysis keeps unobserved breakpoints, states, and blind test explicitly Unknown", async () => {
    const pngPath = path.join(FIXTURES_DIR, "reference-screenshot/reference-desktop-1440x900.png");
    const pngStat = await stat(pngPath);
    expect(pngStat.size).toBeGreaterThan(20_000);

    const shotDesignMd = await readFile(path.join(EVAL_RUNS_DIR, "analysis-screenshot/DESIGN.md"), "utf8");
    expect(shotDesignMd).toContain("source_type: screenshot_only");
    expect(shotDesignMd).not.toContain("/Users/");

    // Core visually observable palette/geometry captured without claiming DOM-measured CSS font files
    expect(shotDesignMd).toContain("#F4F1EA");
    expect(shotDesignMd).toContain("#1A1917");
    expect(shotDesignMd).toContain("#8C3F2B");
    expect(shotDesignMd).toContain("#D5CFC2");

    // Extract the Unknowns section and verify missing interactive states, breakpoints, motion, and fonts stay Unknown
    const unknownsIdx = shotDesignMd.indexOf("Unknowns & Evidence Gaps");
    expect(unknownsIdx).toBeGreaterThan(0);
    const unknownsSection = shotDesignMd.slice(unknownsIdx);
    expect(unknownsSection).toMatch(/tablet|768x1024/i);
    expect(unknownsSection).toMatch(/mobile|375x812/i);
    expect(unknownsSection).toMatch(/:hover/i);
    expect(unknownsSection).toMatch(/:focus-visible/i);
    expect(unknownsSection).toMatch(/prefers-reduced-motion/i);
    expect(unknownsSection).toMatch(/font-family|font/i);

    // Must never claim a completed holdout blind test from one static screenshot
    expect(shotDesignMd).toMatch(/blind test.*not performed|not executed|single static/i);
  });
});
