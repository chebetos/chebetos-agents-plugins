# agnix runs pinned and non-strict

agnix lints instructions, skills, hooks and manifests locally (`pnpm lint:agents`) and in CI with SARIF upload. The version is pinned to a release older than five days, and warnings do not fail the build, only errors do. A strict mode would block pull requests on rules that are still evolving between agnix releases.
