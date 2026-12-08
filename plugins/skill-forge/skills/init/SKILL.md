---
name: init
description: Installs the runtime that this plugin's scripts need (source, js or native). Use after installing or updating the plugin, or when a script reports that the runtime is missing.
disable-model-invocation: true
argument-hint: "[source|js|native]"
allowed-tools: Bash(${CLAUDE_PLUGIN_ROOT}/skills/init/scripts/init.sh --detect)
---

Install the plugin runtime with `${CLAUDE_PLUGIN_ROOT}/skills/init/scripts/init.sh`.

## Modes

- `source`: copy the TypeScript scripts and install their dependencies with `pnpm` (or `bun`). Needs `bun` or `pnpm`.
- `js`: download the prebuilt JavaScript bundles from the plugin release and verify their checksum. Needs `node` or `bun`.
- `native`: download one compiled binary for this OS and architecture, plus the bundles. Only available when the plugin marks scripts as native.

## Steps

1. If the user passed a mode (`$ARGUMENTS`), run `init.sh --data "${CLAUDE_PLUGIN_DATA}" $ARGUMENTS` and report the result.
2. Otherwise run `init.sh --detect` and read the JSON.
   - Recommend `native` when `has_native_scripts` is true and `os` and `arch` are not `unsupported`.
   - Else recommend `js` when `node` or `bun` is set.
   - Else recommend `source` when `bun` or `pnpm` is set.
   - If nothing fits, tell the user to install `bun` (`brew install bun`) and stop.
3. Ask the user to confirm or choose a mode, then run `init.sh --data "${CLAUDE_PLUGIN_DATA}" ${mode}`.
4. Report whether the install succeeded. On failure, show the error and do not retry with another mode unless asked.
