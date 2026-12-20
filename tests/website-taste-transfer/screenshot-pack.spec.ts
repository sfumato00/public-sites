import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { EVAL_RUNS_DIR, FIXTURES_DIR, runSkillScript } from "./helpers.ts";

test.describe("AC2: Deterministic PNG pixel sampling, multi-screenshot packs, and Unknown -> Derived Target Default contract", () => {
  test("inspect_screenshot.mjs extracts deterministic pixels, rails, 1px rules, corner sharpness, and Derived Target Defaults from single PNG", async () => {
    const refDesktopPng = path.join(FIXTURES_DIR, "reference-screenshot/reference-desktop-1440x900.png");
    const targetBeforePng = path.join(EVAL_RUNS_DIR, "transfer/review/target-before-1440x900.png");

    const tmpOut = await mkdtemp(path.join(os.tmpdir(), "wtt-shot-single-"));
    try {
      const reportPath = path.join(tmpOut, "single.json");
      await runSkillScript("inspect_screenshot.mjs", [
        "--image",
        refDesktopPng,
        "--out",
        reportPath,
      ]);

      const report = JSON.parse(await readFile(reportPath, "utf8"));
      expect(report.schema).toBe("website-taste-transfer.screenshot-evidence.v1");
      expect(report.sourceType).toBe("screenshot_only");
      expect(JSON.stringify(report)).not.toContain("/Users/");

      const desktop = report.views.desktop;
      expect(desktop.dimensions).toEqual({ width: 1440, height: 2167, aspectRatio: 0.665 });
      expect(desktop.canvasHex).toBe("#F4F1EA");
      expect(desktop.accentCandidates[0].hex).toBe("#8C3F2B");

      // Exact symmetric architectural rails & 1px hairline rules
      expect(desktop.contentRails.leftRailX).toBe(140);
      expect(desktop.contentRails.rightRailX).toBe(1299);
      expect(desktop.contentRails.contentWidthPx).toBe(1160);
      expect(desktop.contentRails.symmetricMargins).toBe(true);
      expect(desktop.horizontalRules.some((r: { y: number; fullBleed: boolean; hex: string }) => r.y === 68 && r.fullBleed && r.hex === "#D5CFC2")).toBe(true);
      expect(desktop.horizontalRules.some((r: { y: number; hex: string }) => r.y === 1010 && r.hex === "#1A1917")).toBe(true);

      // Sharp 90-degree CTA corners accurately detected as likelyZeroRadius
      expect(desktop.cornerChecks.length).toBeGreaterThan(0);
      expect(desktop.cornerChecks[0].sharpCornerCount).toBe(4);
      expect(desktop.cornerChecks[0].likelyZeroRadius).toBe(true);

      // Strict anti-fabrication coverage matrix + Derived Target Defaults for all missing dimensions
      expect(report.coverageMatrix.observed).toEqual(["desktop"]);
      expect(report.coverageMatrix.blindTestEligible).toBe(false);
      for (const missing of ["tablet", "mobile", "hover", "focus-visible", "scroll", "reduced-motion", "holdout"]) {
        expect(report.coverageMatrix.unknown).toContain(missing);
        expect(report.derivedTargetDefaults[missing]?.defaultRule.length).toBeGreaterThan(15);
      }

      // Discriminator check: rounded-pill CTA on original Helios screenshot must be detected as NOT zero-radius
      const { stdout: pillRaw } = await runSkillScript("inspect_screenshot.mjs", [
        "--image",
        targetBeforePng,
      ]);
      const pillReport = JSON.parse(pillRaw);
      expect(pillReport.views.desktop.canvasHex).toBe("#FFFFFF");
      expect(pillReport.views.desktop.accentCandidates[0].hex).toBe("#2563EB");
      expect(pillReport.views.desktop.cornerChecks[0].sharpCornerCount).toBe(0);
      expect(pillReport.views.desktop.cornerChecks[0].likelyZeroRadius).toBe(false);
    } finally {
      await rm(tmpOut, { recursive: true, force: true });
    }
  });

  test("multi-screenshot pack narrows Unknowns, enables holdout blind-test eligibility, and matches independent screenshot-pack eval", async () => {
    const desktopPng = path.join(FIXTURES_DIR, "reference-screenshot/reference-desktop-1440x900.png");
    const mobilePng = path.join(EVAL_RUNS_DIR, "analysis-url/evidence/viewport-375x812-full.png");
    const holdoutPng = path.join(EVAL_RUNS_DIR, "blind-test/reveal/reference/viewport-1440x900-full.png");

    // 1. Pack with desktop + mobile + holdout narrows unknowns and marks blindTestEligible=true
    const { stdout: packRaw } = await runSkillScript("inspect_screenshot.mjs", [
      "--pack",
      `desktop=${desktopPng},mobile=${mobilePng},holdout=${holdoutPng}`,
    ]);
    const pack = JSON.parse(packRaw);
    expect(pack.sourceType).toBe("screenshot_pack");
    expect(pack.coverageMatrix.observed).toEqual(["desktop", "mobile", "holdout"]);
    expect(pack.coverageMatrix.unknown).toEqual(["tablet", "hover", "focus-visible", "scroll", "reduced-motion"]);
    expect(pack.coverageMatrix.blindTestEligible).toBe(true);
    expect(pack.views.mobile.dimensions.width).toBe(375);
    expect(pack.views.mobile.canvasHex).toBe("#F4F1EA");
    expect(pack.views.holdout.canvasHex).toBe("#F4F1EA");

    // 2. Verify independent forward-test output under eval-runs/screenshot-pack/
    const evalDir = path.join(EVAL_RUNS_DIR, "screenshot-pack");
    const evalEvidence = JSON.parse(await readFile(path.join(evalDir, "screenshot-evidence.json"), "utf8"));
    const evalDesignMd = await readFile(path.join(evalDir, "DESIGN.md"), "utf8");

    expect(evalEvidence.sourceType).toBe("screenshot_pack");
    expect(evalEvidence.coverageMatrix.observed).toEqual(["desktop", "mobile"]);
    expect(evalEvidence.coverageMatrix.blindTestEligible).toBe(false);

    expect(evalDesignMd).toContain("source_type: screenshot_pack");
    expect(evalDesignMd).toContain("#F4F1EA");
    expect(evalDesignMd).toContain("#8C3F2B");
    expect(evalDesignMd).toContain("Derived Target Default");
    expect(evalDesignMd).toMatch(/hover/i);
    expect(evalDesignMd).toMatch(/focus-visible/i);
    expect(evalDesignMd).toMatch(/prefers-reduced-motion|reduced-motion/i);
    expect(evalDesignMd).toMatch(/blind test.*not (executed|performed)|no holdout/i);
    expect(evalDesignMd).not.toContain("/Users/");
  });
});
