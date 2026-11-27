# Consumption examples

Four ways to consume a library through `consult-reference`. All of them read files by path; none invokes a Reference skill.

## Implementer

A skill or subagent that writes code or skills asks for guidance before writing.

Put this in its instructions:

```text
Before writing, use consult-reference with the question "good practices and
antipatterns for ${topic}". Apply the practices you get back. In the commit or PR
description, cite the reference paths from the Sources section.
```

How to use the answer:

- Apply the listed practices and avoid the listed antipatterns.
- If a decision in the answer overrides a practice, follow the decision.
- If the Gaps section lists something you need, ask the user before improvising.

## Verifier

A reviewer or auditor turns the library into a checklist of findings.

```text
Use consult-reference with the question "smells and antipatterns for ${topic}".
For each smell, check the artifact under review. Report one finding per match,
with the artifact location and the reference path that defines the smell.
```

Report format:

```text
- ${severity} ${artifact}:${line} — ${smell}. Reference: ${path}#${section}
```

Skip smells the answer marks as overridden by a decision.

## Subagent with limited tools

A subagent cannot invoke a user-invoked Reference skill, and it may not have the Bash tool to run `list-references`. Have the parent resolve the path once and pass it in the prompt, then let the subagent read by path.

Subagent frontmatter:

```yaml
tools: Read, Grep, Glob
```

Parent prompt:

```text
Library: ${path}
Read ${path}/SKILL.md first, then only the files whose "when to load" hint
matches your task. Read ${path}/DECISIONS.md before you answer.
```

Do not list the Reference skill under `skills:`: it is user-invoked only and would not load.

## User

```text
/skill-forge:consult-reference good practices for skill descriptions
```

Sample answer:

```text
Answer: Lead with the use case and the trigger phrases; keep it under 1,024
characters. Avoid summarizing the workflow in the description.

Sources:
- plugins/references-agent-engineering/skills/skill-authoring/references/descriptions.md (Triggers)

Decisions: none

Gaps: nothing on descriptions for subagents. Run
/skill-forge:research-reference update to add it.
```
