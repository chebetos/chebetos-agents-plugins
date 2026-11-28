# Marketplaces

The Claude Code catalog format (`.claude-plugin/marketplace.json`): entries, source types, pinning, hooks and agents fields, external entries and validation. Read it when you add or edit a plugin entry. The Agent Plugins standard has no marketplace format [agent-plugins-spec Coverage], so everything here is Claude Code specific.

## Contents

- File and required fields
- Entry fields
- Source types
- Pinning and external entries
- Local test loop
- Hosting and access
- Renames and removals
- Gotchas

## File and required fields

- A marketplace is a directory or git repository with `.claude-plugin/marketplace.json`, listing plugins and where to fetch each [cc-plugin-marketplaces Intro].
- Required top level: `name`, `owner` (with `name`) and `plugins`. Each entry needs `name` and `source`. `description` is optional but shown when browsing in `/plugin`, and `validate` warns when it is missing [cc-plugin-marketplaces Create a marketplace; szewczyk-marketplace-creator create.md How to write marketplace.json].
- Optional top level: `$schema`, `version`, `metadata.description`, `metadata.pluginRoot`, `forceRemoveDeletedPlugins`, `allowCrossMarketplaceDependenciesOn`, `renames`. Unknown keys load silently and only `validate` warns [szewczyk-marketplace-creator create.md How to write marketplace.json].
- The install id is `${entry-name}@${marketplace-name}` [cc-plugin-marketplaces step 4].
- Pick a distinctive marketplace name: a user cannot have two marketplaces with the same name, and official-looking names such as `claude-plugins-official` pass validation but are refused on add [cc-plugin-marketplaces Host your marketplace, Problems that surface].

```json
{
  "name": "chebetos-agents-plugins",
  "description": "Agent skills, subagents and plugins for daily engineering work.",
  "owner": { "name": "chebetos", "url": "https://github.com/chebetos" },
  "plugins": [
    {
      "name": "hello",
      "source": "./plugins/hello",
      "description": "Example plugin.",
      "version": "0.1.0",
      "category": "example"
    }
  ]
}
```

## Entry fields

- An entry accepts every manifest field except the directory listing fields (`icon`, `documentationUrl` and similar), plus `strict` (default `true`). Those listing fields are flagged as unknown in an entry [cc-plugins-reference Marketplace entries and the manifest, Directory listing fields].
- Entry `name` equals the manifest `name`. The entry name is the install id; the manifest name prefixes components. Installing by the manifest name fails when they differ [cc-plugin-marketplaces Keep the entry name].
- With no `plugin.json`, the entry acts as the manifest. With one, `plugin.json` is the manifest and entry `mcpServers`, `lspServers`, `userConfig` and `channels` do not apply [cc-plugins-reference How entry fields combine; szewczyk-marketplace-creator create.md How to add a plugin entry].
- Precedence: the entry wins for display fields and `defaultEnabled`; the manifest `version` overrides the entry [cc-plugins-reference Metadata precedence].
- Set `description` and display fields on entries with remote sources: `plugin.json` is unreadable before install, so the listing would be blank [szewczyk-marketplace-creator rules set-description-and-display-fields].

### strict

- `strict: true` (default): entry `commands`, `agents`, `skills`, `outputStyles` and themes are appended to the manifest's; entry hook matchers replace the manifest's per event [cc-plugins-reference How entry fields combine].
- `strict: false` together with any of those fields, for a plugin that has its own `plugin.json`, is a conflict and the plugin fails to load [cc-plugins-reference How entry fields combine].

### The `agents` and `hooks` fields

This is how this repo ships the Claude Code parts of a standard plugin.

```json
{
  "name": "skill-forge",
  "source": "./plugins/skill-forge",
  "version": "0.1.0",
  "agents": ["./com.claude-code/agents/source-digester.md"],
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/run.sh\" --check"
          }
        ]
      }
    ]
  }
}
```

- `agents` is an array of `.md` file paths starting with `./`; directories are not accepted, and every agent must be listed [cc-plugins-reference Path-only fields; szewczyk-marketplace-creator rules list-every-agent-file]. Verified: subagents in `com.claude-code/agents` load only through this field.
- `hooks` in an entry is an inline object holding the bare event map, with no `"hooks"` wrapper. A path or an array passes `validate` and never runs [szewczyk-marketplace-creator create.md How to add a plugin entry]. Verified: marketplace hooks load only as an inline object.
- The hook source of truth is `com.claude-code/hooks/hooks.json` (wrapped file form). `sync-runtime` copies the event map into the entry and `validate` checks that both match [AGENTS.md Scripts and runtime; ADR 0005]. See [hooks.md](hooks.md): read it for the three wrapper shapes.
- Entry `version` is written by release-please and equals `plugin.json` `version`. Do not set it by hand (decision D7); see the Versioning section of the structure document.

## Source types

| Source           | Fields                        | Use                                                     |
| ---------------- | ----------------------------- | ------------------------------------------------------- |
| relative path    | `"./plugins/${name}"`         | plugin inside this marketplace repo                     |
| `github`         | `repo`, optional `ref`, `sha` | whole repo of another project                           |
| `git-subdir`     | `url`, `path`, optional `sha` | subdirectory of another repo; `url` may be `owner/repo` |
| `url`            | full git URL                  | any git host; no `owner/repo` shorthand                 |
| `archive`        | zip over HTTPS, `sha256`      | users without a git host account                        |
| `npm`, `command` | per Claude Code docs          | package or generated directory                          |

[cc-plugin-marketplaces Choose a plugin source; szewczyk-marketplace-creator create.md How to choose a plugin source]

- Relative paths start with `./` and resolve from the marketplace root, the directory that contains `.claude-plugin/`. `..` is rejected. A relative-path plugin must exist or install fails with `Source path does not exist` [cc-plugin-marketplaces Write relative paths].
- Use a relative path, not `git-subdir`, for a folder of the marketplace's own repo [szewczyk-marketplace-creator create.md; audit.md M2].
- A bare `marketplace.json` URL downloads only that file, so relative-path entries fail there; use remote sources [szewczyk-marketplace-creator maintain.md Host it as a bare marketplace.json URL].
- Keep unused large submodules out of plugin directories: a root-level plugin that touches any submodule pulls all of them. Version-gated: submodule handling needs Claude Code v2.1.295 or later [cc-plugin-marketplaces Keep unused submodules out].
- Keep plugin files out of Git LFS; they arrive as pointers [szewczyk-marketplace-creator maintain.md Keep the repository clone-friendly].

## Pinning and external entries

- Pin `github`, `url` and `git-subdir` sources with a full 40-character `sha`; pin `archive` with `sha256` [szewczyk-marketplace-creator rules pin-archive-sources]. The `ref` and `sha` details live in the marketplace reference, which this skill did not digest [cc-plugin-marketplaces Choose a plugin source].
- This repo's rule (ADR 0009): an External entry has an object `source` (`github` or `git-subdir`) and a `sha` at least 5 days old, never a branch or tag alone, so upstream changes are reviewed before adoption [AGENTS.md External entries; ADR 0009].
- External entries have no `plugin.json` here, are not registered in release-please, and are skipped by `sync-runtime` and the version checks [AGENTS.md External entries].

```json
{
  "name": "plugin-dev",
  "source": {
    "source": "git-subdir",
    "url": "anthropics/claude-plugins-official",
    "path": "plugins/plugin-dev",
    "sha": "73c8cf3ea7e296057b467990f2f5d61b4c922260"
  },
  "description": "External: plugin, skill, agent and hook development guidance.",
  "category": "skill-authoring"
}
```

- Review an external plugin before pinning its `sha`, and re-review on every bump. See [security.md](security.md): read it for what to check.
- A marketplace cannot rely on Claude Code to pick a channel: there is no channel concept. Stable and early-access are two marketplaces with different names pointing at different refs [szewczyk-marketplace-creator maintain.md Run stable and early-access channels].

## Local test loop

```bash
claude plugin validate ./plugins/<name>
claude plugin validate .
claude plugin marketplace add ./
claude plugin install <name>@<marketplace>
claude plugin list
claude plugin details <name>
```

- Validate the plugin where it sits before writing the marketplace file, so later errors are about the marketplace [cc-plugin-marketplaces step 1].
- `validate` and install catch different problems. `validate` misses a missing relative directory, a wrong remote `repo` or `path`, and reserved names. Install before sharing [cc-plugin-marketplaces Validate and test].
- Validate each plugin directory separately; the marketplace run does not open other directories' component files [szewczyk-marketplace-creator create.md How to validate the marketplace].
- `claude plugin validate .` and `claude plugin validate ./plugins/x` are verified to accept this repo's layout. `--strict` turns warnings into failures; exit codes are 0 pass, 1 fail, 2 validator failure [szewczyk-marketplace-creator create.md; cc-plugins-reference Validate the manifest].
- A relative-path (local) marketplace loads files in place: edits show at the next session or `/reload-plugins`, with no version bump. Hosted installs use a cache copy [cc-plugin-marketplaces Test an edit to a plugin].
- `--plugin-dir` pointed at a marketplace root loads nothing: `marketplace.json` is not read there [szewczyk-plugin-creator create.md Pitfalls].
- `claude plugin marketplace remove ${name}` also uninstalls the plugins from it [cc-plugin-marketplaces Remove the marketplace].

## Hosting and access

- Push to a git host; users run `claude plugin marketplace add ${owner}/${repo}` or give a full URL. Hosts other than GitHub need a full URL ending in `.git`, since a URL without `.git` or `/_git/` is read as a `marketplace.json` URL [cc-plugin-marketplaces Host your marketplace; szewczyk-marketplace-creator maintain.md How to host the marketplace].
- Register for everyone in one repository with `--scope project`, which writes `.claude/settings.json` [szewczyk-marketplace-creator maintain.md].
- Private repositories use the user's own git credentials; there is no token field. SSH needs the agent key and `known_hosts`; HTTPS needs a credential helper such as `gh auth setup-git`. Document `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` for users without an SSH key [szewczyk-marketplace-creator maintain.md How to host a private marketplace].

## Renames and removals

- Treat a published plugin name as permanent. Prefer `displayName`. If a rename is unavoidable, rename the entry and `plugin.json` together and add an old-to-new `renames` entry; `renames` is append-only [szewczyk-marketplace-creator maintain.md How to rename a plugin without breaking installs].
- Removal: delete the entry and map it to `null` in `renames`. There is no deprecation state [szewczyk-marketplace-creator maintain.md How to remove a plugin].

## Gotchas

- Entry-name mismatch, a `strict: false` entry with component fields, and hooks given as a path are the three silent or confusing failures; check them first.
- Relevance suggestions (`relevance`, `pluginSuggestionMarketplaces`) exist but were not needed here; broad signals such as `filesRead: ["**/*"]` are a bad practice [szewczyk-marketplace-creator relevance.md].
- The house conventions of JanSzewczyk's audit (explicit `agents` array, bold README rows, closed frontmatter key sets) are one author's opt-in preferences, not platform rules [szewczyk-marketplace-creator checks.md House conventions].
