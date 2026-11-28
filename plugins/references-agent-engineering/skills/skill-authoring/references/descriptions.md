# Descriptions and triggering

Read this when writing or debugging the `description` of a skill, or deciding who may invoke it. Other frontmatter fields are in `frontmatter.md`.

## Contents

- What the description does
- Template (decision D4)
- Limits and the listing budget
- Over-triggering and under-triggering
- Invocation control
- Examples

## What the description does

Claude picks among possibly 100 or more skills by description alone, so it is the trigger. [anthropic-best-practices Writing effective descriptions] It must say what the skill does and when to use it, with keywords that help an agent identify relevant tasks. [agentskills-spec description field] Put all "when to use" information there, not in the body, because the body is read only after the skill is chosen. [skill-creator SKILL.md Write the SKILL.md]

Write in the third person. "I can help you..." and "You can use this..." are listed as bad. [anthropic-best-practices Writing effective descriptions]

## Template (decision D4)

```text
${What it does, third person}. Use when ${trigger 1}, ${trigger 2}.
```

Rules that follow from D4:

- Use case first, so truncation never cuts the main trigger. [cc-skills Frontmatter reference]
- No workflow summary. An agent may follow the description and skip the body; one report describes "code review between tasks" producing one review instead of two. [superpowers-writing-skills references/discovery.md Rich Description Field] (Anecdotal, no data.)
- One trigger per branch; synonyms that restate one branch are duplication, so collapse them. [writing-great-skills SKILL.md Writing the description]
- Drop identity already carried by the body; keep triggers plus any "when another skill needs..." clause. [writing-great-skills SKILL.md Writing the description]
- No quoted trigger phrases and no pushy tone. These are conventions of other Sources, set aside by D4 (see below).
- Use the words users naturally say, and for a model-invoked skill real keywords: error messages, symptoms, tool names. [cc-skills Skill not triggering; superpowers-writing-skills references/discovery.md Keyword Coverage]
- A user-invoked skill gets a short human-facing summary instead of trigger lists. [writing-great-skills SKILL.md Invocation]
- Never put angle brackets in a description; they cause trouble and are banned as XML tags. Use `[branch]` or `argument-hint`. [cc-skills Angle brackets in a skill description; anthropic-best-practices Skill structure]

Positions set aside by D4, so you recognise them in other repositories:

| Position                                                                       | Source                                                 | Why set aside                                                         |
| ------------------------------------------------------------------------------ | ------------------------------------------------------ | --------------------------------------------------------------------- |
| `This skill should be used when the user asks to "phrase"` with quoted phrases | [plugin-dev-skill-development Step 4]                  | A plugin-dev convention presented as mandatory, not in any spec       |
| Description is triggers only, always starting "Use when"                       | [superpowers-writing-skills SKILL.md Writing SKILL.md] | The spec asks for what and when; the D4 template keeps both           |
| "Pushy" descriptions to counter under-triggering                               | [skill-creator SKILL.md Write the SKILL.md]            | Unevidenced and at odds with the narrowing advice for over-triggering |

## Limits and the listing budget

| Limit                                            | Value                                                                     | Scope                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `description`                                    | 1 to 1024 characters, non-empty                                           | Portable (Agent Skills spec) [agentskills-spec description field] |
| `description` plus `when_to_use`, in the listing | Truncated at 1,536 characters                                             | Claude Code extension [cc-skills Frontmatter reference]           |
| Whole skill listing                              | 1% of the context window; least-used skills lose their descriptions first | Claude Code [cc-skills Skill descriptions are cut short]          |

The first two are per-field versus combined-in-listing, so they do not conflict. Hard rule: `description` at most 1024 characters; with `when_to_use`, at most 1,536 combined. Move trigger lists to `when_to_use` only when the description gets long; it is not portable. Opinion: aim well under 500 characters; the 500, 1,000 and token figures in other Sources are guidance, not limits. [superpowers-writing-skills references/discovery.md Rich Description Field]

Many skills with long descriptions add to every turn's context, and overflow drops descriptions. [cc-skills Skill descriptions are cut short] Version-gated: `/skill-doctor` reports context cost and usage per skill from Claude Code v2.1.252; `/doctor` estimates listing cost. [cc-skills Find unused skills]

## Over-triggering and under-triggering

Under-triggering (skill does not fire):

- The description lacks keywords users naturally say. [cc-skills Skill not triggering]
- `paths` does not match the files in play. [cc-skills Skill not triggering]
- The YAML is malformed: the skill still loads, but with no fields, so there is no description to match. The opening `---` must be the first line of the file. [cc-skills Frontmatter reference]
- The task is easy for Claude to do directly; it consults skills mainly for tasks it cannot do easily, so a one-step query may never trigger whatever the description says. [skill-creator SKILL.md How skill triggering works] (Unsourced, model dependent.)
- Version-gated: `claude plugin validate ${dir}` finds `SKILL.md` files with unparseable frontmatter from v2.1.233. [cc-skills Skill not triggering]

Over-triggering (fires when it should not): the description is too broad. Narrow it, or set `disable-model-invocation: true`. [cc-skills Skill triggers too often]

Do not mention a technology in the trigger when the skill is not specific to it. [superpowers-writing-skills references/discovery.md Rich Description Field]

Measure triggering separately from output quality. A skill that triggers is not proof it works. [cc-skills Evaluate and iterate on a skill] Trigger-tuning method: 20 realistic queries, 8 to 10 should-trigger and 8 to 10 near-miss should-not-trigger, with a train/test split; near-miss negatives are the most valuable and obviously irrelevant ones test nothing. [skill-creator SKILL.md Description Optimization] See `testing.md`.

## Invocation control

Decide first how the skill is reached. [writing-great-skills SKILL.md Invocation]

| Setting                          | Effect                                                       | Use for                                                                                                           |
| -------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Default                          | Model and user can invoke; description in context every turn | Reference knowledge the agent should find itself                                                                  |
| `disable-model-invocation: true` | Only the user can invoke; the description is not in context  | Side-effect workflows (deploy, commit) and library-style Reference skills [cc-skills Control who invokes a skill] |
| `user-invocable: false`          | Hidden from the `/` menu; model-only                         | Background knowledge [cc-skills Control who invokes a skill]                                                      |

- Choose model invocation only when the agent, or another skill, must reach the skill on its own. If it only fires by hand, make it user-invoked: zero context load, but the human becomes the index. [writing-great-skills SKILL.md Invocation]
- Typing `/name` mid-sentence after plain text does not run the skill; it only grants permission. [cc-skills Where you write the skill's name]
- When user-invoked skills multiply, add a router skill that names the others and when to use each. It can only hint, never fire them. [writing-great-skills SKILL.md Invocation]
- `skillOverrides` can set a skill to `on`, `name-only`, `user-invocable-only` or `off` without editing files. [cc-skills Override skill visibility from settings]
- Mechanics are Claude Code specific; the Agent Skills spec does not define them. [writing-great-skills Doubts]
- This repository: Reference skills require `disable-model-invocation: true` and `metadata.kind: reference`, and are read by path through `consult-reference` (AGENTS.md).

## Examples

Good, model-invoked:

```text
description: Extracts text and tables from PDF files, fills forms and merges documents. Use when working with PDFs, forms or document extraction.
```

Good, user-invoked (short human summary):

```text
description: Guidance on writing, structuring, describing, testing and reviewing Agent Skills (SKILL.md). Use when creating or updating a skill, or reviewing one.
```

Poor: `Helps with PDFs.` (no trigger, no keywords) [agentskills-spec description field]; `I can help you process Excel files` (first person) [anthropic-best-practices Writing effective descriptions]; a description that outlines the skill's steps (workflow summary).
