---
name: subagent-authoring
description: Guidance on designing, writing, restricting and orchestrating subagents. Use when creating or updating a subagent, or reviewing one.
disable-model-invocation: true
metadata:
  kind: reference
---

Covers when a subagent is the right tool, its frontmatter and tool limits for Claude Code and plugins, how to dispatch and collect several agents, and the antipatterns to avoid.

## Index

- [Design](references/design.md): load when deciding between a subagent and a skill, or writing a system prompt and its contracts.
- [Frontmatter](references/frontmatter.md): load when setting fields, tools, model or color, or shipping agents in a plugin.
- [Orchestration](references/orchestration.md): load when dispatching several agents, passing context, or collecting results.
- [Fix loops](references/fix-loops.md): load when running an implement, review and fix loop with status reports, a round cap or a ledger.
- [Antipatterns](references/antipatterns.md): load when reviewing a subagent or its delegation for known problems.

- [DECISIONS.md](DECISIONS.md): load before answering; it overrides what the Sources say.
- [SOURCES.md](SOURCES.md): load to check where a claim came from.
- [HISTORY.md](HISTORY.md): load to see what changed and when.
