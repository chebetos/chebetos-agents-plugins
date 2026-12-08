# chebetos-agents-plugins

A marketplace of agent plugins whose skills may ship scripts that users run on their own machines.

## Language

**Runtime**:
The installed set of files a plugin needs to run its scripts on a user's machine, for one plugin version.
_Avoid_: Environment, install

**Mode**:
How a runtime is installed: `source`, `js` or `native`.
_Avoid_: Flavor, variant

**Entrypoint**:
A script a skill exposes, a TypeScript file in its `scripts/` directory that skills invoke by name.
_Avoid_: Command, tool

**Schema module**:
The file next to an entrypoint that validates its external data. It is not an entrypoint.
_Avoid_: Validator, DTO

**Native script**:
An entrypoint that a skill opts in to compile into the plugin's binary.
_Avoid_: Compiled script

**Dispatcher**:
The single binary per platform that contains all of a plugin's native scripts and selects one by name.
_Avoid_: Launcher, multiplexer

**Runtime template**:
The canonical copy of the init skill, `run.sh` and the hook, which is synced into every plugin that ships scripts.
_Avoid_: Boilerplate, scaffold

## Reference libraries

**Reference skill**:
A skill that holds the researched knowledge of one topic as synthesised documents, with an index saying when to load each one. Marked `metadata.kind: reference` and never invoked by the model on its own.
_Avoid_: Knowledge skill, topic skill, cheat sheet

**Reference plugin**:
A plugin named `references-${domain}` that groups the Reference skills of one domain and contains nothing else.
_Avoid_: Library plugin, knowledge plugin

**Consultor**:
The model-invoked skill that finds the installed Reference skills, picks the relevant ones and loads only the documents a question needs.
_Avoid_: Router, retriever, search skill

**Source**:
A book, article, page or repository a Reference skill was built from. Each is recorded as used or ignored, with the reason.
_Avoid_: Input, reference material

**Digest**:
The synthesis of one Source into usage guidance, practices, patterns, antipatterns and smells, with citations.
_Avoid_: Summary, extract

**Decision**:
The recorded user preference that resolves a conflict between Sources, between Reference skills or with the user's own instructions.
_Avoid_: Resolution, preference

**History**:
The dated log of changes to the material of one Reference skill.
_Avoid_: Changelog

**External entry**:
A marketplace entry whose plugin lives in another repository, pinned to a commit.
_Avoid_: Third-party plugin, dependency
