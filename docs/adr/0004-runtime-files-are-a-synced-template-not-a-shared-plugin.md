# Runtime files are a synced template, not a shared plugin

Every plugin that ships scripts carries its own copy of the `init` skill, `run.sh` and the runtime hook, copied from `templates/runtime/` by `pnpm sync-runtime`. `pnpm validate` fails when a copy differs from the template. The duplication is deliberate: plugins install independently and the Agent Plugins standard has no inter-plugin dependencies.

## Considered Options

- A shared `runtime` plugin: rejected, it breaks when the user does not install it.
- Injecting the files at release time: rejected, installing from git would not include them.
