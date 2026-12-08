/** Validation of the external data of `build` (ADR 0015). */
import * as v from "valibot";
import { PluginName, Version } from "./lib/schemas.ts";

export const PluginManifest = v.looseObject({ name: PluginName, version: Version });

/**
 * Validate the arguments of `build`.
 *
 * @param argv Command line arguments: one plugin directory name.
 * @param plugins Directory names under `plugins/`.
 * @returns The plugin to build.
 * @throws When there is not exactly one known plugin.
 */
export function parseInput(argv: string[], plugins: string[]): { plugin: string } {
  const result = v.safeParse(v.strictTuple([v.picklist(plugins)]), argv);
  if (!result.success) throw new Error("usage: bun scripts/build.ts ${plugin}");
  return { plugin: result.output[0] };
}
