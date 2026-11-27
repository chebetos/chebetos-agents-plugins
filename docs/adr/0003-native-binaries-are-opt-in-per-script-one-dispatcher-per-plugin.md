# Native binaries are opt-in per script, one dispatcher per plugin

A compiled bun binary embeds the whole bun runtime (tens of MB per platform), so only scripts that list themselves in `chebetos.native` are compiled. All of a plugin's native scripts go into a single dispatcher binary (`${plugin} ${skill} ${script}`), which keeps the cost per platform constant. Scripts that are not native fall back to the JS bundle, which the native archive also contains.
