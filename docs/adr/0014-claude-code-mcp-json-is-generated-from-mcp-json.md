# Claude Code's .mcp.json is generated from mcp.json

The Agent Plugins standard puts MCP servers in `mcp.json` at the plugin root and expands `${PLUGIN_ROOT}` and `${PLUGIN_DATA}` in `args`, `env` and `cwd`. Claude Code reads `.mcp.json` and expands `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}`; checked in `args` with Claude Code 2.1.337, it leaves `${PLUGIN_ROOT}` as literal text.

`mcp.json` stays the source. `pnpm sync-runtime` writes a `.mcp.json` next to it, which is committed because plugins are installed from the repository: it drops `$schema`, renames the two variables in the fields where the standard expands them, and writes the `streamable-http` type as `http`. It removes a `.mcp.json` that has no `mcp.json`, and `pnpm validate` fails when the two do not match.

- Only the variable names are a known incompatibility. The same check loaded a `streamable-http` server as HTTP and ignored `$schema`; writing `http` and dropping `$schema` is defensive.
- Expansion in `env` and `cwd` was not observed: the check ran in an untrusted folder, which does not start servers. Verify it with the first plugin that ships an MCP server.
- A server defined only for Claude Code cannot be written by hand in `.mcp.json`: the next sync removes or overwrites it.
- Claude Code may expand other `${VAR}` text that the standard keeps literal. The translation does not escape it, so do not rely on a literal `${...}` in `mcp.json`.

Considered: a symlink `.mcp.json -> mcp.json` (the standard's variables would stay literal), and `mcpServers` in the marketplace entry, as done for hooks (it copies the servers into a second shared file, and `--plugin-dir` does not read the marketplace entry).
