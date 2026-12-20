import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { FIXTURES_DIR, runSkillScript } from "./helpers.ts";

test.describe("AC4: Sandbox-safe virtual route transport (--serve-dir) and portable skill validation", () => {
  test("capture_evidence.mjs --serve-dir serves root-relative CSS, SVG assets, ES modules, and 204 favicon via virtual route with zero loopback TCP", async () => {
    const fixtureDir = path.join(FIXTURES_DIR, "root-relative-site");
    const tmpOut = await mkdtemp(path.join(os.tmpdir(), "wtt-sandbox-route-"));

    try {
      for (const mode of ["auto", "route"] as const) {
        const modeOut = path.join(tmpOut, mode);
        const { stdout } = await runSkillScript("capture_evidence.mjs", [
          "--serve-dir",
          fixtureDir,
          "--path",
          "/index.html",
          "--transport",
          mode,
          "--out",
          modeOut,
          "--viewports",
          "1440x900,375x812",
          "--click-selector",
          "#route-toggle",
        ]);

        const cli = JSON.parse(stdout.trim());
        expect(cli.ok).toBe(true);

        const evidence = JSON.parse(await readFile(path.join(modeOut, "evidence.json"), "utf8"));
        expect(evidence.transportUsed).toBe("route");
        expect(evidence.sourceUrl).toBe("local://root-relative-site/index.html");
        expect(JSON.stringify(evidence)).not.toContain("/Users/");

        for (const vpKey of ["1440x900", "375x812"]) {
          const vp = evidence.viewports[vpKey];
          expect(vp.httpStatus).toBe(200);
          expect(vp.consoleErrors, `${mode} ${vpKey} console errors`).toEqual([]);
          expect(vp.pageErrors, `${mode} ${vpKey} page errors`).toEqual([]);
          expect(vp.telemetry.hasHorizontalOverflow).toBe(false);
          // Proves root-relative /assets/mark.svg loaded cleanly!
          expect(vp.telemetry.brokenImages).toEqual([]);
          // Proves root-relative /styles.css loaded cleanly!
          expect(vp.bodyCanvasHex).toBe("#F4F1EA");
          expect(vp.bodyInkHex).toBe("#1A1917");
          expect(vp.omissions.zeroBorderRadius).toBe(true);
          expect(vp.omissions.zeroBoxShadows).toBe(true);
          expect(vp.omissions.zeroGradients).toBe(true);

          const fullStat = await stat(path.join(modeOut, vp.screenshots.full));
          const foldStat = await stat(path.join(modeOut, vp.screenshots.fold));
          expect(fullStat.size).toBeGreaterThan(5_000);
          expect(foldStat.size).toBeGreaterThan(5_000);
        }

        // Proves root-relative ES module /app.js executed and hydrated interactive toggle!
        const click = evidence.interactions.clicks.find(
          (c: { selector: string }) => c.selector === "#route-toggle",
        );
        expect(click.before.ariaExpanded).toBe("false");
        expect(click.after.ariaExpanded).toBe("true");
        expect(click.controlledPanel.visible).toBe(true);
        expect(click.controlledPanel.borderLeft).toContain("2px solid");
      }
    } finally {
      await rm(tmpOut, { recursive: true, force: true });
    }
  });

  test("validate_skill.mjs verifies SKILL.md, references, agents/openai.yaml, all scripts, and native python3 PyYAML", async () => {
    const { stdout } = await runSkillScript("validate_skill.mjs", ["--json"]);
    const result = JSON.parse(stdout);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.pythonPyYamlAvailable).toBe(true);
    expect(result.scriptChecks.length).toBeGreaterThanOrEqual(5);
  });
});
