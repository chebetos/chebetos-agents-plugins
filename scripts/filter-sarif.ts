#!/usr/bin/env bun
/**
 * Removes suppressed results from a SARIF report, in place. SkillSpector marks
 * baseline findings with `suppressions`, but code scanning still opens them.
 */
import { readFileSync, writeFileSync } from "node:fs";

interface SarifLog {
  runs: { results?: { suppressions?: unknown[] }[] }[];
}

/**
 * Rewrite a SARIF file without its suppressed results.
 *
 * @param argv Command line arguments: the path of the SARIF file.
 */
export function main(argv: string[]): void {
  const [file] = argv;
  if (!file) throw new Error("usage: bun scripts/filter-sarif.ts ${sarif}");
  const log = JSON.parse(readFileSync(file, "utf8")) as SarifLog;
  for (const run of log.runs) {
    run.results = (run.results ?? []).filter((r) => !r.suppressions?.length);
  }
  writeFileSync(file, `${JSON.stringify(log, null, 2)}\n`);
}

if (import.meta.main) main(process.argv.slice(2));
