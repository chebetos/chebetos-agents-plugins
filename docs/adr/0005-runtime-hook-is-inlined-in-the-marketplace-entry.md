# Runtime hook is inlined in the marketplace entry

The `SessionStart` hook that warns about a missing runtime lives in `com.claude-code/hooks/hooks.json`, as the standard requires for client extensions. Claude Code only loads marketplace `hooks` as an inline object, never as a file path, so `sync-runtime` copies the hook into the plugin entry of `marketplace.json` and `validate` checks that both match. Putting it in `hooks/hooks.json` would be auto-discovered, but would leave a non-standard directory in every plugin.

A plugin may add its own hooks in `com.claude-code/hooks/plugin-hooks.json`; `sync-runtime` merges them with the runtime hook, event by event (ADR 0013).
