# Plugin structure

Layout, manifest, naming and versioning of a plugin under the Agent Plugins standard and under Claude Code. Read it before creating a plugin or moving a component.

## Contents

- Two layouts, one rule for this repo
- The standard manifest
- Where each component lives
- Path variables
- Naming
- Versioning with release-please
- Optional files
- Checks

## Two layouts, one rule for this repo

Two documents describe a plugin, and they disagree on where the manifest lives.

| Aspect               | Agent Plugins standard                                                    | Claude Code native                                                                                                  |
| -------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Manifest             | `plugin.json` at the plugin root, mandatory [agent-plugins-spec 4.1, 5.1] | `.claude-plugin/plugin.json`, optional [cc-plugins-reference Manifest file]                                         |
| Other components     | fixed locations: `skills/`, `mcp.json` [agent-plugins-spec 6.1]           | `skills/`, `agents/`, `hooks/hooks.json`, `.mcp.json`, `bin/`... at the root [cc-plugins-reference Standard layout] |
| Unknown manifest key | reported and ignored [agent-plugins-spec 5.2]                             | stripped at top level; fatal inside strict objects [cc-plugins-reference Unrecognized fields]                       |
| Field style          | closed set, lowercase                                                     | superset with camelCase (`displayName`, `userConfig`) [cc-plugins-reference Fields]                                 |

Rule for this repo: follow the standard layout (root `plugin.json`), and treat the Claude Code layout as a labelled variant. When sources conflict, the standard wins [AGENTS.md]; plugin-dev and JanSzewczyk call a root `plugin.json` a mistake, which holds only for the Claude Code layout [plugin-dev-plugin-structure Directory Structure; szewczyk-plugin-creator rules]. Verified with `claude --plugin-dir ./plugins/x`: a root `plugin.json` loads the skills. Hooks and subagents do not come from the standard layout; they reach Claude Code through the marketplace entry (see "Where each component lives").

## The standard manifest

`plugin.json` allows only these top-level fields: `$schema`, `name`, `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords`, `extensions`. `$schema` and `name` are required [agent-plugins-spec 5.2, 5.3].

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  "name": "hello",
  "version": "0.1.0",
  "description": "What the plugin does.",
  "author": { "name": "chebetos", "url": "https://github.com/chebetos" },
  "license": "Apache-2.0",
  "keywords": ["example"]
}
```

- `name`: 1 to 64 characters from `a-z 0-9 - .`, starting and ending alphanumeric, no `--` and no `..` [agent-plugins-spec 5.5].
- `author` is an object with optional `name`, `email`, `url`; any other key invalidates the manifest [agent-plugins-spec 5.4].
- `version` should be SemVer and `license` an SPDX id; both are recommended, not enforced [agent-plugins-spec 5.4].
- `$schema` selects the validation rules; clients do not fetch it while loading [agent-plugins-spec 5.2].
- The manifest cannot hold component paths or inline component configuration. Hooks, subagents and commands do not belong in it: unknown fields are schema violations [agent-plugins-spec 6.1, 7].
- Smallest valid manifest: `$schema` and `name` [agent-plugins-spec 5.2].

## Where each component lives

| Component | Standard location                     | Reaches Claude Code through                                          |
| --------- | ------------------------------------- | -------------------------------------------------------------------- |
| Skills    | `skills/${skill}/SKILL.md`            | auto-discovery of the directory [agent-plugins-spec 7.1]             |
| MCP       | `mcp.json` (`$schema` + `mcpServers`) | see the MCP document; Claude Code natively reads `.mcp.json`         |
| Hooks     | `com.claude-code/hooks/hooks.json`    | inline `hooks` object in the marketplace entry [AGENTS.md; ADR 0005] |
| Subagents | `com.claude-code/agents/${name}.md`   | `agents` array in the marketplace entry                              |
| Scripts   | `skills/${skill}/scripts/`            | called from skills or hooks by path                                  |

- Only immediate child directories of `skills/` that hold a regular-file `SKILL.md` count as skills; deeper nesting is silently ignored [agent-plugins-spec 7.1].
- Client-specific files live in a top-level directory named exactly like a reverse-domain namespace you control, for example `com.claude-code/` [agent-plugins-spec 8, 8.1, 8.2].
- Verified with `claude --plugin-dir ./plugins/x`: subagents in `com.claude-code/agents` load only through the `agents` field of the marketplace entry; marketplace hooks load only as an inline object. A hooks path or array in the entry passes `validate` and never runs [szewczyk-marketplace-creator create.md How to add a plugin entry]. Details in [marketplace.md](marketplace.md): read it when you edit an entry.
- Claude Code native only: `commands/`, `output-styles/`, `monitors/`, `.lsp.json`, `bin/` [cc-plugins-reference Standard layout]. Prefer `skills/` over `commands/` for new work (a recommendation without stated rationale) [cc-plugins-reference Standard layout].
- Component directories never go inside `.claude-plugin/`; only the manifest does [cc-plugins-reference Manifest file].
- Instructions meant for Claude's context belong in a skill, not in a plugin-root `CLAUDE.md` [cc-plugins-reference Standard layout].
- Subagents shipped in a plugin ignore `permissionMode`, `hooks` and `mcpServers` in their frontmatter [cc-subagents Choose the subagent scope]. One Source also lists `initialPrompt`; the Claude Code docs do not say so, so omit it anyway [szewczyk-plugin-creator components How to add a subagent]. Decision D1: omit them, add a one-line note in the agent body, and limit the agent with `tools` or `disallowedTools`. Put a guard in a plugin-level hook instead (see [hooks.md](hooks.md): read it for the agent filter).

### Claude Code only: manifest keys for custom paths

Claude Code manifests can point to non-default locations. Mark this as Claude Code only, never as the general rule.

- Every path starts with `./`, stays inside the plugin root, exists, and uses forward slashes. Exceptions: `skills` also accepts `"."`; `mcpServers` also accepts an `https://` bundle URL [cc-plugins-reference Path rules, Containment and existence].
- Plugin-dev says custom paths supplement the defaults [plugin-dev-plugin-structure manifest-reference Resolution Order]; the Claude Code docs say otherwise, and the docs win (C8). `commands`, `agents`, `outputStyles`, `workflows` and themes replace the default folder; `skills` adds to it; `hooks`, `mcpServers` and `lspServers` merge [cc-plugins-reference How each key combines].
- `agents` takes `.md` files, not directories. Whenever it is set, list every agent file [cc-plugins-reference Path-only fields; szewczyk-marketplace-creator rules list-every-agent-file].
- A hooks file referenced from a manifest must wrap the event map in a top-level `"hooks"` key [cc-plugins-reference hooks].

## Path variables

The two worlds use different names for the same idea.

| Purpose                               | Agent Plugins    | Claude Code             |
| ------------------------------------- | ---------------- | ----------------------- |
| Bundled scripts, binaries, config     | `${PLUGIN_ROOT}` | `${CLAUDE_PLUGIN_ROOT}` |
| Installed dependencies, caches, state | `${PLUGIN_DATA}` | `${CLAUDE_PLUGIN_DATA}` |

- Agent Plugins expands its variables only in MCP `args`, `env` values and `cwd`; expansion is single pass [agent-plugins-spec 9.2].
- Claude Code resolves its variables inline in hook `command` and `args`, MCP fields and the Markdown body of skills and agents. They are not in the environment of commands Claude runs through the Bash tool [cc-plugins-reference Where each variable resolves].
- The root changes on every update; the data directory survives updates. Write state to the data directory, never under the root [cc-plugins-reference Environment variables; agent-plugins-spec 9.1].
- Quote the variable in shell-form hook commands, or use exec form with `args` [cc-plugins-reference Quoting and path separators].
- Bundled executables use `./` plugin-relative paths, and nothing may escape the plugin root [agent-plugins-spec 4.1, 7.2.1].

## Naming

- Plugin names are permanent. Treat the name as fixed from the first release; relabel with `displayName` (Claude Code) and record renames in the marketplace `renames` map [szewczyk-plugin-creator publish.md How to rename or remove a plugin; szewczyk-marketplace-creator maintain.md].
- Use kebab-case. Avoid names that pass as Anthropic's own: prefixes `claude-`, `anthropic-`, `cc-plugin-` and `official` beside claude or anthropic [cc-plugins-reference name].
- Every component is namespaced by the plugin name: a skill appears as `/${plugin}:${skill}` and an agent as `${plugin}:${agent}` [cc-plugins-reference Fields, name; szewczyk-plugin-creator components.md].
- The skill directory name equals the frontmatter `name` [AGENTS.md Layout]. Skill names need no gerund form (decision D8).
- The marketplace entry `name` equals the `plugin.json` `name`. A mismatch breaks installs with `Plugin "${name}" not found in marketplace` [cc-plugin-marketplaces Keep the entry name].
- Opinion: descriptive directory names (`security-checks`, not `misc`) and consistent naming across related components [plugin-dev-plugin-structure Naming]. Size thresholds in that source (5 to 15 commands, 100+ files) are the author's opinion, not rules.

## Versioning with release-please

- The standard asks for SemVer and uses `version` for update checks and cache freshness [agent-plugins-spec 5.4, 10.2]. Claude Code treats `version` as a pin: users stay on the cached copy until it changes [cc-plugins-reference version].
- Other sources tell maintainers to bump by hand and write changelog sections by hand [plugin-dev-plugin-structure Maintenance; szewczyk-marketplace-creator rules]. Decision D7: this repo does not. release-please owns `version` in `plugin.json` and in the marketplace entry, always the same value, and generates `CHANGELOG.md` [AGENTS.md Commits and releases].
- Do not edit `version` or `CHANGELOG.md` by hand. Commit with Conventional Commits whose scope is the plugin name, for example `feat(hello): add a skill` [AGENTS.md Commits and releases].
- Per plugin, `release-please-config.json` uses `release-type: simple`, `include-component-in-tag` and two `extra-files` entries that rewrite `$.version` in `plugin.json` and in the plugin entry of `.claude-plugin/marketplace.json`. Register a new plugin there and in `.release-please-manifest.json` [AGENTS.md Adding a plugin].
- Setting `version` in both layers is a hazard when they diverge: `plugin.json` wins and users can be stranded on a stale cache [szewczyk-marketplace-creator maintain.md How to release a new version]. `pnpm validate` checks that the two values match, which is the safeguard.
- Version-gated (Claude Code): `dependencies` entries resolve semver ranges against git tags named `${plugin}--v${version}`; this repo's release tags are `${plugin}-v${version}`, so do not combine release-please tags with `dependencies` ranges without checking [szewczyk-plugin-creator dependencies.md; AGENTS.md Scripts and runtime].

## Optional files

- README, LICENSE and per-directory READMEs are recommended by plugin-dev [plugin-dev-plugin-structure Organization, Distribution]. The standard's example lists `LICENSE` and `CHANGELOG.md` without requiring them [agent-plugins-spec 4.2]. This repo requires none of them per directory; license metadata goes in the `license` field (decision D6).
- Document the reason for any non-default layout choice in the plugin README (opinion) [plugin-dev-plugin-structure manifest-reference Paths].

## Checks

```bash
pnpm validate
claude plugin validate ./plugins/<name>
claude --plugin-dir ./plugins/<name>
```

`claude plugin validate` warns on a non-kebab-case name and on a missing `version`, `description` or `author`; add `--strict` in CI to turn warnings into failures [cc-plugins-reference Validate the manifest]. It accepts this repo's layout. Several manifest features are version-gated in Claude Code (`engines` v2.1.323+, `network` v2.1.328+, path checks v2.1.283+) [cc-plugins-reference Fields, Validate the manifest].
