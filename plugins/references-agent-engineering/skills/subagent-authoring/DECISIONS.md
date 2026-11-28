# Decisions

Preferences that resolve conflicts between Sources, with Reference skills or with the user's instructions. A decision marked `user` was asked; `rule` was settled by an existing rule; `default` was chosen without asking.

## D1: Plugin subagents: omit `permissionMode`, `hooks`, `mcpServers`

- Date: 2026-11-28
- Decided by: user
- Conflict: C3. Claude Code ignores these fields in subagents shipped in a plugin [cc-subagents Choose the subagent scope]; the user's CLAUDE.md asks for them in subagents.
- Options: Omit them and put a one-line note in the agent body; Write them anyway.
- Chosen: Omit them and add the note. Limit the agent with `tools` or `disallowedTools`.
- Why: The fields never load, so writing them gives false assurance. The user's global CLAUDE.md was updated to say so.
- Scope: subagent-authoring, plugin-authoring

## D5: Subagent description is short

- Date: 2026-11-28
- Decided by: user
- Conflict: C17. plugin-dev puts 2-4 example blocks in the description; Claude Code recommends short descriptions because every description costs tokens in each session [plugin-dev-agent-development; cc-subagents].
- Options: Short description; examples in the description always.
- Chosen: What it does and when to use it, plus 'use proactively' if intended; no example blocks in the description. Worked examples go in the body.
- Why: The body loads only when the agent runs; angle brackets also clash with MD033.
- Scope: subagent-authoring

## D6: Platform docs and specs win over house conventions

- Date: 2026-11-28
- Decided by: rule
- Conflict: C1, C2, C4, C8, C12, C13, C19-C21, C23, C24, C27, C28. plugin-dev, superpowers and JanSzewczyk state conventions as rules that differ from the Agent Skills spec, the Agent Plugins spec or the Claude Code docs.
- Options: Follow the convention; follow the spec or docs.
- Chosen: Follow the spec or the Claude Code docs; keep the convention only as an optional style, labelled as such. Root `plugin.json` is the Agent Plugins layout this repo uses; hooks and subagents reach Claude Code through the marketplace entry.
- Why: Not asked: the AGENTS.md rule 'when sources conflict, the standard wins' already settles it. Verified 2026-11-28: with `--plugin-dir`, a root `plugin.json` loads skills, and `agents` in the marketplace entry is needed for subagents.
- Scope: all

## D7: Project and user instructions win over Sources

- Date: 2026-11-28
- Decided by: rule
- Conflict: C5, C7, C9, C14, C26. Sources show unpinned `npx`, `uvx`, `@latest`, tags like `@v1`, version bumps by hand, and unattended execution.
- Options: Copy the Source; apply the project rule.
- Chosen: Rewrite every command to its pinned form with a version at least 5 days old; versions are bumped by release-please; ask before risky assumptions; the unpinned original appears only as what the README shows.
- Why: Not asked: AGENTS.md and the user's CLAUDE.md state these rules explicitly.
- Scope: all

## D8: Low-stakes defaults

- Date: 2026-11-28
- Decided by: default
- Conflict: C18, C22, C25. Gerund naming, system-prompt length limits and prohibition wording differ between Sources.
- Options: Follow one Source; pick a default.
- Chosen: Skill names need no gerund form; cap a subagent body near 500 lines like SKILL.md; prefer a positive instruction with its reason, and keep a prohibition only for a hard safety limit.
- Why: Chosen by default, not asked. Revisit if the user has a preference.
- Scope: all
