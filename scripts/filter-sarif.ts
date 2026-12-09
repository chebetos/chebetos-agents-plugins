#!/usr/bin/env bun
/**
 * Removes suppressed results from a SARIF report, in place. SkillSpector marks
 * baseline findings with `suppressions`, but code scanning still opens them.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { SarifLog, parseInput } from "./filter-sarif.schema.ts";
import { check } from "./lib/schemas.ts";

/**
 * Rewrite a SARIF file without its suppressed results.
 *
 * @param argv Command line arguments: the path of the SARIF file.
 */
export function main(argv: string[]): void {
  const { file } = parseInput(argv);
  const log = check(SarifLog, JSON.parse(readFileSync(file, "utf8")), file);
  for (const run of log.runs) {
    run.results = (run.results ?? []).filter((r) => !r.suppressions?.length);
  }
  writeFileSync(file, `${JSON.stringify(log, null, 2)}\n`);
}

if (import.meta.main) main(process.argv.slice(2));
