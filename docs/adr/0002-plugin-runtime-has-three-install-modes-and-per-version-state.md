# Plugin runtime has three install modes and per-version state

A plugin's scripts need a runtime on the user's machine, which the `init` skill installs in one of three modes chosen by the user: `source` (install dependencies), `js` (download bundles) or `native` (download a compiled binary). The choice and the files live in `${CLAUDE_PLUGIN_DATA}` under the plugin version, because the plugin directory changes on every update. `run.sh` refuses to run when the installed version differs from the plugin version and never reinstalls on its own, so downloads never happen unannounced mid-run.

## Considered Options

- Install only from source: rejected, it forces `pnpm install` on every user.
- Reinstall automatically on a version change: rejected, it hides network access inside a skill run.
