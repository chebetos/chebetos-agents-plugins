# External data is validated with a schema module per script

Skill, hook and repository scripts act on data they do not control: arguments, environment variables, files and API responses. Every such value is validated before use: it is complete and consistent, has the expected type, numbers are within range, and a value of a closed set is one of its members.

Each entrypoint `scripts/${name}.ts` has a `scripts/${name}.schema.ts` next to it with the schemas and a `parseInput()` function that validates the arguments and the environment, so `main()` does not read them raw. The contents of files and API responses are validated where they are read, with the schemas of the same module through `check()` of `scripts/lib/schemas.ts`. `pnpm validate` rejects an entrypoint without its schema module or that does not import `parseInput` as a value (a type-only import or a comment does not count). `*.schema.ts` files are not entrypoints. The repository scripts (`scripts/*.ts`, without `lib/`) follow the same rule, and share shapes in `scripts/lib/schemas.ts`. The check cannot tell whether every input goes through a schema; review does that.

Schemas are written with Valibot, which infers the TypeScript types and bundles small. JSON Schema, validated with `ajv`, is used only when the schema already exists, such as the `$schema` of `plugin.json` and `mcp.json`.

## JSON Schema cache

`scripts/lib/schema-cache.ts` keeps downloaded schemas on disk (`.cache/schemas/` in the repository). A URL with a version in its path (`v2`, `1.0.0`) is kept forever. Any other URL is stored with its download time and downloaded again after 7 days; when that fails, the stale copy is used with a warning.

No skill script reads a JSON Schema yet. The module becomes a runtime template file, with its cache in `${CLAUDE_PLUGIN_DATA}/cache/schemas/`, together with the next change of the runtime layout, which `source` mode needs to import it.

Considered: JSON Schema everywhere (portable between languages, but the types are declared twice), and one validation module per skill (grows with every script of the skill).
