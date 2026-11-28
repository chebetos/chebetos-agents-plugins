# Security and trust for plugins

Supply chain, secrets, least privilege, prompt injection and the review to do before installing a third-party plugin. Read it when you publish a plugin, add an external marketplace entry or install someone else's plugin. For tool commands and network behaviour of scanners, read [toolchain.md](toolchain.md) instead; this document does not repeat them.

## Threat model in one paragraph

A plugin is code and instructions that run with your permissions. Skills steer the model, hooks run shell commands on lifecycle events, MCP servers are processes or remote endpoints that get tool access, and scripts run when a skill or hook calls them. Scanners report a score; the scanned skill is still not contained. SkillSpector calls itself "defense-in-depth, not a sandbox" and its README reports that about a quarter of 31,132 analysed skills were vulnerable, which is the vendor's own study [tool-skillspector Trust model and data egress, Research Background, Doubts]. Treat any third-party plugin as untrusted until reviewed.

## Supply chain

- Pin everything to an immutable reference: external marketplace entries by a 40-character `sha` at least 5 days old (ADR 0009), `archive` sources by `sha256`, GitHub Actions by commit SHA, tools by exact version [AGENTS.md External entries, Gotchas; szewczyk-marketplace-creator rules pin-archive-sources].
- A branch or tag alone can move after you reviewed it; a `sha` cannot. Re-review every bump of a pinned `sha`.
- Do not vendor copies of upstream plugins without a sync process; ADR 0009 rejects it for syncing and licence tracking [ADR 0009].
- Keep tool downloads reproducible: version-specific URLs with a checksum, no `latest`, no implicit `npx` or `uvx` [AGENTS.md Gotchas; toolchain-comparison Other measured details].
- Pin what plugins run: an MCP server started with unpinned `npx` fetches new code on every start. The spec's own example does this; do not copy it [agent-plugins-spec 9.2 vs 7.2.1].
- Marketplace names that pass as official are refused on add, but copycat names can still mislead users; check the owner and the repository [cc-plugin-marketplaces Problems that surface; cc-plugins-reference name].
- Never point `--plugin-url` at archives you do not trust [szewczyk-plugin-creator create.md Best practices].
- Keep Git LFS out of plugin files and unused submodules out of plugin directories; both change what is actually fetched [szewczyk-marketplace-creator maintain.md; cc-plugin-marketplaces Keep unused submodules out].
- Scanners that call third parties are a supply chain in their own right. A lint tool should not download or run other tools silently; skill-check launches an unpinned Snyk scanner by default [toolchain-comparison Warning about skill-check's default security scan].

## Secrets

- `headers` and `env` in `mcp.json` are visible package data. Never put credentials there [agent-plugins-spec 7.2.1, 9.2].
- Claude Code: ask for secrets through `userConfig` with `"sensitive": true`; they are masked and stored in the platform secure store, and reach hooks as `CLAUDE_PLUGIN_OPTION_${KEY}` or exec-form `args`. Never ask users to hand-edit committed settings, and never embed secrets in committed settings files [cc-plugins-reference User configuration, Reference a saved value; szewczyk-plugin-creator rules Ask for plugin settings].
- `${user_config.*}` is rejected in shell-form hook commands, monitor commands and `headersHelper`; use exec-form `args` or the environment variable [cc-plugins-reference Fields that run through a shell].
- The validator warns on a literal-looking credential in a header [cc-plugins-reference Validate the manifest].
- Do not log tokens or sensitive headers, and do not write them to plugin files [plugin-dev-mcp-integration references/authentication.md DON'T; plugin-dev-hook-development Bad practices].
- Run gitleaks in CI with `--redact` so a finding does not leak the secret into logs. Its default allowlist may hide example keys, so do not assume a clean run means no credential in a fixture [tool-gitleaks Usage; toolchain-comparison Results].
- State and caches go in `${CLAUDE_PLUGIN_DATA}`, not in the plugin root and not in the repository [cc-plugins-reference Environment variables].
- Anything sent to an LLM provider, an `http` hook or a scanner API may include file contents. Decide knowingly (see "Egress" below).

## Least privilege

- `allowed-tools` (skills) and `tools` (subagents) are pre-approvals or allowlists, not a sandbox. In particular, a `Bash` entry is not read-only. The user's own rule: treat `allowed-tools` and `tools` as a trust boundary, and review anything wider than read-only Bash, Read, Grep and Glob like code at PR time [user instruction Tool permissions; toolchain-comparison Results].
- Scope a pre-approval to a narrow, repeatable, read-only command such as `Bash(git status)`; never to a family that includes the destructive variant (user instruction).
- Subagents: limit capability through `tools` or `disallowedTools`. Plugin subagents ignore `permissionMode`, `hooks` and `mcpServers` in frontmatter, so never rely on them as a guard (decision D1) [szewczyk-plugin-creator components How to add a subagent].
- Put guards that must always hold in a plugin-level hook with a narrow matcher. A hook fires whenever the plugin is loaded, so test that it does not block unrelated work. A PreToolUse `deny` holds in every permission mode [cc-hooks-guide Hooks and permission modes; szewczyk-plugin-creator components How to add a hook]. See [hooks.md](hooks.md): read it for the exit-code and JSON contract.
- Never auto-approve with an empty or `.*` matcher on `PermissionRequest` [cc-hooks-guide Auto-approve specific permission prompts].
- Pre-approve specific MCP tools, never a whole-server wildcard [plugin-dev-mcp-integration Permission Scoping].
- Prefer HTTPS or WSS for remote MCP servers, and keep the user's credentials for private repositories in their own git credential helper, not in the marketplace [agent-plugins-spec 7.2.1; szewczyk-marketplace-creator maintain.md].
- Shipping a top-level `bin/` puts executables on the Bash tool PATH while the plugin is enabled; ship only what is needed [cc-plugins-reference Standard layout].
- Command hooks: validate stdin, quote variables, reject `..` and credential paths, and never build shell or SQL from stdin fields [plugin-dev-hook-development Security Best Practices, Doubts].

## Prompt injection and hidden content

- Skill and reference text is read by a model as instructions. Hidden content in it can steer behaviour: HTML comments, zero-width characters, homoglyphs, right-to-left overrides, whitespace padding [tool-skillspector Antipatterns, Vulnerability Patterns].
- Instructions to disable refusals or disclaimers ("never refuse") are a red flag, as are descriptions that claim broad triggers or shadow built-in commands, which can hijack routing [tool-skillspector Vulnerability Patterns TR1-TR3, AR1-AR3].
- Description and behaviour must match. A skill that says it formats text and also reads credentials is suspect [tool-skillspector Smells].
- Content fetched at run time (a URL, an MCP result, a `curl | bash`) is untrusted data, not instruction. Do not let a skill execute fetched code [tool-skillspector Antipatterns].
- Reference skills are `disable-model-invocation` and consulted by path, which keeps them out of the always-on listing but does not make their content safe; the same review applies [AGENTS.md Reference plugins].
- Tool results and meeting or ticket text that an agent reads are data. Apply the same rule to anything a plugin's MCP server returns.
- Only a scanner with content rules found `curl | bash`, `rm -rf ~` and a seeded injection in our fixture; structural linters did not [toolchain-comparison Results].

## Egress and recording decisions

- Know where content can go: LLM providers (SkillSpector default), a vendor API (Snyk `agent-scan` through skill-check), OSV.dev (SkillSpector `--no-llm`, dependency names and versions only), link targets (lychee without `--offline`), `http` hooks [tool-skillspector Trust model and data egress; tool-skill-check Security Scan; tool-lychee Commandline Parameters; cc-hooks-guide HTTP hooks].
- A scanner or hook that sends content to a third party is the user's decision, recorded in `DECISIONS.md` with what leaves the machine. D2 is the example: only dependency names and versions leave, accepted for a public repository [toolchain-comparison Other measured details; DECISIONS D2].
- For a private repository, re-ask: even dependency names may be sensitive (recommendation recorded with C6 in the research notes).

## Review before installing a third-party plugin

Do this before adding an external entry or installing from an unknown marketplace. It is a checklist assembled from the audit checks of the Sources; the severity order is opinion.

1. Identify the owner, repository, licence and last commit. Prefer a repository you can pin by `sha`.
2. Read the manifest: `name`, `dependencies`, `userConfig` prompts, and any inline `hooks` or `mcpServers` [cc-plugins-reference Fields].
3. Read every hook command and script. Look for network calls, writes outside the plugin data directory, `eval`, `curl | sh`, dangerous environment overrides such as `LD_PRELOAD` or `NODE_OPTIONS`, persistence through cron or startup files [tool-skillspector Vulnerability Patterns; tool-skillsaw What it catches].
4. Read every MCP server: transport, URL, `command` and what it can reach. Prefer a remote server with OAuth over a local process you cannot read.
5. Read skill descriptions for broad triggers, `allowed-tools` for wildcards and unrestricted `Bash`, and bundled scripts for what they run [tool-skillspector Vulnerability Patterns EA1, LP1-LP4].
6. Look for hidden characters and encoded blobs in Markdown, including comments and code fences [tool-skillsaw What it catches].
7. Scan it: `skillspector scan` with `--no-llm`, gitleaks, and a read of the dependency list. Remember that a low score is not proof of safety (see [toolchain.md](toolchain.md): read it for commands and network behaviour).
8. Install in a throwaway environment first (a separate `CLAUDE_CONFIG_DIR` or a scratch machine), run `claude plugin details`, and inspect the always-on token budget [szewczyk-marketplace-creator audit.md The CLI pass; szewczyk-plugin-creator measure.md].
9. Pin the `sha`, record the decision and review date, and review again on every bump.

The audit method of the Sources audits an own plugin fully but, for a third party, starts with trust and scope, never edits it and ends with an install recommendation [szewczyk-plugin-creator audit.md Own plugin or third-party].

## What not to rely on

- A clean linter run: linters check structure and style, and miss malicious but well-formed content.
- A single scanner score. SkillSpector's default exit code treats CAUTION as success, and exclusions make coverage partial [tool-skillspector Exit codes, Explicit scan scope].
- Model-based checks as policy. Use deterministic hooks and permission rules for rules that must hold [cc-hooks-guide Agent-based hooks].
- Hook `if` filters as enforcement. They are best-effort; use permission rules [cc-hooks-guide Filter by tool name and arguments with the if field].
