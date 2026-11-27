# One pnpm workspace with a lockfile per skill

The repository is a pnpm workspace over `plugins/*/skills/*` with `sharedWorkspaceLockfile: false`, so each skill has its own `package.json` and `pnpm-lock.yaml`. The lockfile has to travel inside the installed plugin so the `source` mode can run `pnpm install --frozen-lockfile` on the user's machine, which a root-level lockfile would not allow.

## Considered Options

- Independent packages without a workspace: rejected, the root typecheck and install would not see the skills.
- One shared workspace lockfile: rejected, it does not ship with the plugin.
