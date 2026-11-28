# chebetos-agents-plugins

Agent skills, subagents and plugins for my daily work. Plugins follow the
[Agent Plugins](https://agent-plugins.org) standard and are distributed as a Claude Code marketplace.

## Plugins

| Plugin                                                                           | What it does                                                                                       |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [`skill-forge`](plugins/skill-forge/README.md)                                   | Writes, reviews and updates skills; turns research on a topic into a Reference skill and reads it. |
| [`references-agent-engineering`](plugins/references-agent-engineering/README.md) | Reference skills on authoring skills, subagents and plugins.                                       |
| [`hello`](plugins/hello/README.md)                                               | Disposable example that proves the layout, the runtime and the release pipeline.                   |

## External entries

The marketplace also lists third-party plugins that `skill-forge` delegates to or draws from. Each is pinned to a
full commit `sha` at least 5 days old ([ADR 0009](docs/adr/0009-external-marketplace-entries-are-pinned-by-commit.md)).

| Entry               | Source                                                                                      | Purpose                                                  |
| ------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `skill-creator`     | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Create, evaluate and optimise skills.                    |
| `plugin-dev`        | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Plugin, skill, agent and hook guidance.                  |
| `superpowers`       | [obra/superpowers](https://github.com/obra/superpowers)                                     | Engineering workflow skills, including `writing-skills`. |
| `mattpocock-skills` | [mattpocock/skills](https://github.com/mattpocock/skills)                                   | Engineering skills, including `writing-great-skills`.    |
| `skill-seekers`     | [yusufkaraaslan/Skill_Seekers](https://github.com/yusufkaraaslan/Skill_Seekers)             | Turn docs, PDFs, EPUBs and repositories into skills.     |
| `skill-review`      | [jhoblitt/skill-review-claude](https://github.com/jhoblitt/skill-review-claude)             | Review skill, agent and reference prose.                 |
| `skill-tools`       | [Pluneto/skills](https://github.com/Pluneto/skills)                                         | Skill authoring and maintenance.                         |
| `skill-dev`         | [JanSzewczyk/claude-plugins](https://github.com/JanSzewczyk/claude-plugins)                 | Quality audit of a single skill.                         |
| `skillspector`      | [NVIDIA/skillspector](https://github.com/NVIDIA/skillspector)                               | Security scanner for agent skills.                       |
| `sentry-skills`     | [getsentry/skills](https://github.com/getsentry/skills)                                     | Sentry engineering skills, including `skill-scanner`.    |

## Install

```bash
claude plugin marketplace add chebetos/chebetos-agents-plugins
claude plugin install skill-forge@chebetos-agents-plugins
claude plugin install references-agent-engineering@chebetos-agents-plugins
```

Plugins that ship scripts need a one-time runtime install per version. Run `/${plugin}:init`
(for example `/skill-forge:init`) and pick `source`, `js` or `native`.

Install from the marketplace, not with `--plugin-dir`: Claude Code does not load the subagents or the hooks of a
marketplace entry from a plugin directory, so `skill-forge`'s subagents and its `check-runner` guard stay off.

## Development

See [AGENTS.md](AGENTS.md) for the repository layout, commands and contribution rules,
[CONTEXT.md](CONTEXT.md) for the vocabulary and [docs/adr/](docs/adr/) for the decisions.
