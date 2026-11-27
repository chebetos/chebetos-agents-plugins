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

**Native script**:
An entrypoint that a skill opts in to compile into the plugin's binary.
_Avoid_: Compiled script

**Dispatcher**:
The single binary per platform that contains all of a plugin's native scripts and selects one by name.
_Avoid_: Launcher, multiplexer

**Runtime template**:
The canonical copy of the init skill, `run.sh` and the hook, which is synced into every plugin that ships scripts.
_Avoid_: Boilerplate, scaffold
