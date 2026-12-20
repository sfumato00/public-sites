import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  EVAL_RUNS_DIR,
  FIXTURES_DIR,
  collectPageHealth,
  fileUrl,
  runSkillScript,
  waitPageSettled,
} from "./helpers.ts";

test.describe("AC3: Cross-OS font portability audit and generic fallback layout resilience", () => {
  test("capture_evidence.mjs detects OS-locked local fonts and flags high cross-OS portability risk", async () => {
    const tmpOut = await mkdtemp(path.join(os.tmpdir(), "wtt-font-audit-"));
    try {
      await runSkillScript("capture_evidence.mjs", [
        "--serve-dir",
        path.join(FIXTURES_DIR, "reference-site"),
        "--path",
        "/index.html",
        "--out",
        tmpOut,
        "--viewports",
        "1440x900",
        "--skip-interactions",
      ]);

      const evidence = JSON.parse(await readFile(path.join(tmpOut, "evidence.json"), "utf8"));
      const fonts = evidence.viewports["1440x900"].fonts;
      expect(fonts).toBeTruthy();
      expect(Array.isArray(fonts.loadedWebfonts)).toBe(true);
      expect(fonts.stacks.length).toBeGreaterThanOrEqual(3);

      // Reference site uses zero @font-face declarations
      expect(fonts.loadedWebfonts).toEqual([]);

      // On macOS, Iowan Old Style & Avenir Next resolve as OS-locked local fonts -> high risk;
      // on Linux/Windows without those fonts, generic fallbacks resolve cleanly -> low risk.
      if (process.platform === "darwin") {
        expect(fonts.hasOsLockedFonts).toBe(true);
        expect(fonts.portabilityRisk).toBe("high");
        const displayStack = fonts.stacks.find((s: { roles: string[] }) => s.roles.includes("h1"));
        const bodyStack = fonts.stacks.find((s: { roles: string[] }) => s.roles.includes("body"));
        expect(displayStack.osLocked).toBe(true);
        expect(displayStack.resolutionSource).toBe("local-os");
        expect(displayStack.fallbackGuidance).toMatch(/WOFF2|size-adjust|fallback/i);
        expect(bodyStack.osLocked).toBe(true);
      } else {
        expect(["low", "medium", "high"]).toContain(fonts.portabilityRisk);
      }

      // Cross-OS root-relative fixture uses only universal/generic stacks (Georgia, Arial, ui-monospace) -> low risk
      const tmpGeneric = path.join(tmpOut, "generic");
      await runSkillScript("capture_evidence.mjs", [
        "--serve-dir",
        path.join(FIXTURES_DIR, "root-relative-site"),
        "--path",
        "/index.html",
        "--out",
        tmpGeneric,
        "--viewports",
        "1440x900",
        "--skip-interactions",
      ]);
      const genericEvidence = JSON.parse(await readFile(path.join(tmpGeneric, "evidence.json"), "utf8"));
      expect(genericEvidence.viewports["1440x900"].fonts.hasOsLockedFonts).toBe(false);
      expect(genericEvidence.viewports["1440x900"].fonts.portabilityRisk).toBe("low");
    } finally {
      await rm(tmpOut, { recursive: true, force: true });
    }
  });

  test("stripping OS-local fonts to generic cross-OS fallbacks preserves zero overflow, zero clipping, and working interactions across desktop, mobile, and narrow viewports", async ({
    browser,
  }) => {
    const fallbackOverrideCss = `
      html, body, p, td, li { font-family: Arial, Helvetica, sans-serif !important; }
      h1, h2, h3, blockquote, .project-name { font-family: Georgia, "Times New Roman", serif !important; }
      code, pre, th, .eyebrow, .brand-mark, nav a, button, a[class*='cta'], figcaption, .num, .code {
        font-family: "Courier New", Courier, monospace !important;
      }
    `;

    const targets = [
      {
        name: "reference-site",
        html: path.join(FIXTURES_DIR, "reference-site/index.html"),
        tabSelector: 'button[data-filter="civic"]',
        disclosureSelector: "#method-toggle",
      },
      {
        name: "migrated-target",
        html: path.join(EVAL_RUNS_DIR, "transfer/migrated-target/index.html"),
        tabSelector: 'button[data-workload="grpc"]',
        disclosureSelector: "#ring-toggle",
      },
    ];

    for (const target of targets) {
      for (const [width, height] of [
        [1440, 900],
        [375, 812],
        [320, 568],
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
        await page.addStyleTag({ content: fallbackOverrideCss });
        await waitPageSettled(page);

        const health = await collectPageHealth(page);
        expect(consoleErrors, `${target.name} ${width}x${height} console errors`).toEqual([]);
        expect(pageErrors, `${target.name} ${width}x${height} page errors`).toEqual([]);
        expect(health.hasHorizontalOverflow, `${target.name} ${width}x${height} overflow under fallback fonts`).toBe(
          false,
        );
        expect(health.brokenImages, `${target.name} ${width}x${height} broken images`).toEqual([]);
        expect(health.clippedElements, `${target.name} ${width}x${height} clipped elements`).toEqual([]);

        // Verify H1 actually rendered with fallback serif and remains comfortably readable within viewport width
        const h1Box = await page.evaluate(() => {
          const h1 = document.querySelector("h1")!;
          const s = getComputedStyle(h1);
          const r = h1.getBoundingClientRect();
          return { font: s.fontFamily, width: r.width, height: r.height, right: r.right };
        });
        expect(h1Box.font).toContain("Georgia");
        expect(h1Box.height).toBeGreaterThan(30);
        expect(h1Box.right).toBeLessThanOrEqual(width + 0.5);

        // Key interactions continue working under fallback typography
        await page.locator(target.tabSelector).click();
        expect(await page.locator(target.tabSelector).getAttribute("aria-selected")).toBe("true");
        await page.locator(target.disclosureSelector).click();
        expect(await page.locator(target.disclosureSelector).getAttribute("aria-expanded")).toBe("true");

        await context.close();
      }
    }
  });
});
