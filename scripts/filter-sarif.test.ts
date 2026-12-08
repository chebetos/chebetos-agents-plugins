import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main } from "./filter-sarif.ts";

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sarif-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("filter-sarif", () => {
  test("removes suppressed results and keeps the rest of the report", () => {
    const file = join(dir, "report.sarif");
    const open = { ruleId: "A" };
    const emptySuppressions = { ruleId: "B", suppressions: [] };
    const suppressed = { ruleId: "C", suppressions: [{ kind: "external" }] };
    const tool = { driver: { name: "SkillSpector" } };
    writeFileSync(
      file,
      JSON.stringify({ version: "2.1.0", runs: [{ tool, results: [open, suppressed, emptySuppressions] }] }),
    );

    main([file]);

    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({
      version: "2.1.0",
      runs: [{ tool, results: [open, emptySuppressions] }],
    });
  });

  test("fails when the report is missing", () => {
    expect(() => main([join(dir, "none.sarif")])).toThrow();
  });
});
