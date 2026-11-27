# External marketplace entries are pinned by commit

Third-party plugins (skill-creator, plugin-dev, superpowers and similar) are listed as marketplace entries with a `github` or `git-subdir` source and a 40-character `sha`, never a branch or tag alone. This keeps the catalog reproducible and lets us review upstream changes before adopting them, like the GitHub Actions of this repo. The alternative, vendoring copies, was rejected because it needs manual syncing and licence tracking. External entries have no `plugin.json` here, so validation, release-please and runtime sync skip them.
