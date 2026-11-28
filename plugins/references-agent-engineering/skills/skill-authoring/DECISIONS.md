# Decisions

Preferences that resolve conflicts between Sources, with Reference skills or with the user's instructions. A decision marked `user` was asked; `rule` was settled by an existing rule; `default` was chosen without asking.

## D3: Verification tiers by skill kind

- Date: 2026-11-28
- Decided by: user
- Conflict: C15. superpowers demands a failing baseline test before any skill, yet exempts reference skills from micro-tests [superpowers-writing-skills Iron Law, Testing All Skill Types].
- Options: Validators plus 3 retrieval questions; validators only; Iron Law for all.
- Chosen: Discipline and technique skills get a baseline test first. Reference skills get `pnpm validate` and, at release, three retrieval questions answered through `consult-reference`.
- Why: Keeps the cost of updating a Reference skill low while still checking it can be consulted.
- Scope: skill-authoring

## D4: Skill description template

- Date: 2026-11-28
- Decided by: user
- Conflict: C16. Sources disagree on the voice, the 'Use when' wording, quoted trigger phrases and 'pushy' descriptions [agentskills-spec; plugin-dev-skill-development; superpowers-writing-skills; skill-creator].
- Options: What + Use when; only Use when; plugin-dev quoted phrases.
- Chosen: `${What it does, third person}. Use when ${trigger 1}, ${trigger 2}.` Use case first, no workflow summary, one trigger per branch, no quoted phrases, no pushy tone. User-invoked skills get a short human summary.
- Why: It matches the Agent Skills spec (what and when) and keeps the listing short.
- Scope: skill-authoring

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
