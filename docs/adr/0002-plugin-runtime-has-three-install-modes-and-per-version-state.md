# Plugin runtime has three install modes and per-version state

A plugin's scripts need a runtime on the user's machine, which the `init` skill installs in one of three modes chosen by the user: `source` (install dependencies), `js` (download bundles) or `native` (download a compiled binary). The choice and the files live in `${CLAUDE_PLUGIN_DATA}` under the plugin version, because the plugin directory changes on every update. `run.sh` refuses to run when the installed version differs from the plugin version and never reinstalls on its own, so downloads never happen unannounced mid-run.

## Considered Options

- Install only from source: rejected, it forces `pnpm install` on every user.
- Reinstall automatically on a version change: rejected, it hides network access inside a skill run.

## State directory

Claude Code deletes `${CLAUDE_PLUGIN_DATA}` when the plugin is uninstalled, so nothing is left behind. It sets the variable for hooks but not for the shell in which a skill runs a command; in `SKILL.md`, both the body and `allowed-tools`, it replaces `${CLAUDE_PLUGIN_DATA}` with the path. Skills therefore pass it as `--data "${CLAUDE_PLUGIN_DATA}"`, and `pnpm validate` rejects a call without it. `run.sh` and `init.sh` fail when they get no directory instead of choosing another one.

Considered: `${XDG_DATA_HOME:-~/.local/share}` for every caller (simpler, but the runtime survives the uninstall and no hook fires then to warn about it).
