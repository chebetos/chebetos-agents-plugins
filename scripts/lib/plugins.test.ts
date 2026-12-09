import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { skillEntrypoints } from "./plugins.ts";

test("schema modules are not entrypoints", () => {
  const skill = mkdtempSync(join(tmpdir(), "skill-"));
  mkdirSync(join(skill, "scripts"));
  writeFileSync(join(skill, "scripts", "greet.ts"), "");
  writeFileSync(join(skill, "scripts", "greet.schema.ts"), "");

  expect(skillEntrypoints(skill)).toEqual(["greet"]);
});
