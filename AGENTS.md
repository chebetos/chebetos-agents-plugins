# AGENTS.md

Marketplace of agent plugins (skills, subagents, MCP servers) for daily engineering work.
Plugins follow the open Agent Plugins standard; Claude Code and APM consume them from this repo.

## References

| Topic | Source |
| --- | --- |
| Plugin package format (normative) | <https://agent-plugins.org/specification> |
| Skill format (`SKILL.md`) | <https://agentskills.io/specification> |
| Claude Code marketplaces | <https://code.claude.com/docs/en/plugins/marketplace-reference.md> |
| APM (Microsoft Agent Package Manager) | <https://microsoft.github.io/apm/> |

## Standard vs. harness-specific

When sources conflict, the Agent Plugins standard wins. Anything else is an extension and stays isolated.

| Piece | Status |
| --- | --- |
| `plugins/<name>/plugin.json` (closed schema, `$schema` required) | Standard |
| `plugins/<name>/skills/<skill>/SKILL.md` | Standard (Agent Skills) |
| `plugins/<name>/mcp.json` (`$schema` + `mcpServers`) | Standard |
| `plugins/<name>/<reverse.domain>/...` (e.g. hooks, agents) | Standard extension namespace, owned by that client |
| `.claude-plugin/marketplace.json` | Claude Code catalog format, NOT part of the standard |
| APM marketplace/`apm.yml` | APM-specific, see "APM" below |

Hooks, subagents and commands are outside Agent Plugins v1. Do not add them to `plugin.json`
(unknown top-level fields are schema violations); put them under a reverse-domain directory.

## Layout

```text
.claude-plugin/marketplace.json   # Claude Code catalog; one entry per plugin
plugins/<name>/
  plugin.json                     # standard manifest; source of truth for the plugin version
  skills/<skill>/SKILL.md         # skill dir name == frontmatter `name`
  mcp.json                        # optional
scripts/validate.mjs              # repo validation
release-please-config.json        # per-plugin release configuration
```

`plugins/hello/` is a disposable example that proves the layout and the release pipeline.

## Commands

```bash
node scripts/validate.mjs         # manifests, SKILL.md frontmatter, version consistency
claude plugin validate .          # Claude Code's own marketplace validation
claude plugin validate ./plugins/<name>
```

## Adding a plugin

1. Create `plugins/<name>/plugin.json` (name 1-64 chars, `a-z0-9.-`, no `--`/`..`) with `version: "0.1.0"`.
2. Add skills under `plugins/<name>/skills/<skill>/SKILL.md` (Agent Skills spec).
3. Add an entry to `.claude-plugin/marketplace.json` (`name` equal to `plugin.json` name, `source: "./plugins/<name>"`, same `version`).
4. Register the package in `release-please-config.json` and `.release-please-manifest.json`.
5. Run the validation commands above.

## Commits and releases

- Conventional Commits, scope = plugin name (`feat(hello): ...`, `fix(hello): ...`); repo-wide changes use no scope or `chore`.
- Do not edit `version` fields or `CHANGELOG.md` by hand: the release workflow bumps the plugin and the marketplace.
- Keep commits atomic; never commit secrets or internal/corporate URLs.
