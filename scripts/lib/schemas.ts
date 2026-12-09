/** Shapes and helpers shared by the schema modules of the repository scripts (ADR 0015). */
import * as v from "valibot";

export const PluginName = v.pipe(
  v.string("name must be a text"),
  v.maxLength(64, "name must have at most 64 characters"),
  v.regex(/^(?!.*(--|\.\.))[a-z0-9][a-z0-9.-]*$/, "name must use a-z, 0-9, dots and hyphens"),
);

export const Version = v.pipe(
  v.string("version must be a text"),
  v.regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/, "version must be semantic (1.2.3)"),
);

/**
 * Whether a value is a JSON object, not null and not an array.
 *
 * @param value Parsed external data.
 * @returns True for a mapping.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Schema of an object that keeps unknown keys and rejects arrays, which
 * `v.looseObject` accepts.
 *
 * @param entries Schemas of the known keys.
 * @returns The object schema.
 */
export function plainObject<const E extends v.ObjectEntries>(entries: E) {
  return v.pipe(v.custom<Record<string, unknown>>(isPlainObject, "must be a mapping"), v.looseObject(entries));
}

export const Marketplace = v.looseObject({
  plugins: v.optional(
    v.array(
      v.looseObject({
        name: v.pipe(v.string(), v.nonEmpty()),
        source: v.optional(v.union([v.string(), plainObject({ sha: v.optional(v.unknown()) })])),
        version: v.optional(v.string()),
        hooks: v.optional(v.unknown()),
        agents: v.optional(v.union([v.string(), v.array(v.string())])),
      }),
    ),
  ),
});

/**
 * Assert that a value has the shape of a schema. The value is returned as it
 * was, so rewriting a file keeps its key order.
 *
 * @param schema Schema without transformations.
 * @param value Parsed external data.
 * @param label Name of the source, used in the error.
 * @returns The same value, typed.
 * @throws With the path and message of every issue.
 */
export function check<const S extends v.GenericSchema>(schema: S, value: unknown, label: string): v.InferOutput<S> {
  const result = v.safeParse(schema, value);
  if (!result.success) {
    const issues = result.issues.map((i) => `${v.getDotPath(i) ?? "/"}: ${i.message}`);
    throw new Error(`${label}: ${issues.join("; ")}`);
  }
  return value as v.InferOutput<S>;
}

/**
 * Reject any argument, for scripts that take none.
 *
 * @param argv Command line arguments.
 * @throws When there is at least one argument.
 */
export function noArguments(argv: string[]): void {
  if (argv.length > 0) throw new Error(`unexpected arguments: ${argv.join(" ")}`);
}
