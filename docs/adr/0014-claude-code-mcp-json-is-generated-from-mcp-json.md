# Claude Code's .mcp.json is generated from mcp.json

The Agent Plugins standard puts MCP servers in `mcp.json` at the plugin root. Claude Code reads `.mcp.json`, and the two behave differently (checked with Claude Code 2.1.337):

- It leaves `${PLUGIN_ROOT}` as literal text; its variables are `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}`.
- It resolves a relative `command` or argument in the open project, not in the plugin. A plugin with `"command": "./bin/server"` ran the `bin/server` of the project.
- It ignores `cwd`; the standard starts a server in the plugin root when `cwd` is omitted.
- It does not set `PLUGIN_ROOT` or `PLUGIN_DATA` for the server process.

`mcp.json` stays the source. `pnpm sync-runtime` writes a `.mcp.json` next to it, which is committed because plugins are installed from the repository. It drops `$schema`, writes `streamable-http` as `http`, and runs every `stdio` server through `sh -c 'cd "$1" && shift && exec "$@"'`: `$1` is the plugin root or the `cwd`, followed by the command and the arguments. A `./` command is written with the plugin root, because the standard resolves it there even when `cwd` is another directory. It adds `PLUGIN_ROOT` and `PLUGIN_DATA` to their `env`. It removes a `.mcp.json` that has no `mcp.json`.

`pnpm validate` fails when the two files do not match, and when `mcp.json` breaks a rule the translation relies on: the canonical `$schema`; a `command` that is a bare name or starts with `./`; a `cwd` that starts with `./`, `${PLUGIN_ROOT}` or `${PLUGIN_DATA}`; no `..` in either; and no `${...}` other than those two variables in `args`, `env` and `cwd`. Claude Code would expand any other from the user's environment, even in a `url` or a header.

- A server defined only for Claude Code cannot be written by hand in `.mcp.json`: the next sync removes or overwrites it.
- The wrapper needs `sh`, available on the supported platforms ([ADR 0006](0006-supported-platforms-are-macos-and-linux-only.md)).
- Claude Code creates the plugin data directory before it starts a server, but not a subdirectory of it: a `cwd` such as `${PLUGIN_DATA}/cache` fails until something creates it.
- Containment is checked on the text of the paths; a symlink that leaves the plugin is not detected.

Considered: a symlink `.mcp.json -> mcp.json` (none of the differences is solved); rejecting relative paths instead of wrapping (it cannot tell that `node server.js` is a path, and that would still run a file of the project); and `mcpServers` in the marketplace entry, as done for hooks (a second shared file, and `--plugin-dir` does not read it).
