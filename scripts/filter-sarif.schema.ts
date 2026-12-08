/** Validation of the external data of `filter-sarif` (ADR 0015). */
import { existsSync } from "node:fs";
import * as v from "valibot";

const Arguments = v.pipe(v.array(v.string()), v.length(1, "usage: bun scripts/filter-sarif.ts ${sarif}"));

const Report = v.pipe(
  v.string(),
  v.endsWith(".sarif", "the report must be a .sarif file"),
  v.check((path) => existsSync(path), "the report does not exist"),
);

export const SarifLog = v.looseObject({
  runs: v.array(
    v.looseObject({
      results: v.optional(v.array(v.looseObject({ suppressions: v.optional(v.array(v.unknown())) }))),
    }),
  ),
});

/**
 * Validate the arguments of `filter-sarif`.
 *
 * @param argv Command line arguments: the path of the SARIF file.
 * @returns The path of the report.
 * @throws When it is not exactly one existing `.sarif` file.
 */
export function parseInput(argv: string[]): { file: string } {
  return { file: v.parse(Report, v.parse(Arguments, argv)[0]) };
}
