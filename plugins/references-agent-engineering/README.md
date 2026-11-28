# references-agent-engineering

Reference skills on agent engineering: how to author skills, subagents and plugins. They are generated and updated with `/skill-forge:research-reference` and read through `/skill-forge:consult-reference`; they are not invoked directly.

## Reference skills

- `skill-authoring`: writing, structuring, describing, testing and reviewing skills.
- `subagent-authoring`: designing, restricting and orchestrating subagents.
- `plugin-authoring`: plugins, marketplaces, hooks, MCP and the lint and security toolchain.

Each one keeps `SOURCES.md`, `DECISIONS.md` and `HISTORY.md` next to its documents. Read them through `/skill-forge:consult-reference`.

## Use

Needs the [`skill-forge`](../skill-forge/README.md) plugin. Ask a question and it reads only the documents that
apply, citing their paths:

```text
/skill-forge:consult-reference how long should a skill description be?
```

## Key decisions

Where a source and a decision disagree, the decision wins.

| Id  | Decision                                                                                                              | Recorded in                                                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| D1  | Plugin subagents omit `permissionMode`, `hooks` and `mcpServers`; Claude Code ignores them.                           | [subagent-authoring](skills/subagent-authoring/DECISIONS.md), [plugin-authoring](skills/plugin-authoring/DECISIONS.md) |
| D2  | SkillSpector runs with `--no-llm`.                                                                                    | [plugin-authoring](skills/plugin-authoring/DECISIONS.md)                                                               |
| D3  | Verification tiers: discipline skills get a baseline test; Reference skills get validators and 3 retrieval questions. | [skill-authoring](skills/skill-authoring/DECISIONS.md)                                                                 |
| D4  | Descriptions follow `${What, third person}. Use when ${trigger 1}, ${trigger 2}.`                                     | [skill-authoring](skills/skill-authoring/DECISIONS.md)                                                                 |
| D5  | A subagent description is short.                                                                                      | [subagent-authoring](skills/subagent-authoring/DECISIONS.md)                                                           |
| D6  | Platform docs and specs win over house conventions.                                                                   | each `DECISIONS.md`                                                                                                    |
| D7  | Project and user instructions win over Sources; pinned tools are at least 5 days old.                                 | each `DECISIONS.md`                                                                                                    |
| D8  | Low-stakes choices use defaults.                                                                                      | each `DECISIONS.md`                                                                                                    |
