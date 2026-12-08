/** Validation of the external data of `validate` (ADR 0015). */
import * as v from "valibot";
import { Version } from "./lib/schemas.ts";

export { Marketplace, check, noArguments as parseInput } from "./lib/schemas.ts";

const SKILL_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const AGENT_COLORS = ["red", "blue", "green", "yellow", "purple", "orange", "pink", "cyan"] as const;

export const ReleaseConfig = v.looseObject({
  packages: v.optional(
    v.pipe(
      v.custom<Record<string, unknown>>((value) => typeof value === "object" && value !== null && !Array.isArray(value), "packages must be a mapping"),
      v.record(v.string(), v.looseObject({})),
    ),
  ),
});

export const ReleaseManifest = v.record(v.string(), Version);

export const Frontmatter = v.custom<Record<string, unknown>>(
  (value) => typeof value === "object" && value !== null && !Array.isArray(value),
  "frontmatter must be a YAML mapping",
);

function required(field: string): v.GenericSchema<unknown> {
  const message = `frontmatter "${field}" is required`;
  return v.pipe(v.string(message), v.check((text) => text.trim() !== "", message));
}

function problems(rules: [v.GenericSchema<unknown>, unknown][]): string[] {
  return rules.flatMap(([schema, value]) => v.safeParse(schema, value).issues?.map((i) => i.message) ?? []);
}

/**
 * Check the required fields of a skill frontmatter.
 *
 * @param fm Parsed frontmatter.
 * @param dirName Directory of the skill, which the name must equal.
 * @returns One message per broken rule.
 */
export function skillProblems(fm: Record<string, unknown>, dirName: string): string[] {
  const name = v.pipe(
    v.string('frontmatter "name" is required'),
    v.nonEmpty('frontmatter "name" is required'),
    v.check(
      (text) => text.length <= 64 && SKILL_NAME.test(text),
      (issue) => `name "${String(issue.input)}" must be 1-64 chars of a-z, 0-9 and single hyphens`,
    ),
    v.check(
      (text) => text === dirName,
      (issue) => `name "${String(issue.input)}" must equal its directory "${dirName}"`,
    ),
  );
  return problems([
    [name, fm.name],
    [required("description"), fm.description],
  ]);
}

/**
 * Check the frontmatter of a plugin subagent.
 *
 * @param fm Parsed frontmatter.
 * @param base File name without extension, which the name must equal.
 * @returns One message per broken rule.
 */
export function agentProblems(fm: Record<string, unknown>, base: string): string[] {
  const model = 'frontmatter "model" is required';
  const found = problems([
    [v.literal(base, `name must equal the file name "${base}"`), fm.name],
    [required("description"), fm.description],
    [v.pipe(v.string(model), v.nonEmpty(model)), fm.model],
    [v.picklist(AGENT_COLORS, `"color" must be one of ${AGENT_COLORS.join(", ")}`), fm.color],
  ]);
  if (fm.tools === undefined && fm.disallowedTools === undefined) {
    found.push('set "tools" or "disallowedTools"; plugin agents must not inherit everything');
  }
  for (const field of ["hooks", "permissionMode", "mcpServers"]) {
    if (fm[field] !== undefined) found.push(`"${field}" is ignored for plugin subagents; limit the agent with "tools"`);
  }
  return found;
}
