# Review a skill

Read the skill without changing it, then report. Never edit during `review`; the user decides which findings to apply, and `update` makes the change.

## Checklist

Check each item against the files, not against memory.

- **Description**: follows D4 (what, then `Use when` triggers; third person; no workflow summary; no quoted phrases). It says when to use the skill, not how it works.
- **Frontmatter**: `name` equals the directory, `description` present, `disable-model-invocation` explicit, `allowed-tools` minimal, `argument-hint` when it takes input, no field that Claude Code does not recognise.
- **Size and layout**: `SKILL.md` under 500 lines; each document in `references/` at 300 lines or fewer (301-500 is a warning, above 500 an alarm).
- **Progressive disclosure**: every document is linked from `SKILL.md` with a "when to load" hint of three words or more; no document is orphaned.
- **Cohesion and coupling**: one topic per document; few cross-links, no cycles, no duplicated content. When a document mixes topics, propose the split.
- **Links**: every link resolves, and each cross-document link says when to follow it.
- **Trust boundary**: `allowed-tools` grants nothing wider than the task needs; no state-changing command is pre-approved.
- **Commands**: pinned versions at least 5 days old (D7); no `latest`, no unpinned `npx` or `uvx`.
- **Subagents**: if the skill launches or ships a plugin subagent, it does not rely on `permissionMode`, `hooks` or `mcpServers` (D1); `model`, `color` and `tools` are set.
- **Tests**: a discipline or technique skill has evidence of a baseline scenario; a Reference skill has passed `pnpm validate` (D3).

## How

1. Run the deterministic checks first: `pnpm validate`, `pnpm lint:agents`. Run only local tools at the versions pinned in the `plugin-authoring` toolchain document and in `ci.yml`; warn about the ones that are missing, never install or run them unpinned. Run SkillSpector only with `--no-llm`, and skill-check only with `--no-security-scan --no-installs`; ask before any scan that sends content out.
2. Run the shared closing checks below.
3. Launch the reviewer in [delegates.md](delegates.md) with `model: sonnet`, giving it the path and the checklist above. It reads and returns findings; you write nothing.
4. Merge its findings with yours and drop duplicates.

## Findings format

One line per finding, most severe first:

```text
${severity} | ${file}:${line} | ${what is wrong} | ${fix}
```

Severity is `error` (breaks loading, security or a recorded decision), `warning` (quality) or `note`. End with a count per severity and the checks that could not run.

## Closing checks

Shared by `create`, `review` and `update`; run them in a repo that has them.

1. `pnpm validate`, `pnpm lint:agents` and `claude plugin validate ./plugins/${plugin}`.
2. Format the Markdown with `prettier --write` and `rumdl fmt` (not on lockfiles), then check it.
