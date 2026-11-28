---
name: plugin-authoring
description: Guidance on structuring plugins and marketplaces, writing hooks and MCP configuration, and choosing lint and security tooling. Use when creating, updating or reviewing a plugin, a marketplace or their CI.
disable-model-invocation: true
metadata:
  kind: reference
---

Plugin layout under the Agent Plugins standard and Claude Code, marketplace entries, hooks, MCP servers, deterministic lint and scan tooling, and plugin supply-chain security.

## Index

- [Structure](references/structure.md): load when creating a plugin, placing a component, or choosing names and versions.
- [Marketplace](references/marketplace.md): load when adding or editing a marketplace entry, an external entry or a source.
- [Hooks](references/hooks.md): load when writing, scoping or debugging a hook, including plugin-level hooks.
- [MCP](references/mcp.md): load when bundling an MCP server or letting a subagent use one.
- [Toolchain](references/toolchain.md): load when choosing, pinning or running linters, scanners and CI checks.
- [Security](references/security.md): load when publishing a plugin or reviewing a third-party plugin before install.
- [DECISIONS.md](DECISIONS.md): load before answering; it overrides what the Sources say.
- [SOURCES.md](SOURCES.md): load to check where a claim came from.
- [HISTORY.md](HISTORY.md): load to see what changed and when.
