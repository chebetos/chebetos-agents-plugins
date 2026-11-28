# MCP servers in plugins

The standard `mcp.json`, Claude Code's `.mcp.json`, transports, authentication, placeholders and how plugin MCP servers reach subagents. Read it before bundling or referencing an MCP server.

## Contents

- Two file shapes (conflict C24)
- Standard `mcp.json`
- Claude Code variants
- Transport choice
- Authentication and secrets
- Plugin MCP servers and subagents (decision D1)
- Operating notes

## Two file shapes (conflict C24)

| Aspect       | Agent Plugins `mcp.json`                                      | Claude Code `.mcp.json` and manifest `mcpServers`                                                                          |
| ------------ | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| File         | `mcp.json` at the plugin root                                 | `.mcp.json` at the plugin root, or inline `mcpServers`                                                                     |
| Top level    | exactly `$schema` and `mcpServers` [agent-plugins-spec 7.2.1] | `mcpServers` key in a manifest; plugin-dev never says if `.mcp.json` needs the wrapper [plugin-dev-mcp-integration Doubts] |
| Transports   | `stdio`, `streamable-http`, `sse` [agent-plugins-spec 7.2.1]  | `stdio`, `sse`, `http`, `ws` [plugin-dev-mcp-integration Server Types]                                                     |
| Placeholders | `${PLUGIN_ROOT}`, `${PLUGIN_DATA}` [agent-plugins-spec 9.2]   | `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${user_config.KEY}` [cc-plugins-reference Where each variable resolves] |

- For what this repo ships, use the standard form. List the Claude Code differences when you document a plugin (rule from decision D6).
- Claude Code's docs: `.mcp.json` loads first, then declared `mcpServers`; a later server with the same name replaces an earlier one [cc-plugins-reference mcpServers].
- Not verified in this run: whether Claude Code loads a root `mcp.json` (standard name) as it does `.mcp.json`. Test with `claude --plugin-dir ./plugins/x` and `/mcp`, and with `claude plugin details`, before promising it. When a plugin has its own manifest, entry-level `mcpServers` do not apply [cc-plugins-reference How entry fields combine], so do not use the marketplace entry to deliver MCP servers without testing.
- Tool names follow `mcp__plugin_${plugin}_${server}__${tool}`; the server is shown as `plugin:${plugin}:${server}`. Use the full name in matchers, permission rules and `allowed-tools` [szewczyk-plugin-creator components How to add an MCP server, rules Name a plugin's MCP tools in full]. plugin-dev's own naming example is inconsistent [plugin-dev-mcp-integration Doubts].

## Standard `mcp.json`

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcpServers": {
    "local-tool": {
      "type": "stdio",
      "command": "./bin/tool",
      "args": ["--data", "${PLUGIN_DATA}/cache"],
      "env": { "TOOL_HOME": "${PLUGIN_ROOT}/config" },
      "cwd": "${PLUGIN_ROOT}"
    },
    "remote": {
      "type": "streamable-http",
      "url": "https://mcp.example.com/mcp",
      "headers": { "X-Client": "my-plugin" }
    }
  }
}
```

- `$schema` version must match the one in `plugin.json`; a mismatch disables MCP for the plugin. An empty `mcpServers` is valid [agent-plugins-spec 7.2.1, 7.2.2, 10.1].
- Entries are closed variants: unknown fields or types invalidate that entry. `stdio` needs `command` (optional `args`, `env`, `cwd`); `streamable-http` and `sse` need `url` (optional `headers`) [agent-plugins-spec 7.2.1].
- stdio `command` is one token: a bare executable name or a `./` path inside the plugin. No arguments in it and no placeholder expansion in it. Bundled executables must use `./` [agent-plugins-spec 7.2.1].
- Do not rely on `PATH` to resolve a bare command; that is client defined [agent-plugins-spec 7.2.1]. The spec's own example uses `"command": "npx"`, which is unpinned and PATH dependent; do not copy it. Write a pinned form such as a bundled script or `pnpx ${package}@${version}` through a wrapper script (decision D7) [agent-plugins-spec 9.2 vs 7.2.1].
- `cwd` defaults to the plugin root and must start with `./`, `${PLUGIN_ROOT}` or `${PLUGIN_DATA}` [agent-plugins-spec 7.2.1].
- Remote `url`: absolute HTTP(S) with no userinfo and no fragment; HTTPS unless loopback [agent-plugins-spec 7.2.1].
- Placeholders expand only in `args` elements, `env` values and `cwd`, in a single pass. Not in `url`, `command`, header values or `env` keys. Never set `PLUGIN_ROOT` or `PLUGIN_DATA` in `env` [agent-plugins-spec 9.2].
- Declare every variable a server needs in `env`; do not depend on inherited ones [agent-plugins-spec 9.1].
- The spec defines no fallback between transports [agent-plugins-spec 7.2.1].

## Claude Code variants

```json
{
  "mcpServers": {
    "api": {
      "type": "http",
      "url": "https://api.example.com/mcp",
      "headers": { "Authorization": "Bearer ${user_config.API_TOKEN}" }
    }
  }
}
```

- `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` resolve in stdio `command`, `args`, `env`, and in http, sse and ws `url`, `headers` and `headersHelper` [cc-plugins-reference Where each variable resolves].
- A `.mcp.json` shape not wrapped in `mcpServers` appears in plugin-dev's examples; do not copy it blindly [plugin-dev-mcp-integration Doubts].
- Remote `https://` servers also reach claude.ai and Cowork; local stdio servers and a top-level `bin/` do not [szewczyk-plugin-creator components Best practices].
- `.mcpb` or `.dxt` bundle paths and `https://` bundle URLs are accepted for `mcpServers` [cc-plugins-reference mcpServers].
- Version-gated: MCP config validation needs Claude Code v2.1.281 or later, and `requestTimeout` v2.1.288 or later [cc-plugins-reference Doubts].

## Transport choice

| Need                                           | Choose                                     |
| ---------------------------------------------- | ------------------------------------------ |
| Local or custom server shipped with the plugin | stdio                                      |
| Hosted service with OAuth                      | `sse` or `http`, OAuth on first use        |
| Stateless REST style with a token              | `http` (`streamable-http` in the standard) |
| Real-time bidirectional                        | `ws` (Claude Code only)                    |

[plugin-dev-mcp-integration references/server-types.md Choosing the Right Type]

- Opinion in that source: latency and setup rows of its comparison matrix are unverified [plugin-dev-mcp-integration Doubts].
- stdio servers: stdout carries the protocol, so log to stderr; a stray `print` or `console.log` breaks the stream. Pass config through args or `env`, never stdin [plugin-dev-mcp-integration references/server-types.md stdio Best Practices, Troubleshooting].

## Authentication and secrets

- Header and `env` values in `mcp.json` are visible package data, not a secret mechanism. Never embed credentials there [agent-plugins-spec 7.2.1, 9.2].
- OAuth for `sse` and `http` needs no auth config: consent in the browser on first use; tokens are stored and refreshed by Claude Code, not exposed to plugins [plugin-dev-mcp-integration references/authentication.md OAuth]. Prefer OAuth when the service supports it.
- Claude Code: declare the value in `userConfig` with `"sensitive": true`, then reference `${user_config.KEY}`. Sensitive values are masked and stored in the platform secure store; do not ask users to hand-edit `settings.json` [cc-plugins-reference User configuration, Reference a saved value; szewczyk-plugin-creator rules Ask for plugin settings].
- `headersHelper` runs a script that prints JSON headers for short-lived credentials. Its semantics (timing, caching) are not documented in the Sources, and `${user_config.*}` is not allowed in it [cc-plugins-reference Fields that run through a shell; plugin-dev-mcp-integration Doubts].
- mTLS is not directly supported; wrap it in a local stdio server [plugin-dev-mcp-integration references/authentication.md mTLS].
- Never hardcode tokens, commit them, log them or put them in docs. Always send `Bearer` in the `Authorization` header value [plugin-dev-mcp-integration references/authentication.md DON'T].
- Use HTTPS or WSS only; plain `http://` or `ws://` to a non-loopback host triggers a validator warning [agent-plugins-spec 7.2.1; cc-plugins-reference Validate the manifest].
- plugin-dev both says "env vars, not files" and suggests a sourced `.env` file; prefer environment injection or `userConfig` [plugin-dev-mcp-integration Doubts].

## Plugin MCP servers and subagents (decision D1)

- A subagent that ships in a plugin ignores `mcpServers` in its frontmatter. Declare the servers at plugin level (`mcp.json` or `.mcp.json`) [szewczyk-plugin-creator components How to add a subagent; szewczyk-marketplace-creator rules put-hooks-and-mcp-servers].
- To let a subagent use the tools, list the full tool names in its `tools` allowlist (a comma-separated string), and name the specific tools, not a whole-server wildcard.
- To keep tool descriptions out of the main context, `mcpServers` in subagent frontmatter works only for standalone `.claude/agents/` files, not for plugin agents (Decision D1). Do not write the field in plugin agents.
- Pre-allow specific tools only. A wildcard such as `mcp__plugin_x_y__*` grants every tool of the server [plugin-dev-mcp-integration Permission Scoping]. Remember that `allowed-tools` is a pre-approval, not a restriction (see [security.md](security.md): read it for least privilege).
- plugin-dev says agents need no pre-allow list; that is an unverified claim [plugin-dev-mcp-integration Doubts].

## Operating notes

- Test loop: configure, install the plugin locally, run `/mcp` to list servers, tools and schemas, exercise a tool, read `claude --debug` output [plugin-dev-mcp-integration Testing MCP Integration].
- Config changes need a restart of Claude Code; plugin-dev contradicts itself on lazy versus eager connection [plugin-dev-mcp-integration Lifecycle Management, Doubts].
- MCP schema cost counts toward context; `claude plugin details` reports skill and agent descriptions only, so check MCP cost with `/context` [szewczyk-plugin-creator measure.md How to see what a plugin costs].
- Client-side concerns such as retries, timeouts, rate limits and batching (one filtered query over many per-id calls) apply to tool use; confirm before destructive operations [plugin-dev-mcp-integration SKILL.md Batching; references/tool-usage.md CRUD pattern].
- Not covered by the Sources: trust and approval prompts for project or plugin servers, versioning of `npx` servers, MCP resources and prompts [plugin-dev-mcp-integration Coverage].
