# Structure of a skill

Read this when laying out a skill directory, deciding what goes in `SKILL.md` versus `references/`, or adding scripts. Frontmatter fields are in [frontmatter.md](frontmatter.md).

## Contents

- Anatomy
- Progressive disclosure
- Size limits
- Deciding what to inline
- references/ layout
- One level deep versus the split rule
- Scripts
- Path conventions
- Naming files

## Anatomy

A skill is a directory with a `SKILL.md` (YAML frontmatter plus Markdown). Optional directories: `scripts/` (executable code), `references/` (documentation read on demand), `assets/` (templates, images, data); other files are allowed. [agentskills-spec Directory structure]

In a plugin, the skill lives at `skills/${name}/SKILL.md`, and the directory name equals the frontmatter `name`. [agentskills-spec name field] In Claude Code the command name comes from `name` or the directory, prefixed by the plugin. [cc-skills How a skill gets its command name]

Create only the directories you need and delete scaffolding examples. [plugin-dev-skill-development Start with Reusable Skill Contents]

## Progressive disclosure

Three tiers: [agentskills-spec Progressive disclosure]

1. Metadata (name and description, about 100 tokens) at startup.
2. The `SKILL.md` body when the skill activates.
3. Files in `scripts/`, `references/`, `assets/` only when needed.

`SKILL.md` is an overview and a table of contents; link each supporting file and say what it holds and when to load it. [cc-skills Add supporting files; anthropic-best-practices Progressive disclosure patterns] Files not mentioned from `SKILL.md` are invisible to the agent. [plugin-dev-skill-development Mistake 4]

Scripts are executed, not loaded, so only their output costs tokens; this is why bundled resources are "effectively unlimited". References are not: they cost context once read. [cc-skills Add supporting files; plugin-dev-skill-development Doubts]

## Size limits

| Item               | Limit              | Kind                                                                                                                                                               |
| ------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SKILL.md`         | At most 500 lines  | Hard cap in this repo (validator) and recommended by the spec, Claude Code and Anthropic [agentskills-spec Progressive disclosure; cc-skills Add supporting files] |
| `SKILL.md`         | About 5,000 tokens | Soft cap [agentskills-spec Progressive disclosure]                                                                                                                 |
| Reference document | At most 300 lines  | Repo rule: warning above 300, error above 500 (AGENTS.md)                                                                                                          |

Word targets (1,500 to 2,000 words ideal; under 150, 200 or 500 words by usage) are optional style from single Sources, not rules. [plugin-dev-skill-development Progressive Disclosure in Practice; superpowers-writing-skills references/discovery.md Token Efficiency] The 500-line figure has no stated rationale in the Sources; treat it as a convention. [agentskills-spec Doubts]

## Deciding what to inline

Use branching as the test: inline what every path through the skill needs; put behind a pointer what only some paths reach. [writing-great-skills SKILL.md Information hierarchy]

Order content on a ladder by how immediately the agent needs it: in-skill steps, then in-skill reference, then disclosed reference behind a context pointer. [writing-great-skills SKILL.md Information hierarchy]

- Burying steps under in-file reference makes attending to the steps a coin flip; pushing too much out hides material the agent needs. [writing-great-skills GLOSSARY Information Hierarchy]
- The wording of the pointer decides when and how reliably it is followed. If a must-have target sits behind a pointer that fires unreliably, sharpen the wording first and inline only if that fails. [writing-great-skills SKILL.md Information hierarchy]
- A skill may be all steps, all reference, or both; a flat set of peer rules is legitimate. [writing-great-skills GLOSSARY Information Hierarchy]
- Overread sections belong in `SKILL.md`; never-read files should be removed or signalled better. [anthropic-best-practices Observe how Claude navigates Skills]

Avoid duplication: a fact lives in `SKILL.md` or in a reference, not both. [plugin-dev-skill-development References]

## references/ layout

- Name files for what they hold (`finance.md`, `forms.md`), never `doc2.md`. [anthropic-best-practices Runtime environment]
- Organize by domain or variant so only one file is read (`aws.md`, `gcp.md`, `azure.md`). [anthropic-best-practices Pattern 2; skill-creator SKILL.md Domain organization]
- Three common layouts: quick start in `SKILL.md` linking to `FORMS.md`, `REFERENCE.md`, `EXAMPLES.md`; domain split; conditional details (basics inline, advanced linked). [anthropic-best-practices Patterns 1 to 3]
- Keep each file focused; smaller files cost less when loaded. [agentskills-spec references/]
- Add a table of contents to reference files over 100 lines so a partial read still shows the scope (Anthropic's threshold; skill-creator says 300). Use the stricter 100. [anthropic-best-practices Structure longer reference files; skill-creator SKILL.md Progressive Disclosure]
- For a very large reference, put grep patterns in `SKILL.md`. [plugin-dev-skill-development References]
- Use `assets/` for files used in the output (templates, lookup tables), not for guidance. [agentskills-spec assets/]

## One level deep versus the split rule

Sources say to keep references one level deep from `SKILL.md`, because Claude may preview a nested file with `head -100` and read it partially. [agentskills-spec File references; anthropic-best-practices Avoid deeply nested references]

This repository's rule differs for Reference skills: documents are at most 300 lines, and a longer topic becomes `references/${topic}/` with an `index.md` listing each part and when to read it (AGENTS.md; `skill-forge` format). Decision D6 and the project rule: the repo rule wins where a split is needed.

Mitigate the partial-read risk the Sources describe:

- Link every document, and a split topic through its `index.md`, directly from `SKILL.md` with a "load when" hint.
- Put the list of parts and their hints on the first screen of `index.md`.
- Keep a table of contents at the top of any document over 100 lines.
- Never chain beyond `index.md` to a part; links between documents say when to follow them and avoid cycles.

## Scripts

Bundle a script when the same code is rewritten each run or determinism matters. [plugin-dev-skill-development Scripts] If several test runs independently write the same helper, that is the signal to bundle it. [skill-creator SKILL.md How to think about improvements 4]

- Handle errors inside the script with helpful messages instead of failing and deferring to Claude; justify constants. [anthropic-best-practices Solve, don't defer; agentskills-spec scripts/]
- State whether Claude should run the script or read it as reference. [anthropic-best-practices Provide utility scripts]
- Make scripts self-contained or document dependencies; list packages and install commands rather than assuming them. [agentskills-spec scripts/; anthropic-best-practices Avoid assuming tools are installed]
- For batch, destructive or high-stakes operations use plan, validate, execute with an intermediate plan file. [anthropic-best-practices Create verifiable intermediate outputs]
- Package availability differs by platform: claude.ai can install packages, the API has no network or runtime installs. [anthropic-best-practices Package dependencies]
- Language: in this repository scripts are TypeScript run with bun or a pinned `pnpx tsx@${version}`; Python stays allowed with the standard library only or PEP 723 metadata (AGENTS.md). The user's global default for Python scripts is type hints, Google-style docstrings and `uv run` (CLAUDE.md). Pins follow decision D7: exact version at least 5 days old, never `latest`.

## Path conventions

Two scopes (conflict C14, settled by scope):

| Scope                        | Rule                                                                                                                                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inside this repo (AGENTS.md) | Skills call scripts through `run.sh --data "${CLAUDE_PLUGIN_DATA}" ${skill} ${script}`, never directly                                                                                                     |
| Elsewhere (user CLAUDE.md)   | Relative `scripts/foo.py` in `SKILL.md` prose; `${CLAUDE_SKILL_DIR}/scripts/foo.py` where `allowed-tools` pre-approves the script, so the glob matches; in bash injection blocks use `${CLAUDE_SKILL_DIR}` |

- File references in the spec are relative to the skill root. [agentskills-spec File references]
- `${CLAUDE_SKILL_DIR}` works for bundled scripts; repeat the same variable in `allowed-tools` (`Bash(${CLAUDE_SKILL_DIR}/scripts/x.sh *)`) so the exact command runs without a prompt. [cc-skills Available string substitutions]
- `${SKILL_DIR}` does not exist (user CLAUDE.md).
- In injected commands use `${CLAUDE_SKILL_DIR}` or `${CLAUDE_PROJECT_DIR}`, since the working directory moves with `cd`. [cc-skills How injected commands run]
- Reason for an entry-point wrapper: some packagers strip executable bits, so invoke through the interpreter rather than a bare path. [superpowers-writing-skills SKILL.md File Organization]
- Use forward slashes; backslash paths break on other platforms. [anthropic-best-practices Avoid Windows-style paths]

## Naming files

Descriptive names, forward slashes, organize by domain. Leave no generic labels such as `helper1` or `step3`. [anthropic-best-practices Runtime environment; superpowers-writing-skills SKILL.md Anti-Patterns]
